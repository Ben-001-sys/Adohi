import type { TypeOrmModuleOptions } from "@nestjs/typeorm";
import { InitialFoundation1767040000000 } from "../../migrations/1767040000000-InitialFoundation";
import { SessionsAndOidcLogin1767041000000 } from "../../migrations/1767041000000-SessionsAndOidcLogin";
import { ContentAndTools1767042000000 } from "../../migrations/1767042000000-ContentAndTools";
import { SessionHandoffAndReturnTo1767043000000 } from "../../migrations/1767043000000-SessionHandoffAndReturnTo";
import { CommerceFoundation1767044000000 } from "../../migrations/1767044000000-CommerceFoundation";
import { LibraryAndListMembers1767045000000 } from "../../migrations/1767045000000-LibraryAndListMembers";
import { SpaceFollowsAndInvitationPending1767046000000 } from "../../migrations/1767046000000-SpaceFollowsAndInvitationPending";
import { PublicSpacesSlugAndCollections1767047000000 } from "../../migrations/1767047000000-PublicSpacesSlugAndCollections";
import { Relationships1767048000000 } from "../../migrations/1767048000000-Relationships";
import { HandoffContinuation1767049000000 } from "../../migrations/1767049000000-HandoffContinuation";
import { ENTITIES } from "./entities";

export function typeOrmOptions(database?: string): TypeOrmModuleOptions {
  const sync = process.env.DB_SYNC === "true";
  return {
    type: "postgres",
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME ?? "postgres",
    password: process.env.DB_PASSWORD ?? "",
    database: database ?? process.env.DB_NAME ?? "adohi_platform",
    entities: ENTITIES,
    migrations: [
      InitialFoundation1767040000000,
      SessionsAndOidcLogin1767041000000,
      ContentAndTools1767042000000,
      SessionHandoffAndReturnTo1767043000000,
      CommerceFoundation1767044000000,
      LibraryAndListMembers1767045000000,
      SpaceFollowsAndInvitationPending1767046000000,
      PublicSpacesSlugAndCollections1767047000000,
      Relationships1767048000000,
      HandoffContinuation1767049000000,
    ],
    migrationsRun: !sync,
    synchronize: sync,
    logging: process.env.DB_LOGGING === "true",
    autoLoadEntities: false,
  };
}
