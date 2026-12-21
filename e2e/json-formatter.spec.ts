import { expect, test, type Page } from "@playwright/test";

async function replaceInputContent(page: Page, text: string) {
  const editor = page.getByLabel("JSON girişi");
  // A fill that lands before hydration gets merged with the server-rendered
  // sample, so retry until React owns the textarea and the value sticks.
  await expect(async () => {
    await editor.fill(text);
    await expect(editor).toHaveValue(text, { timeout: 500 });
  }).toPass();
}

test("shows a JSON validation error with the exact line and column", async ({ page }) => {
  await page.goto("/json-formatter");

  await replaceInputContent(page, '{\n  "a": 1,\n  b: 2\n}');

  await expect(page.getByText("Geçersiz · 3:3")).toBeVisible();
  await expect(page.getByText("Geçersiz JSON — Satır 3, Sütun 3")).toBeVisible();
  await page.getByRole("button", { name: /Hemen Onar/ }).click();
  await expect(page.getByText("Geçerli JSON")).toBeVisible();
});

test("minifies valid JSON and gives copy feedback", async ({ page }) => {
  await page.goto("/json-formatter");

  await replaceInputContent(page, '{"a":1,"b":2}');
  await expect(page.getByText("Geçerli JSON")).toBeVisible();

  await page.getByRole("button", { name: "Sıkıştır" }).click();
  const output = page.getByRole("tablist").locator("xpath=ancestor::section");
  await expect(output).toContainText('{"a":1,"b":2}');

  await page.getByRole("button", { name: /^Kopyala$/ }).click();
  await expect(page.getByRole("button", { name: /Kopyalandı/ })).toBeVisible();
});

test("runs non-destructive actions and writes them back to the input", async ({ page }) => {
  await page.goto("/json-formatter");

  const output = page.getByRole("tablist").locator("xpath=ancestor::section");
  await expect(output).toContainText("ghp_9fA2kLx81QzT");

  await expect(async () => {
    await page.getByRole("button", { name: /Maskele/ }).click();
    await expect(output).toContainText('"***"', { timeout: 500 });
  }).toPass();

  await page.getByRole("button", { name: "Girişe uygula" }).click();
  await expect(page.getByLabel("JSON girişi")).toHaveValue(/"\*\*\*"/);
  await expect(page.getByTitle("Aktif aksiyon sayısı")).toHaveCount(0);
});
