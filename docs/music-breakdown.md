# Music breakdown: "Marea (we've lost dancing)"

Source of truth: `data/beatmap.json`, produced by `analysis/analyze.py` and checked by `analysis/verify.py`.
This document reads that data as a DJ would and turns it into a performance plan for the
choreographer (`data/choreo.json`). Every number below comes from the analysis. Wherever the
audio alone could not settle something, it says so.

## Grid facts

| | |
|---|---|
| Tempo | **123.000 BPM**, constant. The 64-beat windowed BPM stays between 122.99 and 123.03, and no beat sits more than 6.2 ms off one straight grid |
| Beat | 0.48780 s · bar = 1.95122 s · 8 bars = 15.61 s · 16 bars = 31.22 s |
| Duration | 285.41 s (586 beats, 146 downbeats) |
| Pickup | The file opens with two pickup beats (0.000 s and 0.488 s). The first kick and **bar 1** land on **0.976 s** |
| Bar numbering | `bars[0]` is the pickup bar. It starts at −0.975 s, so phase maths works from t = 0. `bars[n]` for n ≥ 1 is musical bar n |
| Bar n start | `0.9758 + (n − 1) × 1.95122` s. Beat k (1..4) of bar n = bar start + (k − 1) × 0.48780 s |
| Phrases | 8-bar phrases start on bars **1, 9, 17, 25, 33, 41, …** (that is, bars ≡ 1 mod 8). Every section boundary is a phrase boundary |
| Chord loop (drops) | 8 bars, 2 bars per chord, bass E → F♯ → G♯ → B. Each change lands on beat 1 of bars 25/27/29/31, 33/35/…. A pushed bass note on the 4th beat of every 8th bar (e.g. 62.93 s, 78.54 s) leads back into the loop |
| Drums | Four-on-the-floor kick. Clap on beats 2 and 4 (in breakdown 2 it is mostly beat 4 only). Off-beat open hat on every "and". In the drops a syncopated low-end hit falls on the 16th before beat 3 and on the "and" of 3 (kept as weaker off-grid `kick` onsets) |

### How the downbeat was chosen
The analysis scores each of the 4 possible bar phases. The chosen phase is clearly ahead (0.49 against 0.35, 0.08 and 0.08):
- chord changes land on it (beats 106, 114, 122, 138 … are all bar starts),
- the kick leaves on it (breakdowns start at 16.58 s and 141.46 s) and the track ends on it (281.95 s),
- the first kick of the song is on it (0.976 s).

Each drop comes in with a **pickup stab on the 4th beat of the last build bar** (47.32 s and 172.19 s).
After it comes half a beat of near silence, then the full drop on the downbeat (47.80 s and 172.68 s). Animate the stab as anticipation, not as the drop.

## Section table

Energy is the `sections[].energy` value: 60 % arrangement intensity and 40 % measured loudness / low end / highs.

