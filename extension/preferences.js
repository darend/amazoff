const AmazonPreferences = (() => {
  const rank = typeof module !== 'undefined' ? require('./ranking.js') : AmazonRank;
  const defaults = Object.freeze({ads:true, unitPrice:false, prime:false, votes:0, stars:0, brands:'', mode:'fade', sort:'weighted',
    arrives:'any', deadline:'', free:false,
    strength:rank.defaultStrength, ratingWeight:40, priceWeight:30, volumeWeight:15, primeWeight:5});
  const keys = Object.keys(defaults);

  function normalize(key, value) {
    if (key === 'strength' && (!Number.isSafeInteger(value) || value < 0 || value > 100000)) return defaults.strength;
    if (key === 'mode') return value === 'hide' ? 'hide' : 'fade';
    return value ?? defaults[key];
  }

  // Older versions stored all fields under a single search key.
  function read(stored) {
    return Object.fromEntries(keys.map(key =>
      [key, normalize(key, stored['search.' + key] ?? stored.search?.[key])]));
  }

  async function load() {
    return read(await chrome.storage.local.get(['search', ...keys.map(k => 'search.' + k)]));
  }

  function save(prefs, names) {
    return chrome.storage.local.set(Object.fromEntries(names.map(k => ['search.' + k, prefs[k]])));
  }

  function watch(prefs, onChange) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      const changed = [];
      for (const key of keys) {
        const change = changes['search.' + key];
        if (!change) continue;
        const value = normalize(key, change.newValue);
        if (prefs[key] === value) continue;
        prefs[key] = value;
        changed.push(key);
      }
      if (changed.length) onChange(changed);
    });
  }

  // Compare and Digest share live settings per document.
  let liveSettings;
  function observeDisplay(update) {
    if (!liveSettings) {
      liveSettings = load().then(prefs => {
        const listeners = new Set();
        watch(prefs, changed => {
          if (changed.includes('strength') || changed.includes('unitPrice')) listeners.forEach(fn => fn(prefs));
        });
        return {prefs,listeners};
      });
    }
    return liveSettings.then(({prefs,listeners}) => {
      listeners.add(update);
      update(prefs);
    });
  }

  return {defaults, keys, read, load, save, watch, observeDisplay};
})();
if (typeof module !== 'undefined') module.exports = AmazonPreferences;
