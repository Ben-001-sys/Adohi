import { AccountType } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import { assertAccountName, assertAccountType } from "../../src/accounts/account.rules";

describe("account rules", () => {
  it("accepts a valid name and type", () => {
    expect(() => assertAccountName("Acme Business")).not.toThrow();
    expect(() => assertAccountType(AccountType.BUSINESS)).not.toThrow();
  });

  it("rejects a short name", () => {
    expect(() => assertAccountName("A")).toThrow(AppException);
  });

  it("rejects an unknown type", () => {
    expect(() => assertAccountType("MARKETPLACE")).toThrow(AppException);
  });
});
