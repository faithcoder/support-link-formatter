## 2.6.2 — Optional account / brand
- Added **None (no account / brand)** as the default account selector choice.
- When None is selected, omit the EySoft/EyHost segment without leaving a double underscore.
- EySoft and EyHost remain available for transactions that require them.

## [2.6.1] - 2026-12-31
- Split Account / Brand (EySoft or EyHost) from Bank (EBL, Bank Asia, or Other).
- Build transaction IDs using the selected account and bank independently.
- Keep Bank Asia’s documented `on_ACCOUNT_Bank_ASIA_REFERENCE` ordering; EBL and other banks use `REFERENCE_on_ACCOUNT_BANK`.
- No changes to existing Link Formatter syncing.

# Changelog

This changelog summarizes the development history discussed during support sessions. Earlier versions were distributed as ZIP files rather than tagged Git commits; entries describe intended changes and fixes, not independently verified live-Upmind test results.

## [2.6.0] - 2026-12-31
- Add a separate Transaction ID tab with cheque deposit and bank transfer types.
- Support EBL and EySoft Bank Asia transaction formats, plus a configurable bank identifier.
- Generate `DD_MMM_YY` dates, validate ticket IDs, and use `00` when a transfer reference is blank.
- Add one-click copying and optional insertion into a Transaction ID field in the Link Formatter.
- No new extension permissions or network requests. Transaction IDs are generated locally.
- Transaction IDs are formatting aids only; they do not verify bank payments or update invoices automatically.

## [2.5.0] - 2026-12-12
- Improve custom **Contact** field extraction from the client's profile/sidebar, preferring phone-number links and avoiding unrelated IDs.

## [2.4.0] - 2026-12-12
- Tighten custom **Name** extraction to avoid incorrectly selecting sidebar navigation labels such as "Orders".

## [2.3.0] - 2026-12-12
- Improve Client profile URL selection; exclude generic `/admin/clients/bulk-actions/`.
- Add or refine custom Name and Contact extraction.

## [2.1.0] - 2026-12-12
- Support individually syncing numbered invoice fields such as "Invoice 2".
- Note: bulk sync may update multiple invoice fields with the same current invoice; use individual buttons to keep separate invoices.

## [2.0.0] - 2026-12-12
- Add custom Name field syncing.
- Adjust Client link behavior on product pages.

## [1.9.0] - 2026-12-12
- Prioritize the displayed product title and current product detail URL over generic subscription paths.

## [1.8.0] - 2026-12-12
- Improve direct invoice-detail-page detection: invoice ID and current page URL.

## [1.7.0] - 2026-12-12
- Extract invoice IDs from Upmind ticket invoice cards even when clickable anchors have no `href`.
- Preserve existing invoice URL when a destination cannot be resolved.

## [1.6.0] - 2026-12-12
- Refine client email detection in the sidebar and invoice card parsing.

## [1.5.0] - 2026-12-12
- Improve assigned-invoice extraction.
- Remove the default Service field; Product covers products and services.

## [1.4.0] - 2026-12-12
- Refine ticket reference detection and product links.

## [1.3.0] - 2026-12-12
- Restore bulk **Sync Current Tab** alongside per-field sync.

## [1.2.0] - 2026-12-12
- Add individual sync controls next to each field's remove control.
- Extract values without adding redundant field prefixes.

## [1.1.0] - 2026-12-12
- Add on-demand Hosting.com / Upmind active-tab syncing.

## [1.0.0] - 2026-12-12
- Initial popup with label, value and URL inputs; HTML/plain-text clipboard formats, templates, local persistence and live preview.

## Known limitations
- Upmind uses some JavaScript-driven links without `href`; invoice UUIDs cannot be derived from invoice numbers alone.
- Extraction selectors depend on Upmind's current HTML and may need updating after UI changes.
- Changes have not been verified against a live authenticated Upmind instance.