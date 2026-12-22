const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const path = require('node:path');
const ext = path.resolve(__dirname, '../extension');

function card(id, name, stars, count, extras = '') {
  return `<article id="${id}" data-asin="${id.toUpperCase().padEnd(10,'0')}" data-component-type="s-search-result">
    <h2>${name}</h2><div data-cy="reviews-block">
    <span aria-label="${stars} out of 5 stars"></span>
    <a href="#customerReviews">(${count})</a></div>${extras}</article>`;
}
const row = `<section id="paid-row"><header><h2>Customers frequently viewed</h2>
  <span>Sponsored</span><i></i></header><div>
  <a href="/dp/B000000002">Cord A</a><a href="/dp/B000000003">Cord B</a></div></section>`;
// Reduced Amazon markup. The title inside the paid product column used to
// protect the entire widget from detection, leaving the video playing.
const singleVideo = `<div id="single-video" data-asin="" class="s-result-item s-widget">
  <div class="sg-col-inner"><div class="s-widget-container" data-cel-widget="MAIN-VIDEO_SINGLE_PRODUCT-15">
    <span data-component-type="sbv-video-single-product" data-video-type="sponsored">
      <div class="sg-row">
        <div class="sbv-video-container"><video class="sbv-video-player" muted playsinline></video></div>
        <div class="sbv-product-container"><div data-cy="title-recipe">
          <span class="puis-sponsored-label-text">Sponsored</span><h2>Outdoor Power Strip</h2>
        </div></div>
      </div>
    </span>
  </div></div>
</div>`;
const results = `<main class="s-main-slot">
  ${singleVideo}
  ${row}
  <section id="mixed"><h2>Customers frequently viewed</h2>
    <div class="a-carousel-card"><span class="puis-sponsored-label-text">Sponsored</span>Paid</div>
    <div class="a-carousel-card">Organic</div></section>
  ${card('few','Belkin Cable',5,7,'<span class="a-price"><span class="a-offscreen">$19 .99</span></span><span data-cy="sold-by">Sold by Amazon.com</span><div data-cy="delivery-block"><style>.decoy{color:blue}</style><script type="application/json">{"decoy":1}</script><span hidden>decoy Today</span>FREE delivery <b>Tomorrow 11 AM - 2 PM</b></div>')}
  <div id="split-video" class="s-result-item"><div><video muted></video></div></div>
  <div id="brand-ad" class="s-result-item">
    <a href="/sspa/click?video"><video muted></video></a>
    <header><h2>Waterproof extension cords</h2><span>Sponsored</span> |
      Top 10 best-selling brand in extension cords | <a href="/stores/TIFFCOFIO">Shop TIFFCOFIO</a></header>
    <div><a href="/dp/B000000005">Cord 1</a><a href="/dp/B000000006">Cord 2</a><a href="/dp/B000000007">Cord 3</a></div>
  </div>
  <div id="video-only" class="s-result-item"><div></div></div>
  <h2 id="more">More results</h2>
  <div id="nested-ad"><div><video muted></video></div><section class="s-result-item">
    <span>Sponsored</span><a href="/stores/Test">Shop Test</a><a href="/dp/B000000009">Cord</a>
  </section></div>
  <div id="ordinary-player"><video muted controls></video></div>
  <h2>More results</h2>
  <div id="script-player"><video muted></video></div>
  <h2>More results</h2>
  <div id="organic-video"><video muted></video><a href="/stores/Other">Shop Other</a>
    <a href="/dp/B000000008">Other cord</a></div>
  ${card('ad','Paid',5,'22K','<span class="puis-sponsored-label-text">Sponsored</span>')}
  ${card('many','Anker Cable 10 ft',4.8,'15K','<i class="a-icon-prime"></i><span class="a-price"><span class="a-offscreen">$22.99</span></span>')}
  <div class="s-result-item AdHolder">Paid banner</div>
  <article id="unknown" data-component-type="s-search-result"><h2>Sponsored book</h2></article>
</main>`;
const product = `${row}<h1 id="productTitle">Anker Cable 10 ft</h1><a id="bylineInfo">Brand: Anker</a>
<div id="deliveryBlockMessage">FREE delivery Tuesday 7 AM - 11 AM</div>
<div id="merchantInfoFeature_feature_div">
  <a id="sellerProfileTriggerId">Learn more about the seller</a>
  <span class="offer-display-feature-text">Learn more about the seller</span>
  <span class="offer-display-feature-text">Cable Shop Cable Shop 100k+ Orders fulfilled in past year 10+ Years on Amazon Learn more about the seller</span>
</div>
<div id="fulfillerInfoFeature_feature_div"><span class="offer-display-feature-text">Ships from Amazon</span></div>
<span id="acrPopover" title="4.8 out of 5 stars"></span><span id="acrCustomerReviewText">(15K)</span>
<div id="corePrice_feature_div"><span class="a-price"><span class="a-offscreen">$14.99</span></span></div>
<div id="feature-bullets"><ul><li><span class="a-list-item">Braided cable</span></li></ul></div>`;

