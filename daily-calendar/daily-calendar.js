const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { chromium } = require('playwright');
const { Solar } = require('lunar-javascript');
const JpHoliday = require('@holiday-jp/holiday_jp');

const WEEKDAY_JP = ['日', '月', '火', '水', '木', '金', '土'];
const WEEKDAY_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

function jstNow() {
  if (process.env.TARGET_DATE) {
    const [y, m, d] = process.env.TARGET_DATE.split('-').map(Number);
    return { y, m, d };
  }
  const t = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

function dayOfWeek(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

function isoWeek(y, m, d) {
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const diff = date - firstThursday;
  return 1 + Math.round(diff / (7 * 24 * 60 * 60 * 1000));
}

function dayOfYear(y, m, d) {
  const start = Date.UTC(y, 0, 1);
  const cur = Date.UTC(y, m - 1, d);
  return Math.floor((cur - start) / 86400000) + 1;
}

function isLeap(y) {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

function daysInYear(y) {
  return isLeap(y) ? 366 : 365;
}

const SEKKI = [
  [1, 5, '小寒'], [1, 20, '大寒'], [2, 4, '立春'], [2, 19, '雨水'],
  [3, 5, '啓蟄'], [3, 20, '春分'], [4, 4, '清明'], [4, 20, '穀雨'],
  [5, 5, '立夏'], [5, 21, '小満'], [6, 5, '芒種'], [6, 21, '夏至'],
  [7, 7, '小暑'], [7, 22, '大暑'], [8, 7, '立秋'], [8, 23, '処暑'],
  [9, 7, '白露'], [9, 23, '秋分'], [10, 8, '寒露'], [10, 23, '霜降'],
  [11, 7, '立冬'], [11, 22, '小雪'], [12, 7, '大雪'], [12, 22, '冬至'],
];

function currentSekki(m, d) {
  let result = '冬至';
  for (const [sm, sd, name] of SEKKI) {
    if (sm < m || (sm === m && sd <= d)) {
      result = name;
    } else if (sm > m) {
      break;
    }
  }
  return result;
}

// 和暦 (era name + year) for the small label above the western year.
function wareki(y, m, d) {
  const n = y * 10000 + m * 100 + d;
  const eras = [[20190501, 2019, '令和'], [19890108, 1989, '平成'], [19261225, 1926, '昭和']];
  for (const [start, base, name] of eras) {
    if (n >= start) { const k = y - base + 1; return `${name}${k === 1 ? '元' : k}年`; }
  }
  return '';
}

function jpHolidayName(y, m, d) {
  const start = new Date(y, m - 1, d);
  const end = new Date(y, m - 1, d);
  const holidays = JpHoliday.between(start, end);
  if (holidays && holidays.length > 0) {
    return holidays[0].name;
  }
  return null;
}

function rokuyo(y, m, d) {
  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();
  return lunar.getJieQi ? lunar.getJieQi() : (lunar.getYi ? '' : '');
}

function rokuyoName(y, m, d) {
  const solar = Solar.fromYmd(y, m, d);
  const lunar = solar.getLunar();
  const lm = lunar.getMonth();
  const ld = lunar.getDay();
  const names = ['先勝', '友引', '先負', '仏滅', '大安', '赤口'];
  const idx = (Math.abs(lm) + ld - 2) % 6;
  return names[(idx + 6) % 6];
}

function main() {
  const historyPath = process.argv[2] || 'history.json';
  const outPath = process.argv[3] || 'today.png';

  const { y, m, d } = jstNow();
  const dow = dayOfWeek(y, m, d);
  const weekdayJp = WEEKDAY_JP[dow];
  const weekdayEn = WEEKDAY_EN[dow];
  const holidayName = jpHolidayName(y, m, d);

  let weekdayClass = 'ink';
  let weekdayEnClass = '';
  if (holidayName) {
    weekdayClass = 'holiday';
    weekdayEnClass = 'holiday';
  } else if (dow === 0) {
    weekdayClass = 'sun';
    weekdayEnClass = 'sun';
  } else if (dow === 6) {
    weekdayClass = 'sat';
    weekdayEnClass = 'sat';
  }

  const holidayTagHtml = holidayName ? `<div class="holiday-tag">${holidayName}</div>` : '';

  const weekNo = isoWeek(y, m, d);
  const doy = dayOfYear(y, m, d);
  const totalDays = daysInYear(y);
  const daysLeft = totalDays - doy;
  const sekki = currentSekki(m, d);
  const rk = rokuyoName(y, m, d);

  let quote = { text: '', author: '' };
  const quotePath = path.join(__dirname, 'quote.json');
  if (fs.existsSync(quotePath)) {
    try {
      quote = JSON.parse(fs.readFileSync(quotePath, 'utf8'));
    } catch (e) {
      quote = { text: '今日も一日、自分らしく。', author: '' };
    }
  }

  let historyItems = [];
  const historyFullPath = path.isAbsolute(historyPath) ? historyPath : path.join(process.cwd(), historyPath);
  if (fs.existsSync(historyFullPath)) {
    try {
      historyItems = JSON.parse(fs.readFileSync(historyFullPath, 'utf8'));
    } catch (e) {
      historyItems = [];
    }
  }

  const historyHtml = historyItems.map(item =>
    `<div class="history-item"><span class="history-year">${item.year}</span><span>${item.text}</span></div>`
  ).join('\n');

  const quoteAuthorHtml = quote.author ? `<div class="quote-author">${quote.author}</div>` : '';

  const templatePath = path.join(__dirname, 'template.html');
  let html = fs.readFileSync(templatePath, 'utf8');

  html = html
    .replace(/{{YEAR}}/g, String(y))
    .replace(/{{WAREKI}}/g, wareki(y, m, d))
    .replace(/{{MONTH_EN}}/g, MONTH_EN[m - 1])
    .replace(/{{MONTH}}/g, String(m))
    .replace(/{{DAY}}/g, String(d))
    .replace(/{{WEEKDAY_JP}}/g, weekdayJp)
    .replace(/{{WEEKDAY_EN}}/g, weekdayEn)
    .replace(/{{WEEKDAY_EN_CLASS}}/g, weekdayEnClass)
    .replace(/{{WEEKDAY_CLASS_OR_INK}}/g, weekdayClass)
    .replace('{{HOLIDAY_TAG}}', holidayTagHtml)
    .replace('{{QUOTE_TEXT}}', quote.text || '')
    .replace('{{QUOTE_AUTHOR_HTML}}', quoteAuthorHtml)
    .replace(/{{WEEK_NO}}/g, String(weekNo))
    .replace(/{{DAYS_LEFT}}/g, String(daysLeft))
    .replace(/{{SEKKI}}/g, sekki)
    .replace(/{{ROKUYO}}/g, rk)
    .replace('{{HISTORY_ITEMS}}', historyHtml);

  // 'phone' (default): one tall image for Photos + lock screen. 'classic': original 690x975 card (reference checks).
  const layout = process.env.CARD_LAYOUT === 'classic' ? 'classic' : 'phone';
  html = html.replace(/{{LAYOUT}}/g, layout);

  const renderedPath = path.join(__dirname, 'rendered.html');
  fs.writeFileSync(renderedPath, html, 'utf8');

  (async () => {
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM || '/opt/pw-browsers/chromium';
    let browser;
    try {
      browser = await chromium.launch({ executablePath, headless: true });
    } catch (e) {
      browser = await chromium.launch({ headless: true });
    }
    const page = await browser.newPage({ viewport: { width: 690, height: layout === 'classic' ? 975 : 1495 }, deviceScaleFactor: 2 });
    await page.goto('file://' + renderedPath);
    await page.evaluate(() => document.fonts.ready);
    const wrapped = await page.evaluate(() => [...document.querySelectorAll('.history-item span:last-child')]
      .filter(e => e.getClientRects().length > 1 || e.getBoundingClientRect().height > 40).map(e => e.textContent));
    if (wrapped.length) console.warn('WARNING: history text wraps to 2 lines (shorten to ~24 full-width chars): ' + wrapped.join(' / '));
    const quoteH = await page.evaluate(() => document.querySelector('.quote-text').getBoundingClientRect().height);
    if (quoteH > 40) console.warn('WARNING: quote wraps to 2 lines (shorten to ~28 full-width chars)');
    const stage = await page.$('.stage');
    const outFullPath = path.isAbsolute(outPath) ? outPath : path.join(process.cwd(), outPath);
    await stage.screenshot({ path: outFullPath });
    await browser.close();

    const stampStr = `${y}:${String(m).padStart(2, '0')}:${String(d).padStart(2, '0')} 04:30:00`;
    try {
      execSync(`exiftool -AllDates="${stampStr}" -overwrite_original "${outFullPath}"`, { stdio: 'ignore' });
    } catch (e) {
      // exiftool not available; skip EXIF stamping
    }

    const utcMs = Date.UTC(y, m - 1, d, 4 - 9, 30, 0);
    const touchDate = new Date(utcMs);
    const touchStr = touchDate.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '');
    try {
      execSync(`touch -t ${touchStr.slice(0, 8)}${touchStr.slice(9, 13)}.${touchStr.slice(13, 15)} "${outFullPath}"`, { stdio: 'ignore' });
    } catch (e) {
      // touch stamping best-effort
    }

    console.log(`Wrote ${outPath} (dated ${stampStr})`);
  })();
}

main();
