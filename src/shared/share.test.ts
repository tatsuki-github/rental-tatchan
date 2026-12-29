import { describe, expect, it } from "vitest";
import {
  buildLineShareUrl,
  buildShiftShareText,
  buildShiftShareUrl,
  buildXShareUrl,
} from "./share.ts";

describe("public-safe shift share helpers", () => {
  it("builds canonical ?role= URLs and falls back on invalid or non-http origins", () => {
    expect(buildShiftShareUrl("running-coach")).toBe(
      "https://rental.tatchan.app/?role=running-coach",
    );
    expect(buildShiftShareUrl("whyly-tutor", "http://127.0.0.1:5173")).toBe(
      "http://127.0.0.1:5173/?role=whyly-tutor",
    );
    expect(buildShiftShareUrl("life-counselor", "javascript:alert(1)")).toBe(
      "https://rental.tatchan.app/?role=life-counselor",
    );
    expect(buildShiftShareUrl("automation-engineer", "not a url")).toBe(
      "https://rental.tatchan.app/?role=automation-engineer",
    );
  });

  it("keeps share copy public-safe without consultation inputs or distress prompts", () => {
    const lifeText = buildShiftShareText("life-counselor");
    expect(lifeText).toContain("人生相談のたっちゃん");
    expect(lifeText).toContain("#レンタルたっちゃん");
    expect(lifeText).not.toContain("0120");
    expect(lifeText).not.toContain("消えたい");

    const tutorText = buildShiftShareText("whyly-tutor");
    expect(tutorText).toContain("家庭教師のたっちゃん");
    expect(tutorText).toContain("#レンタルたっちゃん");
  });

  it("builds properly encoded X and LINE share intent URLs", () => {
    const xUrl = new URL(
      buildXShareUrl("running-coach", "https://rental.tatchan.app"),
    );
    expect(xUrl.origin).toBe("https://x.com");
    expect(xUrl.pathname).toBe("/intent/tweet");
    expect(xUrl.searchParams.get("url")).toBe(
      "https://rental.tatchan.app/?role=running-coach",
    );
    expect(xUrl.searchParams.get("text")).toContain("陸上コーチのたっちゃん");

    const lineUrl = new URL(
      buildLineShareUrl("automation-engineer", "https://rental.tatchan.app"),
    );
    expect(lineUrl.origin).toBe("https://line.me");
    expect(lineUrl.pathname).toBe("/R/share");
    expect(lineUrl.searchParams.get("text")).toContain(
      "https://rental.tatchan.app/?role=automation-engineer",
    );
  });
});
