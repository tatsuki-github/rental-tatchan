import { describe, expect, it } from "vitest";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  MAX_NOTE_LENGTH,
  type RunningCoachRequest,
  buildRuleBasedRunningPlan,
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
});
