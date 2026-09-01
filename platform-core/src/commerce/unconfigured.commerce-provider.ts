import { invalidState } from "../common/errors";
import type { CommerceProvider } from "./commerce-provider";

export class UnconfiguredCommerceProvider implements CommerceProvider {
  private fail(): never {
    throw invalidState("Commerce is not connected");
  }

  listProducts() {
    return Promise.resolve({ items: [], totalItems: 0, skip: 0, take: 0 });
  }
  getProduct() {
    return this.fail();
  }
  listCollections() {
    return Promise.resolve([]);
  }
  getCollection() {
    return this.fail();
  }
  getActiveOrder() {
    return this.fail();
  }
  addItem() {
    return this.fail();
  }
  adjustLine() {
    return this.fail();
  }
  removeLine() {
    return this.fail();
  }
  setCustomer() {
    return this.fail();
  }
  setShippingAddress() {
    return this.fail();
  }
  setBillingAddress() {
    return this.fail();
  }
  shippingMethods() {
    return this.fail();
  }
  setShippingMethod() {
    return this.fail();
  }
  paymentMethods() {
    return this.fail();
  }
  applyCoupon() {
    return this.fail();
  }
  addPayment() {
    return this.fail();
  }
  createStripePaymentIntent() {
    return this.fail();
  }
  transitionOrder() {
    return this.fail();
  }
  listBuyerOrders() {
    return this.fail();
  }
  getOrderByCode() {
    return this.fail();
  }
  createProduct() {
    return this.fail();
  }
  createAssets() {
    return this.fail();
  }
  updateProduct() {
    return this.fail();
  }
  deleteProduct() {
    return this.fail();
  }
  updateVariant() {
    return this.fail();
  }
  listSellerOrders() {
    return Promise.resolve({ items: [], totalItems: 0, skip: 0, take: 0 });
  }
  getAdminOrder() {
    return this.fail();
  }
  fulfillOrder() {
    return this.fail();
  }
  refundOrder() {
    return this.fail();
  }
  listPromotions() {
    return Promise.resolve([]);
  }
  createPromotion() {
    return this.fail();
  }
  updatePromotion() {
    return this.fail();
  }
  listChannels() {
    return Promise.resolve([]);
  }
  listCustomers() {
    return Promise.resolve([]);
  }
  fetchAsset() {
    return Promise.resolve(null);
  }
}
