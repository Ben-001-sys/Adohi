import { ConfigurationScopeType } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import { validateConfigurationValue } from "../../src/configuration/configuration.registry";

describe("configuration validation", () => {
  it("accepts a known enum value in the right scope", () => {
    expect(() =>
      validateConfigurationValue("space.visibility", ConfigurationScopeType.SPACE, "private"),
    ).not.toThrow();
  });

  it("rejects unknown keys", () => {
    expect(() =>
      validateConfigurationValue("ads.format", ConfigurationScopeType.SPACE, "banner"),
    ).toThrow(AppException);
  });

  it("rejects the wrong scope", () => {
    expect(() =>
      validateConfigurationValue("space.visibility", ConfigurationScopeType.BRAND, "private"),
    ).toThrow(AppException);
  });

  it("rejects untyped dump values", () => {
    expect(() =>
      validateConfigurationValue("space.visibility", ConfigurationScopeType.SPACE, { anything: true }),
    ).toThrow(AppException);
  });

  it("accepts an empty space description", () => {
    expect(() =>
      validateConfigurationValue("space.description", ConfigurationScopeType.SPACE, ""),
    ).not.toThrow();
  });
});
