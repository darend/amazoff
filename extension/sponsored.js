// Group ads have a single disclosure above the products. Keep this separate
// from card filtering so a single paid item cannot hide a mixed carousel.
const AmazonSponsored = (() => {
  const card = '[data-component-type="s-search-result"], .s-result-item.s-asin';
  const label = '.s-widget-sponsored-label-text, .puis-sponsored-label-text, .s-sponsored-label-text, .s-sponsored-label-info-icon, [aria-label="Sponsored" i]';
  const container = '.s-result-item, [data-cel-widget], [data-csa-c-content-id], .a-carousel-container, .a-carousel-viewport, section, [role="region"], .s-main-slot > div';
  const heading = 'h1,h2,h3,h4,[role="heading"],.a-carousel-heading,.a-size-large,.a-size-medium.a-text-bold,.a-size-extra-large';
  const boundary = 'body, main, #search, #dp, #dp-container, #centerCol, .s-main-slot, [role="main"]';
  const product = card + ', .a-carousel-card, [data-asin]:not([data-asin=""]), a[href*="/dp/"], a[href*="/sspa/click"], img.s-image';
  const marker = 'data-af-sponsored-row';
  const clean = el => el.textContent.replace(/\s+/g,' ').trim();
  const title = el => /^Customers frequently viewed$/i.test(clean(el));
  const brandVideo = '.sbv-video-container, .sbv-product-container, [data-component-type*="brand-video" i], [data-component-type*="sponsored-brands" i], [data-component-type*="sbv" i], [data-cel-widget*="sbv" i]';
  const singleVideo = '[data-video-type="sponsored"], [data-component-type="sbv-video-single-product"], .sbv-video-single-product';
  const video = 'video, ' + brandVideo + ', ' + singleVideo;
  const shop = 'a, [role="link"]';
  const autoPlayers = new WeakSet();
  // Amazon may start playback from script without an autoplay attribute.
  // Remember the signal after pausing so a later render keeps the slot hidden.
  function watchPlayback(render) {
    document.addEventListener('play', event => {
      const player = event.target;
      if (!(player instanceof HTMLVideoElement) || !player.closest('.s-main-slot')) return;
      if (player.closest('[data-af-sponsored-row="hidden"]')) {
        player.pause();
      } else if (player.muted && !player.controls && !autoPlayers.has(player)) {
        autoPlayers.add(player);
        render();
      }
    }, true);
  }

  // A Sponsored Brands video, logo or ad redirect can precede the disclosure.
  // Find the whole placement without walking up into adjacent search results.
  function brandPlacement(disclosure) {
    if (!disclosure.closest('.s-main-slot, #search')) return null;
    const slot = disclosure.closest('.s-main-slot > *, #search > *');
    if (!slot || slot.matches(boundary)) return null;
    for (let box = disclosure.parentElement; box && !box.matches(boundary); box = box.parentElement) {
      if (box.matches(card) || box.querySelector(card)) break;
      if (box.matches(container + ', .s-widget-container, [data-component-type]')) {
        const media = box.querySelector(video);
        const shopLink = [...box.querySelectorAll(shop)].find(link =>
          /^Shop\s+\S/i.test(clean(link)) || link.matches('a[href*="/stores/"]'));
        const isBefore = el => el && (el.compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING);
        const hasProducts = [...box.querySelectorAll(product)].some(el =>
          disclosure.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING);
        if ((isBefore(media) && hasProducts) ||
            (shopLink && (hasProducts || media) && (box === slot || box.matches('.s-result-item')))) {
          return box;
        }
      }
      if (box === slot) break;
    }
    return null;
  }

  // A video can be a sibling of the sponsored products, or in the same
  // search slot but outside the labeled widget. Collapse the layout slot.
  function includeVideoSlots(rows) {
    // Single-product ads include a normal-looking title inside the ad.
    // Use the explicit disclosure before applying generic title safeguards.
    for (const ad of document.querySelectorAll(singleVideo)) {
      const row = ad.closest('.s-result-item');
      if (!row || row.matches(card) || row.querySelector(card + ', .s-pagination-container')) continue;
      for (const inner of rows) if (row.contains(inner)) rows.delete(inner);
      rows.add(row);
    }
    const protectedContent = card + ', .a-carousel-card, [data-cy="title-recipe"], .s-pagination-container';
    for (const slot of document.querySelectorAll('.s-main-slot > *')) {
      if (slot.matches(protectedContent) || slot.querySelector(protectedContent)) continue;
      const player = slot.querySelector('video');
      const branded = slot.matches(brandVideo) || slot.querySelector(brandVideo);
      if (!player && !branded) continue;
      const next = slot.nextElementSibling;
      const sameSlot = [...rows].some(row => slot.contains(row) &&
        (row.contains(player) || row.querySelector('a[href*="/stores/"], .sbv-product-container')));
      const linked = next && [...rows].some(row => next.contains(row) &&
        row.querySelector('a[href*="/stores/"], .sbv-product-container'));
      const standalone = !slot.querySelector('a[href*="/dp/"], img.s-image, h2, h3');
      const beforeMore = next && /^More results$/i.test(clean(next));
      const autoplay = autoPlayers.has(player) || (player?.autoplay && (player.muted || player.defaultMuted));
      const adLink = slot.querySelector('a[href*="/sspa/click"], a[href*="amazon-adsystem.com/"]');
      if (branded || sameSlot || (standalone && (linked || adLink || (autoplay && beforeMore)))) {
        for (const row of rows) if (slot.contains(row)) rows.delete(row);
        rows.add(slot);
      }
    }
  }

  function findRows() {
    const rows = new Set();
    const disclosures = new Set(document.querySelectorAll(label));
    // Some versions use plain text next to the info icon and a styled span
    // for the heading. Require both strings in the same bounded group.
    const plain = document.evaluate('//text()[normalize-space(.)="Sponsored" or starts-with(normalize-space(.),"Sponsored |")]',
      document.body, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    for (let i = 0; i < plain.snapshotLength; i++) {
      disclosures.add(plain.snapshotItem(i).parentElement);
    }
    for (const disclosure of disclosures) {
      if (disclosure.closest(card + ', .a-carousel-card, [data-cy="title-recipe"], a[href*="/dp/"]')) continue;
      const brand = brandPlacement(disclosure);
      if (brand) {
        rows.add(brand);
        continue;
      }
      for (let box = disclosure.parentElement; box && !box.matches(boundary); box = box.parentElement) {
        const first = box.querySelector(product);
        if (!first) continue;
        // Only a label before the first product can sponsor the entire row.
        if (first.contains(disclosure) || !(disclosure.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
        const named = [...box.querySelectorAll(heading + ', span')].some(h =>
          (h.compareDocumentPosition(disclosure) & Node.DOCUMENT_POSITION_FOLLOWING) && title(h));
        if (named || (box.matches(container) && disclosure.matches(label))) {
          rows.add(box);
          break;
        }
        if (box.matches('.s-result-item, .s-main-slot > div, section')) break;
      }
    }
    includeVideoSlots(rows);
    return rows;
  }

  function refresh(enabled) {
    const rows = findRows();
    for (const old of document.querySelectorAll('[' + marker + ']')) {
      if (!rows.has(old)) old.removeAttribute(marker);
    }
    for (const row of rows) {
      row.setAttribute(marker, enabled ? 'hidden' : 'shown');
      if (enabled) row.querySelectorAll('video').forEach(player => player.pause());
    }
    return enabled ? rows.size : 0;
  }

  function changed(record) {
    if (record.target.parentElement?.closest('[' + marker + ']') || record.target.hasAttribute?.(marker)) return true;
    if (record.type === 'attributes') return record.target.matches(label + ', ' + singleVideo);
    const relevant = label + ', ' + heading + ', ' + product + ', ' + video + ', a[href*="/stores/"]';
    return [...record.addedNodes, ...record.removedNodes].some(el =>
      (el.nodeType === 1 && (el.matches(relevant) || el.querySelector(relevant))) ||
      /^(Sponsored|Customers frequently viewed)$/i.test(el.textContent?.trim()));
  }

  return {refresh, changed, label, card, watchPlayback};
})();
