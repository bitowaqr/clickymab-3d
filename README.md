# CLICKYMAB™ 3D

First-person 3-state partitioned survival shooter. 3D successor to the Clickymab arcade.

## Run

Open `index.html` in Chrome. No build, no dependencies, no assets.
Alternative: `python3 -m http.server` and open `http://localhost:8000`.

## Rules

1. 32 patients start in the PFS ward (u = 0.78). A progressing patient walks east through the crossing hall to the PD ward (u = 0.50), then to the morgue portal (u = 0.00).
2. LMB fires one Clickymab dose (£9,500 drug + £500 admin). A dose on a crossing patient (marked `!`) gives Responder, Stable Disease or Non-responder from the random trial draw. Responders and Stable Disease return to PFS.
3. Misses, doses on PFS or PD patients, re-challenge of non-responders and off-label doses (PD → Death) are waste.
4. RMB fires the generic cisplatin shotgun (free). Use it on metastases and on Reviewer #2.
5. Metastases come from vents and force a PFS patient to progress early. The SoC twin cohort takes every metastasis hit, so each kill is a free QALY gain.
6. Reviewer #2 shoots red tape. At 0% health you pay a £50,000 resubmission fee. A dead Reviewer #2 drops a PAS discount (−50% drug cost, 14 s).
7. The golden Biomarker gives a 6 s surge: every dosed crosser responds.
8. One model year is 15 s. At year 12 the ICER is compared to the NICE £20k–£30k/QALY range.

## Controls

WASD move, mouse aim, LMB/F dose, RMB/G/Space shotgun, Shift sprint, arrow keys turn, P pause, M mute.

## Files

- `js/sim.js` — cohort model, SoC twin, costs, QALYs, ICER, verdict.
- `js/art.js` — procedural textures and sprites.
- `js/audio.js` — procedural music and sound effects.
- `js/game.js` — WebGL renderer, map, combat, HUD, end report.
