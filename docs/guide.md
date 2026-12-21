# How AmazOff works

[Back to AmazOff](../README.md)

## Why two products with the same stars can rank differently

AmazOff gives more weight to a rating backed by more people. With the default settings, two products rated 4.7 stars get different scores.

| Amazon stars | Ratings | Weighted rating |
| ---: | ---: | ---: |
| 4.7 | 1,000 | 4.35 |
| 4.7 | 20,000 | 4.67 |

The calculation adds a baseline of 1,000 assumed ratings at 4 stars. This pulls smaller samples closer to 4. **Min stars** always uses Amazon’s displayed rating, so both products above pass a 4.5-star filter.

Click the **ⓘ** beside **Reset** to open **How ranking works**. Set **Weighting strength** to change the number of assumed ratings. Use **0** for Amazon’s rating or **100** for a lighter adjustment. This setting also affects Best value, Compare and Product Digest.

```text
Weighted rating = (stars × ratings + 4 × strength) / (ratings + strength)
```

Hover over a score to see its calculation. Search sorts before rounding to two decimal places, so products that display the same score can still have a consistent order. Amazon may round both stars and counts such as 1.7K. The score cannot detect fake reviews.

## How Best value works

Select **Sort by → Best value**, then open **Adjust value weights**. The weights are relative. AmazOff scales them to 100 points. Set a factor to zero to ignore it.

| Factor | Default weight | How it earns points |
| --- | ---: | --- |
| Rating | 40 | Weighted rating divided by 5 |
| Price | 30 | Lowest qualifying price in the grid divided by this price, capped at 1 |
| Ratings count | 15 | More ratings earn progressively smaller gains, up to 10,000 |
| Prime | 5 | Amazon shows a Prime badge |

A score requires ratings and a positive USD price. When at least two qualifying products have scores, the highest earns the **Best value** badge. The calculation uses the listing price. Turning on **Price per unit** leaves the ranking unchanged.

## How filters affect the results

- **Order.** AmazOff ranks each loaded grid separately. Matches come first, then preferred brands within each group, then your chosen score or rating count. A preferred brand can appear above the Best value badge. **Amazon order** restores the original sequence.
- **Brands.** AmazOff uses the brand label when available and otherwise checks the title. A product described as compatible with a brand can also match.
- **Ratings.** Amazon’s rating count can include ratings without a written review. If a listing lacks a value required by a filter, it won’t match.
- **Delivery.** Deadlines include the selected date, using your device’s calendar. For a date range, AmazOff uses the last day. **This weekend** runs through Sunday. **Free delivery only** requires a free option that meets the deadline. Minimum orders and membership conditions may still apply.
- **Sponsored listings.** AmazOff hides recognized page elements. Amazon can still load ads, and changes to its layouts can cause a listing to slip through.

## Why a unit price or seller might be missing

**Price per unit** starts off. It estimates cost per foot, item, ounce or fluid ounce from the title and listed price. Pounds convert to ounces. Hover over the estimate to inspect the calculation. AmazOff skips titles with missing or conflicting quantities. Coupons, taxes and shipping can change the final cost.

Amazon often leaves seller information off search cards. Seller identity has no effect on ranking. Use **Compare** or open the product to check the offer for the size or color you want.

## How fresh are the offers?

Compare saves a snapshot when you select a product. **As of** shows when the offer was observed. Click **Check offer** when available to open the product in a new tab and refresh the saved offer for that variant. You can also select **Compare** in Product Digest after choosing a size or color.

By default, opening Compare checks up to five incomplete offers for missing prices, delivery or seller details. Missing shipping origin alone won’t trigger a check. Results from automatic checks stay in the current tab. Closing Compare cancels pending checks. If Amazon blocks a request, automatic checks pause in that tab for five minutes.

To disable these requests across tabs, uncheck **Check missing offers on Amazon automatically**. **Remove** drops one saved product and **Clear all** removes all comparisons. Neither changes your search filters.

## What price history records

AmazOff records observed prices on product visits, including when the digest starts closed. Searches and automatic offer checks leave history unchanged. It keeps up to 90 observations each for the 200 most recently sampled products. An unchanged price is recorded at most once per day.

A price drop compares the current price with the preceding observation. A discount warning means the advertised deal is at or above your previous average. Your history can include offers from different sellers and only covers visits in this browser profile.

To start fresh without recording new prices, turn off **Save prices on this device** before choosing **Clear all price history**. Comparisons remain saved until you remove them.

AmazOff is disabled in private windows. It displays information inside Amazon pages, where page scripts can read the displayed content.
