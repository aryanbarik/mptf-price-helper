# MPTF Pricing Helper

A Tampermonkey userscript for checking unusual item prices on Marketplace.tf.

## Install

1. [Install Tampermonkey for your browser](https://www.tampermonkey.net/).
2. [Install MPTF Pricing Helper](https://raw.githubusercontent.com/aryanbarik/mptf-price-helper/main/mptf-price-helper.user.js).
3. Click **Install** in the Tampermonkey tab that opens, then refresh Marketplace.tf.

If the script opens as plain text, open the Tampermonkey dashboard, select **Utilities**, and paste the script link above into **Install from URL**.

## Use

Open an unusual item page on [Marketplace.tf](https://marketplace.tf/). The script adds a relevant sales table below the sales graph. Click **Get key prices** to calculate prices in keys, then **Copy table** to copy the results and item link. Enable a row's **Mean?** checkbox before fetching prices to use nearby dates when looking up key prices.

Steam Community Market and Mannco.store buttons appear alongside the page's backpack.tf link and open the matching item pages. For unusuals, the Steam button opens the item's shared Unusual page filtered by the effect. Mannco.store links resolve through schema.autobot.tf so unusual effects are included. Allow access to that domain if Tampermonkey asks. While a link loads, its button cannot open a listing. If a lookup fails, click the affected button to retry.

The pricing table runs only on unusual item pages by default. Sign in to Marketplace.tf before fetching key prices.

## Updates

Tampermonkey checks this repository for updates. You can also reopen the [installation link](https://raw.githubusercontent.com/aryanbarik/mptf-price-helper/main/mptf-price-helper.user.js) to install the latest version.
