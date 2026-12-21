// Estimate from one explicit quantity. Don't combine package sizes, dimensions
// or ranges: the title doesn't reliably say which quantity the price covers.
const AmazonUnitPrice = (() => {
  const quantity = /\b(?:pack\s+of\s+(\d+)|(\d+(?:\.\d+)?)\s*[-‑]?\s*(feet|foot|ft|fl\.?\s*oz|fluid ounces?|oz|ounces?|lbs?|pounds?|packs?|pk|counts?|ct|pieces?|pcs?))\b/gi;
  const ambiguous = /\d\s*(?:[x×/–—-]|to|or)\s*\d+(?:\.\d+)?\s*(?:feet|foot|ft|oz|lbs?|packs?|ct|count|pieces?|pcs?)\b|\d\s*(?:ft|feet|foot|oz|lb)\.?\s*[x×]\s*\d/i;

  function estimate(title, cents) {
    if (typeof title !== "string" || !title || !Number.isSafeInteger(cents) || cents <= 0 || ambiguous.test(title)) return null;
    const matches = [...title.matchAll(quantity)];
    if (matches.length !== 1) return null;
    const [raw, pack, size, suffix] = matches[0];
    const before = title.slice(0,matches[0].index);
    if (/(?:\b(?:up to|fits|holds|capacity|for|supports)\s*|\d[,.]|\s\.)$/i.test(before)) return null;
    let amount = Number(pack || size);
    let unit = 'each';
    if (/^(ft|feet|foot)/i.test(suffix)) unit = 'ft';
    else if (/^fl/i.test(suffix)) unit = 'fl oz';
    else if (/^(oz|ounce|lb|pound)/i.test(suffix)) {
      unit = 'oz';
      if (/^(lb|pound)/i.test(suffix)) amount *= 16;
    }
    if (!Number.isFinite(amount) || amount <= 0 ||
        (unit === 'each' && (!Number.isInteger(amount) || amount < 2))) return null;
    const price = cents / amount;
    const label = (price < 1 ? '<$0.01' : '$' + (Math.round(price)/100).toFixed(2)) + '/' + unit;
    const explanation = 'Estimated from the title (' + raw + '): $' + (cents/100).toFixed(2) +
      ' ÷ ' + amount + ' ' + (unit === 'each' ? 'items' : unit);
    return {label, explanation};
  }

  return {estimate};
})();
if (typeof module !== 'undefined') module.exports = AmazonUnitPrice;
