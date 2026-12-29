import { describe, expect, it } from "vitest";
import {
  buildGuestCookieHeader,
  generateGuestToken,
  generateSyncCode,
  isValidSessionSecret,
  normalizeSyncCode,
  parseCookieHeader,
  signGuestToken,
  verifySignedGuestToken,
} from "./guest-auth.ts";

describe("guest-auth helpers", () => {
  const secret = "test-session-secret-0123456789abcdef";

  it("validates session secret length", () => {
    expect(isValidSessionSecret(undefined)).toBe(false);
    expect(isValidSessionSecret("short")).toBe(false);
    expect(isValidSessionSecret(secret)).toBe(true);
  });

  it("signs and verifies guest tokens and rejects tampered cookies", async () => {
    const token = generateGuestToken();
    const signed = await signGuestToken(token, secret);
    expect(await verifySignedGuestToken(signed, secret)).toBe(token);
    expect(await verifySignedGuestToken(`${signed}x`, secret)).toBeNull();
    expect(
      await verifySignedGuestToken(signed, "different-secret-0123456789abcdef"),
    ).toBeNull();
  });

  it("parses and builds cookie headers cleanly", () => {
    const header = buildGuestCookieHeader("abc.def", true);
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Lax");
    expect(header).toContain("Secure");
    expect(
      parseCookieHeader("foo=1; rt_guest=abc%2Edef; bar=2", "rt_guest"),
    ).toBe("abc.def");
    expect(parseCookieHeader("rt_guest=%E0%A4%A", "rt_guest")).toBeUndefined();
  });

  it("generates and normalizes unbiased 80-bit RTCH sync codes", () => {
    const code = generateSyncCode();
    expect(code).toMatch(
      /^RTCH-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/,
    );
    expect(normalizeSyncCode(code.toLowerCase().replaceAll("-", " "))).toBe(
      code,
    );
    expect(normalizeSyncCode("RTCH-0000-1111-OOOO-IIII")).toBeNull();
    expect(normalizeSyncCode("WHLY-AAAA-BBBB-CCCC-DDDD")).toBeNull();
  });
});
