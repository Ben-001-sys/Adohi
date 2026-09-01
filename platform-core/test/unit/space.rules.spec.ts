import { SpaceType } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import { assertSpaceName, assertSpaceSlug, assertSpaceType } from "../../src/spaces/space.rules";

describe("space rules", () => {
  it("accepts justified space types", () => {
    expect(() => assertSpaceType(SpaceType.PERSONAL)).not.toThrow();
    expect(() => assertSpaceType(SpaceType.GROUP)).not.toThrow();
  });

  it("rejects later catalog types", () => {
    expect(() => assertSpaceType("CHURCH")).toThrow(AppException);
  });

  it("validates slug format", () => {
    expect(() => assertSpaceSlug("alice-personal")).not.toThrow();
    expect(() => assertSpaceSlug("Alice Personal")).toThrow(AppException);
  });

  it("rejects empty names", () => {
    expect(() => assertSpaceName("")).toThrow(AppException);
  });
});
