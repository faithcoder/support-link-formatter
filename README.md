# Support Link Formatter v2.6 — Upmind sync and bank transaction ID generator

## Install/update

1. Extract the ZIP. In `chrome://extensions`, enable Developer mode.
2. For a new installation choose **Load unpacked** and select the `support-link-formatter` folder.
3. To update an existing unpacked installation, replace the contents of its existing folder with the files from this version and click **Reload**. This retains extension-local data as long as the same extension ID/profile is used. Back up any important values before replacing an installation.

## Usage

Each field has its own **↻** Sync button immediately next to **×** Remove. Open the relevant Hosting.com / Upmind tab and click ↻ for the desired field.

- Ticket: detects a distinct reference ID (for example `RNU-659-57959`) near the ticket heading or an explicitly labeled ticket ID. Does not copy the subject or numbers found only in the subject.
- Client: reads an email address from the page and finds a client profile link. If either is unavailable, it does not change the field.
- Product / Service: prefers a linked product on the ticket; alternatively uses a product detail page title and URL.
- Invoice: uses a linked assigned invoice number or the number on an invoice detail page. If no invoice is assigned, it does not change the field.
- Other labels: syncs the active page URL only and retains the existing value.

Existing values or URLs require confirmation before changes. The extension deliberately fails closed if it cannot reliably identify the desired item. Depending on the actual Upmind page DOM, selectors may need further adjustment; this build has not been tested in a logged-in Upmind session.

## Privacy and permissions

All data stays in `chrome.storage.local`, which does not use Chrome Sync. The extension requests `storage`, `clipboardWrite`, `activeTab`, and `scripting`. It has **no host_permissions**, content scripts running continuously, background service worker, analytics, external libraries, or network requests. Page inspection occurs only on clicking a row's Sync button, and only for supported HTTPS Hosting.com / Upmind domains. It reads page text and links, then returns the selected value and URL to the popup. The extension restricts storage access to trusted extension contexts.

The extension does not encrypt locally stored values. Other software or browser extensions with sufficient local/browser access may still access sensitive data. Avoid saving credentials, tokens, and highly sensitive information. No software can guarantee zero security risk.

## Clipboard

**Copy formatted** writes both `text/html` and `text/plain` to the clipboard. **Copy plain text** writes text only. Link preservation depends on the destination editor.


## v1.5 changes
- Default Service field removed (Product is used for products and services).
- On upgrade, empty Service fields are removed from built-in templates and current fields; populated Service fields are preserved.
- Invoice detection checks invoice links and their surrounding card for invoice numbers, including when the link text is only “View invoice”. If no linked invoice with a visible number is found, the existing value remains unchanged.
- All detection runs locally in the active tab after an explicit Sync click. No external requests.

## v1.8 Invoice detail sync
On Hosting.com Upmind invoice detail pages, use the current tab URL and detect the displayed invoice number. If no invoice number is found, the extension does not fabricate one.

## v1.9 Product detail sync
On a specific Upmind product detail page, both Sync Current Tab and the individual Product sync use the displayed product title and the current page URL. Generic subscriptions/active navigation labels are excluded. Product detection depends on the live page DOM and should be verified on the relevant Upmind screen.

## v2.0 Name and client-link sync
- Optional custom `Name` field: on a client/ticket page, attempts to read the client name from the sidebar/profile heading and links it to the client profile. Does not use ticket subject text.
- Client field: on a product detail page, links the client email to the current detected product URL (same URL as Product). On other pages, it uses the client profile URL.
- Both individual field Sync and Sync Current Tab share these rules. The UI and stored templates remain unchanged.
- Client-name extraction is conservative and may need a real HTML sample for precise matching.

### Numbered invoice fields (v2.1)
Custom labels such as `Invoice 2`, `Invoice #3`, and `Invoice-4` use the same invoice detection as the built-in `Invoice` field. Clicking the individual sync icon on an invoice detail page captures the displayed invoice ID and the current tab URL. The bulk Sync Current Tab action also supports these aliases. No additional permissions or network calls.

## v2.2 Upmind sync changes
- Client email links to the Client card profile URL where exposed, otherwise the current client ID profile route. Never links to the product.
- Custom `Name` and `Contact` fields capture the customer name from the ticket Client card, with sidebar fallback.
- No background monitoring, network requests, or cloud synchronization.

## v2.3 Client profile and Contact sync
- Client email now links to the current client profile route or the ticket Client card profile link; generic `/admin/clients/bulk-actions/` is explicitly rejected.
- Custom `Name` captures the customer name from the Client card/sidebar.
- Custom `Contact` captures the phone number from the left sidebar (if visible), not the customer name.
- Both individual Sync and Sync Current Tab use these rules. No network requests or extra permissions.


## v2.5 Contact field
The custom `Contact` field now prioritizes telephone links and phone-number text in the upper-left client identity area. It avoids menu text and numeric identifiers; when no confident phone number is available, the field is left unchanged.

## Repository maintenance

See [CHANGELOG.md](CHANGELOG.md) for version history, [SECURITY.md](SECURITY.md) for privacy considerations, and [CONTRIBUTING.md](CONTRIBUTING.md) for development/testing guidance. Do not commit customer data or session material.

## Transaction ID Generator (v2.6)

Switch to the **Transaction ID** tab. Select cheque deposit or bank transfer, choose EBL, EySoft Bank Asia, or a custom bank identifier, and enter the reference/cheque number, date, and ticket ID. The output updates as you type. Click **Copy transaction ID** or **Send to Formatter**.

Examples:
- EBL cheque: `Cheq_Deposit_48918_on_EBL_22_Apr_26_Ticket_SGU-515-89182`
- EBL transfer: `Bank_Transfer_48918_on_EBL_22_Apr_26_Ticket_SGU-515-89182`
- EySoft Bank Asia: `Bank_Transfer_on_EySoft_Bank_ASIA_LID02311255665_07_Dec_26_Ticket_ATW-736-98776`

For transfers without a reference, `00` is used. The Bank Asia example places the reference after the bank identifier, unlike the EBL example. Custom banks follow the EBL ordering. Date is `DD_MMM_YY` (month abbreviation), not numeric MM. Transaction IDs are formatted text only; no payment confirmation or invoice update is performed.

## v2.6.1 — Account and bank selectors

The Transaction ID tab has separate **Account / Brand** (EySoft, EyHost) and **Bank** (EBL, Bank Asia, Other) dropdowns. Bank Asia follows `Bank_Transfer_on_EySoft_Bank_ASIA_REFERENCE_DATE_Ticket_ID` (or `EyHost`); EBL follows `Bank_Transfer_REFERENCE_on_EySoft_EBL_DATE_Ticket_ID` (or `EyHost`). These strings are local identifiers, not proof of payment.

### Optional transaction account / brand (v2.6.2)
Choose **None (no account / brand)** when neither EySoft nor EyHost is needed. The generator omits that segment, e.g. `Bank_Transfer_48918_on_EBL_22_Apr_26_Ticket_SGU-515-89182`.


### Keeping your transaction draft
The Transaction ID Generator automatically saves its inputs in local Chrome storage and restores them when the popup is reopened. It also remembers whether you were viewing the Formatter or Transaction ID tab. Draft data stays in this browser profile, not in GitHub or on a server.