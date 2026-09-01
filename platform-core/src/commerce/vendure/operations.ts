export const SHOP_PRODUCT_FIELDS = `
  id
  name
  slug
  description
  featuredAsset { id preview source }
  optionGroups {
    id
    code
    name
    options { id code name }
  }
  collections { id name slug }
  variants {
    id
    name
    sku
    price
    priceWithTax
    currencyCode
    stockLevel
    options { id code name groupId group { id code name } }
  }
`;

export const ADMIN_PRODUCT_FIELDS = `
  id
  name
  slug
  description
  enabled
  featuredAsset { id preview source }
  assets { id preview source }
  optionGroups {
    id
    code
    name
    options { id code name }
  }
  collections { id name slug }
  variants {
    id
    name
    sku
    price
    priceWithTax
    currencyCode
    stockLevel
    stockOnHand
    enabled
    options { id code name groupId group { id code name } }
  }
`;

export const ORDER_FIELDS = `
  id
  code
  state
  currencyCode
  totalQuantity
  subTotalWithTax
  shippingWithTax
  totalWithTax
  couponCodes
  customer { id firstName lastName emailAddress }
  shippingLines { shippingMethod { id name } priceWithTax }
  payments { id method amount state }
  fulfillments { id state method trackingCode }
  lines {
    id
    quantity
    unitPriceWithTax
    linePriceWithTax
    featuredAsset { preview }
    productVariant {
      id
      name
      sku
      product { id name slug featuredAsset { preview } }
    }
  }
`;

export const SHOP_PRODUCTS = `
  query ShopProducts($options: ProductListOptions) {
    products(options: $options) {
      totalItems
      items { ${SHOP_PRODUCT_FIELDS} }
    }
  }
`;

export const SHOP_PRODUCT = `
  query ShopProduct($id: ID, $slug: String) {
    product(id: $id, slug: $slug) { ${SHOP_PRODUCT_FIELDS} }
  }
`;

export const SHOP_COLLECTIONS = `
  query ShopCollections {
    collections(options: { take: 50 }) {
      items { id name slug description parent { id } featuredAsset { preview } }
    }
  }
`;

export const SHOP_COLLECTION = `
  query ShopCollection($id: ID, $slug: String) {
    collection(id: $id, slug: $slug) {
      id name slug description parent { id } featuredAsset { preview }
    }
  }
`;

export const SHOP_ACTIVE_ORDER = `
  query ShopActiveOrder {
    activeOrder { ${ORDER_FIELDS} }
  }
`;

