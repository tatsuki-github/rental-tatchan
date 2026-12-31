import type Stripe from "stripe";
import {
  CHECKOUT_TOS_MESSAGE,
  PASS_CHECKOUT_SUBMIT_MESSAGE,
  PASS_CHECKOUT_TOS_MESSAGE,
  PLUS_PASS_PRICE_JPY,
  PLUS_PASS_PRODUCT_NAME,
  type PlanTier,
  type SubscriptionStatus,
  normalizeStripeSubscriptionStatus,
  sanitizeReturnPath,
} from "../shared/billing.ts";
import {
  DIRECT_TICKET_PRICE_JPY,
  DIRECT_TICKET_PRODUCT_NAME,
  DIRECT_TICKET_SUBMIT_MESSAGE,
  DIRECT_TICKET_TOS_MESSAGE,
} from "../shared/direct-ticket.ts";
import { isOneOf } from "../shared/shift-common.ts";
import type { ShiftRoleId } from "../shared/shifts.ts";
import { VALID_ROLE_IDS } from "../shared/telemetry.ts";
import {
  TIP_CHECKOUT_SUBMIT_MESSAGE,
  TIP_CHECKOUT_TOS_MESSAGE,
  TIP_PRODUCT_NAME,
  type TipAmountJpy,
  type TipCheerTag,
  VALID_TIP_CHEER_TAGS,
  isValidTipAmountJpy,
} from "../shared/tipping.ts";
import {
  type D1DatabaseLike,
  claimStripeWebhookEvent,
  getGuestIdByStripeCustomerId,
  getStripeCustomerIdByGuestId,
  hasActionableSubscription,
  recordCompletedTipEvent,
  recordPlusPassAndSyncPlanTier,
  releaseStripeWebhookEvent,
  saveStripeCustomer,
  upsertSubscriptionAndSyncPlanTier,
} from "./billing-repository.ts";
import { markDirectTicketPaid } from "./direct-ticket-repository.ts";
import type { OpsAlertPayload } from "./ops-alerts.ts";
import {
  extractSubscriptionPeriodEndIso,
  isSubscriptionCancelScheduled,
} from "./stripe-client.ts";

export interface StripeSubscriptionSnapshot {
  readonly id: string;
  readonly customerId: string;
  readonly priceId: string;
  readonly status: Exclude<SubscriptionStatus, "none">;
  readonly currentPeriodEnd: string | null;
  readonly cancelAtPeriodEnd: boolean;
  readonly metadataGuestId: string | null;
}

export interface BillingStripeGateway {
  createCustomer(guestId: string): Promise<string>;
  createCheckoutSession(params: {
    readonly customerId: string;
    readonly guestId: string;
    readonly priceId: string;
    readonly successUrl: string;
    readonly cancelUrl: string;
  }): Promise<string | null>;
  createTipCheckoutSession?(params: {
    readonly customerId?: string | null;
    readonly guestId: string | null;
    readonly amountJpy: TipAmountJpy;
    readonly cheerTag: TipCheerTag;
    readonly roleId: ShiftRoleId | null;
    readonly successUrl: string;
    readonly cancelUrl: string;
  }): Promise<string | null>;
  createPassCheckoutSession?(params: {
    readonly customerId?: string | null;
    readonly guestId: string;
    readonly successUrl: string;
    readonly cancelUrl: string;
  }): Promise<string | null>;
  createDirectTicketCheckoutSession?(params: {
    readonly customerId?: string | null;
    readonly guestId: string | null;
    readonly ticketId: string;
    readonly successUrl: string;
    readonly cancelUrl: string;
  }): Promise<{
    readonly url: string | null;
    readonly sessionId: string | null;
  }>;
  createPortalSession(params: {
    readonly customerId: string;
    readonly returnUrl: string;
  }): Promise<string>;
  retrieveSubscription(
    subscriptionId: string,
  ): Promise<StripeSubscriptionSnapshot>;
}

