import { expect, test } from "@playwright/test";

// These tests never reach the real backend: the browser's call to /api/chat
// is caught here and answered with a fixed response.

test("asking a question shows Typing... and then the answer", async ({ page }) => {
  await page.route("**/api/chat", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({ json: { reply: "Omer studies Computer Science at HIT." } });
  });
  await page.goto("/");

  await page.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByText("Where does Omer study?")).toBeVisible();
  await expect(page.getByText("Typing...")).toBeVisible();
  await expect(page.getByText("Omer studies Computer Science at HIT.")).toBeVisible();
  await expect(page.getByText("Typing...")).toBeHidden();
});

test("messages pick their own text direction, so Hebrew shows right to left", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({ json: { reply: "עומר אוהד של מכבי תל אביב." } }),
  );
  await page.goto("/");

  await page.getByRole("textbox", { name: "Your question" }).fill("באיזו קבוצה הוא אוהד?");
  await page.getByRole("button", { name: "Send" }).click();

  await expect(page.getByText("באיזו קבוצה הוא אוהד?")).toHaveAttribute("dir", "auto");
  await expect(page.getByText("עומר אוהד של מכבי תל אביב.")).toHaveAttribute("dir", "auto");
});

test("a failed answer shows an error and keeps the conversation", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({ status: 502, json: { error: "Something went wrong, try again" } }),
  );
  await page.goto("/");

  await page.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
  await page.getByRole("button", { name: "Send" }).click();

  // Next.js adds its own hidden alert element to every page, so look only inside the chat.
  const chat = page.getByRole("region", { name: "Ask me about Omer" });
  await expect(chat.getByRole("alert")).toHaveText("Something went wrong, try again");
  await expect(page.getByText("Where does Omer study?")).toBeVisible();
});