| # | Section (`name` / `kind`) | Bars | Time (s) | Energy | What happens musically |
|---|---|---|---|---|---|
| 1 | `intro` / intro | 0–8 | 0.00 – 16.58 | 0.58 | Two pickup beats with a short vocal/pad fragment at 0.24 s, then kick and bass from bar 1, with chord stabs and off-beat hats. Tight and dry, no vocal phrase yet. Kick strength rises across each bar (beat 4 hardest). |
| 2 | `breakdown1` / breakdown | 9–16 | 16.58 – 32.19 | 0.12 | Kick and sub stop dead on bar 9 (the last kick is 16.09 s). Pads and the spoken/vocal sample enter in short phrases (17.5, 20.4, 23.6, 26.8 s), with claps on 2 and 4 only. The lowest-energy point of the song. |
| 3 | `build1` / build | 17–24 | 32.19 – 47.80 | 0.24 | The vocal becomes continuous (28.8 s → 47.2 s, the longest vocal run). The sub falls away completely in bars 21–24 (39.99 s+). Bar 24 empties out. **Pickup stab at 47.32 s**, then silence to 47.80 s. |
| 4 | `drop1` / drop | 25–56 | 47.80 – 110.24 | 0.88 | Full kick, sidechained bass and the E–F♯–G♯–B loop. Four 8-bar loops start at bars 25 (47.80), 33 (63.41), 41 (79.02) and 49 (94.63). Vocal chops ride on top for much of it. Fill bars: **bar 32** (61.46, hats/crash lift), **bar 40** (77.07, low-end dip), **bar 49** (94.63, short bass dip). **Bars 55–56** (106.34–110.24): the bass thins and the vocal tails off in a handover. |
| 5 | `groove1` / verse | 57–72 | 110.24 – 141.46 | 0.70 | Kick and bass carry on, the vocal is almost gone, the harmony sits on one chord, and the hats are the story. **Hats cut** in bars 57–59 (110.24–116.10; nearly silent above 6 kHz in bar 58). They come back at bar 60 (116.10), dip again in bar 61 and bars 64–65 (123.90–127.80), then return full from bar 66 (127.80). Bars 71–72 build the top end back up for the handover. |
| 6 | `breakdown2` / breakdown | 73–80 | 141.46 – 157.07 | 0.23 | Kick out again on bar 73 (the last kick is 140.97 s). Pads and vocal phrases return (144.2, 147.1–150.1, 153.2, 154.3 s). The clap is mostly on beat 4 only. |
| 7 | `build2` / build | 81–88 | 157.07 – 172.68 | 0.39 | The vocal runs continuously from 155.97 to 172.06 s. Mids and highs climb, and the sub dips out in bars 85–86 (164.88–168.78). Bar 87 has a sub swell (riser) at about 170.2 s. **Pickup stab at 172.19 s**, then silence to 172.68 s. |
| 8 | `drop2` / drop | 89–120 | 172.68 – 235.12 | 0.91 | The same loop as drop 1, starting at bars 89 (172.68), 97 (188.29), 105 (203.90) and 113 (219.51). Vocal chops are dense up to about 218 s. **Bar 104** (201.95): the bass drops out for most of the bar and slams back on bar 105 (203.90). **Bar 112** (217.56): the biggest break inside a drop, with the bass (and most of the kick) out (low end −20 dB). Bar 113 (219.51) slams back with **no vocal** for bars 113–120. |
| 9 | `lift` / build | 121–128 | 235.12 – 250.73 | 0.77 | The bass is filtered or pulled back (about 5 dB less low end). The highs open up to the brightest level so far. A pre-peak lift that peaks in **bar 128** (248.78), which is the brightest bar of the song. |
| 10 | `drop3` / drop | 129–136 | 250.73 – 266.34 | **1.00** | The peak. Full low end, the brightest mids and highs of the track, and the loop at 129 (250.73) and 133 (258.54). No exposed vocal phrase was detected. Bar 136 (264.39) adds a different chord / fill into the outro. |
| 11 | `outro` / outro | 137–146 | 266.34 – 285.41 | 0.49 | The vocal is out and a dry kick and bass loop remains, like the intro. **Bar 140** has a mini-break: the bass drops on beats 3–4 (273.17–274.63), then comes back on the 4th beat. Bars 141–144 run the loop to the end. **The last kick is at 281.46 s.** The music stops on bar 145 (281.95 s), leaving only a tail. From 283.9 s it is silent. |

### Onset and vocal data at a glance
- `onsets.kick`: 563 in total. About 4 per bar on the beat in the kick sections and none in the breakdowns. Off-grid low-end hits are kept at ×0.75 strength.
- `onsets.snare`: 397, almost all on beats 2 and 4.
- `onsets.hats`: 1093, mostly 8ths with the off-beat open hat strongest.
- `vocal`: 46 ranges, 102 s in all. Coverage by section: breakdown1 36 %, build1 91 %, drop1 55 %, groove1 7 %, breakdown2 40 %, build2 96 %, drop2 38 %, lift/drop3/outro < 3 %.
- `envelopes`: 60 Hz. Use `low` for the kick/bass pump, `high` for hat sparkle and star streaks, and `overall` for crowd energy.

## DJ performance plan (4-channel mixer)

Channel layout used throughout:
- **ch1** = deckL, the playing track.
- **ch2** = deckR, a second copy of the track, cued as a loop layer for blends and doubles.
- **ch3** = sampler (vocal chops on pads 1–4, stab on pad 5, riser on pad 6, impact on pad 7, rewind/spin on pad 8).
- **ch4** = keys.