export interface BillingStore {
  getStripeCustomerIdByGuestId(guestId: string): Promise<string | null>;
  getGuestIdByStripeCustomerId(
    stripeCustomerId: string,
  ): Promise<string | null>;
  hasActionableSubscription(guestId: string): Promise<boolean>;
  saveStripeCustomer(guestId: string, stripeCustomerId: string): Promise<void>;
  claimWebhookEvent(eventId: string, eventType: string): Promise<boolean>;
  releaseWebhookEvent(eventId: string): Promise<void>;
  upsertSubscriptionAndSyncPlanTier(params: {
    readonly stripeSubscriptionId: string;
    readonly guestId: string;
    readonly stripeCustomerId: string;
    readonly priceId: string;
    readonly status: Exclude<SubscriptionStatus, "none">;
    readonly currentPeriodEnd: string | null;
    readonly cancelAtPeriodEnd: boolean;
    readonly tosAcceptedAt?: string | null;
  }): Promise<PlanTier>;
  recordCompletedTipEvent?(params: {
    readonly stripeSessionId: string;
    readonly guestId: string | null;
    readonly amountJpy: TipAmountJpy;
    readonly roleId: ShiftRoleId | null;
    readonly cheerTag: TipCheerTag;
    readonly createdAt?: string;
  }): Promise<boolean>;
  recordPlusPassAndSyncPlanTier?(params: {
    readonly stripeSessionId: string;
    readonly guestId: string;
    readonly amountJpy: number;
    readonly createdAt?: string;
  }): Promise<{ readonly inserted: boolean; readonly expiresAt: string }>;
  markDirectTicketPaid?(params: {
    readonly ticketId: string;
    readonly stripeSessionId: string;
    readonly paidAtIso?: string;
  }): Promise<boolean>;
}

export class BillingError extends Error {
  readonly status: 404 | 409 | 502;
  readonly code: "NOT_FOUND" | "CONFLICT" | "EXTERNAL_ERROR";
  readonly userMessage: string;

  constructor(params: {
    readonly status: 404 | 409 | 502;
    readonly code: "NOT_FOUND" | "CONFLICT" | "EXTERNAL_ERROR";
    readonly userMessage: string;
  }) {
    super(params.userMessage);
    this.status = params.status;
    this.code = params.code;
    this.userMessage = params.userMessage;
  }
}

function toSnapshot(sub: Stripe.Subscription): StripeSubscriptionSnapshot {
  const customerId =
    typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const priceId = sub.items.data[0]?.price?.id ?? "";
  const metadataGuestId =
    typeof sub.metadata?.guest_id === "string" &&
    sub.metadata.guest_id.trim().length > 0
      ? sub.metadata.guest_id.trim()
      : null;

  return {
    id: sub.id,
    customerId,
    priceId,
    status: normalizeStripeSubscriptionStatus(sub.status),
    currentPeriodEnd: extractSubscriptionPeriodEndIso(sub),
    cancelAtPeriodEnd: isSubscriptionCancelScheduled(sub),
    metadataGuestId,
  };
}

