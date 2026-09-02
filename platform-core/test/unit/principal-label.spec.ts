import { principalPublicLabel } from "../../src/common/principal-label";

describe("principalPublicLabel", () => {
  it("prefers username, then name, then email local part", () => {
    expect(
      principalPublicLabel({ username: "ama", name: "Ama Mensah", email: "ama@example.com" }, "fallback"),
    ).toEqual({ username: "ama", displayName: "Ama Mensah" });
    expect(principalPublicLabel({ name: "Ama Mensah" }, "fallback")).toEqual({
      username: "fallback",
      displayName: "Ama Mensah",
    });
    expect(principalPublicLabel({ email: "joiner@example.com" }, "id")).toEqual({
      username: "joiner",
      displayName: "joiner",
    });
  });
});
