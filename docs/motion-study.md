# Motion Study — DJ & Crowd (Starline Sleeper)

Owner: Motion Analyst (`docs/motion-study.md`). Consumers: DJ & Booth Animator (`src/rig/`, `src/anim/`),
Crowd Animator (`src/crowd/`), DJ & Film Director (`data/choreo.json`).

Reference: the YouTube video named in the mission brief (a ~72 min club set, 4304 s), watched in the
built-in browser. Only motion was studied. No frames were downloaded or saved, and nothing here
describes the performer's face, clothes or the venue for re-use. Our DJ is an original character.

## 0. Method, legend and conventions

- **Sampling.** 23 sparse timestamps across the whole set (about one every 2–5 min) plus 5 dense bursts
  (8–9 frames each, 0.12–0.5 s apart) in close-up sections. **67 frames in total.** Frames were
  grabbed by pausing the player at exact `currentTime` values, so the timestamps below are accurate to
  about ±0.05 s.
- **Limits.** No audio was analysed with the frames, so *which beat phase* a pose lands on cannot be
  measured from stills. It was estimated from the spacing of repeated poses. Video was 720p or lower.
  Pixel sizes were measured on small grabs, so treat them as ±20 %. There is no slow motion. The
  reference tempo, estimated from the nod period (~0.45 s), is about 130 BPM. Our track's beatmap
  currently says 120 BPM, so **every timing below is given in beats first**, with ms at 120 BPM in
  brackets.
- **Legend.** **[O]** = observed in frames. **[I]** = inferred, standard animation practice or my
  recommendation. Numbers marked [I] are tuning targets, not measurements.
- **Sides.** "Screen-left" and "screen-right" are what the viewer sees. In this doc, `_L` bones/hand `L`
  = the arm on **screen-left** (shoulder at `LAYOUT.DJ_SHOULDERS[0]` = x 820, nearest `sampler` /
  `deckL`), and `_R` = screen-right (x 1100, nearest `deckR` / `fxUnit`). *If `src/rig` adopts the
  anatomical convention instead, swap L/R throughout.*
- **Scale.** All px values are stage px for the DJ at wide-shot zoom 1, where `LAYOUT.DJ_HEAD_HEIGHT`
  = 190 px. One "head" (H) = 190 px.

---

## 1. Observations log

