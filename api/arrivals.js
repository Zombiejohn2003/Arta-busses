const cheerio = require("cheerio");

const DEFAULT_TARGET_URL = "https://astiko-artas.gr/";
const DEFAULT_ALLOWED_HOSTS = ["astiko-artas.gr", "www.astiko-artas.gr"];
const REQUEST_TIMEOUT_MS = 10000;

function getStringParam(value) {
  return Array.isArray(value) ? value[0] : value;
}

function normalizeText(value) {
  return value.replace(/\s+/g, " ").trim();
}

function getAllowedHosts() {
  const configuredHosts = process.env.BUS_ALLOWED_HOSTS;

  if (!configuredHosts) {
    return DEFAULT_ALLOWED_HOSTS;
  }

  return configuredHosts
    .split(",")
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
}

function sendJson(response, statusCode, payload) {
  response.statusCode = statusCode;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
  response.end(JSON.stringify(payload));
}

module.exports = async function handler(request, response) {
  if (request.method !== "GET") {
    response.setHeader("Allow", "GET");
    return sendJson(response, 405, {
      error: "Method not allowed",
      message: "Use GET /api/arrivals?selector=.your-selector",
    });
  }

  const targetUrl =
    getStringParam(request.query.url) ||
    process.env.BUS_TARGET_URL ||
    DEFAULT_TARGET_URL;
  const selector =
    getStringParam(request.query.selector) || process.env.BUS_ARRIVAL_SELECTOR;

  if (!selector) {
    return sendJson(response, 400, {
      error: "Missing selector",
      message:
        "Provide a CSS selector with ?selector=.arrival-row or set BUS_ARRIVAL_SELECTOR in Vercel.",
    });
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(targetUrl);
  } catch (error) {
    return sendJson(response, 400, {
      error: "Invalid URL",
      message: "The target URL must be an absolute URL.",
    });
  }

  const allowedHosts = getAllowedHosts();
  if (parsedUrl.protocol !== "https:" || !allowedHosts.includes(parsedUrl.hostname)) {
    return sendJson(response, 400, {
      error: "URL not allowed",
      message: `Use an HTTPS URL on one of these hosts: ${allowedHosts.join(", ")}.`,
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const upstreamResponse = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; ArtaBusTracker/1.0; +https://vercel.com)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    if (!upstreamResponse.ok) {
      return sendJson(response, upstreamResponse.status, {
        error: "Failed to fetch target page",
        status: upstreamResponse.status,
        statusText: upstreamResponse.statusText,
      });
    }

    const html = await upstreamResponse.text();
    const $ = cheerio.load(html);
    const arrivals = [];

    $(selector).each((index, element) => {
      const text = normalizeText($(element).text());

      if (text) {
        arrivals.push({
          id: index + 1,
          text,
        });
      }
    });

    return sendJson(response, 200, {
      source: parsedUrl.toString(),
      selector,
      count: arrivals.length,
      arrivals,
      fetchedAt: new Date().toISOString(),
    });
  } catch (error) {
    const isTimeout = error.name === "AbortError";

    return sendJson(response, isTimeout ? 504 : 500, {
      error: isTimeout ? "Target request timed out" : "Scraping failed",
      message: isTimeout
        ? `The target page did not respond within ${REQUEST_TIMEOUT_MS}ms.`
        : error.message,
    });
  } finally {
    clearTimeout(timeout);
  }
};
