import {
    dummyPaymentHandler,
    DefaultJobQueuePlugin,
    DefaultSchedulerPlugin,
    DefaultSearchPlugin,
    VendureConfig,
} from '@vendure/core';
import { defaultEmailHandlers, EmailPlugin, FileBasedTemplateLoader } from '@vendure/email-plugin';
import { AssetServerPlugin } from '@vendure/asset-server-plugin';
import { DashboardPlugin } from '@vendure/dashboard/plugin';
import { GraphiqlPlugin } from '@vendure/graphiql-plugin';
import { KeycloakPlugin } from '@datasolution/vendure-plugin-keycloak';
import { AdohiBridgePlugin } from './plugins/adhoi-bridge/adhoi-bridge.plugin';
import { StripePlugin } from '@vendure-community/stripe-plugin';
import 'dotenv/config';
import path from 'path';
import { 
    configureS3AssetStorage 
  } from '@vendure/asset-server-plugin'; 

const IS_DEV = process.env.APP_ENV === 'dev';
// PORT wins because hosting platforms inject it into the environment at runtime, and that
// must take precedence over any value baked into the .env file at scaffold time.
const serverPort = +process.env.PORT || +process.env.VENDURE_SERVER_PORT || 3000;

export const config: VendureConfig = {
    apiOptions: {
        port: serverPort,
        adminApiPath: 'admin-api',
        shopApiPath: 'shop-api',
        trustProxy: IS_DEV ? false : 1,
        // The following options are useful in development mode,
        // but are best turned off for production for security
        // reasons.
        ...(IS_DEV ? {
            adminApiDebug: true,
            shopApiDebug: true,
        } : {}),
    },
    authOptions: {
        tokenMethod: ['bearer', 'cookie'],
        superadminCredentials: {
            identifier: process.env.SUPERADMIN_USERNAME,
            password: process.env.SUPERADMIN_PASSWORD,
        },
        cookieOptions: {
          secret: process.env.COOKIE_SECRET,
          httpOnly: true,
          sameSite: 'lax',
          secure: !IS_DEV,
        },
    },
    dbConnectionOptions: {
        type: 'postgres',
        // See the README.md "Migrations" section for an explanation of
        // the `synchronize` and `migrations` options.
        synchronize: false,
        migrations: [path.join(__dirname, './migrations/*.+(js|ts)')],
        logging: false,
        database: process.env.DB_NAME,
        schema: process.env.DB_SCHEMA,
        host: process.env.DB_HOST,
        port: +process.env.DB_PORT,
        username: process.env.DB_USERNAME,
        password: process.env.DB_PASSWORD,
    },
    paymentOptions: {
        paymentMethodHandlers: [dummyPaymentHandler],
    },
    // When adding or altering custom field definitions, the database will
    // need to be updated. See the "Migrations" section in README.md.
    customFields: {},
    plugins: [
        AssetServerPlugin.init({ 
            route: 'assets', 
            assetUploadDir: path.join(__dirname, '../static/assets'), 
            assetUrlPrefix: 'https://adohi.s3.gra.io.cloud.ovh.net/assets/', 
            // S3-Compatible Storage Configuration
            // Dynamically switches between local storage and S3 based on environment
            storageStrategyFactory: process.env.S3_BUCKET
              ? configureS3AssetStorage({ 
                  bucket: process.env.S3_BUCKET, 
                  credentials: { 
                    accessKeyId: process.env.S3_ACCESS_KEY_ID!, 
                    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!, 
                  }, 
                  nativeS3Configuration: { 
                    // Platform-specific endpoint configuration
                    endpoint: process.env.S3_ENDPOINT, 
                    region: process.env.S3_REGION, 
                    forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true', 
                    signatureVersion: 'v4', 
                  }, 
                }) 
              : undefined, // Fallback to local storage when S3 not configured
          }),
        GraphiqlPlugin.init(),
        AssetServerPlugin.init({
            route: 'assets',
            assetUploadDir: path.join(__dirname, '../static/assets'),
            // For local dev, the correct value for assetUrlPrefix should
            // be guessed correctly, but for production it will usually need
            // to be set manually to match your production url.
            assetUrlPrefix: IS_DEV ? undefined : 'https://www.my-shop.com/assets/',
        }),
        DefaultSchedulerPlugin.init(),
        DefaultJobQueuePlugin.init({ useDatabaseForBuffer: true }),
        DefaultSearchPlugin.init({ bufferUpdates: false, indexStockStatus: true }),
        EmailPlugin.init({
            devMode: true,
            outputPath: path.join(__dirname, '../static/email/test-emails'),
            route: 'mailbox',
            handlers: defaultEmailHandlers,
            templateLoader: new FileBasedTemplateLoader(path.join(__dirname, '../static/email/templates')),
            globalTemplateVars: {
                // The following variables will change depending on your storefront implementation.
                // Here we are assuming a storefront running at http://localhost:8080.
                fromAddress: '"example" <noreply@example.com>',
                verifyEmailAddressUrl: 'http://localhost:8080/verify',
                passwordResetUrl: 'http://localhost:8080/password-reset',
                changeEmailAddressUrl: 'http://localhost:8080/verify-email-address-change'
            },
        }),
        DashboardPlugin.init({
            route: 'dashboard',
            appDir: IS_DEV
                ? path.join(__dirname, '../dist/dashboard')
                : path.join(__dirname, 'dashboard'),
        }),
        StripePlugin.init({
            skipPaymentIntentsWithoutExpectedMetadata: true,
        }),
        AdohiBridgePlugin,
        ...keycloakPlugin(),
    ],
};

function keycloakPlugin() {
    const serverUrl = process.env.KEYCLOAK_SERVER_URL;
    const realm = process.env.KEYCLOAK_REALM;
    const adminClientId = process.env.KEYCLOAK_ADMIN_CLIENT_ID;
    const adminClientSecret = process.env.KEYCLOAK_ADMIN_CLIENT_SECRET;
    const adminRedirectUri = process.env.KEYCLOAK_ADMIN_REDIRECT_URI;
    const shopClientId = process.env.KEYCLOAK_SHOP_CLIENT_ID;
    const shopClientSecret = process.env.KEYCLOAK_SHOP_CLIENT_SECRET;
    const shopRedirectUri = process.env.KEYCLOAK_SHOP_REDIRECT_URI;

    if (!serverUrl || !realm || !adminClientId || !adminClientSecret || !adminRedirectUri) {
        // Native Vendure login remains available. Keycloak is registered only when configured.
        return [];
    }

    return [
        KeycloakPlugin.init({
            serverUrl,
            realm,
            adminClient: {
                clientId: adminClientId,
                clientSecret: adminClientSecret,
                redirectUri: adminRedirectUri,
            },
            ...(shopClientId && shopClientSecret && shopRedirectUri
                ? {
                    shopClient: {
                        clientId: shopClientId,
                        clientSecret: shopClientSecret,
                        redirectUri: shopRedirectUri,
                    },
                }
                : {}),
            autoRegisterShopCustomers: true,
        }),
    ];
}
