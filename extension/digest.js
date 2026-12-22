/*
 * Amazon product digest: MV3 content script for desktop amazon.com product pages.
 * Reads only the current page's DOM. No network requests, no dependencies.
 * Settings: chrome.storage.local["digest.autoOpen"] (default true).
 * Reopen: floating launcher button, or chrome.tabs.sendMessage(tabId, { type: "digest:open" }).
 */
(() => {
  'use strict';

  if (window.top !== window) return;
  if (window.__amazonDigestLoaded) return;
  window.__amazonDigestLoaded = true;

  const AUTO_OPEN_KEY = 'digest.autoOpen';
  const TEAL = '#08665b';
  const MAX_SPECS = 10;
  const MAX_HIGHLIGHTS = 5;

  // ---------- page detection ----------

  const PRODUCT_PATH = /\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i;

  function isProductPage() {
    return /(^|\.)amazon\.com$/i.test(location.hostname) &&
      PRODUCT_PATH.test(location.pathname) &&
      !!document.getElementById('productTitle');
  }

  // ---------- text helpers ----------

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

  function clean(s) {
    return String(s || '')
      .replace(/[\u200e\u200f\u202a-\u202e]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function textOf(el) {
    if (!el) return '';
    let out = '';
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE) {
          return SKIP_TAGS.has(node.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    while (walker.nextNode()) out += walker.currentNode.nodeValue + ' ';
    return clean(out);
  }

  function truncate(s, n) {
    return s.length > n ? s.slice(0, n - 1).trimEnd() + '\u2026' : s;
  }

  function firstText(selectors, accept = (t) => t.length > 0) {
    for (const sel of selectors) {
      for (const el of document.querySelectorAll(sel)) {
        const t = textOf(el);
        if (accept(t)) return t;
      }
    }
    return '';
  }

  // ---------- extraction ----------

  function extractTitle() {
    return textOf(document.getElementById('productTitle'));
  }

  function extractImage() {
    const el = document.querySelector(
      '#landingImage, #imgBlkFront, #ebooksImgBlkFront, #main-image, #imgTagWrapperId img'
    );
    if (!el) return '';
    // currentSrc is what the page already loaded, so the browser serves it from cache.
    const src = el.currentSrc || el.getAttribute('src') || el.getAttribute('data-old-hires') || '';
    if (/^data:image\//i.test(src)) return src;
    try {
      const u = new URL(src, location.href);
      if (u.protocol === 'https:' && /(^|\.)(media-amazon\.com|ssl-images-amazon\.com)$/i.test(u.hostname)) {
        return u.href;
      }
    } catch (_) { /* invalid URL */ }
    return '';
  }

  function extractPrice() {
    const {currentPrice, priceFrom, usdCents} = AmazonOffers;
    // A crossed-out list price can match the generic .a-price fallback
    // while Amazon is still loading the actual offer.
    const price = currentPrice({
      querySelector(selector) {
        return [...document.querySelectorAll(selector)].find(el =>
          !el.closest('.basisPrice, [data-a-strike], [hidden], .aok-hidden, .aok-offscreen'));
      }
    });
    const listPrice = priceFrom(document.querySelector(
      '#corePriceDisplay_desktop_feature_div .basisPrice .a-price, ' +
      '#corePrice_desktop .a-text-price[data-a-strike], ' +
      '#apex_desktop .basisPrice .a-price'
    ));
    // Amazon can split the minus sign and percentage across separate elements.
    // Derive the badge from the displayed prices so all three values agree.
    const currentCents = usdCents(price);
    const listCents = usdCents(listPrice);
    if (currentCents === null || listCents === null || listCents <= currentCents) {
      return { price };
    }
    const percent = Math.round(100 * (listCents - currentCents) / listCents);
    return { price, listPrice, savings: percent > 0 && percent < 100 ? percent : null };
  }

  function extractBrand(specs) {
    let brand = textOf(document.getElementById('bylineInfo'))
      .replace(/^Visit the\s+/i, '')
      .replace(/\s+Store$/i, '')
      .replace(/^Brand:\s*/i, '');
    if (!brand) {
      const spec = specs.find((s) => /^brand( name)?$/i.test(s.label));
      brand = spec ? spec.value : '';
    }
    return truncate(brand, 80);
  }

  function extractRating() {
    const raw =
      clean(document.querySelector('#acrPopover')?.getAttribute('title')) ||
      firstText(['#acrPopover .a-icon-alt', '[data-hook="rating-out-of-text"]', '#averageCustomerReviews .a-icon-alt']);
    const m = raw.match(/(\d(?:[.,]\d)?)\s*out of\s*5/i);
    const value = m ? parseFloat(m[1].replace(',', '.')) : NaN;
    const countText = firstText(['#acrCustomerReviewText', '[data-hook="total-review-count"]']);
    const c = countText.match(/\d[\d,.]*[KM]?/i);
    return {
      value: Number.isFinite(value) && value >= 0 && value <= 5 ? value : null,
      count: c ? c[0].replace(/[.,]$/, '') : '',
    };
  }

  const SPEC_EXCLUDE = /^(customer reviews|best sellers rank|asin|isbn-1[03]|date first available|item model number|manufacturer|is discontinued by manufacturer|upc|department|country of origin|global trade identification number)$/i;

  function extractSpecs() {
    const specs = [];
    const seen = new Set();
    const add = (label, value) => {
      label = clean(label).replace(/\s*:\s*$/, '');
      value = clean(value);
      const key = label.toLowerCase();
      if (!label || !value || label.length > 60 || seen.has(key) || SPEC_EXCLUDE.test(label)) return;
      seen.add(key);
      specs.push({ label, value: truncate(value, 160) });
    };

    document.querySelectorAll('#productOverview_feature_div tr, #poExpander tr').forEach((tr) => {
      const cells = tr.querySelectorAll('td');
      if (cells.length >= 2) add(textOf(cells[0]), textOf(cells[1]));
    });
    document.querySelectorAll(
      '#productDetails_techSpec_section_1 tr, #productDetails_techSpec_section_2 tr, ' +
      '#technicalSpecifications_section_1 tr, #productDetails_detailBullets_sections1 tr'
    ).forEach((tr) => {
      const th = tr.querySelector('th');
      const td = tr.querySelector('td');
      if (th && td) add(textOf(th), textOf(td));
    });
    document.querySelectorAll('#detailBullets_feature_div li .a-list-item').forEach((item) => {
      const bold = item.querySelector('.a-text-bold');
      if (!bold) return;
      const label = textOf(bold).replace(/[:\s]+$/, '');
      const value = textOf(item).slice(textOf(bold).length).replace(/^[:\s]+/, '');
      add(label, value);
    });
    return specs;
  }

  function extractHighlights() {
    const out = [];
    document.querySelectorAll(
      '#feature-bullets li:not(.aok-hidden) .a-list-item, #productFactsDesktopExpander li .a-list-item'
    ).forEach((el) => {
      const t = textOf(el);
      if (t && out.length < MAX_HIGHLIGHTS && !out.includes(t)) out.push(truncate(t, 220));
    });
    return out;
  }

  function extractBuying() {
    const stripDetails = (t) => t.replace(/\s*Details\s*$/i, '').trim();
    const {soldBy, shipsFrom, delivery} = AmazonOffers.read(document);
    const returns = firstText([
      '[offer-display-feature-name="desktop-return-info"] .offer-display-feature-text',
      '#returnsInfoFeature_feature_div .offer-display-feature-text',
      '#tabular-buybox [tabular-attribute-name="Returns"] .tabular-buybox-text',
      '#productSupportAndReturnPolicy-return-policy-anchor-text',
    ]);
    const availability = firstText(['#availability .a-color-success', '#availability .a-color-price', '#availability']);
    return {
      availability: truncate(availability, 120),
      soldBy: truncate(soldBy, 120),
      shipsFrom: truncate(shipsFrom, 120),
      delivery: truncate(delivery, 160),
      returns: truncate(stripDetails(returns), 160),
    };
  }

  function extractHistogram() {
    const rows = [];
    const seen = new Set();
    document.querySelectorAll(
      '#histogramTable tr, #histogramTable li, #cm_cr_dp_d_rating_histogram .a-histogram-row'
    ).forEach((row) => {
      const labelled = row.getAttribute('aria-label') || row.querySelector('[aria-label]')?.getAttribute('aria-label');
      const t = clean(labelled || textOf(row));
      let m = t.match(/([1-5])\s*stars?\D*?(\d{1,3})\s*(?:%|percent)/i);
      let stars, pct;
      if (m) { stars = +m[1]; pct = +m[2]; } else {
        m = t.match(/(\d{1,3})\s*(?:%|percent)\D*?([1-5])\s*stars?/i);
        if (m) { stars = +m[2]; pct = +m[1]; }
      }
      if (stars && pct <= 100 && !seen.has(stars)) {
        seen.add(stars);
        rows.push({ stars, pct });
      }
    });
    return rows.sort((a, b) => b.stars - a.stars);
  }

  function extractReviews() {
    const summary = firstText([
      '#product-summary p span',
      '[data-hook="cr-insights-widget-summary"]',
      '#cr-product-insights-cards p',
    ], (t) => t.length > 30);
    const aspects = [];
    document.querySelectorAll(
      '[data-hook="cr-insights-widget-aspects"] a, [data-hook="cr-insights-widget-aspects"] button'
    ).forEach((el) => {
      const t = textOf(el);
      if (t && t.length <= 40 && aspects.length < 8 && !aspects.includes(t)) aspects.push(t);
    });
    return { summary: truncate(summary, 700), aspects, histogram: extractHistogram() };
  }

  function extract() {
    const specs = extractSpecs();
    return {
      title: extractTitle(),
      image: extractImage(),
      price: extractPrice(),
      brand: extractBrand(specs),
      rating: extractRating(),
      specs: specs.filter((s) => !/^brand( name)?$/i.test(s.label)).slice(0, MAX_SPECS),
      highlights: extractHighlights(),
      buying: extractBuying(),
      reviews: extractReviews(),
    };
  }

  // ---------- storage ----------

  function storageAvailable() {
    try { return !!(chrome && chrome.storage && chrome.storage.local && chrome.runtime && chrome.runtime.id); } catch (_) { return false; }
  }

  function getAutoOpen() {
    return new Promise((resolve) => {
      if (!storageAvailable()) return resolve(true);
      try {
        chrome.storage.local.get({ [AUTO_OPEN_KEY]: true }, (r) => {
          if (chrome.runtime.lastError || !r) return resolve(true);
          resolve(r[AUTO_OPEN_KEY] !== false);
        });
      } catch (_) { resolve(true); }
    });
  }

  function setAutoOpen(value) {
    if (!storageAvailable()) return;
    try {
      chrome.storage.local.set({ [AUTO_OPEN_KEY]: !!value }, () => void chrome.runtime.lastError);
    } catch (_) { /* extension context invalidated */ }
  }

  // ---------- DOM builder ----------

  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children.flat(Infinity)) {
      if (c == null || c === false || c === '') continue;
      el.append(c instanceof Node ? c : String(c));
    }
    return el;
  }

  // ---------- styles ----------

  const CSS = `
    :host { all: initial; }
    *, *::before, *::after { box-sizing: border-box; }
    .launcher, dialog {
      font: 14px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      color: #1d2321;
    }
    .launcher {
      position: fixed; right: 20px; bottom: 20px; z-index: 2147483646;
      display: inline-flex; align-items: center; gap: 8px;
      padding: 10px 16px; border: 2px solid #fff; border-radius: 999px;
      background: ${TEAL}; color: #fff; font-weight: 600; cursor: pointer;
      box-shadow: 0 4px 14px rgba(0,0,0,.25);
    }
    .launcher[hidden] { display: none; }
    .launcher:hover { background: #064f47; }
    .launcher:focus-visible { outline: 3px solid ${TEAL}; outline-offset: 3px; }
    .launcher svg { width: 18px; height: 18px; fill: currentColor; }

    dialog {
      width: min(760px, calc(100vw - 32px)); max-height: calc(100vh - 32px);
      padding: 0; border: 0; border-radius: 14px; background: #fff; overflow: hidden;
      box-shadow: 0 24px 60px rgba(0,0,0,.35);
    }
    dialog[open] { display: flex; flex-direction: column; animation: dg-in .18s ease-out; }
    dialog::backdrop { background: rgba(10, 30, 27, .55); }
    @keyframes dg-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { dialog[open] { animation: none; } }

    header {
      display: flex; align-items: flex-start; gap: 12px;
      padding: 16px 20px; background: ${TEAL}; color: #fff;
    }
    .head-text { flex: 1; min-width: 0; }
    .eyebrow { margin: 0 0 4px; font-size: 12px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    h2 {
      margin: 0; font-size: 18px; line-height: 1.3; font-weight: 700;
      display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden;
    }
    .icon-btn {
      flex: none; width: 36px; height: 36px; border: 2px solid rgba(255,255,255,.7); border-radius: 50%;
      background: transparent; color: #fff; font-size: 20px; line-height: 1; cursor: pointer;
    }
    .icon-btn:hover { background: rgba(255,255,255,.15); }
    .icon-btn:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }

    .body { overflow-y: auto; padding: 20px; display: grid; gap: 20px; }
    .summary { display: grid; grid-template-columns: 160px 1fr; gap: 20px; align-items: start; }
    .summary.no-image { grid-template-columns: 1fr; }
    .thumb {
      width: 160px; height: 160px; object-fit: contain; border: 1px solid #d5e3e0; border-radius: 10px; background: #fff;
    }
    .price-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; }
    .price { font-size: 26px; font-weight: 700; color: #0f1111; }
    .list-price { color: #4a5552; text-decoration: line-through; }
    .savings { padding: 2px 8px; border-radius: 999px; background: #e3f2ef; color: ${TEAL}; font-weight: 700; font-size: 13px; }
    .history-chart { float: right; width: min(35%,240px); fill: none; stroke: ${TEAL}; stroke-width: 2; }
    .history-controls { clear: both; display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between; padding-top: 12px; font-size: 13px; }
    .history-drop { color: ${TEAL}; font-weight: 600; }
    .history-discount { color: #864209; }
    .facts { margin: 12px 0 0; display: grid; grid-template-columns: max-content 1fr; gap: 6px 14px; }
    .facts dt { font-weight: 600; color: #4a5552; }
    .facts dd { margin: 0; }
    .stars { position: relative; display: inline-block; font-size: 16px; line-height: 1; letter-spacing: 2px; color: #c9d6d3; vertical-align: -1px; }
    .stars span { position: absolute; inset: 0 auto 0 0; overflow: hidden; white-space: nowrap; color: ${TEAL}; }

    section { border-top: 1px solid #e1ebe9; padding-top: 16px; }
    h3 { margin: 0 0 10px; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: ${TEAL}; }
    .specs { margin: 0; display: grid; grid-template-columns: minmax(120px, max-content) 1fr; border: 1px solid #e1ebe9; border-radius: 10px; overflow: hidden; }
    .specs dt, .specs dd { margin: 0; padding: 8px 12px; border-top: 1px solid #e1ebe9; }
    .specs dt { font-weight: 600; background: #f3f8f7; }
    .specs dt:first-of-type, .specs dd:first-of-type { border-top: 0; }
    ul.highlights { margin: 0; padding-left: 20px; display: grid; gap: 6px; }
    .summary-text { margin: 0 0 12px; }
    .aspects { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 12px; padding: 0; list-style: none; }
    .aspects li { padding: 3px 10px; border: 1px solid ${TEAL}; border-radius: 999px; color: ${TEAL}; font-size: 13px; }
    .hist { margin: 0; padding: 0; list-style: none; display: grid; gap: 6px; max-width: 420px; }
    .hist li { display: grid; grid-template-columns: 56px 1fr 44px; align-items: center; gap: 10px; }
    .bar { height: 10px; border-radius: 999px; background: #e1ebe9; overflow: hidden; }
    .bar span { display: block; height: 100%; background: ${TEAL}; }
    .pct { text-align: right; font-variant-numeric: tabular-nums; }
    .empty { margin: 0; color: #4a5552; }
    .sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }

    footer {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px;
      padding: 14px 20px; border-top: 1px solid #e1ebe9; background: #fff;
    }
    .toggle { display: inline-flex; align-items: center; gap: 8px; cursor: pointer; }
    .toggle input { width: 18px; height: 18px; margin: 0; accent-color: ${TEAL}; }
    .toggle input:focus-visible { outline: 3px solid ${TEAL}; outline-offset: 2px; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; }
    .btn {
      padding: 8px 16px; border-radius: 8px; border: 2px solid ${TEAL}; font: inherit; font-weight: 600; cursor: pointer;
    }
    .btn.primary { background: ${TEAL}; color: #fff; }
    .btn.primary:hover { background: #064f47; border-color: #064f47; }
    .btn.secondary { background: #fff; color: ${TEAL}; }
    .btn.secondary:hover { background: #e3f2ef; }
    .btn:focus-visible { outline: 3px solid ${TEAL}; outline-offset: 2px; }

    @media (max-width: 560px) {
      .summary { grid-template-columns: 1fr; }
      .thumb { width: 100%; height: 200px; }
    }
    @media (forced-colors: active) {
      .bar span, .stars span { forced-color-adjust: none; background: Highlight; color: Highlight; }
    }
  `;

  // ---------- local price history ----------

  function productId() {
    const id = (document.querySelector('#ASIN')?.value || location.pathname.match(PRODUCT_PATH)?.[1] || '').toUpperCase();
    return AmazonHistory.validId(id) ? id : '';
  }

  let historyError = false;
  let pendingSample;
  function observePrices() {
    let lastId, lastCents, queued;
    function check() {
      queued = false;
      const id = isProductPage() ? productId() : '';
      const cents = id && AmazonOffers.usdCents(extractPrice().price);
      if (lastId === id && lastCents === cents) return;
      clearTimeout(pendingSample);
      // A variant switch can update the selected ASIN before the offer.
      // Skip an unchanged price until a fresh price arrives.
      const stale = lastId && lastId !== id && lastCents === cents;
      lastId = id;
      lastCents = cents;
      if (!stale && cents) {
        pendingSample = setTimeout(async () => {
          if (!isProductPage() || productId() !== id || AmazonOffers.usdCents(extractPrice().price) !== cents) return;
          try {
            ui.syncProduct(id, cents);
            await AmazonHistory.record(id, cents);
          } catch {
            historyError = true;
            ui.refreshHistory();
          }
        }, 400);
      }
    }
    check();
    new MutationObserver(() => {
      if (!queued) {
        queued = true;
        setTimeout(check, 100);
      }
    }).observe(document.body, {childList:true, subtree:true, characterData:true, attributes:true, attributeFilter:['value']});
  }

  const money = cents => '$' + (cents / 100).toFixed(2);

  function trend(points, stats) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'history-chart');
    svg.setAttribute('viewBox', '0 0 240 48');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Prices in visit order, from ' + money(points[0].cents) + ' to ' + money(points.at(-1).cents));
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', points.map(({cents},i) => {
      const y = stats.high === stats.low ? 24 : 44 - 40 * (cents - stats.low) / (stats.high - stats.low);
      return (2 + 236 * i / (points.length - 1)) + ',' + y;
    }).join(' '));
    svg.append(line);
    return svg;
  }

  function historySection(id, price) {
    const track = h('input', {type:'checkbox', id:'dg-track', disabled:true});
    const clear = h('button', {type:'button', class:'btn secondary', id:'dg-clear-history', disabled:true}, 'Clear all price history');
    const data = h('div', {class:'history-data', role:'status'});
    const panel = h('section', {id:'dg-history', 'aria-labelledby':'dg-history-title'},
      h('h3', {id:'dg-history-title'}, 'Price history'),
      data,
      h('div', {class:'history-controls'},
        h('label', {class:'toggle'}, track, 'Save prices on this device'), clear));

    function failure() {
      data.textContent = 'Could not access local price history. Try reloading this page.';
    }
    async function refresh() {
      try {
        const {enabled, points} = await AmazonHistory.read(id);
        track.checked = enabled;
        clear.disabled = track.disabled = false;
        if (historyError) return failure();
        const stats = AmazonHistory.summary(points, AmazonOffers.usdCents(price.price), price.savings);
        data.replaceChildren();
        if (!enabled) data.append(h('div', null, 'Recording paused.'));
        if (!stats) {
          data.append('No local prices saved for this product.');
          return;
        }
        const date = at => new Date(at).toLocaleDateString();
        if (points.length > 1) {
          data.append(trend(points, stats),
            h('strong', null, 'Low ' + money(stats.low) + ' · High ' + money(stats.high) + ' · Average ' + money(stats.average)),
            h('div', {class:'empty'}, points.length + ' prices from your visits since ' + date(points[0].at)));
        } else {
          data.append('First seen at ' + money(stats.low) + ' on ' + date(points[0].at) + '. Visit again to see a trend.');
        }
        if (stats.drop) data.append(h('div', {class:'history-drop'}, 'Price dropped ' + money(stats.drop) + ' from the previous recorded price.'));
        if (stats.questionable) data.append(h('div', {class:'history-discount'}, 'Check the discount. This price is at or above your previous average.'));
      } catch { failure(); }
    }
    track.onclick = event => { if (!event.isTrusted) event.preventDefault(); };
    track.onchange = async event => {
      if (!event.isTrusted) return;
      try {
        await AmazonHistory.enable(track.checked);
      } catch { track.checked = !track.checked; failure(); }
    };
    clear.onclick = async event => {
      if (!event.isTrusted || !confirm('Delete saved prices for all products on this device?')) return;
      try {
        clearTimeout(pendingSample);
        await AmazonHistory.clear();
        await refresh();
      } catch { failure(); }
    };
    return {panel, refresh};
  }

  // ---------- UI ----------

  let ui = null;
  let autoOpen = true;

  function buildUI() {
    const host = h('div', { id: 'amazon-digest-host' });
    host.style.cssText = 'all: initial; position: static;';
    const root = host.attachShadow({ mode: 'open' });

    const style = h('style', null, CSS);
    const titleEl = h('h2', { id: 'dg-title' });
    const closeBtn = h('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Close product digest' }, '\u00d7');
    const body = h('div', { class: 'body', id: 'dg-body' });
    const autoBox = h('input', { type: 'checkbox', id: 'dg-auto' });
    const reviewsBtn = h('button', { type: 'button', class: 'btn secondary' }, 'Go to reviews');
    const doneBtn = h('button', { type: 'button', class: 'btn primary' }, 'Close');
    const compareBtn = h('button', { type: 'button', class: 'btn secondary' }, 'Compare');

    const dialog = h('dialog', { 'aria-labelledby': 'dg-eyebrow dg-title' },
      h('header', null,
        h('div', { class: 'head-text' },
          h('p', { class: 'eyebrow', id: 'dg-eyebrow' }, 'Product digest'),
          titleEl),
        closeBtn),
      body,
      h('footer', null,
        h('label', { class: 'toggle', for: 'dg-auto' }, autoBox, 'Show automatically on product pages'),
        h('div', { class: 'actions' }, compareBtn, reviewsBtn, doneBtn)));

    const launcher = h('button', {
      type: 'button', class: 'launcher', 'aria-haspopup': 'dialog', hidden: true,
    });
    launcher.append(svgIcon(), document.createTextNode('Product digest'));

    root.append(style, dialog, launcher);
    (document.body || document.documentElement).append(host);

    let opener = null;
    const close = () => { if (dialog.open) dialog.close(); };

    closeBtn.addEventListener('click', close);
    doneBtn.addEventListener('click', close);
    // Click on the backdrop lands on the <dialog> element itself.
    dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
    // Native cancel handles Esc; this also covers pages whose key handlers swallow it.
    dialog.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    dialog.addEventListener('close', () => {
      launcher.hidden = false;
      const target = opener && opener.isConnected ? opener : launcher;
      opener = null;
      try { target.focus({ preventScroll: true }); } catch (_) { /* ignore */ }
    });
    reviewsBtn.addEventListener('click', () => {
      close();
      const target = document.getElementById('customerReviews') || document.getElementById('reviewsMedley');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    autoBox.addEventListener('click', event => {
      if (!event.isTrusted) event.preventDefault();
    });
    autoBox.addEventListener('change', event => {
      if (!event.isTrusted) return;
      autoOpen = autoBox.checked;
      setAutoOpen(autoOpen);
    });
    launcher.addEventListener('click', event => { if (event.isTrusted) open(launcher); });

    let history, displayedId, displayedCents, displayedRating, displayedTitle;
    function refreshDisplay() {
      const unit = unitPrice && AmazonUnitPrice.estimate(displayedTitle,displayedCents);
      const priceUnit = body.querySelector('.unit-price');
      if (priceUnit) {
        priceUnit.hidden = !unit;
        priceUnit.textContent = unit?.label || '';
        priceUnit.title = unit?.explanation || '';
      }
      const target = body.querySelector('.weighted-rating');
      if (!target) return;
      const stars = displayedRating.value;
      const votes = AmazonRank.count(displayedRating.count);
      const score = AmazonRank.weighted(stars,votes,strength);
      target.textContent = score ? ' · Weighted ' + score.toFixed(2) : '';
      target.title = AmazonRank.explain(stars,votes,strength);
    }
    function open(from) {
      if (!dialog.isConnected) (document.body || document.documentElement).append(host);
      const data = extract();
      const id = productId();
      compareBtn.hidden = !/^[A-Z0-9]{10}$/i.test(id);
      compareBtn.onclick = event => {
        if (event.isTrusted && !compareBtn.hidden) AmazonCompare.fromDigest(id.toUpperCase(), data);
      };
      titleEl.textContent = data.title || 'This product';
      displayedId = id;
      displayedCents = AmazonOffers.usdCents(data.price.price);
      history = historySection(id, data.price);
      displayedRating = data.rating;
      displayedTitle = data.title;
      body.replaceChildren(...renderBody(data, history.panel));
      refreshDisplay();
      history.refresh();
      autoBox.checked = autoOpen;
      reviewsBtn.hidden = !(document.getElementById('customerReviews') || document.getElementById('reviewsMedley'));
      if (!dialog.open) {
        opener = from || (document.activeElement !== document.body ? document.activeElement : null);
        launcher.hidden = true;
        dialog.showModal();
        body.scrollTop = 0;
      }
    }

    function syncProduct(id, cents) {
      if (dialog.open && (id !== displayedId || cents !== displayedCents)) open();
    }

    return { open, autoBox, launcher, syncProduct, refreshDisplay, refreshHistory: () => dialog.open && history?.refresh() };
  }

  function svgIcon() {
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M4 4h16v2H4zm0 5h16v2H4zm0 5h10v2H4zm0 5h10v2H4zm13-4l4 3-4 3z');
    svg.append(path);
    return svg;
  }

  function starsEl(value) {
    const pct = Math.max(0, Math.min(100, (value / 5) * 100));
    const fill = h('span', null, '\u2605\u2605\u2605\u2605\u2605');
    fill.style.width = pct + '%';
    return h('span', { class: 'stars', 'aria-hidden': 'true' }, '\u2605\u2605\u2605\u2605\u2605', fill);
  }

  function factList(pairs) {
    const rows = pairs.filter(([, v]) => v);
    if (!rows.length) return null;
    return h('dl', { class: 'facts' }, rows.map(([k, v]) => [h('dt', null, k), h('dd', null, v)]));
  }

  function section(title, id, ...content) {
    const items = content.flat(Infinity).filter(Boolean);
    if (!items.length) return null;
    return h('section', { 'aria-labelledby': id }, h('h3', { id }, title), items);
  }

  function renderBody(d, historyPanel) {
    const out = [];
    const { price, listPrice, savings } = d.price;

    let ratingNode = null;
    if (d.rating.value != null) {
      const label = `${d.rating.value} out of 5 stars` + (d.rating.count ? `, ${d.rating.count} ratings` : '');
      ratingNode = h('span', null, starsEl(d.rating.value), ' ', label,
        h('span', {class:'weighted-rating'}));
    } else if (d.rating.count) {
      ratingNode = `${d.rating.count} ratings`;
    }

    const priceRow = price
      ? h('div', { class: 'price-row' },
          h('span', { class: 'price' }, price),
          h('span', { class: 'unit-price', hidden:true }),
          listPrice ? h('span', { class: 'list-price' }, h('span', { class: 'sr' }, 'List price '), listPrice) : null,
          savings ? h('span', { class: 'savings' }, `Save ${savings}%`) : null)
      : h('p', { class: 'empty' }, 'Price not shown on this page (check other buying options).');

    const summary = h('div', { class: 'summary' + (d.image ? '' : ' no-image') },
      d.image ? h('img', { class: 'thumb', src: d.image, alt: '' }) : null,
      h('div', null,
        priceRow,
        factList([
          ['Brand', d.brand],
          ['Rating', ratingNode],
          ['Availability', d.buying.availability],
        ])));
    out.push(summary, historyPanel);

    if (d.specs.length) {
      out.push(section('Key specs', 'dg-specs',
        h('dl', { class: 'specs' }, d.specs.map((s) => [h('dt', null, s.label), h('dd', null, s.value)]))));
    }

    if (d.highlights.length) {
      out.push(section('Highlights', 'dg-highlights',
        h('ul', { class: 'highlights' }, d.highlights.map((t) => h('li', null, t)))));
    }

    const buying = factList([
      ['Sold by', d.buying.soldBy],
      ['Ships from', d.buying.shipsFrom],
      ['Delivery', d.buying.delivery],
      ['Returns', d.buying.returns],
    ]);
    if (buying) out.push(section('Seller, shipping and returns', 'dg-buying', buying));

    const r = d.reviews;
    const reviewParts = [];
    if (r.summary) reviewParts.push(h('p', { class: 'summary-text' }, r.summary));
    if (r.aspects.length) {
      reviewParts.push(h('ul', { class: 'aspects', 'aria-label': 'Topics customers mention' },
        r.aspects.map((a) => h('li', null, a))));
    }
    if (r.histogram.length) {
      reviewParts.push(h('ul', { class: 'hist', 'aria-label': 'Rating breakdown' },
        r.histogram.map(({ stars, pct }) => {
          const fill = h('span');
          fill.style.width = pct + '%';
          return h('li', null,
            h('span', null, `${stars} star${stars === 1 ? '' : 's'}`),
            h('span', { class: 'bar', 'aria-hidden': 'true' }, fill),
            h('span', { class: 'pct' }, `${pct}%`));
        })));
    }
    if (reviewParts.length) out.push(section('What customers say', 'dg-reviews', reviewParts));

    if (out.length === 2 && !price && !d.brand && !ratingNode) {
      out.push(h('p', { class: 'empty' }, 'No product details could be read from this page yet.'));
    }
    return out.filter(Boolean);
  }

  // ---------- wiring ----------

  function openDigest(from) {
    if (!isProductPage()) return;
    if (!ui) ui = buildUI();
    ui.open(from);
  }

  let strength = AmazonRank.defaultStrength, unitPrice = false;
  async function init() {
    if (!isProductPage()) return;
    autoOpen = await getAutoOpen();
    ui = buildUI();
    if (storageAvailable()) {
      await AmazonPreferences.observeDisplay(prefs => {
        ({strength,unitPrice} = prefs);
        ui.refreshDisplay();
      });
      AmazonHistory.watch(productId, ui.refreshHistory);
      observePrices();
    }
    ui.autoBox.checked = autoOpen;
    if (autoOpen) ui.open(null);
    else ui.launcher.hidden = false;
    if (location.hash.startsWith('#amazon-filter-offer-')) {
      const requested = location.pathname.match(PRODUCT_PATH)[1].toUpperCase();
      const selected = document.querySelector('#ASIN')?.value?.toUpperCase();
      if (!selected || selected === requested) await AmazonCompare.refreshRequested(requested, extract);
    }
  }

  try {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !(AUTO_OPEN_KEY in changes)) return;
      autoOpen = changes[AUTO_OPEN_KEY].newValue !== false;
      if (ui) ui.autoBox.checked = autoOpen;
    });
    chrome.runtime.onMessage.addListener((msg) => {
      if (msg && msg.type === 'digest:open') openDigest(null);
    });
  } catch (_) { /* not running as an extension (e.g. tests) */ }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => void init(), { once: true });
  } else {
    void init();
  }
})();
