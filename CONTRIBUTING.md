# Contributing

1. Keep the extension Manifest V3-compatible and avoid adding permissions without a documented reason.
2. Never commit client records, credentials, or production page dumps.
3. Document changes in `CHANGELOG.md` and update the manifest version for releases.
4. Test per-field and bulk sync separately for ticket, client, product, invoice, Name, and Contact.
5. Verify rich HTML clipboard output and the plain-text fallback in the intended editor.
6. Test against authenticated Upmind pages only with appropriate authorization.