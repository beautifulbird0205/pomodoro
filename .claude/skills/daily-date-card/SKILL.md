---
name: daily-date-card
description: Generates the user's dark-themed daily "date card" PNG — a stylish title-card image showing the date, a quote, and 3 historical facts, used as a chronological marker between photos in their iPhone Photos library. Use this whenever the user asks to generate, regenerate, resend, or fix today's (or a specific date's) date card, or mentions "日付カード", "today's card", the daily calendar image, or their morning photo-title-card routine — even if they don't name this skill directly. Also use it when asked to adjust the card's design/layout/colors, since the exact design spec and measurements are bundled here.
---

# Daily date card

Produces one PNG per day: a dark card showing the date (year/month/day,
Japanese weekday, Japanese era-style big numerals), a short uplifting
quote, Japanese calendar info (week number, days left in year, 24
sekki solar term, 六曜), Japanese public holiday detection, and 3 "today
in history" facts. The card gets saved to the user's iPhone Photos as a
visual separator between batches of food/restaurant photos.

Since 2027-01-02 the same single image is also the user's iPhone lock-screen
wallpaper: the default `phone` layout is 1380×2990 (19.5:9), the card design
at 92% with no card edge (its background fills the whole image), placed clear
of the lock-screen clock and buttons. Do not make a separate wallpaper image —
the user asked for one image that serves both. `CARD_LAYOUT=classic` renders
the original 1380×1950 card, which `tools/compare_reference.py` uses.

This skill is self-contained — `scripts/` bundles the generator
(`daily-calendar.js`, `template.html`, `package.json`) so it works in any
session/environment, without needing any particular git repo checked out.
If a `daily-calendar/` copy also exists in a project repo (e.g.
`/home/user/pomodoro/daily-calendar/`), prefer running from there instead
so edits land in git history — this bundled copy is the fallback/portable
version. If the two drift, treat the repo copy as current and update this
skill's bundled copy to match.

## Environment setup (once per fresh container/session)

```bash
cd <this skill's scripts/ dir, or the repo's daily-calendar/ dir>
npm install
apt-get update && apt-get install -y libimage-exiftool-perl
```

The font is bundled (`fonts/nsjp-var/`: Google Fonts variable Noto Sans JP,
SIL OFL 1.1), so no system fonts are needed. `exiftool` stamps the output
PNG's EXIF/mtime to the card's date. Check what is present first
(`which exiftool`, `ls node_modules`) and only install what's missing.

## Operating rules and content log

`scripts/SESSION_DEFINITIONS.md` records every rule the user has settled
(04:30 timestamp kept on purpose, one-line facts/quote, no repeats, caption
wording, Japanese replies), the exact scheduled-task prompt, and the log of
quotes/facts already used. Read it before generating, and append the day's
quote and facts to its log afterwards.

## Generating a card

1. Figure out the correct date. Always derive "today" in **JST**, never
   trust the container's local clock (it runs UTC): `new Date(Date.now() +
   9*60*60*1000)` read with **UTC** getters. For a specific/past/future
   date, set `TARGET_DATE=YYYY-MM-DD` as an env var instead.
2. WebSearch `"<M>月<D>日 今日は何の日 歴史上の出来事"` for that date and
   pick **3 diverse, verifiable facts**, generally preferring
   neutral/positive/culturally-interesting ones over grim ones (disasters,
   deaths) as the lead, when good alternatives exist. Write them to
   `history.json` as `[{"year": 1234, "text": "..."}, ...]`. If this is a
   recurring/daily use of the skill, keep a running list of facts already
   used (e.g. in the project) and avoid repeats.
3. Pick one fresh, uplifting quote — Japanese proverb, or a Japanese
   translation of a well-known quote, or an original line. Never attribute
   a line to a real named person unless you're actually confident they
   said it — use `author: ""` for anonymous/original/uncertain lines.
   Avoid repeating a quote already used recently. Write to `quote.json` as
   `{"text": "...", "author": "..."}`.
4. Run `node daily-calendar.js history.json today.png` from the directory
   containing it. Japanese public holidays, the era, weekday, week
   number, days-left-in-year, 24 sekki term, and 六曜 are all computed
   automatically — don't look any of this up yourself. A holiday
   automatically turns the weekday/kanji/caption red and shows the holiday
   name; no manual handling needed.
5. Verify the console output `Wrote today.png (dated YYYY:MM:DD 04:30:00)`
   matches the intended date before sending — this is the one sanity
   check worth doing every time, since a JST/UTC date mix-up is the most
   common failure mode.
6. Send the PNG to the user (e.g. via `SendUserFile`, `status: "proactive"`
   if unsolicited, `display: "render"`) with a short caption naming the
   date. If this is being sent as a save-to-Photos title card, add one
   line in Japanese: "画像をタップ→共有→『イメージを保存』で写真に保存できます。"

If anything fails partway (network error, WebSearch failure, render
error), don't go silent — say what failed.

## Design spec — the reference PNGs are the spec

`reference/2026-12-11.png` … `2026-12-15.png` (Fri/Sat/Sun/Mon/Tue) are the
user's own approved cards, and `reference/cases.json` has their exact
quote/history text. After a container reset in Dec 2026 the design was
rebuilt from memory and drifted badly (wrong font, colors, positions); the
user was rightly upset. The current `template.html` was re-derived by
pixel-measuring those references and now matches every element within
±1–3 px at 1380 px width with identical colors.

So: **never change `template.html` without running**

```bash
python3 -I tools/compare_reference.py   # side-by-sides → /tmp/datecard-compare/
```

and looking at the side-by-sides. Mean diff should stay ≈2.3–2.6 per date
with diff bands only at text edges, and
`tools/ink_weight.py` should show every element within about ±2% stroke weight. If a change makes any date worse, the
change is wrong. Key facts that were previously gotten wrong:

- Font is Noto Sans JP (variable) everywhere — not Inter, not Noto Sans CJK.
  Weights (variable font): day numerals 850, kanji 800, year 815, month 800,
  DECEMBER 800, quote 600 italic, stat labels 600, stat values 660,
  history years 740, history text 400.
- Quote is *italic*, `#E3E1DD`, centered. Year is `#C98A3A` (not white),
  month `#F0B429`, "DECEMBER" `#5C6273`, history text `#DDDCD7`.
- Row 1 (year / 月 / EN month) and row 2 (day + kanji) are each **centered**
  on the card. The EN weekday caption is **left-aligned under the kanji**.
- Day digits are always white; only the kanji + EN caption turn blue (Sat
  `#5AA9F2`) or red (Sun/holiday `#F2665F`). The gold bar never changes.
- Background is a 164° gradient `#232A38→#12151C` with a gold radial glow
  in the top-right, card radius 44px, 1.5px `#262A2F` divider lines.

Full numeric spec: `scripts/README.md` (same as the repo's
`daily-calendar/README.md`) and the CSS in `template.html`.
