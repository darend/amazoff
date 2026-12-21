// Local samples from product visits. Separate keys keep writes for different
// products independent, including when multiple tabs load at once.
const AmazonHistory = (() => {
  const prefix = 'history.price.';
  const setting = 'history.enabled';
  const maxProducts = 200;
  const maxPoints = 90;
  const validId = id => typeof id === 'string' && /^[A-Z0-9]{10}$/.test(id);
  const positive = n => Number.isSafeInteger(n) && n > 0;
  const day = time => new Date(time).toDateString();

  function samples(value) {
    return Array.isArray(value) ? value.filter(p => positive(p?.at) && positive(p.cents))
      .sort((a,b) => a.at - b.at).slice(-maxPoints) : [];
  }

  function append(points, cents, at) {
    const last = points.at(-1);
    if (!positive(cents) || !positive(at) || at < last?.at ||
        (last?.cents === cents && day(last.at) === day(at))) return points;
    return [...points, {at, cents}].slice(-maxPoints);
  }

  function summary(points, current, advertised) {
    if (!points.length) return null;
    const prices = points.map(p => p.cents);
    const mean = values => values.reduce((sum,n) => sum + n, 0) / values.length;
    const previous = prices.slice(0,-1);
    const comparable = previous.length && current === prices.at(-1);
    return {
      low: Math.min(...prices), high: Math.max(...prices), average: Math.round(mean(prices)),
      drop: comparable ? Math.max(0, previous.at(-1) - current) : 0,
      questionable: !!(comparable && advertised && current >= mean(previous))
    };
  }

  async function keys() {
    const local = chrome.storage.local;
    const names = local.getKeys ? await local.getKeys() : Object.keys(await local.get(null));
    return names.filter(k => k.startsWith(prefix) && validId(k.slice(prefix.length)));
  }

  async function read(id) {
    const key = prefix + id;
    const data = await chrome.storage.local.get(validId(id) ? [setting,key] : [setting]);
    return {enabled:data[setting] !== false, points:samples(data[key])};
  }

  async function record(id, cents) {
    if (!validId(id) || !positive(cents)) return;
    const {enabled, points} = await read(id);
    if (!enabled) return;
    const next = append(points, cents, Date.now());
    if (next === points) return;
    const local = chrome.storage.local;
    await local.set({[prefix + id]: next});
    if (points.length) return;
    const names = await keys();
    if (names.length > maxProducts) {
      const data = await local.get(names);
      const latest = key => samples(data[key]).at(-1)?.at || 0;
      names.sort((a,b) => latest(a) - latest(b) || a.localeCompare(b));
      await local.remove(names.slice(0, names.length - maxProducts));
    }
  }

  function watch(id, refresh) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && (setting in changes || prefix + id() in changes)) refresh();
    });
  }

  const enable = enabled => chrome.storage.local.set({[setting]:enabled});
  const clear = async () => chrome.storage.local.remove(await keys());
  return {read, record, watch, enable, clear, append, samples, summary, validId};
})();
if (typeof module !== 'undefined') module.exports = AmazonHistory;
