import {
  ChannelService,
  EventBus,
  FulfillmentStateTransitionEvent,
  LanguageCode,
  Logger,
  OrderStateTransitionEvent,
  PaymentMethodService,
  PluginCommonModule,
  ProcessContext,
  ProductEvent,
  PromotionEvent,
  RequestContextService,
  VendurePlugin,
} from "@vendure/core";
import { createHmac } from "node:crypto";

const loggerCtx = "AdohiBridgePlugin";
const STRIPE_HANDLER_CODE = "stripe";

function postEvent(type: string, payload: Record<string, unknown>): void {
  const url = process.env.ADOHI_CORE_EVENTS_URL;
  const secret = process.env.ADOHI_EVENTS_SECRET;
  if (!url || !secret) {
    return;
  }
  const body = JSON.stringify({ type, payload });
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  void fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-adhoi-signature": signature,
    },
    body,
  }).catch((error: unknown) => {
    Logger.warn(`Failed to deliver ${type}: ${error instanceof Error ? error.message : String(error)}`, loggerCtx);
  });
}

@VendurePlugin({
  imports: [PluginCommonModule],
  compatibility: "^3.0.0",
})
export class AdohiBridgePlugin {
  constructor(
    private readonly eventBus: EventBus,
    private readonly processContext: ProcessContext,
    private readonly paymentMethodService: PaymentMethodService,
    private readonly requestContextService: RequestContextService,
    private readonly channelService: ChannelService,
  ) {}

  onApplicationBootstrap(): void {
    this.eventBus.ofType(ProductEvent).subscribe((event) => {
      postEvent("product.changed", { productId: event.entity.id, type: event.type });
    });
    this.eventBus.ofType(OrderStateTransitionEvent).subscribe((event) => {
      postEvent("order.state_changed", {
        orderId: event.order.id,
        code: event.order.code,
        from: event.fromState,
        to: event.toState,
      });
    });
    this.eventBus.ofType(FulfillmentStateTransitionEvent).subscribe((event) => {
      postEvent("fulfillment.changed", { fulfillmentId: event.fulfillment.id, to: event.toState });
    });
    this.eventBus.ofType(PromotionEvent).subscribe((event) => {
      postEvent("promotion.changed", { promotionId: event.entity.id, type: event.type });
    });
    Logger.info("Adohi event bridge registered", loggerCtx);
    void this.ensureStripePaymentMethod();
  }

  private async ensureStripePaymentMethod(): Promise<void> {
    if (this.processContext.isWorker) {
      return;
    }
    const apiKey = process.env.STRIPE_SECRET_KEY?.trim();
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
    if (!apiKey || !webhookSecret) {
      Logger.warn(
        "STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is not set. Add both to vendure/apps/server/.env and restart Vendure.",
        loggerCtx,
      );
      return;
    }

    try {
      const channel = await this.channelService.getDefaultChannel();
      const ctx = await this.requestContextService.create({
        apiType: "admin",
        channelOrToken: channel,
      });
      const handlerArgs = [
        { name: "apiKey", value: apiKey },
        { name: "webhookSecret", value: webhookSecret },
      ];
      const existing = (await this.paymentMethodService.findAll(ctx)).items.find(
        (method) => method.handler.code === STRIPE_HANDLER_CODE,
      );
      if (existing) {
        await this.paymentMethodService.update(ctx, {
          id: existing.id,
          enabled: true,
          handler: {
            code: STRIPE_HANDLER_CODE,
            arguments: handlerArgs,
          },
        });
        Logger.info(`Updated Stripe payment method ${existing.code}`, loggerCtx);
        return;
      }
      await this.paymentMethodService.create(ctx, {
        code: "stripe",
        enabled: true,
        handler: {
          code: STRIPE_HANDLER_CODE,
          arguments: handlerArgs,
        },
        translations: [
          {
            languageCode: LanguageCode.en,
            name: "Stripe",
            description: "Pay with card via Stripe",
          },
        ],
      });
      Logger.info("Created Stripe payment method", loggerCtx);
    } catch (error) {
      Logger.error(
        `Unable to ensure Stripe payment method: ${error instanceof Error ? error.message : String(error)}`,
        loggerCtx,
      );
    }
  }
}
