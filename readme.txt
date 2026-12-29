=== Cleolabs Product Compliance for WooCommerce – GPSR, CE Marking and Rules by Country ===
Contributors: cleolabs
Tags: gpsr, product compliance, product safety, ce marking, woocommerce
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 7.4
Requires Plugins: woocommerce
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Find which product rules apply before you sell in a new country: GPSR, CE marking, labelling, packaging. Each rule links to its official source.

== Description ==

You want to sell a product in a new country, or import it under your own brand. Which rules apply? Which tests and documents do you need?

Pick a product from your WooCommerce store and a country. Cleo Labs researches the official texts and returns:

* the legal texts to follow, with a link to each official source;
* the obligations in each text, and who is responsible for them;
* the tests and documents to gather.

= What a check can cover =

The answer depends on your product and the country. For example:

* **European Union**: the General Product Safety Regulation (GPSR), CE marking, REACH and other chemical limits, packaging rules;
* **United Kingdom, United States, Canada, Japan, Australia and other countries**: the national safety, labelling and testing rules that apply to your product.

This is useful when you open a new country, import a product, sell under your own brand, or need to know which documents to ask your supplier for.

The plugin researches rules. It does not add safety information, labels or a responsible person to your product pages.

= How it works =

1. Open **WooCommerce > Product compliance**, or click **Check compliance** in your product list.
2. Review the information read from your product sheet. Your product is not modified.
3. Choose the country and answer a few questions.
4. The report appears in your WordPress admin after several minutes. A copy is sent to you by email.

The report is written in English. It helps you prepare: it is not legal advice and does not certify that a product complies.

= Price =

The first check is free. Each further check costs €20, VAT included, for one product and one country. There is no subscription and nothing is charged automatically: you confirm each payment on a secure Stripe page. Once the report is delivered, the payment is not refunded. If the research fails, you can start it again for free or ask for a refund at contact@cleolabs.co.

= Bundled font =

The plugin's page uses Instrument Sans, bundled with the plugin under the SIL Open Font License 1.1 (assets/fonts/OFL.txt).

= External services =

This plugin relies on the Cleo Launch service, operated by Cleo Labs at https://www.cleolabs.co. The research is done on Cleo's servers, so the plugin cannot produce a report without it.

Nothing is sent when you install or activate the plugin, or when you browse your products. Data is sent only after a shop manager ticks the consent box and submits a product check:

* the product information shown in the form (name, description, composition, audience, category, brand, SKU, packaging), the product's visible attributes, its ID and, if it is published, its URL;
* the country, your situation and your answers to the questions;
* the name and email address entered in the form, and the name and address of your site;
* a random identifier created for your site, so that only your site can read its reports.

After a first check, opening the plugin's page also sends this identifier and the address of your site, to load your checks and the price of the next one. Your site address, email address and server IP address are also used, in coded form, to give the free check only once.

If you pay for a check, you are sent to a payment page operated by Stripe for Cleo Labs. You enter your card and billing details there; the plugin never sees them. Cleo Labs sends Stripe the product name, the country and your email address. Stripe terms: https://stripe.com/legal/consumer - Stripe privacy policy: https://stripe.com/privacy

Cleo Labs uses an AI model to read the texts and write the report, emails you a copy, receives a copy and may contact you about it. No customer or order data is sent.

* Terms: https://www.cleolabs.co/en/terms
* Privacy policy: https://www.cleolabs.co/en/privacy

== Installation ==

1. Install and activate WooCommerce.
2. Install and activate this plugin.
3. Open **WooCommerce > Product compliance**.

== Frequently Asked Questions ==

= Do I need an account or an API key? =

No.

= Does it help with GPSR? =

Yes, for the research part. If your product falls under the General Product Safety Regulation in the EU country you choose, the report is meant to list the obligations, who is responsible for them and the documents to gather. It does not make your product compliant by itself.

= Which products can I check? =

Consumer products such as toys, homeware, textiles, cosmetics, electronics or accessories. The more precise your description and materials are, the more precise the report is.

= How many countries can I check? =

One country per check. The first check is free, then each check costs €20, VAT included.

= Does the plugin change my products or my storefront? =

No. It only reads the product you choose, and it adds nothing to your public pages.

= Who can use it? =

Users who can manage WooCommerce: administrators and shop managers.

= What happens when I delete the plugin? =

The site identifier is deleted from your database, so the reports can no longer be opened from this site. To have your reports deleted from Cleo's servers, write to contact@cleolabs.co.

== Screenshots ==

1. Pick a product from your WooCommerce store.
2. Review the information read from your product sheet.
3. Choose the country and your situation.
4. The report: rules, obligations, official sources and documents to gather (example data).

== Changelog ==

= 1.0.0 =
* First version.
