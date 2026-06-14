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

function extractFromState(html) {
  const m = html.match(/<script[^>]*class="state-view"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch (_) {
    return null;
  }
}

function pickOrgItem(state) {
  if (!state) return null;
  const stack = state.stack || [];
  for (const entry of stack) {
    const items = entry.results?.items;
    if (items && items.length > 0) return items[0];
  }
  return null;
}

function compressWorkingTime(wt) {
  if (!wt || !Array.isArray(wt) || wt.length === 0) return wt;
  const days = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
  const grouped = [];
  wt.forEach((intervals, i) => {
    const key = JSON.stringify(intervals);
    const last = grouped[grouped.length - 1];
    if (last && last.key === key) {
      last.endDay = i;
    } else {
      grouped.push({ startDay: i, endDay: i, key, intervals });
    }
  });
  if (grouped.length === 1 && grouped[0].startDay === 0 && grouped[0].endDay === 6) {
    return grouped[0].intervals;
  }
  return grouped.map((g) => ({
    days: g.startDay === g.endDay ? days[g.startDay] : `${days[g.startDay]}–${days[g.endDay]}`,
    intervals: g.intervals,
  }));
}

function buildResultFromState(org, state) {
  const r = {};
  r.name = org.title || null;
  r.address = org.fullAddress || org.address || null;
  r.coordinates = org.coordinates
    ? [org.coordinates[1], org.coordinates[0]]
    : null;

  r.phones = (org.phones || []).map((p) => ({ formatted: p.number, value: p.value }));

  r.website = null;
  const urls = org.urls;
  if (urls) {
    if (typeof urls === 'object' && !Array.isArray(urls)) {
      r.website = urls.website || urls.main || null;
    } else if (Array.isArray(urls) && urls.length > 0) {
      r.website = urls[0];
    }
  }

  r.socialLinks = (org.socialLinks || []).map((l) => ({ type: l.type, url: l.href }));

  const rd = org.ratingData;
  if (rd) {
    r.rating = rd.ratingValue || rd.rating || null;
    r.rating5 = rd.ratingValue5 || null;
    r.ratingCount = rd.ratingCount || rd.votes || null;
    r.reviewsCount = rd.reviewCount || rd.reviewsCount || null;
  }

  r.categories = (org.categories || []).map((c) => c.name).filter(Boolean);
  r.workingTimeText = org.workingTimeText || null;
  r.workingTime = compressWorkingTime(org.workingTime);
  r.currentWorkingStatus = org.currentWorkingStatus || null;

  if (org.metro && org.metro.length) {
    r.metro = org.metro.map((m) => ({
      name: m.name,
      distance: m.distance,
    }));
  }

  if (org.photos) {
    r.photosCount = org.photos.count || 0;
    r.photos = (org.photos.items || []).map((p) => ({
      alt: p.alt || null,
      url: p.urlTemplate ? p.urlTemplate.replace('%s', 'orig') : null,
    }));
  }

  r.description = org.description || null;
  r.seoname = org.seoname || null;
  r.geoId = org.geoId || null;

  if (org.featureGroups) {
    r.featureGroups = org.featureGroups.map((g) => ({
      name: g.name || null,
      featureIds: g.featureIds || null,
      items: (g.items || []).map((f) => ({
        icon: f.icon || null,
        title: f.title || null,
        value: f.value || f.description || null,
      })),
    }));
  }

  if (org.businessProperties) {
    r.businessProperties = org.businessProperties;
  }

  r.subtitleItems = (org.subtitleItems || []).map((s) => ({
    type: s.type,
    text: s.text,
  }));

  if (org.aspects && org.aspects.length) {
    r.aspects = org.aspects.map((a) => ({
      text: a.text,
      positive: a.positive,
      neutral: a.neutral,
      negative: a.negative,
    }));
  }

  if (org.sources && org.sources.length) {
    r.sources = org.sources.map((s) => ({ name: s.name, href: s.href }));
  }

  if (org.references) {
    r.references = org.references;
  }

  r._source = 'ssr';
  r._orgId = org.id;
  return r;
}

function extractFromDom() {
  const data = {};

  const titleEl =
    document.querySelector('[class*="business-card-view__title"]') ||
    document.querySelector('[class*="orgpage-header-view__title"]') ||
    document.querySelector('h1');
  data.name = titleEl ? titleEl.textContent.trim() : null;

  const rubricEl =
    document.querySelector('[class*="business-card-view__category"]') ||
    document.querySelector('[class*="breadcrumb"] a:last-child');
  data.category = rubricEl ? rubricEl.textContent.trim() : null;

  const addrEl =
    document.querySelector('[class*="business-contacts-view__address"]') ||
    document.querySelector('[class*="address"] [class*="text"]') ||
    document.querySelector('[class*="orgpage-address-view"]');
  data.address = addrEl ? addrEl.textContent.trim() : null;

  const phones = [];
  document.querySelectorAll('[class*="phone"] a, [href^="tel:"]').forEach((el) => {
    const text = el.textContent.trim();
    if (text) phones.push({ formatted: text, value: el.getAttribute('href')?.replace('tel:', '') || text });
  });
  data.phones = phones.length ? phones : null;

  const siteEl =
    document.querySelector('[class*="website"] a') ||
    document.querySelector('[class*="link-view"] a[href^="http"]');
  data.website = siteEl ? siteEl.getAttribute('href') : null;

  const ratingEl =
    document.querySelector('[class*="rating-badge-view__rating"]') ||
    document.querySelector('[class*="rating__value"]');
  if (ratingEl) {
    const t = ratingEl.textContent.trim();
    const parsed = parseFloat(t.replace(',', '.'));
    if (!isNaN(parsed)) data.rating = parsed;
  }

  const reviewsEl =
    document.querySelector('[class*="rating-badge-view__text"] a') ||
    document.querySelector('[class*="reviews-count"]');
  if (reviewsEl) {
    const m = reviewsEl.textContent.trim().match(/(\d[\d\s]*)/);
    if (m) data.reviewsCount = parseInt(m[1].replace(/\s/g, ''), 10);
  }

  const hoursEls = document.querySelectorAll('[class*="working-hours"] [class*="row"], [class*="schedule"] li');
  if (hoursEls.length) {
    data.workingHours = Array.from(hoursEls)
      .map((el) => el.textContent.trim())
      .filter((s) => s.length > 0);
  }

  const notFound =
    document.querySelector('[class*="content-panel-error-view"]') ||
    document.querySelector('[class*="something-wrong-view"]');
  data.notFound = !!notFound;

  data._source = 'dom';
  return data;
}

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

  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20_000 });
  } catch (err) {
    await browser.close();
    console.error(JSON.stringify({ error: 'Page load timeout', detail: err.message }));
    process.exit(1);
  }

  const html = await page.content();
  const state = extractFromState(html);
  const org = pickOrgItem(state);

  let result;
  if (org) {
    result = buildResultFromState(org, state);
  } else {
    await new Promise((r) => setTimeout(r, 3_000));
    result = await page.evaluate(extractFromDom);
    result._pageUrl = await page.evaluate(() => window.location.href);
  }

  result._requestedUrl = url;

  console.log(JSON.stringify(result, null, 2));

  await browser.close();
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }, null, 2));
  process.exit(1);
});
