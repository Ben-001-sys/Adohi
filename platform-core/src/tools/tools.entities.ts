import { CollectionMemberEntity } from "./persistence/collection-member.entity";
import { CollectionEntity } from "./persistence/collection.entity";
import { DecisionCandidateEntity } from "./persistence/decision-candidate.entity";
import { DecisionCriterionEntity } from "./persistence/decision-criterion.entity";
import { DecisionEntity } from "./persistence/decision.entity";
import { ListItemEntity } from "./persistence/list-item.entity";
import { ListEntity } from "./persistence/list.entity";
import { NoteEntity } from "./persistence/note.entity";
import { ObjectLinkEntity } from "./persistence/object-link.entity";
import { OwnedItemEntity } from "./persistence/owned-item.entity";
import { PlanEntity } from "./persistence/plan.entity";
import { ReminderEntity } from "./persistence/reminder.entity";
import { SavedItemEntity } from "./persistence/saved-item.entity";
import { ShareEntity } from "./persistence/share.entity";
import { TaskEntity } from "./persistence/task.entity";

export const TOOL_ENTITIES = [
  SavedItemEntity,
  CollectionEntity,
  CollectionMemberEntity,
  ListEntity,
  ListItemEntity,
  PlanEntity,
  TaskEntity,
  ReminderEntity,
  DecisionEntity,
  DecisionCandidateEntity,
  DecisionCriterionEntity,
  NoteEntity,
  OwnedItemEntity,
  ShareEntity,
  ObjectLinkEntity,
];
