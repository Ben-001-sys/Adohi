import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFiles,
  UseInterceptors,
} from "@nestjs/common";
import { FilesInterceptor } from "@nestjs/platform-express";
import type { Request, Response } from "express";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { CapabilityKey } from "../common/enums";
import { unprocessable } from "../common/errors";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { Public } from "../identity/public.decorator";
import {
  AddCartItemDto,
  AdjustCartItemDto,
  CheckoutDto,
  CreatePromotionDto,
  CreateSellerProductDto,
  FinalizeCheckoutDto,
  FulfillOrderDto,
  ListProductsQueryDto,
  ReturnOrderDto,
  UpdateSellerProductDto,
  UpdateVariantDto,
  UpsertPolicyDto,
} from "./commerce.dto";
import { CommerceService } from "./commerce.service";
import { COMMERCE_OPENAPI } from "./commerce.openapi";

@Controller("commerce")
export class CommerceController {
  constructor(private readonly commerce: CommerceService) {}

  @Public()
  @Get("products")
  listProducts(@Query() query: ListProductsQueryDto) {
    return this.commerce.listProducts(query);
  }

  @Public()
  @Get("products/:id")
  getProduct(@Param("id") id: string) {
    return this.commerce.getProduct(id);
  }

  @Public()
  @Get("collections")
  listCollections() {
    return this.commerce.listCollections();
  }

  @Public()
  @Get("collections/:id")
  getCollection(@Param("id") id: string) {
    return this.commerce.getCollection(id);
  }

  @Public()
  @Get("categories")
  listCategories() {
    return this.commerce.listCollections();
  }

  @Get("cart")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  getCart(@Req() req: AuthedRequest) {
    return this.commerce.getCart(req.authz!);
  }

  @Post("cart/items")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  addCartItem(@Req() req: AuthedRequest, @Body() body: AddCartItemDto) {
    return this.commerce.addCartItem(req.authz!, body.variantId, body.quantity ?? 1);
  }

  @Patch("cart/items/:lineId")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  adjustCartItem(@Req() req: AuthedRequest, @Param("lineId") lineId: string, @Body() body: AdjustCartItemDto) {
    return this.commerce.adjustCartItem(req.authz!, lineId, body.quantity ?? 0);
  }

  @Delete("cart/items/:lineId")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  removeCartItem(@Req() req: AuthedRequest, @Param("lineId") lineId: string) {
    return this.commerce.adjustCartItem(req.authz!, lineId, 0);
  }

  @Get("checkout/shipping-methods")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  shippingMethods(@Req() req: AuthedRequest) {
    return this.commerce.shippingMethods(req.authz!);
  }

  @Get("checkout/payment-methods")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  paymentMethods(@Req() req: AuthedRequest) {
    return this.commerce.paymentMethods(req.authz!);
  }

  @Post("checkout")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  checkout(
    @Req() req: AuthedRequest,
    @Body() body: CheckoutDto,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    return this.commerce.checkout(req.authz!, body, idempotencyKey, correlationIdOf(req));
  }

  @Post("checkout/finalize")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  finalizeCheckout(@Req() req: AuthedRequest, @Body() body: FinalizeCheckoutDto) {
    return this.commerce.finalizeCheckout(req.authz!, body.orderCode, correlationIdOf(req));
  }

  @Get("orders")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  listOrders(@Req() req: AuthedRequest) {
    return this.commerce.listOrders(req.authz!);
  }

  @Get("orders/:id")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  getOrder(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.commerce.getOrder(req.authz!, id);
  }

  @Post("orders/:id/returns")
  @RequireCapability(CapabilityKey.COMMERCE_ENABLED)
  requestReturn(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: ReturnOrderDto) {
    return this.commerce.requestReturn(req.authz!, id, body);
  }

  @Post("products/:id/save")
  @RequireCapability(CapabilityKey.TOOLS_MANAGE)
  saveProduct(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.commerce.saveProduct(req.authz!, id, correlationIdOf(req));
  }

  @Get("store")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  store(@Req() req: AuthedRequest) {
    return this.commerce.ensureStore(req.authz!);
  }

  @Get("seller/products")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  sellerProducts(@Req() req: AuthedRequest, @Query() query: ListProductsQueryDto) {
    return this.commerce.listSellerProducts(req.authz!, query);
  }

  @Post("seller/assets")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  @UseInterceptors(FilesInterceptor("files", 12, { limits: { fileSize: 8 * 1024 * 1024 } }))
  uploadSellerAssets(
    @Req() req: AuthedRequest,
    @UploadedFiles() files: Array<{ buffer: Buffer; originalname: string; mimetype: string }> | undefined,
  ) {
    if (!files?.length) {
      throw unprocessable("Choose at least one image");
    }
    return this.commerce.uploadSellerAssets(req.authz!, files);
  }

  @Post("seller/products")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  createSellerProduct(@Req() req: AuthedRequest, @Body() body: CreateSellerProductDto) {
    return this.commerce.createSellerProduct(req.authz!, body, correlationIdOf(req));
  }

