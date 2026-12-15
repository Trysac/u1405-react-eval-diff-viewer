import { expect, test } from "@playwright/test";
import { routes } from "./routes";

for (const route of routes) {
  test(`${route.name} loads without console errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(route.path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("loads sample runs and shows the diff summary", async ({ page }) => {
  await page.goto("./");
  await page.getByText("Load sample runs").click();
  await expect(page.getByText("improved: 1")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Total cost delta");
});
