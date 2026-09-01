export type MoneyRecord = {
  amount: number;
  currency: string;
};

export type OptionRecord = {
  id: string;
  code: string;
  name: string;
  groupId?: string;
  groupName?: string;
};

export type VariantRecord = {
  id: string;
  productId: string;
  name: string;
  sku: string;
  price: MoneyRecord;
  priceWithTax: MoneyRecord;
  stockLevel: string;
  stockOnHand?: number;
  options: OptionRecord[];
  enabled?: boolean;
};

export type ProductRecord = {
  id: string;
  name: string;
  slug: string;
  description: string;
  enabled: boolean;
  imageUrl: string | null;
  imageUrls: string[];
  variants: VariantRecord[];
  optionGroups: Array<{ id: string; code: string; name: string; options: OptionRecord[] }>;
  collections: Array<{ id: string; name: string; slug: string }>;
  sellerName?: string;
};

export type CollectionRecord = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string | null;
  parentId?: string | null;
};

export type AddressInput = {
  fullName: string;
  company?: string;
  streetLine1: string;
  streetLine2?: string;
  city: string;
  province?: string;
  postalCode: string;
  countryCode: string;
  phoneNumber?: string;
};

export type OrderLineRecord = {
  id: string;
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  quantity: number;
  unitPrice: MoneyRecord;
  linePrice: MoneyRecord;
  imageUrl: string | null;
};

export type OrderRecord = {
  id: string;
  code: string;
  state: string;
  currencyCode: string;
  totalQuantity: number;
  subTotal: MoneyRecord;
  shipping: MoneyRecord;
  total: MoneyRecord;
  couponCodes: string[];
  lines: OrderLineRecord[];
  shippingMethodId?: string | null;
  shippingMethodName?: string | null;
  paymentMethod?: string | null;
  paymentState?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  fulfillments?: Array<{ id: string; state: string; trackingCode?: string | null; method?: string | null }>;
};

export type ShopSession = {
  token: string | null;
  channelToken: string;
};

export type SessionResult<T> = {
  session: ShopSession;
  value: T;
};

export type Paged<T> = {
  items: T[];
  totalItems: number;
  skip: number;
  take: number;
};

export type ShippingMethodRecord = {
  id: string;
  name: string;
  code: string;
  description: string;
  price: MoneyRecord;
};

export type PaymentMethodRecord = {
  id: string;
  name: string;
  code: string;
  isEligible: boolean;
};

export type PromotionRecord = {
  id: string;
  name: string;
  enabled: boolean;
  couponCode: string | null;
  startsAt: string | null;
  endsAt: string | null;
};

export type ChannelRecord = {
  id: string;
  code: string;
  token: string;
  currencyCode: string;
};

export type CustomerRecord = {
  id: string;
  firstName: string;
  lastName: string;
  emailAddress: string;
};

export type ProductOptionGroupInput = {
  name: string;
  options: string[];
};

export type ProductVariantDraft = {
  name?: string;
  sku?: string;
  price: number;
  stockOnHand?: number;
  optionValues?: string[];
};

export type CreateProductInput = {
  name: string;
  slug?: string;
  description?: string;
  enabled?: boolean;
  sku?: string;
  price: number;
  currencyCode?: string;
  stockOnHand?: number;
  featuredAssetId?: string;
  assetIds?: string[];
  collectionIds?: string[];
  optionGroups?: ProductOptionGroupInput[];
  variants?: ProductVariantDraft[];
};

export type CommerceAsset = {
  id: string;
  name: string;
  previewUrl: string | null;
};

export type UpdateProductInput = {
  name?: string;
  slug?: string;
  description?: string;
  enabled?: boolean;
  featuredAssetId?: string;
  assetIds?: string[];
  collectionIds?: string[];
};

export type UpdateVariantInput = {
  price?: number;
  stockOnHand?: number;
  sku?: string;
  enabled?: boolean;
  name?: string;
};

export type FulfillInput = {
  lines: Array<{ orderLineId: string; quantity: number }>;
  method?: string;
  trackingCode?: string;
};

export type RefundInput = {
  lines: Array<{ orderLineId: string; quantity: number }>;
  shipping?: number;
  reason?: string;
};

export type CreatePromotionInput = {
  name: string;
  couponCode?: string;
  enabled?: boolean;
  percentOff?: number;
  startsAt?: string;
  endsAt?: string;
};

export interface CommerceProvider {
  listProducts(input: { skip?: number; take?: number; term?: string; collectionId?: string }): Promise<Paged<ProductRecord>>;
  getProduct(id: string): Promise<ProductRecord>;
  listCollections(): Promise<CollectionRecord[]>;
  getCollection(id: string): Promise<CollectionRecord>;

  getActiveOrder(session: ShopSession): Promise<SessionResult<OrderRecord | null>>;
  addItem(session: ShopSession, variantId: string, quantity: number): Promise<SessionResult<OrderRecord>>;
  adjustLine(session: ShopSession, lineId: string, quantity: number): Promise<SessionResult<OrderRecord>>;
  removeLine(session: ShopSession, lineId: string): Promise<SessionResult<OrderRecord>>;
  setCustomer(
    session: ShopSession,
    input: { emailAddress: string; firstName: string; lastName: string; phoneNumber?: string },
  ): Promise<SessionResult<OrderRecord>>;
  setShippingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>>;
  setBillingAddress(session: ShopSession, address: AddressInput): Promise<SessionResult<OrderRecord>>;
  shippingMethods(session: ShopSession): Promise<SessionResult<ShippingMethodRecord[]>>;
  setShippingMethod(session: ShopSession, shippingMethodId: string): Promise<SessionResult<OrderRecord>>;
  paymentMethods(session: ShopSession): Promise<SessionResult<PaymentMethodRecord[]>>;
  applyCoupon(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>>;
  addPayment(session: ShopSession, method: string, metadata?: Record<string, unknown>): Promise<SessionResult<OrderRecord>>;
  createStripePaymentIntent(session: ShopSession): Promise<SessionResult<{ order: OrderRecord; clientSecret: string }>>;
  transitionOrder(session: ShopSession, state: string): Promise<SessionResult<OrderRecord>>;
  listBuyerOrders(session: ShopSession): Promise<SessionResult<OrderRecord[]>>;
  getOrderByCode(session: ShopSession, code: string): Promise<SessionResult<OrderRecord>>;

  createProduct(input: CreateProductInput): Promise<ProductRecord>;
  createAssets(files: Array<{ buffer: Buffer; filename: string; mimetype: string }>): Promise<CommerceAsset[]>;
  updateProduct(id: string, input: UpdateProductInput): Promise<ProductRecord>;
  deleteProduct(id: string): Promise<void>;
  updateVariant(id: string, input: UpdateVariantInput): Promise<VariantRecord>;
  listSellerOrders(input: { skip?: number; take?: number; state?: string }): Promise<Paged<OrderRecord>>;
  getAdminOrder(id: string): Promise<OrderRecord>;
  fulfillOrder(id: string, input: FulfillInput): Promise<OrderRecord>;
  refundOrder(id: string, input: RefundInput): Promise<OrderRecord>;
  listPromotions(): Promise<PromotionRecord[]>;
  createPromotion(input: CreatePromotionInput): Promise<PromotionRecord>;
  updatePromotion(id: string, input: Partial<CreatePromotionInput>): Promise<PromotionRecord>;
  listChannels(): Promise<ChannelRecord[]>;
  listCustomers(): Promise<CustomerRecord[]>;
  fetchAsset(path: string): Promise<{ body: Buffer; contentType: string } | null>;
}
