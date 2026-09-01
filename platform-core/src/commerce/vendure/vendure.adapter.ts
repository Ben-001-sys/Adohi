import { Logger } from "@nestjs/common";
import { notFound, unprocessable } from "../../common/errors";
import { slugify, uniqueSlug } from "../../common/ids";
import type {
  AddressInput,
  ChannelRecord,
  CollectionRecord,
  CommerceAsset,
  CommerceProvider,
  CreateProductInput,
  CreatePromotionInput,
  CustomerRecord,
  FulfillInput,
  OrderRecord,
  Paged,
  PaymentMethodRecord,
  ProductRecord,
  ProductVariantDraft,
  PromotionRecord,
  RefundInput,
  SessionResult,
  ShippingMethodRecord,
  ShopSession,
  UpdateProductInput,
  UpdateVariantInput,
  VariantRecord,
} from "../commerce-provider";
import { DEFAULT_CHANNEL_TOKEN } from "../commerce.constants";
import { assertEngineResult, vendureGraphql, vendureGraphqlUpload } from "./graphql-client";
import * as GQL from "./operations";

type RawMoney = number;

type RawAsset = { id?: string; preview?: string; source?: string } | null;

type RawProduct = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  enabled?: boolean;
  featuredAsset?: RawAsset;
  assets?: RawAsset[];
  optionGroups?: Array<{ id: string; code: string; name: string; options: Array<{ id: string; code: string; name: string }> }>;
  collections?: Array<{ id: string; name: string; slug: string }>;
  variants?: Array<{
    id: string;
    name: string;
    sku: string;
    price: RawMoney;
    priceWithTax: RawMoney;
    currencyCode: string;
    stockLevel?: string;
    stockOnHand?: number;
    enabled?: boolean;
    options?: Array<{ id: string; code: string; name: string; groupId?: string; group?: { id: string; code: string; name: string } }>;
  }>;
};

type RawOrder = {
  id: string;
  code: string;
  state: string;
  currencyCode: string;
  totalQuantity: number;
  subTotalWithTax: number;
  shippingWithTax: number;
  totalWithTax: number;
  couponCodes?: string[];
  customer?: { firstName?: string; lastName?: string; emailAddress?: string } | null;
  shippingLines?: Array<{ shippingMethod?: { id: string; name: string }; priceWithTax?: number }>;
  payments?: Array<{ method?: string; state?: string }>;
  fulfillments?: Array<{ id: string; state: string; method?: string; trackingCode?: string }>;
  lines?: Array<{
    id: string;
    quantity: number;
    unitPriceWithTax: number;
    linePriceWithTax: number;
    featuredAsset?: RawAsset;
    productVariant: {
      id: string;
      name: string;
      sku: string;
      product: { id: string; name: string; featuredAsset?: RawAsset };
    };
  }>;
};

export class VendureAdapter implements CommerceProvider {
  private readonly logger = new Logger(VendureAdapter.name);
  private adminToken: string | null = null;

  constructor(
    private readonly shopUrl: string,
    private readonly adminUrl: string,
    private readonly superadminUsername: string,
    private readonly superadminPassword: string,
    private readonly defaultChannel = process.env.VENDURE_CHANNEL_TOKEN ?? DEFAULT_CHANNEL_TOKEN,
    private readonly assetBase = process.env.VENDURE_ASSET_URL ?? "",
  ) {}

  private channelHeader() {
    return process.env.VENDURE_CHANNEL_TOKEN_HEADER ?? "vendure-token";
  }

  private authHeader() {
    return process.env.VENDURE_AUTH_TOKEN_HEADER ?? "vendure-auth-token";
  }

  private assetPath(url?: string | null): string | null {
    if (!url) return null;
    const marker = "/assets/";
    const index = url.indexOf(marker);
    const rest = index >= 0 ? url.slice(index + marker.length) : url.replace(/^\/+/, "");
    return `/api/v1/commerce/assets/${rest}`;
  }

  private money(value: number, currency: string) {
    return { amount: value / 100, currency };
  }

