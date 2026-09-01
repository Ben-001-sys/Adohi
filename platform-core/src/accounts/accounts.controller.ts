import { Body, Controller, Get, Param, Patch, Post, Req } from "@nestjs/common";
import { mapAccount } from "../common/dto/mappers";
import { CreateAccountDto, UpdateAccountDto } from "../common/dto/request.dto";
import { correlationIdOf, type AuthedRequest } from "../common/request-context";
import { AccountsService } from "./accounts.service";

@Controller("accounts")
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Post()
  async create(@Req() req: AuthedRequest, @Body() body: CreateAccountDto) {
    return mapAccount(await this.accounts.create(req.principal!, body, correlationIdOf(req)));
  }

  @Get()
  async list(@Req() req: AuthedRequest) {
    const rows = await this.accounts.listAccessible(req.principal!);
    return { accounts: rows.map(mapAccount) };
  }

  @Get(":id")
  async get(@Req() req: AuthedRequest, @Param("id") id: string) {
    return mapAccount(await this.accounts.get(req.principal!, req.authz, id));
  }

  @Patch(":id")
  async update(
    @Req() req: AuthedRequest,
    @Param("id") id: string,
    @Body() body: UpdateAccountDto,
  ) {
    return mapAccount(
      await this.accounts.update(req.principal!, req.authz, id, body, correlationIdOf(req)),
    );
  }
}
