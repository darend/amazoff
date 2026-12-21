// Each tab owns its queue and ephemeral results. Storage owns the saved offers.
function createOfferChecks(products, loadOffer, status, redraw, offers = AmazonOffers) {
  const {revision} = offers;
  const lookupLimit = 5;
  const cooldown = 5 * 60 * 1000;
  const current = item => products.has(item.id) && revision(products.get(item.id)) === revision(item);
  let blockedUntil = 0;
  const pending = new Set();
  const checked = new Map();
  function displayed(item) {
    const result = checked.get(item.id);
    const extra = result?.version === revision(item) ? result.fields : {};
    return {...item, ...offers.normalize(item), ...extra};
  }

  let session;
  function stop() {
    session?.abort();
    pending.clear();
  }
  function start(automatic) {
    stop();
    status('');
    if (!automatic) return;
    if (blockedUntil > Date.now()) {
      status('Automatic checks paused. Use Check offer or try again later.');
      return;
    }
    session = new AbortController();
    const {signal} = session;
    const candidates = [...products.values()].filter(item => {
      const p = displayed(item);
      const last = checked.get(item.id);
      return !offers.complete(p) &&
        !(last?.version === revision(item) && Date.now() - last.time < cooldown);
    });
    const queue = candidates.slice(0,lookupLimit);
    if (queue.length < candidates.length) status('Checking up to five offers. Reopen Compare to check more.');
    for (const item of queue) pending.add(item.id);
    async function worker() {
      while (queue.length && !signal.aborted) {
        const item = queue.shift();
        let fields = {};
        try {
          if (current(item)) fields = await loadOffer(item, signal);
        } catch { /* An unavailable offer keeps its manual link. */ }
        if (signal.aborted) return;
        if (fields === null) {
          blockedUntil = Date.now() + cooldown;
          stop();
          status('Amazon did not return a product page. Automatic checks paused for five minutes.');
          redraw();
          return;
        }
        pending.delete(item.id);
        if (current(item)) checked.set(item.id,{version:revision(item), fields, time:Date.now()});
        redraw();
      }
    }
    return Promise.all([worker(), worker()]);
  }

  function forget(id) {
    checked.delete(id);
    pending.delete(id);
  }
  return {start, stop, forget, displayed, isPending:id => pending.has(id)};
}
if (typeof module !== 'undefined') module.exports = createOfferChecks;
