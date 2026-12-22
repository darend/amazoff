const AmazonProduct = (() => {
  function linkedId(link) {
    if (link?.origin !== location.origin) return;
    return link.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([a-z0-9]{10})(?:\/|$)/i)?.[1].toUpperCase();
  }

  // Title or purchase-price links identify the displayed offer. Color swatches
  // can point to several other ASINs under the same search result.
  function cardId(node) {
    const title = node.querySelectorAll('[data-cy="title-recipe"] a[href]:has(h2), h2 a[href], a[href]:has(> h2)');
    for (const link of title) {
      const id = linkedId(link);
      if (id) return id;
    }
    const primary = linkedId(node.querySelector('[data-cy="price-recipe"] a:has(.a-price)')) ||
      node.dataset.asin?.toUpperCase() || linkedId(node.querySelector('a:has(img.s-image)'));
    if (primary) return primary;
    const ids = new Set(Array.from(node.querySelectorAll('a[href]:not(.af-score a)'), linkedId).filter(Boolean));
    return ids.size === 1 ? ids.values().next().value : undefined;
  }

  function cardPrice(node) {
    const recipe = node.querySelector('[data-cy="price-recipe"]') || node;
    const amount = recipe.querySelector('[data-csa-c-price-to-pay]')?.dataset.csaCPriceToPay;
    if (amount && /^\d+(?:\.\d{1,2})?$/.test(amount)) return '$' + Number(amount).toFixed(2);
    return AmazonOffers.priceFrom(recipe.querySelector('.a-price:not(.a-text-price)'));
  }

  function fromCard(id, item) {
    const {node,title,brand,stars,votes,prime} = item;
    const price = cardPrice(node);
    const img = node.querySelector('img.s-image');
    return {id,title:title.trim(),brand,stars,votes,prime,price,image:img?.currentSrc || img?.src,delivery:cardDelivery(node),soldBy:cardSeller(node,id)};
  }

  // Amazon.com's p_6 seller refinement. This also occurs as a marketplace
  // ID, so only interpret it in merchant fields on the matching cart offer.
  const amazonMerchant = 'ATVPDKIKX0DER';
  const visibleSource = el => !el.closest('[hidden], .aok-hidden, [aria-hidden="true"], .af-score, h2');

  function cardSeller(node, id) {
    const merchants = new Set();
    for (const form of node.querySelectorAll('form[action]')) {
      if (!visibleSource(form)) continue;
      if (!URL.canParse(form.action)) continue;
      const url = new URL(form.action);
      if (url.origin !== location.origin || url.pathname !== '/cart/add-to-cart') continue;
      const asins = form.querySelectorAll('input[name="items[0.base][asin]"]');
      if (!id || asins.length !== 1 || asins[0].value !== id ||
          !form.querySelector('input[name="items[0.base][offerListingId]"]')?.value) continue;
      for (const field of form.querySelectorAll('input[name="merchantId"], [data-csa-c-merchant-id]')) {
        const value = field.dataset.csaCMerchantId ?? field.value;
        if (/^[A-Z0-9]{10,20}$/.test(value)) merchants.add(value);
      }
    }
    const names = new Set();
    const candidates = node.querySelectorAll('[data-cy="seller-name"], [data-cy="sold-by"], [data-cy="seller-recipe"], a[href*="/sp?seller="]');
    for (const el of candidates) {
      if (visibleSource(el)) names.add(AmazonOffers.seller(el.textContent));
    }
    if (/sold by/i.test(node.textContent)) {
      for (const el of node.querySelectorAll('span,div')) {
        if (el.childElementCount > 1 || el.firstElementChild?.matches('.af-score, h2')) continue;
        const line = el.textContent.trim();
        if (line.length < 100 && /^(?:ships from and )?sold by\s*:?\s+\S/i.test(line) && visibleSource(el))
          names.add(AmazonOffers.seller(line));
      }
    }
    names.delete('');
    const amazon = merchants.has(amazonMerchant);
    const [soldBy] = names;
    if (merchants.size > 1 || names.size > 1 ||
        (soldBy && merchants.size && AmazonOffers.isAmazon(soldBy) !== amazon)) return '';
    return soldBy || (amazon ? 'Amazon.com' : '');
  }

  const messagesSelector = '.udm-primary-delivery-message, .udm-secondary-delivery-message, .udm-fastest-delivery-message';
  const blockSelector = '[data-cy="delivery-block"], [data-cy="delivery-recipe"]';
  const deliverySelector = messagesSelector + ', ' + blockSelector;

  function cardDelivery(node) {
    const lines = Array.from(node.querySelectorAll(messagesSelector), AmazonOffers.offerText).filter(Boolean);
    const text = lines.length ? lines.join(' · ') : AmazonOffers.offerText(node.querySelector(blockSelector));
    return AmazonOffers.delivery(text).slice(0,300);
  }

  function digestItem(id,data) {
    const {title,brand,image,specs,rating,price,buying} = data;
    return {id,title,brand,image,specs,price:price.price,stars:rating.value,
      delivery:buying.delivery,soldBy:AmazonOffers.seller(buying.soldBy),shipsFrom:buying.shipsFrom,
      votes:AmazonRank.count(rating.count),prime:AmazonOffers.prime(document)};
  }

  const selectedId = () => document.querySelector('#ASIN')?.value?.toUpperCase();

  // A null response pauses checks. An empty result leaves just this offer unchanged.
  async function loadOffer(item, signal) {
    const response = await fetch('/dp/' + item.id, {
      mode:'same-origin', signal:AbortSignal.any([signal, AbortSignal.timeout(9000)])
    });
    if ([403,429,503].includes(response.status)) return null;
    if (!response.ok) return {};
    const template = document.createElement('template');
    template.innerHTML = await response.text();
    const root = template.content;
    if (!root.querySelector('#productTitle') || root.querySelector('#captchacharacters, form[action*="validateCaptcha"]')) return null;
    const asin = root.querySelector('#ASIN')?.value || new URL(response.url).pathname.split('/dp/')[1]?.split('/')[0];
    if (asin?.toUpperCase() !== item.id) return {};
    const fresh = {...AmazonOffers.read(root), price:AmazonOffers.currentPrice(root), prime:AmazonOffers.prime(root)};
    if (!AmazonOffers.canRefresh(item,fresh)) return {};
    return AmazonOffers.offer(fresh, Date.now());
  }

  return {cardId, cardPrice, deliverySelector, cardDelivery, fromCard, digestItem, selectedId, loadOffer};
})();
