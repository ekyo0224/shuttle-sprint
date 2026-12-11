# Shuttle Sprint

A 60-second badminton mini game built for event booths. Time your swing, pick the right shot, chain a combo, and beat the CPU. Made for the Cloud9 x JetBrains "Sky's The Limit" hackathon, Category 3 (Event Mini Game).

- Plain HTML5 Canvas + vanilla JavaScript (ES modules). No build step, no dependencies, no CDNs.
- 100% original assets: every visual is drawn procedurally in canvas and every sound is synthesized with WebAudio. There are no image or audio files.
- Not affiliated with, and uses no names or art from, Riot Games, Cloud9 or JetBrains.
- Keyboard and touch/mouse. Fullscreen button. 16:9 layout that scales to a 1080p TV or a tablet.

## Run it

ES modules need a web server (opening `index.html` straight from disk is blocked by browsers). Any static server works:

```
python tools/serve.py          # http://localhost:8080
# or
python -m http.server 8080
# or
npx serve .
```

Then open `http://localhost:8080/`. Click or press a key once so the browser allows sound.

## How to play

1. Press **SPACE** or tap **START**.
2. A shuttle comes at you. A ring closes in on a dot. Swing when the ring reaches the dot.
3. Pick a shot. Each shot beats one other shot (rock-paper-scissors), and the best reply glows with a **BEST** tag:
   - **SMASH** beats **CLEAR**
   - **CLEAR** beats **DROP**
   - **DROP** beats **SMASH**
4. Better timing = more points (PERFECT / GOOD / EARLY or LATE). A best reply doubles the points. Perfect and good hits build a combo that raises your multiplier up to x5. A missed shuttle resets the combo. Hard-to-return shots can win the point outright for a bonus.
5. When the 60 seconds are up, enter 3 initials if you made the top 10.

### Controls

| Action | Keyboard | Touch / mouse |
|---|---|---|
| Clear | Up arrow (or W) | CLEAR button |
| Smash | Space (or Right arrow, D) | SMASH button |
| Drop | Down arrow (or S) | DROP button |
| Start / play again | Space or Enter | START / PLAY AGAIN, or tap the screen |
| Initials | Type letters, arrows, Enter | Up/down arrows on each letter, SAVE |
| Mute | M | speaker icon |
| Fullscreen | F | fullscreen icon |

## Booth setup

- Open the game in a browser in kiosk or fullscreen mode, e.g. `chrome --kiosk http://localhost:8080` (or press the fullscreen button / F).
- Use a 16:9 display (1080p TV works well) or a tablet. The canvas letterboxes on other aspect ratios.
- **Attract mode:** after 20 seconds without input on the title screen, a demo round plays itself and then shows the leaderboard, in a loop. Any key press or tap exits the demo and starts a real round.
- If a player walks away on the initials screen, the score is saved automatically after 45 seconds; the leaderboard returns to the title after 25 seconds.
- Scores are stored in the browser's `localStorage` on that machine only (key `shuttleSprint.top10.v1`): three letters and a score, nothing else.

### Staff: reset the leaderboard

- Keyboard: press **Ctrl + Alt + Shift + X** twice within 4 seconds (the first press shows a confirmation toast).
- Touch only: on the title or leaderboard screen, tap the top-left corner of the screen 7 times within 5 seconds.
- Or clear the site data / run `localStorage.removeItem('shuttleSprint.top10.v1')` in the browser console.

## Project layout

```
index.html        page + canvas
js/main.js        canvas scaling, input, main loop
js/game.js        rules, timing windows, scoring, state machine, demo bot
js/render.js      all procedural drawing (court, sky, characters, HUD, screens)
js/audio.js       WebAudio synthesized sound effects
js/leaderboard.js localStorage top-10
tools/serve.py    tiny static server
tools/smoke.py    one-round automated check (needs Python + Playwright)
```

Optional URL parameter: `?seed=123` makes the CPU and demo bot deterministic.

## JetBrains tools used

- **IntelliJ IDEA (free edition)** is the project IDE. The project was opened in IntelliJ IDEA on 2026-12-11; its project configuration (`.idea/`) is committed in this repository as evidence. IntelliJ IDEA was used to open, browse and review the source files and the project's Git history.
- The game code itself was written with an AI coding agent (Claude Code) working in the same project folder. We are not claiming use of Junie, JetBrains Air or AI Assistant.

## License

MIT, copyright 2026 Yi-Lung Tsai. See `LICENSE`.
