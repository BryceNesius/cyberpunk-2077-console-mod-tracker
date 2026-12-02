# Night City console mod tracker

A buildless Cyberpunk 2077 console mod tracker. Serve `dist/` with any static web host. The checked-in preview contains six verified mod.io listings; it is an incomplete historical selection, not a live catalog.

## Enable automatic tracking and publication

1. Put this project in the root of your own GitHub repository, including `.github/workflows/sync.yml`.
2. Obtain your own read-only mod.io API key through your [mod.io API access dashboard](https://mod.io/me/access). Add it as a GitHub Actions repository secret named `MODIO_API_KEY`. Never commit the key.
3. In the repository’s Settings → Pages, select **GitHub Actions** as the deployment source. Allow GitHub Actions to write repository contents. If branch protections prohibit bot pushes, adapt the workflow to your repository’s review policy.
4. Run **Sync console mod catalog** manually from the Actions tab. It creates the first baseline, commits catalog/history data, and publishes `dist/` to GitHub Pages. Later scheduled runs occur hourly, subject to GitHub’s scheduling delays. GitHub may disable schedules in inactive public repositories; check Actions if the last-check timestamp stops advancing.

The included workflow has not been installed or activated for you. Its updates go to the GitHub Pages URL returned by the deployment, not automatically to an independently published Sites copy. A Sites copy requires a new Sites deployment to receive changed files.

Reload the tracker in your browser to fetch the latest published snapshot. The feed shows the time of the last successful source check. A browser reload reads the published data. GitHub Actions runs the source checks in the background, and repository owners can start one immediately from the Actions tab.

## Date and availability semantics

- **Catalog preview:** dates come from each linked mod.io page’s `Date live` field. They are not inferred console approval dates.
- **Baseline:** the first successful API check displays the existing console catalog together, explicitly as a baseline rather than new releases.
- **New:** a listing is first observed in the console catalog after that baseline, or returns after being absent. This is an observed date in UTC, not a guaranteed release date.
- **Updated:** a live console file ID or console availability changes between successful checks. PC files, title changes, descriptions, and other metadata do not trigger an update.
- An hourly polling interval can miss changes that appear and disappear between checks. Historical entries remain available to the tracker if a listing later disappears.

The sync resolves the game ID from `cyberpunk-2077`, explicitly queries PS5, Xbox Series, and Switch 2, follows pagination, and reads live console file IDs. It fails without overwriting the previous catalog when authentication, pagination, or response validation fails. `snapshots/` retains the last successful snapshot for each UTC date; `dist/data.json` retains daily new/updated observations.

## Local sync and preview

Requires Node.js 22+. Set `MODIO_API_KEY` in your shell’s environment through your preferred secret manager, then run:

```sh
node scripts/sync-mods.mjs
python3 -m http.server 8000 --directory dist
```

Open `http://localhost:8000`. No npm dependencies or build step are required. API synchronization has been validated with synthetic fixtures but needs a real API key for an end-to-end live check.

## Sources

- [CDPR’s console mod instructions](https://support.cdprojektred.com/en/cyberpunk/xbox/gameplay/issue/3034/cross-platform-mod-support-how-to-1)
- [mod.io API documentation](https://docs.mod.io/restapi/docs/get-mods)
- [Platform live-file schema](https://docs.mod.io/restapi/docs/schemas/mod-platforms-object)
- Every preview listing links directly to its evidence page on mod.io.

This is an unofficial fan project, not affiliated with CD PROJEKT RED or mod.io.