  private mapVariant(productId: string, raw: NonNullable<RawProduct["variants"]>[number]): VariantRecord {
    const currency = raw.currencyCode || "USD";
    return {
      id: raw.id,
      productId,
      name: raw.name,
      sku: raw.sku,
      price: this.money(raw.price, currency),
      priceWithTax: this.money(raw.priceWithTax, currency),
      stockLevel: raw.stockLevel ?? ((raw.stockOnHand ?? 1) > 0 ? "IN_STOCK" : "OUT_OF_STOCK"),
      stockOnHand: raw.stockOnHand,
      enabled: raw.enabled,
      options: (raw.options ?? []).map((option) => ({
        id: option.id,
        code: option.code,
        name: option.name,
        groupId: option.groupId ?? option.group?.id,
        groupName: option.group?.name,
      })),
    };
  }

  private mapProduct(raw: RawProduct): ProductRecord {
    const gallery = (raw.assets?.length ? raw.assets : [raw.featuredAsset])
      .map((asset) => this.assetPath(asset?.preview ?? asset?.source))
      .filter((url): url is string => Boolean(url));
    return {
      id: raw.id,
      name: raw.name,
      slug: raw.slug,
      description: raw.description ?? "",
      enabled: raw.enabled !== false,
      imageUrl: this.assetPath(raw.featuredAsset?.preview ?? raw.featuredAsset?.source) ?? gallery[0] ?? null,
      imageUrls: gallery,
      variants: (raw.variants ?? []).map((variant) => this.mapVariant(raw.id, variant)),
      optionGroups: (raw.optionGroups ?? []).map((group) => ({
        id: group.id,
        code: group.code,
        name: group.name,
        options: group.options,
      })),
      collections: raw.collections ?? [],
      sellerName: "Default Seller",
    };
  }

  private mapOrder(raw: RawOrder): OrderRecord {
    const currency = raw.currencyCode || "USD";
    const shipping = raw.shippingLines?.[0];
    const payment = raw.payments?.[0];
    return {
      id: raw.id,
      code: raw.code,
      state: raw.state,
      currencyCode: currency,
      totalQuantity: raw.totalQuantity,
      subTotal: this.money(raw.subTotalWithTax, currency),
      shipping: this.money(raw.shippingWithTax, currency),
      total: this.money(raw.totalWithTax, currency),
      couponCodes: raw.couponCodes ?? [],
      shippingMethodId: shipping?.shippingMethod?.id ?? null,
      shippingMethodName: shipping?.shippingMethod?.name ?? null,
      paymentMethod: payment?.method ?? null,
      paymentState: payment?.state ?? null,
      customerEmail: raw.customer?.emailAddress ?? null,
      customerName: [raw.customer?.firstName, raw.customer?.lastName].filter(Boolean).join(" ") || null,
      fulfillments: (raw.fulfillments ?? []).map((item) => ({
        id: item.id,
        state: item.state,
        method: item.method ?? null,
        trackingCode: item.trackingCode ?? null,
      })),
      lines: (raw.lines ?? []).map((line) => ({
        id: line.id,
        variantId: line.productVariant.id,
        productId: line.productVariant.product.id,
        productName: line.productVariant.product.name,
        variantName: line.productVariant.name,
        sku: line.productVariant.sku,
        quantity: line.quantity,
        unitPrice: this.money(line.unitPriceWithTax, currency),
        linePrice: this.money(line.linePriceWithTax, currency),
        imageUrl: this.assetPath(line.featuredAsset?.preview ?? line.productVariant.product.featuredAsset?.preview),
      })),
    };
  }

  private async shop<T>(query: string, variables: Record<string, unknown> | undefined, session: ShopSession): Promise<{ data: T; session: ShopSession }> {
    const result = await vendureGraphql<T>({
      url: this.shopUrl,
      query,
      variables,
      token: session.token,
      channelToken: session.channelToken || this.defaultChannel,
      channelHeader: this.channelHeader(),
      authHeader: this.authHeader(),
    });
    return {
      data: result.data,
      session: { token: result.token ?? session.token, channelToken: session.channelToken || this.defaultChannel },
    };
  }

