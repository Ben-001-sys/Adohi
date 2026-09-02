import { Inject, Injectable, Logger, forwardRef } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { createHmac, timingSafeEqual } from "node:crypto";
import { DataSource, Repository } from "typeorm";
import { AuditService } from "../audit/audit.service";
import type { AuthorizationContext } from "../authorization/authorization-context";
import { CapabilityKey, ObjectLinkKind, SpaceType } from "../common/enums";
import { forbidden, invalidContext, notFound, unauthenticated, unprocessable, conflict } from "../common/errors";
import { generateId, slugify, uniqueSlug } from "../common/ids";
import { COMMERCE_PROVIDER } from "../common/tokens";
import { ExternalReferencesService } from "../external-references/external-references.service";
import { ToolsService } from "../tools/tools.service";
import { RelationshipsService } from "../relationships/relationships.service";
import type {
  AddressInput,
  CollectionRecord,
  CommerceProvider,
  OrderRecord,
  ProductRecord,
  ShopSession,
} from "./commerce-provider";
import {
  CATALOG_OWNER_ID,
  CATALOG_OWNER_TYPE,
  DEFAULT_CHANNEL_TOKEN,
  DEFAULT_RETURN_POLICY,
  EXTERNAL_TYPE,
  VENDURE_PROVIDER,
} from "./commerce.constants";
import { hashPayload, OutboxService } from "./outbox.service";
import { CommercePolicySnapshotEntity } from "./persistence/commerce-policy-snapshot.entity";
import { CommercePolicyEntity } from "./persistence/commerce-policy.entity";
import { CommerceSessionEntity } from "./persistence/commerce-session.entity";
import { CommerceStoreEntity } from "./persistence/commerce-store.entity";
import { IdempotencyKeyEntity } from "./persistence/idempotency-key.entity";

function isStripePaymentCode(code: string): boolean {
  return code === "stripe" || code.startsWith("stripe");
}

function isSettledPayment(order: OrderRecord): boolean {
  return (
    ["PaymentAuthorized", "PaymentSettled"].includes(order.state) ||
    ["Authorized", "Settled"].includes(order.paymentState ?? "")
  );
}

export type AdohiProduct = {
  id: string;
  providerRef: string;
  name: string;
  slug: string;
  description: string;
  enabled: boolean;
  imageUrl: string | null;
  imageUrls: string[];
  seller: string;
  price: { amount: number; currency: string };
  availability: string;
  variants: ProductRecord["variants"];
  optionGroups: ProductRecord["optionGroups"];
  collections: ProductRecord["collections"];
};

export type AdohiCart = OrderRecord & { id: string; providerRef: string | null };
export type AdohiOrder = OrderRecord & { id: string; providerRef: string };

@Injectable()
export class CommerceService {
  private readonly logger = new Logger(CommerceService.name);

  constructor(
    @Inject(COMMERCE_PROVIDER) private readonly provider: CommerceProvider,
    private readonly refs: ExternalReferencesService,
    private readonly tools: ToolsService,
    @Inject(forwardRef(() => RelationshipsService)) private readonly relationships: RelationshipsService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly dataSource: DataSource,
    @InjectRepository(CommerceSessionEntity) private readonly sessions: Repository<CommerceSessionEntity>,
    @InjectRepository(CommerceStoreEntity) private readonly stores: Repository<CommerceStoreEntity>,
    @InjectRepository(CommercePolicyEntity) private readonly policies: Repository<CommercePolicyEntity>,
    @InjectRepository(CommercePolicySnapshotEntity) private readonly snapshots: Repository<CommercePolicySnapshotEntity>,
    @InjectRepository(IdempotencyKeyEntity) private readonly idempotency: Repository<IdempotencyKeyEntity>,
  ) {}

  private requireAuth(ctx?: AuthorizationContext) {
    if (!ctx?.principal) {
      throw unauthenticated();
    }
    return ctx;
  }

  private requireCapability(ctx: AuthorizationContext, capability: string) {
    if (!ctx.capabilities.includes(capability)) {
      throw forbidden();
    }
  }

  private requireBusiness(ctx: AuthorizationContext) {
    this.requireAuth(ctx);
    if (!ctx.space || ctx.space.type !== SpaceType.BUSINESS) {
      throw forbidden("Seller commerce requires a Business Space");
    }
    return ctx.space;
  }

