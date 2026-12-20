# Shotlist and performance notes — Starline Sleeper

Generated data: `data/choreo.json`. Source of truth: the bar-based score in `tools/choreo/build.mjs`
(`node tools/choreo/build.mjs && node tools/choreo/validate.mjs`). Musical plan: `docs/music-breakdown.md`.
Movement vocabulary and timings: `docs/motion-study.md`.

Bar n starts at `0.9758 + (n − 1) × 1.95122` s (123 BPM). Bar 0 is the two-beat pickup. Beats are written
0..3 here, as in the data. No lyrics are quoted anywhere: the spoken part is "the vocal sample".

## How to read the data

- **`dj[].t` is the contact or accent.** Reaches and arm rises are scheduled backwards from it. `duration`
  is what happens after contact: the travel time of a sweep, the length of a hold. `value` is the END value
  of the control, reached from wherever the previous event left it. Long rides are chains of short events.
- **Hands are screen-left / screen-right.** `L` works deckL, the sampler and mixer ch1–2. `R` works mixer
  ch3–4, crossfader, master, fx and deckR. Either can hold a headphone cup. `both` is only used for gestures.
- **`leanIn` and `stepBack` are body overlays.** They carry `hand: "both"` but do not take a hand off its
  control: he leans in *while* the left hand sweeps a knob.
- **`grab`** is a hand arriving early and resting on a control it is about to move (the tell before a slam).
- **Channels.** ch1 = deckL, the track. ch2 = deckR, a second copy used as a loop layer and for cue-button
  stabs. ch3 = sampler (pads 1–4 vocal chops, pad 5 stab, pad 6 riser, pad 7 impact). ch4 = keys.
- **Fractional beats** appear only on vocal pad hits: their time is the measured start of a vocal range in
  `beatmap.vocal`, so they sit slightly off the grid, exactly where the phrase begins.
- **Lights are layers, one per kind.** `windowsChase` `params.rate` is steps per beat and `params.source`
  the onset band that clocks it. `windowsAll`, `windowsOff` and `blackout` override the chase for their
  duration (blackout wins). `starStreak` `params.amount` is reached after `duration` and then held.
  `planetShift` `params.color` is reached after `duration`. `boothLeds` has `level`, `mode`
  (`steady`/`pulse`/`strobe`) and `color`.
- **Camera.** The last cue at or before t is the shot. `ease` is seconds to arrive (0 = hard cut), `push`
  the zoom multiplier reached by the end of the shot, `shake` decays over about a bar.
- **Palette.** brass `#f2c14e` (drops), ember `#e4572e` (peak), ice `#a8dadc` (grooves, builds),
  violet `#7b5cff` (breakdowns).

## Eight signature moments

| # | Bar.beat | Time | What happens |
|---|---|---|---|
| 1 | 8.0 → 9.0 | 14.63 → 16.58 | Leaning in, the left hand sweeps the ch1 low EQ out over the bar while the right throws reverb up; the track's kick-out on bar 9 looks performed. He steps back, the windows go dark. |
| 2 | 24.3 → 25.0 | 47.32 → 47.80 | Pad 5 stab with a sharp head dip, half a beat of blackout with the nod frozen, then the filter slams to centre and the echo is killed on the downbeat. Hard cut to wide with shake, crowd jumps, right arm punches up two beats later. |
| 3 | 40.0 → 41.0 | 77.07 → 79.02 | In the hands shot: he rides the low-end dip of bar 40 with the low EQ and slams it back on 41; right hand goes up. |
| 4 | 88.0 → 89.0 | 170.73 → 172.68 | Both hands up on beat 1, then the stab from deckR's cue button, the filter reset in the silent half beat, and on the downbeat the low EQ slam plus a crossfader snap that cuts the loop layer clean. |
| 5 | 104.0 → 105.0 | 201.95 → 203.90 | Bass killed for a whole bar: left hand stays on the knob, right arm in the air, windows off. Slam on 105, cut to wide. |
| 6 | 111.3 → 113.0 | 217.07 → 219.51 | The big break: low EQ kill on the last beat of 111, impact pad on 112, both hands up through the bar, then the biggest bass-back of the set on 113 as the planet turns ember. |
| 7 | 128.0 → 129.0 | 248.78 → 250.73 | Brightest bar: both hands up, down to grab low EQ and fx on beat 3, three controls home on the peak downbeat, then both arms up for two full bars. |
| 8 | 144.3 → 145.2 | 281.46 → 282.93 | Impact pad on the last kick, fader shut in one move as the music stops, arms up through the tail, a bow, headphones off while the camera pulls back and the train recedes. |

