import { Injectable, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ALL_CAPABILITIES } from "../common/enums";
import { generateId } from "../common/ids";
import { CapabilityEntity } from "./persistence/capability.entity";

const DESCRIPTIONS: Record<string, string> = {
  "space.view": "View a space and its public context",
  "space.manage": "Update space settings",
  "space.members.view": "View space members",
  "space.members.manage": "Invite, suspend, and remove members",
  "profile.manage": "Manage the current principal profile",
  "account.manage": "Manage the account that owns the space",
  "brand.manage": "Create and update brands",
  "configuration.manage": "Write scoped configuration",
  "audit.view": "Query audit events in context",
  "content.view": "View Space content through the Adohi API",
  "content.manage": "Create and update Payload-backed content",
  "content.publish": "Publish or unpublish content",
  "tools.manage": "Use personal Capture, Organize, Plan, Decide, and Remember tools",
  "share.create": "Create unlisted shares",
  "commerce.enabled": "Browse catalog, cart, checkout, and own orders",
  "commerce.products.manage": "Create and update seller products",
  "commerce.inventory.manage": "Update seller inventory",
  "commerce.orders.manage": "View and fulfill authorized seller orders",
  "commerce.promotions.manage": "Create and manage Vendure promotions",
  "commerce.channels.manage": "List and configure sales channels",
  "commerce.analytics": "View seller commerce dashboard summaries",
};

@Injectable()
export class CapabilitySeed implements OnModuleInit {
  constructor(
    @InjectRepository(CapabilityEntity)
    private readonly capabilities: Repository<CapabilityEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    for (const key of ALL_CAPABILITIES) {
      await this.capabilities
        .createQueryBuilder()
        .insert()
        .into(CapabilityEntity)
        .values({
          id: generateId(),
          key,
          description: DESCRIPTIONS[key] ?? key,
        })
        .orIgnore()
        .execute();
    }
  }
}
