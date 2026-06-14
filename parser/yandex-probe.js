#!/usr/bin/env node

const puppeteer = require('puppeteer');

const url = process.argv[2];
if (!url) {
  console.error('Usage: node yandex-probe.js "https://yandex.ru/maps/org/..."');
  process.exit(1);
}

const SLUG_RE = /yandex\.[a-z]+\/maps\/org\/([^/]+)\/(\d+)/;
const match = url.match(SLUG_RE);
if (!match) {
  console.error('Error: URL does not match expected pattern: https://yandex.ru/maps/org/<slug>/<id>/');
  process.exit(1);
}

const orgId = match[2];

async function main() {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--window-size=1280,900',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  await page.setUserAgent(
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  );

  const apiResponses = [];

  page.on('response', async (response) => {
    const reqUrl = response.url();
    if (
      reqUrl.includes('/api/') ||
      reqUrl.includes('/search') ||
      reqUrl.includes('/business') ||
      reqUrl.includes('/v1.x')
    ) {
      try {
        const ct = response.headers()['content-type'] || '';
        if (ct.includes('json')) {
          const body = await response.json();
          apiResponses.push({ url: reqUrl, status: response.status(), body });
        }
      } catch (_) {
        // ignore non-JSON or parse errors
      }
    }
  });

  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30_000 });
  } catch (err) {
    // networkidle2 can time out on heavy SPAs, try to proceed anyway
  }

  // Wait a moment for client-side rendering
  await new Promise((r) => setTimeout(r, 3_000));

  const result = await page.evaluate((id) => {
    const data = {};

    // --- name ---
    const titleEl =
      document.querySelector('[class*="business-card-view__title"]') ||
      document.querySelector('[class*="orgpage-header-view__title"]') ||
      document.querySelector('[class*="card-title-view__title"]') ||
      document.querySelector('h1');
    data.name = titleEl ? titleEl.textContent.trim() : null;

    // --- category / rubric ---
    const rubricEl =
      document.querySelector('[class*="business-card-view__category"]') ||
      document.querySelector('[class*="breadcrumb"] a:last-child') ||
      document.querySelector('[class*="rubric"]');
    data.category = rubricEl ? rubricEl.textContent.trim() : null;

    // --- address ---
    const addrEl =
      document.querySelector('[class*="business-contacts-view__address"]') ||
      document.querySelector('[class*="orgpage-address-view"] span') ||
      document.querySelector('[class*="address"]');
    data.address = addrEl ? addrEl.textContent.trim() : null;

    // --- phone ---
    const phones = [];
    document.querySelectorAll('[class*="business-contacts-view__phone"] a, [class*="phone"] a').forEach((el) => {
      const href = el.getAttribute('href') || '';
      const text = el.textContent.trim();
      if (href.startsWith('tel:') || text.match(/^[\d\s\-+()]+$/)) {
        phones.push(text || href.replace('tel:', ''));
      }
    });
    data.phones = phones.length ? phones : null;

    // --- website ---
    const siteEl =
      document.querySelector('[class*="business-contacts-view__website"] a') ||
      document.querySelector('[class*="link-view"] a') ||
      document.querySelector('a[href^="http"]:not([href*="yandex"])');
    data.website = siteEl ? siteEl.getAttribute('href') : null;

    // --- rating ---
    const ratingEl =
      document.querySelector('[class*="business-rating-badge-view__rating"]') ||
      document.querySelector('[class*="rating-value"]') ||
      document.querySelector('[class*="stars"]');
    if (ratingEl) {
      const t = ratingEl.textContent.trim();
      const parsed = parseFloat(t.replace(',', '.'));
      if (!isNaN(parsed)) data.rating = parsed;
    }

    // --- reviews count ---
    const reviewsEl =
      document.querySelector('[class*="business-rating-badge-view__text"] a') ||
      document.querySelector('[class*="reviews-count"] a') ||
      document.querySelector('[class*="reviews"] a');
    if (reviewsEl) {
      const t = reviewsEl.textContent.trim();
      const m = t.match(/(\d[\d\s]*)/);
      if (m) data.reviewsCount = parseInt(m[1].replace(/\s/g, ''), 10);
    }

    // --- work hours ---
    const hoursEls = document.querySelectorAll('[class*="business-working-hours-view"] [class*="row"], [class*="schedule"] tr, [class*="schedule"] li');
    if (hoursEls.length) {
      data.workingHours = Array.from(hoursEls)
        .map((el) => el.textContent.trim())
        .filter((s) => s.length > 0);
    }

    // --- "not found" check ---
    const notFound =
      document.querySelector('[class*="content-panel-error-view"]') ||
      document.querySelector('[class*="something-wrong-view"]');
    data.notFound = !!notFound;

    // --- coords from page state ---
    const stateScript = document.querySelector('script.state-view');
    if (stateScript) {
      try {
        const state = JSON.parse(stateScript.textContent);
        const stk = (state.stack || [{}])[0];
        const loc = (state.map || {}).location;
        if (loc) {
          data.coordinates = [loc.center[1], loc.center[0]]; // [lat, lon]
        }
        if (stk && stk.meta) {
          data.pageTitle = stk.meta.title || null;
        }
      } catch (_) {}
    }

    data._pageUrl = window.location.href;
    data._orgId = id;

    return data;
  }, orgId);

  result._apiCalls = apiResponses.map((r) => ({
    url: r.url,
    status: r.status,
    keys: r.body && typeof r.body === 'object' ? Object.keys(r.body).slice(0, 20) : null,
  }));

  console.log(JSON.stringify(result, null, 2));

  await browser.close();
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message, stack: err.stack }, null, 2));
  process.exit(1);
});