Target names match `contracts/rig-spec.ts`. Knob values are 0..1 with 0.5 at the centre. "Slam" means returning the knob to 0.5, or the fader to 1, on the downbeat.

General style (house DJ in close-up):
- A small nod on every beat, with the low point on the kick.
- The shoulder bounce doubles in the drops.
- One hand stays near the mixer at all times. The other travels between the decks, the sampler and the headphones.
- Moves are prepared one beat early, so the hand arrives on the knob before the change. Changes land on the downbeat.

### 1. Intro: bars 0–8 (0.00–16.58)
- **0.00–0.98 (pickup):** headphones on one ear (left hand holding the `headphones` cup), right hand on `deckL.jog`, a small nudge.
- **Bar 1 (0.98):** release the jog on the first kick and start a nod (level 1). Left hand drops from the headphones to `mixer.ch1.fader` and checks it is up.
- **Bars 1–4:** right hand rests on `mixer.ch1.hi`, with a small boost to about 0.6 across bars 3–4 (4.88–8.78) as the hats come forward.
- **Bars 5–8 (8.78–16.58):** cue the vocal layer. Press `deckR.cue`, headphones to the ear (bar 5, 8.78), and listen for 2 bars. Back at the mixer by bar 7 (12.68).
- **Bar 8, beats 1–4 (14.63–16.09):** **bass cut before the breakdown.** Sweep `mixer.ch1.low` from 0.5 to 0.1 over the bar, so the track's own kick removal at **16.58** feels performed. Lean in.

### 2. Breakdown 1: bars 9–16 (16.58–32.19)
- **Bar 9 (16.58):** step back. Both hands come off the gear, and the nod drops to level 0–1 (sway).
- **Vocal pad hits:** tap `sampler.pad1`, `pad2`, `pad3` and `pad1` in time with the vocal phrases at **17.47, 20.40, 23.57 and 26.78 s** (one tap each, on the phrase start).
- **Bar 13 (24.38):** reset `mixer.ch1.low` to 0.5. The sub is already gone, so this is silent housekeeping before the build.
- **Bars 15–16 (28.29–32.19):** headphones to the ear, cue deckR, `deckR.play` on bar 17.

### 3. Build 1: bars 17–24 (32.19–47.80)
- **Bar 17 (32.19):** start `deckR.play`. Ride `mixer.ch2.fader` up from 0 to 0.8 over bars 17–18 (fader ride on the phrase).
- **Bars 17–24, filter sweep across the build:** `mixer.ch1.filter` goes from 0.5 to 0.85 (high-pass up) with even 1-bar steps. Turn it a little on each downbeat: bars 17, 18, … 24.
- **Bar 21 (39.99):** cut `mixer.ch2.low` to 0, matching the moment the sub disappears.
- **Bar 23 (43.90):** `sampler.pad6` (riser), and the free hand rises slowly.
- **Bar 24 (45.85):** **anticipation.**
  - Beat 1: both hands up (handsUp, low).
  - Beat 3 (46.83): hand hovers over `mixer.ch1.filter` and `mixer.ch1.low`.
  - **Beat 4, 47.32 s:** `sampler.pad5` stab, with a sharp head dip.
- **Bar 25, beat 1 (47.80): DROP.** Slam `mixer.ch1.filter` to 0.5 and `mixer.ch1.low` to 0.5 on the downbeat. Close `mixer.ch2.fader` to 0 in the same move. Then the free arm punches up. Nod level 3.

### 4. Drop 1: bars 25–56 (47.80–110.24)
- **Bars 25–32:** both hands bounce on the mixer edge, with the nod at level 3 on the kicks.
  - At **bar 27 (51.71)** and **bar 29 (55.61)**, give the `mixer.ch1.mid` knob a small twist in time with the chord changes.
