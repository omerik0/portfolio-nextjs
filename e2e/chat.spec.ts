import { expect, test, type Page } from "@playwright/test";

// These tests never reach the real backend: the browser's call to /api/chat
// is caught here and answered with a fixed response.

/** Opens the floating chat and returns the chat window. */
async function openChat(page: Page) {
  await page.getByRole("button", { name: "Open chat" }).click();
  return page.getByRole("dialog", { name: "Chat" });
}

test.describe("floating chat window", () => {
  test("the chat is closed at first, and the button opens it with the cursor in the box", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("dialog", { name: "Chat" })).toBeHidden();

    const chat = await openChat(page);

    await expect(chat).toBeVisible();
    await expect(chat.getByRole("textbox", { name: "Your question" })).toBeFocused();
  });

  test("an empty chat shows a welcome screen", async ({ page }) => {
    await page.goto("/");

    const chat = await openChat(page);

    await expect(chat.getByText("Ask me anything about Omer")).toBeVisible();
    await expect(chat.getByText(/studies, projects, skills/)).toBeVisible();
  });

  test("the close button closes the chat, and the conversation is still there after reopening", async ({
    page,
  }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({ json: { reply: "Omer studies Computer Science at HIT." } }),
    );
    await page.goto("/");
    const chat = await openChat(page);
    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();

    await chat.getByRole("button", { name: "Close" }).click();
    await expect(chat).toBeHidden();
    await openChat(page);

    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();
  });

  test("refreshing the page starts a new conversation", async ({ page }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({ json: { reply: "Omer studies Computer Science at HIT." } }),
    );
    await page.goto("/");
    let chat = await openChat(page);
    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();

    await page.reload();
    chat = await openChat(page);

    await expect(chat.getByText("Ask me anything about Omer")).toBeVisible();
    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeHidden();
  });

  test("Esc closes the chat, and the conversation is still there after reopening", async ({
    page,
  }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({ json: { reply: "Omer studies Computer Science at HIT." } }),
    );
    await page.goto("/");
    const chat = await openChat(page);
    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();
    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(chat).toBeHidden();
    await openChat(page);

    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();
    await expect(chat.getByText("Ask me anything about Omer")).toBeHidden();
  });

  test("after a long answer, the question box and the answer's end are both on screen", async ({
    page,
  }) => {
    const longAnswer = "Omer built many things. ".repeat(60) + "THE END";
    await page.route("**/api/chat", (route) => route.fulfill({ json: { reply: longAnswer } }));
    await page.goto("/");
    const chat = await openChat(page);
    const box = chat.getByRole("textbox", { name: "Your question" });

    await box.fill("What did Omer build?");
    await box.press("Enter");

    await expect(chat.getByText(/THE END/)).toBeVisible();
    await expect(box).toBeInViewport();
    await expect(chat.getByText("THE END", { exact: false })).toBeInViewport({ ratio: 0.1 });
  });

  test("on a phone, the chat window fits the screen width", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");

    const chat = await openChat(page);

    const box = await chat.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
    expect(box!.width).toBeGreaterThan(300);
  });
});

