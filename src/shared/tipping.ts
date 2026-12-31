import { sanitizeReturnPath } from "./billing.ts";
import { isOneOf, isRecord } from "./shift-common.ts";
import type { ShiftRoleId } from "./shifts.ts";
import { VALID_ROLE_IDS } from "./telemetry.ts";

export const TIP_AMOUNT_PRESETS_JPY = [300, 500, 1000, 3000] as const;
export type TipAmountJpy = (typeof TIP_AMOUNT_PRESETS_JPY)[number];

export const TIP_AMOUNT_LABELS: Readonly<
  Record<TipAmountJpy, { readonly title: string; readonly subtitle: string }>
> = {
  300: { title: "¥300", subtitle: "コーヒー1杯分" },
  500: { title: "¥500", subtitle: "ちょっとしたおやつ分" },
  1000: { title: "¥1,000", subtitle: "しっかり応援" },
  3000: { title: "¥3,000", subtitle: "大きく応援" },
};

export type TipCheerTag = "none" | "helpful_menu" | "keep_going" | "thank_you";

export const TIP_CHEER_TAG_CHOICES: readonly {
  readonly value: TipCheerTag;
  readonly label: string;
}[] = [
  { value: "none", label: "メッセージなし" },
  { value: "helpful_menu", label: "回答・メニューが助かった" },
  { value: "keep_going", label: "これからも応援してるよ" },
  { value: "thank_you", label: "いつもありがとう" },
];

export const VALID_TIP_CHEER_TAGS: readonly TipCheerTag[] =
  TIP_CHEER_TAG_CHOICES.map((choice) => choice.value);

export const TIP_CHEER_TAG_LABELS: Readonly<Record<TipCheerTag, string>> = {
  none: "メッセージなし",
  helpful_menu: "回答・メニューが助かった",
  keep_going: "これからも応援してるよ",
  thank_you: "いつもありがとう",
};

export const TIP_PRODUCT_NAME =
  "レンタルたっちゃん 応援チップ（単発・見返りなし）";

export const TIP_CHECKOUT_TOS_MESSAGE =
  "私は[利用規約](https://rental.tatchan.app/terms)・[特定商取引法に基づく表記](https://rental.tatchan.app/tokutei)・[プライバシーポリシー](https://rental.tatchan.app/privacy)（単発の応援決済・対価なし・返金不可・自動更新なし）に同意します。";

export const TIP_CHECKOUT_SUBMIT_MESSAGE =
  "単発の応援チップ決済（税込・自動更新なし・見返りなし）／決済後の返金は原則不可（システム障害等を除く）／特定商取引法に基づく表記: rental.tatchan.app/tokutei";

export interface TipCheckoutRequest {
  readonly amountJpy: TipAmountJpy;
  readonly cheerTag: TipCheerTag;
  readonly roleId: ShiftRoleId | null;
  readonly returnPath?: string;
}

export interface TipStatusDto {
  readonly status: "completed" | "pending";
  readonly amountJpy?: TipAmountJpy;
  readonly cheerTag?: TipCheerTag;
}

export interface TipConfigDto {
  readonly enabled: boolean;
}

const STRIPE_SESSION_ID_RE = /^cs_[a-zA-Z0-9_]{8,200}$/;

export function isTippingFlagEnabled(raw: string | undefined): boolean {
  return raw?.trim() === "true";
}

export function isValidTipAmountJpy(value: unknown): value is TipAmountJpy {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    (TIP_AMOUNT_PRESETS_JPY as readonly number[]).includes(value)
  );
}

export function isValidStripeSessionId(value: unknown): value is string {
  return typeof value === "string" && STRIPE_SESSION_ID_RE.test(value.trim());
}

export function validateTipCheckoutRequest(
  raw: unknown,
):
  | { readonly ok: true; readonly data: TipCheckoutRequest }
  | { readonly ok: false; readonly errors: readonly string[] } {
  if (!isRecord(raw)) {
    return { ok: false, errors: ["リクエストの形式が正しくありません。"] };
  }

  const errors: string[] = [];

  if (!isValidTipAmountJpy(raw.amountJpy)) {
    errors.push(
      "応援金額は ¥300 / ¥500 / ¥1,000 / ¥3,000 から選んでください。",
    );
  }

  const cheerTag: unknown = raw.cheerTag ?? "none";
  if (!isOneOf(cheerTag, VALID_TIP_CHEER_TAGS)) {
    errors.push("応援ひとことの選択が正しくありません。");
  }

  const roleIdRaw: unknown = raw.roleId ?? null;
  const roleId: ShiftRoleId | null | undefined =
    roleIdRaw === null
      ? null
      : isOneOf(roleIdRaw, VALID_ROLE_IDS)
        ? roleIdRaw
        : undefined;
  if (roleId === undefined) {
    errors.push("対象の役割が正しくありません。");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const returnPath = sanitizeReturnPath(raw.returnPath, "/tip");

  return {
    ok: true,
    data: {
      amountJpy: raw.amountJpy as TipAmountJpy,
      cheerTag: cheerTag as TipCheerTag,
      roleId: roleId as ShiftRoleId | null,
      returnPath,
    },
  };
}

export function isTipStatusDto(value: unknown): value is TipStatusDto {
  if (!isRecord(value)) {
    return false;
  }
  if (value.status !== "completed" && value.status !== "pending") {
    return false;
  }
  if (value.amountJpy !== undefined && !isValidTipAmountJpy(value.amountJpy)) {
    return false;
  }
  if (
    value.cheerTag !== undefined &&
    !isOneOf(value.cheerTag, VALID_TIP_CHEER_TAGS)
  ) {
    return false;
  }
  return true;
}

export function isTipConfigDto(value: unknown): value is TipConfigDto {
  return isRecord(value) && typeof value.enabled === "boolean";
}
