# Static preview deployment

Publish index.html, favicon.svg and language/{manifest.json,ko.json} under the same directory on HTTPS. No user setup. Keep the source archive off the public runtime path. Serve index.html and JSON with revalidation and deploy the directory atomically. The application is inline with CSP script/style hashes. Only the app permits same-origin connections. Dashboard connections remain disabled. No worker or separate stale JS cache. HTML from a different release rejects changed JSON. Old validated data remains usable by that exact build.

For reproducible checks use npm run build, npm run manifest:write and npm run check. For a new release first commit reviewed source, then run LOGOS_SOURCE_COMMIT=$(git rev-parse HEAD) npm run build -- --stamp in the clean checkout and regenerate the inventory. The UI identifies the source revision, not the subsequent packaging commit. Use unknown for unverified builds. Do not regenerate a stamp during verification.

File URLs retain the embedded core and optional pinned local import. Insecure non-loopback HTTP falls back to core. The Cache API restores dictionary bytes only when the page itself is available. It does not make the entire website offline-installable. Storage denial leaves a validated in-memory pack for the tab lifetime.
