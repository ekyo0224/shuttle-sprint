# Shuttle Sprint

## Inspiration
A booth visitor gives you about a minute of attention. We wanted a game that a stranger can learn by watching the screen for five seconds, finish in 60 seconds, and want to beat a friend's score. Badminton gives us fast rallies, a clear "swing now" moment and satisfying smashes.

## What it does
Shuttle Sprint is a 60-second badminton mini game for events. You play against a CPU. A shuttle flies at you and a ring closes in on a dot: swing when the ring reaches the dot. Choose between CLEAR, SMASH and DROP. The shots form a rock-paper-scissors loop (smash beats clear, clear beats drop, drop beats smash), and the best reply is highlighted for newcomers.

- Timing grades (PERFECT / GOOD / EARLY / LATE), a combo multiplier up to x5, and bonus points when the CPU cannot return your shot.
- Keyboard (arrows and space) and large on-screen touch buttons for a booth tablet.
- End screen with your score, 3-letter initials entry, and a local top-10 leaderboard.
- Booth features: attract-mode demo after 20 idle seconds, a fullscreen button, automatic return to the title screen, and a hidden staff key combo (or corner taps on touch screens) that clears the leaderboard.

## How we built it
Plain HTML5 Canvas and vanilla JavaScript ES modules. No build step, no framework, no external CDN. Every visual (sky, clouds, court, players, shuttle, particles, UI) is drawn procedurally in canvas, and every sound effect is synthesized with WebAudio, so the project contains no third-party art or audio files. The layout is a fixed 16:9 canvas that scales to a 1080p TV or a tablet. We used an AI coding assistant (Claude Code) during development.

JetBrains tools: IntelliJ IDEA (free edition) is the project IDE; the project was opened and reviewed in it, and its `.idea/` configuration is committed as evidence. The code was written with an AI coding agent (Claude Code) in the same project. We do not claim use of Junie, JetBrains Air or AI Assistant.

## Challenges
- Making timing feel fair: the ring, the dot and the timing windows had to be readable at a glance.
- Keeping rounds fair for first-timers while leaving room for skilled players to score much higher.
- Booth edge cases: button mashing at round end, players walking away mid-entry, and a safe staff reset.

## What we learned
Designing for a booth is mostly about removing friction: one verb, one decision, instant feedback, and no setup.

## What's next
Playtest with real visitors and tune CPU difficulty and timing windows; add more shot types and CPU personalities; optional event-specific themes and an on-site shared leaderboard.

## Open source
MIT licensed. Not affiliated with Riot Games, Cloud9 or JetBrains; no third-party names or art are used.