  private async loginAdmin(): Promise<string> {
    const result = await vendureGraphql<{ login: { __typename?: string; errorCode?: string; message?: string } }>({
      url: this.adminUrl,
      query: GQL.ADMIN_LOGIN,
      variables: { username: this.superadminUsername, password: this.superadminPassword },
      authHeader: this.authHeader(),
    });
    assertEngineResult(result.data.login, ["CurrentUser"]);
    if (!result.token) {
      throw unprocessable("Vendure admin login did not return a token");
    }
    this.adminToken = result.token;
    return result.token;
  }

  private async admin<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
    const token = this.adminToken ?? (await this.loginAdmin());
    try {
      const result = await vendureGraphql<T>({
        url: this.adminUrl,
        query,
        variables,
        token,
        authHeader: this.authHeader(),
      });
      return result.data;
    } catch (error) {
      this.adminToken = null;
      const retryToken = await this.loginAdmin();
      const result = await vendureGraphql<T>({
        url: this.adminUrl,
        query,
        variables,
        token: retryToken,
        authHeader: this.authHeader(),
      });
      return result.data;
    }
  }

  private async adminUpload<T>(query: string, files: Array<{ buffer: Buffer; filename: string; mimetype: string }>): Promise<T> {
    const token = this.adminToken ?? (await this.loginAdmin());
    const run = (auth: string) =>
      vendureGraphqlUpload<T>({
        url: this.adminUrl,
        query,
        files,
        token: auth,
        authHeader: this.authHeader(),
      });
    try {
      const result = await run(token);
      return result.data;
    } catch (error) {
      this.adminToken = null;
      const retryToken = await this.loginAdmin();
      const result = await run(retryToken);
      return result.data;
    }
  }

  async listProducts(input: { skip?: number; take?: number; term?: string; collectionId?: string }): Promise<Paged<ProductRecord>> {
    const options: Record<string, unknown> = {
      skip: input.skip ?? 0,
      take: input.take ?? 24,
      sort: { name: "ASC" },
    };
    if (input.term) {
      options.filter = { name: { contains: input.term } };
    }
    const data = await this.shop<{ products: { totalItems: number; items: RawProduct[] } }>(GQL.SHOP_PRODUCTS, { options }, {
      token: null,
      channelToken: this.defaultChannel,
    });
    let items = data.data.products.items.map((item) => this.mapProduct(item));
    if (input.collectionId) {
      items = items.filter((item) => item.collections.some((col) => col.id === input.collectionId || col.slug === input.collectionId));
    }
    return { items, totalItems: data.data.products.totalItems, skip: input.skip ?? 0, take: input.take ?? 24 };
  }

  async getProduct(id: string): Promise<ProductRecord> {
    const looksLikeSlug = !/^\d+$/.test(id) && id.length > 8 && !id.includes("-") ? false : /[a-z]/i.test(id) && !/^\d+$/.test(id);
    const variables = looksLikeSlug && !/^[0-9]+$/.test(id) && id.length > 1 && /[a-zA-Z]/.test(id)
      ? { slug: id }
      : { id };
    const data = await this.shop<{ product: RawProduct | null }>(GQL.SHOP_PRODUCT, variables, {
      token: null,
      channelToken: this.defaultChannel,
    });
    if (!data.data.product) {
      const admin = await this.admin<{ product: RawProduct | null }>(GQL.ADMIN_PRODUCT, { id });
      if (!admin.product) {
        throw notFound("Product");
      }
      return this.mapProduct(admin.product);
    }
    return this.mapProduct(data.data.product);
  }

  async listCollections(): Promise<CollectionRecord[]> {
    const data = await this.shop<{ collections: { items: Array<{ id: string; name: string; slug: string; description?: string; parent?: { id: string } | null; featuredAsset?: RawAsset }> } }>(
      GQL.SHOP_COLLECTIONS,
      undefined,
      { token: null, channelToken: this.defaultChannel },
    );
    return data.data.collections.items.map((item) => ({
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      parentId: item.parent?.id ?? null,
      imageUrl: this.assetPath(item.featuredAsset?.preview),
    }));
  }

  async getCollection(id: string): Promise<CollectionRecord> {
    const variables = /^\d+$/.test(id) ? { id } : { slug: id };
    const data = await this.shop<{ collection: { id: string; name: string; slug: string; description?: string; parent?: { id: string } | null; featuredAsset?: RawAsset } | null }>(
      GQL.SHOP_COLLECTION,
      variables,
      { token: null, channelToken: this.defaultChannel },
    );
    if (!data.data.collection) {
      throw notFound("Collection");
    }
    const item = data.data.collection;
    return {
      id: item.id,
      name: item.name,
      slug: item.slug,
      description: item.description,
      parentId: item.parent?.id ?? null,
      imageUrl: this.assetPath(item.featuredAsset?.preview),
    };
  }

  async getActiveOrder(session: ShopSession): Promise<SessionResult<OrderRecord | null>> {
    const result = await this.shop<{ activeOrder: RawOrder | null }>(GQL.SHOP_ACTIVE_ORDER, undefined, session);
    return { session: result.session, value: result.data.activeOrder ? this.mapOrder(result.data.activeOrder) : null };
  }

  async addItem(session: ShopSession, variantId: string, quantity: number): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ addItemToOrder: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_ADD_ITEM,
      { variantId, quantity },
      session,
    );
    assertEngineResult(result.data.addItemToOrder, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.addItemToOrder) };
  }

  async adjustLine(session: ShopSession, lineId: string, quantity: number): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ adjustOrderLine: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_ADJUST_LINE,
      { lineId, quantity },
      session,
    );
    assertEngineResult(result.data.adjustOrderLine, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.adjustOrderLine) };
  }

  async removeLine(session: ShopSession, lineId: string): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ removeOrderLine: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_REMOVE_LINE,
      { lineId },
      session,
    );
    assertEngineResult(result.data.removeOrderLine, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.removeOrderLine) };
  }

  async setCustomer(
    session: ShopSession,
    input: { emailAddress: string; firstName: string; lastName: string; phoneNumber?: string },
  ): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ setCustomerForOrder: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_SET_CUSTOMER,
      { input },
      session,
    );
    assertEngineResult(result.data.setCustomerForOrder, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.setCustomerForOrder) };
  }

  async setShippingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ setOrderShippingAddress: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_SET_SHIPPING_ADDRESS,
      { input: this.addressInput(address) },
      session,
    );
    assertEngineResult(result.data.setOrderShippingAddress, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.setOrderShippingAddress) };
  }

  async setBillingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ setOrderBillingAddress: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_SET_BILLING_ADDRESS,
      { input: this.addressInput(address) },
      session,
    );
    assertEngineResult(result.data.setOrderBillingAddress, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.setOrderBillingAddress) };
  }

  async shippingMethods(session: ShopSession): Promise<SessionResult<ShippingMethodRecord[]>> {
    const result = await this.shop<{ eligibleShippingMethods: Array<{ id: string; name: string; code: string; description: string; priceWithTax: number }> }>(
      GQL.SHOP_SHIPPING_METHODS,
      undefined,
      session,
    );
    return {
      session: result.session,
      value: result.data.eligibleShippingMethods.map((method) => ({
        id: method.id,
        name: method.name,
        code: method.code,
        description: method.description,
        price: this.money(method.priceWithTax, "USD"),
      })),
    };
  }

  async setShippingMethod(session: ShopSession, shippingMethodId: string): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ setOrderShippingMethod: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_SET_SHIPPING_METHOD,
      { shippingMethodId: [shippingMethodId] },
      session,
    );
    assertEngineResult(result.data.setOrderShippingMethod, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.setOrderShippingMethod) };
  }

  async paymentMethods(session: ShopSession): Promise<SessionResult<PaymentMethodRecord[]>> {
    const result = await this.shop<{ eligiblePaymentMethods: Array<{ id: string; name: string; code: string; isEligible: boolean }> }>(
      GQL.SHOP_PAYMENT_METHODS,
      undefined,
      session,
    );
    return { session: result.session, value: result.data.eligiblePaymentMethods };
  }

  async applyCoupon(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ applyCouponCode: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_APPLY_COUPON,
      { couponCode: code },
      session,
    );
    assertEngineResult(result.data.applyCouponCode, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.applyCouponCode) };
  }

  async addPayment(session: ShopSession, method: string, metadata?: Record<string, unknown>): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ addPaymentToOrder: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_ADD_PAYMENT,
      { input: { method, metadata: metadata ?? {} } },
      session,
    );
    assertEngineResult(result.data.addPaymentToOrder, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.addPaymentToOrder) };
  }

  async createStripePaymentIntent(session: ShopSession): Promise<SessionResult<{ order: OrderRecord; clientSecret: string }>> {
    const result = await this.shop<{ createStripePaymentIntent: string }>(GQL.SHOP_CREATE_STRIPE_INTENT, undefined, session);
    const clientSecret = result.data.createStripePaymentIntent;
    if (!clientSecret) {
      throw unprocessable("Stripe did not return a client secret");
    }
    const active = await this.getActiveOrder(result.session);
    if (!active.value) {
      throw unprocessable("No active order after creating Stripe payment intent");
    }
    return { session: active.session, value: { order: active.value, clientSecret } };
  }

  async transitionOrder(session: ShopSession, state: string): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ transitionOrderToState: RawOrder & { errorCode?: string; message?: string } }>(
      GQL.SHOP_TRANSITION,
      { state },
      session,
    );
    assertEngineResult(result.data.transitionOrderToState, ["Order"]);
    return { session: result.session, value: this.mapOrder(result.data.transitionOrderToState) };
  }

  async listBuyerOrders(session: ShopSession): Promise<SessionResult<OrderRecord[]>> {
    const result = await this.shop<{ activeCustomer: { orders: { items: RawOrder[] } } | null }>(
      GQL.SHOP_ACTIVE_CUSTOMER_ORDERS,
      undefined,
      session,
    );
    const items = result.data.activeCustomer?.orders.items ?? [];
    return { session: result.session, value: items.map((item) => this.mapOrder(item)) };
  }

  async getOrderByCode(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>> {
    const result = await this.shop<{ orderByCode: RawOrder | null }>(GQL.SHOP_ORDER_BY_CODE, { code }, session);
    if (!result.data.orderByCode) {
      throw notFound("Order");
    }
    return { session: result.session, value: this.mapOrder(result.data.orderByCode) };
  }

  async createAssets(files: Array<{ buffer: Buffer; filename: string; mimetype: string }>): Promise<CommerceAsset[]> {
    if (!files.length) return [];
    const data = await this.adminUpload<{
      createAssets: Array<{ __typename?: string; id?: string; name?: string; preview?: string; source?: string; message?: string }>;
    }>(GQL.ADMIN_CREATE_ASSETS, files);
    const assets: CommerceAsset[] = [];
    for (const asset of data.createAssets ?? []) {
      if (!asset.id) {
        throw unprocessable(asset.message ?? "Vendure rejected an image");
      }
      assets.push({
        id: asset.id,
        name: asset.name ?? "image",
        previewUrl: this.assetPath(asset.preview ?? asset.source),
      });
    }
    return assets;
  }

  async createProduct(input: CreateProductInput): Promise<ProductRecord> {
    const slug = input.slug?.trim() ? slugify(input.slug) : uniqueSlug(input.name);
    const assetIds = input.assetIds?.filter(Boolean) ?? [];
    const featuredAssetId = input.featuredAssetId ?? assetIds[0];
    const created = await this.admin<{ createProduct: RawProduct }>(GQL.ADMIN_CREATE_PRODUCT, {
      input: {
        enabled: input.enabled ?? true,
        ...(featuredAssetId ? { featuredAssetId } : {}),
        ...(assetIds.length ? { assetIds } : {}),
        translations: [
          {
            languageCode: "en",
            name: input.name,
            slug,
            description: input.description ?? "",
          },
        ],
      },
    });
    const productId = created.createProduct.id;
    const defaultVariantId = created.createProduct.variants?.[0]?.id;
    const groups = (input.optionGroups ?? []).filter((group) => group.name.trim() && group.options.some((option) => option.trim()));
    if (groups.length) {
      const createdGroups: Array<{ name: string; options: Array<{ id: string; name: string }> }> = [];
      for (const group of groups) {
        const code = `${slugify(group.name)}-${productId}`.slice(0, 50);
        const optionGroup = await this.admin<{
          createProductOptionGroup: { id: string; name: string; options: Array<{ id: string; name: string; code: string }> };
        }>(GQL.ADMIN_CREATE_OPTION_GROUP, {
          input: {
            code,
            translations: [{ languageCode: "en", name: group.name.trim() }],
            options: group.options.filter((option) => option.trim()).map((option) => ({
              code: slugify(option),
              translations: [{ languageCode: "en", name: option.trim() }],
            })),
          },
        });
        await this.admin(GQL.ADMIN_ADD_OPTION_GROUP, {
          productId,
          optionGroupId: optionGroup.createProductOptionGroup.id,
        });
        createdGroups.push({
          name: group.name.trim(),
          options: optionGroup.createProductOptionGroup.options,
        });
      }
      const variantDrafts: ProductVariantDraft[] = input.variants?.length
        ? input.variants
        : cartesian(createdGroups.map((group) => group.options)).map((combo) => ({
            name: combo.map((option) => option.name).join(" / "),
            sku: undefined,
            price: input.price,
            stockOnHand: input.stockOnHand ?? 0,
            optionValues: combo.map((option) => option.name),
          }));
      await this.admin(GQL.ADMIN_CREATE_VARIANTS, {
        input: variantDrafts.map((draft, index) => {
          const optionIds = (draft.optionValues ?? []).map((value, groupIndex) => {
            const match = createdGroups[groupIndex]?.options.find(
              (option) => option.name.toLowerCase() === value.trim().toLowerCase(),
            );
            return match?.id;
          }).filter((id): id is string => Boolean(id));
          return {
            productId,
            sku: draft.sku || `${input.sku ?? `SKU-${productId}`}-${index + 1}`,
            price: Math.round((draft.price ?? input.price) * 100),
            stockOnHand: draft.stockOnHand ?? input.stockOnHand ?? 0,
            optionIds,
            translations: [{ languageCode: "en", name: draft.name || draft.optionValues?.join(" / ") || input.name }],
          };
        }),
      });
      if (defaultVariantId) {
        try {
          await this.admin(GQL.ADMIN_DELETE_VARIANT, { id: defaultVariantId });
        } catch {
          this.logger.warn(`Could not remove default variant ${defaultVariantId}`);
        }
      }
    } else {
      const drafts = input.variants?.length
        ? input.variants
        : [{ name: input.name, sku: input.sku, price: input.price, stockOnHand: input.stockOnHand }];
      await this.admin(GQL.ADMIN_CREATE_VARIANTS, {
        input: drafts.map((draft, index) => ({
          productId,
          sku: draft.sku || (index === 0 ? (input.sku ?? `SKU-${productId}`) : `${input.sku ?? `SKU-${productId}`}-${index + 1}`),
          price: Math.round((draft.price ?? input.price) * 100),
          stockOnHand: draft.stockOnHand ?? input.stockOnHand ?? 0,
          translations: [{ languageCode: "en", name: draft.name || input.name }],
        })),
      });
    }
    const loaded = await this.admin<{ product: RawProduct }>(GQL.ADMIN_PRODUCT, { id: productId });
    return this.mapProduct(loaded.product);
  }

  async updateProduct(id: string, input: UpdateProductInput): Promise<ProductRecord> {
    const payload: Record<string, unknown> = { id };
    if (input.enabled !== undefined) payload.enabled = input.enabled;
    if (input.featuredAssetId) payload.featuredAssetId = input.featuredAssetId;
    if (input.assetIds) payload.assetIds = input.assetIds;
    if (input.name || input.slug || input.description !== undefined) {
      payload.translations = [
        {
          languageCode: "en",
          name: input.name,
          ...(input.slug?.trim() ? { slug: slugify(input.slug) } : {}),
          description: input.description,
        },
      ];
    }
    const updated = await this.admin<{ updateProduct: RawProduct }>(GQL.ADMIN_UPDATE_PRODUCT, { input: payload });
    return this.mapProduct(updated.updateProduct);
  }

  async deleteProduct(id: string): Promise<void> {
    await this.admin(GQL.ADMIN_DELETE_PRODUCT, { id });
  }

  async updateVariant(id: string, input: UpdateVariantInput): Promise<VariantRecord> {
    const payload: Record<string, unknown> = { id };
    if (input.price !== undefined) payload.price = Math.round(input.price * 100);
    if (input.stockOnHand !== undefined) payload.stockOnHand = input.stockOnHand;
    if (input.sku) payload.sku = input.sku;
    if (input.enabled !== undefined) payload.enabled = input.enabled;
    if (input.name) payload.translations = [{ languageCode: "en", name: input.name }];
    const updated = await this.admin<{ updateProductVariants: Array<RawProduct["variants"] extends (infer V)[] | undefined ? V : never> }>(
      GQL.ADMIN_UPDATE_VARIANTS,
      { input: [payload] },
    );
    const variant = updated.updateProductVariants[0];
    if (!variant) {
      throw notFound("Variant");
    }
    return this.mapVariant(variant.id, variant);
  }

  async listSellerOrders(input: { skip?: number; take?: number; state?: string }): Promise<Paged<OrderRecord>> {
    const options: Record<string, unknown> = {
      skip: input.skip ?? 0,
      take: input.take ?? 24,
      sort: { createdAt: "DESC" },
    };
    if (input.state) {
      options.filter = { state: { eq: input.state } };
    }
    const data = await this.admin<{ orders: { totalItems: number; items: RawOrder[] } }>(GQL.ADMIN_ORDERS, { options });
    return {
      items: data.orders.items.map((item) => this.mapOrder(item)),
      totalItems: data.orders.totalItems,
      skip: input.skip ?? 0,
      take: input.take ?? 24,
    };
  }

  async getAdminOrder(id: string): Promise<OrderRecord> {
    const data = await this.admin<{ order: RawOrder | null }>(GQL.ADMIN_ORDER, { id });
    if (!data.order) {
      throw notFound("Order");
    }
    return this.mapOrder(data.order);
  }

  async fulfillOrder(id: string, input: FulfillInput): Promise<OrderRecord> {
    const result = await this.admin<{ addFulfillmentToOrder: { __typename?: string; errorCode?: string; message?: string } }>(
      GQL.ADMIN_FULFILL,
      {
        input: {
          lines: input.lines.map((line) => ({ orderLineId: line.orderLineId, quantity: line.quantity })),
          handler: {
            code: "manual-fulfillment",
            arguments: [
              { name: "method", value: input.method ?? "Standard shipping" },
              { name: "trackingCode", value: input.trackingCode ?? "" },
            ],
          },
        },
      },
    );
    assertEngineResult(result.addFulfillmentToOrder, ["Fulfillment"]);
    return this.getAdminOrder(id);
  }

  async refundOrder(id: string, input: RefundInput): Promise<OrderRecord> {
    const order = await this.getAdminOrder(id);
    const paymentId = (await this.admin<{ order: { payments?: Array<{ id: string }> } }>(GQL.ADMIN_ORDER, { id })).order?.payments?.[0]?.id;
    const refunded = await this.admin<{ refundOrder: { __typename?: string; id?: string; errorCode?: string; message?: string } }>(
      GQL.ADMIN_REFUND,
      {
        input: {
          lines: input.lines,
          shipping: Math.round((input.shipping ?? 0) * 100),
          adjustment: 0,
          reason: input.reason ?? "Adohi return",
          paymentId,
        },
      },
    );
    assertEngineResult(refunded.refundOrder, ["Refund"]);
    if (refunded.refundOrder.id) {
      const settled = await this.admin<{ settleRefund: { __typename?: string; errorCode?: string; message?: string } }>(GQL.ADMIN_SETTLE_REFUND, {
        input: { id: refunded.refundOrder.id, transactionId: `adohi-${Date.now()}` },
      });
      assertEngineResult(settled.settleRefund, ["Refund"]);
    }
    void order;
    return this.getAdminOrder(id);
  }

  async listPromotions(): Promise<PromotionRecord[]> {
    const data = await this.admin<{ promotions: { items: PromotionRecord[] } }>(GQL.ADMIN_PROMOTIONS);
    return data.promotions.items;
  }

  async createPromotion(input: CreatePromotionInput): Promise<PromotionRecord> {
    const data = await this.admin<{ createPromotion: PromotionRecord }>(GQL.ADMIN_CREATE_PROMOTION, {
      input: {
        name: input.name,
        enabled: input.enabled ?? true,
        couponCode: input.couponCode,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        conditions: [],
        actions: [
          {
            code: "order_percentage_discount",
            arguments: [{ name: "discount", value: String(input.percentOff ?? 10) }],
          },
        ],
        translations: [{ languageCode: "en", name: input.name }],
      },
    });
    return data.createPromotion;
  }

  async updatePromotion(id: string, input: Partial<CreatePromotionInput>): Promise<PromotionRecord> {
    const data = await this.admin<{ updatePromotion: PromotionRecord }>(GQL.ADMIN_UPDATE_PROMOTION, {
      input: {
        id,
        name: input.name,
        enabled: input.enabled,
        couponCode: input.couponCode,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      },
    });
    return data.updatePromotion;
  }

  async listChannels(): Promise<ChannelRecord[]> {
    const data = await this.admin<{ channels: Array<{ id: string; code: string; token: string; defaultCurrencyCode: string }> }>(GQL.ADMIN_CHANNELS);
    return data.channels.map((channel) => ({
      id: channel.id,
      code: channel.code,
      token: channel.token,
      currencyCode: channel.defaultCurrencyCode,
    }));
  }

  async listCustomers(): Promise<CustomerRecord[]> {
    const data = await this.admin<{ customers: { items: CustomerRecord[] } }>(GQL.ADMIN_CUSTOMERS);
    return data.customers.items;
  }

  async fetchAsset(path: string): Promise<{ body: Buffer; contentType: string } | null> {
    if (!this.assetBase) {
      return null;
    }
    const url = `${this.assetBase.replace(/\/$/, "")}/assets/${path.replace(/^\/+/, "")}`;
    try {
      const response = await fetch(url);
      if (!response.ok) {
        return null;
      }
      const body = Buffer.from(await response.arrayBuffer());
      return { body, contentType: response.headers.get("content-type") ?? "application/octet-stream" };
    } catch (error) {
      this.logger.warn(`Asset proxy failed for ${path}`);
      return null;
    }
  }

  private addressInput(address: AddressInput) {
    return {
      fullName: address.fullName,
      company: address.company,
      streetLine1: address.streetLine1,
      streetLine2: address.streetLine2,
      city: address.city,
      province: address.province,
      postalCode: address.postalCode,
      countryCode: address.countryCode,
      phoneNumber: address.phoneNumber,
    };
  }
}

function cartesian<T>(groups: T[][]): T[][] {
  return groups.reduce<T[][]>((acc, group) => acc.flatMap((prefix) => group.map((item) => [...prefix, item])), [[]]);
}