test.describe("asking questions", () => {
  test("asking a question shows Typing... and then the answer", async ({ page }) => {
    await page.route("**/api/chat", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.fulfill({ json: { reply: "Omer studies Computer Science at HIT." } });
    });
    await page.goto("/");
    const chat = await openChat(page);

    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();

    await expect(chat.getByText("Where does Omer study?")).toBeVisible();
    await expect(chat.getByText("Typing...")).toBeVisible();
    await expect(chat.getByText("Omer studies Computer Science at HIT.")).toBeVisible();
    await expect(chat.getByText("Typing...")).toBeHidden();
    // The answer comes after the question, not before it.
    await expect(chat.getByRole("listitem")).toHaveText([
      "Where does Omer study?",
      "Omer studies Computer Science at HIT.",
    ]);
  });

  test("messages pick their own text direction, so Hebrew shows right to left", async ({
    page,
  }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({ json: { reply: "עומר אוהד של מכבי תל אביב." } }),
    );
    await page.goto("/");
    const chat = await openChat(page);

    await chat.getByRole("textbox", { name: "Your question" }).fill("באיזו קבוצה הוא אוהד?");
    await chat.getByRole("button", { name: "Send" }).click();

    await expect(chat.getByText("באיזו קבוצה הוא אוהד?")).toHaveAttribute("dir", "auto");
    await expect(chat.getByText("עומר אוהד של מכבי תל אביב.")).toHaveAttribute("dir", "auto");
  });

  test("a failed answer shows an error and keeps the conversation", async ({ page }) => {
    await page.route("**/api/chat", (route) =>
      route.fulfill({ status: 502, json: { error: "Something went wrong, try again" } }),
    );
    await page.goto("/");
    const chat = await openChat(page);

    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();

    // Next.js adds its own hidden alert element to every page, so look only inside the chat.
    await expect(chat.getByRole("alert")).toHaveText("Something went wrong, try again");
    await expect(chat.getByText("Where does Omer study?")).toBeVisible();
  });

  test("after an error, earlier answers stay and the visitor can ask again", async ({ page }) => {
    let call = 0;
    await page.route("**/api/chat", (route) => {
      call += 1;
      if (call === 2) {
        return route.fulfill({ status: 502, json: { error: "Something went wrong, try again" } });
      }
      return route.fulfill({ json: { reply: `answer ${call}` } });
    });
    await page.goto("/");
    const chat = await openChat(page);
    const box = chat.getByRole("textbox", { name: "Your question" });

    await box.fill("First question");
    await box.press("Enter");
    await expect(chat.getByText("answer 1")).toBeVisible();
    await box.fill("Second question");
    await box.press("Enter");
    await expect(chat.getByRole("alert")).toHaveText("Something went wrong, try again");
    await expect(chat.getByText("answer 1")).toBeVisible();

    await box.fill("Third question");
    await box.press("Enter");

    await expect(chat.getByText("answer 3")).toBeVisible();
    await expect(chat.getByRole("alert")).toBeHidden();
  });

  test("when the network fails, the chat shows the general error", async ({ page }) => {
    await page.route("**/api/chat", (route) => route.abort());
    await page.goto("/");
    const chat = await openChat(page);

    await chat.getByRole("textbox", { name: "Your question" }).fill("Where does Omer study?");
    await chat.getByRole("button", { name: "Send" }).click();

    await expect(chat.getByRole("alert")).toHaveText("Something went wrong, try again");
    await expect(chat.getByText("Where does Omer study?")).toBeVisible();
  });

  test("the question box stops at 200 characters and shows a counter", async ({ page }) => {
    await page.goto("/");
    const chat = await openChat(page);
    const box = chat.getByRole("textbox", { name: "Your question" });

    await box.fill("a".repeat(250));

    await expect(box).toHaveValue("a".repeat(200));
    await expect(chat.getByText("200/200")).toBeVisible();
  });

  test("Send is disabled when the question is empty or only spaces", async ({ page }) => {
    await page.goto("/");
    const chat = await openChat(page);
    const send = chat.getByRole("button", { name: "Send" });
    const box = chat.getByRole("textbox", { name: "Your question" });

    await expect(send).toBeDisabled();
    await box.fill("   ");
    await expect(send).toBeDisabled();
    await box.fill("Hi");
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
    const chat = await openChat(page);
    const box = chat.getByRole("textbox", { name: "Your question" });

    await box.fill("Where does Omer study?");
    await box.press("Enter");
    await expect(chat.getByText("answer 1")).toBeVisible();
    await box.fill("For how long?");
    await box.press("Enter");
    await expect(chat.getByText("answer 2")).toBeVisible();

    expect(sentBodies[1]).toEqual({
      messages: [
        { role: "user", content: "Where does Omer study?" },
        { role: "assistant", content: "answer 1" },
        { role: "user", content: "For how long?" },
      ],
    });
  });
});

test("the 11th question sends only the recent conversation, so the backend can still check it", async ({
  page,
}) => {
  const sentBodies: { messages: { role: string; content: string }[] }[] = [];
  await page.route("**/api/chat", async (route) => {
    sentBodies.push(route.request().postDataJSON());
    await route.fulfill({ json: { reply: `Answer ${sentBodies.length}` } });
  });
  await page.goto("/");
  const chat = await openChat(page);
  const box = chat.getByRole("textbox", { name: "Your question" });

  for (let i = 1; i <= 11; i++) {
    await box.fill(`Question ${i}`);
    await box.press("Enter");
    await expect(chat.getByText(`Answer ${i}`, { exact: true })).toBeVisible();
  }

  const last = sentBodies[10].messages;
  expect(last.length).toBeLessThanOrEqual(20);
  expect(last[0].role).toBe("user");
  expect(last.at(-1)).toEqual({ role: "user", content: "Question 11" });
});

test("reaching the hourly limit shows a polite message", async ({ page }) => {
  await page.route("**/api/chat", (route) =>
    route.fulfill({
      status: 429,
      json: { error: "You've reached the limit of 10 messages per hour. Please try again later." },
    }),
  );
  await page.goto("/");
  const chat = await openChat(page);

  await chat.getByRole("textbox", { name: "Your question" }).fill("One more question");
  await chat.getByRole("button", { name: "Send" }).click();

  await expect(chat.getByRole("alert")).toHaveText(
    "You've reached the limit of 10 messages per hour. Please try again later.",
  );
});
