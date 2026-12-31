import { describe, expect, it } from "vitest";
import {
  SHIFT_ROLES,
  type ShiftRole,
  countShiftsByStatus,
  filterShiftRoles,
  findShiftRoleById,
} from "./shifts.ts";

const MIXED_ROLES: readonly ShiftRole[] = SHIFT_ROLES.slice(0, 2).map((role) =>
  role.id === "whyly-tutor" ? { ...role, status: "coming_soon" } : role,
);

describe("shifts domain functions", () => {
  it("filterShiftRoles returns all roles without mutating the source array", () => {
    const result = filterShiftRoles(SHIFT_ROLES, "all");

    expect(result).toHaveLength(SHIFT_ROLES.length);
    expect(result).not.toBe(SHIFT_ROLES);
  });

  it("exposes all four configured shift roles as available", () => {
    expect(countShiftsByStatus(SHIFT_ROLES)).toEqual({
      all: 4,
      available: 4,
      coming_soon: 0,
    });
  });

  it("filterShiftRoles filters roles by available and coming_soon status", () => {
    const available = filterShiftRoles(MIXED_ROLES, "available");
    const comingSoon = filterShiftRoles(MIXED_ROLES, "coming_soon");

    expect(available).toHaveLength(1);
    expect(available[0]?.id).toBe("running-coach");
    expect(comingSoon).toHaveLength(1);
    expect(comingSoon[0]?.id).toBe("whyly-tutor");
  });

  it("filterShiftRoles handles an empty list and zero-match filters safely", () => {
    const empty: readonly ShiftRole[] = [];

    expect(filterShiftRoles(empty, "all")).toEqual([]);
    expect(filterShiftRoles(empty, "available")).toEqual([]);
  });

  it("countShiftsByStatus counts mixed and empty arrays accurately", () => {
    expect(countShiftsByStatus(MIXED_ROLES)).toEqual({
      all: 2,
      available: 1,
      coming_soon: 1,
    });

    expect(countShiftsByStatus([])).toEqual({
      all: 0,
      available: 0,
      coming_soon: 0,
    });
  });

  it("findShiftRoleById returns matching role or undefined", () => {
    expect(findShiftRoleById(SHIFT_ROLES, "running-coach")?.title).toBe(
      "陸上コーチのたっちゃん",
    );
    expect(findShiftRoleById(SHIFT_ROLES, "whyly-tutor")?.title).toBe(
      "家庭教師のたっちゃん",
    );
    expect(findShiftRoleById(SHIFT_ROLES, "automation-engineer")?.title).toBe(
      "仕組み化担当のたっちゃん",
    );
    expect(findShiftRoleById(SHIFT_ROLES, "life-counselor")?.title).toBe(
      "相談役のたっちゃん",
    );
    expect(findShiftRoleById(SHIFT_ROLES, null)).toBeUndefined();
  });

  it("uses live billing copy without legacy coming-soon labels in pricingHint", () => {
    for (const role of SHIFT_ROLES) {
      expect(role.pricingHint).not.toContain("準備中");
      expect(role.pricingHint).not.toContain("予定");
      expect(role.pricingHint).toContain("¥480");
    }
  });
});
