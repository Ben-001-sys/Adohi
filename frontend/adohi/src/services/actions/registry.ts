import type { SpaceType } from "@/domains/types";

export type ActionId =
  | "save"
  | "add-to-collection"
  | "add-to-list"
  | "plan"
  | "compare"
  | "share"
  | "note"
  | "remember"
  | "publish"
  | "unpublish"
  | "preview"
  | "archive";

export type ActionObjectType =
  | "saved_item"
  | "collection"
  | "list"
  | "plan"
  | "decision"
  | "note"
  | "owned_item"
  | "content"
  | "place"
  | "product";

export type ActionDefinition = {
  id: ActionId;
  label: string;
  icon: string;
  objectTypes: ActionObjectType[];
  requiredCapability?: string;
  href?: (objectId: string) => string;
};

const ACTIONS: ActionDefinition[] = [
  { id: "save", label: "Save", icon: "heart", objectTypes: ["product", "place", "content"], requiredCapability: "tools.manage" },
  { id: "add-to-collection", label: "Add to collection", icon: "collections", objectTypes: ["saved_item", "content"], requiredCapability: "tools.manage" },
  { id: "add-to-list", label: "Add to list", icon: "list", objectTypes: ["saved_item"], requiredCapability: "tools.manage" },
  { id: "plan", label: "Plan", icon: "check", objectTypes: ["saved_item", "place", "content"], requiredCapability: "tools.manage" },
  { id: "compare", label: "Compare", icon: "compare", objectTypes: ["saved_item", "product"], requiredCapability: "tools.manage" },
  { id: "share", label: "Share", icon: "share", objectTypes: ["collection", "list", "plan", "content", "decision", "saved_item", "note", "owned_item", "product"], requiredCapability: "share.create" },
  { id: "note", label: "Add note", icon: "note", objectTypes: ["saved_item", "content", "owned_item", "collection", "plan"], requiredCapability: "tools.manage" },
  { id: "remember", label: "History", icon: "archive", objectTypes: ["saved_item", "owned_item"], requiredCapability: "tools.manage", href: () => "/remember" },
  { id: "preview", label: "Preview", icon: "search", objectTypes: ["content"], requiredCapability: "content.view" },
  { id: "publish", label: "Publish", icon: "idea", objectTypes: ["content"], requiredCapability: "content.publish" },
  { id: "unpublish", label: "Unpublish", icon: "hide", objectTypes: ["content"], requiredCapability: "content.publish" },
  { id: "archive", label: "Archive", icon: "archive", objectTypes: ["saved_item", "owned_item"], requiredCapability: "tools.manage" },
];

export function actionsFor(input: {
  objectType: ActionObjectType;
  capabilities: string[];
  spaceType?: SpaceType;
  canEdit?: boolean;
  canPublish?: boolean;
}): ActionDefinition[] {
  return ACTIONS.filter((action) => {
    if (!action.objectTypes.includes(input.objectType)) return false;
    if (action.requiredCapability && !input.capabilities.includes(action.requiredCapability)) return false;
    if (action.id === "publish" && input.canPublish === false) return false;
    if (action.id === "unpublish" && input.canPublish === false) return false;
    return true;
  });
}
