import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { CapabilityKey, SpaceStatus, SpaceType } from "../common/enums";
import { mapPublicSpace, mapSpace } from "../common/dto/mappers";
import { CreateSpaceDto, UpdateSpaceDto } from "../common/dto/request.dto";
import { forbidden } from "../common/errors";
import { Public } from "../identity/public.decorator";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { ContextService } from "./context.service";
import { SpacesService } from "./spaces.service";

@Controller("spaces")
export class SpacesController {
  constructor(
    private readonly spaces: SpacesService,
    private readonly context: ContextService,
  ) {}

  @Post()
  async create(@Req() req: AuthedRequest, @Body() body: CreateSpaceDto) {
    return mapSpace(await this.spaces.create(req.principal!, req.authz, body, correlationIdOf(req)));
  }

  @Get()
  async list(@Req() req: AuthedRequest) {
    const rows = await this.spaces.listAccessible(req.principal!);
    return { spaces: rows.map(mapSpace) };
  }

  @Public()
  @Get("directory")
  async directory() {
    const rows = await this.spaces.listPublic();
    return { spaces: rows.map(mapPublicSpace) };
  }

  @Public()
  @Get(":id/profile")
  async profile(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.spaces.publicProfile(id, req.principal);
  }

  @Public()
  @Get(":id/followers")
  async followers(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.spaces.listPublicFollowers(id, req.principal);
  }

  @Get(":id")
  async get(@Req() req: AuthedRequest, @Param("id") id: string) {
    const ctx = await this.context.resolve(req.principal!, id);
    if (!ctx.capabilities.includes(CapabilityKey.SPACE_VIEW)) {
      throw forbidden();
    }
    return mapSpace(ctx.space!);
  }

  @Patch(":id")
  @RequireCapability(CapabilityKey.SPACE_MANAGE)
  async update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateSpaceDto,
  ) {
    return mapSpace(
      await this.spaces.update(req.principal!, req.authz!, id, body, correlationIdOf(req)),
    );
  }
}