## Section by section

### 1. Intro — bars 0–8 (0.00–16.58)
- **DJ.** Pickup: right hand holds a headphone cup, left palm on the deckL platter; he lets go on the first
  kick and checks the ch1 fader. A small master trim. Bars 3–4: the ch1 high EQ creeps to 0.6 as the hats
  come forward. Bars 5–6: he trims ch2 gain, puts a cup to his ear and beat-matches deckR (cue taps, jog
  nudges, a pitch correction). Bar 7: bass pre-cut on the incoming channel, reverb selected, hand resting
  on ch1 low. Bar 8: the low-EQ sweep to 0.1 and a reverb throw, leaning in.
- **Why.** Nothing is mixed yet, so this is set-up: the second deck is made ready and the first drop of
  energy is taken by hand.
- **Crowd.** Still, then passengers climb in through the roof hatch (bars 1 and 5), sway, and bounce by bar 7.
- **Lights.** Ice planet, faint star streaks, windows chasing on the beat from the first kick, booth LEDs pulsing.
- **Shots.** `establish` (the train in space) → `wide`, easing in over two bars from the first kick → `hands`
  from bar 5 (gain trim, pre-cut, the bar-8 sweep).

### 2. Breakdown 1 — bars 9–16 (16.58–32.19)
- **DJ.** Steps back as the kick leaves; the right hand takes the reverb tail down. The left hand taps a
  pad on each of the four vocal-sample phrases (bars 9, 10, 12, 14). Quiet housekeeping in between: high
  EQ back to centre, low EQ back to centre (the sub is already gone, so it is silent), fx back to echo.
  One cup to the ear in bars 11–12, just listening. Bars 15–16: cue deckR for the build.
- **Why.** The lowest-energy point. He listens, cues, and resets what the last section left displaced.
- **Crowd.** Still, then chatting, then a slow sway.
- **Lights.** Windows off for two beats, then a slow half-note chase clocked by the claps. Planet drifts
  to violet over two bars, stars nearly still, LEDs low and steady.
- **Shots.** One 8-bar `wide` with a slow push.

### 3. Build 1 — bars 17–24 (32.19–47.80)
- **DJ.** deckR starts on bar 17 and the ch2 fader comes up over two bars. The left hand turns the ch1
  filter one notch on every downbeat (0.5 → 0.85). Bar 21: the last low end is killed on ch2 as the sub
  falls away, and he hunches in for the rest of the build while the right hand wets the echo up bar by
  bar. Bar 23: riser pad. Bar 24: right hand up, the loop layer cut, the stab pad on beat 3 with a head dip.
- **Why.** An 8-bar high-pass sweep is the build; the echo and the riser thicken the last four bars.
- **Crowd.** Sway → bounce → hands up from bar 23 → everyone sinks and freezes on the stab.
- **Lights.** Beat chase, doubling to 8ths in the last two bars. Star streaks climb every two bars. Planet
  turns from violet to ice. The stab flashes the windows, then windows off and a half-beat blackout.
- **Shots.** `hands` for four bars (fader ride and filter notches) → `booth` with a strong push to the stab.

