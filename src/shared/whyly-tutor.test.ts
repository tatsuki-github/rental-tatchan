import { describe, expect, it } from "vitest";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  MAX_TUTOR_NOTE_LENGTH,
  MAX_TUTOR_TOPIC_LENGTH,
  type StudentGrade,
  type TutorSubject,
  type WhylyTutorRequest,
  buildRuleBasedWhylyTutorPlan,
  buildSimplerTutorRequest,
  buildTutorTopicPresets,
  formatTutorPlanAsText,
  isWhylyTutorPlan,
  validateWhylyTutorRequest,
} from "./whyly-tutor.ts";

const ALL_GRADES: readonly StudentGrade[] = ["middle_school"];

const ALL_SUBJECTS: readonly TutorSubject[] = [
  "math",
  "english",
  "science",
  "social",
  "japanese",
];

describe("whyly-tutor domain", () => {
  it("validates a valid request and trims topic and note", () => {
    const result = validateWhylyTutorRequest({
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      topic: "  一次関数の傾きと切片  ",
      note: "  グラフの読み取りが苦手  ",
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.topic).toBe("一次関数の傾きと切片");
      expect(result.data.note).toBe("グラフの読み取りが苦手");
    }
  });

  it("rejects empty topic, invalid enum values, and overly long strings", () => {
    const result = validateWhylyTutorRequest({
      grade: "college",
      subject: "art",
      topic: "   ",
      stuckPattern: "unknown",
      explanationStyle: "unknown",
      note: "a".repeat(MAX_TUTOR_NOTE_LENGTH + 1),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThanOrEqual(5);
    }

    const longTopic = validateWhylyTutorRequest({
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      topic: "a".repeat(MAX_TUTOR_TOPIC_LENGTH + 1),
    });
    expect(longTopic.ok).toBe(false);

    for (const unsupportedGrade of ["elementary", "high_school"]) {
      const unsupported = validateWhylyTutorRequest({
        ...DEFAULT_WHYLY_TUTOR_REQUEST,
        grade: unsupportedGrade,
      });
      expect(unsupported.ok).toBe(false);
    }
  });

  it("builds valid topic presets for every grade and subject combination", () => {
    for (const grade of ALL_GRADES) {
      for (const subject of ALL_SUBJECTS) {
        const presets = buildTutorTopicPresets(grade, subject);
        expect(presets.length).toBeGreaterThanOrEqual(4);
        expect(presets.length).toBeLessThanOrEqual(6);
        for (const preset of presets) {
          expect(preset.label.trim().length).toBeGreaterThan(0);
          expect(preset.value.trim().length).toBeGreaterThan(0);
          expect(preset.value.length).toBeLessThanOrEqual(
            MAX_TUTOR_TOPIC_LENGTH,
          );
        }
      }
    }
  });

  it("builds a validated 3-step Whyly plan and formats copyable text", () => {
    const input: WhylyTutorRequest = {
      grade: "middle_school",
      subject: "science",
      topic: "オームの法則・回路",
      stuckPattern: "formula_meaning",
      explanationStyle: "gentle_analogy",
      note: "計算問題になると止まる",
    };

    const plan = buildRuleBasedWhylyTutorPlan(input);
    const text = formatTutorPlanAsText(input, plan);

    expect(isWhylyTutorPlan(plan)).toBe(true);
    expect(plan.steps).toHaveLength(3);
    expect(plan.tutorAdvice).toContain("計算問題になると止まる");
    expect(text).toContain("【レンタルたっちゃん｜家庭教師ステップ解説】");
    expect(text).toContain("オームの法則・回路");
    expect(text).toContain("確認ミニ問題");
  });

  it("rejects malformed tutor plans and non-sequential/duplicate stepNumbers", () => {
    const valid = buildRuleBasedWhylyTutorPlan(DEFAULT_WHYLY_TUTOR_REQUEST);
    expect(isWhylyTutorPlan(null)).toBe(false);
    expect(isWhylyTutorPlan({ ...valid, steps: [] })).toBe(false);
    expect(
      isWhylyTutorPlan({
        ...valid,
        steps: valid.steps.map((step) => ({ ...step, stepNumber: 1 })),
      }),
    ).toBe(false);
    expect(
      isWhylyTutorPlan({
        ...valid,
        steps: [valid.steps[1], valid.steps[0], valid.steps[2]],
      }),
    ).toBe(false);
    expect(
      validateWhylyTutorRequest({ ...DEFAULT_WHYLY_TUTOR_REQUEST, note: 123 })
        .ok,
    ).toBe(false);
  });

  it("simplifies request step-by-step without mutating source request", () => {
    const original: WhylyTutorRequest = {
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      explanationStyle: "visual_table",
      stuckPattern: "problem_approach",
    };

    const step1 = buildSimplerTutorRequest(original);
    expect(step1?.nextRequest.explanationStyle).toBe("gentle_analogy");
    expect(original.explanationStyle).toBe("visual_table");

    const step2 = step1 ? buildSimplerTutorRequest(step1.nextRequest) : null;
    expect(step2?.nextRequest.stuckPattern).toBe("from_zero");

    const step3 = step2 ? buildSimplerTutorRequest(step2.nextRequest) : null;
    expect(step3).toBeNull();
  });

  it("generates distinct, topic-aligned mini quizzes for every preset topic in every subject", () => {
    for (const subject of ALL_SUBJECTS) {
      const presets = buildTutorTopicPresets("middle_school", subject);
      const seenQuestions = new Set<string>();
      for (const preset of presets) {
        const plan = buildRuleBasedWhylyTutorPlan({
          ...DEFAULT_WHYLY_TUTOR_REQUEST,
          subject,
          topic: preset.value,
        });
        expect(isWhylyTutorPlan(plan)).toBe(true);
        expect(
          seenQuestions.has(plan.miniQuiz.question),
          `Duplicate miniQuiz question for ${subject} / ${preset.value}`,
        ).toBe(false);
        seenQuestions.add(plan.miniQuiz.question);
        expect(plan.corePrinciple).not.toContain(
          "「どこからつまずいているか全体から整理したい」",
        );
      }
    }
  });

  it("keeps custom free-text topics and all stuck patterns aligned without cross-unit leakage", () => {
    const stuckPatterns = [
      "formula_meaning",
      "problem_approach",
      "word_memorization",
      "careless_mistake",
      "from_zero",
    ] as const;

    const seenByStuck = new Set<string>();
    for (const stuckPattern of stuckPatterns) {
      const plan = buildRuleBasedWhylyTutorPlan({
        grade: "middle_school",
        subject: "science",
        topic: "光合成と呼吸",
        stuckPattern,
        explanationStyle: "step_by_step",
        note: "",
      });
      expect(isWhylyTutorPlan(plan)).toBe(true);
      expect(plan.miniQuiz.question).toContain("光合成と呼吸");
      expect(plan.miniQuiz.question).not.toContain("抵抗");
      seenByStuck.add(plan.miniQuiz.question);
    }
    expect(seenByStuck.size).toBe(stuckPatterns.length);

    const mathProof = buildRuleBasedWhylyTutorPlan({
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      subject: "math",
      topic: "図形の証明",
    });
    expect(mathProof.miniQuiz.question).toContain("合同");
    expect(mathProof.miniQuiz.question).not.toContain("りんご");

    const englishReading = buildRuleBasedWhylyTutorPlan({
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      subject: "english",
      topic: "長文の読み方",
    });
    expect(englishReading.miniQuiz.question).toContain("長文");
  });

  it("validates and adapts output for tutorUrgency and tutorLevel", () => {
    const examTomorrow = buildRuleBasedWhylyTutorPlan({
      ...DEFAULT_WHYLY_TUTOR_REQUEST,
      tutorUrgency: "exam_tomorrow",
      tutorLevel: "beginner",
    });
    expect(examTomorrow.nextStep).toContain("配点");
    expect(examTomorrow.tutorAdvice).toContain("土台から");

    expect(
      validateWhylyTutorRequest({
        ...DEFAULT_WHYLY_TUTOR_REQUEST,
        tutorUrgency: "next_year",
        tutorLevel: "expert",
      }).ok,
    ).toBe(false);
  });
});
