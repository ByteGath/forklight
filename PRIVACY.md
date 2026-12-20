# Privacy

Forklight runs in your browser. It has no analytics, server or account system of its own.

## Permissions

The browser gives Forklight access to read and change GitHub pages so it can add controls and hide filtered rows. It uses the `storage` permission for local preferences and pins. There is no background service worker.

## Page access

The content script runs only on `https://github.com/*`. The manifest excludes `/login*`, `/sessions*`, `/settings*`, `/account/*`, `/password_reset*`, `/signup*`, `/*/settings*`, and `/apps/*/installations*`. At runtime, Forklight also skips `/auth` and `/logout` paths. The only web-accessible resource is `controls.css`, scoped to `https://github.com/*`.

The toolbar popup sends one internal message (`forklight:context`) to the active tab to read its current GitHub handle, repository slug, fork root, and light or dark mode. On non-GitHub tabs, excluded routes, or tabs opened before installation, it falls back to showing no active page context.

## Stored data

Forklight uses `chrome.storage.local` in this browser profile. It does not save search terms or sync pins with other devices. Separate pin lists are a convenience, not a security boundary. Use separate browser profiles on a shared computer.

- **Preferences** save your toggles, chosen skin, and accent color.
- **Pins** save repository `owner/repo` names (including private repositories you choose to pin) so they appear in your pinned list. Pins are stored under separate keys per lowercase signed-in handle (`pin:<handle>/<owner/repo>`) and under a separate bucket when signed out (`pin:@signed-out/<owner/repo>`).

## Clearing data

- Unpin a repository using its pin button to delete that pin key.
- Click Reset settings to remove saved preferences. Reset settings does not delete pins.
- Removing the extension or clearing its storage from your browser's extension settings deletes both preferences and pins.

## Network requests and links

Forklight makes no background network requests and sends nothing to ByteGath. Clicking any link inside the Forklight drawer, popup, repository rows, or pull request bar opens a normal `https://github.com/...` URL through standard browser navigation.
