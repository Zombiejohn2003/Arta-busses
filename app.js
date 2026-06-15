const form = document.querySelector("#arrival-form");
const selectorInput = document.querySelector("#selector");
const targetUrlInput = document.querySelector("#target-url");
const statusElement = document.querySelector("#status");
const arrivalsElement = document.querySelector("#arrivals");

function setStatus(message) {
  statusElement.textContent = message;
}

function renderArrivals(arrivals) {
  arrivalsElement.innerHTML = "";

  if (!arrivals.length) {
    const item = document.createElement("li");
    item.className = "empty-state";
    item.textContent = "No arrivals matched this selector.";
    arrivalsElement.append(item);
    return;
  }

  const fragment = document.createDocumentFragment();

  arrivals.forEach((arrival) => {
    const item = document.createElement("li");
    item.textContent = arrival.text;
    fragment.append(item);
  });

  arrivalsElement.append(fragment);
}

async function fetchArrivals(selector, targetUrl) {
  const params = new URLSearchParams({
    selector,
    url: targetUrl,
  });

  const response = await fetch(`/api/arrivals?${params.toString()}`);
  const payload = await response.json();

  if (!response.ok) {
    throw new Error(payload.message || payload.error || "Unable to fetch arrivals");
  }

  return payload;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const selector = selectorInput.value.trim();
  const targetUrl = targetUrlInput.value.trim();

  setStatus("Loading...");
  renderArrivals([]);

  try {
    const payload = await fetchArrivals(selector, targetUrl);
    renderArrivals(payload.arrivals);
    setStatus(
      `Found ${payload.count} item${payload.count === 1 ? "" : "s"} at ${new Date(
        payload.fetchedAt,
      ).toLocaleTimeString()}`,
    );
  } catch (error) {
    setStatus(error.message);
    renderArrivals([]);
  }
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // The app still works without offline caching.
    });
  });
}
