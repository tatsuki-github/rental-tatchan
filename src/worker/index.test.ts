import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type RunningCoachResponse,
} from "../shared/running-coach.ts";
import app, { resetRateLimitStore } from "./index.ts";

beforeEach(() => {
  resetRateLimitStore();
});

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

  it("POST /api/shifts/running-coach returns a structured 7-day rule-based plan without API key", async () => {
    const res = await app.request("/api/shifts/running-coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DEFAULT_RUNNING_COACH_REQUEST),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as RunningCoachResponse;
    expect(body.mode).toBe("rule_based");
    expect(body.plan.weeklyMenu).toHaveLength(7);
    expect(body.plan.weeklyTheme.length).toBeGreaterThan(0);
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  });

  it("POST /api/shifts/running-coach returns 400 on invalid JSON", async () => {
    const res = await app.request("/api/shifts/running-coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid-json",
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      error: { code: string; message: string };
    };
    expect(body.error.code).toBe("INVALID_JSON");
  });

  it("POST /api/shifts/running-coach returns 400 with details on validation failure", async () => {
    const res = await app.request("/api/shifts/running-coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_RUNNING_COACH_REQUEST,
        currentLevel: "   ",
        weeklySessions: 9,
      }),
    });

    expect(res.status).toBe(400);
    const body = (await res.json()) as {
      error: { code: string; details: string[] };
    };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it("POST /api/shifts/running-coach enforces per-IP rate limit", async () => {
    for (let i = 0; i < 10; i += 1) {
      const okRes = await app.request("/api/shifts/running-coach", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.10",
        },
        body: JSON.stringify(DEFAULT_RUNNING_COACH_REQUEST),
      });
      expect(okRes.status).toBe(200);
    }

    const limitedRes = await app.request("/api/shifts/running-coach", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.10",
      },
      body: JSON.stringify(DEFAULT_RUNNING_COACH_REQUEST),
    });

    expect(limitedRes.status).toBe(429);
    const body = (await limitedRes.json()) as { error: { code: string } };
    expect(body.error.code).toBe("RATE_LIMIT_EXCEEDED");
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
