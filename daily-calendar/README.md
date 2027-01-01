# Daily date-card generator

Generates the dark-themed daily "date card" PNG that gets sent every morning
(JST 04:30) via a scheduled routine, for saving to Photos as a chronological
title card between food photos.

This folder is the durable source of truth. It used to live only in the
session's scratchpad, which gets wiped on every container reset — that's
why the design kept drifting. From now on, always work from this repo copy
and only use the scratchpad for disposable build output (node_modules,
today.png, rendered.html, quote.json, history.json).

## One-time environment setup (needed after every fresh container)

```bash
cd /home/user/pomodoro/daily-calendar
npm install
apt-get update && apt-get install -y libimage-exiftool-perl
```

Fonts are **bundled in the repo** (`fonts/nsjp-var/`): Google Fonts' variable
*Noto Sans JP* (wght 100–900, 124 unicode-range woff2 subsets, SIL OFL 1.1,
loaded via `fonts/nsjp-var/nsjp.css`). No system font install is needed, and
nothing depends on Inter or Noto Sans CJK any more. Do not swap the font:
the reference cards were rendered with exactly this face (the "1" with a
foot serif, the variable-weight 850 numerals).

## Running it

```bash
cd /home/user/pomodoro/daily-calendar
node daily-calendar.js history.json today.png
```

- Reads `quote.json` (`{"text": "...", "author": "..."}`, author may be `""`)
  and `history.json` (`[{"year": 1234, "text": "..."}, ...]`, exactly 3
  items) from the current directory. Write fresh ones before each run.
- Date is always derived from `Date.now() + 9h` (JST), read with UTC
  getters. Override with `TARGET_DATE=YYYY-MM-DD` for testing/backfill.
- Japanese public holidays via `@holiday-jp/holiday_jp`.
- Output is stamped (EXIF + mtime) to JST 04:30:00 of the card's date.

## Verifying against the reference cards (do this after ANY template change)

`reference/2026-12-11.png` … `2026-12-15.png` are the user's own approved
cards (Fri, Sat, Sun, Mon, Tue); `reference/cases.json` holds their exact
quote/history content.

```bash
python3 -I tools/compare_reference.py   # side-by-sides in /tmp/datecard-compare/
```

Current template result: mean pixel diff ≈2.3–2.6 for every date, every
element within ±1–3 px of the reference (1380 px wide), colors exact,
stroke weight within ±1% (`tools/ink_weight.py`).
If a change makes any date worse, it is wrong — the references win.

## Design spec (measured from the reference PNGs, 2026-12-15)

All numbers are CSS px (final PNG = ×2). Everything is absolutely positioned
inside `.card`, so positions do not drift with content.

- **Default output since 2027-01-02 is the `phone` layout**: one 690×1495
  canvas (DSF 2 → 1380×2990, iPhone 19.5:9) used both as the Photos title card
  and as the lock-screen wallpaper. The card below is drawn unchanged at
  `scale(0.9)` (top 317.8px, centered) with no radius/edge; the date block
  (.ym/.dayrow/.bar/.holiday-tag) is further `scale(1.3)` about card-y 238 and
  lifted 45px, stats/history moved down 61px (user asked for a bigger date); its background
  (164° gradient + glow at 640px/33.5px) fills the whole canvas so no border
  shows. Content spans ~29.6%–81.3% of the height → clear of the iOS clock and
  the flashlight/camera buttons even with ~1.1× perspective zoom.
  `CARD_LAYOUT=classic` renders the original card below (the tools use it).
- Classic canvas 690×975, DSF 2 → 1380×1950. Page behind the card:
  `linear-gradient(180deg,#0E1016,#090B0E)`. Card: inset 1.5px top/bottom,
  full width, radius 44px, background
  `linear-gradient(164deg,#232A38 0%,#12151C 63%)` plus gold glow
  `radial-gradient(circle 210px at 640px 33.5px, rgba(240,180,41,.22), transparent)`.
- Font: Noto Sans JP (variable) everywhere.
- Quote: centered, 20.1px, weight 600, **italic**, `#E3E1DD`, top 118.5px.
- Row 1 (centered as a group, baseline-aligned): year 28px/815 `#C98A3A`
  letter-spacing 2.1px; month 55.6px/800 `#F0B429` (margin-left 14.5px);
  EN month 18.3px/800 `#5C6273` letter-spacing 5.6px (margin-left 16.5px).
  Japanese era label (e.g. 令和9年, added 2027-01-01 at the user's request):
  13px/700 `#C98A3A` letter-spacing 1.5px, absolutely positioned and centered
  just above the year (margin-bottom 4px), so nothing else moves. This is the
  one intended difference from `reference/` (diff band ~y528–556 device px).
- Row 2 (centered as a group): day number 191.6px/850 `#F4F2EC`,
  letter-spacing −5.25px, **always ink-white**; weekday kanji 168px/800
  (ink; Sat `#5AA9F2`; Sun/holiday `#F2665F`), margin-left 6px.
- EN weekday (`TUE`): uppercase 15px/700, letter-spacing 3.3px,
  **left-aligned under the kanji box** (not centered), gold by default,
  blue Sat, red Sun/holiday.
- Gold bar: 84×6, radius 3, centered, top 556.5px, always `#F0B429`.
- Stats: top 598.5px, height 103.5px, x 48→642, 1.5px `#262A2F` lines
  (top, bottom, 3 vertical dividers). Labels 15px/600 `#5C6273`
  ("週 / 今年残り / 節気 / 六曜"); values 23px/660 ink, 六曜 value gold.
- History: title "今日の出来事" 16.5px/700 `#5C6273` letter-spacing 3.8px at
  top 733.5px; rows 66px pitch: year 20.5px/740 gold (90px column), text
  19.9px/400 `#DDDCD7`; 1.5px divider between rows only.

## Updating the daily trigger

The scheduled routine (trigger that fires every morning) should copy/read
from this repo folder, not assume a scratchpad copy already exists. If the
trigger prompt still describes "assume `daily/` already has the files",
update it to point here instead.
