# <img src="extension/icons/amazoff-128.png" width="38" alt=""> AmazOff

AmazOff is a desktop Brave extension that hides sponsored listings on Amazon.com and helps you choose between the remaining products. You can filter by ratings and delivery, compare offers side by side, and see how a price has changed since your last visit.

It works on English-language Amazon.com listings in US dollars.

![AmazOff search toolbar with Prime only, a minimum of 1,000 ratings and 4.5 stars, and price per unit enabled](docs/toolbar.png)

## Install in Brave

1. Under **Assets** on the [latest release](https://github.com/darend/amazoff/releases/latest), download the file named `amazoff-<version>.zip`. Unzip it into a folder you’ll keep.
2. Open `brave://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and choose the folder containing `manifest.json`.
4. Refresh any open Amazon tabs and search on www.amazon.com. The AmazOff toolbar appears above your search results.

If you downloaded GitHub’s source archive, choose the `extension/` folder inside it.

To update, replace the files in that same folder, click **Reload** on the AmazOff card in Brave, and refresh Amazon. Updates are manual.

## Narrow your search

AmazOff hides recognized sponsored listings and banners by default. Turn off **Hide sponsored** to see them again.

For example, if you’re shopping for an extension cord, turn on **Prime only**, set **Min ratings** to **1,000** and **Min stars** to **4.5**. Choose **Arrives by → Tomorrow** if you need it soon. The toolbar shows how many loaded listings match.

| If you want to… | Use |
| --- | --- |
| Keep near misses visible | **Other results → Fade others**. Hover over a faded product to read it. |
| See only matches | **Other results → Hide others** |
| Put familiar brands first | **Prefer brands**. Separate names with commas. |
| Balance stars and rating count | **Sort by → Weighted rating** |
| Factor in price and Prime | **Sort by → Best value** |
| Restore Amazon’s original order | **Sort by → Amazon order** |

Your choices carry over to other searches. **Reset** restores the default settings.

## Compare prices and offers

Turn on **Price per unit** to compare different sizes. A 50-foot cord at **$39.99** costs **$0.80/ft**. A 200-foot cord at **$59.99** costs **$0.30/ft**. AmazOff estimates the quantity from the title, so check the selected size or pack count.

Click **+ Compare** on up to 10 products, then open **Compare** in the lower right. You can add items from different searches. Green marks the lowest listed price and highest weighted rating. Gold marks Amazon as the seller. **Ships from Amazon** means Amazon handles shipping, even when another company sells the item.

## Open a product

**Product Digest** opens automatically on product pages. It brings the price, specifications, review highlights, seller, delivery and return details into one view when Amazon provides them. Press **Esc** to close it. To open it only when you want it, uncheck **Show automatically on product pages** and use the **Product digest** button.

**Price history** starts with your first visit. On later visits, you’ll see a chart with the low, high and average prices recorded on this device. Turn off **Save prices on this device** to pause recording, or use **Clear all price history** to delete saved prices.

## Privacy

Settings, comparisons and price history stay in your browser profile. AmazOff has no analytics or backend service. Search filters run on the page. Opening Compare can request missing offer details from Amazon using your signed-in session, which may affect your Amazon browsing history. To stop these requests, uncheck **Check missing offers on Amazon automatically** in Compare.

Amazon page scripts can read information displayed in AmazOff panels, including comparisons and price history. See the [privacy notice](PRIVACY.md) for storage limits and deletion controls.

[How scores, delivery filters and offer checks work](docs/guide.md) · [MIT license](LICENSE)

AmazOff is an independent project. Neither Amazon nor Brave sponsors or endorses it.