  private toAdohiProduct(record: ProductRecord, referenceId: string): AdohiProduct {
    const variant = record.variants[0];
    return {
      id: referenceId,
      providerRef: record.id,
      name: record.name,
      slug: record.slug,
      description: record.description,
      enabled: record.enabled,
      imageUrl: record.imageUrl,
      imageUrls: record.imageUrls ?? [],
      seller: record.sellerName ?? "Default Seller",
      price: variant?.priceWithTax ?? { amount: 0, currency: "USD" },
      availability: variant?.stockLevel ?? "UNAVAILABLE",
      variants: record.variants,
      optionGroups: record.optionGroups,
      collections: record.collections,
    };
  }

  private async bindProduct(record: ProductRecord, ownerType: string, ownerId: string) {
    const reference = await this.refs.ensure({
      ownerType,
      ownerId,
      provider: VENDURE_PROVIDER,
      externalType: EXTERNAL_TYPE.product,
      externalId: record.id,
      metadata: { name: record.name, slug: record.slug, imageUrl: record.imageUrl },
    });
    return this.toAdohiProduct(record, reference.id);
  }

  async listProducts(query: { skip?: number; take?: number; term?: string; collectionId?: string }) {
    const page = await this.provider.listProducts(query);
    const items = await Promise.all(page.items.map((item) => this.bindProduct(item, CATALOG_OWNER_TYPE, CATALOG_OWNER_ID)));
    return { items, totalItems: page.totalItems, skip: page.skip, take: page.take };
  }

  async getProduct(id: string): Promise<AdohiProduct> {
    if (id.includes("-")) {
      const byAdohi = await this.refs.findById(id);
      if (byAdohi && byAdohi.provider === VENDURE_PROVIDER && byAdohi.externalType === EXTERNAL_TYPE.product) {
        const record = await this.provider.getProduct(byAdohi.externalId);
        return this.toAdohiProduct(record, byAdohi.id);
      }
    }
    const record = await this.provider.getProduct(id);
    return this.bindProduct(record, CATALOG_OWNER_TYPE, CATALOG_OWNER_ID);
  }

  async listCollections() {
    const items = await this.provider.listCollections();
    return { items: items.filter((item) => item.slug !== "__root_collection__") };
  }

  async getCollection(id: string): Promise<CollectionRecord> {
    return this.provider.getCollection(id);
  }

  private async loadSession(ctx: AuthorizationContext): Promise<{ row: CommerceSessionEntity; session: ShopSession }> {
    const space = ctx.space;
    if (!space) {
      throw invalidContext();
    }
    let row = await this.sessions.findOne({ where: { principalId: ctx.principal.id, spaceId: space.id } });
    if (!row) {
      row = await this.sessions.save(
        this.sessions.create({
          id: generateId(),
          principalId: ctx.principal.id,
          spaceId: space.id,
          shopToken: null,
          orderCode: null,
          channelToken: DEFAULT_CHANNEL_TOKEN,
        }),
      );
    }
    return { row, session: { token: row.shopToken, channelToken: row.channelToken } };
  }

  private async saveSession(row: CommerceSessionEntity, session: ShopSession, order?: OrderRecord | null) {
    row.shopToken = session.token;
    if (order?.code) {
      row.orderCode = order.code;
    }
    row.channelToken = session.channelToken;
    await this.sessions.save(row);
  }

  private async wrapCart(order: OrderRecord | null): Promise<AdohiCart | { id: null; lines: []; totalQuantity: number }> {
    if (!order) {
      return { id: null, lines: [], totalQuantity: 0 };
    }
    return { ...order, id: order.code, providerRef: order.id };
  }

