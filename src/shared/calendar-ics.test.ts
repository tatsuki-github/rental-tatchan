import { describe, expect, it } from "vitest";
import {
  buildRunningPlanIcs,
  buildRunningPlanIcsFilename,
  escapeIcsText,
  foldIcsLine,
  resolveNextMonday,
} from "./calendar-ics.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type RunningCoachPlan,
  buildRuleBasedRunningPlan,
} from "./running-coach.ts";

function unfoldIcs(raw: string): string[] {
  return raw
    .replace(/\r\n /g, "")
    .split("\r\n")
    .filter((line) => line.length > 0);
}

describe("calendar-ics (RFC 5545 running plan exporter)", () => {
  it("resolves next Monday accurately (same day when Monday, upcoming Monday otherwise)", () => {
    const monday = new Date(2026, 11, 28, 12, 0, 0); // 2026-12-28 Mon
    expect(resolveNextMonday(monday)).toEqual(new Date(2026, 11, 28));

    const tuesday = new Date(2026, 11, 29, 9, 0, 0); // 2026-12-29 Tue
    expect(resolveNextMonday(tuesday)).toEqual(new Date(2027, 0, 4)); // crosses year boundary

    const sunday = new Date(2026, 11, 27, 23, 59, 0); // 2026-12-27 Sun
    expect(resolveNextMonday(sunday)).toEqual(new Date(2026, 11, 28));
  });

  it("escapes RFC 5545 delimiters, normalizes newlines, and strips control characters", () => {
    expect(escapeIcsText("a\\b;c,d\r\ne\nf\u0000\u0007")).toBe(
      "a\\\\b\\;c\\,d\\ne\\nf",
    );
  });

  it("folds UTF-8 lines to <= 75 octets without corrupting multi-byte Japanese characters", () => {
    const input = `DESCRIPTION:${"日本語の練習メニューとアドバイスです。🏃".repeat(10)}`;
    const folded = foldIcsLine(input);
    const segments = folded.split("\r\n");
    const encoder = new TextEncoder();

    for (const segment of segments) {
      expect(encoder.encode(segment).length).toBeLessThanOrEqual(75);
    }
    expect(folded.replace(/\r\n /g, "")).toBe(input);
  });

  it("builds a valid 7-event CRLF calendar with exclusive DTEND and year-rollover dates", () => {
    const plan = buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST);
    const now = new Date("2026-12-29T02:00:00.000Z"); // Tue -> next Mon 2027-01-04
    const ics = buildRunningPlanIcs(plan, {
      now,
      weekStartDate: new Date(2026, 11, 28), // Mon 2026-12-28 -> crosses 2027-01-01
    });

    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics).not.toMatch(/(?<!\r)\n/);
    expect(ics).not.toMatch(/\r(?!\n)/);

    const lines = unfoldIcs(ics);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines.at(-1)).toBe("END:VCALENDAR");
    expect(lines.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(7);
    expect(lines.filter((line) => line === "END:VEVENT")).toHaveLength(7);
    expect(lines).toContain("DTSTART;VALUE=DATE:20261228");
    expect(lines).toContain("DTEND;VALUE=DATE:20261229");
    expect(lines).toContain("DTSTART;VALUE=DATE:20270103");
    expect(lines).toContain("DTEND;VALUE=DATE:20270104");
    expect(lines).toContain("DTSTAMP:20261229T020000Z");

    const uids = lines.filter((line) => line.startsWith("UID:"));
    expect(new Set(uids).size).toBe(7);

    expect(buildRunningPlanIcsFilename(new Date(2026, 11, 29))).toBe(
      "rental-tatchan-running-20270104.ics",
    );
  });

  it("handles irregular/duplicate day labels and embedded CRLF injection safely", () => {
    const base = buildRuleBasedRunningPlan(DEFAULT_RUNNING_COACH_REQUEST);
    const maliciousPlan: RunningCoachPlan = {
      ...base,
      weeklyMenu: base.weeklyMenu.map((item, idx) => ({
        ...item,
        day: idx < 2 ? "月曜日" : "DayX",
        title: "Jog\r\nBEGIN:VALARM\r\nTRIGGER:-PT1M\r\nEND:VALARM",
      })),
    };

    const ics = buildRunningPlanIcs(maliciousPlan, {
      now: new Date("2026-12-28T00:00:00.000Z"),
      weekStartDate: new Date(2026, 11, 28),
    });
    const lines = unfoldIcs(ics);

    // Embedded CRLF cannot inject a real VALARM component line.
    expect(lines.some((line) => line === "BEGIN:VALARM")).toBe(false);
    const starts = lines.filter((line) =>
      line.startsWith("DTSTART;VALUE=DATE:"),
    );
    expect(new Set(starts).size).toBe(7);

    // Literal backslash-n in SUMMARY must stay escaped (not turn into invalid "\ ").
    const winPathPlan: RunningCoachPlan = {
      ...base,
      weeklyMenu: base.weeklyMenu.map((item, idx) =>
        idx === 0
          ? { ...item, title: "C:\\new\r\u000b\u000c\u007fplan" }
          : { ...item, day: `${idx + 1}日目` },
      ),
    };
    const winLines = unfoldIcs(
      buildRunningPlanIcs(winPathPlan, {
        now: new Date("2028-02-28T00:00:00.000Z"),
        weekStartDate: new Date(2028, 1, 28), // leap year Mon 2028-02-28
      }),
    );
    expect(winLines).toContain("SUMMARY:[陸上] C:\\\\new plan");
    expect(winLines).toContain("DTSTART;VALUE=DATE:20280229");
    expect(winLines).toContain("DTEND;VALUE=DATE:20280301");

    // Emoji surrogate pair right at byte 74/75 boundary must stay intact.
    const boundaryLine = `${"a".repeat(74)}🏃rest`;
    const foldedBoundary = foldIcsLine(boundaryLine);
    expect(foldedBoundary.split("\r\n")[0]).toBe("a".repeat(74));
    expect(foldedBoundary.replace(/\r\n /g, "")).toBe(boundaryLine);
  });
});
