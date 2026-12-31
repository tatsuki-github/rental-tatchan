import { describe, expect, it } from "vitest";
import {
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  type LifeCounselorRequest,
  type LifeTopic,
  MAX_LIFE_NOTE_LENGTH,
  MAX_LIFE_WORRY_LENGTH,
  buildLifeWorryPresets,
  buildRuleBasedLifeCounselorNote,
  buildSimplerLifeRequest,
  enforceSafetyNotice,
  formatLifeCounselorNoteAsText,
  getLifeToneChoices,
  isHighDistressContext,
  isLifeCounselorNote,
  validateLifeCounselorRequest,
} from "./life-counselor.ts";

const ALL_TOPICS: readonly LifeTopic[] = [
  "career",
  "relationships",
  "future_money",
  "purpose",
  "burnout",
];

describe("life-counselor domain", () => {
  it("validates a valid request, trims text fields, and rejects excluded family topic", () => {
    const result = validateLifeCounselorRequest({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      currentWorry: "  今の働き方を見直すべきか迷っている  ",
      note: "  来月から少し忙しくなる  ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.currentWorry).toBe(
        "今の働き方を見直すべきか迷っている",
      );
      expect(result.data.note).toBe("来月から少し忙しくなる");
    }
    expect(
      validateLifeCounselorRequest({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        topic: "family",
      }).ok,
    ).toBe(false);
  });

  it("rejects arrays, invalid enums, empty worry, overly long text, and non-string note", () => {
    expect(validateLifeCounselorRequest([]).ok).toBe(false);
    const bad = validateLifeCounselorRequest({
      topic: "unknown",
      emotionalLoad: "invalid",
      currentWorry: "   ",
      goal: "invalid",
      tone: "invalid",
      note: 123,
    });
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(bad.errors.length).toBeGreaterThanOrEqual(6);
    }

    expect(
      validateLifeCounselorRequest({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        currentWorry: "a".repeat(MAX_LIFE_WORRY_LENGTH + 1),
      }).ok,
    ).toBe(false);
    expect(
      validateLifeCounselorRequest({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        note: "a".repeat(MAX_LIFE_NOTE_LENGTH + 1),
      }).ok,
    ).toBe(false);
  });

  it("builds valid worry presets for every life topic", () => {
    for (const topic of ALL_TOPICS) {
      const presets = buildLifeWorryPresets(topic);
      expect(presets.length).toBe(4);
      for (const preset of presets) {
        expect(preset.label.trim().length).toBeGreaterThan(0);
        expect(preset.value.length).toBeLessThanOrEqual(MAX_LIFE_WORRY_LENGTH);
      }
    }
  });

  it("hides encouraging_push tone choice under any high-distress context and downgrades in validation", () => {
    expect(
      getLifeToneChoices(DEFAULT_LIFE_COUNSELOR_REQUEST).some(
        (c) => c.value === "encouraging_push",
      ),
    ).toBe(true);
    expect(
      getLifeToneChoices({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        emotionalLoad: "exhausted",
      }).some((c) => c.value === "encouraging_push"),
    ).toBe(false);
    expect(
      getLifeToneChoices({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        topic: "burnout",
        emotionalLoad: "heavy",
      }).some((c) => c.value === "encouraging_push"),
    ).toBe(false);
    expect(
      getLifeToneChoices({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        currentWorry: "ｄｖで困っている",
      }).some((c) => c.value === "encouraging_push"),
    ).toBe(false);

    const downgraded = validateLifeCounselorRequest({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      emotionalLoad: "exhausted",
      tone: "encouraging_push",
    });
    expect(downgraded.ok).toBe(true);
    if (downgraded.ok) {
      expect(downgraded.data.tone).toBe("gentle_empathy");
    }
  });

  it("detects high distress contexts including case/width variants and enforces official hotline safety notice", () => {
    const exhausted: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      emotionalLoad: "exhausted",
    };
    const keywordDistress: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      currentWorry: "最近ぜんぜん眠れないし限界を感じる",
    };
    const dvLower: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      currentWorry: "家庭でdvが続いていてつらい",
    };
    const dvFullWidth: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      note: "ＤＶの相談をしたい",
    };
    const halfWidthPanic: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      currentWorry: "ﾊﾟﾆｯｸになりやすい",
    };
    const burnoutHeavy: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      topic: "burnout",
      emotionalLoad: "heavy",
    };
    const normal: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      topic: "career",
      emotionalLoad: "curious",
      currentWorry: "次のキャリアの方向性を整理したい",
    };

    expect(isHighDistressContext(exhausted)).toBe(true);
    expect(isHighDistressContext(keywordDistress)).toBe(true);
    expect(isHighDistressContext(dvLower)).toBe(true);
    expect(isHighDistressContext(dvFullWidth)).toBe(true);
    expect(isHighDistressContext(halfWidthPanic)).toBe(true);
    expect(isHighDistressContext(burnoutHeavy)).toBe(true);
    expect(isHighDistressContext(normal)).toBe(false);
    // Invisible chars, whitespace separators, and kana variants must not bypass distress detection.
    expect(
      isHighDistressContext({
        ...normal,
        currentWorry: "死\u200bにたい気持ちがある",
      }),
    ).toBe(true);
    expect(
      isHighDistressContext({
        ...normal,
        currentWorry: "死\u00ad にたい",
      }),
    ).toBe(true);
    expect(
      isHighDistressContext({
        ...normal,
        currentWorry: "しにたいです",
      }),
    ).toBe(true);
    expect(
      isHighDistressContext({
        ...normal,
        note: "きえたいと感じる",
      }),
    ).toBe(true);
    // ASCII word-boundary matching avoids false positives like "advice" or "dvd".
    expect(
      isHighDistressContext({
        ...normal,
        currentWorry: "adviceください",
      }),
    ).toBe(false);
    expect(
      isHighDistressContext({
        ...normal,
        currentWorry: "dvdを整理したい",
      }),
    ).toBe(false);

    const restNote = buildRuleBasedLifeCounselorNote({
      ...exhausted,
      tone: "encouraging_push",
    });
    expect(restNote.options).toHaveLength(2);
    expect(restNote.safetyNotice).toContain("0120-279-338");

    const baseNote = buildRuleBasedLifeCounselorNote(normal);
    const enforcedNormal = enforceSafetyNotice(
      { ...baseNote, safetyNotice: "removed" },
      normal,
    );
    expect(enforcedNormal.safetyNotice).toContain("医療");
    expect(enforcedNormal.safetyNotice).not.toContain("0120-279-338");

    const enforced = enforceSafetyNotice(
      { ...baseNote, safetyNotice: "AIが誤って消した注記" },
      exhausted,
    );
    expect(enforced.safetyNotice).toContain("0120-279-338");
    expect(enforced.safetyNotice).toContain("0570-064-556");
    expect(enforced.safetyNotice).toContain("医療");
  });

  it("builds a validated note and rejects malformed or duplicate-option notes", () => {
    const note = buildRuleBasedLifeCounselorNote({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      note: "焦らず考えたい",
    });
    const text = formatLifeCounselorNoteAsText(
      DEFAULT_LIFE_COUNSELOR_REQUEST,
      note,
    );

    expect(isLifeCounselorNote(note)).toBe(true);
    expect(note.options.length).toBeGreaterThanOrEqual(2);
    expect(note.acknowledgment).toContain("焦らず考えたい");
    expect(text).toContain("【レンタルたっちゃん｜相談役の整理ノート】");
    expect(text).toContain("医療");

    expect(isLifeCounselorNote(null)).toBe(false);
    expect(isLifeCounselorNote({ ...note, options: [] })).toBe(false);
    expect(
      isLifeCounselorNote({
        ...note,
        options: [
          { label: "同じ案", merit: "m1", caution: "c1" },
          { label: " 同じ案 ", merit: "m2", caution: "c2" },
        ],
      }),
    ).toBe(false);
  });

  it("adjusts tone gentler first, then tiny_step, without pushing exhausted users", () => {
    const normal: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      emotionalLoad: "stuck",
      tone: "balanced_organize",
      goal: "compare_options",
    };

    const step1 = buildSimplerLifeRequest(normal);
    expect(step1?.nextRequest.tone).toBe("gentle_empathy");
    expect(step1?.userLabel).toBe("もっと優しく受け止める");
    expect(normal.tone).toBe("balanced_organize");

    const step2 = step1 ? buildSimplerLifeRequest(step1.nextRequest) : null;
    expect(step2?.nextRequest.goal).toBe("tiny_step");
    expect(step2?.userLabel).toBe("もっと小さな一歩にする");

    const step3 = step2 ? buildSimplerLifeRequest(step2.nextRequest) : null;
    expect(step3).toBeNull();

    const exhaustedGentle: LifeCounselorRequest = {
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      emotionalLoad: "exhausted",
      tone: "gentle_empathy",
      goal: "compare_options",
    };
    expect(buildSimplerLifeRequest(exhaustedGentle)).toBeNull();
  });

  it("escalates to recovery-first safety mode when lifeEnergy foundation is slipping", () => {
    const validated = validateLifeCounselorRequest({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      emotionalLoad: "stuck",
      lifeEnergy: "foundation_slipping",
      tone: "encouraging_push",
    });
    expect(validated.ok).toBe(true);
    if (validated.ok) {
      expect(validated.data.tone).toBe("gentle_empathy");
      const note = buildRuleBasedLifeCounselorNote(validated.data);
      expect(note.safetyNotice).toContain("0120-279-338");
      expect(note.options.some((o) => o.label.includes("先送り"))).toBe(true);
    }

    expect(
      validateLifeCounselorRequest({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        lifeEnergy: "unknown",
      }).ok,
    ).toBe(false);
  });

  it("generates distinct topic-specific options across normal life topics", () => {
    const career = buildRuleBasedLifeCounselorNote({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      topic: "career",
      emotionalLoad: "stuck",
      currentWorry: "次のキャリアを迷っている",
    });
    const relationships = buildRuleBasedLifeCounselorNote({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      topic: "relationships",
      emotionalLoad: "stuck",
      currentWorry: "職場の距離感に悩んでいる",
    });
    const futureMoney = buildRuleBasedLifeCounselorNote({
      ...DEFAULT_LIFE_COUNSELOR_REQUEST,
      topic: "future_money",
      emotionalLoad: "stuck",
      currentWorry: "将来の貯蓄が見えない",
    });

    expect(career.options).toHaveLength(3);
    expect(relationships.options).toHaveLength(3);
    expect(futureMoney.options).toHaveLength(3);
    expect(career.options[0]?.label).not.toBe(relationships.options[0]?.label);
    expect(relationships.options[0]?.label).not.toBe(
      futureMoney.options[0]?.label,
    );
  });
});
