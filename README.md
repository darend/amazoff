# <img src="extension/icons/amazoff-128.png" width="42" alt=""> AmazOff

A local Manifest V3 extension for desktop Brave on www.amazon.com. It targets English US listings. There is no build step or remote service.

## Install

1. Download **amazoff-0.10.0.zip** from [Releases](https://github.com/darend/amazoff/releases) or use the ZIP shared with you. Unzip it into a folder you plan to keep.
2. Open `brave://extensions` in desktop Brave and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`. For a source checkout, choose `extension/`.
4. Refresh Amazon.com and search for a product. The AmazOff toolbar appears above the results.

For updates, replace the files in the same folder, click **Reload** on the extension and refresh Amazon. Unpacked installations need manual updates.

## Try it

Search Amazon.com for outdoor extension cords and turn on **Price per unit**. Compare two different lengths, then open a product to see its digest. Check that turning the switch off also removes the estimates from Compare and the digest. When reporting problems, include the product ID and what you expected. Avoid sharing raw page HTML, session data or full tracking URLs.

## Search

The toolbar appears above results. Sponsored cards and recognized ad banners are hidden by default. Clear **Hide sponsored** to inspect them. The extension hides page elements and does not block ad requests.

- Set **Min ratings** to 1000 and check **Prime only** to favor established Prime products. Amazon often shows rating counts including ratings without written reviews. Missing values fail an active threshold.
- **Fade** restores visibility on hover or keyboard focus. **Hide** collapses the card.
- Enter preferred brands separated by commas. The extension uses brand labels when available and otherwise looks for words in titles. A compatibility reference can match too.
- Ranked views put filter matches first, then preferred brands within each group, then sort by weighted score or rating count. Amazon order restores the initial sequence. Ranking applies separately to each grid of loaded results. It cannot rank unseen pages.
- **Reset** restores default search preferences. Settings persist locally and sync across open Amazon tabs one field at a time. Existing 0.3 preferences carry over.

Weighted score = `(stars × count + 4 × strength) / (count + strength)`. Under **How ranking works**, set **Weighting strength** to the number of assumed 4-star ratings. The default is 1,000. Use 100 for the previous behavior or 0 to use Amazon's rating directly. With the default, 4.7 stars from 1,000 ratings scores 4.35, while 4.7 from 20,000 scores 4.67. The setting applies to search, Best value, Compare and Product Digest. Minimum stars still uses Amazon's rating.

Hover over a weighted score for its calculation. Search sorts at full precision and displays two decimals. Amazon's star ratings and abbreviated counts may be rounded. Missing scores sort last within their group. This calculation cannot detect fake reviews.

### Price per unit

This optional switch starts off. It uses the listed USD price and a quantity from the product title to estimate cost per foot, item, ounce or fluid ounce. Pounds convert to ounces. A $39.99 cord labeled 50 ft shows $0.80/ft. Hover for the calculation. Estimates appear in search, Compare and Product Digest and do not affect ranking.

AmazOff skips many ambiguous titles, including multiple size labels. Titles can describe a different variant or capacity, so check the quantity before buying. Coupons, shipping and taxes are excluded. No additional product requests are needed.

### Delivery

**Arrives by** includes the selected day, using your device’s local calendar. Three days means today plus three calendar days. This weekend runs through Sunday. Date ranges use the latest promised day. **Free delivery only** requires a free option within the same deadline. Conditional offers still count, so check minimum orders and membership requirements. Missing dates fail an active deadline.

Search filtering makes no product requests. Seller information is often missing from search cards, so AmazOff leaves it out of filtering and ranking. Use Product Digest or Compare to see who sells and ships a specific offer.

### Best value

Select **Best value** under Sort. Open **Adjust value weights** to customize the score. Hover over the score for a breakdown in points.

| Factor | Default weight | Calculation |
| --- | ---: | --- |
| Rating | 40 | Weighted stars divided by 5 |
| Price | 30 | Lowest eligible price in this grid divided by listing price, capped at 1 |
| Ratings count | 15 | Logarithmic scale reaching full credit at 10,000 ratings |
| Prime | 5 | Prime badge shown |

Weights scale to 100 points. A zero weight ignores a factor. A value score requires a positive USD price and ratings. The top score earns a badge when at least two eligible listings match. Preferred brands can move other matches above the badge. Compare package sizes, shipping and coupons separately.

## Compare products

Choose **+ Compare** on search results, then open **Compare (2)** in the lower right. Keep adding products across searches and tabs. Green cells mark the lowest recognized dollar price and highest weighted score when at least two values are available. Prices are per listing, so check package sizes. Use the product title to open Amazon in a new tab.

Gold highlights a direct Amazon seller. Prime and shipping from Amazon are separate signals and do not affect the weighted rating. Delivery estimates reflect the time shown under the saved offer.

Compare stores up to 10 selections. Existing larger lists remain available. **Remove** deletes a column and **Clear all** deletes all comparisons after confirmation, leaving filters intact. Product details and Amazon image URLs stay in this browser profile until removed. There is no automatic expiration for selections.

### Offer checks and privacy

- By default, opening Compare checks missing price, delivery or seller information on Amazon.com using your current browser session. These requests can affect Amazon browsing history. Missing shipping origin alone does not trigger a request. Uncheck **Check missing offers on Amazon automatically** in Compare to cancel checks and disable future automatic requests in Compare across tabs.
- Each opening checks up to five items, two at a time, with a nine-second timeout per request. Closing Compare cancels outstanding checks. Failed lookups have a five-minute cooldown in that tab. A block, challenge or unrecognized product page pauses automatic checks in the tab for five minutes.
- Automatic results stay in the tab. A successful check replaces the displayed offer as a whole, including price and Prime status. **As of** shows when that offer was observed. An incomplete refresh keeps the previous offer and timestamp.
- **Check offer** opens the product in a new tab to update the saved offer for the same variant. The refresh request expires after one minute. **Compare** in the product digest also saves the selected variant and its available specifications.
- AmazOff is disabled in private windows. It renders controls and comparison details inside the Amazon page, where page scripts can read displayed information. It uses no third-party analytics or backend.

## Product digest

On a product page press Escape or Close to return to Amazon. Use **Product digest** to reopen. Uncheck **Show automatically on product pages** to start closed in future. The digest reads available fields when opened. Reopen after changing variants or waiting for lazy-loaded content. Verify the selected offer on Amazon before ordering.

### Local price history

Recording is on by default, including when the digest starts closed. Product visits add recognized USD prices to local extension storage by product ID, with timestamps. Search and background offer checks do not add prices. The digest shows the first observation, then a trend chart, low, high and average. Repeated prices on the same day are skipped unless the price changes. History keeps up to 90 samples per product for the 200 most recently sampled products.

A drop compares against the preceding observation. A discount warning means the advertised deal is at or above your previous average. These observations only reflect visits on this profile and may span different sellers. They cannot establish the market price or verify a sale. When a variant changes with an unchanged price, reload the product to record it.

Uncheck **Save prices on this device** in the digest to pause future recording. **Clear all price history** deletes local price samples for every product after confirmation, leaving comparisons and settings intact. Pause first to keep history empty on future visits.

## Validation

Run `npm ci` once for development, then `npm test` and `npm run test:brave`. Only the browser tests need Playwright. Set BRAVE to override the macOS binary path. Tests use a temporary profile and intercepted pages. Amazon experiments and markup changes can cause missing data or missed ads.

## Backlog

- Duplicate detection and frequently returned item filters.
