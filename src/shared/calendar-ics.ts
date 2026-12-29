import type { RunningCoachPlan } from "./running-coach.ts";

const WEEKDAY_ORDER = ["月", "火", "水", "木", "金", "土", "日"] as const;
const MAX_LINE_OCTETS = 75;
const UTF8_ENCODER = new TextEncoder();

export interface BuildRunningPlanIcsOptions {
  readonly now?: Date;
  readonly weekStartDate?: Date;
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function formatDateValue(
  year: number,
  monthIndex: number,
  day: number,
): string {
  return `${String(year).padStart(4, "0")}${pad2(monthIndex + 1)}${pad2(day)}`;
}

function formatUtcTimestamp(date: Date): string {
  return `${String(date.getUTCFullYear()).padStart(4, "0")}${pad2(date.getUTCMonth() + 1)}${pad2(date.getUTCDate())}T${pad2(date.getUTCHours())}${pad2(date.getUTCMinutes())}${pad2(date.getUTCSeconds())}Z`;
}

function sanitizeControlChars(raw: string): string {
  let out = "";
  for (const ch of raw) {
    const code = ch.codePointAt(0) ?? 0;
    if (
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f
    ) {
      continue;
    }
    out += ch;
  }
  return out;
}

export function escapeIcsText(raw: string): string {
  return sanitizeControlChars(raw)
    .replace(/\r\n|\r|\n/g, "\n")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function escapeIcsSingleLine(raw: string): string {
  return escapeIcsText(sanitizeControlChars(raw).replace(/\r\n|\r|\n/g, " "));
}

/**
 * Folds an iCalendar content line to <= 75 UTF-8 octets per RFC 5545 §3.1
 * without splitting multi-byte UTF-8 sequences or UTF-16 surrogate pairs.
 */
export function foldIcsLine(line: string): string {
  if (UTF8_ENCODER.encode(line).length <= MAX_LINE_OCTETS) {
    return line;
  }
  const chunks: string[] = [];
  let current = "";
  let currentBytes = 0;

  for (const ch of line) {
    const charBytes = UTF8_ENCODER.encode(ch).length;
    const limit = chunks.length === 0 ? MAX_LINE_OCTETS : MAX_LINE_OCTETS - 1;
    if (current.length > 0 && currentBytes + charBytes > limit) {
      chunks.push(current);
      current = ch;
      currentBytes = charBytes;
    } else {
      current += ch;
      currentBytes += charBytes;
    }
  }
  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks.join("\r\n ");
}

function getLocalDateStart(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Returns today if today is Monday; otherwise returns the upcoming Monday.
 */
export function resolveNextMonday(now: Date): Date {
  const start = getLocalDateStart(now);
  const jsDay = start.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
  const daysUntilMonday = jsDay === 1 ? 0 : (8 - jsDay) % 7;
  return new Date(
    start.getFullYear(),
    start.getMonth(),
    start.getDate() + daysUntilMonday,
  );
}

function resolveDayOffset(dayLabel: string, fallbackIndex: number): number {
  const normalized = dayLabel.trim();
  for (let i = 0; i < WEEKDAY_ORDER.length; i += 1) {
    const kanji = WEEKDAY_ORDER[i];
    if (kanji !== undefined && normalized.startsWith(kanji)) {
      return i;
    }
  }
  return fallbackIndex;
}

function hashUidSeed(value: string): string {
  let hash = 2166136261;
  for (const ch of value) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function addDaysLocal(base: Date, offsetDays: number): Date {
  return new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + offsetDays,
  );
}

export function buildRunningPlanIcsFilename(now: Date = new Date()): string {
  const start = resolveNextMonday(now);
  return `rental-tatchan-running-${formatDateValue(start.getFullYear(), start.getMonth(), start.getDate())}.ics`;
}

/**
 * Builds an RFC 5545 iCalendar string for a RunningCoachPlan using all-day events.
 * Uses only the delivered plan (never the raw request object).
 */
export function buildRunningPlanIcs(
  plan: RunningCoachPlan,
  options: BuildRunningPlanIcsOptions = {},
): string {
  const now = options.now ?? new Date();
  const weekStart = options.weekStartDate
    ? getLocalDateStart(options.weekStartDate)
    : resolveNextMonday(now);
  const dtStamp = formatUtcTimestamp(now);
  const usedOffsets = new Set<number>();

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//rental-tatchan//RunningCoach//JA",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsSingleLine("レンタルたっちゃん 週間メニュー")}`,
  ];

  for (let i = 0; i < plan.weeklyMenu.length; i += 1) {
    const item = plan.weeklyMenu[i];
    if (!item) {
      continue;
    }
    let offset = resolveDayOffset(item.day, i);
    if (usedOffsets.has(offset)) {
      let nextFree = 0;
      while (usedOffsets.has(nextFree)) {
        nextFree += 1;
      }
      offset = nextFree;
    }
    usedOffsets.add(offset);

    const startDate = addDaysLocal(weekStart, offset);
    const endDate = addDaysLocal(startDate, 1);
    const dtStart = formatDateValue(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate(),
    );
    const dtEnd = formatDateValue(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate(),
    );
    const uidHash = hashUidSeed(
      `${dtStart}:${item.day}:${item.title}:${item.detail}`,
    );
    const summary = `[陸上] ${item.title}`;
    const description = [
      `テーマ: ${plan.weeklyTheme}`,
      `目安: ${item.durationHint}`,
      "",
      item.detail,
      "",
      `たっちゃんの一言: ${plan.coachAdvice}`,
      `注意点: ${plan.caution}`,
      "",
      "※ 医療診断ではありません。痛みがある場合は休養・受診を優先してください。",
    ].join("\n");

    lines.push(
      "BEGIN:VEVENT",
      `UID:rc-${dtStart}-${i}-${uidHash}@rental.tatchan.app`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${escapeIcsSingleLine(summary)}`,
      `DESCRIPTION:${escapeIcsText(description)}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT",
    );
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}
