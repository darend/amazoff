(async () => {
  const {defaults, keys} = AmazonPreferences;
  const prefs = await AmazonPreferences.load();

  const {card, label} = AmazonSponsored;
  const banner = '.s-result-item.AdHolder, [data-component-type="sp-sponsored-result"], .sbv-product-container, [data-component-type="s-brand-ad"]';
  const bar = document.createElement('div');
  bar.id = 'amazon-filter-bar';
  const ui = bar.attachShadow({mode:'open'});
  ui.innerHTML = `<style>
    :host {container-type:inline-size;font:13px/1.4 system-ui,sans-serif;color:#173431}
    * {box-sizing:border-box}
    form {margin:0}
    [hidden] {display:none!important}
    section {background:white;border:1px solid #c6ded9;border-radius:14px;overflow:hidden;box-shadow:0 2px 5px #12483f0a}
    header,.identity,strong,output,.switches,.switches label,button {display:flex;align-items:center}
    header {background:#f2f9f7;padding:11px 18px;gap:14px;border-bottom:1px solid #dcece8;flex-wrap:wrap}
    .identity {gap:18px;margin-right:auto}
    strong {gap:8px;font-size:19px;letter-spacing:-.65px;color:#093e39}
    output {gap:10px;color:#496560;font-variant-numeric:tabular-nums}
    output b {background:#d9efe9;color:#075f52;padding:3px 9px;border-radius:20px;font-weight:650}
    .switches {gap:20px;flex-wrap:wrap}
    .switches label {gap:7px;cursor:pointer;font-weight:550}
    input,select,button {font:inherit;color:inherit;margin:0}
    input[type=checkbox] {appearance:none;width:30px;height:18px;border-radius:20px;background:#849994;cursor:pointer;padding:3px}
    input[type=checkbox]::before {content:"";display:block;width:12px;height:12px;border-radius:50%;background:white;box-shadow:0 1px 2px #0002}
    input:checked {background:#087568}
    input:checked::before {transform:translateX(12px)}
    button {border:none;background:none;cursor:pointer;color:#345d56;font-weight:550;gap:6px;padding:5px 7px;border-radius:6px}
    button:hover {background:#deeee9;color:#07594e}
    .actions {display:flex;gap:5px;border-left:1px solid #c8ded9;padding-left:12px}
    svg {width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .fields,.group,.line {display:grid;gap:12px}
    .fields {grid-template-columns:1.5fr .65fr 1fr;padding:14px 18px 16px;gap:20px}
    .group {grid-template-columns:repeat(2,minmax(0,1fr))}
    .criteria {grid-template-columns:1fr .9fr 1.65fr}
    .group + .group {border-left:1px solid #dfebe8;padding-left:20px}
    .group label,.line label {display:grid;gap:5px;font-size:12px;font-weight:600;color:#425f5a;min-width:0}
    select,input:not([type=checkbox]) {width:100%;min-width:0;height:35px;border:1px solid #bdcfcc;background:white;padding:0 10px;border-radius:7px;font-size:13px;font-weight:500;color:#183b35}
    input::placeholder {color:#748783;font-weight:400}
    select {appearance:none;cursor:pointer;padding-right:28px;background:linear-gradient(45deg,transparent 50%,#427169 50%) right 15px center / 5px 5px no-repeat,linear-gradient(135deg,#427169 50%,transparent 50%) right 10px center / 5px 5px no-repeat}
    select:hover,input:not([type=checkbox]):hover {border-color:#64968d}
    :focus-visible {outline:2px solid #067466;outline-offset:2px}
    .fields:has(#custom:not([hidden])) {grid-template-columns:1.35fr 1fr 1fr}
    .shipping:has(#custom[hidden]) {grid-template-columns:1fr}
    .line {grid-template-columns:repeat(auto-fit,minmax(105px,1fr));margin:10px 0}
    .note,.weights,#help,[role=alert]:not(:empty) {padding:0 18px 14px;color:#496560}
    #help {line-height:1.65}
    #help label {display:flex;flex-wrap:wrap;align-items:center;gap:8px;color:#173431;font-weight:600;margin-bottom:6px}
    #help input {width:110px}
    [role=alert]:not(:empty) {display:block;padding-top:10px;color:#984124}
    summary {cursor:pointer;color:#08665b;font-weight:600}
    @container (max-width:1190px) {
      .fields,.fields:has(#custom:not([hidden])) {grid-template-columns:1fr 1fr;gap:12px}
      .criteria {grid-column:1/-1;grid-template-columns:1fr 1fr 2fr}
      .group + .group {padding:0;border:0}
      .identity {gap:10px}
      .switches {gap:12px}
    }
    @container (max-width:1050px) {
      .switches {order:3;width:100%;gap:10px 20px}
      header {gap:10px}
      .fields:has(#custom:not([hidden])) {grid-template-columns:1fr}
    }
    @container (max-width:690px) {
      header,.fields {padding:12px}
      .fields {grid-template-columns:1fr}
      .identity {flex-wrap:wrap}
      .actions {border:none;padding:0}
      output {font-size:12px}
      .shipping:has(#custom:not([hidden])),.criteria {grid-template-columns:1fr 1fr}
      .criteria label:last-child {grid-column:1/-1}
    }
    @container (max-width:420px) {
      .identity {display:contents}
      output {order:2;width:100%}
      .actions {margin-left:auto}
      .group,.shipping:has(#custom:not([hidden])) {grid-template-columns:1fr}
      .criteria {grid-template-columns:1fr 1fr}
    }
    @media (forced-colors:active) {input[type=checkbox],select {appearance:auto} input[type=checkbox]::before {display:none}}
  </style>
  <section aria-label="AmazOff">
    <form>
      <header>
        <div class="identity">
          <strong><img src="${chrome.runtime.getURL('icons/amazoff-48.png')}" width="26" height="26" alt="">AmazOff</strong>
          <output><b></b><span></span></output>
        </div>
        <div class="switches">
          <label><input type="checkbox" name="ads">Hide sponsored</label>
          <label><input type="checkbox" name="prime">Prime only</label>
          <label><input type="checkbox" name="free">Free delivery only</label>
          <label title="Estimate from the quantity in each title"><input type="checkbox" name="unitPrice">Price per unit</label>
        </div>
        <div class="actions">
          <button id="guide" type="button" aria-expanded="false" aria-controls="help" aria-label="How ranking works" title="How ranking works">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.5v.25"/></svg>
          </button>
          <button id="reset" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5v6h6M4 11a8 8 0 1 1 2 6"/></svg>Reset</button>
        </div>
      </header>
      <span role="alert"></span>
      <div class="fields">
      <div class="group criteria">
      <label>Min ratings <input type="number" min="0" step="1" name="votes"></label>
      <label>Min stars <input type="number" min="0" max="5" step=".1" name="stars"></label>
      <label>Prefer brands <input type="text" name="brands" placeholder="Anker, Belkin"></label>
      </div>
      <div class="group shipping">
      <label>Arrives by <select name="arrives">
        <option value="any">Any time</option><option value="today">Today</option>
        <option value="tomorrow">Tomorrow</option><option value="three">Within 3 days</option>
        <option value="weekend">This weekend</option><option value="custom">Custom date</option>
      </select></label>
      <label id="custom">By <input type="date" name="deadline"></label>
      </div>
      <div class="group">
      <label>Sort by <select name="sort"><option value="weighted">Weighted rating</option><option value="votes">Rating count</option><option value="value">Best value</option><option value="original">Amazon order</option></select></label>
      <label>Other results <select name="mode"><option value="fade">Fade others</option><option value="hide">Hide others</option></select></label>
      </div>
      </div>
      <div class="note" role="status" hidden></div>
      <details class="weights"><summary>Adjust value weights</summary>
        <div class="line">
          <label>Rating <input name="ratingWeight" type="number" min="0" max="100"></label>
          <label>Price <input name="priceWeight" type="number" min="0" max="100"></label>
          <label>Ratings count <input name="volumeWeight" type="number" min="0" max="100"></label>
          <label>Prime <input name="primeWeight" type="number" min="0" max="100"></label>
        </div>
        Relative weights scale to 100 points. Set a weight to zero to ignore that factor.
      </details>
    <div id="help" hidden>
    <label>Weighting strength <input name="strength" type="number" required min="0" max="100000" step="1" aria-describedby="strength-help"> assumed ratings</label>
    <div id="strength-help">Each assumed rating is 4 stars. Higher values pull small samples closer to 4. Use 100 for the previous setting or 0 to turn weighting off. Hover over a score to see the calculation.</div>
    Counts like 1.7K are approximate. Ranked views put matches first, then preferred brands.
    Best value uses weighted stars, price compared with the cheapest rated match, rating count (capped at 10,000) and Prime. Hover over a value score for points. Check sizes and quantities before comparing prices.
    Price per unit estimates use the title and listed price. Check the selected size and pack count.
    Delivery uses local dates and includes conditional free offers.
    Brands are matched against brand labels or title words. Only loaded products in the same grid are sorted.
    </div>
    </form>
  </section>`;
  const form = ui.querySelector('form');
  function updateControls() {
    ui.querySelector('#custom').hidden = prefs.arrives !== 'custom';
    ui.querySelector('.weights').hidden = prefs.sort !== 'value';
  }
  function sync(keysToSync) {
    updateControls();
    for (const name of keysToSync) {
      const field = form.elements.namedItem(name);
      field[field.type === 'checkbox' ? 'checked' : 'value'] = prefs[name];
    }
  }
  sync(keys);
  form.onsubmit = e => e.preventDefault();
  form.addEventListener('click', event => {
    if (!event.isTrusted) event.preventDefault();
  });
  form.onchange = event => {
    const field = event.target;
    if (!event.isTrusted || !keys.includes(field.name)) return;
    if (!field.reportValidity()) {
      if (field.name === 'strength') sync(['strength']);
      return;
    }
    prefs[field.name] = field.type === 'checkbox' ? field.checked :
      field.type === 'number' ? Number(field.value) : field.value;
    updateControls();
    save([field.name]);
  };
  const guide = ui.querySelector('#guide');
  const help = ui.querySelector('#help');
  guide.onclick = () => {
    help.hidden = !help.hidden;
    guide.setAttribute('aria-expanded', String(!help.hidden));
  };
  ui.querySelector('#reset').onclick = event => {
    if (!event.isTrusted) return;
    Object.assign(prefs, defaults);
    sync(keys);
    save(keys);
  };
  async function save(names) {
    render();
    const error = ui.querySelector('[role=alert]');
    try {
      await AmazonPreferences.save(prefs, names);
      error.textContent = '';
    } catch {
      error.textContent = 'Filters could not be saved. Refresh the page and try again.';
    }
  }
  AmazonPreferences.watch(prefs, changed => {
    sync(changed);
    render();
  });

  const featuredLabel = /featured from amazon brands/i;
  const productLink = 'a[href*="/dp/"], a[href*="/gp/product/"]';
  const featuredAnchor = productLink + ', [data-asin]:not([data-asin=""]), [data-csa-c-asin], [data-cy="asin-faceout-container"]';

  // The brand showcase has a footer disclosure and no standard result cards.
  // Stop at the wrapper for each product, including its image and rating.
  function featuredCards(root) {
    const found = new Set();
    const labels = document.evaluate('.//text()[contains(., "Featured from Amazon brands")]',
      root, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
    const markers = [...root.querySelectorAll('[aria-label*="Featured from Amazon brands" i]')];
    for (let i = 0; i < labels.snapshotLength; i++) markers.push(labels.snapshotItem(i).parentElement);
    for (const marker of markers) {
      for (let box = marker.parentElement; box && box !== root; box = box.parentElement) {
        if (box.matches(card) || box.querySelector(card)) break;
        // Ratings also identify tiles when links are opaque redirects.
        const anchors = new Map();
        for (const el of box.querySelectorAll(featuredAnchor)) {
          const id = el.dataset.asin || el.dataset.csaCAsin ||
            el.href?.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})\b/i)?.[1];
          if (id) anchors.set(el, id);
        }
        if (new Set(anchors.values()).size < 2) {
          anchors.clear();
          const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            const text = walker.currentNode;
            if (/\([\d,.]+[km]?\)/i.test(text.data)) anchors.set(text.parentElement,text);
          }
        }
        if (!anchors.size) continue;
        // Each tile is the highest ancestor containing just one product.
        const ids = new Map();
        for (const [el,id] of anchors) {
          for (let n = el; n && n !== box; n = n.parentElement) {
            if (!ids.has(n)) ids.set(n,new Set());
            ids.get(n).add(id);
          }
        }
        const previous = found.size;
        for (const [node, keys] of ids) {
          if (keys.size !== 1 || ids.get(node.parentElement)?.size === 1 || node.contains(marker)) continue;
          if (node.querySelector('img, .a-price, [aria-label*="out of 5"], .a-icon-star') ||
              /\([\d,.]+[km]?\)/i.test(node.textContent)) found.add(node);
        }
        if (found.size > previous || box.matches('.s-result-item, section')) break;
      }
    }
    return found;
  }

  function read(node, featured) {
    const star = node.querySelector('[aria-label*="out of 5"], [title*="out of 5"], .a-icon-star-small .a-icon-alt, .a-icon-star .a-icon-alt, .a-icon-star-mini .a-icon-alt');
    const rating = star?.getAttribute('aria-label') || star?.title || star?.textContent || '';
    let stars = Number(rating.match(/[0-5](?:\.\d+)?(?= out of 5)/)?.[0]) || null;
    let votes = null;
    for (const el of node.querySelectorAll('[aria-label*="ratings" i], [aria-label*="reviews" i], a[href*="customerReviews"], a[href*="product-reviews"], [data-cy="reviews-block"] .a-size-mini, .s-underline-text')) {
      votes = AmazonRank.count(el.getAttribute('aria-label') || '') ?? AmazonRank.count(el.textContent);
      if (votes !== null) break;
    }
    if (featured) {
      const text = node.textContent;
      votes ??= AmazonRank.count(text.match(/\([\d,.]+[km]?\)/i)?.[0] || '');
      stars ??= Number(text.match(/([0-5]\.\d)\s*(?=\([\d,.]+[km]?\))/i)?.[1]) || null;
    }
    const brand = node.querySelector('[data-cy="brand"], [data-cy="title-recipe"] h2.s-line-clamp-1:not(a h2)')?.textContent.trim();
    const title = (node.querySelector('[data-cy="title-recipe"] a h2, h2 a') || node.querySelector('h2'))?.textContent || '';
    const words = s => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const preferred = prefs.brands.split(',').map(words).find(b => b &&
      (brand ? words(brand) === b : (' ' + words(title) + ' ').includes(' ' + b + ' ')));
    const prime = !!node.querySelector('.a-icon-prime, [aria-label="Prime" i], [data-cy="prime-badge"]');
    const score = AmazonRank.weighted(stars,votes,prefs.strength);
    const cents = prefs.unitPrice || prefs.sort === 'value' ? AmazonOffers.usdCents(AmazonProduct.cardPrice(node)) : null;
    const match = AmazonRank.matches({stars,votes,prime},prefs) &&
      (!(prefs.free || prefs.arrives !== 'any') || AmazonDelivery.matches(AmazonProduct.cardDelivery(node),prefs));
    return {node,score,votes,preferred,match,stars,brand,title,prime,cents};
  }

  const positions = new WeakMap();
  let sequence = 0;
  function order(items) {
    const metric = prefs.sort === 'votes' ? 'votes' : prefs.sort === 'value' ? 'value' : 'score';
    if (metric === 'value') {
      const eligible = items.filter(item => item.match && item.score && item.cents);
      const lowest = eligible.length && Math.min(...eligible.map(item => item.cents));
      for (const item of items) {
        const result = AmazonRank.value(item,lowest,prefs);
        item.value = result?.score;
        item.explanation = result?.explanation;
      }
      if (eligible.length > 1) {
        const top = Math.max(...eligible.map(item => item.value ?? -1));
        for (const item of eligible) item.best = item.value === top;
      }
    }
    for (const item of items) decorate(item);
    const sorted = [...items].sort((a,b) => {
      const original = positions.get(a.node) - positions.get(b.node);
      if (prefs.sort === 'original') return original;
      return b.match - a.match || !!b.preferred - !!a.preferred ||
        (b[metric] ?? -1) - (a[metric] ?? -1) || original;
    });
    // Preserve non-product slots, including pagination and carousel widgets.
    const slots = items.map(({node},i) => {
      if (sorted[i].node === node) return null;
      const slot = document.createComment('af');
      node.replaceWith(slot);
      return slot;
    });
    slots.forEach((slot,i) => slot?.replaceWith(sorted[i].node));
  }

  function decorate(item) {
    const {node} = item;
    let badge = node.querySelector('.af-score');
    const unit = prefs.unitPrice && AmazonUnitPrice.estimate(item.title,item.cents);
    const info = [
      unit?.label,
      item.value != null ? (item.best ? 'Best value ' : 'Value ') + item.value.toFixed(1) + '/100' : '',
      item.score ? 'Weighted ' + item.score.toFixed(2) : '',
      item.preferred ? 'Preferred brand' : ''
    ].filter(Boolean).join(' · ');
    if (!info) badge?.remove();
    else {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'af-score';
        const target = node.querySelector('[data-cy="reviews-block"], [data-cy="title-recipe"]');
        if (target) target.after(badge);
        else node.prepend(badge);
      }
      badge.classList.toggle('af-best',!!item.best);
      badge.title = [unit?.explanation, AmazonRank.explain(item.stars,item.votes,prefs.strength), item.explanation].filter(Boolean).join('\n');
      if (badge.firstChild?.nodeValue !== info) badge.textContent = info;
    }
    AmazonCompare.attach(item, badge);
  }

  let previousFeatured = new Set();
  function render() {
    let removed = AmazonSponsored.refresh(prefs.ads);
    const root = document.querySelector('.s-main-slot') || document.querySelector('#search');
    if (!root) return;
    if (bar.nextElementSibling !== root) root.before(bar);
    let matches = 0, total = 0;
    const groups = new Map();
    const featured = featuredCards(root);
    for (const tile of previousFeatured) {
      if (featured.has(tile)) continue;
      for (const attr of ['data-af-dim','data-af-hidden']) tile.removeAttribute(attr);
    }
    previousFeatured = featured;
    for (const node of [...root.querySelectorAll(card + ', ' + banner), ...featured]) {
      if (node.parentElement.closest(card + ', ' + banner)) continue;
      if (node.closest('[data-af-sponsored-row]')) {
        node.removeAttribute('data-af-hidden');
        node.removeAttribute('data-af-dim');
        node.querySelector('.af-score')?.remove();
        node.querySelector('.af-compare')?.remove();
        continue;
      }
      const ad = node.matches(banner) || !!node.querySelector(label);
      if (!positions.has(node)) positions.set(node, sequence++);
      if (ad) {
        node.toggleAttribute('data-af-hidden', prefs.ads);
        if (prefs.ads) removed++;
        node.querySelector('.af-score')?.remove();
        node.querySelector('.af-compare')?.remove();
        node.removeAttribute('data-af-dim');
        continue;
      }
      const item = read(node, featured.has(node));
      total++;
      if (item.match) matches++;
      node.toggleAttribute('data-af-hidden', !item.match && prefs.mode === 'hide');
      node.toggleAttribute('data-af-dim', !item.match && prefs.mode === 'fade');
      if (featured.has(node)) continue;
      if (!groups.has(node.parentNode)) groups.set(node.parentNode, []);
      groups.get(node.parentNode).push(item);
    }
    groups.forEach(order);
    const notes = [];
    if (prefs.arrives === 'custom' && !prefs.deadline) notes.push('Choose a delivery date.');
    if (prefs.sort === 'value' && !keys.some(k => k.endsWith('Weight') && prefs[k])) notes.push('Set at least one value weight above zero.');
    const note = ui.querySelector('.note');
    note.textContent = notes.join(' ');
    note.hidden = !notes.length;
    ui.querySelector('output b').textContent = matches + ' of ' + total + ' match';
    ui.querySelector('output span').textContent = removed + ' sponsored hidden';
    observer.takeRecords();
  }
  let pending = false;
  AmazonSponsored.watchPlayback(render);
  const observer = new MutationObserver(records => {
    if (pending) return;
    const relevant = card + ', ' + banner + ', .s-main-slot, #search, ' + label + ', [data-cy="reviews-block"], .a-icon-prime, [aria-label="Prime" i], ' + featuredAnchor;
    if (bar.isConnected && !records.some(record =>
      AmazonSponsored.changed(record) ||
      [...previousFeatured].some(tile => tile.contains(record.target)) ||
      record.type === 'characterData' && (record.target.parentElement?.closest('.a-price') ||
        ((prefs.free || prefs.arrives !== 'any') && record.target.parentElement?.closest(AmazonProduct.deliverySelector) &&
          !record.target.parentElement.closest('[id*="countdown" i], [class*="countdown" i]'))) ||
      record.type === 'childList' && record.target.closest(card) ||
      record.type === 'attributes' && record.target.closest(card) ||
      [...record.addedNodes, ...record.removedNodes].some(el =>
        featuredLabel.test(el.textContent) || (el.nodeType === 1 && (el.matches(relevant) || el.querySelector(relevant))))
    )) return;
    pending = true;
    setTimeout(() => {pending = false; render();}, 120);
  });
  observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributeFilter:['href','data-csa-c-price-to-pay','aria-label','data-asin','data-video-type','data-component-type']});
  render();
})();