- **Bar 32 (61.46), fill:** `mixer.fx.select`, then `mixer.fx.level` up for the bar (echo), and back to 0 on **bar 33 (63.41)**. Point to the crowd on bar 33.
- **Bars 33–40, phrase 2:** fader rides. Pull `mixer.ch1.fader` to 0.85 and push it back to 1 on every 2-bar chord change (bars 33, 35, 37, 39).
- **Vocal chops:** `sampler.pad2` on each vocal entry at 56.72, 69.48 and 96.36 s.
- **Bar 40 (77.07):** low-end dip. Quick `mixer.ch1.low` 0.5 → 0.25 → 0.5, slammed back on **bar 41 (79.02)**.
- **Bar 41 (79.02):** hands up for 2 beats, then back on the gear.
- **Bars 45–48 (86.83–94.63):** headphones to the ear, `deckR.cue`, a `deckR.jog` nudge. This sets up the second loop layer.
- **Bar 49 (94.63):** `deckR.play`, then ride `mixer.ch2.fader` up to 0.6 over bars 49–52. This doubles the loop.
- **Bars 55–56 (106.34–110.24):** handover. Fade `mixer.ch2.fader` to 0. Sweep `mixer.ch1.hi` from 0.5 down to 0.1 across the 2 bars, so it lands as the hats vanish on bar 57.

### 5. Groove 1: bars 57–72 (110.24–141.46)
- **Bar 57 (110.24):** the hats are cut (the high knob is already down from the previous move). Nod level 2, and the groove gets bouncier but more laid back.
- **Bar 60 (116.10):** slam `mixer.ch1.hi` back to 0.5 as the hats return.
- **Bars 61–63:** play `sampler.keys` (ch4), with short 2-beat stabs on the off-beats. The left hand rides `mixer.ch4.fader`.
- **Bar 64 (123.90):** `mixer.ch1.hi` down again (the hats dip in bars 64–65), then **slam it back on bar 66 (127.80)**.
- **Bars 66–70:** let it ride. Both hands on the mixer, with small `mixer.ch1.filter` wobbles (0.45–0.55) on beats 2 and 4.
- **Bars 71–72 (137.56–141.46):** prepare the breakdown. Headphones to the ear in bar 71. In bar 72, beats 2–4 (140.0–140.97), sweep `mixer.ch1.low` from 0.5 to 0.1, so the kick-out at **141.46** is performed.

### 6. Breakdown 2: bars 73–80 (141.46–157.07)
- **Bar 73 (141.46):** step back with both hands off. Sway, eyes closed, and a slow head roll.
- **Vocal pad hits:** `sampler.pad3` at **144.21**, `pad1` at **147.10**, `pad4` at **153.20**, `pad2` at **154.33**.
- **Bar 77 (149.27):** reset `mixer.ch1.low` to 0.5. Turn `mixer.ch1.filter` slowly down to 0.35 (low-pass) for a dreamy feel.

### 7. Build 2: bars 81–88 (157.07–172.68)
- **Bar 81 (157.07):** bring `mixer.ch1.filter` from 0.35 back through 0.5 up to 0.85 over 8 bars, one step per bar. This is the build sweep.
- **Bar 85 (164.88):** the sub disappears, so cut `mixer.ch1.low` to 0.1, matching it. Then `sampler.pad6` (riser).
- **Bars 87–88 (168.78–172.68):** hand rises with the riser.
  - Bar 88, beat 1 (170.73): both hands up.
  - **Beat 4, 172.19 s:** `sampler.pad5` stab and a head dip.
- **Bar 89, beat 1 (172.68): DROP 2.** Slam `mixer.ch1.filter` and `mixer.ch1.low` to 0.5, and give `mixer.xfader` a flick. Jump. Nod level 3.

### 8. Drop 2: bars 89–120 (172.68–235.12)
- **Bars 89–96:** peak bounce. Clap on 2 and 4 in bars 91–92 (176.58–180.49) as a crowd hype gesture.
- **Bar 97 (188.29):** point to the crowd, then `sampler.pad2` (vocal) at 190.85.
- **Bar 103, beat 4 → bar 104 (201.46 → 201.95): bass cut and slam.** Turn `mixer.ch1.low` down to 0 on bar 104 beat 1, hold the bar with the hand raised, then **slam it to 0.5 on bar 105 (203.90)**.
- **Bars 105–111:** fader ride. `mixer.ch2.fader` loop layer in at bar 105 and out at bar 111. Use `mixer.ch1.mid` twists on the chord changes (bars 107, 109).
- **Bar 111, beat 4 (217.07) → bar 112 (217.56): the big break.**
  - Kill `mixer.ch1.low` to 0 and hit `sampler.pad7` (impact).
  - Both hands up through bar 112.
  - **Slam `mixer.ch1.low` to 0.5 on bar 113 (219.51).** This is the biggest "bass back" moment inside a drop.
