import { AccountStatus, AccountType } from "../common/enums";
import { validationError } from "../common/errors";

const ACCOUNT_TYPES = new Set(Object.values(AccountType));

export function assertAccountName(name: string): void {
  if (!name || name.trim().length < 2 || name.trim().length > 200) {
    throw validationError("Account name must be between 2 and 200 characters");
  }
}

export function assertAccountType(type: string): asserts type is AccountType {
  if (!ACCOUNT_TYPES.has(type as AccountType)) {
    throw validationError("Invalid account type");
  }
}

export function assertAccountActive(status: AccountStatus): void {
  if (status !== AccountStatus.ACTIVE) {
    throw validationError("Account is not active");
  }
}