### 4. Drop 1 — bars 25–56 (47.80–110.24)
- **DJ.** Downbeat: filter slammed to centre, echo killed, a step back, the free arm punches up on beat 2.
  Bars 27 and 29: small mid-EQ bites on the chord changes. Vocal chops on pads where phrases start (bars
  29, 36, 42, 44, 49). Bar 32: echo throw across the fill bar, cut on 33, then a point to the crowd.
  Bars 33–39: the fader pump, pulled in the last beat and pushed home on each chord change. Bar 40: low
  EQ follows the track's low-end dip and slams back on 41, hand up. Bars 45–47: headphones, cueing and
  nudging deckR. Bars 49–52: deckR in, ch2 fader up a notch a bar to double the loop. Bars 55–56: the
  layer fades out and the ch1 highs sweep down so the hat cut on bar 57 is his.
- **Why.** Four 8-bar loops, each with one idea: release, fader work, the bass dip, the doubled loop.
- **Crowd.** Jump for four bars, hands up, a second jump on bars 33 and 41, easing to a bounce by 53.
- **Lights.** All windows and a booth strobe on the downbeat, stars at full streak, planet snaps to brass.
  Flash fills on bars 32 and 48, a half-time chase under the bar-40 dip.
- **Shots.** `wide` with shake → `crowd` → `booth` → `hands` (pumps and the bar-40 dip) → `wide` for eight
  bars with a slow push → `hands` (the ch2 fader ride) → `crowd`.

### 5. Groove 1 — bars 57–72 (110.24–141.46)
- **DJ.** The echo is cut on 57 and the high EQ is already down. He rests a hand on it in bar 59 and slams
  the hats back on bar 60. Bars 61–63: off-beat key stabs with the left hand while the right rides the
  keys fader. Bar 64: highs down again for the two-bar hat dip, slammed back on 66 with a hand up. Bars
  66–68: small filter wobbles on beats 2 and 4. Bars 69–70: headphones, cueing deckR. Bar 72: low EQ
  swept out over beats 2–4 with a reverb throw, leaning in.
- **Why.** The hats are the story of this section, so the high EQ is the instrument.
- **Crowd.** Bounce, hands up when the hats return on 66, back to a bounce.
- **Lights.** Planet cools to ice. Half-time windows while the hats are out, a flash and the beat chase
  when they return (bars 60 and 66). A fill on bar 72.
- **Shots.** `wide` → `hands` (keys and keys fader) → `crowd` → `booth` with a push into the kick-out.

### 6. Breakdown 2 — bars 73–80 (141.46–157.07)
- **DJ.** Steps back. Pads on the four vocal-sample phrases (bars 74, 75 and two in 79). A clap with the
  track's beat-4 clap in bars 74 and 76. One cup to the ear in 75–76. Bar 77: low EQ back to centre, then
  the ch1 filter turned slowly down to 0.35 for a darker, dreamy tone. Bar 80: hand waiting on deckR play.
- **Crowd.** Sway, chat, sway.
- **Lights.** As breakdown 1: violet, slow clap-clocked chase, stars nearly still.
- **Shots.** `wide` with a slow push → soft 3-beat ease to `booth`.

### 7. Build 2 — bars 81–88 (157.07–172.68)
- **DJ.** deckR in, ch2 fader up over two bars. The ch1 filter climbs from the low-pass side through
  centre to 0.85 by bar 87. Bar 85: low EQ cut as the sub disappears, riser pad, and the right hand sweeps
  the sampler channel's filter up with it. Bar 88: both hands up on beat 1; beat 3, the stab from deckR's
  cue button with a head dip; beat 3.5, the filter is reset in the silence.
- **Why.** A wider sweep than build 1 (it starts dark) and a different stab, so the second drop is not a repeat.
- **Crowd.** Bounce → hands up → freeze on the stab.
- **Lights.** As build 1, a little brighter: chase to 8ths, streaks to 0.8, blackout in the gap.
- **Shots.** `hands` (fader ride, filter) → `booth` pushing in hard.