  async getCart(ctx: AuthorizationContext) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const loaded = await this.loadSession(authed);
    const result = await this.provider.getActiveOrder(loaded.session);
    await this.saveSession(loaded.row, result.session, result.value);
    return this.wrapCart(result.value);
  }

  async addCartItem(ctx: AuthorizationContext, variantId: string, quantity: number) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const loaded = await this.loadSession(authed);
    const result = await this.provider.addItem(loaded.session, variantId, quantity);
    await this.saveSession(loaded.row, result.session, result.value);
    if (result.value) {
      for (const line of result.value.lines) {
        try {
          const product = await this.getProduct(line.productId);
          await this.tools.rememberReference(authed, "external_reference", product.id, ObjectLinkKind.CARTED);
        } catch {
          continue;
        }
      }
    }
    return this.wrapCart(result.value);
  }

  async adjustCartItem(ctx: AuthorizationContext, lineId: string, quantity: number) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const loaded = await this.loadSession(authed);
    const result =
      quantity <= 0
        ? await this.provider.removeLine(loaded.session, lineId)
        : await this.provider.adjustLine(loaded.session, lineId, quantity);
    await this.saveSession(loaded.row, result.session, result.value);
    return this.wrapCart(result.value);
  }

  async shippingMethods(ctx: AuthorizationContext) {
    const authed = this.requireAuth(ctx);
    const loaded = await this.loadSession(authed);
    const result = await this.provider.shippingMethods(loaded.session);
    await this.saveSession(loaded.row, result.session);
    return { items: result.value };
  }

  async paymentMethods(ctx: AuthorizationContext) {
    const authed = this.requireAuth(ctx);
    const loaded = await this.loadSession(authed);
    const result = await this.provider.paymentMethods(loaded.session);
    await this.saveSession(loaded.row, result.session);
    return { items: result.value };
  }

  async checkout(ctx: AuthorizationContext, input: {
    email: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    shippingAddress: AddressInput;
    billingAddress?: AddressInput;
    shippingMethodId: string;
    paymentMethodCode?: string;
    couponCode?: string;
  }, idempotencyKey?: string, correlationId = "") {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    if (idempotencyKey) {
      const existing = await this.idempotency.findOne({
        where: { principalId: authed.principal.id, operation: "checkout", key: idempotencyKey },
      });
      if (existing) {
        if (existing.requestHash !== hashPayload(input)) {
          throw conflict("Idempotency key reused with a different payload");
        }
        return existing.response;
      }
    }
    const loaded = await this.loadSession(authed);
    let session = loaded.session;
    const active = await this.provider.getActiveOrder(session);
    session = active.session;
    if (!active.value?.lines.length) {
      throw unprocessable("Cart is empty");
    }
    if (input.couponCode) {
      const coupon = await this.provider.applyCoupon(session, input.couponCode);
      session = coupon.session;
    }
    const customer = await this.provider.setCustomer(session, {
      emailAddress: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      phoneNumber: input.phoneNumber,
    });
    session = customer.session;
    const shipping = await this.provider.setShippingAddress(session, input.shippingAddress);
    session = shipping.session;
    const billing = await this.provider.setBillingAddress(session, input.billingAddress ?? input.shippingAddress);
    session = billing.session;
    const method = await this.provider.setShippingMethod(session, input.shippingMethodId);
    session = method.session;
    if (method.value.state === "AddingItems") {
      const arranged = await this.provider.transitionOrder(session, "ArrangingPayment");
      session = arranged.session;
    }
    const methods = await this.provider.paymentMethods(session);
    session = methods.session;
    const stripeMethod = methods.value.find((item) => item.isEligible && isStripePaymentCode(item.code));
    const methodCode = input.paymentMethodCode ?? stripeMethod?.code ?? "standard-payment";
    if (isStripePaymentCode(methodCode)) {
      const intent = await this.provider.createStripePaymentIntent(session);
      session = intent.session;
      await this.saveSession(loaded.row, session, intent.value.order);
      return {
        ...intent.value.order,
        id: intent.value.order.code,
        providerRef: intent.value.order.id,
        requiresAction: true,
        clientSecret: intent.value.clientSecret,
        publishableKey: process.env.STRIPE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? null,
        paymentProvider: "stripe",
      };
    }
    const paid = await this.provider.addPayment(session, methodCode);
    session = paid.session;
    await this.saveSession(loaded.row, session, paid.value);
    if (!isSettledPayment(paid.value)) {
      throw unprocessable("Payment was not accepted", { state: paid.value.state, paymentState: paid.value.paymentState });
    }
    const response = await this.recordSettledOrder(authed, paid.value, correlationId);
    if (idempotencyKey) {
      await this.idempotency.save(
        this.idempotency.create({
          id: generateId(),
          key: idempotencyKey,
          principalId: authed.principal.id,
          operation: "checkout",
          requestHash: hashPayload(input),
          response,
        }),
      );
    }
    return response;
  }

  async finalizeCheckout(ctx: AuthorizationContext, orderCode: string, correlationId = "") {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const loaded = await this.loadSession(authed);
    const byCode = await this.provider.getOrderByCode(loaded.session, orderCode);
    await this.saveSession(loaded.row, byCode.session);
    if (!isSettledPayment(byCode.value)) {
      throw unprocessable("Payment is still processing", { state: byCode.value.state, paymentState: byCode.value.paymentState });
    }
    return this.recordSettledOrder(authed, byCode.value, correlationId);
  }

  private async recordSettledOrder(authed: AuthorizationContext, paid: OrderRecord, correlationId: string) {
    const reference = await this.refs.ensure({
      ownerType: "Principal",
      ownerId: authed.principal.id,
      provider: VENDURE_PROVIDER,
      externalType: EXTERNAL_TYPE.order,
      externalId: paid.id,
      scope: authed.space?.id ?? null,
      metadata: { code: paid.code, state: paid.state },
    });
    await this.snapshotPolicies(reference.id, authed.space?.id);
    await this.rememberPurchase(authed, paid, reference.id, correlationId);
    if (authed.space?.id) {
      await this.relationships.ensureCustomer(authed.principal.id, authed.space.id, correlationId);
    }
    await this.outbox.enqueue("order.placed", {
      orderId: paid.id,
      code: paid.code,
      principalId: authed.principal.id,
      spaceId: authed.space?.id,
      total: paid.total,
    });
    return { ...paid, id: reference.id, providerRef: paid.id };
  }

  private async snapshotPolicies(orderReferenceId: string, spaceId?: string) {
    if (!spaceId) return;
    const kinds = ["return", "refund", "warranty", "delivery", "fee"];
    for (const kind of kinds) {
      const policy = await this.latestPolicy(spaceId, kind);
      await this.snapshots.save(
        this.snapshots.create({
          id: generateId(),
          orderReferenceId,
          spaceId,
          kind,
          version: policy.version,
          document: policy.document,
        }),
      );
    }
  }

  private async rememberPurchase(ctx: AuthorizationContext, order: OrderRecord, adohiOrderId: string, correlationId: string) {
    for (const line of order.lines) {
      let adohiProductId: string | null = null;
      try {
        const product = await this.getProduct(line.productId);
        adohiProductId = product.id;
      } catch {
        adohiProductId = null;
      }
      await this.tools.createOwnedItem(ctx, {
        title: line.productName,
        metadata: {
          orderCode: order.code,
          provider: VENDURE_PROVIDER,
          productId: line.productId,
          adohiProductId,
          variantId: line.variantId,
          sku: line.sku,
          quantity: line.quantity,
        },
        subjectType: adohiProductId ? "external_reference" : undefined,
        subjectId: adohiProductId ?? undefined,
      });
    }
    await this.dataSource.transaction(async (manager) => {
      await this.audit.record(manager, {
        actorPrincipalId: ctx.principal.id,
        action: "commerce.order.placed",
        targetType: "Order",
        targetId: adohiOrderId,
        correlationId,
        context: { spaceId: ctx.space?.id, accountId: ctx.account?.id },
        metadata: { code: order.code, providerRef: order.id },
      });
    });
  }

  async listOrders(ctx: AuthorizationContext) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const loaded = await this.loadSession(authed);
    const result = await this.provider.listBuyerOrders(loaded.session);
    await this.saveSession(loaded.row, result.session);
    const refs = await this.refs.findByOwnerType("Principal", authed.principal.id, VENDURE_PROVIDER, EXTERNAL_TYPE.order);
    const items = await Promise.all(
      result.value.map(async (order) => {
        const existing = refs.find((ref) => ref.externalId === order.id);
        const reference =
          existing ??
          (await this.refs.ensure({
            ownerType: "Principal",
            ownerId: authed.principal.id,
            provider: VENDURE_PROVIDER,
            externalType: EXTERNAL_TYPE.order,
            externalId: order.id,
            scope: authed.space?.id ?? null,
            metadata: { code: order.code },
          }));
        return { ...order, id: reference.id, providerRef: order.id };
      }),
    );
    return { items };
  }

  async getOrder(ctx: AuthorizationContext, id: string) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.COMMERCE_ENABLED);
    const reference = await this.refs.findById(id);
    const loaded = await this.loadSession(authed);
    if (reference && reference.ownerId === authed.principal.id) {
      const order = await this.provider.getAdminOrder(reference.externalId).catch(async () => {
        const byCode = await this.provider.getOrderByCode(loaded.session, String(reference.metadata.code ?? reference.externalId));
        return byCode.value;
      });
      return { ...order, id: reference.id, providerRef: order.id };
    }
    const byCode = await this.provider.getOrderByCode(loaded.session, id);
    return { ...byCode.value, id: byCode.value.code, providerRef: byCode.value.id };
  }

  async saveProduct(ctx: AuthorizationContext, productId: string, correlationId: string) {
    const authed = this.requireAuth(ctx);
    this.requireCapability(authed, CapabilityKey.TOOLS_MANAGE);
    const product = await this.getProduct(productId);
    const saved = await this.tools.capture(
      authed,
      {
        objectType: "product",
        source: VENDURE_PROVIDER,
        externalId: product.id,
        title: product.name,
        metadata: { providerRef: product.providerRef, slug: product.slug, imageUrl: product.imageUrl },
      },
      correlationId,
    );
    return saved;
  }

  async ensureStore(ctx: AuthorizationContext) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    let store = await this.stores.findOne({ where: { spaceId: space.id } });
    if (!store) {
      store = await this.stores.save(
        this.stores.create({
          id: generateId(),
          spaceId: space.id,
          name: `${space.name} store`,
          status: "ACTIVE",
          channelToken: DEFAULT_CHANNEL_TOKEN,
        }),
      );
      await this.refs.ensure({
        ownerType: "Space",
        ownerId: space.id,
        provider: VENDURE_PROVIDER,
        externalType: EXTERNAL_TYPE.channel,
        externalId: DEFAULT_CHANNEL_TOKEN,
        metadata: { storeId: store.id },
      });
    }
    return store;
  }

  async listSellerProducts(ctx: AuthorizationContext, query: { skip?: number; take?: number }) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    await this.ensureStore(ctx);
    const refs = await this.refs.findByOwnerType("Space", space.id, VENDURE_PROVIDER, EXTERNAL_TYPE.product);
    const skip = query.skip ?? 0;
    const take = query.take ?? 50;
    const slice = refs.slice(skip, skip + take);
    const items: AdohiProduct[] = [];
    for (const reference of slice) {
      try {
        const record = await this.provider.getProduct(reference.externalId);
        items.push(this.toAdohiProduct(record, reference.id));
      } catch {
        continue;
      }
    }
    return { items, totalItems: refs.length, skip, take };
  }

  async uploadSellerAssets(
    ctx: AuthorizationContext,
    files: Array<{ buffer: Buffer; originalname: string; mimetype: string }>,
  ) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    const items = await this.provider.createAssets(
      files.map((file) => ({
        buffer: file.buffer,
        filename: file.originalname || "image.png",
        mimetype: file.mimetype || "application/octet-stream",
      })),
    );
    return { items };
  }

  async createSellerProduct(ctx: AuthorizationContext, input: {
    name: string;
    slug?: string;
    description?: string;
    price: number;
    sku?: string;
    stockOnHand?: number;
    enabled?: boolean;
    featuredAssetId?: string;
    assetIds?: string[];
    collectionIds?: string[];
    optionGroups?: Array<{ name: string; options: string[] }>;
    variants?: Array<{ name?: string; sku?: string; price: number; stockOnHand?: number; optionValues?: string[] }>;
  }, correlationId: string) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    await this.ensureStore(ctx);
    const slug = input.slug?.trim() ? slugify(input.slug) : uniqueSlug(input.name);
    const record = await this.provider.createProduct({ ...input, slug });
    const product = await this.bindProduct(record, "Space", space.id);
    await this.outbox.enqueue("product.created", { spaceId: space.id, productId: record.id });
    this.logger.log({ event: "commerce.product.created", spaceId: space.id, productId: record.id, correlationId });
    return product;
  }

  async updateSellerProduct(ctx: AuthorizationContext, id: string, input: UpdateProductInputLike, correlationId: string) {
    const record = await this.requireSellerProduct(ctx, id);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    const updated = await this.provider.updateProduct(record.externalId, input);
    return this.toAdohiProduct(updated, record.id);
  }

  async deleteSellerProduct(ctx: AuthorizationContext, id: string) {
    const record = await this.requireSellerProduct(ctx, id);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    await this.provider.deleteProduct(record.externalId);
    return { deleted: true };
  }

  async updateSellerVariant(ctx: AuthorizationContext, productId: string, variantId: string, input: {
    price?: number;
    stockOnHand?: number;
    sku?: string;
    enabled?: boolean;
    name?: string;
  }) {
    const record = await this.requireSellerProduct(ctx, productId);
    this.requireCapability(ctx, input.stockOnHand !== undefined ? CapabilityKey.COMMERCE_INVENTORY_MANAGE : CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    void record;
    return this.provider.updateVariant(variantId, input);
  }

  async sellerInventory(ctx: AuthorizationContext) {
    const listed = await this.listSellerProducts(ctx, {});
    this.requireCapability(ctx, CapabilityKey.COMMERCE_INVENTORY_MANAGE);
    return {
      items: listed.items.flatMap((product) =>
        product.variants.map((variant) => ({
          productId: product.id,
          productName: product.name,
          variantId: variant.id,
          variantName: variant.name,
          sku: variant.sku,
          stockOnHand: variant.stockOnHand ?? null,
          available: variant.stockLevel,
        })),
      ),
    };
  }

  async sellerOrders(ctx: AuthorizationContext, query: { skip?: number; take?: number; state?: string }) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_ORDERS_MANAGE);
    const owned = await this.ownedProductIds(space.id);
    const page = await this.provider.listSellerOrders(query);
    const items = page.items.filter((order) => order.lines.some((line) => owned.has(line.productId)));
    return { items, totalItems: items.length, skip: query.skip ?? 0, take: query.take ?? 24 };
  }

  async sellerOrder(ctx: AuthorizationContext, id: string) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_ORDERS_MANAGE);
    const order = await this.provider.getAdminOrder(id);
    const owned = await this.ownedProductIds(space.id);
    if (!order.lines.some((line) => owned.has(line.productId))) {
      throw forbidden();
    }
    return order;
  }

  async fulfill(ctx: AuthorizationContext, id: string, input: { lines: Array<{ orderLineId: string; quantity: number }>; method?: string; trackingCode?: string }, idempotencyKey?: string) {
    const order = await this.sellerOrder(ctx, id);
    if (idempotencyKey) {
      const existing = await this.idempotency.findOne({
        where: { principalId: ctx.principal.id, operation: "fulfill", key: idempotencyKey },
      });
      if (existing) return existing.response;
    }
    const updated = await this.provider.fulfillOrder(order.id, input);
    await this.outbox.enqueue("fulfillment.changed", { orderId: updated.id, state: updated.state });
    if (idempotencyKey) {
      await this.idempotency.save(
        this.idempotency.create({
          id: generateId(),
          key: idempotencyKey,
          principalId: ctx.principal.id,
          operation: "fulfill",
          requestHash: hashPayload(input),
          response: updated,
        }),
      );
    }
    return updated;
  }

  async sellerCustomers(ctx: AuthorizationContext) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_ORDERS_MANAGE);
    const customers = await this.provider.listCustomers();
    return {
      items: customers.map((customer) => ({
        id: customer.id,
        name: `${customer.firstName} ${customer.lastName}`.trim(),
        email: maskEmail(customer.emailAddress),
      })),
    };
  }

  async listPromotions(ctx: AuthorizationContext) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PROMOTIONS_MANAGE);
    return { items: await this.provider.listPromotions() };
  }

  async createPromotion(ctx: AuthorizationContext, input: {
    name: string;
    couponCode?: string;
    enabled?: boolean;
    percentOff?: number;
    startsAt?: string;
    endsAt?: string;
  }) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PROMOTIONS_MANAGE);
    const created = await this.provider.createPromotion(input);
    await this.outbox.enqueue("promotion.changed", { id: created.id });
    return created;
  }

  async updatePromotion(ctx: AuthorizationContext, id: string, input: Partial<{ name: string; couponCode?: string; enabled?: boolean }>) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PROMOTIONS_MANAGE);
    return this.provider.updatePromotion(id, input);
  }

  async listChannels(ctx: AuthorizationContext) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_CHANNELS_MANAGE);
    return { items: await this.provider.listChannels() };
  }

  async dashboard(ctx: AuthorizationContext) {
    this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_ANALYTICS);
    const [products, orders, inventory] = await Promise.all([
      this.listSellerProducts(ctx, {}),
      this.sellerOrders(ctx, {}),
      this.sellerInventory(ctx),
    ]);
    const pending = orders.items.filter((order) => ["PaymentAuthorized", "PaymentSettled", "ArrangingFulfillment"].includes(order.state));
    const lowStock = inventory.items.filter((item) => (item.stockOnHand ?? 0) > 0 && (item.stockOnHand ?? 0) <= 3);
    return {
      productCount: products.totalItems,
      orderCount: orders.items.length,
      pendingFulfillment: pending.length,
      lowStock: lowStock.length,
      recentOrders: orders.items.slice(0, 5),
    };
  }

  async latestPolicy(spaceId: string, kind: string) {
    const rows = await this.policies.find({ where: { spaceId, kind }, order: { version: "DESC" }, take: 1 });
    if (rows[0]) {
      return rows[0];
    }
    return {
      id: "default",
      spaceId,
      kind,
      version: 1,
      document: kind === "return" || kind === "refund" ? DEFAULT_RETURN_POLICY : { summary: "Default policy" },
      status: "ACTIVE",
    };
  }

  async upsertPolicy(ctx: AuthorizationContext, kind: string, document: Record<string, unknown>) {
    const space = this.requireBusiness(ctx);
    this.requireCapability(ctx, CapabilityKey.COMMERCE_PRODUCTS_MANAGE);
    const current = await this.policies.find({ where: { spaceId: space.id, kind }, order: { version: "DESC" }, take: 1 });
    const version = (current[0]?.version ?? 0) + 1;
    return this.policies.save(
      this.policies.create({
        id: generateId(),
        spaceId: space.id,
        kind,
        version,
        document,
        status: "ACTIVE",
      }),
    );
  }

  async requestReturn(ctx: AuthorizationContext, orderId: string, input: { reason: string; detail?: string; lines?: Array<{ orderLineId: string; quantity: number }> }) {
    const authed = this.requireAuth(ctx);
    const order = await this.getOrder(authed, orderId);
    const policy = await this.latestPolicy(authed.space?.id ?? CATALOG_OWNER_ID, "return");
    const accepted = ((policy.document as Record<string, unknown>).acceptedReasons as string[] | undefined) ?? DEFAULT_RETURN_POLICY.acceptedReasons;
    if (!accepted.includes(input.reason)) {
      throw unprocessable("Return reason is not accepted by the purchase policy");
    }
    const lines = input.lines ?? order.lines.map((line) => ({ orderLineId: line.id, quantity: line.quantity }));
    const refunded = await this.provider.refundOrder(order.providerRef, { lines, reason: input.reason });
    await this.outbox.enqueue("refund.changed", { orderId: refunded.id, reason: input.reason });
    return { ...refunded, id: order.id, providerRef: refunded.id };
  }

  async ingestEvent(signature: string | undefined, body: Buffer, payload: { type: string; payload?: Record<string, unknown> }) {
    const secret = process.env.VENDURE_WEBHOOK_SECRET;
    if (!secret) {
      throw forbidden("Event secret is not configured");
    }
    const expected = createHmac("sha256", secret).update(body).digest("hex");
    const provided = (signature ?? "").replace(/^sha256=/, "");
    const a = Buffer.from(expected);
    const b = Buffer.from(provided);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw forbidden("Invalid event signature");
    }
    await this.outbox.enqueue(payload.type, payload.payload ?? {});
    return { accepted: true };
  }

  async fetchAsset(path: string) {
    return this.provider.fetchAsset(path);
  }

  private async requireSellerProduct(ctx: AuthorizationContext, id: string) {
    const space = this.requireBusiness(ctx);
    const reference = await this.refs.findById(id);
    if (!reference || reference.provider !== VENDURE_PROVIDER || reference.ownerId !== space.id) {
      throw forbidden();
    }
    return reference;
  }

  private async ownedProductIds(spaceId: string) {
    const refs = await this.refs.findByOwnerType("Space", spaceId, VENDURE_PROVIDER, EXTERNAL_TYPE.product);
    return new Set(refs.map((ref) => ref.externalId));
  }
}

type UpdateProductInputLike = {
  name?: string;
  slug?: string;
  description?: string;
  enabled?: boolean;
  featuredAssetId?: string;
  assetIds?: string[];
  collectionIds?: string[];
};

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, 1);
  return `${visible}***@${domain}`;
}
