import { ConfigurationScopeType } from "../common/enums";
import { validationError } from "../common/errors";

export type ConfigurationDefinition = {
  key: string;
  valueType: "string" | "enum";
  allowedScopes: ConfigurationScopeType[];
  enumValues?: string[];
  allowEmpty?: boolean;
  maxLength?: number;
};

export const CONFIGURATION_REGISTRY: Record<string, ConfigurationDefinition> = {
  "space.visibility": {
    key: "space.visibility",
    valueType: "enum",
    allowedScopes: [ConfigurationScopeType.SPACE],
    enumValues: ["private", "unlisted", "public"],
  },
  "space.join_policy": {
    key: "space.join_policy",
    valueType: "enum",
    allowedScopes: [ConfigurationScopeType.SPACE],
    enumValues: ["invite_only", "anyone", "approval_required"],
  },
  "space.description": {
    key: "space.description",
    valueType: "string",
    allowedScopes: [ConfigurationScopeType.SPACE],
    allowEmpty: true,
    maxLength: 500,
  },
  "brand.display_name": {
    key: "brand.display_name",
    valueType: "string",
    allowedScopes: [ConfigurationScopeType.BRAND],
  },
};

export function validateConfigurationValue(
  key: string,
  scopeType: ConfigurationScopeType,
  value: unknown,
): void {
  const definition = CONFIGURATION_REGISTRY[key];
  if (!definition) {
    throw validationError("Unknown configuration key", { key });
  }
  if (!definition.allowedScopes.includes(scopeType)) {
    throw validationError("Configuration key is not allowed in this scope", { key, scopeType });
  }
  if (definition.valueType === "string") {
    const maxLength = definition.maxLength ?? 200;
    if (typeof value !== "string" || value.length > maxLength) {
      throw validationError("Configuration value must be a string", { maxLength });
    }
    if (!definition.allowEmpty && value.trim().length === 0) {
      throw validationError("Configuration value must be a non-empty string");
    }
    return;
  }
  if (definition.valueType === "enum") {
    if (typeof value !== "string" || !definition.enumValues?.includes(value)) {
      throw validationError("Configuration value is not an allowed option", {
        allowed: definition.enumValues,
      });
    }
  }
}
