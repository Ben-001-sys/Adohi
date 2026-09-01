import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import {
    ChannelService,
    LanguageCode,
    Logger,
    PaymentMethodService,
    ProcessContext,
    RequestContextService,
} from '@vendure/core';

import { loggerCtx } from './constants';
import { stripePaymentMethodHandler } from './stripe.handler';

@Injectable()
export class StripePaymentMethodBootstrap implements OnApplicationBootstrap {
    constructor(
        private processContext: ProcessContext,
        private paymentMethodService: PaymentMethodService,
        private requestContextService: RequestContextService,
        private channelService: ChannelService,
    ) {}

    async onApplicationBootstrap(): Promise<void> {
        if (this.processContext.isWorker) {
            return;
        }
        const apiKey = process.env.STRIPE_SECRET_KEY?.trim();
        const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
        if (!apiKey || !webhookSecret) {
            Logger.warn(
                'STRIPE_SECRET_KEY or STRIPE_WEBHOOK_SECRET is not set. Add both to vendure/apps/server/.env, then restart Vendure so the Stripe payment method can be created.',
                loggerCtx,
            );
            return;
        }

        try {
            const channel = await this.channelService.getDefaultChannel();
            const ctx = await this.requestContextService.create({
                apiType: 'admin',
                channelOrToken: channel,
            });
            const handlerArgs = [
                { name: 'apiKey', value: apiKey },
                { name: 'webhookSecret', value: webhookSecret },
            ];
            const existing = (await this.paymentMethodService.findAll(ctx)).items.find(
                method => method.handler.code === stripePaymentMethodHandler.code,
            );
            if (existing) {
                await this.paymentMethodService.update(ctx, {
                    id: existing.id,
                    enabled: true,
                    handler: {
                        code: stripePaymentMethodHandler.code,
                        arguments: handlerArgs,
                    },
                });
                Logger.info(`Updated Stripe payment method ${existing.code}`, loggerCtx);
                return;
            }
            await this.paymentMethodService.create(ctx, {
                code: 'stripe',
                enabled: true,
                handler: {
                    code: stripePaymentMethodHandler.code,
                    arguments: handlerArgs,
                },
                translations: [
                    {
                        languageCode: LanguageCode.en,
                        name: 'Stripe',
                        description: 'Pay with card via Stripe',
                    },
                ],
            });
            Logger.info('Created Stripe payment method', loggerCtx);
        } catch (error) {
            Logger.error(
                `Unable to ensure Stripe payment method: ${error instanceof Error ? error.message : String(error)}`,
                loggerCtx,
            );
        }
    }
}
