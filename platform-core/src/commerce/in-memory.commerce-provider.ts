import { notFound, unprocessable } from "../common/errors";
import { slugify } from "../common/ids";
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
  OrderLineRecord,
  OrderRecord,
  Paged,
  PaymentMethodRecord,
  ProductRecord,
  PromotionRecord,
  RefundInput,
  SessionResult,
  ShippingMethodRecord,
  ShopSession,
  UpdateProductInput,
  UpdateVariantInput,
  VariantRecord,
} from "./commerce-provider";

function money(amount: number, currency = "USD") {
  return { amount, currency };
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

type InternalOrder = OrderRecord & {
  token: string;
  shippingAddress?: AddressInput;
};

export class InMemoryCommerceProvider implements CommerceProvider {
  private products = new Map<string, ProductRecord>();
  private collections: CollectionRecord[] = [];
  private orders = new Map<string, InternalOrder>();
  private promotions: PromotionRecord[] = [];
  private customers: CustomerRecord[] = [];
  private channels: ChannelRecord[] = [
    { id: "1", code: "__default_channel__", token: "__default_channel__", currencyCode: "USD" },
  ];
  private seq = 100;

  constructor() {
    this.seed();
  }

  reset(): void {
    this.products.clear();
    this.orders.clear();
    this.promotions = [];
    this.customers = [];
    this.seq = 100;
    this.seed();
  }

  private nextId(): string {
    this.seq += 1;
    return String(this.seq);
  }

  private seed(): void {
    const camera: ProductRecord = {
      id: "1",
      name: "Instant Camera",
      slug: "instant-camera",
      description: "A classic instant camera for everyday shots.",
      enabled: true,
      imageUrl: null,
      imageUrls: [],
      sellerName: "Default Seller",
      optionGroups: [
        {
          id: "og1",
          code: "color",
          name: "Color",
          options: [
            { id: "opt-white", code: "white", name: "White" },
            { id: "opt-black", code: "black", name: "Black" },
          ],
        },
      ],
      collections: [{ id: "c-camera", name: "Camera & Photo", slug: "camera-photo" }],
      variants: [
        {
          id: "11",
          productId: "1",
          name: "Instant Camera White",
          sku: "CAM-WHITE",
          price: money(89),
          priceWithTax: money(89),
          stockLevel: "IN_STOCK",
          stockOnHand: 12,
          options: [{ id: "opt-white", code: "white", name: "White", groupName: "Color" }],
        },
        {
          id: "12",
          productId: "1",
          name: "Instant Camera Black",
          sku: "CAM-BLACK",
          price: money(89),
          priceWithTax: money(89),
          stockLevel: "IN_STOCK",
          stockOnHand: 8,
          options: [{ id: "opt-black", code: "black", name: "Black", groupName: "Color" }],
        },
      ],
    };
    const lens: ProductRecord = {
      id: "2",
      name: "Camera Lens",
      slug: "camera-lens",
      description: "A fast prime lens.",
      enabled: true,
      imageUrl: null,
      imageUrls: [],
      sellerName: "Default Seller",
      optionGroups: [],
      collections: [{ id: "c-camera", name: "Camera & Photo", slug: "camera-photo" }],
      variants: [
        {
          id: "21",
          productId: "2",
          name: "Camera Lens",
          sku: "LENS-01",
          price: money(249),
          priceWithTax: money(249),
          stockLevel: "IN_STOCK",
          stockOnHand: 5,
          options: [],
        },
      ],
    };
    const laptop: ProductRecord = {
      id: "3",
      name: "Laptop",
      slug: "laptop",
      description: "A reliable laptop for work and study.",
      enabled: true,
      imageUrl: null,
      imageUrls: [],
      sellerName: "Default Seller",
      optionGroups: [],
      collections: [{ id: "c-computers", name: "Computers", slug: "computers" }],
      variants: [
        {
          id: "31",
          productId: "3",
          name: "Laptop",
          sku: "LAP-01",
          price: money(1299),
          priceWithTax: money(1299),
          stockLevel: "IN_STOCK",
          stockOnHand: 4,
          options: [],
        },
      ],
    };
    this.products.set(camera.id, camera);
    this.products.set(lens.id, lens);
    this.products.set(laptop.id, laptop);
    this.collections = [
      { id: "c-electronics", name: "Electronics", slug: "electronics", parentId: null },
      { id: "c-computers", name: "Computers", slug: "computers", parentId: "c-electronics" },
      { id: "c-camera", name: "Camera & Photo", slug: "camera-photo", parentId: "c-electronics" },
    ];
  }

  private variantOf(variantId: string): { product: ProductRecord; variant: VariantRecord } {
    for (const product of this.products.values()) {
      const variant = product.variants.find((item) => item.id === variantId);
      if (variant) {
        return { product, variant };
      }
    }
    throw notFound("Variant");
  }

  private emptyOrder(token: string): InternalOrder {
    return {
      id: this.nextId(),
      code: `ADH-${token.slice(-6).toUpperCase()}`,
      state: "AddingItems",
      currencyCode: "USD",
      totalQuantity: 0,
      subTotal: money(0),
      shipping: money(0),
      total: money(0),
      couponCodes: [],
      lines: [],
      token,
    };
  }

  private totals(order: InternalOrder): InternalOrder {
    const sub = order.lines.reduce((sum, line) => sum + line.linePrice.amount, 0);
    order.totalQuantity = order.lines.reduce((sum, line) => sum + line.quantity, 0);
    order.subTotal = money(sub, order.currencyCode);
    const shipping = order.shippingMethodId ? order.shipping.amount : 0;
    order.shipping = money(shipping, order.currencyCode);
    let total = sub + shipping;
    if (order.couponCodes.includes("SAVE10")) {
      total = Math.round(total * 0.9);
    }
    order.total = money(total, order.currencyCode);
    return order;
  }

  private sessionOrder(session: ShopSession): InternalOrder {
    const token = session.token ?? `tok-${this.nextId()}`;
    let order = this.orders.get(token);
    if (!order) {
      order = this.emptyOrder(token);
      this.orders.set(token, order);
    }
    return order;
  }

  private wrap<T>(session: ShopSession, order: InternalOrder, value: T): SessionResult<T> {
    const token = order.token;
    this.orders.set(token, order);
    return { session: { token, channelToken: session.channelToken }, value };
  }

  async listProducts(input: { skip?: number; take?: number; term?: string; collectionId?: string }): Promise<Paged<ProductRecord>> {
    let items = [...this.products.values()].filter((item) => item.enabled);
    if (input.term) {
      const term = input.term.toLowerCase();
      items = items.filter((item) => item.name.toLowerCase().includes(term));
    }
    if (input.collectionId) {
      items = items.filter((item) => item.collections.some((col) => col.id === input.collectionId || col.slug === input.collectionId));
    }
    const skip = input.skip ?? 0;
    const take = input.take ?? 24;
    return { items: items.slice(skip, skip + take).map(clone), totalItems: items.length, skip, take };
  }

  async getProduct(id: string): Promise<ProductRecord> {
    const product = this.products.get(id);
    if (!product) {
      throw notFound("Product");
    }
    return clone(product);
  }

  async listCollections(): Promise<CollectionRecord[]> {
    return clone(this.collections);
  }

  async getCollection(id: string): Promise<CollectionRecord> {
    const collection = this.collections.find((item) => item.id === id || item.slug === id);
    if (!collection) {
      throw notFound("Collection");
    }
    return clone(collection);
  }

  async getActiveOrder(session: ShopSession): Promise<SessionResult<OrderRecord | null>> {
    if (!session.token || !this.orders.has(session.token)) {
      return { session, value: null };
    }
    return { session, value: clone(this.orders.get(session.token)!) };
  }

  async addItem(session: ShopSession, variantId: string, quantity: number): Promise<SessionResult<OrderRecord>> {
    const { product, variant } = this.variantOf(variantId);
    if ((variant.stockOnHand ?? 0) < quantity) {
      throw unprocessable("INSUFFICIENT_STOCK");
    }
    const order = this.sessionOrder(session);
    if (order.state !== "AddingItems") {
      throw unprocessable("Order cannot be modified");
    }
    const existing = order.lines.find((line) => line.variantId === variantId);
    if (existing) {
      existing.quantity += quantity;
      existing.linePrice = money(existing.unitPrice.amount * existing.quantity, existing.unitPrice.currency);
    } else {
      const line: OrderLineRecord = {
        id: this.nextId(),
        variantId,
        productId: product.id,
        productName: product.name,
        variantName: variant.name,
        sku: variant.sku,
        quantity,
        unitPrice: variant.priceWithTax,
        linePrice: money(variant.priceWithTax.amount * quantity, variant.priceWithTax.currency),
        imageUrl: product.imageUrl,
      };
      order.lines.push(line);
    }
    return this.wrap(session, this.totals(order), clone(order));
  }

  async adjustLine(session: ShopSession, lineId: string, quantity: number): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    const line = order.lines.find((item) => item.id === lineId);
    if (!line) {
      throw notFound("OrderLine");
    }
    if (quantity <= 0) {
      order.lines = order.lines.filter((item) => item.id !== lineId);
    } else {
      line.quantity = quantity;
      line.linePrice = money(line.unitPrice.amount * quantity, line.unitPrice.currency);
    }
    return this.wrap(session, this.totals(order), clone(order));
  }

  async removeLine(session: ShopSession, lineId: string): Promise<SessionResult<OrderRecord>> {
    return this.adjustLine(session, lineId, 0);
  }

  async setCustomer(
    session: ShopSession,
    input: { emailAddress: string; firstName: string; lastName: string; phoneNumber?: string },
  ): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    order.customerEmail = input.emailAddress;
    order.customerName = `${input.firstName} ${input.lastName}`.trim();
    this.customers.push({
      id: this.nextId(),
      firstName: input.firstName,
      lastName: input.lastName,
      emailAddress: input.emailAddress,
    });
    return this.wrap(session, order, clone(order));
  }

  async setShippingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    order.shippingAddress = address;
    return this.wrap(session, order, clone(order));
  }

  async setBillingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>> {
    return this.setShippingAddress(session, address);
  }

  async shippingMethods(session: ShopSession): Promise<SessionResult<ShippingMethodRecord[]>> {
    return {
      session,
      value: [
        { id: "ship-standard", name: "Standard Shipping", code: "standard-shipping", description: "", price: money(5) },
        { id: "ship-express", name: "Express Shipping", code: "express-shipping", description: "", price: money(10) },
      ],
    };
  }

  async setShippingMethod(session: ShopSession, shippingMethodId: string): Promise<SessionResult<OrderRecord>> {
    const methods = await this.shippingMethods(session);
    const method = methods.value.find((item) => item.id === shippingMethodId);
    if (!method) {
      throw notFound("ShippingMethod");
    }
    const order = this.sessionOrder(session);
    order.shippingMethodId = method.id;
    order.shippingMethodName = method.name;
    order.shipping = method.price;
    return this.wrap(session, this.totals(order), clone(order));
  }

  async paymentMethods(session: ShopSession): Promise<SessionResult<PaymentMethodRecord[]>> {
    return {
      session,
      value: [{ id: "pay-standard", name: "Standard Payment", code: "standard-payment", isEligible: true }],
    };
  }

  async applyCoupon(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    if (!order.couponCodes.includes(code)) {
      order.couponCodes.push(code);
    }
    return this.wrap(session, this.totals(order), clone(order));
  }

  async transitionOrder(session: ShopSession, state: string): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    order.state = state;
    return this.wrap(session, order, clone(order));
  }

  async addPayment(session: ShopSession, method: string): Promise<SessionResult<OrderRecord>> {
    const order = this.sessionOrder(session);
    if (!order.lines.length) {
      throw unprocessable("Order is empty");
    }
    if (order.state === "AddingItems") {
      order.state = "ArrangingPayment";
    }
    order.paymentMethod = method;
    order.paymentState = "Authorized";
    order.state = "PaymentAuthorized";
    return this.wrap(session, order, clone(order));
  }

  async createStripePaymentIntent(session: ShopSession): Promise<SessionResult<{ order: OrderRecord; clientSecret: string }>> {
    const order = this.sessionOrder(session);
    if (order.state === "AddingItems") {
      order.state = "ArrangingPayment";
    }
    return this.wrap(session, order, { order: clone(order), clientSecret: "pi_in_memory_secret" });
  }

  async listBuyerOrders(session: ShopSession): Promise<SessionResult<OrderRecord[]>> {
    const current = session.token ? this.orders.get(session.token) : undefined;
    const items = [...this.orders.values()].filter((order) => {
      if (order.state === "AddingItems") {
        return false;
      }
      return order.token === session.token || (!!current?.customerEmail && order.customerEmail === current.customerEmail);
    });
    return { session, value: items.map(clone) };
  }

  async getOrderByCode(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>> {
    const order = [...this.orders.values()].find((item) => item.code === code || item.id === code);
    if (!order) {
      throw notFound("Order");
    }
    return { session, value: clone(order) };
  }

  async createAssets(files: Array<{ buffer: Buffer; filename: string; mimetype: string }>): Promise<CommerceAsset[]> {
    return files.map((file) => ({
      id: this.nextId(),
      name: file.filename,
      previewUrl: `/api/v1/commerce/assets/${encodeURIComponent(file.filename)}`,
    }));
  }

  async createProduct(input: CreateProductInput): Promise<ProductRecord> {
    const id = this.nextId();
    const imageUrls = (input.assetIds ?? []).map((assetId) => `/api/v1/commerce/assets/${assetId}`);
    const drafts = input.variants?.length
      ? input.variants
      : [{ name: input.name, sku: input.sku, price: input.price, stockOnHand: input.stockOnHand }];
    const product: ProductRecord = {
      id,
      name: input.name,
      slug: input.slug ?? slugify(input.name),
      description: input.description ?? "",
      enabled: input.enabled ?? true,
      imageUrl: input.featuredAssetId ? `/api/v1/commerce/assets/${input.featuredAssetId}` : imageUrls[0] ?? null,
      imageUrls: input.featuredAssetId ? [`/api/v1/commerce/assets/${input.featuredAssetId}`, ...imageUrls] : imageUrls,
      sellerName: "Default Seller",
      optionGroups: (input.optionGroups ?? []).map((group, groupIndex) => ({
        id: `${id}-og-${groupIndex}`,
        code: slugify(group.name),
        name: group.name,
        options: group.options.map((option, optionIndex) => ({
          id: `${id}-opt-${groupIndex}-${optionIndex}`,
          code: slugify(option),
          name: option,
        })),
      })),
      collections: (input.collectionIds ?? []).map((collectionId) => ({ id: collectionId, name: collectionId, slug: collectionId })),
      variants: drafts.map((draft, index) => {
        const variantId = this.nextId();
        return {
          id: variantId,
          productId: id,
          name: draft.name || input.name,
          sku: draft.sku || (index === 0 ? (input.sku ?? `SKU-${id}`) : `${input.sku ?? `SKU-${id}`}-${index + 1}`),
          price: money(draft.price ?? input.price, input.currencyCode ?? "USD"),
          priceWithTax: money(draft.price ?? input.price, input.currencyCode ?? "USD"),
          stockLevel: (draft.stockOnHand ?? input.stockOnHand ?? 0) > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          stockOnHand: draft.stockOnHand ?? input.stockOnHand ?? 0,
          options: (draft.optionValues ?? []).map((value, optionIndex) => ({
            id: `${id}-opt-v-${index}-${optionIndex}`,
            code: slugify(value),
            name: value,
          })),
        };
      }),
    };
    this.products.set(id, product);
    return clone(product);
  }

  async updateProduct(id: string, input: UpdateProductInput): Promise<ProductRecord> {
    const product = this.products.get(id);
    if (!product) {
      throw notFound("Product");
    }
    if (input.name) product.name = input.name;
    if (input.slug) product.slug = input.slug;
    if (input.description !== undefined) product.description = input.description;
    if (input.enabled !== undefined) product.enabled = input.enabled;
    if (input.featuredAssetId) {
      product.imageUrl = `/api/v1/commerce/assets/${input.featuredAssetId}`;
    }
    if (input.assetIds) {
      product.imageUrls = input.assetIds.map((assetId) => `/api/v1/commerce/assets/${assetId}`);
    }
    if (input.collectionIds) {
      product.collections = input.collectionIds.map((collectionId) => ({ id: collectionId, name: collectionId, slug: collectionId }));
    }
    return clone(product);
  }

  async deleteProduct(id: string): Promise<void> {
    if (!this.products.delete(id)) {
      throw notFound("Product");
    }
  }

  async updateVariant(id: string, input: UpdateVariantInput): Promise<VariantRecord> {
    for (const product of this.products.values()) {
      const variant = product.variants.find((item) => item.id === id);
      if (!variant) continue;
      if (input.price !== undefined) {
        variant.price = money(input.price, variant.price.currency);
        variant.priceWithTax = money(input.price, variant.price.currency);
      }
      if (input.stockOnHand !== undefined) {
        variant.stockOnHand = input.stockOnHand;
        variant.stockLevel = input.stockOnHand > 0 ? "IN_STOCK" : "OUT_OF_STOCK";
      }
      if (input.sku) variant.sku = input.sku;
      if (input.name) variant.name = input.name;
      if (input.enabled === false) variant.stockLevel = "OUT_OF_STOCK";
      return clone(variant);
    }
    throw notFound("Variant");
  }

  async listSellerOrders(input: { skip?: number; take?: number; state?: string }): Promise<Paged<OrderRecord>> {
    let items = [...this.orders.values()].filter((order) => order.state !== "AddingItems");
    if (input.state) {
      items = items.filter((order) => order.state === input.state);
    }
    const skip = input.skip ?? 0;
    const take = input.take ?? 24;
    return { items: items.slice(skip, skip + take).map(clone), totalItems: items.length, skip, take };
  }

  async getAdminOrder(id: string): Promise<OrderRecord> {
    const order = [...this.orders.values()].find((item) => item.id === id || item.code === id);
    if (!order) {
      throw notFound("Order");
    }
    return clone(order);
  }

  async fulfillOrder(id: string, input: FulfillInput): Promise<OrderRecord> {
    const order = [...this.orders.values()].find((item) => item.id === id || item.code === id);
    if (!order) {
      throw notFound("Order");
    }
    order.fulfillments = [
      ...(order.fulfillments ?? []),
      {
        id: this.nextId(),
        state: "Pending",
        trackingCode: input.trackingCode ?? null,
        method: input.method ?? "manual-fulfillment",
      },
    ];
    order.state = "Shipped";
    return clone(order);
  }

  async refundOrder(id: string, input: RefundInput): Promise<OrderRecord> {
    const order = [...this.orders.values()].find((item) => item.id === id || item.code === id);
    if (!order) {
      throw notFound("Order");
    }
    order.state = "Cancelled";
    order.paymentState = "Settled";
    void input;
    return clone(order);
  }

  async listPromotions(): Promise<PromotionRecord[]> {
    return clone(this.promotions);
  }

  async createPromotion(input: CreatePromotionInput): Promise<PromotionRecord> {
    const row: PromotionRecord = {
      id: this.nextId(),
      name: input.name,
      enabled: input.enabled ?? true,
      couponCode: input.couponCode ?? null,
      startsAt: input.startsAt ?? null,
      endsAt: input.endsAt ?? null,
    };
    this.promotions.push(row);
    return clone(row);
  }

  async updatePromotion(id: string, input: Partial<CreatePromotionInput>): Promise<PromotionRecord> {
    const row = this.promotions.find((item) => item.id === id);
    if (!row) {
      throw notFound("Promotion");
    }
    if (input.name) row.name = input.name;
    if (input.enabled !== undefined) row.enabled = input.enabled;
    if (input.couponCode !== undefined) row.couponCode = input.couponCode;
    return clone(row);
  }

  async listChannels(): Promise<ChannelRecord[]> {
    return clone(this.channels);
  }

  async listCustomers(): Promise<CustomerRecord[]> {
    return clone(this.customers);
  }

  async fetchAsset(): Promise<{ body: Buffer; contentType: string } | null> {
    return null;
  }
}
