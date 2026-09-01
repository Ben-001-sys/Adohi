import { SpaceStatus, SpaceType } from "../common/enums";
import { validationError } from "../common/errors";

const SPACE_TYPES = new Set(Object.values(SpaceType));

export function assertSpaceName(name: string): void {
  if (!name || name.trim().length < 2 || name.trim().length > 200) {
    throw validationError("Space name must be between 2 and 200 characters");
  }
}

export function assertSpaceSlug(slug: string): void {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 80) {
    throw validationError("Space slug must be lowercase kebab-case");
  }
}

export function assertSpaceType(type: string): asserts type is SpaceType {
  if (!SPACE_TYPES.has(type as SpaceType)) {
    throw validationError("Invalid space type");
  }
}

export function assertSpaceActive(status: SpaceStatus): void {
  if (status !== SpaceStatus.ACTIVE) {
    throw validationError("Space is not active");
  }
}
