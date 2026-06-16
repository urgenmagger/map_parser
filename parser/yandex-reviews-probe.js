#!/usr/bin/env node

const puppeteer = require('puppeteer');

const url = process.argv[2];
if (!url) {
  console.error('Usage: node yandex-reviews-probe.js "https://yandex.ru/maps/org/..." [limit=600]');
  process.exit(1);
}

const LIMIT = parseInt(process.argv[3], 10) || 600;

const SLUG_RE = /yandex\.[a-z]+\/maps\/org\/([^/]+)\/(\d+)/;
const match = url.match(SLUG_RE);
if (!match) {
  console.error('Error: URL does not match expected pattern: https://yandex.ru/maps/org/<slug>/<id>/');
  process.exit(1);
}

function extractState(html) {
  const m = html.match(/<script[^>]*class="state-view"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch (_) { return null; }
}

function pickOrgMeta(state) {
  for (const entry of state?.stack || []) {
    const items = entry.results?.items;
    if (items?.length) return items[0];
  }
  return null;
}

function buildMeta(org) {
  return {
    name: org.title || null,
    address: org.fullAddress || org.address || null,
    coordinates: org.coordinates ? [org.coordinates[1], org.coordinates[0]] : null,
    phones: (org.phones || []).map((p) => ({ formatted: p.number, value: p.value })),
    website: Array.isArray(org.urls) && org.urls.length > 0 ? org.urls[0] : null,
    rating: org.ratingData?.ratingValue ?? null,
    ratingCount: org.ratingData?.ratingCount ?? null,
    reviewsCount: org.ratingData?.reviewCount ?? null,
    categories: (org.categories || []).map((c) => c.name).filter(Boolean),
    workingTimeText: org.workingTimeText || null,
    seoname: org.seoname || null,
  };
}

function normalizeReview(r) {
  return {
    reviewId: r.reviewId || null,
    author: r.author?.name || null,
    authorPublicId: r.author?.publicId || null,
    date: r.updatedTime || null,
    text: r.text || null,
    rating: r.rating ?? null,
    reactions: r.reactions || null,
    businessComment: r.businessComment?.text || null,
  };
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

  const reviewsUrl = url.replace(/\/$/, '') + '/reviews/';

  // Listen for fetchReview API responses
  const apiReviews = [];
  let apiError = null;

  page.on('response', async (resp) => {
    const reqUrl = resp.url();
    if (reqUrl.includes('fetchReview') && resp.status() === 200) {
      try {
        const json = await resp.json();
        const reviews = json?.data?.reviews || [];
        apiReviews.push(...reviews);
      } catch (_) {}
    } else if (reqUrl.includes('fetchReview') && resp.status() >= 400) {
      apiError = resp.status() + ' ' + (await resp.text()).substring(0, 200);
    }
  });

  let html;
  try {
    await page.goto(reviewsUrl, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    html = await page.content();
  } catch (err) {
    await browser.close();
    console.log(JSON.stringify({ success: false, error: 'Page load timeout: ' + err.message }));
    process.exit(1);
  }

  const state = extractState(html);
  const org = pickOrgMeta(state);

  if (!org) {
    await browser.close();
    console.log(JSON.stringify({ success: false, error: 'Organization not found in page state' }));
    process.exit(1);
  }

  const meta = buildMeta(org);
  const reviewResults = org.reviewResults || {};
  const ssrReviews = (reviewResults.reviews || []).map(normalizeReview);
  const params = reviewResults.params || {};
  const totalCount = params.count || 0;
  const totalPages = params.totalPages || 1;

  const allReviews = [...ssrReviews];

  // Check captcha
  const captchaDetected = await page.evaluate(() => {
    return !!(
      document.querySelector('[src*="captcha"], iframe[src*="captcha"]') ||
      (document.body.textContent || '').includes('подтвердите, что вы не робот')
    );
  }).catch(() => false);

  if (captchaDetected) {
    await browser.close();
    console.log(JSON.stringify({
      success: false,
      error: 'Captcha or bot detection triggered',
      meta,
      fetchedReviews: allReviews.length,
      expectedReviewsCount: totalCount,
    }));
    process.exit(1);
  }

  // Scroll to trigger paginated review loading
  // The page uses an IntersectionObserver on a sentinel element at the bottom.
  // We scroll the scroll__container element.
  let scrollAttempts = 0;
  const maxScrollAttempts = Math.ceil(LIMIT / 50) * 2; // generous

  while (allReviews.length + apiReviews.length < LIMIT && scrollAttempts < maxScrollAttempts) {
    if (apiError) {
      break;
    }

    scrollAttempts++;
    const before = apiReviews.length;

    await page.evaluate(() => {
      const sc = document.querySelector('.scroll__container');
      if (sc) {
        sc.scrollTop = sc.scrollHeight;
      }
    });

    await new Promise((r) => setTimeout(r, 800 + Math.random() * 1200));

    // Check if new reviews arrived
    if (apiReviews.length === before) {
      // No new reviews after scroll — might have reached the end
      if (scrollAttempts > 10 && apiReviews.length === 0) {
        break;
      }
      // Give it one more chance
      if (scrollAttempts > 20) {
        break;
      }
    }
  }

  // Merge SSR reviews and API reviews (dedup by reviewId)
  const seenIds = new Set(allReviews.map((r) => r.reviewId));
  for (const r of apiReviews) {
    const nr = normalizeReview(r);
    if (!seenIds.has(nr.reviewId)) {
      seenIds.add(nr.reviewId);
      allReviews.push(nr);
    }
  }

  await browser.close();

  const output = {
    success: true,
    meta,
    reviews: allReviews.slice(0, LIMIT),
    fetchedReviews: allReviews.length,
    expectedReviewsCount: totalCount,
    hasMore: allReviews.length < totalCount,
    pagesScrolled: scrollAttempts,
    totalPages,
    method: 'scroll+api-intercept',
  };

  console.log(JSON.stringify(output, null, 2));
}

main().catch((err) => {
  console.log(JSON.stringify({ success: false, error: err.message }));
  process.exit(1);
});