export const SHOP_ADD_ITEM = `
  mutation ShopAddItem($variantId: ID!, $quantity: Int!) {
    addItemToOrder(productVariantId: $variantId, quantity: $quantity) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_ADJUST_LINE = `
  mutation ShopAdjustLine($lineId: ID!, $quantity: Int!) {
    adjustOrderLine(orderLineId: $lineId, quantity: $quantity) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_REMOVE_LINE = `
  mutation ShopRemoveLine($lineId: ID!) {
    removeOrderLine(orderLineId: $lineId) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_SET_CUSTOMER = `
  mutation ShopSetCustomer($input: CreateCustomerInput!) {
    setCustomerForOrder(input: $input) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_SET_SHIPPING_ADDRESS = `
  mutation ShopSetShippingAddress($input: CreateAddressInput!) {
    setOrderShippingAddress(input: $input) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_SET_BILLING_ADDRESS = `
  mutation ShopSetBillingAddress($input: CreateAddressInput!) {
    setOrderBillingAddress(input: $input) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_SHIPPING_METHODS = `
  query ShopShippingMethods {
    eligibleShippingMethods { id name code description priceWithTax }
  }
`;

export const SHOP_SET_SHIPPING_METHOD = `
  mutation ShopSetShippingMethod($shippingMethodId: [ID!]!) {
    setOrderShippingMethod(shippingMethodId: $shippingMethodId) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_PAYMENT_METHODS = `
  query ShopPaymentMethods {
    eligiblePaymentMethods { id name code isEligible }
  }
`;

export const SHOP_APPLY_COUPON = `
  mutation ShopApplyCoupon($couponCode: String!) {
    applyCouponCode(couponCode: $couponCode) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_TRANSITION = `
  mutation ShopTransition($state: String!) {
    transitionOrderToState(state: $state) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on OrderStateTransitionError { errorCode message transitionError fromState toState }
    }
  }
`;

export const SHOP_ADD_PAYMENT = `
  mutation ShopAddPayment($input: PaymentInput!) {
    addPaymentToOrder(input: $input) {
      __typename
      ... on Order { ${ORDER_FIELDS} }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const SHOP_CREATE_STRIPE_INTENT = `
  mutation ShopCreateStripePaymentIntent {
    createStripePaymentIntent
  }
`;

export const SHOP_ACTIVE_CUSTOMER_ORDERS = `
  query ShopCustomerOrders {
    activeCustomer {
      orders(options: { take: 50, sort: { createdAt: DESC } }) {
        items { ${ORDER_FIELDS} }
      }
    }
  }
`;

export const SHOP_ORDER_BY_CODE = `
  query ShopOrderByCode($code: String!) {
    orderByCode(code: $code) { ${ORDER_FIELDS} }
  }
`;

export const ADMIN_LOGIN = `
  mutation AdminLogin($username: String!, $password: String!) {
    login(username: $username, password: $password) {
      __typename
      ... on CurrentUser { id identifier }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const ADMIN_PRODUCTS = `
  query AdminProducts($options: ProductListOptions) {
    products(options: $options) {
      totalItems
      items { ${ADMIN_PRODUCT_FIELDS} }
    }
  }
`;

export const ADMIN_PRODUCT = `
  query AdminProduct($id: ID!) {
    product(id: $id) { ${ADMIN_PRODUCT_FIELDS} }
  }
`;

export const ADMIN_CREATE_PRODUCT = `
  mutation AdminCreateProduct($input: CreateProductInput!) {
    createProduct(input: $input) { ${ADMIN_PRODUCT_FIELDS} }
  }
`;

export const ADMIN_UPDATE_PRODUCT = `
  mutation AdminUpdateProduct($input: UpdateProductInput!) {
    updateProduct(input: $input) { ${ADMIN_PRODUCT_FIELDS} }
  }
`;

export const ADMIN_DELETE_PRODUCT = `
  mutation AdminDeleteProduct($id: ID!) {
    deleteProduct(id: $id) { result message }
  }
`;

export const ADMIN_CREATE_VARIANTS = `
  mutation AdminCreateVariants($input: [CreateProductVariantInput!]!) {
    createProductVariants(input: $input) {
      id name sku price priceWithTax currencyCode stockLevel stockOnHand
    }
  }
`;

export const ADMIN_UPDATE_VARIANTS = `
  mutation AdminUpdateVariants($input: [UpdateProductVariantInput!]!) {
    updateProductVariants(input: $input) {
      id name sku price priceWithTax currencyCode stockLevel stockOnHand enabled
    }
  }
`;

export const ADMIN_ORDERS = `
  query AdminOrders($options: OrderListOptions) {
    orders(options: $options) {
      totalItems
      items { ${ORDER_FIELDS} }
    }
  }
`;

export const ADMIN_ORDER = `
  query AdminOrder($id: ID!) {
    order(id: $id) { ${ORDER_FIELDS} }
  }
`;

export const ADMIN_FULFILL = `
  mutation AdminFulfill($input: FulfillOrderInput!) {
    addFulfillmentToOrder(input: $input) {
      __typename
      ... on Fulfillment { id state method trackingCode }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const ADMIN_REFUND = `
  mutation AdminRefund($input: RefundOrderInput!) {
    refundOrder(input: $input) {
      __typename
      ... on Refund { id state total items { orderLineId quantity } }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const ADMIN_SETTLE_REFUND = `
  mutation AdminSettleRefund($input: SettleRefundInput!) {
    settleRefund(input: $input) {
      __typename
      ... on Refund { id state }
      ... on ErrorResult { errorCode message }
    }
  }
`;

export const ADMIN_PROMOTIONS = `
  query AdminPromotions {
    promotions(options: { take: 50 }) {
      items { id name enabled couponCode startsAt endsAt }
    }
  }
`;

export const ADMIN_CREATE_PROMOTION = `
  mutation AdminCreatePromotion($input: CreatePromotionInput!) {
    createPromotion(input: $input) { id name enabled couponCode startsAt endsAt }
  }
`;

export const ADMIN_UPDATE_PROMOTION = `
  mutation AdminUpdatePromotion($input: UpdatePromotionInput!) {
    updatePromotion(input: $input) { id name enabled couponCode startsAt endsAt }
  }
`;

export const ADMIN_CHANNELS = `
  query AdminChannels {
    channels { id code token defaultCurrencyCode }
  }
`;

export const ADMIN_CUSTOMERS = `
  query AdminCustomers {
    customers(options: { take: 50 }) {
      items { id firstName lastName emailAddress }
    }
  }
`;

export const ADMIN_CREATE_ASSETS = `
  mutation AdminCreateAssets($input: [CreateAssetInput!]!) {
    createAssets(input: $input) {
      __typename
      ... on Asset { id name preview source mimeType }
      ... on MimeTypeError { errorCode message fileName mimeType }
    }
  }
`;

export const ADMIN_CREATE_OPTION_GROUP = `
  mutation AdminCreateOptionGroup($input: CreateProductOptionGroupInput!) {
    createProductOptionGroup(input: $input) {
      id
      code
      name
      options { id code name }
    }
  }
`;

export const ADMIN_ADD_OPTION_GROUP = `
  mutation AdminAddOptionGroupToProduct($productId: ID!, $optionGroupId: ID!) {
    addOptionGroupToProduct(productId: $productId, optionGroupId: $optionGroupId) { id }
  }
`;

export const ADMIN_DELETE_VARIANT = `
  mutation AdminDeleteProductVariant($id: ID!) {
    deleteProductVariant(id: $id) { result message }
  }
`;
