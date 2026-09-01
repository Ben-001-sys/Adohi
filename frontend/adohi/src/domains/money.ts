export const SUPPORTED_CURRENCIES = ["USD", "GHS", "EUR", "GBP", "NGN", "KES"] as const;

export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export type Money = {
  amount: number;
  currency: CurrencyCode;
};

export type PriceDisplay = {
  charge: Money;
  display: Money;
  approximate: boolean;
};

export function formatMoney(money: Money, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: money.currency,
    maximumFractionDigits: money.currency === "GHS" ? 0 : 2,
  }).format(money.amount);
}

export function formatCharge(money: Money): string {
  return formatMoney(money);
}

export function formatApproximate(money: Money): string {
  return `Approx. ${formatMoney(money, "en-GH")}`;
}
