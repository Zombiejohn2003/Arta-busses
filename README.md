# Arta Busses

A simple Vercel-ready prototype for an Arta local bus arrival tracker PWA.

## Vercel project folder structure

Vercel can deploy static files from the project root and serverless functions
from the `api/` directory:

```text
.
├── api/
│   └── arrivals.js      # Serverless Node.js function: /api/arrivals
├── index.html           # Static PWA page served at /
├── app.js               # Browser code that calls the serverless function
├── styles.css           # Basic UI styles
├── manifest.json        # PWA metadata
├── sw.js                # Service worker for static shell caching
├── icon.svg             # PWA icon
└── package.json         # Node dependencies and scripts
```

Every file inside `api/` becomes an HTTP endpoint. For example,
`api/arrivals.js` is available as `/api/arrivals` both locally with
`vercel dev` and after deployment on Vercel.

## Serverless scraper endpoint

The scraper is implemented in `api/arrivals.js`. It:

- accepts `GET /api/arrivals`
- fetches the target HTML page
- parses it with `cheerio`
- extracts elements matching a CSS selector
- returns clean JSON with normalized text
- handles missing selectors, invalid URLs, upstream fetch failures, and timeouts

Example request:

```text
/api/arrivals?url=https%3A%2F%2Fastiko-artas.gr%2F&selector=.arrival-row
```

Example response:

```json
{
  "source": "https://astiko-artas.gr/",
  "selector": ".arrival-row",
  "count": 2,
  "arrivals": [
    {
      "id": 1,
      "text": "Line 1 - Central Square - 5 min"
    },
    {
      "id": 2,
      "text": "Line 2 - Hospital - 12 min"
    }
  ],
  "fetchedAt": "2026-06-15T15:29:00.000Z"
}
```

## Configuration

You can pass the target URL and selector as query parameters:

- `url`: absolute URL to scrape, defaults to `https://astiko-artas.gr/`
- `selector`: CSS selector for the arrival rows or cells

For production, you can also configure Vercel environment variables:

- `BUS_TARGET_URL`
- `BUS_ARRIVAL_SELECTOR`
- `BUS_ALLOWED_HOSTS` as a comma-separated list, defaults to
  `astiko-artas.gr,www.astiko-artas.gr`

Once you inspect the real arrival page markup, replace `.arrival-row` in the UI
or set `BUS_ARRIVAL_SELECTOR` to the actual selector.

## Local development

Install dependencies:

```bash
npm install
```

Run the Vercel development server:

```bash
npm run dev
```

Open the local URL printed by Vercel, enter the selector for the arrival
elements, and submit the form.

## Notes

Scraping can break when the source website changes its HTML. Keep the selector
small and specific, and prefer a stable parent element if the page provides one.
