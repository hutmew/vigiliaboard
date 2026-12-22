# Vigilia Board

Vigilia Board is an interactive UI mock for managing code review findings across repositories. Explore a sample workspace, inspect the evidence behind a finding, assign an owner, and follow a fix through review.

![Vigilia Board overview with open findings, trends, and review priorities](docs/ui/overview.png)

## Run locally

Use [Bun](https://bun.sh/) from the repository root.

```sh
bun install --frozen-lockfile
bun run dev
```

Open the local URL printed by Vite. No account, database, API key, or external review tool is required.

## Try the review workflow

1. On **Overview**, select **Review findings** to open the current repository selection.
2. In **Findings**, filter by severity or owner. Open **Quick preview** at the end of a row and use the left and right arrow keys to move between findings.
3. Open a finding to inspect its reports, change its owner or status, and check the activity history. Press Cmd+K or Ctrl+K to search for a finding or a page.
4. Select your name in the sidebar to open **Settings** or try **Log out**. **Continue as** returns to the same page.

## What the mock stores

The data is fictional. Reports, code excerpts, engine and model labels, pull requests, and usage figures are examples. The mock does not run scans, generate fixes, or connect to a repository, an identity provider, or an MCP server.

- Reloading resets changes to findings, fixes, scans, exclusions, and budgets.
- Profile photos, display names, email addresses, themes, time preferences, and default list settings stay in browser storage. Use sample values on shared devices.
- Logging out only changes the current tab's display. It does not protect or erase locally stored data.

## Design notes

The design notes are in Japanese.

- [Review workflow and data model](docs/review-workflow.md) explains how reports, findings, and fixes relate and where external review tools fit.
- [UI and interaction design](docs/ui-review.md) covers navigation, filters, the account menu, and mobile layouts.
- [Authentication and authorization](docs/authentication.md) describes the proposed Better Auth integration. Authentication is not implemented in this mock.

## Check the mock

```sh
bun run typecheck
bun run check
bun run build
```

To check the production build in Chromium, install the browser for the workspace's Playwright version and run the screenshot suite.

```sh
cd apps/web
bunx playwright install chromium
bun run shots
```

The suite starts a temporary local server. It reports failed actions, browser errors, and page overflow, then prints the screenshot directory. Set `VIGILIABOARD_SCRATCH` to a dedicated temporary directory to change the output location.

## License

Copyright (C) 2026 The Vigilia Board authors.

Vigilia Board is licensed under the [GNU Affero General Public License, version 3 only](LICENSE) (`AGPL-3.0-only`). You may use, modify, and self-host it, including for commercial purposes. If you modify it and let others use your version over a network, you must offer those users its source code. The license text sets the exact terms.

External contributions require a Contributor License Agreement. See [CONTRIBUTING.md](CONTRIBUTING.md) before you open a pull request.
