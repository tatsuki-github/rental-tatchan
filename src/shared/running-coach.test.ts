import { describe, expect, it } from "vitest";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  MAX_NOTE_LENGTH,
  type RunningCoachRequest,
  buildRuleBasedRunningPlan,
  estimatePaceGuide,
  formatPlanAsText,
  isRunningCoachPlan,
  validateRunningCoachRequest,
} from "./running-coach.ts";

describe("running-coach domain", () => {
  it("validates a valid request and trims text fields", () => {
    const result = validateRunningCoachRequest({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      currentLevel: "  10km 40分切り目標  ",
      note: "  少しふくらはぎに張りあり  ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.currentLevel).toBe("10km 40分切り目標");
      expect(result.data.note).toBe("少しふくらはぎに張りあり");
    }
  });

  it("rejects empty currentLevel, out-of-range sessions, and overly long notes", () => {
    const result = validateRunningCoachRequest({
      runnerCategory: "citizen",
      targetDistance: "10km",
      currentLevel: "   ",
      weeklySessions: 7,
      fatigueLevel: "moderate",
      note: "a".repeat(MAX_NOTE_LENGTH + 1),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("removes quality workouts when fatigueLevel is high", () => {
    const input: RunningCoachRequest = {
      ...DEFAULT_RUNNING_COACH_REQUEST,
      weeklySessions: 5,
      fatigueLevel: "high",
    };

    const plan = buildRuleBasedRunningPlan(input);

    expect(isRunningCoachPlan(plan)).toBe(true);
    expect(plan.weeklyMenu).toHaveLength(7);
    expect(plan.weeklyMenu.some((day) => day.intensity === "quality")).toBe(
      false,
    );
  });

  it("matches the requested number of active training days", () => {
    for (const sessions of [2, 3, 4, 5, 6]) {
      const plan = buildRuleBasedRunningPlan({
        ...DEFAULT_RUNNING_COACH_REQUEST,
        weeklySessions: sessions,
      });

      const activeDays = plan.weeklyMenu.filter(
        (day) => day.intensity !== "rest",
      );
      expect(activeDays).toHaveLength(sessions);
    }
  });

  it("reflects middle school growth caution and formats copyable text", () => {
    const input: RunningCoachRequest = {
      runnerCategory: "middle_school",
      targetDistance: "3000m",
      currentLevel: "3000m 10分30秒",
      weeklySessions: 4,
      fatigueLevel: "low",
      note: "駅伝に向けて楽しく続けたい",
    };

    const plan = buildRuleBasedRunningPlan(input);
    const text = formatPlanAsText(input, plan);

    expect(plan.caution).toContain("成長期");
    expect(plan.coachAdvice).toContain("駅伝に向けて楽しく続けたい");
    expect(text).toContain("【レンタルたっちゃん｜陸上コーチ週間メニュー】");
    expect(text).toContain("3000m");
  });

  it("estimates pace guide from time/pace strings and falls back calmly when unknown", () => {
    const known10k = estimatePaceGuide("10km 42分くらい", "10km");
    expect(known10k).toContain("ジョグ");
    expect(known10k).toContain("ロングラン");
    expect(known10k).toContain("1000m");
    expect(known10k).toContain("400m");
    expect(known10k).toContain("/km");

    const range10k = estimatePaceGuide("10km 42〜48分", "10km");
    expect(range10k).toContain("/km");

    const directPace = estimatePaceGuide("キロ5分00秒でジョグ", "half");
    expect(directPace).toContain("5:55");

    const unknown = estimatePaceGuide("わからない・おまかせ", "10km");
    expect(unknown).toContain("会話できる余裕ペース");
  });

  it("adapts menu to race_week taper, discomfortArea safety, short_time cap, and high_school profile", () => {
    const taper = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      raceTimeline: "race_week",
      fatigueLevel: "low",
    });
    expect(taper.weeklyTheme).toContain("レース週");
    expect(taper.weeklyMenu.some((d) => d.intensity === "quality")).toBe(false);
    expect(taper.weeklyMenu[6]?.title).toContain("レース");

    const shinPain = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      fatigueLevel: "low",
      discomfortArea: "shin",
    });
    expect(shinPain.weeklyMenu.some((d) => d.intensity === "quality")).toBe(
      false,
    );
    expect(shinPain.caution).toContain("すね");
    expect(shinPain.weeklyMenu[1]?.detail).toContain("芝生");

    const shortPlan = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      trainingEnv: "short_time",
      fatigueLevel: "moderate",
    });
    const activeShort = shortPlan.weeklyMenu.filter(
      (d) => d.intensity !== "rest",
    );
    for (const day of activeShort) {
      expect(day.durationHint).toMatch(/20|25|30/);
    }

    const hs = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      runnerCategory: "high_school",
      targetDistance: "3000m",
      fatigueLevel: "moderate",
      qualitySessionsPerWeek: 2,
      qualityMix: "both_fast_slow",
    });
    const qualityHs = hs.weeklyMenu.find((d) => d.intensity === "quality");
    expect(qualityHs?.title).toContain("45-15");
    const steadyHs = hs.weeklyMenu.find((d) => d.intensity === "steady");
    expect(steadyHs?.title).toMatch(/2000m|変化走|ロング/);

    const invalid = validateRunningCoachRequest({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      raceTimeline: "next_decade",
      discomfortArea: "hair",
      trainingEnv: "mars",
      focusChallenge: "telepathy",
      weeklyMileage: "1000km",
      seasonBest: "a".repeat(65),
      qualitySessionsPerWeek: 4,
      qualityMix: "all_out",
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.errors.length).toBeGreaterThanOrEqual(8);
    }
  });

  it("prioritizes seasonBest in pace guide and scales easy duration by weeklyMileage", () => {
    const withBest = estimatePaceGuide("わからない", "10km", "10km 38分00秒");
    expect(withBest).toContain("シーズンベスト基準");
    expect(withBest).toContain("4:43");

    const lowVolume = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      weeklyMileage: "under_20",
      fatigueLevel: "moderate",
    });
    const highVolume = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      weeklyMileage: "60_to_90",
      fatigueLevel: "moderate",
    });
    const lowEasy = lowVolume.weeklyMenu.find((d) => d.intensity === "easy");
    const highEasy = highVolume.weeklyMenu.find((d) => d.intensity === "easy");
    expect(lowEasy?.durationHint).toMatch(/^20〜30分（約.+km）$/);
    expect(highEasy?.durationHint).toMatch(/^40〜55分（約.+km）$/);

    const text = formatPlanAsText(
      {
        ...DEFAULT_RUNNING_COACH_REQUEST,
        seasonBest: "10km 39分00秒",
        weeklyMileage: "40_to_60",
      },
      highVolume,
    );
    expect(text).toContain("シーズンベスト: 10km 39分00秒");
    expect(text).toContain("週間距離: 40〜60km");
    expect(text).toContain("【優先順位】");
  });

  it("includes priorityRule, km+min hints, and respects preferredSchedule", () => {
    const planWeekend = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      preferredSchedule: "weekend_long",
      qualitySessionsPerWeek: 2,
      weeklySessions: 4,
      fatigueLevel: "low",
    });
    expect(planWeekend.priorityRule).toBeTruthy();
    expect(planWeekend.priorityRule).toContain("残");

    const planMidweek = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      preferredSchedule: "midweek_key",
      qualitySessionsPerWeek: 2,
      weeklySessions: 4,
      fatigueLevel: "low",
    });
    const midweekHardDays = planMidweek.weeklyMenu
      .filter((d) => d.intensity === "quality" || d.intensity === "steady")
      .map((d) => d.day);
    expect(midweekHardDays.length).toBeGreaterThanOrEqual(1);
    expect(midweekHardDays).toContain("水");

    // Time-only fallback when pace cannot be parsed from currentLevel or seasonBest.
    const noPacePlan = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      currentLevel: "わからない（まずは基礎から）",
      seasonBest: "",
    });
    const noPaceEasy = noPacePlan.weeklyMenu.find(
      (d) => d.intensity === "easy",
    );
    expect(noPaceEasy?.durationHint).not.toContain("km");

    const invalid = validateRunningCoachRequest({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      preferredSchedule: "every_hour",
    });
    expect(invalid.ok).toBe(false);
  });

  it("applies peaking funnel workouts (400m/1000m/1200m/1600m/2000m/long) across distances and respects quality counts", () => {
    const tenK = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      targetDistance: "10km",
      raceTimeline: "one_to_three_months",
      weeklySessions: 5,
      qualitySessionsPerWeek: 3,
      qualityMix: "funnel_auto",
      fatigueLevel: "low",
    });
    const joined = tenK.weeklyMenu
      .map((d) => `${d.title} ${d.detail}`)
      .join(" ");
    expect(joined).toContain("1000m");
    expect(joined).toContain("1600m");
    expect(joined).toContain("2000m");
    expect(joined).toContain("ロングラン");
    expect(tenK.paceGuide).toContain("400m");
    expect(tenK.paceGuide).toContain("1000m");
    expect(tenK.paceGuide).toContain("ロングラン");

    // Ensure no back-to-back hard quality sessions when spaced slots exist.
    const hardIndices = tenK.weeklyMenu
      .map((d, i) =>
        d.intensity !== "rest" && d.intensity !== "easy" ? i : -1,
      )
      .filter((i) => i >= 0);
    for (let i = 1; i < hardIndices.length; i += 1) {
      expect((hardIndices[i] ?? 0) - (hardIndices[i - 1] ?? 0)).toBeGreaterThan(
        1,
      );
    }

    const zeroQuality = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      qualitySessionsPerWeek: 0,
      fatigueLevel: "low",
    });
    expect(zeroQuality.weeklyMenu.some((d) => d.intensity === "quality")).toBe(
      false,
    );

    const taperEvenIf3 = buildRuleBasedRunningPlan({
      ...DEFAULT_RUNNING_COACH_REQUEST,
      raceTimeline: "race_week",
      qualitySessionsPerWeek: 3,
      fatigueLevel: "low",
    });
    expect(taperEvenIf3.weeklyMenu.some((d) => d.intensity === "quality")).toBe(
      false,
    );
  });
});
