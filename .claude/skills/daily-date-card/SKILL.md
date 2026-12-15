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
apt-get update && apt-get install -y libimage-exiftool-perl fonts-noto-cjk fonts-noto-cjk-extra
```

`fonts-noto-cjk-extra` is required for the correct bold weight — it
provides "Noto Sans CJK JP Black". Without it, Japanese text silently
falls back to a much thinner face. `exiftool` stamps the output PNG's
EXIF/mtime to the card's date. `Inter` (used for the big day number, year,
EN weekday caption, EN month name, history years) is normally preinstalled
in this environment's base image — check `fc-list | grep -i inter` if
Latin text looks wrong.

Check both are present before running (`which exiftool`, `ls node_modules`)
and only reinstall what's missing — don't blindly reinstall every time.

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

## Design spec (measured, not guessed — read before changing anything)

This design was reverse-engineered by pixel-measuring 5 reference card
screenshots on 2026-12-15, after an earlier rebuild-from-memory drifted
visibly from the original. Treat these as load-bearing facts, not
stylistic defaults to tweak freely:

- Canvas: Playwright viewport **690×975 CSS px, deviceScaleFactor 2** →
  final PNG **1380×1950**. This exact ratio and these exact final pixel
  dimensions matched all 5 independently-provided references.
- Colors (hex): background `#12151C` · ink/default text `#F4F2EC` · sub
  (labels, "DECEMBER"-style caption, gray text) `#5C6273` · accent (gold)
  `#F0B429` · Saturday `#5AA9F2` · Sunday & holiday `#F2665F` · divider
  lines `#262A2F`. Subtle warm glow top-right only:
  `radial-gradient(circle at 92% 2%, rgba(240,180,41,0.15), transparent 26%)`
  — keep it subtle; a stronger version visibly washes out the top of the
  card.
- The quote line sits in a **fixed-height box** (90px) so a longer/shorter
  quote never shifts anything below it.
- The "2026 / 12月 / DECEMBER" row and the big day-number row share an
  unusually large **left indent (160px)** — noticeably more than the 48px
  side padding used by the stats row and history list. Confirmed across
  all 5 references regardless of day/kanji content, so it's intentional.
- The big day number + weekday kanji are **left-aligned as a group** (not
  centered) — the left edge stayed constant across different digit/kanji
  widths while the right edge varied with content.
- Weekday kanji must be rendered **larger** than the day number
  (`weekday-kanji` 142px vs `day-num` 163px in the 690-wide canvas)
  because Noto Sans CJK glyphs fill much more of their em-box than Inter's
  Latin digits do — matching font-size to font-size looks visibly
  mismatched; match visual weight instead.
- The small EN weekday caption (`TUE`/`WED`/etc.) and its underline bar
  are **centered on the full card width**, not aligned to the big digit's
  own bounding box.
- EN weekday caption color: **gold by default**, blue on Saturday, red on
  Sunday/holiday. The underline bar beneath it is **always gold**
  regardless of day type — confirmed on both Saturday and Sunday
  references, where only the kanji/caption changed color and the bar
  didn't.
- The day number itself is always ink-white; only the weekday kanji (and
  the EN caption/holiday tag) take the sun/sat color.
- Stats row: 4 equal columns with vertical divider lines, same 48px side
  padding as the history list. Label is "週" (not "週番号"); the
  days-remaining value is phrased "あと{N}日" (not just "{N}日").
- History items: a divider line **between** items only — none above the
  first item or below the last one.

If the user reports the design looks off, don't guess-and-check from
memory — ask for a current reference screenshot and pixel-measure it the
same way (crop regions, scan for ink-vs-background bands/columns, sample
exact RGB at glyph centers) rather than eyeballing proportions, since
eyeballing is what caused the drift in the first place.
