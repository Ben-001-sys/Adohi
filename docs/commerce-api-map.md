# Commerce API map

UI → repository → Core → facade → Vendure.

Auth is the Adohi session. Space is `X-Adohi-Space-Id`. Catalog list/detail may be public.

| UI | Repository | NestJS | Vendure | Capability |
| --- | --- | --- | --- | --- |
| Discover Products, PDP | `productRepository.list/get` | `GET /commerce/products`, `GET /commerce/products/:id` | Shop `search` / `product` | public (catalog) |
| Save product | `productRepository.save` | `POST /commerce/products/:id/save` | none (ExternalReference + SavedItem) | `tools.manage` |
| Cart | `cartRepository` | `GET/POST/PATCH/DELETE /commerce/cart` | `activeOrder`, `addItemToOrder`, `adjustOrderLine`, `removeOrderLine` | `commerce.enabled` |
| Checkout shipping | `checkoutRepository.shippingMethods` | `GET /commerce/checkout/shipping-methods` | `eligibleShippingMethods` | `commerce.enabled` |
| Checkout | `checkoutRepository.place` | `POST /commerce/checkout` | customer, addresses, shipping, `addPaymentToOrder`, `transitionOrderToState` | `commerce.enabled` |
| Purchases | `orderRepository` | `GET /commerce/orders`, `GET /commerce/orders/:id` | `activeCustomer { orders }`, `orderByCode` | `commerce.enabled` |
| Return request | `orderRepository.requestReturn` | `POST /commerce/orders/:id/returns` | Admin refund/settle after policy check | `commerce.enabled` |
| Business catalog | `sellerCommerceRepository.products` | `GET/POST/PATCH /commerce/seller/products` | Admin product CRUD | `commerce.products.manage` |
| Inventory | `sellerCommerceRepository.inventory` | `GET /commerce/inventory`, variant PATCH | Admin `stockOnHand` | `commerce.inventory.manage` |
| Seller orders / fulfill | `sellerCommerceRepository.orders/fulfill` | `GET /commerce/seller/orders`, `POST .../fulfill` | Admin orders, `fulfillOrder` | `commerce.orders.manage` |
| Customers | `sellerCommerceRepository.customers` | `GET /commerce/customers` | Admin customers (redacted) | `commerce.orders.manage` |
| Promotions | `sellerCommerceRepository.promotions` | `GET/POST /commerce/promotions` | Admin promotions; shop `applyCouponCode` | `commerce.promotions.manage` |
| Channels | `sellerCommerceRepository.channels` | `GET /commerce/channels` | Admin channels list (no auto-create) | `commerce.channels.manage` |
| Overview | `sellerCommerceRepository.dashboard` | `GET /commerce/dashboard` | counts from Admin + refs | `commerce.analytics` |
| Product images | `<img src={imageUrl}>` | `GET /commerce/assets/*` | Asset server | public |
| OpenAPI | — | `GET /api/openapi.json` | — | public |

`/promote` remains Adohi advertising. Vendure coupons live under `/promotions`.

Wishlist is **Saved**. Compare is a **Decision**. Plan tasks may set `subjectType` / `subjectId` so a product sits on a Plan without becoming a Vendure collection.
