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
apt-get update && apt-get install -y libimage-exiftool-perl fonts-noto-cjk fonts-noto-cjk-extra
```

`fonts-noto-cjk-extra` is required — it provides "Noto Sans CJK JP Black",
which the big date numeral/kanji and several accent labels depend on for
the correct bold weight. Without it, Japanese text silently falls back to a
much thinner face and the card looks visibly "off".

`Inter` (used for Latin digits/letters: year, big day number, EN weekday
caption, EN month name, history years) is pre-installed in this
environment's base image. If it's ever missing, `fc-list | grep -i inter`
will show nothing — install via the distro's fonts-inter package if needed.

## Running it

```bash
cd /home/user/pomodoro/daily-calendar
node daily-calendar.js history.json today.png
```

- Reads `quote.json` (`{"text": "...", "author": "..."}`, author may be `""`)
  and `history.json` (`[{"year": 1234, "text": "..."}, ...]`, exactly 3
  items) from the current directory. Write fresh ones before each run —
  see the daily routine prompt for how facts/quotes are picked.
- Date is always derived from `Date.now() + 9h` (JST), read with UTC
  getters — never trust local Date getters, since the container clock is
  UTC. Override with `TARGET_DATE=YYYY-MM-DD` env var for testing/backfill.
- Japanese public holidays are detected automatically via
  `@holiday-jp/holiday_jp` — no manual handling needed.
- Output `today.png` is stamped (EXIF + file mtime) to JST 04:30:00 of the
  card's date.

## Design spec (reverse-engineered by pixel-measuring 5 reference cards
   on 2026-12-15 — do not casually "fix" these, they were measured, not guessed)

- Canvas: Playwright viewport **690×975 CSS px, deviceScaleFactor 2** →
  final PNG is exactly **1380×1950**. This exact ratio (and these exact
  final pixel dimensions) matched 5 independently-provided reference
  screenshots, so treat it as fixed.
- Colors (hex, measured from reference pixels):
  - background: `#12151C`
  - ink (default text/big digits): `#F4F2EC`
  - sub (labels, "DECEMBER" caption, divider-adjacent gray text): `#5C6273`
  - accent (gold): `#F0B429`
  - Saturday: `#5AA9F2`　/ Sunday & holiday: `#F2665F`
  - divider lines: `#262A2F`
  - subtle warm glow: `radial-gradient(circle at 92% 2%, rgba(240,180,41,0.15), transparent 26%)` top-right corner only — keep it subtle, an earlier too-strong version visibly washed out the top of the card.
- Layout quirks that are easy to get wrong:
  - The quote line sits in a **fixed-height box** (90px) at the top so a
    longer/shorter quote never shifts anything below it.
  - The "2026 / 12月 / DECEMBER" row and the big day-number row share an
    unusually large **left indent (160px)** — noticeably more than the
    48px side padding used by the stats row and history list. This was
    confirmed across all 5 reference samples regardless of digit content,
    so it's intentional, not a measurement artifact.
  - The big day number and weekday kanji are **left-aligned** as a group
    (not centered) — confirmed because the left edge stayed constant
    across different day/kanji widths while the right edge varied.
  - Weekday kanji needs to be rendered noticeably **larger** than the day
    number (`weekday-kanji` 142px vs `day-num` 163px) because Noto Sans
    CJK glyphs fill much more of their em-box than Inter's Latin digits do
    — same visual weight needs a smaller font-size for Latin, larger for
    CJK. Don't naively match font-size to font-size.
  - The small EN weekday caption (`TUE`/`WED`/etc.) and its underline bar
    are **centered on the full card width**, not aligned to the big
    digit's own bounding box.
  - EN weekday caption color: **gold by default**, blue on Saturday, red on
    Sunday/holiday. The underline bar underneath it is **always gold**,
    regardless of day type (confirmed on both a Saturday and Sunday
    reference sample — only the kanji and caption change color, the bar
    never does).
  - Day number itself is always ink-white; only the weekday kanji (and the
    EN caption/holiday tag) take the sun/sat color.
  - Stats row: 4 equal columns with vertical divider lines, spanning the
    same 48px side padding as the history list below it. Label "週" (not
    "週番号"), "今年残り" value is phrased "あと{N}日" (not just "{N}日").
  - History items: divider line **between** items only — no divider above
    the first item or below the last one.

## Updating the daily trigger

The scheduled routine (trigger that fires every morning) should copy/read
from this repo folder, not assume a scratchpad copy already exists. If the
trigger prompt still describes "assume `daily/` already has the files",
update it to point here instead.
