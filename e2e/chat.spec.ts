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

test("the question box stops at 200 characters and shows a counter", async ({ page }) => {
  await page.goto("/");
  const box = page.getByRole("textbox", { name: "Your question" });

  await box.fill("a".repeat(250));

  await expect(box).toHaveValue("a".repeat(200));
  await expect(page.getByText("200/200")).toBeVisible();
});

test("Send is disabled when the question is empty or only spaces", async ({ page }) => {
  await page.goto("/");
  const send = page.getByRole("button", { name: "Send" });

  await expect(send).toBeDisabled();
  await page.getByRole("textbox", { name: "Your question" }).fill("   ");
  await expect(send).toBeDisabled();
  await page.getByRole("textbox", { name: "Your question" }).fill("Hi");
  await expect(send).toBeEnabled();
});

test("the second question is sent together with the first question and answer", async ({
  page,
}) => {
  const sentBodies: unknown[] = [];
  await page.route("**/api/chat", async (route) => {
    sentBodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { reply: `answer ${sentBodies.length}` } });
  });
  await page.goto("/");
  const box = page.getByRole("textbox", { name: "Your question" });

  await box.fill("Where does Omer study?");
  await box.press("Enter");
  await expect(page.getByText("answer 1")).toBeVisible();
  await box.fill("For how long?");
  await box.press("Enter");
  await expect(page.getByText("answer 2")).toBeVisible();

  expect(sentBodies[1]).toEqual({
    messages: [
      { role: "user", content: "Where does Omer study?" },
      { role: "assistant", content: "answer 1" },
      { role: "user", content: "For how long?" },
    ],
  });
});
