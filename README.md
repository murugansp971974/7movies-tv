# 7Movies TV (TizenBrew module)

A small TizenBrew module that opens **https://7movies.mn/** full-screen on a Samsung TV, with a remote-controlled pointer, an on-screen address bar and an ad/pop-up blocker.

## Install

1. Create a **public** GitHub repository named `7movies-tv`.
2. Upload `package.json`, `userScript.js` and this `README.md` to the repository **root** (branch `main`).
3. On the TV open **TizenBrew → Add GitHub Modules**, enter:

   ```
   murugansp971974/7movies-tv
   ```

   Close the keyboard with **Done**, press **Back** once more, wait ~30 seconds, then go back to the home screen — the **7Movies TV** tile appears.
4. Open the tile. 7movies.mn loads inside the app.

## Remote controls

| Button | Action |
|---|---|
| Arrow keys | Move the on-screen pointer (it never disappears; hold near the top/bottom edge to scroll) |
| OK | Click where the pointer is |
| Back | Go back (or close the address bar / on-screen keyboard) |
| CH ▲ / Red | Open the address bar (type any website address or search text) |
| CH ▼ | Go to 7movies.mn home |
| Play / Pause | Play or pause the video that is on screen |

## Notes

- 7movies.mn is a third-party streaming site, not affiliated with this module. What you watch there is your own responsibility under your local rules.
- The module is not a frame, so the site's "no embedding" header does not block it. If the site later changes its players or blocks TV webviews, the module may stop working.
- Ad/pop-up blocking is best-effort host blocking; some sites find new ad domains over time.
