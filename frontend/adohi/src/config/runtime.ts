export type DataMode = "live" | "fixtures";

export function dataMode(): DataMode {
  return process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "fixtures" ? "fixtures" : "live";
}

export function isFixturesMode(): boolean {
  return dataMode() === "fixtures";
}

export function isLiveMode(): boolean {
  return dataMode() === "live";
}

export function allowDevAuth(): boolean {
  return process.env.NEXT_PUBLIC_ADOHI_DEV_AUTH === "true";
}

export const APP_SESSION_COOKIE = "adohi_session";
export const APP_SPACE_COOKIE = "adohi_space";

export function apiBasePath(): string {
  return "/api/v1";
}