(async () => {
  const context = await chromium.launchPersistentContext('', {
    executablePath: process.env.BRAVE || '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
    headless:true, args: ['--disable-extensions-except='+ext,'--load-extension='+ext]
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(4500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    if (process.argv.includes('--live')) {
      await page.goto('https://www.amazon.com/s?k=outdoor+extension+cord',{waitUntil:'domcontentloaded'});
      await page.waitForTimeout(4500);
      console.log(page.url(), errors, await page.locator('output').allTextContents());
      console.log(await page.evaluate(() => ({
        cards:document.querySelectorAll('[data-component-type="s-search-result"]').length,
        badges:document.querySelectorAll('.af-score').length,
        example:document.querySelector('[data-cy="reviews-block"]')?.innerText,
        text:document.body.innerText.slice(-500)
      })));
      assert.ok(await page.locator('.af-score').count(), 'No weighted results on live page');
      return;
    }
    const lookups = [];
    let block = false;
    await context.route('https://www.amazon.com/**', async route => {
      const url = route.request().url();
      if (route.request().resourceType() === 'fetch') {
        lookups.push(url);
        if (block || url.includes('/dp/FEW')) return route.fulfill({status:503,body:'Unavailable'});
        return route.fulfill({contentType:'text/html',body:product.replace(
          '<div id="deliveryBlockMessage">FREE delivery Tuesday 7 AM - 11 AM</div>',
          '<div id="mir-layout-DELIVERY_BLOCK-slot-PRIMARY_DELIVERY_MESSAGE_LARGE">3 hour delivery for $4.99 or</div>' +
          '<div id="mir-layout-DELIVERY_BLOCK-slot-SECONDARY_DELIVERY_MESSAGE_LARGE">FREE delivery Tomorrow, December 21 . Order within 2 hrs 34 mins</div>')});
      }
      return route.fulfill({contentType:'text/html',body:url.includes('/dp/') ? product : results});
    });
    await page.goto('https://www.amazon.com/s?k=cable');
    const ids = () => page.locator('article:visible').evaluateAll(els => els.map(el => el.id));
    await page.locator('#amazon-filter-bar').waitFor();
    assert.deepEqual(await page.locator('[name=mode] option').allTextContents(), ['Fade others','Hide others']);
    const guide = page.getByRole('button',{name:'How ranking works'});
    await guide.click();
    await page.locator('#amazon-filter-bar #help').waitFor();
    await guide.click();
    await page.locator('#amazon-filter-bar #help').waitFor({state:'hidden'});
    for (const width of [390,800,960,1500]) {
      await page.setViewportSize({width,height:900});
      assert.ok(await page.locator('#amazon-filter-bar section').evaluate(el => el.scrollWidth <= el.clientWidth));
    }
    await page.setViewportSize({width:1280,height:720});
    const second = await context.newPage();
    await second.goto(page.url());
    await second.locator('#amazon-filter-bar').waitFor();
    await page.locator('[name=prime]').check();
    await second.locator('[name=prime]:checked').waitFor();
    await second.locator('[name=ads]').uncheck();
    await page.locator('[name=ads]:not(:checked)').waitFor();
    assert.ok(await page.locator('[name=prime]').isChecked());
    await guide.click();
    const strength = page.locator('[name=strength]');
    assert.equal(await strength.inputValue(),'1000');
    await edit('strength','100');
    await second.locator('#many').getByText('Weighted 4.79').waitFor();
    await edit('strength','0');
    await second.locator('#many').getByText('Weighted 4.80').waitFor();
    await guide.click();
    await second.close();
    await page.getByText('Reset').click();
    await page.locator('#few .af-compare').evaluate(el => el.click());
    assert.equal(await page.getByText('Compare (1)').count(),0);
    async function select(field,value) {
      const input = page.locator('[name='+field+']');
      const label = await input.locator('option[value='+value+']').textContent();
      await input.pressSequentially(label.slice(0,3).toLowerCase());
      await input.press("Tab");
      assert.equal(await input.inputValue(),value);
    }
    const logo = page.locator('#amazon-filter-bar header img');
    await logo.evaluate(img => img.decode());
    assert.equal(await logo.evaluate(img => img.naturalWidth),48);
    assert.deepEqual(await ids(), ['many','few','unknown']);
    assert.equal(await page.locator('.AdHolder').isVisible(),false);
    assert.equal(await page.locator('#paid-row').isVisible(),false);
    assert.equal(await page.locator('#mixed').isVisible(),true);
    assert.equal(await page.locator('#brand-ad').isVisible(),false);
    assert.equal(await page.locator('#single-video').isVisible(),false);
    assert.equal(await page.locator('#single-video video').isVisible(),false);
    const single = page.locator('#single-video');
    await single.evaluate(el => {
      const ad = el.querySelector('[data-video-type]');
      ad.removeAttribute('data-component-type');
      ad.removeAttribute('data-video-type');
    });
    await single.waitFor();
    await single.locator('span').first().evaluate(el => el.dataset.videoType = 'sponsored');
    await single.waitFor({state:'hidden'});
    assert.equal(await page.locator('#split-video').isVisible(),false);
    assert.equal(await page.locator('#nested-ad video').isVisible(),false);
    await page.locator('#video-only div').evaluate(el => el.innerHTML = '<video muted autoplay></video>');
    await page.locator('#video-only').waitFor({state:'hidden'});
    assert.equal(await page.locator('#ordinary-player video').isVisible(),true);
    await page.locator('#script-player video').evaluate(el => {
      el.muted = true;
      el.dispatchEvent(new Event('play'));
    });
    await page.locator('#script-player').waitFor({state:'hidden'});
    assert.equal(await page.locator('#more').isVisible(),true);
    assert.equal(await page.locator('#organic-video').isVisible(),true);
    await page.locator('#organic-video video').evaluate(video => video.insertAdjacentHTML('afterend','<span>Sponsored</span>'));
    await page.locator('#organic-video').waitFor({state:'hidden'});
    await page.locator('main').evaluate(main => main.insertAdjacentHTML('afterend',
      '<section id="late-row"><h2>Customers frequently viewed</h2><span></span><a href="/dp/B000000004">Cord</a></section>'));
    await page.locator('#late-row').waitFor();
    await page.locator('#late-row span').evaluate(el => el.textContent = 'Sponsored');
    await page.locator('#late-row').waitFor({state:'hidden'});
    await page.locator('#late-row span').evaluate(el => el.remove());
    await page.locator('#late-row').waitFor();
    assert.match(await page.locator('#many').innerText(), /4.75/);
    async function edit(name,value) {
      const input = page.locator('[name="'+name+'"]');
      await input.fill(value);
      await input.blur();
    }
    assert.equal(await page.locator('[name=seller], [name=sellerWeight]').count(),0);
    assert.doesNotMatch(await page.locator('#many .af-score').innerText(),/seller/i);
    await page.locator('#many').evaluate(el => el.insertAdjacentHTML('beforeend',
      '<div>Ships from Amazon</div><div class="udm-primary-delivery-message">Delivery Today for $4.99</div><div class="udm-secondary-delivery-message">FREE delivery Tomorrow</div>'));
    await select('mode','hide');
    assert.deepEqual(await ids(),['many','few','unknown']);
    await select('arrives','today');
    assert.deepEqual(await ids(),['many']);
    await page.locator('[name=free]').check();
    assert.deepEqual(await ids(),[]);
    const message = page.locator('#many .udm-secondary-delivery-message');
    await message.evaluate(el => { el.firstChild.data = 'FREE delivery Today'; });
    await page.locator('#many').waitFor({state:'visible'});
    await message.evaluate(el => { el.firstChild.data = 'FREE delivery Tomorrow'; });
    await page.locator('#many').waitFor({state:'hidden'});
    await page.locator('#many').evaluate(el => {
      el.querySelectorAll('[class^="udm-"]').forEach(n => n.remove());
      el.insertAdjacentHTML('beforeend', '<div data-cy="delivery-block"><span>FREE delivery Tomorrow</span><span>Fastest delivery Today</span></div>');
    });
    await page.locator('[name=free]').uncheck();
    assert.deepEqual(await ids(),['many']);
    await page.locator('[name=free]').check();
    assert.deepEqual(await ids(),[]);
    await select('arrives','tomorrow');
    assert.deepEqual(await ids(),['many','few']);
    await select('arrives','custom');
    await edit('deadline','2099-01-01');
    await page.locator('[name=deadline]').press('ArrowUp');
    assert.deepEqual(await ids(),['many','few']);
    await page.getByText('Reset').click();
    await select('sort','value');
    assert.match(await page.locator('#many .af-best').innerText(),/Best value/);
    assert.match(await page.locator('#many .af-best').getAttribute('title'),/Price/);
    await page.getByText('Adjust value weights').click();
    await edit('priceWeight','100');
    await edit('ratingWeight','0');
    await edit('primeWeight','0');
    await edit('volumeWeight','0');
    assert.deepEqual(await ids(),['few','many','unknown']);
    await page.locator('#few .af-best').waitFor();
    assert.doesNotMatch(await page.locator('#few .af-best').getAttribute('title'),/seller/i);
    assert.equal(lookups.length,0);
    await page.getByText('Reset').click();
    await page.reload();
    await page.locator('#amazon-filter-bar').waitFor();
    console.log('Delivery and seller-independent value passed');
    const showcase = page.locator('#showcase');
    await page.locator('main').evaluate(main => main.insertAdjacentHTML('afterbegin', `
      <section id="showcase"><h2>Style for all</h2><a href="/stores/Essentials">Shop Amazon Essentials</a>
        <div class="products">
          <div><a href="/dp/B100000001">Sneakers</a> 3.9 (453)</div>
          <div><a href="/dp/B100000002">Ballet flats</a> 4.3 (86.1k)<i class="a-icon-prime"></i></div>
          <div><a href="/dp/B100000003">Slip-ons</a> 4.1 (237)<i class="a-icon-prime"></i></div>
        </div><footer>Featured from Amazon brands</footer>
      </section>`));
    await edit('votes','10000');
    await edit('stars','4.5');
    await page.locator('[name=prime]').check();
    const tiles = showcase.locator('.products > div');
    assert.deepEqual(await tiles.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).opacity)),['0.35','0.35','0.35']);
    await edit('stars','4.3');
    assert.deepEqual(await tiles.evaluateAll(nodes => nodes.map(n => getComputedStyle(n).opacity)),['0.35','1','0.35']);
    await select('mode','hide');
    assert.equal(await showcase.locator('.products > div:visible').count(),1);
    await showcase.locator('.products a').evaluateAll(links => links.forEach(link => link.href = '/redirect'));
    await select('mode','fade');
    assert.equal(await showcase.locator('[data-af-dim]').count(),2);
    await showcase.locator('footer').evaluate(el => el.remove());
    await showcase.locator('[data-af-dim]').first().waitFor({state:'detached'});
    await page.getByText('Reset').click();
    assert.equal(await showcase.locator('.products > div:visible').count(),3);
    await edit('brands','Belkin');
    assert.deepEqual(await ids(),['few','many','unknown']);
    await edit('votes','1000');
    await page.locator('#few[data-af-dim]').waitFor();
    await select('mode','hide');
    await page.reload();
    await page.locator('#amazon-filter-bar').waitFor();
    assert.deepEqual(await ids(), ['many']);
    await page.locator('main').evaluate((main,html)=>main.insertAdjacentHTML('beforeend',html),card('late','New',4.1,'2,006'));
    await page.locator('#late .af-score').waitFor();
    await page.locator('[name=prime]').check();
    assert.deepEqual(await ids(), ['many']);
    await page.getByText('Reset').click();
    await select('sort','original');
    await page.locator('[name=ads]').uncheck();
    await page.locator('#single-video video').waitFor();
    await page.locator('#single-video .sbv-product-container').waitFor();
    await page.locator('#paid-row').waitFor();
    await page.locator('#brand-ad video').waitFor();
    await page.locator('#split-video video').waitFor();
    await page.locator('#nested-ad video').waitFor();
    assert.equal(await page.locator('#brand-ad a[href*="/dp/"]:visible').count(),3);
    assert.deepEqual(await ids(),['few','ad','many','unknown','late']);
    console.log('Search passed');
    const units = page.locator('[name=unitPrice]');
    assert.equal(await units.isChecked(),false);
    assert.doesNotMatch(await page.locator('#many .af-score').innerText(),/ft/);
    await units.check();
    assert.match(await page.locator('#many .af-score').innerText(),/[$]2.30[/]ft/);
    await page.locator('#few .af-compare').click();
    await page.locator('#many .af-compare').click();
    await page.getByText('Compare (2)').waitFor();
    await page.goto('https://www.amazon.com/s?k=more');
    await page.locator('[name=ads]').check();
    await page.getByText('Compare (2)').click();
    const comparison = page.locator('#amazon-comparison dialog');
    assert.match(await comparison.innerText(), /19\.99/);
    assert.equal(await comparison.locator('tr:first-child a').count(),2);
    assert.equal(await comparison.locator('.amazon').innerText(),'Amazon.com');
    assert.doesNotMatch(await comparison.innerText(),/decoy/);
    assert.match(await comparison.innerText(),/Tomorrow 11 AM - 2 PM/);
    assert.equal(await comparison.locator('#lookup').isChecked(),true);
    await comparison.getByText('Cable Shop',{exact:true}).waitFor();
    await comparison.getByText('$1.50/ft',{exact:true}).waitFor();
    const best = await comparison.locator('.best').allInnerTexts();
    assert.match(best[0],/^\$14\.99\s*As of/);
    assert.equal(best[1],'4.75');
    assert.match(await comparison.locator('.best').last().getAttribute('title'),/1,000 assumed ratings/);
    assert.doesNotMatch(await comparison.innerText(),/22\.99/);
    assert.equal(lookups.length,1);
    assert.match(await comparison.innerText(), /3 hour delivery for \$4.99 · FREE delivery Tomorrow, December 21/);
    assert.doesNotMatch(await comparison.innerText(),/Order within|Orders fulfilled|Ships from Amazon/);
    assert.equal(await comparison.getByText('Amazon',{exact:true}).count(),1);
    assert.equal(await comparison.locator('.amazon').count(),1);
    await page.keyboard.press('Escape');
    await comparison.waitFor({state:'hidden'});
    await page.getByText('Compare (2)').click();
    assert.equal(lookups.length,1);
    assert.equal(await comparison.getByRole('columnheader').count(),2);
    const popup = page.waitForEvent('popup');
    await comparison.locator('.offer').click();
    const detail = await popup;
    await comparison.getByText(/Tuesday 7 AM/).waitFor();
    assert.equal(await comparison.locator('.amazon').count(),0);
    assert.match(await comparison.innerText(),/Tuesday 7 AM - 11 AM/);
    assert.match(await comparison.innerText(),/Ships from/);
    await detail.close();
    await comparison.getByText('Remove').first().click();
    await page.locator('#few .af-compare[aria-pressed=false]').waitFor();
    await page.keyboard.press('Escape');
    await comparison.waitFor({state:'hidden'});
    assert.equal(await page.locator('#few .af-compare').getAttribute('aria-pressed'),'false');
    assert.equal(await page.locator('#ad .af-compare').count(),0);
    await page.goto('https://www.amazon.com/example/dp/B000000001');
    const dialog = page.locator('#amazon-digest-host dialog');
    await dialog.waitFor();
    await page.locator('#paid-row').waitFor({state:'hidden'});
    assert.match(await dialog.innerText(),/Anker Cable/);
    assert.match(await dialog.innerText(),/Cable Shop/);
    assert.doesNotMatch(await dialog.innerText(),/Learn more about the seller/);
    assert.match(await dialog.innerText(),/14\.99/);
    assert.match(await dialog.innerText(),/Weighted 4.75/);
    const settings = await context.newPage();
    await settings.goto('https://www.amazon.com/s?k=ranking');
    await dialog.getByText('$1.50/ft',{exact:true}).waitFor();
    await settings.getByRole('button',{name:'How ranking works'}).click();
    await settings.locator('[name=strength]').fill('100');
    await settings.locator('[name=strength]').blur();
    await dialog.getByText(/Weighted 4.79/).waitFor();
    await dialog.getByRole('button',{name:'Compare'}).click();
    await comparison.waitFor();
    assert.equal(await comparison.locator('a').count(),2);
    await comparison.getByText('4.79',{exact:true}).nth(1).waitFor();
    await settings.getByText('Reset').click();
    await comparison.getByText('4.75',{exact:true}).nth(1).waitFor();
    await comparison.getByText('Price per unit',{exact:true}).waitFor({state:'hidden'});
    await dialog.locator('.unit-price').waitFor({state:'hidden'});
    await settings.close();
    assert.match(await comparison.innerText(),/14\.99/);
    assert.equal(await comparison.locator('.amazon').count(),0);
    await page.keyboard.press('Escape');
    await comparison.waitFor({state:'hidden'});
    await dialog.getByRole('button',{name:'Compare'}).click();
    await comparison.waitFor();
    assert.equal(await comparison.locator('a').count(),2);
    await comparison.getByText('Remove').first().click();
    await comparison.getByText('Remove').last().click();
    await comparison.waitFor({state:'hidden'});
    console.log('Comparison passed');
    await page.locator('#dg-auto').uncheck();
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'hidden'});
    await page.reload();
    await page.locator('.launcher').click();
    await dialog.waitFor();
    await dialog.getByText(/First seen at .*14.99/).waitFor();
    for (const [list, expected] of [['$59.99', null], ['$49.99', null], ['$79.99', 'Save 25%']]) {
      await page.keyboard.press('Escape');
      await dialog.waitFor({state:'hidden'});
      await page.locator('#corePrice_feature_div').evaluate((el, list) => {
        el.innerHTML = `<div id="corePriceDisplay_desktop_feature_div">
          <span class="priceToPay">$ 59.99</span>
          <span class="basisPrice"><span class="a-price">${list}</span></span>
          <span class="savingsPercentage">-</span></div>`;
      }, list);
      await page.locator('.launcher').click();
      await dialog.waitFor();
      assert.equal(await dialog.locator('.price').textContent(), '$ 59.99');
      assert.deepEqual(await dialog.locator('.savings').allTextContents(), expected ? [expected] : []);
      assert.equal(await dialog.locator('.list-price').count(), expected ? 1 : 0);
    }
    await dialog.locator('.history-chart').waitFor();
    await dialog.locator('.history-discount').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.priceToPay').evaluate(el => el.textContent = '$10.00');
    await page.locator('.launcher').click();
    await dialog.locator('.history-drop').waitFor();
    assert.match(await dialog.locator('.history-data').innerText(),/Low .10.00 .*High .59.99/);
    await dialog.locator('#dg-track').uncheck();
    await dialog.getByText('Recording paused.').waitFor();
    page.once('dialog',d => d.accept());
    await dialog.locator('#dg-clear-history').click();
    await dialog.getByText(/No local prices saved/).waitFor();
    await page.reload();
    await page.locator('.launcher').click();
    await dialog.getByText('Recording paused.').waitFor();
    assert.equal(await dialog.locator('#dg-track').isChecked(),false);
    console.log('Digest and local price history passed');
    await page.goto('https://www.amazon.com/s?k=belts');
    const start = lookups.length;
    const belt = i => card('belt'+i+'x','Belt',4.8,'15K',
      '<span class="a-price"><span class="a-offscreen">$39.99</span></span>' +
      ['','<span data-cy="sold-by">Amazon.com</span>','<span data-cy="sold-by">Belt Shop</span>'][i%3]);
    await page.locator('main').evaluate((main,html) => main.innerHTML = html,
      Array.from({length:48},(_,i) => belt(i)).join(''));
    await select('sort','value');
    await select('mode','hide');
    await page.locator('main').evaluate((main,html) => main.insertAdjacentHTML('beforeend',html),belt(48)+belt(49));
    await page.locator('#belt49x .af-best').waitFor();
    assert.equal((await ids()).length,50);
    assert.equal(new Set(await page.locator('article .af-score').allInnerTexts()).size,1);
    assert.equal(await page.locator('.af-score button,.af-score a').count(),0);
    assert.equal(lookups.length,start);
    await page.getByText('Reset').click();
    console.log('Equal scores with known and unknown sellers, no product fetches across 50 listings passed');
    await page.goto('https://www.amazon.com/s?k=limits');
    await page.locator('main').evaluate((main,html) => main.insertAdjacentHTML('beforeend',html),
      Array.from({length:10},(_,i) => card('cap'+i,'Item '+i,4,50)).join(''));
    for (let i=0;i<10;i++) await page.locator('#cap'+i+' .af-compare').click();
    await page.getByText('Compare (10)').waitFor();
    const limitWarning = page.waitForEvent('dialog');
    await Promise.all([
      limitWarning.then(async warning => {
        const message = warning.message();
        await warning.dismiss();
        assert.match(message,/up to 10/);
      }),
      page.locator('#few .af-compare').click()
    ]);
    assert.equal(await page.locator('#few .af-compare').getAttribute('aria-pressed'),'false');
    const before = lookups.length;
    await page.getByText('Compare (10)').click();
    await comparison.locator('#lookup').check();
    await comparison.getByText('Cable Shop',{exact:true}).nth(4).waitFor();
    assert.equal(lookups.length-before,5);
    await comparison.locator('#lookup').evaluate(el => el.click());
    assert.ok(await comparison.locator('#lookup').isChecked());
    await comparison.locator('#lookup').uncheck();
    await page.reload();
    await page.getByText('Compare (10)').click();
    await comparison.waitFor();
    assert.equal(await comparison.locator('#lookup').isChecked(),false);
    assert.equal(lookups.length-before,5);
    block = true;
    await comparison.locator('#lookup').check();
    await comparison.getByText(/Automatic checks paused/).waitFor();
    const paused = lookups.length;
    assert.ok(paused-before >= 6 && paused-before <= 7);
    await page.keyboard.press('Escape');
    await page.getByText('Compare (10)').click();
    await comparison.getByText(/Automatic checks paused/).waitFor();
    assert.equal(lookups.length,paused);
    const other = await context.newPage();
    await other.goto(page.url());
    await other.getByText('Compare (10)').click();
    const focused = comparison.getByRole('columnheader').first().locator('a');
    await focused.focus();
    await other.getByText('Remove',{exact:true}).last().click();
    await page.getByText('Compare (9)').waitFor();
    assert.ok(await focused.evaluate(el => el.matches(':focus')));
    await other.close();
    page.once('dialog',dialog => dialog.accept());
    await comparison.locator('#clear').click();
    await comparison.waitFor({state:'hidden'});
    await page.reload();
    await page.locator('#amazon-filter-bar').waitFor();
    assert.equal(await page.locator('#amazon-comparison #open').isVisible(),false);
    assert.deepEqual(errors,[]);
    console.log('Offer limits, opt-out and clearing passed');
  } finally {
    await context.close();
  }
})();
