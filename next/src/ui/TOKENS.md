# Tokens

Values come from the pick matrix or from the dominant declaration in the 379 board style blocks. A pick wins when it names the value. Where a pick names a role but not a hex, the dominant board value is used and the conflict is listed at the end.

| Token | Value | Source |
|---|---|---|
| `--bg` | `#0c0b09` | dominant page background, 1566 declarations |
| `--bg-hero` | `#100e0b` | dominant on Home hero boards |
| `--panel` | `#1a1814` | dominant panel fill, 1805 declarations |
| `--text` | `#f5f0e6` | dominant text, 20386 declarations |
| `--dust` | `#c9bfab` | dominant secondary text, 25099 declarations; pick 9 focus ring |
| `--quiet` | `#a39880` | pick 5C |
| `--brass` | `#e0c27a` | pick 1C section labels; 4933 declarations |
| `--gold` | `#fec400` | pick 1C main action and selected nav; 12191 declarations |
| `--on-gold` | `#16120a` | dominant text on gold, 3272 declarations |
| `--pending` | `#e8a33d` | action-needed on Home boards; 124 declarations |
| `--amber` | `#e8b540` | dominant amber-family hex excluding gold, 359 declarations |
| `--ok` | `#8fb08a` | dominant green, 427 declarations |
| `--ok-strong` | `#6fb87a` | funding bar when the target is reached, Home-14 |
| `--danger` | `#c94a40` | dominant red, 375 declarations; pick 4C role |
| `--live` | `#e5484d` | Home live-op marker |
| `--hairline` | `rgba(255, 240, 210, 0.1)` | dominant hairline, 6010 declarations |
| `--line` | `rgba(255, 240, 210, 0.14)` | dominant panel border, 3393 declarations |
| `--line-strong` | `rgba(255, 240, 210, 0.45)` | quiet button border on Home |
| `--fill-quiet` | `rgba(255, 255, 255, 0.06)` | quiet button fill, 1207 declarations |
| `--fill-soft` | `rgba(255, 240, 210, 0.04)` | dominant soft fill, 1219 declarations |
| `--font` | `Archivo, sans-serif` | pick 6B |
| `--mono` | `JetBrains Mono, monospace` | pick 6B |
| `--text-size` | `14px` | dominant font-size, 14485 declarations |
| `--section-size` | `13px` | pick 6B |
| `--section-track` | `0.04em` | pick 6B tight tracking; dominant tracking, 2549 declarations |
| `--nav-size` | `12px` | pick 6B nav labels |
| `--rail-size` | `11px` | pick 6B side-nav exception |
| `--title-size` | `32px` | pick 7C |
| `--button-height` | `36px` | pick 8B |
| `--hero-button-height` | `42px` | pick 8B |
| `--radius` | `6px` | dominant radius, 8318 declarations |
| `--radius-link` | `2px` | pick 9 squarer ring on links, selects and tabs |
| `--space-2` … `--space-24` | `2, 4, 6, 8, 10, 12, 14, 16, 20, 24px` | dominant gap and padding steps |
| `--shadow-ring` | `inset 0 0 0 1px rgba(255, 240, 210, 0.22)` | dominant shadow, 1745 declarations |
| `--shadow-overlay` | `0 0 0 1px rgba(255, 240, 210, 0.14), 0 24px 60px rgba(0, 0, 0, 0.6)` | dominant outer shadow, 260 declarations |
| `--motion-in` | `240ms` | pick 165-1A |
| `--motion-out` | `140ms` | pick 165-1A |
| `--motion-rise` | `8px` | pick 165-1A |
| `--motion-press` | `120ms` | pick 165-Rules |
| `--motion-state` | `200ms` | pick 165-Rules |
| `--motion-fade` | `150ms` | uksf.css reduced-motion `transition-duration`, line 694. Pick 165-Rules names a short fade and not the duration |
| `--bp-phone` | `640px` | owner decision |
| `--bp-tablet` | `1024px` | owner decision |
| `--bp-desktop` | `1280px` | owner decision |
| `--list-width` | `300px` | pick 165-8B |

## Not decided

- Pick 1C says pending is amber and does not name the hex. `--pending` is the Home action-needed colour. `--amber` is the dominant other amber. They are not the same.
- Pick 2B names one status ramp and does not name the steps. `--ok`, `--danger` and `--amber` are the dominant greens, reds and ambers.
- Pick 165-Rules says a reduced-motion change is a short fade and does not name that duration. The board stylesheet sets it to 150ms, so `--motion-fade` is 150ms.

## Measured on Home boards

| Token | Value | Source |
|---|---|---|
| `--pending` | `#e8a33d` | action-needed icon, Home-1. Not the same as `--amber` `#e8b540` |
| `--ok` | `#8fb08a` | side-op week marker and approved state |
| `--train` | `#8aa4c0` | training week marker, Home-1 Wednesday |
| `--danger` | `#c94a40` | destructive button fill, Home-4 menu styles |
| `--live` | `#e5484d` | live-op marker, Home-9 |
| `--gold` | `#fec400` | main-op week marker and primary action |
| `--menu` | `#1d1a15` | profile menu panel, Home-4 |
| `--faint` | `#8f877a` | notification time and menu email, Home-2 and Home-4 |
| `--impersonate` | `#4caf50` | viewing-as avatar ring, Home-6 |
| `--page-size` | `15px` | Home page font-size |
| `--late` | `#e0b43c` | LOA late tag, Home-5 |
| `--approved` | `#7cc58a` | LOA approved bar, Home-5. Not the same as `--ok` |
| `--rejected` | `#ff8a7d` | LOA rejected and emergency tag, Home-5 |
| `--alert` | `#ef6b5f` | Recruitment processing over 10 days, rejected outcome, Rec-1 |
| `--goldenrod` | `#e0b040` | Recruitment processing over 5 days, discharged outcome, Rec-1 |
| `--panel-2` | `#211e19` | LOA gantt sticky column, Home-5 |
| `--error-line` | `#e57373` | LOA invalid field outline, Home-5 |
| `--canvas` | `#121212` | Home-5 page background. The original `background:1` is invalid, so the pinned Chromium paints `rgb(18, 18, 18)` |
| `--fill-faint` | `rgba(255, 240, 210, 0.03)` | Home gallery footer wash |
| `--fill-ghost` | `rgba(255, 255, 255, 0.02)` | Home stat tile fill |
| `--fill-shade` | `rgba(0, 0, 0, 0.35)` | Home timezone chip |
| `--gold-ring` | `rgba(254, 196, 0, 0.6)` | Home avatar ring |
| `--gold-chip` | `rgba(254, 196, 0, 0.55)` | Home role chip border |
| `--gold-step` | `rgba(254, 196, 0, 0.5)` | Home application step border |
| `--gold-glow` | `rgba(254, 196, 0, 0.18)` | Home application step glow |
| `--pending-line` | `rgba(232, 163, 61, 0.55)` | Home due tag border |
| `--live-wash` | `rgba(229, 72, 77, 0.12)` | Home live banner fill |
| `--live-line` | `rgba(229, 72, 77, 0.45)` | Home live banner border |
| `--live-glow` | `rgba(229, 72, 77, 0.22)` | Home live dot glow |
| `--avatar` | `#2c2820` | Home avatar stack fill |
| `--discord` | `#232634` | Home Discord avatar fill |
| `--discord-text` | `#c9ccff` | Home Discord avatar text |
| `--presence` | `#3ba55d` | Home Discord presence dot |
| `--icon` | `Material Icons` | icon font |
- Pick 4C names a red outline and a filled red confirmation and does not name the red. `--danger` is the dominant red.
