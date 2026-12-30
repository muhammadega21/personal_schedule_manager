import { describe, expect, it } from "vitest";
import { getUserInitials } from "./useCurrentUser";

describe("getUserInitials", () => {
  it("extracts initials from full names cleanly", () => {
    expect(getUserInitials("Aulia Rahman")).toBe("AR");
    expect(getUserInitials("Nadia Pratama Putri")).toBe("NP");
    expect(getUserInitials("Budi")).toBe("BU");
    expect(getUserInitials("")).toBe("?");
    expect(getUserInitials(null)).toBe("?");
  });
});
