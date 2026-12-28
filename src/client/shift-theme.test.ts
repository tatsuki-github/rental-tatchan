import { describe, expect, it } from "vitest";
import { SHIFT_ROLES } from "../shared/shifts.ts";
import { getShiftTheme } from "./shift-theme.ts";

describe("shift-theme", () => {
  it("provides distinct visual tokens for all four active shifts and a calm default", () => {
    const defaultTheme = getShiftTheme(null);
    expect(defaultTheme.avatarBg).toBeTruthy();
    expect(defaultTheme.topBar).toBeTruthy();

    const avatarBgs = new Set<string>();
    for (const role of SHIFT_ROLES) {
      const theme = getShiftTheme(role.id);
      expect(theme.shortLabel.length).toBeGreaterThan(0);
      expect(theme.focusOutline).toContain("focus-visible:outline");
      avatarBgs.add(theme.avatarBg);
    }
    expect(avatarBgs.size).toBe(SHIFT_ROLES.length);
  });
});
