# Security and privacy

This extension is intended to process support data locally. It uses `chrome.storage.local` rather than Chrome sync storage. It requests `activeTab` and `scripting` so that page extraction is triggered by a user action, not continuous page monitoring. The distributed v2.5.0 manifest does not request broad host permissions.

**Important:** Local storage is not an encrypted secrets vault. Do not store credentials, authentication tokens, or payment details in extension fields. Avoid committing customer records, captured HTML, HAR files, session cookies, or real ticket exports to GitHub.

The source has not undergone an independent security audit. Review all changes before deploying on production admin pages. Report vulnerabilities privately to the repository owner rather than posting sensitive details in public issues.