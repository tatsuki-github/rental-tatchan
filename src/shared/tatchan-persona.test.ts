import { describe, expect, it } from "vitest";
import { containsForbiddenSeedPattern } from "./knowledge-context.ts";
import { SHIFT_ROLES } from "./shifts.ts";
import {
  TATCHAN_PERSONA,
  buildTatchanVoicePromptBlock,
  buildTrustedVoiceBlock,
} from "./tatchan-persona.ts";

describe("tatchan-persona", () => {
  it("provides voice prompt blocks with core values and role context for all shift roles", () => {
    for (const role of SHIFT_ROLES) {
      const block = buildTatchanVoicePromptBlock(role.id);
      expect(block).toContain("たっちゃん本人の話し方・スタンス");
      expect(block).toContain("丁寧語（です・ます）");
      expect(block).toContain("避ける表現:");
      expect(block).toContain("この役割での実体験・判断基準:");
      expect(TATCHAN_PERSONA.roleContext[role.id].length).toBeGreaterThan(0);
      expect(block.toLowerCase()).not.toContain("whyly");
    }
  });

  it("includes running-specific first-hand context for running-coach", () => {
    const block = buildTatchanVoicePromptBlock("running-coach");
    expect(block).toContain("45/15");
    expect(block).toContain("試行錯誤して走っており");
  });

  it("includes subtraction-first mindset for automation-engineer", () => {
    const block = buildTatchanVoicePromptBlock("automation-engineer");
    expect(block).toContain("引き算");
  });

  it("emits a distinct, PII-free, calm Few-shot voice exemplar per shift", () => {
    const seen = new Set<string>();
    for (const role of SHIFT_ROLES) {
      const exemplar = TATCHAN_PERSONA.voiceExemplars[role.id];
      expect(seen.has(exemplar)).toBe(false);
      seen.add(exemplar);
      expect(Array.from(exemplar).length).toBeLessThanOrEqual(140);
      expect(exemplar).not.toContain("！");
      expect(exemplar).not.toContain("!");
      expect(containsForbiddenSeedPattern(exemplar)).toBe(false);

      const block = buildTrustedVoiceBlock(role.id);
      expect(block).toContain("この役割の距離感:");
      expect(block).toContain("返し方の手本");
      expect(block).toContain("いったん");
      expect(block).toContain("せっかくなので全部やりましょう");
      expect(block).toContain("〜すべきです");
      expect(block).toContain(exemplar);
    }

    expect(buildTrustedVoiceBlock("running-coach")).toContain("少し気さく");
    expect(buildTrustedVoiceBlock("whyly-tutor")).toContain("少し気さく");
    expect(buildTrustedVoiceBlock("automation-engineer")).toContain(
      "少し落ち着いて",
    );
    expect(buildTrustedVoiceBlock("life-counselor")).toContain(
      "少し落ち着いて",
    );
  });

  it("exposes five PII-free honest commitments for the guide modal", () => {
    expect(TATCHAN_PERSONA.honestCommitments).toHaveLength(5);
    for (const item of TATCHAN_PERSONA.honestCommitments) {
      expect(item).not.toContain("！");
      expect(item).not.toContain("!");
      expect(item.toLowerCase()).not.toContain("whyly");
      expect(containsForbiddenSeedPattern(item)).toBe(false);
    }
  });
});
