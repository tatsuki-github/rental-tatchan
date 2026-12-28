import { describe, expect, it } from "vitest";
import app from "./index.ts";

describe("Worker API", () => {
  it("GET /api/health returns service status and ISO timestamp", async () => {
    const res = await app.request("/api/health");

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      status: string;
      service: string;
      timestamp: string;
    };
    expect(body.status).toBe("ok");
    expect(body.service).toBe("rental-tatchan");
    expect(Number.isNaN(Date.parse(body.timestamp))).toBe(false);
  });

  it("GET /api/shifts returns all configured shift roles", async () => {
    const res = await app.request("/api/shifts");

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      shifts: ReadonlyArray<{ id: string }>;
    };
    expect(body.shifts).toHaveLength(3);
    expect(body.shifts.map((shift) => shift.id)).toEqual([
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
    ]);
  });

  it("returns unified 404 JSON error for unknown API paths", async () => {
    const res = await app.request("/api/does-not-exist");

    expect(res.status).toBe(404);
    const body = (await res.json()) as {
      error: { code: string; message: string };
    };
    expect(body.error.code).toBe("NOT_FOUND");
    expect(body.error.message).toBeTruthy();
  });
});
