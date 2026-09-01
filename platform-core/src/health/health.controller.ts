import { Controller, Get } from "@nestjs/common";
import { DataSource } from "typeorm";
import { Public } from "../identity/public.decorator";

@Controller()
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  @Public()
  @Get("health")
  health() {
    return { status: "ok" };
  }

  @Public()
  @Get("ready")
  async ready() {
    await this.dataSource.query("SELECT 1");
    return { status: "ready" };
  }

  @Public()
  @Get("version")
  version() {
    return { version: process.env.npm_package_version ?? "0.1.0" };
  }
}
