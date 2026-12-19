# Home Stock · ಮನೆ ಸ್ಟಾಕ್

Home Stock is an offline app for keeping track of a household's groceries, expenses and accounts. It works in Kannada and English and runs in the phone's browser, so it needs no app store.

## What it does

- **Daily buy** and **Monthly buy**: record purchases, build a monthly cart and make a bill PDF.
- **Register**: monthly and yearly price analysis for each item.
- **Final Account**: Trading account, Profit and Loss, Balance Sheet, Cash Flow and Trial Balance.
- **More**: unit calculator, graphs, stock, Smart Entry for expenses, income, savings, loans and EMIs, fuel, and backup and restore.

The whole app is one file, `index.html`. There is no build step and nothing to install on a computer.

| File | What it is |
| --- | --- |
| `index.html` | The entire app: layout, styles and code |
| `sw.js` | Service worker that lets the app open with no internet |
| `manifest.webmanifest` | App name, colours and icons used when it is installed on a phone |
| `icon-*.png`, `apple-touch-icon.png` | App icons |

## Installing it on a phone

The app has to be opened from a web address (https), such as a GitHub Pages site for this repository. Open that address once while online, then:

- **Android (Chrome):** tap the ⋮ menu, then **Add to Home screen** or **Install app**.
- **iPhone or iPad (Safari):** tap the Share button, then **Add to Home Screen**.

After the first visit the app opens with no internet. Fonts load from Google Fonts the first time and are then kept on the phone.

## Where your data is stored

- Everything you enter is saved **on the phone itself**, in the browser's local storage under the key `homestock1`. Nothing is sent to a server.
- The app asks the browser to keep this data permanently, but clearing the browser's site data, uninstalling the browser or changing phones will lose it.
- **Make a backup regularly:** More → Backup and restore → download a backup. This saves a file named `HomeStock-backup-<date>.json`. Use **Restore from file** to load it on the same or a new phone.
- When the app is opened inside the Claude app it can also keep a cloud copy. A copy installed from the web address does not have this, so the backup file is the only copy.

## Releasing a new version

Phones keep a saved copy of the app so it works offline. The version must be changed in **two places**, or phones may keep showing the old app.

1. Make your changes in `index.html`.
2. In `index.html`, raise the app version, for example from `1.1` to `1.2`:
   - Find `APPV='1.1'` and change it to `APPV='1.2'`.
   - In the `VERS=[...]` list, add a new entry at the **front** with the version, the date and what changed. It is shown in the app's "What's new" screen:
     ```js
     VERS=[['1.2','20 Jan 2027',['First change','Second change']],['1.1','15 Dec 2026',[...]], ...]
     ```
3. In `sw.js`, change the first line to match:
   ```js
   const VERSION='hs-1.2', ...
   ```
   This tells phones to throw away the old saved files and download the new ones.
4. If you added a new file the app needs (a new icon, for example), add it to the `SHELL` list in `sw.js` so it works offline.
5. Commit and push to `main`. If the app is served from GitHub Pages, the new version goes live a minute or two later.
6. Check it: open the app on a phone while online, close it fully and open it again. The "What's new" screen should show the new version.

Data is not affected by a release. It stays in the phone's storage under `homestock1`, so keep the data format compatible, or make sure an old backup still restores.

## License

See [LICENSE](LICENSE).
