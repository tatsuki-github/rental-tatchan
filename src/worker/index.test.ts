import { beforeEach, describe, expect, it } from "vitest";
import {
  type AutomationEngineerResponse,
  DEFAULT_AUTOMATION_ENGINEER_REQUEST,
} from "../shared/automation-engineer.ts";
import {
  DEFAULT_LIFE_COUNSELOR_REQUEST,
  type LifeCounselorResponse,
} from "../shared/life-counselor.ts";
import {
  DEFAULT_RUNNING_COACH_REQUEST,
  type RunningCoachResponse,
} from "../shared/running-coach.ts";
import {
  DEFAULT_WHYLY_TUTOR_REQUEST,
  type WhylyTutorResponse,
} from "../shared/whyly-tutor.ts";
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

  it("GET /api/shifts returns all four shift roles as available", async () => {
    const res = await app.request("/api/shifts");

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      shifts: ReadonlyArray<{ id: string; status: string }>;
    };
    expect(body.shifts).toHaveLength(4);
    expect(body.shifts.map((shift) => shift.id)).toEqual([
      "running-coach",
      "whyly-tutor",
      "automation-engineer",
      "life-counselor",
    ]);
    expect(body.shifts.every((shift) => shift.status === "available")).toBe(
      true,
    );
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

  it("POST /api/shifts/whyly-tutor returns a structured 3-step tutor plan without API key", async () => {
    const res = await app.request("/api/shifts/whyly-tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DEFAULT_WHYLY_TUTOR_REQUEST),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as WhylyTutorResponse;
    expect(body.mode).toBe("rule_based");
    expect(body.plan.steps).toHaveLength(3);
    expect(body.plan.miniQuiz.question.length).toBeGreaterThan(0);
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  });

  it("POST /api/shifts/automation-engineer returns a structured blueprint without API key", async () => {
    const res = await app.request("/api/shifts/automation-engineer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DEFAULT_AUTOMATION_ENGINEER_REQUEST),
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as AutomationEngineerResponse;
    expect(body.mode).toBe("rule_based");
    expect(body.blueprint.roadmap).toHaveLength(3);
    expect(body.blueprint.recommendedStack.length).toBeGreaterThanOrEqual(1);
    expect(Number.isNaN(Date.parse(body.generatedAt))).toBe(false);
  });

  it("returns 400 on invalid JSON and validation failure across shift endpoints", async () => {
    const invalidJson = await app.request("/api/shifts/whyly-tutor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid-json",
    });
    expect(invalidJson.status).toBe(400);
    expect(
      ((await invalidJson.json()) as { error: { code: string } }).error.code,
    ).toBe("INVALID_JSON");

    const badRunning = await app.request("/api/shifts/running-coach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_RUNNING_COACH_REQUEST,
        currentLevel: "   ",
        weeklySessions: 9,
      }),
    });
    expect(badRunning.status).toBe(400);
    expect(
      ((await badRunning.json()) as { error: { details: string[] } }).error
        .details.length,
    ).toBeGreaterThanOrEqual(2);

    const badAuto = await app.request("/api/shifts/automation-engineer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
        painPoint: "",
      }),
    });
    expect(badAuto.status).toBe(400);
    expect(
      ((await badAuto.json()) as { error: { code: string } }).error.code,
    ).toBe("VALIDATION_ERROR");
  });

  it("POST /api/shifts/life-counselor returns structured note and enforces safety hotlines when exhausted", async () => {
    const normalRes = await app.request("/api/shifts/life-counselor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(DEFAULT_LIFE_COUNSELOR_REQUEST),
    });
    expect(normalRes.status).toBe(200);
    const normalBody = (await normalRes.json()) as LifeCounselorResponse;
    expect(normalBody.mode).toBe("rule_based");
    expect(normalBody.note.options.length).toBeGreaterThanOrEqual(2);
    expect(normalBody.note.safetyNotice).toContain("医療");

    const distressedRes = await app.request("/api/shifts/life-counselor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        emotionalLoad: "exhausted",
        tone: "encouraging_push",
      }),
    });
    expect(distressedRes.status).toBe(200);
    const distressedBody =
      (await distressedRes.json()) as LifeCounselorResponse;
    expect(distressedBody.note.safetyNotice).toContain("0120-279-338");
    expect(distressedBody.note.safetyNotice).toContain("0570-064-556");

    const dvRes = await app.request("/api/shifts/life-counselor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        currentWorry: "ｄｖで困っている",
      }),
    });
    expect(dvRes.status).toBe(200);
    const dvBody = (await dvRes.json()) as LifeCounselorResponse;
    expect(dvBody.note.safetyNotice).toContain("0120-279-338");

    const badRes = await app.request("/api/shifts/life-counselor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_LIFE_COUNSELOR_REQUEST,
        currentWorry: "",
      }),
    });
    expect(badRes.status).toBe(400);
  });

  it("shares the per-IP rate limit bucket across all shift endpoints", async () => {
    const endpoints = [
      {
        path: "/api/shifts/running-coach",
        body: DEFAULT_RUNNING_COACH_REQUEST,
      },
      { path: "/api/shifts/whyly-tutor", body: DEFAULT_WHYLY_TUTOR_REQUEST },
      {
        path: "/api/shifts/automation-engineer",
        body: DEFAULT_AUTOMATION_ENGINEER_REQUEST,
      },
      {
        path: "/api/shifts/life-counselor",
        body: DEFAULT_LIFE_COUNSELOR_REQUEST,
      },
    ];

    for (let i = 0; i < 10; i += 1) {
      const target = endpoints[i % endpoints.length];
      if (!target) continue;
      const okRes = await app.request(target.path, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "203.0.113.10",
        },
        body: JSON.stringify(target.body),
      });
      expect(okRes.status).toBe(200);
    }

    const limitedRes = await app.request("/api/shifts/automation-engineer", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "203.0.113.10",
      },
      body: JSON.stringify(DEFAULT_AUTOMATION_ENGINEER_REQUEST),
    });

    expect(limitedRes.status).toBe(429);
    const body = (await limitedRes.json()) as { error: { code: string } };
    expect(body.error.code).toBe("RATE_LIMIT_EXCEEDED");
  });

  it("returns 413 on oversized request body and isolates rate limits per IP", async () => {
    const oversized = await app.request("/api/shifts/automation-engineer", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...DEFAULT_AUTOMATION_ENGINEER_REQUEST,
        painPoint: "あ".repeat(7000),
      }),
    });
    expect(oversized.status).toBe(413);

    for (let i = 0; i < 10; i += 1) {
      const ok = await app.request("/api/shifts/whyly-tutor", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": "198.51.100.1",
        },
        body: JSON.stringify(DEFAULT_WHYLY_TUTOR_REQUEST),
      });
      expect(ok.status).toBe(200);
    }

    const otherIp = await app.request("/api/shifts/whyly-tutor", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "cf-connecting-ip": "198.51.100.2",
      },
      body: JSON.stringify(DEFAULT_WHYLY_TUTOR_REQUEST),
    });
    expect(otherIp.status).toBe(200);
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
