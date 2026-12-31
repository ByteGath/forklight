# Forklight for GitHub

See your public projects without mixing in forks or private work. Pin repositories in your browser and jump from a fork to its owner's pull requests in the original project.

![Forklight with three fictional repositories. Orbit-watch is pinned, trail-tiles is a fork, and tape-shelf is private.](docs/repositories.png)

## Install from a folder

1. [Download the source ZIP](https://github.com/ByteGath/forklight/archive/refs/heads/main.zip), extract it and find the [extension](extension) folder inside `forklight-main`. It contains `manifest.json`. You can skip the build tools.
2. Open `edge://extensions`, `chrome://extensions` or `brave://extensions` in the address bar.
3. Turn on **Developer mode**, click **Load unpacked** and select the **extension** folder.
4. Refresh any open GitHub tabs. Keep the extension folder in place while you use it.

For updates, replace the unpacked files and click **Reload** on the extension. There is no automatic updater.

## Repository filters

Open the **Repositories** tab on a [GitHub profile](https://github.com/ByteGath?tab=repositories). Choose **Public** to show the public projects the account owns without its forks.

| View | What it shows |
| --- | --- |
| All | Every repository on this page |
| Public | Public repositories that are not forks |
| Private | Private repositories, including private forks |
| Forks | Every fork, regardless of visibility |
| Originals | All repositories that are not forks, including private ones |

Search and counts apply to the current page. **Clear search** or **Esc** clears the text and keeps the selected view. **Show all** returns to every repository on the page, including private ones.

Paging or sorting within the same profile keeps your filter when GitHub updates the list in place. Changing accounts, moving to another profile or refreshing the browser uses your **Start on** setting.

Forklight uses the visibility information GitHub displays. A repository with no recognized visibility stays out of **Public**. **Pinned**, **Archived** and **Internal** are separate filters below the toolbar. The last two appear when relevant.

To open directly to Public, choose **Settings → Start on → Public**. Existing **Start on Originals** preferences carry over. These filters only change the list on your screen. They do not change who can access a repository.

## Pull request Inbox

Open [your Inbox](https://github.com/pulls/inbox). Forklight groups the pull requests GitHub has loaded into **Needs action**, **Waiting** and **Ready**. Personal and team review requests appear under Needs action. Drafts stay separate. Passing checks alone never move a pull request into Ready.

![Fictional projects in the card view, with review status, checks and comment counts](docs/inbox.png)

- Click a group to show just those cards. Click it again to see all groups.
- Search by title, repository or `@author`. Use `#12` for an exact number or `river/atlas#12` to narrow it to one repository. You can also paste a GitHub PR link, including a link to its files, changes, commits or checks. Searches only look at loaded cards.
- Press **↓** in search to focus the first result or **↑** for the last. Use the arrows to move between titles and **Enter** to open one. **Esc** on a title returns to search with your filters intact.
- Click a repository name on a card to show just that repository. Remove its filter above the groups to get back to your search.
- Use the **GitHub order** menu to sort each group by newest or oldest activity, comment count or repository. Missing dates and counts go last. Sorting stays on this page and leaves GitHub's rows alone.
- Click **Clear filters** or press **Esc** in the search box to clear the search, repository and group. Your sort order stays in place. Click a title to open that pull request.
- Click **Compact** next to the sort menu to get one row per pull request. Click it again for full cards. Both layouts preserve your search, filters and order.
- **GitHub view** restores the original rows. Switch back with **Cards**. This browser remembers the view and compact setting.
- GitHub controls the repository list and date range. When GitHub splits a section into pages, click **Load more** below the cards to bring in the next page. Your filters, sort order and layout stay in place. A count like **10 / 12** means ten requests are loaded out of twelve. Search and repository filters count only matching cards that have loaded.
- For collapsed sections or unfamiliar layouts, use **GitHub view** to expand the section, then switch back to **Cards**.
- Forklight recognizes the English Inbox headings. It leaves unrecognized layouts alone. Turn off **Pull request filters** in Settings to disable both cards and PR shortcuts.

## Shortcuts

- On a fork, **Upstream PRs** opens a GitHub search for the fork owner's contributions to the source repo. The shortcut appears when GitHub supplies the upstream name.
- Click the pin next to a repo. Open the drawer with **Alt + Shift + G** or the fork icon to find it again. Press **Esc** to close the drawer.
- On a repository's pull request list, choose **Changes requested**, **Approved**, **Merged** or another review shortcut. Each opens a fresh GitHub search. **Awaiting review** means open, non-draft PRs with no reviews.

The drawer shows the signed-in handle, even when you're on somebody else's profile. Open the [settings](docs/settings.png) to choose a starting view, turn individual features off or pick an accent and finish. OLED darkens GitHub's dark theme. The toolbar popup opens links in new tabs. If you turn Forklight off, reopen the popup to turn it back on.

## Privacy

The extension runs on GitHub.com. It needs no token or extra login and has no runtime dependencies. It stores settings and pinned names on this browser, with separate pin lists for each signed-in handle and for signed-out browsing. See [Privacy](PRIVACY.md).

## Development

Run these from the project root. The unit tests and demo builder only require Node.js. The browser tests use Playwright and a temporary profile with simulated pages. They don't use your GitHub session.

```sh
npm test
npm ci --ignore-scripts
npx playwright install chromium
npm run test:browser
```

If you already have Chrome for Testing or Chromium, set `FORKLIGHT_BROWSER` to its executable path and skip the browser download.

- `node scripts/preview.cjs` builds a standalone demo at `dist/Preview.html` with fictional repositories. Choose **Show PR inbox** to try the cards. Clicking a link shows its destination inside the demo. Reload to reset pins and settings.
- `python scripts/package.py` builds `dist/forklight-0.2.9.zip` from an explicit file list using Python 3.10 or newer. The ZIP contains the extension and license only.

## Contributing

[Report a bug or suggest a change](https://github.com/ByteGath/forklight/issues/new). If a control disappears, include the browser version, page type and what you expected. Crop out private repository names and account details.

Pull requests are welcome. Keep each change focused and explain how you tested it. For a new GitHub layout, a small example with made-up names in [the browser tests](tests/browser.cjs) helps us keep it working. Please discuss new permissions or network access in an issue first.

[MIT license](LICENSE) · ByteGath