export function createStripeGateway(stripe: Stripe): BillingStripeGateway {
  return {
    async createCustomer(guestId: string): Promise<string> {
      const customer = await stripe.customers.create(
        {
          metadata: { source: "rental-tatchan", guest_id: guestId },
        },
        { idempotencyKey: `rt-customer-${guestId}` },
      );
      return customer.id;
    },
    async createCheckoutSession(params): Promise<string | null> {
      const session = await stripe.checkout.sessions.create({
        customer: params.customerId,
        client_reference_id: params.guestId,
        mode: "subscription",
        managed_payments: { enabled: false },
        line_items: [{ price: params.priceId, quantity: 1 }],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        locale: "ja",
        allow_promotion_codes: false,
        billing_address_collection: "auto",
        consent_collection: {
          terms_of_service: "required",
        },
        custom_text: {
          submit: {
            message:
              "月額¥480（税込・毎月自動更新）／最低利用期間なし・申込期限なし／決済後すぐ利用可／次回更新日時の前までに料金プラン画面（rental.tatchan.app/pricing）から解約可／日割り返金なし",
          },
          terms_of_service_acceptance: {
            message: CHECKOUT_TOS_MESSAGE,
          },
        },
        metadata: {
          source: "rental-tatchan",
          guest_id: params.guestId,
        },
        subscription_data: {
          metadata: {
            source: "rental-tatchan",
            guest_id: params.guestId,
          },
        },
      });
      return session.url;
    },
    async createTipCheckoutSession(params): Promise<string | null> {
      const session = await stripe.checkout.sessions.create({
        ...(params.customerId ? { customer: params.customerId } : {}),
        ...(params.guestId ? { client_reference_id: params.guestId } : {}),
        mode: "payment",
        submit_type: "pay",
        managed_payments: { enabled: false },
        line_items: [
          {
            price_data: {
              currency: "jpy",
              unit_amount: params.amountJpy,
              product_data: {
                name: TIP_PRODUCT_NAME,
              },
            },
            quantity: 1,
          },
        ],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        locale: "ja",
        allow_promotion_codes: false,
        billing_address_collection: "auto",
        consent_collection: {
          terms_of_service: "required",
        },
        custom_text: {
          submit: {
            message: TIP_CHECKOUT_SUBMIT_MESSAGE,
          },
          terms_of_service_acceptance: {
            message: TIP_CHECKOUT_TOS_MESSAGE,
          },
        },
        metadata: {
          source: "rental-tatchan",
          payment_kind: "tip",
          amount_jpy: String(params.amountJpy),
          cheer_tag: params.cheerTag,
          ...(params.roleId ? { role_id: params.roleId } : {}),
          ...(params.guestId ? { guest_id: params.guestId } : {}),
        },
      });
      return session.url;
    },
    async createPassCheckoutSession(params): Promise<string | null> {
      const session = await stripe.checkout.sessions.create({
        ...(params.customerId ? { customer: params.customerId } : {}),
        client_reference_id: params.guestId,
        mode: "payment",
        submit_type: "pay",
        managed_payments: { enabled: false },
        line_items: [
          {
            price_data: {
              currency: "jpy",
              unit_amount: PLUS_PASS_PRICE_JPY,
              product_data: {
                name: PLUS_PASS_PRODUCT_NAME,
              },
            },
            quantity: 1,
          },
        ],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        locale: "ja",
        allow_promotion_codes: false,
        billing_address_collection: "auto",
        consent_collection: {
          terms_of_service: "required",
        },
        custom_text: {
          submit: {
            message: PASS_CHECKOUT_SUBMIT_MESSAGE,
          },
          terms_of_service_acceptance: {
            message: PASS_CHECKOUT_TOS_MESSAGE,
          },
        },
        metadata: {
          source: "rental-tatchan",
          payment_kind: "pass_30d",
          guest_id: params.guestId,
        },
      });
      return session.url;
    },
    async createDirectTicketCheckoutSession(params): Promise<{
      readonly url: string | null;
      readonly sessionId: string | null;
    }> {
      const session = await stripe.checkout.sessions.create({
        ...(params.customerId ? { customer: params.customerId } : {}),
        ...(params.guestId ? { client_reference_id: params.guestId } : {}),
        mode: "payment",
        submit_type: "pay",
        managed_payments: { enabled: false },
        line_items: [
          {
            price_data: {
              currency: "jpy",
              unit_amount: DIRECT_TICKET_PRICE_JPY,
              product_data: {
                name: DIRECT_TICKET_PRODUCT_NAME,
              },
            },
            quantity: 1,
          },
        ],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        locale: "ja",
        allow_promotion_codes: false,
        billing_address_collection: "auto",
        consent_collection: {
          terms_of_service: "required",
        },
        custom_text: {
          submit: {
            message: DIRECT_TICKET_SUBMIT_MESSAGE,
          },
          terms_of_service_acceptance: {
            message: DIRECT_TICKET_TOS_MESSAGE,
          },
        },
        metadata: {
          source: "rental-tatchan",
          payment_kind: "direct_ticket",
          ticket_id: params.ticketId,
          ...(params.guestId ? { guest_id: params.guestId } : {}),
        },
      });
      return { url: session.url, sessionId: session.id };
    },
    async createPortalSession(params): Promise<string> {
      const portal = await stripe.billingPortal.sessions.create({
        customer: params.customerId,
        return_url: params.returnUrl,
      });
      return portal.url;
    },
    async retrieveSubscription(
      subscriptionId: string,
    ): Promise<StripeSubscriptionSnapshot> {
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      return toSnapshot(sub);
    },
  };
}