  @Patch("seller/products/:id")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  updateSellerProduct(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: UpdateSellerProductDto) {
    return this.commerce.updateSellerProduct(req.authz!, id, body, correlationIdOf(req));
  }

  @Delete("seller/products/:id")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  deleteSellerProduct(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.commerce.deleteSellerProduct(req.authz!, id);
  }

  @Patch("seller/products/:id/variants/:variantId")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  updateVariant(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Param("variantId") variantId: string,
    @Body() body: UpdateVariantDto,
  ) {
    return this.commerce.updateSellerVariant(req.authz!, id, variantId, body);
  }

  @Get("inventory")
  @RequireCapability(CapabilityKey.COMMERCE_INVENTORY_MANAGE)
  inventory(@Req() req: AuthedRequest) {
    return this.commerce.sellerInventory(req.authz!);
  }

  @Get("seller/orders")
  @RequireCapability(CapabilityKey.COMMERCE_ORDERS_MANAGE)
  sellerOrders(@Req() req: AuthedRequest, @Query() query: ListProductsQueryDto & { state?: string }) {
    return this.commerce.sellerOrders(req.authz!, query);
  }

  @Get("seller/orders/:id")
  @RequireCapability(CapabilityKey.COMMERCE_ORDERS_MANAGE)
  sellerOrder(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.commerce.sellerOrder(req.authz!, id);
  }

  @Post("seller/orders/:id/fulfill")
  @RequireCapability(CapabilityKey.COMMERCE_ORDERS_MANAGE)
  fulfill(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: FulfillOrderDto,
    @Headers("idempotency-key") idempotencyKey?: string,
  ) {
    return this.commerce.fulfill(req.authz!, id, body, idempotencyKey);
  }

  @Get("customers")
  @RequireCapability(CapabilityKey.COMMERCE_ORDERS_MANAGE)
  customers(@Req() req: AuthedRequest) {
    return this.commerce.sellerCustomers(req.authz!);
  }

  @Get("promotions")
  @RequireCapability(CapabilityKey.COMMERCE_PROMOTIONS_MANAGE)
  promotions(@Req() req: AuthedRequest) {
    return this.commerce.listPromotions(req.authz!);
  }

  @Post("promotions")
  @RequireCapability(CapabilityKey.COMMERCE_PROMOTIONS_MANAGE)
  createPromotion(@Req() req: AuthedRequest, @Body() body: CreatePromotionDto) {
    return this.commerce.createPromotion(req.authz!, body);
  }

  @Patch("promotions/:id")
  @RequireCapability(CapabilityKey.COMMERCE_PROMOTIONS_MANAGE)
  updatePromotion(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: CreatePromotionDto) {
    return this.commerce.updatePromotion(req.authz!, id, body);
  }

  @Get("channels")
  @RequireCapability(CapabilityKey.COMMERCE_CHANNELS_MANAGE)
  channels(@Req() req: AuthedRequest) {
    return this.commerce.listChannels(req.authz!);
  }

  @Get("dashboard")
  @RequireCapability(CapabilityKey.COMMERCE_ANALYTICS)
  dashboard(@Req() req: AuthedRequest) {
    return this.commerce.dashboard(req.authz!);
  }

  @Get("policies/:kind")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  policy(@Req() req: AuthedRequest, @Param("kind") kind: string) {
    return this.commerce.latestPolicy(req.authz!.space!.id, kind);
  }

  @Post("policies")
  @RequireCapability(CapabilityKey.COMMERCE_PRODUCTS_MANAGE)
  upsertPolicy(@Req() req: AuthedRequest, @Body() body: UpsertPolicyDto) {
    return this.commerce.upsertPolicy(req.authz!, body.kind, body.document);
  }

  @Public()
  @Post("events")
  events(@Req() req: Request) {
    const payload = (req.body ?? {}) as { type: string; payload?: Record<string, unknown> };
    const raw = Buffer.from(JSON.stringify({ type: payload.type, payload: payload.payload }));
    return this.commerce.ingestEvent(req.header("x-adhoi-signature") ?? req.header("x-vendure-signature"), raw, payload);
  }

  @Public()
  @Get("assets/*")
  async asset(@Req() req: Request, @Res() res: Response) {
    const marker = "/commerce/assets/";
    const index = req.originalUrl.indexOf(marker);
    const path = index >= 0 ? req.originalUrl.slice(index + marker.length).split("?")[0] : "";
    const file = await this.commerce.fetchAsset(decodeURIComponent(path));
    if (!file) {
      res.status(404).json({ error: { code: "NOT_FOUND", message: "Asset not found", details: {} } });
      return;
    }
    res.setHeader("Content-Type", file.contentType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(file.body);
  }
}

@Controller()
export class OpenApiController {
  @Public()
  @Get("api/openapi.json")
  spec() {
    return COMMERCE_OPENAPI;
  }
}
