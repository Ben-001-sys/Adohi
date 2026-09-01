"use client";

import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import { useMemo, useState } from "react";
import { Button } from "@/components/primitives";

type StripeCardFormProps = {
  clientSecret: string;
  publishableKey: string;
  orderCode: string;
  onPaid: () => void;
  onError: (message: string) => void;
};

const stripeByKey = new Map<string, Promise<Stripe | null>>();

function stripePromiseFor(publishableKey: string) {
  const existing = stripeByKey.get(publishableKey);
  if (existing) return existing;
  const next = loadStripe(publishableKey);
  stripeByKey.set(publishableKey, next);
  return next;
}

function StripePayForm({ orderCode, onPaid, onError }: Omit<StripeCardFormProps, "clientSecret" | "publishableKey">) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!stripe || !elements) return;
        setBusy(true);
        void stripe
          .confirmPayment({
            elements,
            confirmParams: {
              return_url: `${window.location.origin}/checkout?stripe_return=1&order_code=${encodeURIComponent(orderCode)}`,
            },
            redirect: "if_required",
          })
          .then((result) => {
            if (result.error) {
              onError(result.error.message ?? "Payment failed");
              setBusy(false);
              return;
            }
            onPaid();
          })
          .catch((caught: unknown) => {
            onError(caught instanceof Error ? caught.message : "Payment failed");
            setBusy(false);
          });
      }}
    >
      <div className="stripe-payment-element">
        <PaymentElement />
      </div>
      <div className="card-actions">
        <Button type="submit" disabled={busy || !stripe || !elements}>
          {busy ? "Paying…" : "Pay with card"}
        </Button>
      </div>
    </form>
  );
}

export function StripeCardForm({ clientSecret, publishableKey, orderCode, onPaid, onError }: StripeCardFormProps) {
  const options = useMemo(
    () => ({
      clientSecret,
      appearance: { theme: "stripe" as const, variables: { colorPrimary: "#4b275f", borderRadius: "10px" } },
    }),
    [clientSecret],
  );
  return (
    <Elements stripe={stripePromiseFor(publishableKey)} options={options}>
      <StripePayForm orderCode={orderCode} onPaid={onPaid} onError={onError} />
    </Elements>
  );
}
