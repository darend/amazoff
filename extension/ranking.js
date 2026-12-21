const AmazonRank = (() => {
  function count(text) {
    const match = text.trim().match(/^\(?([\d,]+(?:\.\d+)?)\s*([KM]?)\+?\)?(?:\s+(?:global )?(?:ratings?|reviews?))?$/i);
    if (!match || (!match[2] && match[1].includes('.'))) return null;
    const scale = {K: 1000, M: 1000000}[match[2].toUpperCase()] || 1;
    return Math.round(Number(match[1].replaceAll(',', '')) * scale);
  }

  const defaultStrength = 1000;
  function weighted(stars, votes, strength = defaultStrength) {
    if (!stars || !votes) return null;
    return (stars * votes + 4 * strength) / (votes + strength);
  }

  function explain(stars, votes, strength = defaultStrength) {
    const score = weighted(stars, votes, strength);
    if (score === null) return '';
    const count = votes.toLocaleString('en-US');
    if (!strength) return stars.toFixed(2) + ' from ' + count + ' ratings (weighting off)';
    const prior = strength.toLocaleString('en-US');
    return '(' + stars + ' × ' + count + ' ratings + 4 × ' + prior +
      ' assumed ratings) ÷ ' + (votes + strength).toLocaleString('en-US') + ' ≈ ' + score.toFixed(2);
  }

  function matches(item, filters) {
    return (!filters.prime || item.prime) &&
      (item.votes ?? 0) >= filters.votes &&
      (item.stars ?? 0) >= filters.stars;
  }

  // Scale each component to 0–1 before applying the user's relative weights.
  function value(item, lowest, prefs) {
    if (!item.score || !item.cents || !lowest) return null;
    const factors = [
      ['Rating', item.score / 5, prefs.ratingWeight],
      ['Price', Math.min(1,lowest / item.cents), prefs.priceWeight],
      ['Volume', Math.min(1,Math.log10(1 + item.votes) / 4), prefs.volumeWeight],
      ['Prime', Number(item.prime), prefs.primeWeight]
    ];
    const total = factors.reduce((sum,[,,weight]) => sum + weight,0);
    if (!total) return null;
    const points = factors.map(([,factor,weight]) => factor * weight * 100 / total);
    return {score:points.reduce((sum,n) => sum+n,0),
      explanation:factors.map(([label],i) => label + ' ' + points[i].toFixed(1)).join(' · ')};
  }

  return {count, weighted, explain, defaultStrength, matches, value};
})();
if (typeof module !== 'undefined') module.exports = AmazonRank;
