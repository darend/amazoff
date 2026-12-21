const AmazonDelivery = (() => {
  const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
  const weekdays = 'sun mon tue wed thu fri sat'.split(' ');

  function date(year, month, day) {
    const value = new Date(year, month, day);
    return value.getFullYear() === year && value.getMonth() === month && value.getDate() === day
      ? value : null;
  }

  function plusDays(today, days) {
    return new Date(today.getFullYear(), today.getMonth(), today.getDate() + days);
  }

  function deadline(prefs, today) {
    switch (prefs.arrives) {
      case 'today': return today;
      case 'tomorrow': return plusDays(today, 1);
      case 'three': return plusDays(today, 3);
      case 'weekend': return plusDays(today, (7 - today.getDay()) % 7);
      case 'custom': {
        const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(prefs.deadline);
        return parts && date(+parts[1], +parts[2]-1, +parts[3]);
      }
      default: return null;
    }
  }

  function arrival(text, today, now) {
    // Prefer printed dates over weekday labels. Use the last day of a range,
    // including abbreviated ranges such as "Dec 26–28".
    const dates = text.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? +(\d{1,2})\b(?: *(?:-|to|through) *(\d{1,2})\b)?(?:,? +(\d{4})\b)?/g);
    let end;
    for (const [, name, start, last, year] of dates) {
      const month = months.indexOf(name.slice(0,3));
      const base = end || today;
      let y = year ? +year : base.getFullYear();
      if (!year && (month < base.getMonth() || (month === base.getMonth() && +start < base.getDate()))) y++;
      if (!date(y, month, +start) || (last && +last < +start)) return null;
      end = date(y, month, +(last || start));
      if (!end || end < base) return null;
    }
    if (end) return end;

    for (const [word] of text.matchAll(/\b(?:today|tonight|tomorrow|overnight|sun(?:day)?|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?)\b/g)) {
      if (word === 'today' || word === 'tonight') end = today;
      else if (word === 'tomorrow' || word === 'overnight') end = plusDays(today, 1);
      else {
        const base = end || today;
        end = plusDays(base, (weekdays.indexOf(word.slice(0,3)) - base.getDay() + 7) % 7);
      }
    }
    if (end) return end;
    if (/\bsame[- ]day delivery\b/.test(text)) return today;
    const hours = /\b(\d+) *-? *(?:hours?|hrs?) +delivery\b/.exec(text);
    return hours ? new Date(now.getTime() + Number(hours[1]) * 3600000) : null;
  }

  function matches(text, prefs, now = new Date()) {
    const timed = prefs.arrives && prefs.arrives !== 'any';
    if (!timed && !prefs.free) return true;
    const today = plusDays(now, 0);
    const limit = deadline(prefs, today);
    if (timed && (!limit || limit < today)) return false;
    // Both conditions must hold for the same offer.
    return (text || '').toLowerCase().replace(/\s+/g, ' ').replace(/[–—‑]/g, '-')
      .split(/·|\bor\b/).some(part => {
        const offer = part.split(/\border (?:within|in the next)\b/)[0];
        if (prefs.free && !/\bfree +(?:(?:same[- ]day|overnight|\d+[- ]hour) +)?(?:delivery|shipping)\b/.test(offer)) return false;
        if (!timed) return true;
        const end = arrival(offer, today, now);
        return !!end && end < plusDays(limit, 1);
      });
  }

  return {matches};
})();
if (typeof module !== 'undefined') module.exports = AmazonDelivery;
