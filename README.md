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
| Play / Pause | Play or pause the video on screen |
| Rewind / Fast-Forward (if on the remote) | Jump back / forward 10 seconds |
| Green | Open the **Jump box** on the player (choose an exact time) |
| Red | Switch to Pointer mode / back to Selection mode |

**Video player** — the player runs inside its own frame:

1. Highlight the video area (red border around the player) and press **OK** to step into the player.
2. The **JUMP TO box** opens at the top of the screen straight away (while the video is still loading, wait a moment and press **OK** on the player area again, or press the **Green** button at any time).
3. **Jump to any exact point (middle, a scene, etc.):**
   - **◄ / ►** moves the target by 2% of the movie per press (hold the key to move faster). **Rewind / Fast-Forward** (if on the remote) move it by ±10 seconds per press.
   - The red bar in the box and the time `1:02:10 / 2:04:00` show exactly where you are aiming. The player's own preview thumbnail also follows along when the control bar is visible.
   - Press **OK** to jump there. **Back** closes the box without jumping.
4. **Down** closes the box and moves the highlight onto the player's buttons — Play/Pause, Rewind/Forward, **Server** (switch source/provider), **Settings** (quality, speed), **Subtitles**, Fullscreen, Mute. Arrows move between buttons; **OK** presses the highlighted button. Panels that open (Server, Settings, Subtitles) are navigated the same way. The player's timeline can also be highlighted and aimed at with ◄ / ►, which opens the same Jump box.
5. Press **Back** to leave the player and return to the page (press Back again to go to the previous page). Back also exits fullscreen first.
6. With the highlight on the player (not inside it) or inside it with nothing highlighted, **Rewind / Fast-Forward** keys still jump ±10 seconds and show the time on screen.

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
