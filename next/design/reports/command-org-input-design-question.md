# Command organisation input raster discrepancy

## Measurements

All command measurements below are CSS pixels at device scale 1, using the first text field on each board. The drawn text and native input content-box centres are exactly equal. Command inputs have 0px top/bottom padding, 19.5px line-height, 13px Archivo, measured glyph ascent/descent 10/3px and font bounding ascent/descent 11/3px.

| Board | Text | Host top | Original text top / height | Input border-box top / height |
|---|---|---:|---:|---:|
| Cmd-13 | Staff Sergeant | 306.796875 | 314.046875 / 14 | 312.046875 / 18 |
| Cmd-16 | Combat Ready Puma | 1484.796875 | 1495.046875 / 14 | 1493.046875 / 18 |
| Cmd-17 | Staff Sergeant | 1028.796875 | 1036.046875 / 14 | 1034.046875 / 18 |
| Cmd-18 | Corporal | 1066.796875 | 1074.046875 / 14 | 1072.046875 / 18 |
| Cmd-21 | Signaller | 256.796875 | 267.046875 / 14 | 265.046875 / 18 |

For comparison, Ops-56 search at Operations commit d22edebd has host top 282.796875px; the drawn “player” text starts at 291.671875px and is 15px high. Its input border box matches that rectangle only with `translateY(-0.625px)`: without the transform the top is 292.296875px. The input has 0px vertical padding, 20.25px line-height, 13.5px Archivo, glyph ascent/descent 10/3px and font bounding ascent/descent 12/3px. That transform is explicitly forbidden here. The comparison was measured by applying the commit's control stylesheet to the Operations generated board; it is not a full Operations fidelity run. The observed Command raster is consistent with different pixel-row snapping at the fractional text origin, but the measurement alone does not prove that this is the only possible cause.

## Design question

| Design question | Evidence |
|---|---|
| How should the five boards be resolved when a visible, editable Chromium input has the exact drawn text left, width, line-height and vertical centre, but its glyph raster is one pixel higher than the drawn span? No transform, fixed positional nudge, hidden input, mask or tolerance is used. | Cmd-13: 2,091 pixels at x=194–905, y=314–327, in “Staff Sergeant”, “SSgt”, “TeamSpeak group” and “Discord role ID”. Cmd-16: 1,114 pixels at x=152–793, y=1493–1508, in “Combat Ready Puma”, “Puma” and “125”. Cmd-17: 2,022 pixels at x=194–951, y=1036–1049, in “Staff Sergeant”, “SSgt”, “15” and “412058932403240971”. Cmd-18: 1,591 pixels at x=194–951, y=1074–1087, in “Corporal”, “Cpl”, “16” and “412058932403240971”. Cmd-21: 362 pixels at x=152–202, y=267–280, in “Signaller”. Each board has zero geometry or style mismatches. For the first text field in each board, thresholding the original and live glyphs above RGB 120 gives respectively 276/334/279/139/158 differing pixels at the same coordinates versus 6/14/7/3/6 when the live glyph is compared one pixel upward; remaining threshold differences include antialiasing. Original, live and red residual-diff PNGs are alongside this report. The raw original images precede pick 8B; the diff compares the pick-corrected original with the live rendering. |
