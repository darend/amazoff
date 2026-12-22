const AmazonOffers = (() => {
  const clean = text => (text || '').replace(/\s+/g, ' ').trim();

  function seller(text) {
    return clean(text).replace(/^.*?\bsold by\s*:?\s*/i, '')
      .replace(/\blearn more about (?:the |this )?sell(?:er)?[.…]*/gi, ' ')
      .replace(/(?:^|\s+)(?:(?:and )?(?:fulfilled by|ships from)\b|[\d,.]+[km]?\+?\s+(?:orders fulfilled|years? on Amazon)).*$/i, '')
      .replace(/\s+/g, ' ').trim()
      .replace(/\.$/, '').trim().replace(/^(.+?)\s+\1$/i, '$1');
  }

  const isAmazon = name => /^Amazon(?:\.com)?(?: Services)?(?:,? (?:LLC|Inc\.?))?$/i.test(name);

  // Read only offer copy, including when parsing a detached product page.
  const excluded = 'script,style,noscript,template,.a-popover-preload,.aok-hidden,[hidden]';
  function offerText(el) {
    if (!el || el.closest(excluded)) return '';
    function collect(node) {
      if (node.nodeType === 3) return node.data;
      if (node.nodeType !== 1 || node.matches(excluded)) return '';
      return Array.from(node.childNodes, collect).join(' ');
    }
    return clean(collect(el));
  }

  function delivery(text) {
    // Older saved cards may contain inline styles or script data.
    if (/[{}]|@media\b|window\./i.test(text)) return '';
    const lines = clean(text)
      .split(/·|\bor\b(?!\s+(?:more|above|over)\b)|\s+(?=(?:fastest|free) delivery\b)/i)
      .map(line => line.replace(/\s*\b(?:order within|order in the next)\b.*$/i, '')
        .replace(/\s*\bdetails\s*$/i, '').trim().replace(/\s+([.,])/g, '$1').replace(/\.$/, ''))
      .filter(Boolean);
    return [...new Set(lines)].join(' · ');
  }

  function normalize(item) {
    return {
      soldBy: seller(item.soldBy),
      shipsFrom: clean(item.shipsFrom).replace(/^ships from\s*:?\s*/i, ''),
      delivery: delivery(item.delivery)
    };
  }

  function read(root) {
    function first(...selectors) {
      return firstValid(clean, ...selectors);
    }
    function firstValid(parse, ...selectors) {
      for (const selector of selectors) {
        for (const el of root.querySelectorAll(selector)) {
          const value = parse(offerText(el));
          if (value) return value;
        }
      }
      return '';
    }
    const soldBy = firstValid(seller, '#sellerProfileTriggerId',
      '#merchantInfoFeature_feature_div a[href*="seller="]',
      '[offer-display-feature-name="desktop-merchant-info"] .offer-display-feature-text',
      '#merchantInfoFeature_feature_div .offer-display-feature-text',
      '#tabular-buybox [tabular-attribute-name="Sold by"] .tabular-buybox-text',
      '#merchant-info');
    const shipsFrom = first('[offer-display-feature-name="desktop-fulfiller-info"] .offer-display-feature-text',
      '#fulfillerInfoFeature_feature_div .offer-display-feature-text',
      '#tabular-buybox [tabular-attribute-name="Ships from"] .tabular-buybox-text');
    const primary = first('#mir-layout-DELIVERY_BLOCK-slot-PRIMARY_DELIVERY_MESSAGE_LARGE',
      '#deliveryBlockMessage .udm-primary-delivery-message', '#deliveryBlockMessage');
    const secondary = first('#mir-layout-DELIVERY_BLOCK-slot-SECONDARY_DELIVERY_MESSAGE_LARGE',
      '#deliveryBlockMessage .udm-secondary-delivery-message');
    const times = [...new Set([primary,secondary].map(delivery).filter(Boolean))];
    return normalize({soldBy, shipsFrom, delivery:times.join(' · ')});
  }

  const text = el => clean(el?.textContent);
  function priceFrom(el) {
    if (!el) return '';
    const off = text(el.querySelector('.a-offscreen'));
    if (/\d/.test(off)) return off;
    const whole = text(el.querySelector('.a-price-whole')).replace(/[.,]$/, '');
    if (whole) {
      const sym = text(el.querySelector('.a-price-symbol')) || '$';
      const frac = text(el.querySelector('.a-price-fraction'));
      return sym + whole + (frac ? '.' + frac : '');
    }
    const own = text(el);
    return /\d/.test(own) && own.length < 40 ? own : '';
  }

  function usdCents(text) {
    const match = clean(text).match(/^\$\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\s*\.\s*(\d{2}))?$/);
    if (!match) return null;
    const cents = Number(match[1].replaceAll(',', '')) * 100 + Number(match[2] || 0);
    return Number.isSafeInteger(cents) ? cents : null;
  }

  function currentPrice(root) {
    const current = [
      '#corePriceDisplay_desktop_feature_div .priceToPay',
      '#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price)',
      '#corePrice_desktop .a-price:not(.a-text-price)',
      '#corePrice_feature_div .a-price:not(.a-text-price)',
      '#apex_desktop .priceToPay',
      '#apex_desktop .a-price:not(.a-text-price)',
      '#priceblock_dealprice',
      '#priceblock_ourprice',
      '#price_inside_buybox',
      '#kindle-price',
      '#tp_price_block_total_price_ww .a-price',
    ];
    let price = '';
    for (const sel of current) {
      price = priceFrom(root.querySelector(sel));
      if (price) break;
    }
    return price;
  }

  function safeImage(src) {
    if (!src || src.length > 2048) return '';
    try {
      const url = new URL(src);
      if (url.protocol === 'https:' && !url.username && !url.password &&
          /(^|\.)(media-amazon|ssl-images-amazon)\.com$/i.test(url.hostname)) {
        return url.origin + url.pathname;
      }
    } catch { /* Ignore unrecognized image URLs. */ }
    return '';
  }

  const revision = item => item?.revision ?? item?.updated ?? item?.saved;

  // A price, seller, delivery promise and Prime status describe one offer.
  // Never carry individual fields from one offer into another.
  function offer(item, time) {
    return {price:item.price || '', ...normalize(item), prime:!!item.prime, offerAt:time};
  }

  function complete(item) {
    return usdCents(item.price) !== null && !!seller(item.soldBy) && !!delivery(item.delivery);
  }

  function canRefresh(previous, item) {
    return complete(item) && (!previous?.shipsFrom || !!normalize(item).shipsFrom);
  }

  function snapshot(previous, item, now) {
    const next = {...previous, id:item.id, saved:previous?.saved ?? now, updated:now};
    for (const key of ['title','brand','specs']) {
      if (item[key]?.length) next[key] = item[key];
    }
    next.image = safeImage(item.image) || safeImage(previous?.image);
    if (!previous || (item.stars && item.votes)) {
      next.stars = item.stars;
      next.votes = item.votes;
    }
    if (!previous || canRefresh(previous,item)) {
      Object.assign(next, offer(item, now));
    } else {
      next.offerAt = previous.offerAt ?? previous.updated ?? previous.saved;
    }
    return next;
  }

  const prime = root => !!root.querySelector("#buybox .a-icon-prime, #apex_desktop .a-icon-prime, #deliveryBlockMessage .a-icon-prime");
  return {seller, isAmazon, offerText, delivery, normalize, read, prime, currentPrice, priceFrom, usdCents,
    safeImage, revision, offer, complete, canRefresh, snapshot};
})();
if (typeof module !== 'undefined') module.exports = AmazonOffers;
