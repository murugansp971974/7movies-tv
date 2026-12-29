# 7Movies TV (TizenBrew module)

A small TizenBrew module that opens **https://7movies.mn/** full-screen on a Samsung TV, with a TV-style arrow-key selection, an on-screen address bar and an ad/pop-up blocker.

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

**Selection mode (default)** — like a normal TV app, no cursor:

| Button | Action |
|---|---|
| Arrow keys | Move the red highlight from one link / button / poster to the next |
| OK | Open the highlighted item (or type in a text box) |
| Back | Previous page |
| Up/Down while typing | Leave the text box and go back to the highlight |
| CH ▲ | Open the address bar (type any website or search text) |
| CH ▼ | Go to 7movies.mn home |
| Play / Pause | Play or pause the video on screen (while a video is highlighted, ◄ / ► seek ±10 s) |
| Red | Switch to Pointer mode / back to Selection mode |

**Pointer mode** — a free on-screen cursor for hard-to-reach spots:

| Button | Action |
|---|---|
| Arrow keys | Move the white/red cursor (hold near the top/bottom edge to scroll) |
| OK | Click where the cursor is |
| Red | Switch back to Selection mode |

## Notes

- 7movies.mn is a third-party streaming site, not affiliated with this module. What you watch there is your own responsibility under your local rules.
- The module is not a frame, so the site's "no embedding" header does not block it. If the site later changes its players or blocks TV webviews, the module may stop working.
- Ad/pop-up blocking is best-effort host blocking; some sites find new ad domains over time.
