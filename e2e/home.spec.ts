import { expect, test } from "@playwright/test";

test("home page shows Omer's name, role and a short intro", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1, name: "Omer Maimon" })).toBeVisible();
  await expect(page.getByText("Software Developer")).toBeVisible();
  await expect(page.getByText(/Computer Science student at HIT/)).toBeVisible();
});

test("home page links to GitHub and LinkedIn", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("link", { name: "GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/omerik0",
  );
  await expect(page.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
    "href",
    "https://www.linkedin.com/in/omer-maimon-dev",
  );
});

test("home page has a floating button that opens the chat", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Open chat" })).toBeVisible();
});

test("the site is in English, left to right", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
