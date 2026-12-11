# Methodology: designing a booth game

**Constraints first.** A booth game is played standing up, by strangers, in a loud room, in under a minute. So the design started from five rules: learnable in 5 seconds, a fixed 60-second round, big readable text, input that works on a tablet and a keyboard, and no setup or staff babysitting.

**One verb, one decision.** The only verb is "swing". The only decision is the shot. A closing ring around a dot shows exactly when to swing, so the skill is visible and teachable by watching. A rock-paper-scissors relationship between shots (smash beats clear, clear beats drop, drop beats smash) adds depth, and the best reply is highlighted so beginners are never lost while experts can ignore the hint.

**Short feedback loops.** Every hit gives a timing label, points, particles, a sound and a small screen shake on smashes. A combo multiplier rewards consistency, and a bonus for outright winners rewards risk. Rallies are short, so there is always another chance.

**Booth operations.** An attract-mode demo plays after 20 idle seconds to draw people in, and any tap starts a real round. Input is briefly locked after a round ends so button-mashing does not skip the results. Abandoned initials auto-save and the screen returns to the title. The leaderboard is local, initials only, and staff can wipe it with a hidden key combo or corner taps.

**Owning every asset.** All art is procedural canvas drawing and all audio is WebAudio synthesis: no licensing questions, no downloads, a few small files that run offline.

**Verification.** One automated Playwright round checks start, scoring, the 60-second end and leaderboard saving. Real booth playtesting with unfamiliar players has not been done yet; timing windows and CPU difficulty are first guesses to tune.