- **Bars 113–120:** no vocal, pure groove. Right hand on `deckL.jog` for small scratch-like nudges on beat 4 of bars 114, 116 and 118. Headphones to the ear in bars 119–120 to cue the lift.

### 9. Lift: bars 121–128 (235.12–250.73)
- **Bar 121 (235.12):** bass pulled back, so `mixer.ch1.low` goes to 0.3 as the analysis shows the low end drop.
- **Bars 121–128:** sweep `mixer.ch1.hi` from 0.5 to 0.8 and `mixer.fx.level` from 0 to 0.6. The filter rises one notch per bar.
- **Bar 125 (242.93):** `sampler.pad6` riser. Lean in toward the crowd.
- **Bar 128 (248.78):** the brightest bar.
  - Beat 1: both hands up.
  - Beat 3: hands come down to the mixer.
  - Beat 4 (250.24): grab `mixer.ch1.low` and `mixer.fx.level`.
- **Bar 129 (250.73): PEAK.** Slam `mixer.ch1.low` to 0.5, `mixer.ch1.hi` to 0.5 and `mixer.fx.level` to 0.

### 10. Drop 3 (peak): bars 129–136 (250.73–266.34)
- **Bar 129 (250.73):** both hands in the air for 2 full bars (handsUp). Jump on 129 and 131. Crowd `jump`.
- **Bars 131–134:** big bounce, with the whole torso on the kick. Point on bar 133 (258.54), the loop restart.
- **Bar 135 (262.44):** a `mixer.ch1.mid` twist up to 0.7.
- **Bar 136 (264.39):** fill bar. Bring the mid back to 0.5 on beat 4 and get the headphones ready.

### 11. Outro: bars 137–146 (266.34–285.41)
- **Bar 137 (266.34):** a dry loop. Nod level 2, and the energy relaxes into a satisfied groove.
- **Bar 140 (272.19):** mini-break. Pull `mixer.ch1.low` to 0 on beat 3 (273.17) and slam it back on beat 4 (274.63). A playful shrug to the crowd.
- **Bars 141–144:** a slow `mixer.ch1.fader` ride from 1.0 down to 0.6, with the other hand waving to the crowd.
- **Bar 144, beat 4 (281.46):** the last kick. Hit `sampler.pad7` with a big head nod.
- **Bar 145 (281.95):** the music stops. `mixer.ch1.fader` goes to 0 in one move, and the hands go up and stay up through the tail. Bow, then headphones off (around neck) by about 284 s.

## Camera and lighting hints (for the director)
- **Hard cuts** on 47.80, 172.68 and 250.73 (the drops), plus 16.58 and 141.46 (kick out).
- **Window chase** follows `beats` whenever `onsets.kick` exist. In the breakdowns, switch to a slow chase on half-notes driven by the snare (claps on 2 and 4).
- **Star streaks** for drop1, drop2 and drop3. Set the amount from `envelopes.high`; the largest value is in bar 128 and the drop3 bars.
- **Planet colour shifts** on section starts: cool ice for the breakdowns, brass for the drops, ember for the peak (drop3).
- **Blackout / freeze** in the half beat after each pickup stab (47.32–47.80, 172.19–172.68), then everything on at the downbeat.

## Uncertainties
- **Vocal ranges** are heuristic. There is no source-separation model in the environment. They come from formant motion plus 250–4000 Hz harmonic energy, and they are reliable for the long phrases in the breakdowns and builds. In the drops they may mix vocal chops with lead synth movement. Drop3 shows almost no "vocal", which may be wrong if a processed vocal is buried in the peak; it should be checked by ear with `media/click-check.wav`.
- **Off-grid kicks** in the drops (the 16th before beat 3 and the "and" of 3) may be a syncopated bass rather than a second kick. They are kept at reduced strength.
- **Section names for groove1 and lift** are judgement calls. Both have kick and bass, and neither is a classic drop or build.