| Ref time (s) | Shot | What happens | Tag |
|---|---|---|---|
| 60.2 | booth MCU | DJ upright, laughing, one arm fully extended sideways at shoulder height towards a person in the crowd (a "point/reach out" to the crowd). Other hand near the waist. Crowd members around the booth have arms up holding bottles or with fists. | [O] |
| 150 | overhead | DJ centred between two decks, both hands on the central pad controller, head bowed over it. | [O] |
| 300 | booth MCU | Head down, eyes on the gear. Both hands on the pad/keys unit on screen-left, fingers splayed on pads. Shoulders rounded forward. Crowd: one person holding a phone, one smiling and clapping. | [O] |
| 420.0–421.2 (burst, 0.15 s) | booth MCU | Constant **head bob, one cycle per beat**: head-top low at 420.6 and 421.05 s (Δ 0.45 s), high at 420.45 and 420.9 s. Head-top travel about 0.3 H peak-to-peak, combining torso pump, shoulder bob and neck pitch. A small head roll (±5–8°) alternates sides every other bob. Hands stay on the mixer centre the whole time. Face and gaze stay down at the gear. | [O] |
| 600 | booth MCU | Big grin with eyes up to the crowd. Both hands off the gear at chest height in front of the body (between claps, or a "come on" gesture). The crowd behind has many hands up and V-signs. High-energy moment. | [O] |
| 780 | booth MCU | Both hands on the mixer centre (channel faders/EQ), head down, neutral face. Crowd calmer: some people filming with phones, some still. Lower-energy section. | [O] |
| 900 | wide crowd | Packed room. DJ tiny at centre. A band of raised arms immediately around the booth, density falling off towards the back. | [O] |
| 1050 | booth MCU | DJ heavily motion-blurred: a fast lateral body throw. Screen-left hand on the sampler, the other at chest. Haze in the room. | [O] |
| 1200.0–1202.0 (burst, 0.25 s) | booth MCU | **Slow lateral sway**: torso centre moves from centre (1200.0) to the right (1200.5), across to the left extreme (1201.25), and back to centre (1202.0). That is about a 2 s period (≈4 beats at ~130 BPM), with sway amplitude about ±0.45 H. During the sway the **screen-right hand stays planted** on the right deck/mixer edge (an "anchor hand"). The **screen-left hand floats free** at lower-chest height, pulsing up and down a few px per beat ("conducting"). The head nods on top of the sway, and the gaze alternates gear (1200.0, 1200.25) → crowd at right (1200.5–1200.75) → down/left smile (1201.25). Crowd: one woman claps at chest height on the beat, and the man at right claps/pumps the same way. | [O] |
| 1350 | booth MCU | DJ bent hard at the waist towards screen-right (torso ~35–40° from vertical), head down close to the far-right unit, reaching it with both hands. Next to him a crowd member laughs, hands clasped at chest. | [O] |
| 1500.0–1501.0 (burst, 0.12 s) | booth MCU | Hunched forward with headphones on and both hands on the mixer. Head bob ~1 per beat (up at 1500.36 / 0.6, down at 1500.48 / 0.72), with small head turns. Crowd behind with hands up and waving, and a woman at left bouncing with a big smile. | [O] |
| 1650 | booth MCU | Emotional peak: DJ upright, head tipped back, eyes closed. Both hands pressed to the chest (not on the gear). Crowd arms straight up all around. | [O] |
| 1801.5–1807.0 (burst, 0.5 s) | booth MCU | **Two-hand headphone hold**: both hands clamp both cups, elbows high and wide (above shoulder height at 1801.5, sinking slightly by 1803.5). Head tipped back, eyes closed, mouth open. Held ≥ 2 s (≈4+ beats), with a small bob continuing. At 1804.0 **both hands are already back on the mixer**, so the drop back took ≤ 0.5 s (≈1 beat). Then 1804.0–1807.0: tight hunch, both forearms close together working one control at the mixer centre, head down, very little sway (concentration mode). | [O] |
| 1950 | booth MCU | Headphones resting round the neck. Head turned to screen-left with eyes on the sampler. Screen-right hand presses the mixer. Crowd hands up. | [O] |
| 2100 | booth MCU | Both hands playing the keys/pads on screen-left. Guests in the booth gesture at screen-right. | [O] |
| 2250 | booth MCU | Head down-left, eyes half-closed, mouth open. Screen-right hand on the mixer. Crowd: two people with hands up. | [O] |
| 2400 | wide crowd | Dark room. Many phones raised and filming. A smoke/flare plume. Arms up. | [O] |
| 2698.6–2702.2 (burst, 0.3–0.7 s) | booth MCU | **One-hand "hand up"**. 2698.6–2699.4: hunched, both hands on the keys, head low. 2699.7: screen-right hand leaves the gear and rises across the chest, elbow leading (anticipation). 2700.3: hand at head height, palm open, fingers spread. 2700.6: arm fully extended overhead, torso tilted ~5–8° away from the raised arm, head up and open. Held 2700.6–2701.5 (≥ 0.9 s ≈ 2 beats). 2702.2: back on the gear, head down, smiling. Rise ≈ 0.9 s (≈ 2 beats) from leaving the gear to full extension. Return ≤ 0.7 s. **The screen-left hand never left the keys.** | [O] |
| 3000 | booth MCU | Both hands down on the gear (sampler + mixer), shoulders raised and squared, head slightly down. Crowd pressed to the booth with fists up. | [O] |
| 3300 | wide crowd | Red-lit crowd, arms up, phones up. | [O] |
| 3600 | overhead | DJ at centre with both hands on the pad controller and headphones on. Guests either side of the booth. | [O] |
| 3900 | booth MCU | Vocal moment: one hand holds a mic at the mouth, eyes closed, head lifted. The other hand stays on the mixer. A foreground fan has a hand raised. *(Our DJ has no mic: map to "head up + eyes closed + free hand to headphone".)* | [O] |
| 4200 | wide crowd | Near the end: dense crowd with most arms up. | [O] |

**Recurring patterns** (from all 67 frames):

1. Eyes on the gear in most close-ups. Counted ≈ 65 % head-down, ≈ 35 % head-up/crowd-facing. [O]
2. Usually **one hand works and one hand anchors or floats**. Both hands off the gear at once was seen
   in 3 of the ~25 MCU moments (600, 1650, 1801–1803), each time at an emotional peak. [O]
3. The nod never stops, even while reaching, holding headphones or with a hand up. [O]
4. Body motion is big: lateral sway reaches ±0.45 H, and the waist bend for a far reach is about 35°. Our
   cartoon can match it, but the root stays bounded (see §2.1). [O]

---

## 2. DJ movement vocabulary

### 2.1 Idle groove per energy level

