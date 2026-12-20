# Forklight for GitHub

Pick out your own projects, see which repos are forks, and jump from a fork to its owner's pull requests in the original project. Pin a repo here without changing your public GitHub profile.

![Two Resolve repositories on GitHub, one marked Fork with an Upstream PRs link and the other pinned](docs/repositories.png)

## Install from a folder

1. Use the [extension folder](extension) from this checkout, or extract the Forklight ZIP. The folder you select should contain `manifest.json` directly.
2. Open `edge://extensions`, `chrome://extensions` or `brave://extensions` in the address bar.
3. Turn on **Developer mode**, click **Load unpacked** and select that folder.
4. Refresh any open GitHub tabs. Keep the extension folder in place while you use it.

For updates, replace the unpacked files and click **Reload** on the extension. There is no automatic updater.

## First minute

- Visit [a profile with both kinds of repo](https://github.com/ByteGath?tab=repositories). Click **Originals**, then **Forks**. The counts and search field cover the current page. Use GitHub's own search for results across pages.
- On a fork, **Upstream PRs** opens a GitHub search for the fork owner's contributions to the source repo. The shortcut appears when GitHub supplies the upstream name.
- Click the pin next to a repo. Open the drawer with **Alt + Shift + G** or the fork icon to find it again. Press **Esc** to close the drawer.
- On a repository's pull request list, choose **Changes requested**, **Approved**, **Merged** or another review shortcut. Each opens a fresh GitHub search. **Awaiting review** means open, non-draft PRs with no reviews.

The drawer shows the signed-in handle, even when you're on somebody else's profile. Open the [settings](docs/settings.png) to start on Originals, turn individual features off, or choose an accent and a finish. OLED darkens GitHub's dark theme. The extension popup can re-enable the drawer.

## Privacy

The extension runs on GitHub.com. It needs no token or extra login and has no runtime dependencies. It stores settings and pinned names on this browser, with separate pin lists for each signed-in handle and for signed-out browsing. See [Privacy](PRIVACY.md).

## Development

Run these from the project root. The unit tests and demo builder only require Node.js. The browser tests use Playwright and a temporary profile with simulated pages. They don't use your GitHub session.

```sh
npm test
npm ci
npx playwright install chromium
npm run test:browser
```

- `node scripts/preview.cjs` builds a standalone demo at `dist/Preview.html` using the same UI scripts and in-memory settings.
- `python scripts/package.py` builds `dist/forklight-0.1.0.zip` from an explicit file list using Python 3.10 or newer. The ZIP contains the extension and license only.

GitHub can change its page layout. If a control disappears, a report with the browser version, page type and what you expected is enough to start. Please leave private repository names out of screenshots.

[MIT license](LICENSE) · ByteGath