### 8. Drop 2 — bars 89–120 (172.68–235.12)
- **DJ.** Downbeat: low EQ slam and a crossfader snap that cuts the loop layer. Hand up, then the layer is
  closed properly and the crossfader recentred. Bars 91–92: claps on 2 and 4. Mid bites on the chord
  changes. Bar 96: echo throw, cut on 97, a point. Vocal pads in bars 98, 100 and 108. Bars 101–104:
  bite, fader pump, an echo, then the low EQ killed for all of bar 104 with the other arm raised; slam
  on 105. Bars 105–110: the loop layer in and out. Bar 111 beat 3: low EQ kill; bar 112: impact pad and
  both hands up; bar 113: slam, step back, point. Bars 113–120: no vocal, so only palm nudges on the
  platter, a master trim, and headphones in 119–120 to prepare the lift.
- **Crowd.** Jump on 89, 97, 105 and 113; hands up between, arms held up through the two bass-out bars.
- **Lights.** Brass. Windows off for bar 104 and for the big break in 112, all on at each slam. From 113
  the planet turns ember.
- **Shots.** `wide` with full shake → `crowd` → `booth` → `hands` (the bass kill) → `wide` → `booth`
  (the big break) → `wide` for eight bars with a push.

### 9. Lift — bars 121–128 (235.12–250.73)
- **DJ.** Low EQ pulled to 0.3. One notch a bar: the left hand opens the highs to 0.8, the right brings
  the reverb to 0.6. Riser pad on 125, leaning in. Bar 128: both hands up, then down on beat 3 to grab
  the low EQ and the fx level.
- **Crowd.** Bounce → hands up, nearly everyone by bar 127.
- **Lights.** Brass burning to ember, streaks to 0.95, 8th-note chase in the last two bars, flashes in 128.
- **Shots.** `hands` (two hands climbing) → `booth` pushing in.

### 10. Drop 3, the peak — bars 129–136 (250.73–266.34)
- **DJ.** Low EQ, fx and highs all home on the downbeat; both arms up for two bars. A mid bite on 131, a
  fader pump and a point on the loop restart (133), a hand up in 134. Bar 135: mid EQ up to 0.7; bar 136:
  last echo throw and the mid back to centre.
- **Crowd.** Jump for six bars, then hands up.
- **Lights.** Ember, everything at maximum, windows chasing in 8ths.
- **Shots.** `wide` with full shake (2 bars) → `crowd` (2 bars) → `booth`.

### 11. Outro — bars 137–146 (266.34–285.41)
- **DJ.** Echo cut, trims tidied. Mini-break: the low EQ is killed on bar 140 beat 2 and slammed back on
  bar 141 beat 1, with a shrug. Bars 141–144: the ch1 fader eases down to 0.6 while the right hand waves
  and points. Impact pad on the last kick, fader shut on bar 145, arms up, a bow, headphones off.
- **Crowd.** Bounce → sway → hands up to wave back → settling.
- **Lights.** Ice. Windows off through the mini-break, one last flash on the final kick, then windows off,
  stars slowing to a stop and the planet fading to violet.
- **Shots.** `hands` (trims and the mini-break) → `wide` → `outro`, a 7-beat ease pulling back to the end.

## Deviations from `docs/music-breakdown.md`

- **Hand assignments follow the rig's reach rule**, not the breakdown's left/right wording: ch1 and ch2
  controls are always the left hand, deckR and fx always the right.
- **Drop 1 is a filter slam, not a filter-plus-low slam.** One left hand cannot return two ch1 knobs on
  the same downbeat after hitting the stab pad half a beat earlier. The low-EQ cut in build 1 is on the
  incoming ch2 instead.
- **The build-2 stab is deckR's cue button**, not pad 5, so the left hand is free to reset the filter in
  the gap and slam the low EQ on the downbeat.
- **Outro mini-break** uses the measured low envelope: out from bar 140 beat 2 (273.17 s), back on bar
  141 beat 1 (274.63 s).
- **The lift** uses the high EQ and fx level only; the per-bar filter notch is left out so each hand has
  one clear job.
