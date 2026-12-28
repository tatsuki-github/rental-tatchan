import { Hono } from "hono";
import { SHIFT_ROLES } from "../shared/shifts.ts";

export interface WorkerEnv {
  readonly ENVIRONMENT?: string;
}

const app = new Hono<{ Bindings: WorkerEnv }>();

app.get("/api/health", (c) => {
  return c.json({
    status: "ok" as const,
    service: "rental-tatchan" as const,
    timestamp: new Date().toISOString(),
  });
});

app.get("/api/shifts", (c) => {
  return c.json({
    shifts: SHIFT_ROLES,
  });
});

app.notFound((c) => {
  return c.json(
    {
      error: {
        code: "NOT_FOUND",
        message: "Requested API endpoint was not found.",
      },
    },
    404,
  );
});

app.onError((_err, c) => {
  return c.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred.",
      },
    },
    500,
  );
});

export type AppType = typeof app;

export default app;