`ctx.nod` (`NodLevel` 0–3) selects the layer set. `ctx.energy` scales amplitude inside a level.
Definitions: `bp = ctx.beatPhase`, `barP = ctx.barPhase`, `H = 190`.

| Layer | Level 0 "still" (intro/outro tails) | Level 1 "low" (intro, breakdown) | Level 2 "mid" (verse, build) | Level 3 "high" (drop) | Tag |
|---|---|---|---|---|---|
| **Head nod (neck+head pitch)** | 0 | 4° down, 1 per 2 beats | 7° down, 1 per beat | 11° down, 1 per beat, plus a half-beat ghost of 3° | [O shape/period, I degrees] |
| **Head vertical (from nod + torso)** | 0 | 6 px | 14 px | 26 px (≈0.14 H) on head centre. Head-top p-p observed ≈0.3 H incl. body; we keep ≈0.15 H on the head, rest on the shoulders | [O, scaled] |
| **Nod low point** | – | beat (bp = 0) | bp = 0.0–0.05 | bp = 0.0, with a hard "hit" | [I: stills can't show audio phase; standard is low point on the kick] |
| **Nod ease** | – | sine | down: easeInQuad (accelerate into the beat), up: easeOutCubic | down 35 % of the beat with easeInCubic, up 65 % with easeOutBack(1.2) | [I] |
| **Head roll (tilt)** | 0 | ±2°, period 4 beats | ±5°, period 2 beats (alternates side each bob, as at 420.9 s) | ±8°, period 2 beats | [O alternation, I degrees] |
| **Shoulder bounce (chest translate y)** | 0 | 3 px | 7 px | 12 px, low point on the beat, 1 frame after the head (follow-through runs bottom-up: chest leads, head lags 1–2 sim steps) | [I] |
| **Shoulder alternation (shoulder_L / shoulder_R raise)** | 0 | 0 | ±4 px, opposite phase, period 2 beats | ±8 px | [I] |
| **Torso sway (rotation of `torso`)** | ±1°, period 8 beats | ±2.5°, period 4 beats | ±4°, period 4 beats (observed ≈4-beat cycle at 1200 s) | ±6°, period 4 beats; lateral root shift ±18 px | [O period, I degrees] |
| **Root (hips) bounce** | 0 | 2 px | 5 px | 10 px (**max 12 px**, `LAYOUT` rule) | [I/contract] |
| **Forward hunch (chest pitch, drawn as chest-down + head lower)** | 0 | +4° | +8° | +6° (more upright on drops; hunches most in focused mid-energy mixing, as at 1804–1807 s) | [O] |
| **Weight shift** | – | every 4 bars | every 2 bars | every bar, on beat 0 | [I] |

Weight shift = 0.5-beat ease (easeInOutSine) of the root x by ±10 px, plus a 1.5° counter-tilt of the
chest. On a drop's first downbeat, do a squash: root y +10 px and chest scaleY 0.96 for 1 beat, then
back with easeOutBack.

**Engine:** phases are computed from `beatIndex` and `barIndex`, never from free-running time, so
the groove stays locked through tempo changes and seeks.

### 2.2 Hand behaviour

**Rest/anchor positions [O]:**
- *Anchor hand*: resting flat on the mixer edge or right deck while the other works or floats. Seen in
  the 1200, 1950, 2250 and 3900 s frames. Default anchors: `L` → `mixer.ch1.fader` area (hovering
  ~10 px above), `R` → `deckR.jog` rim or `mixer.ch4.fader`.
- *Float hand*: off the gear at lower-chest height, ~120 px in front of and below the shoulder, loosely
  curled and pulsing 6 px per beat with the nod. Seen at 1200–1202 s.
- *Both working*: hands converge on the mixer centre, forearms nearly parallel (420, 780, 1804–1807 s), or
  both go to the keys/pads (300, 2100, 2698 s).

**Which hand does what [O, mapped]:**

| Hand (screen side) | Primary territory | Typical actions |
|---|---|---|
| `L` (screen-left) | `sampler.*`, `deckL.*`, `mixer.ch1–2.*` | `padHit`, `keysPlay`, `cueTap`, `jogNudge` |
| `R` (screen-right) | `mixer.ch3–4.*`, `mixer.xfader`, `mixer.fx.*`, `deckR.*` | `twistKnob`, `faderRide`, `crossfade`. The `R` hand is the one that goes up for `handsUp` / `point` (observed at 2699.7 and 60 s) |
| both | `mixer.*` centre | big filter sweeps, two-hand EQ cuts at drops, `headphoneToEar` (both) |

**Timing** (beats; ms at 120 BPM in brackets):

| Move | Duration | Shape | Tag |
|---|---|---|---|
| Reach between adjacent controls (< 120 px) | 0.25 beat (125 ms) | straight line, easeInOutQuad, no overshoot | [I] |
| Reach mixer ↔ deck / mixer ↔ sampler (250–400 px) | 0.5 beat (250 ms) | arc: wrist lifts 30–40 px at mid-travel (parabola), easeInOutCubic; overshoot 8 px past the target along the travel direction, settle in 0.15 beat with a damped spring | [I; arc shape O at 2699.7] |
| Far reach to `fxUnit` / `sampler` edge (> 400 px) | 0.75 beat (375 ms) + body lean | `leanIn` begins 0.25 beat before the hand leaves; torso tilts up to 20° towards the target (observed 35° at 1350 s; capped for the rig) | [O lean, I timing] |
| Anticipation before any reach | 0.1 beat (50 ms) | hand dips 6 px / pulls back 10 px opposite to travel | [I] |
| Leaving the gear to go up | starts with elbow-led rise across the chest | [O 2699.7] |
| Knob twist (`twistKnob`) | 0.5–1 beat per 90° | wrist rotation only, done as a 2–3 "bite" ratchet (each bite 0.25 beat, ~35°) | [I] |
| Filter sweep (`twistKnob` on `*.filter`) | 4–16 beats | continuous slow turn, ease in/out sine, head follows (+3° tilt towards the knob) | [I] |
| Fader ride (`faderRide`) | 1–4 beats | linear-ish with small 2 px wobble per beat. Fader cuts are instant (≤ 2 frames) **on the beat** | [I] |
| Crossfader flick (`crossfade`) | 0.125–0.25 beat | snap, 4 px overshoot | [I] |
| Pad hit (`padHit`) / `cueTap` | press 2 frames (33 ms at 60 Hz), release 4 frames; finger travel 8 px down, hand travel 14 px | strikes land **exactly on the onset** (`ctx.kick` / `ctx.snare` rising edge) | [I] |
| Keys (`keysPlay`) | hand shifts ±20 px laterally per chord, chords on beats or offbeats | [O at 300/2100 s, I numbers] |
| Jog nudge (`jogNudge`) | 0.5 beat, platter rotates ±20° with the palm | [I] |
| Hand up (rise) | ≈ 2 beats from gear to full extension (observed ≈0.9 s at ~130 BPM) | elbow leads, wrist follows 0.25 beat later, fingers open at head height | [O] |
| Hand up (hold) | 2–4 beats | arm pulses 4° at the shoulder on each beat | [O hold, I pulse] |
| Return to gear from a gesture | ≤ 1 beat | easeInCubic (falls into the gear), lands on a downbeat | [O ≤ 0.5–0.7 s] |

**How often hands leave the gear [O, estimated from sample counts]:**
- One hand off (float / gesture / headphone): ~40 % of the time in mid/high sections.
- Both off: rare. 1–2 times per minute at drops and peaks, never in builds while riding a filter.
- In low/breakdown sections the float hand rises to the headphone cup or rests on the chest.

### 2.3 Signature gestures

| Gesture | `DJAction` | When | Frequency (per minute of that section kind) | Shape | Tag |
|---|---|---|---|---|---|
| One cup to ear (one hand) | `headphoneToEar`, hand `L` or `R` | while beatmatching, and in builds and breakdowns | build 3/min, breakdown 2/min, drop 0.5/min | reach 0.5 beat, hold 2–8 beats, head tilts 8° towards the held cup | [I; the one-cup version is standard DJ practice, not captured in my samples] |
| Both cups clamped (both hands) | `headphoneToEar`, hand `both` | emotional peak, last bar of a build, vocal moments | 1 per build/vocal phrase | elbows up and wide (above shoulder height), head back 12–15°, eyes closed, hold 4–8 beats, drop back to the mixer in 1 beat | [O 1801–1804] |
| Hand up / fist up | `handsUp`, hand `R` (other stays on gear) | first downbeat of a drop, or the bar after a big transition | drop 2–3/min | rise 2 beats (elbow-led), hold 2–4 beats, return ≤ 1 beat | [O 2699–2702] |
| Both hands up | `handsUp`, `both` | the single biggest drop moment | ≤ 1 per drop | as above, torso upright, chest lifts 10 px | [I, rarer than one hand] |
| Point / reach out to the crowd | `point`, hand `R` | drops and right after a drop lands; acknowledging the crowd | 1/min in drops | arm extended at shoulder height towards the crowd, 2 beats, head and eyes follow | [O at 60 s] |
| Lean in (hunch) | `leanIn` | focused mixing, builds, a far reach | builds: hold through the riser | chest pitch +8–12°, head lowered 20 px, sway amplitude ×0.4 | [O 1500, 1804–1807, 1350] |
| Step back / open up | `stepBack` | instant after a drop lands, or the start of a breakdown | 1 per section change | root y −6 px, torso upright, chest open, eyes up, 1–2 beats | [I] |
| Clap | `clap`, `both` | breakdowns and the start of builds, on beats 2 and 4 | breakdown 1 burst (4–8 claps) per 8 bars | hands meet at chest-centre 80 px in front of the sternum; contact frame **on** the snare onset; 0.25-beat approach, 0.25-beat open | [I; claps observed in the crowd, DJ "hands at chest" at 600 s possibly a clap] |
| Hands on heart / head back | `idle` + nod 0 overlay (no dedicated action) | breakdown peak, vocal hook | 1 per breakdown | both hands on the chest, head back 15°, eyes closed, 4–8 beats | [O 1650] |
| Look up at the crowd | head target (no `DJAction`) | each section boundary, after any gesture, and randomly 1 per 4 bars | 25–35 % of the time in drops, 10 % in builds | head pitch −6° (up), gaze holds 1–2 bars | [O ≈35 %] |

### 2.4 Face and head attitude

- **Default**: eyes down at the gear (≈65 % of the time) [O]. Head turned 5–15° towards the hand that is
  working: towards the sampler (screen-left) when `L` works, towards `deckR`/`fxUnit` when `R` works [O 1950,
  2250].
- **Up**: in drops and after a gesture, the face opens with a smile/laugh [O 60, 600, 1200.5]. Return to
  the gear within 1–2 bars.
- **Eyes closed, head back**: emotional peaks and vocal moments [O 1650, 1801, 3900].
- Mouth opens (singing along) at vocal moments [O 1801, 2250, 3900], keyed to `beatmap.vocal` ranges. No
  lyrics are drawn.

### 2.5 Mapping table

| Behaviour | Contract driver(s) | Bones | `FrameContext` fields |
|---|---|---|---|
| Head nod | `NodLevel` from `ctx.nod` | `neck`, `head` (rotation), `chest` (y) | `beatPhase`, `beatIndex`, `energy`, `kick` |
| Head roll | `NodLevel` ≥ 1 | `head` | `beatIndex` (parity), `energy` |
| Shoulder bounce and alternation | `NodLevel` ≥ 1 | `chest`, `shoulder_L`, `shoulder_R` | `beatPhase`, `env.low`, `kick` |
| Torso sway | always | `torso`, `root` (x) | `barPhase`, `barIndex`, `energy` |
| Hunch | `DJAction` `leanIn`, or `section.kind === 'build'` | `torso`, `chest`, `neck` | `section.kind`, `sectionPhase` |
| Drop squash | section boundary into `kind === 'drop'` | `root`, `chest` | `section`, `sectionPhase < 1 beat`, `kick` |
| Reach/grab/knob/fader/pad/keys/jog/xfader | `DJAction` `reach`, `grab`, `twistKnob`, `faderRide`, `crossfade`, `cueTap`, `jogNudge`, `padHit`, `keysPlay` with `target`, `value`, `duration` | `upperArm_*`, `forearm_*`, `hand_*` (two-bone IK) + gear part from `TARGETS` | event `t`, `duration`; `kick`/`snare`/`hats` for strike timing |
| Headphone cup | `headphoneToEar` (`target: 'headphones'`) | arm chain (IK to the cup), `head` tilt, `headphones` | `section.kind`, `env.mid` |
| Hand(s) up | `handsUp` | arm chain (FK pose, not IK), `torso` counter-tilt | `kick` (pulse), `section` |
| Point | `point` | arm chain FK, `head` look-at | `section` |
| Clap | `clap` | both arm chains, IK to the chest-centre point | `snare` (contact frame) |
| Step back | `stepBack` | `root` y, `torso`, `chest` | `section` boundary |
| Float hand pulse | no active event for that hand | `hand_*`, `forearm_*` | `beatPhase`, `energy` |
| Gaze up/down | auto layer | `head` pitch/yaw | `section.kind`, `barIndex`, time since last event |
| Mouth open | auto layer | `head` (face state) | `t` inside `beatmap.vocal` |

---

## 3. Crowd vocabulary

### 3.1 Observed [O]

- **Density gradient**: the most active bodies (arms up, bouncing) are pressed against the booth, and
  activity falls off with distance (900, 3300, 4200 s).
- **Hands up**: straight-arm fists, open palms or V-signs. Some hold bottles or phones overhead (60, 600, 2400 s).
- **Clapping at chest height** on the beat (1200 s, two different people in the same frame).
- **Filming**: phone held up at face or above-head height, body still (780, 2400, 3300 s). Most common in
  lower-energy or "moment" sections.
- **Bouncing/laughing** with hands clasped at the chest (1350, 1500 s).
- **Towel over the shoulder, arm pumping** (2700, 3000 s): a heavy, half-time pump.
- No two neighbours share phase: in each MCU frame, adjacent people were at different poses
  (one up, one down, one clapping).
- Wide shots at peaks: ≈ 60–80 % of visible arms up (4200 s).

### 3.2 States and parameters (`CrowdState`)

`energy` = `ctx.crowd.energy` blended with `ctx.energy`.

| `CrowdState` | Body | Arms | Rate | Amplitude (scale-1 character) | Notes |
|---|---|---|---|---|---|
| `still` | breathing only (chest 1 px, period 4 s) | at sides / holding a suitcase or cup | – | – | intro, before the first beat |
| `sway` | `torso` rot ±3–5°, root x ±8 px | loose, lag the torso by 0.25 beat | 1 cycle per 2 or 4 beats | ×(0.5 + energy) | intro/breakdown |
| `bounce` | root y down on the beat, 6–14 px. Knees implied | elbows bent, forearms pump ±15° | 1 per beat (some at half-time) | ×energy | verse/build |
| `handsUp` | bounce continues at 70 % | 1–2 arms up, ±6° wave per beat | per beat | – | drop; 60–80 % of people, never 100 % |
| `jump` | root y −30 to −45 px, airtime 0.5 beat, takeoff on the beat *before* the drop downbeat so they land on it | arms up | 1 per beat for 2–4 bars, then fall back to `handsUp` | – | first bars of a drop only |
| `chat` | turn head/torso 15–25° to a neighbour, small nods | one hand gestures | free, per person 1.5–3 s period | – | breakdown |
| `climbIn` | a figure rises out of the roof hatch: 2 bars, easeOutCubic, then joins `bounce` | – | – | – | scripted by `CrowdCue` |

**Per-person variety (must have) [I, motivated by O]:**

| Parameter | Range | Seed |
|---|---|---|
| Phase offset | 0–0.25 beat (most) plus 2 people at a 0.5-beat offset (offbeat bouncers) | `rng(personId)` |
| Tempo multiplier | 1× for 8 people, 0.5× (half-time "towel pump") for 3, 2× (hyper) for 1 at high energy only | fixed per person |
| Amplitude | 0.6–1.3× | fixed |
| Energy threshold for `handsUp` | 0.45–0.85 (sets how hype each person is) | fixed |
| Arm preference | left / right / both | fixed |
| Props | phone-filmers (2): lift the phone overhead in `handsUp` instead of a fist and stop bouncing to film for 2–4 bars. Drinker (1): sips during `chat` | fixed |

### 3.3 Energy spreading at a drop

Observed: booth-adjacent people react first and hardest. Inferred: a ripple.

```
delay_i = 0.05 beat * rank_by_distance_from_booth(i)   // 0 .. ~0.6 beat across 12 people
          + jitter(i) in [0, 0.1] beat
state switch at t_drop + delay_i (quantised: arms rise starts then, peak on the next beat)
```

- **Pre-drop** (last 1 beat of a build): everyone *sinks* (anticipation squash: root +8 px, arms
  drop to the chest).
- **Drop downbeat**: crowdFront (nearest) explode on the beat, with a 0-delay jump. Back rows follow within
  half a beat.
- **Build**: bounce amplitude ramps with `sectionPhase` (×0.6 → ×1.2) and the bounce rate doubles for the
  last 2 bars (riser), at 1 per half-beat.
- **Breakdown**: half the crowd switches to `chat` or `sway`, and the filmers raise their phones.

---

## 4. Secondary motion (wind from screen-right → screen-left)

Wind vector `W = (-1, -0.08) * ctx.wind * windStrength`: slightly upward lift, so loose cloth floats
back and a little up. Add gust noise: `ctx.wind * (1 + 0.15*sin(t*1.3 + seed) + 0.08*sin(t*3.7))`,
using deterministic `t`.

Springs run at `SIM_DT = 1/60`, semi-implicit Euler, angular springs per bone:
`acc = -k*(θ - θ_rest - θ_wind) - c*ω + parentAccelTerm`.

| Element (bones) | Rest bias from wind (at wind 1) | k (stiffness, 1/s²) | c (damping, 1/s) | ζ approx. | Drive / reaction |
|---|---|---|---|---|---|
| Hair (`hair`) | 6° towards screen-left | 900 | 30 | ~0.5 | parent head accel: on each nod low point it flicks 3–5° forward and back. Crop-cut hair = stiff |
| Scarf chain (`scarf_0…5`) | 0: 20°, then each link +8° more trailing (scarf streams near-horizontal to screen-left at full wind) | link 0: 260, decreasing ×0.8 per link (link 5 ≈ 85) | 9 → 5 | ~0.3 (lively) | add a travelling flutter wave: `θ_i += A*sin(2π(f*t - i*0.18))` with A = 4° + 6°·energy and f = 2.5 Hz + 1.5 Hz·energy. On `kick`: impulse 0.6 rad/s to link 0 (the whip propagates down the chain). On a drop: gust ×1.6 for 1 bar |
| Coat tails (`coatTail_L/R`) | 8° towards screen-left (the screen-right tail swings more) | 400 | 22 | ~0.55 | follow root/torso accel: root bounce gives a vertical flap. Kick impulse 0.3 rad/s |
| Headphone cable (drawn polyline, 6 nodes, verlet) | gravity + 0.4·W | distance constraints, 3 iterations | velocity damping 0.92/step | – | its top node is pinned to `headphones`, its bottom to the mixer. Swings with head nods; must not tangle with the hands (allow overlap, draw it behind the forearms) |
| Crowd hair/scarves/dressing-gown belts | same model with k ×1.3 (smaller pieces) | | | | per-person phase seeds |

Rules:
- **Energy scaling**: flutter amplitude and the gust factor scale with `0.4 + 0.6*energy`. In breakdowns the scarf
  still streams (the wind is constant) but flutters lazily.
- **Kick**: an impulse rather than a position offset, so the spring carries it (follow-through).
- **Clamp** each scarf link to ±70° from the wind-rest direction so it never wraps over the head.
- **Overlap**: secondary elements lag the primary motion by 2–4 sim steps (33–66 ms). Never zero lag.

---

## 5. Implementation cheatsheet

```ts
// ---------- constants
const H = 190;                                   // head height px
const spb = 60 / bpm;                            // seconds per beat (from beatmap)
const NOD = [                                    // per NodLevel
  { deg: 0,  y: 0,  roll: 0, sh: 0,  sway: 1,   swayBeats: 8, root: 0  },
  { deg: 4,  y: 6,  roll: 2, sh: 3,  sway: 2.5, swayBeats: 4, root: 2  },
  { deg: 7,  y: 14, roll: 5, sh: 7,  sway: 4,   swayBeats: 4, root: 5  },
  { deg: 11, y: 26, roll: 8, sh: 12, sway: 6,   swayBeats: 4, root: 10 },
];

// ---------- 1. nod curve: 0 = top, 1 = bottom; low point at beatPhase 0
function nodCurve(bp: number, level: NodLevel): number {
  if (level === 1) bp = ((beatIndex % 2) + bp) / 2;           // half-time
  const down = level === 3 ? 0.35 : 0.45;                     // fraction of the beat spent falling into the next beat
  // rise after the hit, fall into the next beat
  return bp < 1 - down
    ? 1 - easeOutCubic(bp / (1 - down))                       // up from the bottom
    : easeInCubic((bp - (1 - down)) / down);                  // fall into the beat
}
headPitch = NOD[l].deg * nodCurve(bp, l) * (0.7 + 0.3*energy) + 2*kick;  // kick adds bite
chestY    = NOD[l].sh  * nodCurve((bp - 0.03 + 1) % 1, l);    // chest leads the head by ~1 sim step
headRoll  = NOD[l].roll * Math.sin(Math.PI * (beatIndex + bp)); // alternates side every beat
torsoRot  = NOD[l].sway * Math.sin(2*Math.PI * beatsSinceStart / NOD[l].swayBeats);
rootX     = 18/6 * torsoRot;                                  // sway shifts the hips, ≤ ±18 px
rootY     = Math.min(12, NOD[l].root * nodCurve(bp, l));      // contract: |root bounce| ≤ 12

// ---------- 2. hand scheduling
// Each hand has exactly one owner: an active DJEvent, else idle (anchor or float).
// Reach starts at event.t - reachDur so the CONTACT lands on event.t (on the beat).
reachDur = clamp(dist/400, 0.25, 0.75) * spb;                 // beats -> s
path(u)  = lerp(A, B, easeInOutCubic(u)) + n * (0.1*dist) * 4*u*(1-u); // arc, lifts 10 % of the distance
// anticipation: first 0.1 beat move 10 px opposite to B-A; overshoot: spring k=600 c=35 to settle
// Strikes (padHit, cueTap) and fader cuts: the contact frame equals the onset frame. Never early or late.
// Knob: rotate in bites of 35° every 0.25 beat; a filter sweep is continuous sine-eased over the duration.

// ---------- 3. idle hands
// Free hand alternates by energy: low -> anchor on gear; mid -> float at chest (pulse 6 px with nod);
// high -> float, or a gesture if the choreo has none for 4+ bars.
// At most ONE hand leaves the gear unless the action is handsUp(both)/clap/headphoneToEar(both).

// ---------- 4. gestures (FK poses, blended)
handsUp: shoulder raise 150-170°, elbow 10-20°, blend in 2 beats (elbow leads wrist by 0.25 beat),
         hold with ±4° pulse on each beat, blend out in 1 beat (easeInCubic) landing on a downbeat.
headphoneToEar(both): elbows above shoulder line, head pitch back 12°, eyes closed, return in 1 beat.
torso counter-tilt 5-8° away from a raised arm; head looks up 6° during any gesture.

// ---------- 5. gaze
lookUp = section.kind==='drop' ? 0.3 : section.kind==='build' ? 0.1 : 0.2; // fraction of bars
// pick per bar with rng(barIndex); always look up for the first bar after a section change.

// ---------- 6. crowd
phase_i  = rng(i).range(0, 0.25) + (offbeat_i ? 0.5 : 0);     // in beats
rate_i   = {1, 1, ..., 0.5, 0.5, 0.5, 2}[i];
bounce_i = amp_i * 10 * pulse(fract((beatIndex + bp) * rate_i + phase_i)) * (0.4 + 0.6*energy);
// pulse(x) = 1 - easeOutQuad(x): sharp down on the beat, slow recovery
handsUp_i = energy > thresh_i;                                // 60–80 % of people at drops
dropDelay_i = 0.05 * distRank_i + rng(i).range(0, 0.1);       // beats; front first
jump: airtime 0.5 beat, takeoff at t_drop - 0.5 beat, land on the drop downbeat, 2-4 bars max.

// ---------- 7. secondary (fixed SIM_DT)
for each spring bone: w += (-k*(θ-θ0-θwind) - c*w + parentAcc*g) * dt; θ += w * dt;
on kick rising edge: scarf_0.w += 0.6 * kick; coatTail.w += 0.3 * kick;
```

### The 10 rules that matter most

1. **The nod never stops.** Reaches, gestures and headphone holds are additive on top of the groove
   layer. Only `NodLevel 0` freezes it.
2. **The nod low point is on the beat** (`beatPhase ≈ 0`). Fall into the beat with easeIn and recover
   with easeOut, so the hit reads as a "drop" of the head, not a sine.
3. **Chest leads, head follows, hair and scarf trail** by 1–4 sim steps (overlapping action, bottom-up).
4. **Sway is slow (4 beats), the nod is fast (1 beat).** Two clocks together make it look alive. Use
   `barPhase` and `beatIndex`, never free time.
5. **One hand works, one hand anchors or floats.** Both hands leave the gear only for `handsUp(both)`, `clap`,
   `headphoneToEar(both)`, a few times per minute at most.
6. **Contact lands on the beat**: schedule reaches backwards from `event.t`. Pads, cues and fader
   cuts hit the exact onset frame. Use 0.25 / 0.5 / 0.75 beat for near / mid / far reaches, an arc lift of
   10 % of the distance, 0.1-beat anticipation and an 8 px overshoot.
7. **Hand-up timing**: about 2 beats to rise (elbow first), hold 2–4 beats with a per-beat pulse, drop
   back in ≤ 1 beat, landing on a downbeat. The other hand stays on the gear.
8. **Eyes down about 65 % of the time**: head yaw points at the working hand. Look up at the crowd on
   section changes and after gestures, then return within 1–2 bars.
9. **No two crowd members alike**: a per-person phase offset (0–0.25 beat, a few at 0.5), a tempo multiplier
   (0.5×/1×/2×), amplitude 0.6–1.3× and a hype threshold. At drops, the front reacts first and the back
   catches up within about half a beat.
10. **Wind is constant, energy is the gain**: the scarf, coat tails and hair stream screen-left at all times.
    Flutter amplitude and frequency, plus kick impulses, scale with `energy`. Drops add a 1-bar gust ×1.6.
    Clamp the scarf to ±70°.