export function createD1BillingStore(db: D1DatabaseLike): BillingStore {
  return {
    getStripeCustomerIdByGuestId: (guestId) =>
      getStripeCustomerIdByGuestId(db, guestId),
    getGuestIdByStripeCustomerId: (customerId) =>
      getGuestIdByStripeCustomerId(db, customerId),
    hasActionableSubscription: (guestId) =>
      hasActionableSubscription(db, guestId),
    saveStripeCustomer: (guestId, customerId) =>
      saveStripeCustomer(db, guestId, customerId),
    claimWebhookEvent: (eventId, eventType) =>
      claimStripeWebhookEvent(db, eventId, eventType),
    releaseWebhookEvent: (eventId) => releaseStripeWebhookEvent(db, eventId),
    upsertSubscriptionAndSyncPlanTier: (params) =>
      upsertSubscriptionAndSyncPlanTier(db, params),
    recordCompletedTipEvent: (params) => recordCompletedTipEvent(db, params),
    recordPlusPassAndSyncPlanTier: (params) =>
      recordPlusPassAndSyncPlanTier(db, params),
    markDirectTicketPaid: (params) => markDirectTicketPaid(db, params),
  };
}

export async function startDirectTicketCheckoutSession(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly guestId: string | null;
  readonly ticketId: string;
  readonly appOrigin: string;
}): Promise<{ readonly url: string; readonly sessionId: string | null }> {
  if (typeof params.gateway.createDirectTicketCheckoutSession !== "function") {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "決済画面の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  const customerId = params.guestId
    ? await params.store.getStripeCustomerIdByGuestId(params.guestId)
    : null;
  const result = await params.gateway.createDirectTicketCheckoutSession({
    customerId,
    guestId: params.guestId,
    ticketId: params.ticketId,
    successUrl: `${params.appOrigin}/direct?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${params.appOrigin}/direct`,
  });
  if (!result.url) {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "決済画面の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  return { url: result.url, sessionId: result.sessionId };
}

export async function startPassCheckoutSession(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly guestId: string;
  readonly appOrigin: string;
  readonly returnPath?: unknown;
}): Promise<string> {
  if (typeof params.gateway.createPassCheckoutSession !== "function") {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "決済画面の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  const customerId = await params.store.getStripeCustomerIdByGuestId(
    params.guestId,
  );
  const safeReturnPath = sanitizeReturnPath(params.returnPath, "/pricing");
  const checkoutUrl = await params.gateway.createPassCheckoutSession({
    customerId,
    guestId: params.guestId,
    successUrl: `${params.appOrigin}/pricing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${params.appOrigin}${safeReturnPath}`,
  });
  if (!checkoutUrl) {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "決済画面の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  return checkoutUrl;
}

export async function startTipCheckoutSession(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly guestId: string | null;
  readonly amountJpy: TipAmountJpy;
  readonly cheerTag: TipCheerTag;
  readonly roleId: ShiftRoleId | null;
  readonly appOrigin: string;
  readonly returnPath?: unknown;
}): Promise<string> {
  if (typeof params.gateway.createTipCheckoutSession !== "function") {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "応援決済の準備に失敗しました。時間をおいてお試しください。",
    });
  }

  const customerId = params.guestId
    ? await params.store.getStripeCustomerIdByGuestId(params.guestId)
    : null;
  const safeReturnPath = sanitizeReturnPath(params.returnPath, "/tip");
  const checkoutUrl = await params.gateway.createTipCheckoutSession({
    customerId,
    guestId: params.guestId,
    amountJpy: params.amountJpy,
    cheerTag: params.cheerTag,
    roleId: params.roleId,
    successUrl: `${params.appOrigin}/tip/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${params.appOrigin}${safeReturnPath}`,
  });

  if (!checkoutUrl) {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "応援決済の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  return checkoutUrl;
}

