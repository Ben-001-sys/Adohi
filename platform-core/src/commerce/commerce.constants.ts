export const VENDURE_PROVIDER = "vendure";
export const CATALOG_OWNER_TYPE = "Catalog";
export const CATALOG_OWNER_ID = "00000000-0000-7000-8000-000000000001";
export const DEFAULT_CHANNEL_TOKEN = "__default_channel__";

export const EXTERNAL_TYPE = {
  product: "product",
  variant: "variant",
  order: "order",
  customer: "customer",
  seller: "seller",
  channel: "channel",
  collection: "collection",
} as const;

export const DEFAULT_RETURN_POLICY = {
  windowDays: 14,
  acceptedReasons: ["damaged", "not_as_described", "changed_mind"],
  excludedReasons: ["used_beyond_policy"],
  conditionRequirements: "Unused with original packaging where applicable.",
  packagingRequirements: "Original packaging preferred.",
  returnShipping: "buyer",
  restockingFeePercent: 0,
  exchange: true,
  replacement: true,
  repair: false,
  refundWithoutReturn: false,
  storeCredit: false,
  inspection: true,
  sellerReview: true,
};
