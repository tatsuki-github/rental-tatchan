import { describe, expect, it } from "vitest";
import {
  SHIFT_ROLES,
  type ShiftRole,
  countShiftsByStatus,
  filterShiftRoles,
  findShiftRoleById,
} from "./shifts.ts";

describe("shifts domain functions", () => {
  it("filterShiftRoles returns all roles without mutating the source array", () => {
    const result = filterShiftRoles(SHIFT_ROLES, "all");

    expect(result).toHaveLength(SHIFT_ROLES.length);
    expect(result).not.toBe(SHIFT_ROLES);
  });

  it("filterShiftRoles filters roles by available and coming_soon status", () => {
    const available = filterShiftRoles(SHIFT_ROLES, "available");
    const comingSoon = filterShiftRoles(SHIFT_ROLES, "coming_soon");

    expect(available).toHaveLength(1);
    expect(available[0]?.id).toBe("running-coach");
    expect(comingSoon).toHaveLength(2);
    expect(comingSoon.every((role) => role.status === "coming_soon")).toBe(
      true,
    );
  });

  it("filterShiftRoles handles an empty list and zero-match filters safely", () => {
    const empty: readonly ShiftRole[] = [];

    expect(filterShiftRoles(empty, "all")).toEqual([]);
    expect(filterShiftRoles(empty, "available")).toEqual([]);
  });

  it("countShiftsByStatus counts total, available, and coming_soon roles accurately", () => {
    expect(countShiftsByStatus(SHIFT_ROLES)).toEqual({
      all: 3,
      available: 1,
      coming_soon: 2,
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
    expect(findShiftRoleById(SHIFT_ROLES, null)).toBeUndefined();
  });
});
