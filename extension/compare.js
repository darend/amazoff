const AmazonCompare = (() => {
  const prefix = 'compare.';
  const requestPrefix = 'offerRequest.';
  // Keep price history out of comparison reads, especially on search pages.
  async function comparisonKeys() {
    const local = chrome.storage.local;
    const keys = local.getKeys ? await local.getKeys() : Object.keys(await local.get(null));
    return keys.filter(key => key.startsWith(prefix) || key.startsWith(requestPrefix));
  }
  const products = new Map();
  const maxProducts = 10;
  const {revision} = AmazonOffers;
  const host = document.createElement('div');
  host.id = 'amazon-comparison';
  const ui = host.attachShadow({mode:'open'});
  ui.innerHTML = `<style>
    :host {all:initial}
    button,dialog {font: 14px/1.45 system-ui,sans-serif;color:#173431}
    button {cursor:pointer;border:1px solid #abc7c1;border-radius:9px;padding:7px 14px;background:white}
    button:hover {background:#e7f6f1}
    #open {position:fixed;right:24px;bottom:24px;z-index:2147483646;background:#08665b;
      color:white;font-weight:650;border:none;padding:12px 20px;border-radius:24px;box-shadow:0 4px 18px #1235}
    #open:hover {background:#05483f}
    dialog {padding:0;border:none;border-radius:18px;width:var(--width,780px);max-width:94vw;max-height:90vh;
      background:white;box-shadow:0 20px 80px #102c2855}
    dialog[open] {display:flex;flex-direction:column}
    dialog::backdrop {background:#0a221fab}
    header,footer {display:flex;align-items:center;gap:16px;justify-content:space-between;padding:16px 22px}
    header,.options {flex-wrap:wrap}
    .options {display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 20px 12px}
    .options label {display:flex;align-items:center;gap:6px;font-size:13px}
    input {accent-color:#08665b}
    #clear {font-size:13px;color:#923621;padding:5px 10px}
    #message:not(:empty) {padding:0 20px 12px;color:#82451c}
    tr:nth-child(2) small {font-weight:400;letter-spacing:normal}
    h2 {margin:0;font-size:21px;letter-spacing:-.5px}
    #count {color:#08665b;background:#e7f6f1;padding:3px 9px;border-radius:12px;font:600 13px system-ui;vertical-align:middle}
    footer {color:#526a66;font-size:12px;background:#f5f9f8;padding:12px 20px}
    .scroll {overflow:auto;overscroll-behavior:contain;border-top:1px solid #deebe8}
    table {border-spacing:0;table-layout:fixed;width:100%;font:inherit;color:inherit;font-variant-numeric:tabular-nums}
    th,td {box-sizing:border-box;padding:9px 16px;text-align:left;border-bottom:1px solid #e6eeec;overflow-wrap:anywhere}
    th[scope=row] {position:sticky;left:0;background:#f5f9f8;width:130px;color:#42645e;font-size:13px}
    td,th[scope=col] {border-left:1px solid #e6eeec;text-wrap:pretty}
    th[scope=col] {vertical-align:top}
    tr:nth-child(2) td {font-weight:700;font-size:19px;letter-spacing:-.3px}
    tr:last-child button {border:0;color:#526a66;padding:5px 0;font-size:13px}
    tr:last-child button:hover {color:#923621;background:none;text-decoration:underline}
    a {text-decoration:none;color:#08665b;font-weight:650}
    tr:first-child a {display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
    a:hover {text-decoration:underline}
    img {display:block;width:100%;height:96px;object-fit:contain;margin:5px 0 12px}
    .amazon {display:inline-block;border-radius:6px;background:#fff1cb;color:#704400;padding:3px 9px;font-weight:650}
    .prime {color:#0064a6;font-weight:650}
    small {display:block;color:#576c68;font-size:12px;margin-top:3px}
    .offer {font-size:13px;text-decoration:underline;text-underline-offset:3px}
    .best {background:#e3f5ed;color:#07624e;font-weight:700}
    @media(max-width:600px) {th[scope=row] {width:96px} th,td {padding:8px} header,footer {padding:10px 12px} h2 {font-size:17px} img {height:65px}}
  </style>
  <button id="open" hidden></button>
  <dialog aria-labelledby="comparison-title">
    <header><h2 id="comparison-title">Compare products <span id="count"></span></h2><button id="close">Close</button></header>
    <div class="options">
      <label><input type="checkbox" id="lookup">Check missing offers on Amazon automatically</label>
      <button id="clear">Clear all</button>
    </div>
    <div id="message" role="status"></div>
    <div class="scroll"><table></table></div>
    <footer>Green marks the lowest price and highest weighted score. Gold marks Amazon as seller. Check the time below each price before ordering.</footer>
  </dialog>`;
  document.body.append(host);
  const dialog = ui.querySelector('dialog');
  const open = ui.querySelector('#open');
  if (!/^\/s(?:\/|$)/.test(location.pathname)) {
    open.style.bottom = '88px';
  }
  const table = ui.querySelector('table');
  const lookup = ui.querySelector('#lookup');
  const message = ui.querySelector('#message');
  let automatic = true;
  function warn(text) {
    if (dialog.open) message.textContent = text;
    else window.alert(text);
  }
  function failed() {
    warn('AmazOff could not save this change. Refresh the page and check local storage.');
  }
  lookup.addEventListener('click', event => {
    if (!event.isTrusted) event.preventDefault();
  });
  lookup.onchange = async event => {
    if (!event.isTrusted) return;
    try {
      await chrome.storage.local.set({autoOffers:lookup.checked});
    } catch {
      lookup.checked = automatic;
      failed();
    }
  };
  ui.querySelector('#clear').onclick = async event => {
    if (!event.isTrusted || !window.confirm('Remove all saved comparisons from this browser profile?')) return;
    checks.stop();
    try {
      await chrome.storage.local.remove(await comparisonKeys());
    } catch { failed(); }
  };
  ui.querySelector('#close').onclick = () => dialog.close();

  function element(tag, text) {
    const el = document.createElement(tag);
    if (text != null) el.textContent = text;
    return el;
  }

  const checks = createOfferChecks(products, AmazonProduct.loadOffer,
    text => { message.textContent = text; },
    () => { if (dialog.open) draw(); });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    checks.stop();
    table.replaceChildren();
  });

  function checkOffer(p) {
    if (checks.isPending(p.id)) return element('small','Checking offer…');
    const link = element('a','Check offer ↗');
    link.className = 'offer';
    link.setAttribute('aria-label','Check offer for ' + p.title);
    const token = crypto.randomUUID();
    link.href = 'https://www.amazon.com/dp/' + p.id + '#amazon-filter-offer-' + token;
    link.onclick = event => {
      if (!event.isTrusted) return event.preventDefault();
      const request = {id:p.id,version:revision(p),expires:Date.now()+60000};
      chrome.storage.local.set({[requestPrefix + token]:request}).catch(failed);
    };
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.title = 'Open the product in a new tab and refresh this column';
    return link;
  }

  function draw() {
    const items = [...products.values()].map(checks.displayed).sort((a,b) => a.saved - b.saved);
    if (!items.length) return dialog.close();
    ui.querySelector('#count').textContent = items.length;
    dialog.style.setProperty('--width', Math.min(1240, 130 + Math.max(2,items.length)*310) + 'px');
    table.style.minWidth = 96 + items.length * 165 + 'px';
    const focus = ui.activeElement?.dataset?.control;
    table.replaceChildren();
    function row(label, values, best = null, titles = []) {
      const tr = table.insertRow();
      const th = element('th', label);
      th.scope = 'row';
      tr.append(th);
      for (const [index,value] of values.entries()) {
        const td = element(tr.rowIndex === 0 ? 'th' : 'td');
        if (tr.rowIndex === 0) td.scope = 'col';
        const title = titles[index];
        if (title) td.title = title;
        tr.append(td);
        td.append(value || '—');
        if (best && best === value) td.className = 'best';
      }
    }
    row('Product', items.map(p => {
      const link = element('a', p.title);
      link.href = 'https://www.amazon.com/dp/' + p.id;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.title = p.title;
      const box = element('div');
      const src = AmazonOffers.safeImage(p.image);
      if (src) {
        const image = element('img');
        image.alt = '';
        image.referrerPolicy = 'no-referrer';
        image.src = src;
        box.append(image);
      }
      box.append(link);
      return box;
    }));
    const prices = items.map(p => p.price?.trim().replace(/^(\$)\s*([\d,]+)\s*\.\s*(\d{2})$/, '$1$2.$3'));
    const amounts = prices.map(price => AmazonOffers.usdCents(price) ?? Infinity);
    const lowest = Math.min(...amounts);
    const bestPrice = amounts.filter(Number.isFinite).length > 1 ? prices[amounts.indexOf(lowest)] : null;
    row('Price', prices, bestPrice);
    const cells = table.rows[1].cells;
    items.forEach((item,i) => {
      if (!prices[i]) {
        if (item.delivery && item.soldBy && item.shipsFrom) cells[i+1].replaceChildren(checkOffer(item));
        return;
      }
      const stamp = new Date(item.offerAt || item.updated || item.saved);
      cells[i+1].append(element('small','As of ' + stamp.toLocaleString('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})));
    });
    if (unitPrice) {
      const units = items.map((item,i) => AmazonUnitPrice.estimate(item.title,amounts[i]));
      if (units.some(Boolean)) row('Price per unit',units.map(u => u?.label),null,units.map(u => u?.explanation));
    }
    row('Delivery', items.map(p => {
      if (!p.delivery) return p.soldBy ? checkOffer(p) : '—';
      return p.delivery;
    }));
    row('Sold by', items.map(p => {
      if (!p.soldBy) return checkOffer(p);
      const seller = element('span',p.soldBy);
      if (AmazonOffers.isAmazon(p.soldBy)) seller.className = 'amazon';
      return seller;
    }));
    row('Ships from',items.map(p => p.shipsFrom || (p.soldBy && p.delivery ? checkOffer(p) : '—')));
    row('Prime', items.map(p => {
      if (!p.prime) return 'Not shown';
      const prime = element('span','✓ Prime');
      prime.className = 'prime';
      return prime;
    }));
    row('Brand', items.map(p => p.brand));
    row('Stars', items.map(p => p.stars && p.stars.toFixed(1) + ' / 5'));
    row('Ratings', items.map(p => p.votes?.toLocaleString('en-US')));
    const scores = items.map(p => AmazonRank.weighted(p.stars,p.votes,strength)?.toFixed(2));
    const known = scores.filter(Boolean);
    row('Weighted', scores, known.length > 1 ? Math.max(...known).toFixed(2) : null,
      items.map(p => AmazonRank.explain(p.stars,p.votes,strength)));
    const specs = new Set(items.flatMap(p => (p.specs || []).map(s => s.label)));
    for (const label of specs) row(label, items.map(p => p.specs?.find(s => s.label === label)?.value));
    row('Selection', items.map(p => {
      const remove = element('button','Remove');
      remove.setAttribute('aria-label','Remove ' + p.title);
      remove.onclick = event => {
        if (event.isTrusted) chrome.storage.local.remove(prefix + p.id).catch(failed);
      };
      return remove;
    }));
    for (const control of table.querySelectorAll('button,a')) {
      const id = items[control.closest('td,th').cellIndex - 1].id;
      control.dataset.control = id + (control.className || control.tagName);
      if (control.dataset.control === focus) control.focus({preventScroll:true});
    }
  }
  function show() {
    if (!products.size) return;
    lookup.checked = automatic;
    checks.start(automatic);
    draw();
    if (!dialog.open) dialog.showModal();
  }
  open.onclick = event => {
    if (event.isTrusted) ready.then(show);
  };

  function update() {
    open.hidden = !products.size;
    open.textContent = 'Compare (' + products.size + ')';
    if (dialog.open) draw();
    for (const button of document.querySelectorAll('button.af-compare')) {
      setLabel(button);
    }
  }
  function setLabel(button) {
    const active = products.has(button.dataset.id);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? '✓ Selected' : '+ Compare';
  }
  function applyProduct(key, item) {
    const id = key.slice(prefix.length);
    if (!/^[A-Z0-9]{10}$/.test(id) || (item && item.id !== id)) return;
    if (item && revision(products.get(id)) === revision(item)) return;
    checks.forget(id);
    if (item) products.set(id,item);
    else products.delete(id);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes.autoOffers) {
      automatic = lookup.checked = changes.autoOffers.newValue !== false;
      if (dialog.open) checks.start(automatic);
    }
    for (const [key, change] of Object.entries(changes)) {
      if (key.startsWith(prefix)) applyProduct(key,change.newValue);
    }
    if (changes.autoOffers || Object.keys(changes).some(k => k.startsWith(prefix))) update();
  });
  let strength = AmazonPreferences.defaults.strength;
  let unitPrice = false;
  const loadedDisplay = AmazonPreferences.observeDisplay(prefs => {
    ({strength,unitPrice} = prefs);
    if (dialog.open) draw();
  });
  const ready = comparisonKeys().then(keys => chrome.storage.local.get([...keys,'autoOffers'])).then(all => {
    automatic = all.autoOffers !== false;
    const expired = Object.keys(all).filter(k => k.startsWith(requestPrefix) && all[k].expires <= Date.now());
    if (expired.length) chrome.storage.local.remove(expired).catch(failed);
    for (const [key, value] of Object.entries(all)) {
      if (key.startsWith(prefix)) applyProduct(key,value);
    }
    update();
  }).then(() => loadedDisplay);

  async function save(item) {
    if (!products.has(item.id) && products.size >= maxProducts) {
      warn('Compare holds up to 10 products. Remove a product before adding another.');
      return false;
    }
    const previous = products.get(item.id);
    const snapshot = AmazonOffers.snapshot(previous,item,Date.now());
    snapshot.revision = crypto.randomUUID();
    const key = prefix + item.id;
    await chrome.storage.local.set({[key]:snapshot});
    // The storage event and the write promise can complete in either order.
    if (products.get(item.id) === previous) applyProduct(key,snapshot);
    update();
    return true;
  }

  function attach(item, badge) {
    const {node,title} = item;
    let button = node.querySelector('.af-compare');
    const id = AmazonProduct.cardId(node);
    if (!/^[A-Z0-9]{10}$/.test(id) || !title) return button?.remove();
    if (!button) {
      button = element('button');
      button.type = 'button';
      button.className = 'af-compare';
      if (badge?.isConnected) badge.after(button);
      else node.prepend(button);
    }
    button.dataset.id = id;
    setLabel(button);
    button.onclick = e => {
      if (!e.isTrusted) return;
      e.stopPropagation();
      toggle().catch(failed);
    };
    async function toggle() {
      await ready;
      if (products.has(id)) return chrome.storage.local.remove(prefix + id);
      await save(AmazonProduct.fromCard(id,item));
    }
  }

  async function fromDigest(id, data) {
    try {
      await ready;
      if (await save(AmazonProduct.digestItem(id,data))) show();
    } catch { failed(); }
  }

  async function refreshRequested(id, extract) {
    try {
      await ready;
      const token = location.hash.match(/^#amazon-filter-offer-([a-f0-9-]{36})$/)?.[1];
      if (!token) return;
      const key = requestPrefix + token;
      const req = (await chrome.storage.local.get(key))[key];
      if (!req || req.id !== id || req.expires <= Date.now()) return;
      await chrome.storage.local.remove(key);
      for (let attempt = 0; attempt < 5; attempt++) {
        const selected = AmazonProduct.selectedId();
        if (revision(products.get(id)) !== req.version || (selected && selected !== id)) return;
        const item = AmazonProduct.digestItem(id,extract());
        if (AmazonOffers.canRefresh(products.get(id),item)) {
          await save(item);
          return;
        }
        await new Promise(resolve => setTimeout(resolve,400));
      }
    } catch { failed(); }
  }
  return {attach,fromDigest,refreshRequested};
})();
