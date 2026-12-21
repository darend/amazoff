(async () => {
  const prefs = await AmazonPreferences.load();
  AmazonSponsored.refresh(prefs.ads);
  AmazonPreferences.watch(prefs, changed => {
    if (changed.includes('ads')) AmazonSponsored.refresh(prefs.ads);
  });
  let pending = false;
  new MutationObserver(records => {
    if (pending || !records.some(AmazonSponsored.changed)) return;
    pending = true;
    setTimeout(() => {
      pending = false;
      AmazonSponsored.refresh(prefs.ads);
    }, 150);
  }).observe(document.body, {childList:true, subtree:true, attributeFilter:['aria-label']});
})();