export async function startCheckoutSession(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly guestId: string;
  readonly priceId: string;
  readonly appOrigin: string;
  readonly returnPath?: unknown;
}): Promise<string> {
  if (await params.store.hasActionableSubscription(params.guestId)) {
    throw new BillingError({
      status: 409,
      code: "CONFLICT",
      userMessage:
        "すでにご契約中またはお手続き中のプランがあります。「プランを管理・解約する」から内容をご確認ください。",
    });
  }

  let customerId = await params.store.getStripeCustomerIdByGuestId(
    params.guestId,
  );
  if (!customerId) {
    customerId = await params.gateway.createCustomer(params.guestId);
    await params.store.saveStripeCustomer(params.guestId, customerId);
  }

  const safeReturnPath = sanitizeReturnPath(params.returnPath, "/pricing");
  const checkoutUrl = await params.gateway.createCheckoutSession({
    customerId,
    guestId: params.guestId,
    priceId: params.priceId,
    successUrl: `${params.appOrigin}/pricing/success?session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: `${params.appOrigin}${safeReturnPath}`,
  });

  if (!checkoutUrl) {
    throw new BillingError({
      status: 502,
      code: "EXTERNAL_ERROR",
      userMessage: "決済画面の準備に失敗しました。時間をおいてお試しください。",
    });
  }
  return checkoutUrl;
}

export async function startPortalSession(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly guestId: string;
  readonly appOrigin: string;
  readonly returnPath?: unknown;
}): Promise<string> {
  const customerId = await params.store.getStripeCustomerIdByGuestId(
    params.guestId,
  );
  if (!customerId) {
    throw new BillingError({
      status: 404,
      code: "NOT_FOUND",
      userMessage:
        "この端末には有料プランの契約情報が見つかりませんでした。別端末で申し込まれた場合は「引き継ぎコード」で復元してください。",
    });
  }

  const safeReturnPath = sanitizeReturnPath(params.returnPath, "/pricing");
  return params.gateway.createPortalSession({
    customerId,
    returnUrl: `${params.appOrigin}${safeReturnPath}`,
  });
}

function extractSubscriptionIdFromInvoice(
  invoice: Stripe.Invoice,
): string | null {
  const ref = invoice.parent?.subscription_details?.subscription;
  if (typeof ref === "string" && ref.length > 0) {
    return ref;
  }
  if (
    ref &&
    typeof ref === "object" &&
    "id" in ref &&
    typeof ref.id === "string"
  ) {
    return ref.id;
  }
  return null;
}

async function resolveGuestForSubscription(params: {
  readonly store: BillingStore;
  readonly snapshot: StripeSubscriptionSnapshot;
  readonly fallbackGuestId?: string | null;
}): Promise<string | null> {
  const fromCustomer = await params.store.getGuestIdByStripeCustomerId(
    params.snapshot.customerId,
  );
  if (fromCustomer) {
    return fromCustomer;
  }
  if (params.snapshot.metadataGuestId) {
    return params.snapshot.metadataGuestId;
  }
  return params.fallbackGuestId ?? null;
}

export interface WebhookProcessResult {
  readonly handled: boolean;
  readonly duplicate: boolean;
  readonly eventType: string;
}

export async function handleStripeWebhookEvent(params: {
  readonly store: BillingStore;
  readonly gateway: BillingStripeGateway;
  readonly event: Stripe.Event;
  readonly expectedPriceId?: string;
  readonly onOpsAlert?: (alert: OpsAlertPayload) => Promise<void>;
}): Promise<WebhookProcessResult> {
  const { event, store, gateway, expectedPriceId, onOpsAlert } = params;

  const isPriceAllowed = (snapshot: StripeSubscriptionSnapshot): boolean => {
    if (!expectedPriceId) {
      return true;
    }
    if (snapshot.priceId !== expectedPriceId) {
      console.warn(
        JSON.stringify({
          event: "stripe_webhook_unexpected_price",
          eventType: event.type,
        }),
      );
      return false;
    }
    return true;
  };

  const claimed = await store.claimWebhookEvent(event.id, event.type);
  if (!claimed) {
    return { handled: false, duplicate: true, eventType: event.type };
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        if (
          session.mode === "payment" &&
          session.metadata?.payment_kind === "direct_ticket"
        ) {
          if (session.payment_status !== "paid") {
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const currency =
            typeof session.currency === "string"
              ? session.currency.toLowerCase()
              : "";
          if (
            currency !== "jpy" ||
            session.amount_total !== DIRECT_TICKET_PRICE_JPY
          ) {
            console.warn(
              JSON.stringify({
                event: "stripe_direct_ticket_invalid_amount",
                eventType: event.type,
              }),
            );
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const ticketId =
            typeof session.metadata?.ticket_id === "string"
              ? session.metadata.ticket_id.trim()
              : "";
          if (
            ticketId.length > 0 &&
            typeof store.markDirectTicketPaid === "function"
          ) {
            const paid = await store.markDirectTicketPaid({
              ticketId,
              stripeSessionId: session.id,
              paidAtIso:
                typeof event.created === "number" &&
                Number.isFinite(event.created)
                  ? new Date(event.created * 1000).toISOString()
                  : new Date().toISOString(),
            });
            console.info(
              JSON.stringify({
                event: "stripe_direct_ticket_paid",
                amountJpy: session.amount_total,
                updated: paid,
              }),
            );
            if (paid && onOpsAlert) {
              try {
                await onOpsAlert({
                  kind: "stripe_direct_ticket_paid",
                  status: "active",
                  amountJpy: session.amount_total,
                });
              } catch {
                // Best-effort ops alert must never break Stripe webhook acknowledgement.
              }
            }
          }
          return { handled: true, duplicate: false, eventType: event.type };
        }
        if (
          session.mode === "payment" &&
          session.metadata?.payment_kind === "pass_30d"
        ) {
          if (session.payment_status !== "paid") {
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const currency =
            typeof session.currency === "string"
              ? session.currency.toLowerCase()
              : "";
          if (
            currency !== "jpy" ||
            session.amount_total !== PLUS_PASS_PRICE_JPY
          ) {
            console.warn(
              JSON.stringify({
                event: "stripe_pass_invalid_amount",
                eventType: event.type,
              }),
            );
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const guestId =
            session.client_reference_id?.trim() ||
            (typeof session.metadata?.guest_id === "string" &&
            session.metadata.guest_id.trim().length > 0
              ? session.metadata.guest_id.trim()
              : null);
          if (
            guestId &&
            typeof store.recordPlusPassAndSyncPlanTier === "function"
          ) {
            await store.recordPlusPassAndSyncPlanTier({
              stripeSessionId: session.id,
              guestId,
              amountJpy: session.amount_total,
              createdAt:
                typeof event.created === "number" &&
                Number.isFinite(event.created)
                  ? new Date(event.created * 1000).toISOString()
                  : new Date().toISOString(),
            });
            console.info(
              JSON.stringify({
                event: "stripe_pass_completed",
                amountJpy: session.amount_total,
              }),
            );
            if (onOpsAlert) {
              try {
                await onOpsAlert({
                  kind: "stripe_pass_completed",
                  status: "active",
                  amountJpy: session.amount_total,
                });
              } catch {
                // Best-effort ops alert must never break Stripe webhook acknowledgement.
              }
            }
          }
          return { handled: true, duplicate: false, eventType: event.type };
        }
        if (
          session.mode === "payment" &&
          session.metadata?.payment_kind === "tip"
        ) {
          if (session.payment_status !== "paid") {
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const currency =
            typeof session.currency === "string"
              ? session.currency.toLowerCase()
              : "";
          if (
            currency !== "jpy" ||
            !isValidTipAmountJpy(session.amount_total)
          ) {
            console.warn(
              JSON.stringify({
                event: "stripe_tip_invalid_amount",
                eventType: event.type,
              }),
            );
            return { handled: true, duplicate: false, eventType: event.type };
          }
          const amountJpy = session.amount_total;
          const cheerTag: TipCheerTag = isOneOf(
            session.metadata?.cheer_tag,
            VALID_TIP_CHEER_TAGS,
          )
            ? session.metadata.cheer_tag
            : "none";
          const roleId: ShiftRoleId | null = isOneOf(
            session.metadata?.role_id,
            VALID_ROLE_IDS,
          )
            ? session.metadata.role_id
            : null;
          const guestId =
            session.client_reference_id?.trim() ||
            (typeof session.metadata?.guest_id === "string" &&
            session.metadata.guest_id.trim().length > 0
              ? session.metadata.guest_id.trim()
              : null);
          if (typeof store.recordCompletedTipEvent === "function") {
            await store.recordCompletedTipEvent({
              stripeSessionId: session.id,
              guestId,
              amountJpy,
              roleId,
              cheerTag,
              createdAt:
                typeof event.created === "number" &&
                Number.isFinite(event.created)
                  ? new Date(event.created * 1000).toISOString()
                  : new Date().toISOString(),
            });
          }
          console.info(
            JSON.stringify({
              event: "stripe_tip_completed",
              amountJpy,
              roleId,
              cheerTag,
            }),
          );
          if (onOpsAlert) {
            try {
              await onOpsAlert({
                kind: "stripe_tip_completed",
                status: "active",
                amountJpy,
                cheerTag,
              });
            } catch {
              // Best-effort ops alert must never break Stripe webhook acknowledgement.
            }
          }
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const subId =
          typeof session.subscription === "string"
            ? session.subscription
            : (session.subscription?.id ?? null);
        if (!subId) {
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const snapshot = await gateway.retrieveSubscription(subId);
        const fallbackGuestId =
          session.client_reference_id ??
          (typeof session.metadata?.guest_id === "string"
            ? session.metadata.guest_id
            : null);
        const guestId = await resolveGuestForSubscription({
          store,
          snapshot,
          fallbackGuestId,
        });
        if (!guestId) {
          console.warn(
            JSON.stringify({
              event: "stripe_webhook_orphan_customer",
              eventType: event.type,
            }),
          );
          return { handled: true, duplicate: false, eventType: event.type };
        }
        if (!isPriceAllowed(snapshot)) {
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const tosAcceptedAt =
          session.consent?.terms_of_service === "accepted"
            ? typeof event.created === "number" &&
              Number.isFinite(event.created)
              ? new Date(event.created * 1000).toISOString()
              : new Date().toISOString()
            : null;
        await store.upsertSubscriptionAndSyncPlanTier({
          stripeSubscriptionId: snapshot.id,
          guestId,
          stripeCustomerId: snapshot.customerId,
          priceId: snapshot.priceId,
          status: snapshot.status,
          currentPeriodEnd: snapshot.currentPeriodEnd,
          cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
          tosAcceptedAt,
        });
        console.info(
          JSON.stringify({
            event: "stripe_checkout_synced",
            status: snapshot.status,
          }),
        );
        if (onOpsAlert) {
          try {
            await onOpsAlert({
              kind: "stripe_checkout_synced",
              status: snapshot.status,
            });
          } catch {
            // Best-effort ops alert must never break Stripe webhook acknowledgement.
          }
        }
        return { handled: true, duplicate: false, eventType: event.type };
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        // Retrieve latest state from Stripe to guard against out-of-order webhook delivery.
        const snapshot = await gateway.retrieveSubscription(sub.id);
        if (!isPriceAllowed(snapshot)) {
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const guestId = await resolveGuestForSubscription({ store, snapshot });
        if (!guestId) {
          console.warn(
            JSON.stringify({
              event: "stripe_webhook_orphan_customer",
              eventType: event.type,
            }),
          );
          return { handled: true, duplicate: false, eventType: event.type };
        }
        await store.upsertSubscriptionAndSyncPlanTier({
          stripeSubscriptionId: snapshot.id,
          guestId,
          stripeCustomerId: snapshot.customerId,
          priceId: snapshot.priceId,
          status: snapshot.status,
          currentPeriodEnd: snapshot.currentPeriodEnd,
          cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
        });
        console.info(
          JSON.stringify({
            event: "stripe_subscription_synced",
            eventType: event.type,
            status: snapshot.status,
          }),
        );
        if (onOpsAlert && event.type === "customer.subscription.deleted") {
          try {
            await onOpsAlert({
              kind: "stripe_subscription_deleted",
              status: snapshot.status,
            });
          } catch {
            // Best-effort ops alert must never break Stripe webhook acknowledgement.
          }
        }
        return { handled: true, duplicate: false, eventType: event.type };
      }

      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = extractSubscriptionIdFromInvoice(invoice);
        if (!subId) {
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const snapshot = await gateway.retrieveSubscription(subId);
        if (!isPriceAllowed(snapshot)) {
          return { handled: true, duplicate: false, eventType: event.type };
        }
        const guestId = await resolveGuestForSubscription({ store, snapshot });
        if (guestId) {
          await store.upsertSubscriptionAndSyncPlanTier({
            stripeSubscriptionId: snapshot.id,
            guestId,
            stripeCustomerId: snapshot.customerId,
            priceId: snapshot.priceId,
            status: snapshot.status,
            currentPeriodEnd: snapshot.currentPeriodEnd,
            cancelAtPeriodEnd: snapshot.cancelAtPeriodEnd,
          });
          console.warn(
            JSON.stringify({
              event: "stripe_invoice_payment_failed",
              status: snapshot.status,
            }),
          );
          if (onOpsAlert) {
            try {
              await onOpsAlert({
                kind: "stripe_invoice_payment_failed",
                status: snapshot.status,
              });
            } catch {
              // Best-effort ops alert must never break Stripe webhook acknowledgement.
            }
          }
        }
        return { handled: true, duplicate: false, eventType: event.type };
      }

      default:
        return { handled: false, duplicate: false, eventType: event.type };
    }
  } catch (err: unknown) {
    // Release idempotency claim on transient error so Stripe retries can recover.
    await store.releaseWebhookEvent(event.id).catch(() => undefined);
    throw err;
  }
}
