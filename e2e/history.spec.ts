import { expect, test } from "@playwright/test";

test("copying a JSON result adds it to the history popover", async ({
  page,
}) => {
  await page.goto("/json-formatter");
  const history = page.getByRole("button", { name: "Geçmiş" });
  await expect(async () => {
    await page.getByRole("button", { name: /^Kopyala$/ }).click();
    await expect(history).toContainText("1", { timeout: 500 });
  }).toPass();

  await history.click();
  const popover = page.getByText("SON İŞLEMLER").locator("xpath=../..");
  await expect(popover.getByText("JSON Suite", { exact: true })).toBeVisible();
  await expect(popover.getByText("az önce")).toBeVisible();
});

test("history popover shows an empty state before anything is copied", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Geçmiş" }).click();
  await expect(page.getByText("Henüz işlem yok.")).toBeVisible();
});
