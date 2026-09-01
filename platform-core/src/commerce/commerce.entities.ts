import { CommercePolicySnapshotEntity } from "./persistence/commerce-policy-snapshot.entity";
import { CommercePolicyEntity } from "./persistence/commerce-policy.entity";
import { CommerceSessionEntity } from "./persistence/commerce-session.entity";
import { CommerceStoreEntity } from "./persistence/commerce-store.entity";
import { IdempotencyKeyEntity } from "./persistence/idempotency-key.entity";
import { OutboxEventEntity } from "./persistence/outbox-event.entity";

export const COMMERCE_ENTITIES = [
  CommerceStoreEntity,
  CommerceSessionEntity,
  OutboxEventEntity,
  IdempotencyKeyEntity,
  CommercePolicyEntity,
  CommercePolicySnapshotEntity,
];
