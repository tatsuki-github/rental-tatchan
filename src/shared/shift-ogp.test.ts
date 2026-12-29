import { describe, expect, it } from "vitest";
import { getShiftOgpMeta, resolveShiftRoleIdFromParam } from "./shift-ogp.ts";

describe("shift OGP metadata", () => {
  it("resolves only allowlisted available shift role IDs", () => {
    expect(resolveShiftRoleIdFromParam("running-coach")).toBe("running-coach");
    expect(resolveShiftRoleIdFromParam("  life-counselor  ")).toBe(
      "life-counselor",
    );
    expect(resolveShiftRoleIdFromParam("unknown-role")).toBeNull();
    expect(resolveShiftRoleIdFromParam("")).toBeNull();
    expect(resolveShiftRoleIdFromParam(null)).toBeNull();
  });

  it("builds per-shift OGP URLs and falls back on unsafe origins", () => {
    const meta = getShiftOgpMeta("whyly-tutor", "https://rental.tatchan.app");
    expect(meta.title).toContain("家庭教師のたっちゃん");
    expect(meta.url).toBe("https://rental.tatchan.app/?role=whyly-tutor");
    expect(meta.imageUrl).toBe("https://rental.tatchan.app/og-whyly-tutor.png");

    const safe = getShiftOgpMeta("automation-engineer", "javascript:alert(1)");
    expect(safe.url).toBe(
      "https://rental.tatchan.app/?role=automation-engineer",
    );
    expect(safe.imageUrl).toBe(
      "https://rental.tatchan.app/og-automation-engineer.png",
    );
  });
});
