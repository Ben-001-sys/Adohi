import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { CapabilityKey } from "../common/enums";
import { mapBrand } from "../common/dto/mappers";
import { CreateBrandDto, UpdateBrandDto } from "../common/dto/request.dto";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { BrandsService } from "./brands.service";

@Controller("brands")
export class BrandsController {
  constructor(private readonly brands: BrandsService) {}

  @Post()
  @RequireCapability(CapabilityKey.BRAND_MANAGE)
  async create(@Req() req: AuthedRequest, @Body() body: CreateBrandDto) {
    return mapBrand(await this.brands.create(req.principal!, req.authz, body, correlationIdOf(req)));
  }

  @Get(":id")
  async get(@Param("id") id: string) {
    return mapBrand(await this.brands.get(id));
  }

  @Patch(":id")
  @RequireCapability(CapabilityKey.BRAND_MANAGE)
  async update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateBrandDto,
  ) {
    return mapBrand(
      await this.brands.update(req.principal!, req.authz, id, body, correlationIdOf(req)),
    );
  }
}
