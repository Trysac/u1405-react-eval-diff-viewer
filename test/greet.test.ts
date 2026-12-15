import { expect, it } from "vitest";
import { greet } from "../src/greet";

it("greets a name and rejects blank", () => {
  expect(greet("Ada")).toContain("Ada");
  expect(greet("  ")).toBeNull();
});
