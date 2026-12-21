import { expect, test } from "@playwright/test";

test("the sidebar has no favorites section any more", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("SIK KULLANILANLAR")).toHaveCount(0);
  await expect(page.getByRole("navigation").getByRole("link", { name: /JSON Suite/ })).toHaveCount(1);
});

test("starring a tool on the home page lists it first and remembers it", async ({ page }) => {
  await page.goto("/");
  const first = page.getByRole("listitem").first();
  await expect(first).toContainText("JSON Suite");

  await page.getByRole("button", { name: /Favorilere ekle: Üreticiler/ }).click();
  await expect(page.getByRole("listitem").first()).toContainText("Üreticiler");
  expect(await page.evaluate(() => localStorage.getItem("fnstack-favorites"))).toBe('["/generators"]');

  await page.reload();
  await expect(page.getByRole("listitem").first()).toContainText("Üreticiler");
  await page.getByRole("button", { name: /Favorilerden çıkar: Üreticiler/ }).click();
  await expect(page.getByRole("listitem").first()).toContainText("JSON Suite");
});

test("the home page can be sorted and the choice sticks", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Sırala").selectOption("za");
  await expect(page.getByRole("listitem").first()).toContainText("Üreticiler");
  await page.reload();
  await expect(page.getByLabel("Sırala")).toHaveValue("za");
  await expect(page.getByRole("listitem").first()).toContainText("Üreticiler");
});
