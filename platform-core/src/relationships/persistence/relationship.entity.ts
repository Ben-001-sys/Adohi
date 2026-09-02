import { Column, Entity, Index } from "typeorm";
import { BaseEntity } from "../../common/database/base.entity";
import {
  RelationshipActorType,
  RelationshipSource,
  RelationshipState,
  RelationshipTargetType,
  StoredRelationshipType,
} from "../../common/enums";

@Entity({ name: "relationships" })
@Index("uq_relationships_actor_target_type", ["actorType", "actorId", "targetType", "targetId", "relationshipType"], {
  unique: true,
})
@Index("idx_relationships_actor_state", ["actorType", "actorId", "state"])
@Index("idx_relationships_target_type_state", ["targetType", "targetId", "relationshipType", "state"])
export class RelationshipEntity extends BaseEntity {
  @Column({ type: "varchar", length: 32, name: "actor_type" })
  actorType!: RelationshipActorType;

  @Column({ type: "uuid", name: "actor_id" })
  actorId!: string;

  @Column({ type: "varchar", length: 32, name: "target_type" })
  targetType!: RelationshipTargetType;

  @Column({ type: "uuid", name: "target_id" })
  targetId!: string;

  @Column({ type: "varchar", length: 64, name: "target_kind", nullable: true })
  targetKind!: string | null;

  @Column({ type: "varchar", length: 32, name: "relationship_type" })
  relationshipType!: StoredRelationshipType;

  @Column({ type: "varchar", length: 32 })
  state!: RelationshipState;

  @Column({ type: "varchar", length: 32, default: RelationshipSource.DIRECT })
  source!: RelationshipSource;

  @Column({ type: "timestamptz", name: "starts_at", nullable: true })
  startsAt!: Date | null;

  @Column({ type: "timestamptz", name: "ends_at", nullable: true })
  endsAt!: Date | null;

  @Column({ type: "timestamptz", name: "revoked_at", nullable: true })
  revokedAt!: Date | null;

  @Column({ type: "jsonb", default: {} })
  metadata!: Record<string, unknown>;
}
