# Working on AmazOff

Load the `extension/` directory as an unpacked extension in desktop Brave. No build step is required. After editing a file, reload the extension at `brave://extensions` and refresh the Amazon tab.

## Local checks

Use Node.js 18 or later. Install the development dependencies once with `npm ci`.

- `npm test` runs the unit tests.
- `npm run test:brave` runs Playwright against desktop Brave using a temporary profile and intercepted pages. Set `BRAVE` to the browser executable path if it differs from the macOS default.

For bug reports, include the browser version, steps to reproduce and the product ID when relevant. Remove account details, tracking parameters and session identifiers from examples. Avoid posting raw page HTML.
