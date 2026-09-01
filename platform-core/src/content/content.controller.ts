import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { RequireCapability } from "../authorization/require-capability.decorator";
import { CapabilityKey } from "../common/enums";
import { unprocessable } from "../common/errors";
import { Public } from "../identity/public.decorator";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { CreateContentDto, UpdateContentDto } from "./content.dto";
import { ContentService } from "./content.service";

@Controller("content")
export class ContentController {
  constructor(private readonly content: ContentService) {}

  @Get("schema")
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  schema() {
    return this.content.schema();
  }

  @Get("media")
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  listMedia(@Req() req: AuthedRequest) {
    return this.content.listMedia(req.authz!).then((items) => ({ items }));
  }

  @Post("media")
  @RequireCapability(CapabilityKey.CONTENT_MANAGE)
  @UseInterceptors(FileInterceptor("file"))
  uploadMedia(
    @Req() req: AuthedRequest,
    @UploadedFile() file: { buffer: Buffer; originalname: string; mimetype: string } | undefined,
    @Body("alt") alt?: string,
  ) {
    if (!file?.buffer) {
      throw unprocessable("Choose a file to upload");
    }
    return this.content.uploadMedia(req.authz!, file, alt ?? "");
  }

  @Public()
  @Get("media/:id/file")
  async mediaFile(@Param("id") id: string, @Res() res: Response) {
    const file = await this.content.mediaFile(id);
    res.setHeader("Content-Type", file.contentType);
    res.setHeader("Content-Disposition", `inline; filename="${file.filename}"`);
    res.send(file.body);
  }

  @Public()
  @Get("published/:id")
  published(@Param("id") id: string) {
    return this.content.getPublished(id);
  }

  @Post()
  @RequireCapability(CapabilityKey.CONTENT_MANAGE)
  create(@Req() req: AuthedRequest, @Body() body: CreateContentDto) {
    return this.content.create(req.authz!, body, correlationIdOf(req));
  }

  @Get()
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  list(@Req() req: AuthedRequest) {
    return this.content.list(req.authz!).then((items) => ({ items }));
  }

  @Get(":id")
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  get(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.get(req.authz!, id, true);
  }

  @Get(":id/preview")
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  preview(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.preview(req.authz!, id);
  }

  @Get(":id/versions")
  @RequireCapability(CapabilityKey.CONTENT_VIEW)
  versions(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.versions(req.authz!, id).then((items) => ({ items }));
  }

  @Post(":id/restore/:versionId")
  @RequireCapability(CapabilityKey.CONTENT_MANAGE)
  restore(@Req() req: AuthedRequest, @Param("id") id: string, @Param("versionId") versionId: string) {
    return this.content.restore(req.authz!, id, versionId, correlationIdOf(req));
  }

  @Post(":id/duplicate")
  @RequireCapability(CapabilityKey.CONTENT_MANAGE)
  duplicate(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.duplicate(req.authz!, id, correlationIdOf(req));
  }

  @Patch(":id")
  @RequireCapability(CapabilityKey.CONTENT_MANAGE)
  update(@Req() req: AuthedRequest, @Param("id") id: string, @Body() body: UpdateContentDto) {
    return this.content.update(req.authz!, id, body, correlationIdOf(req));
  }

  @Post(":id/publish")
  @RequireCapability(CapabilityKey.CONTENT_PUBLISH)
  publish(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.publish(req.authz!, id, correlationIdOf(req));
  }

  @Post(":id/unpublish")
  @RequireCapability(CapabilityKey.CONTENT_PUBLISH)
  unpublish(@Req() req: AuthedRequest, @Param("id") id: string) {
    return this.content.unpublish(req.authz!, id, correlationIdOf(req));
  }
}
