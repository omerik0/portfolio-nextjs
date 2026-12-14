# Plan: צ'אט בינה מלאכותית שעונה על עומר

Spec: [spec.md](spec.md)

## Approach

הכל חי בפרויקט אחד של נקסט, לפי המבנה שנקבע באפיון:

- **הפרונט:** `src/app/page.tsx` מציג את הדף, ו־`src/components/Chat.tsx` הוא רכיב הצ'אט. השיחה נשמרת רק בזיכרון של הדף, ולכן נמחקת ברענון.
- **הבק:** `src/app/api/chat/route.ts`. הוא מפעיל שלושה קבצי עזר, לפי הסדר:
  1. `src/lib/validate-message.ts`: בודק את כל השיחה.
  2. `src/lib/rate-limit.ts`: סופר הודעות ב־`Upstash`, לפי כתובת `IP`. ב־`Vercel` הכתובת מגיעה בכותרת `x-forwarded-for`. כשאין כותרת כזו, כמו בפיתוח על המחשב, הכתובת היא `local`.
  3. `src/lib/claude.ts`: בונה את ההוראות ל־`Claude` מתוך `content/about-me.md`, ושולח את השיחה.
- **`Claude`:** החבילה הרשמית `@anthropic-ai/sdk`. הדגם הוא `claude-haiku-5-5`, עם `effort: "low"`, כי זה צ'אט קצר. עומר בחר בו כי הוא זול פי 40 מ־`claude-opus-5-5`, ומספיק לשאלות לפי קובץ אחד. התשובה מגיעה בבת אחת, בלי זרימה מילה אחרי מילה. אם `Claude` מסרב לענות מסיבות בטיחות, הסירוב מוצג כמו שגיאה.
- **אורך התשובה:** ההוראות מבקשות תשובה קצרה. אם בכל זאת חוזרת תשובה של יותר מ־2,000 תווים, הבק חותך אותה ל־2,000 ומוסיף "...". אחרת, השיחה הבאה תיחסם בבדיקה של קריטריון 7.
- **בדיקות:**
  - `Vitest` בודק את קבצי העזר ואת הבק. `Claude` ו־`Upstash` מוחלפים בזיופים.
  - `Playwright` בודק את הדף בדפדפן אמיתי. את הבקשות ל־`/api/chat` הוא מיירט בתוך הדפדפן, ומחזיר תשובות קבועות. ככה הבדיקה לא תלויה במפתחות.
- **לפני כל משימה של קוד:** קוראים את התיעוד של נקסט שמגיע עם הפרויקט, בתיקייה `node_modules/next/dist/docs`. הגרסה הזו חדשה, ויש בה שינויים. כך כתוב ב־`AGENTS.md`.

## Tasks

### Task 1: שלד עובד: הדף הראשי, בדיקה בדפדפן, ובדיקה אוטומטית בגיטהאב

- Acceptance criteria:
  - הדף מציג את השם, תפקיד, כמה שורות על עומר, ומקום לצ'אט. קריטריון 1.
  - הפקודות `lint`, `typecheck`, `test:e2e` ו־`build` עוברות על המחשב.
  - גיטהאב מריץ את כל הבדיקות בכל העלאה, והן עוברות. קריטריון 11, החלק הראשון.
- Test that proves it: `e2e/home.spec.ts`: "הדף מציג את השם ואת השורות על עומר".
- Files: `src/app/layout.tsx`, `src/app/page.tsx`, `package.json`, `playwright.config.ts`, `e2e/home.spec.ts`, `.github/workflows/ci.yml`
- הערה: כדי לראות את הבדיקה בגיטהאב, צריך להעלות לשם את הענף הראשי ואת הענף שלנו. נבקש ממך אישור לפני כן.

### Task 2: שאלה אחת, תשובה אחת

- Acceptance criteria:
  - שולחים שאלה, מופיע "מקליד...", ואז התשובה. קריטריון 2.
  - ההוראות ל־`Claude` כוללות את `about-me.md`, ענייה רק לפיו, סירוב לשאלות לא קשורות, וענייה בשפת השאלה. קריטריון 4.
  - כש־`Claude` נכשל: שגיאה 502, הודעת "משהו השתבש", והשיחה נשארת. קריטריון 9.
  - `.env.example` נמצא בגיטהאב, עם `ANTHROPIC_API_KEY`. `.env.local` לא נמצא שם. קריטריון 13, החלק הראשון.
- Test that proves it:
  - `src/lib/claude.test.ts`: "ההוראות כוללות את המידע על עומר", "תשובה ארוכה נחתכת ל־2,000 תווים".
  - `src/app/api/chat/route.test.ts`: "שאלה תקינה מחזירה תשובה", "שגיאה של `Claude` מחזירה 502".
  - `e2e/chat.spec.ts`: "שולחים שאלה ורואים תשובה", "שגיאה מציגה הודעה והשיחה נשארת".
- Files: `content/about-me.md`, `src/lib/claude.ts`, `src/lib/claude.test.ts`, `src/app/api/chat/route.ts`, `src/app/api/chat/route.test.ts`, `src/components/Chat.tsx`, `e2e/chat.spec.ts`, `vitest.config.ts`, `.env.example`, `.gitignore`, `.github/workflows/ci.yml`
- הערה: זו המשימה הגדולה ביותר, כי היא הראשונה שעוברת דרך כל השכבות. רוב הקבצים בה הם קבצי בדיקה והגדרות.

### Task 3: זיכרון שיחה עם גבולות

- Acceptance criteria:
  - שאלה נוספת שולחת ל־`Claude` את כל השיחה. קריטריון 3.
  - תיבת הכתיבה מוגבלת ל־200 תווים, עם מונה, והכפתור כבוי כשהיא ריקה. קריטריון 5.
  - הבק דוחה בשגיאה 400: שאלה ריקה, שאלה של יותר מ־200 תווים, יותר מ־20 הודעות, תשובה של יותר מ־2,000 תווים, ומבנה לא תקין. במקרים האלה הוא לא פונה ל־`Claude`. קריטריונים 6 ו־7.
- Test that proves it:
  - `src/lib/validate-message.test.ts`: מקרה לכל כלל, כולל המקרים על הגבול: 200 עובר, 201 נדחה, 20 הודעות עוברות, 21 נדחות.
  - `src/app/api/chat/route.test.ts`: "שיחה לא תקינה מחזירה 400 ולא פונה ל־`Claude`", "השיחה כולה מועברת ל־`Claude`".
  - `e2e/chat.spec.ts`: "אי אפשר להקליד יותר מ־200 תווים", "הכפתור כבוי כשהתיבה ריקה", "השאלה השנייה נשלחת עם הראשונה".
- Files: `src/lib/validate-message.ts`, `src/lib/validate-message.test.ts`, `src/app/api/chat/route.ts`, `src/app/api/chat/route.test.ts`, `src/components/Chat.tsx`, `e2e/chat.spec.ts`

### Task 4: חלון צ'אט צף, כמו באתר של הראל

- Acceptance criteria:
  - בדף יש כפתור צף בפינה הימנית התחתונה. לחיצה פותחת חלון צ'אט, והסמן עובר לתיבת הכתיבה. קריטריון 14.
  - חלון ריק מציג מסך פתיחה: `Ask me anything about Omer` ושורת הסבר. קריטריון 15.
  - כפתור הסגירה או `Esc` סוגרים את החלון. פתיחה מחדש מראה את אותה שיחה. קריטריון 16.
  - כל בדיקות הצ'אט הקודמות עוברות גם כשהצ'אט בתוך החלון.
- Test that proves it:
  - `e2e/chat.spec.ts`: "הכפתור פותח את החלון והסמן בתיבה", "חלון ריק מציג מסך פתיחה", "`Esc` סוגר, והשיחה נשארת אחרי פתיחה מחדש".
  - הבדיקות הקיימות בדפדפן מתעדכנות: קודם פותחות את החלון, ואז שואלות.
- Files: `src/components/ChatWidget.tsx`, `src/components/Chat.tsx`, `src/app/page.tsx`, `e2e/chat.spec.ts`, `e2e/home.spec.ts`
- הערה: רק מבנה והתנהגות. המראה של הכפתור והחלון, כמו תמונה וצבעים, שייך לפיצ'ר העיצוב שיבוא אחר כך. נבדוק גם בגודל של טלפון.

### Task 5: הגבלה ל־10 הודעות בשעה

- Acceptance criteria:
  - ההודעה ה־11 בשעה מאותה כתובת: שגיאה 429, אין פנייה ל־`Claude`, והדף מציג הודעה מנומסת. קריטריון 8.
  - כש־`Upstash` לא עונה: שגיאה, ואין פנייה ל־`Claude`. מתוך טבלת מקרי הקצה.
  - `.env.example` כולל גם את שני הפרטים של `Upstash`. קריטריון 13, החלק השני.
- Test that proves it:
  - `src/lib/rate-limit.test.ts`: "10 הודעות עוברות, ה־11 נחסמת", "כתובות שונות נספרות בנפרד", "בלי כותרת, הכתובת היא `local`".
  - `src/app/api/chat/route.test.ts`: "חסימה מחזירה 429 ולא פונה ל־`Claude`", "תקלה ב־`Upstash` לא פונה ל־`Claude`".
  - `e2e/chat.spec.ts`: "429 מציג הודעה מנומסת".
- Files: `src/lib/rate-limit.ts`, `src/lib/rate-limit.test.ts`, `src/app/api/chat/route.ts`, `src/app/api/chat/route.test.ts`, `src/components/Chat.tsx`, `.env.example`
- הערה: לפני המשימה הזו תצטרך לפתוח חשבון ב־`Upstash` וליצור מאגר. אסביר צעד אחר צעד.

### Task 6: בדיקת סודות ועלייה לאוויר

- Acceptance criteria:
  - אחרי בנייה, שמות המפתחות וערכים שנראים כמו מפתחות לא מופיעים באף קובץ שנשלח לדפדפן. בגיטהאב זה רץ אחרי הבנייה. קריטריון 10.
  - האתר עולה ב־`Vercel`, והמפתחות מוגדרים שם. שאלה "מה עומר למד?" מקבלת תשובה נכונה. קריטריון 12.
- Test that proves it:
  - `scripts/check-no-secrets.mjs`: נכשל אם מוצא מפתח בקבצי הדפדפן. רץ ב־`ci.yml`.
  - בדיקה ידנית בכתובת של `Vercel`, שנרשמת ב־Test evidence.
- Files: `scripts/check-no-secrets.mjs`, `package.json`, `.github/workflows/ci.yml`
- הערה: את החשבון ב־`Vercel`, החיבור לגיטהאב והכנסת המפתחות אתה עושה בעצמך. אסביר צעד אחר צעד. `Vercel` מעלה כל ענף לכתובת זמנית, כך שאפשר לבדוק לפני המיזוג.

## Checkpoints

- **אחרי משימה 2:** הצ'אט עונה על המחשב שלך עם המפתח האמיתי. כל הבדיקות עוברות על המחשב ובגיטהאב. עוצרים ועוברים על זה יחד.
- **אחרי משימה 6:** כל 16 הקריטריונים עומדים, והאתר עובד באוויר.

## Risks

- **נקסט 16 שונה ממה שאני מכיר.** אם אכתוב קוד לפי גרסה ישנה, הבנייה או הבדיקות ייכשלו. מה עושים: קוראים את התיעוד המצורף לפני כל משימה.
- **הענף הראשי לא נמצא עדיין בגיטהאב.** בלי זה אין בדיקה אוטומטית ואין בקשת מיזוג. מה עושים: מעלים אותו במשימה 1, אחרי אישור שלך.
- **עלות הדגם.** המחיר נמדד ב"טוקנים". טוקן הוא חתיכת טקסט קטנה, בערך שלושה רבעים של מילה באנגלית. עומר בחר ב־`claude-haiku-5-5`: 0.10 דולר למיליון טוקנים שנכנסים, ו־0.50 למיליון שיוצאים. הסיכון: תשובות פחות מדויקות. איך נשים לב: בבדיקה הידנית באוויר. אם התשובות חלשות, מחליפים דגם בשורה אחת ב־`claude.ts`. תקרת ההוצאה ב־`Anthropic` מגינה בכל מקרה.
- **`.gitignore` חוסם כל קובץ שמתחיל ב־`.env`,** כולל `.env.example`. מה עושים: מוסיפים חריגה במשימה 2. נבדוק ב־`git status` שהקובץ מופיע.
- **הכתובת `local` בפיתוח משותפת לכולם.** על המחשב שלך כל ההודעות נספרות יחד. זה בסדר לפיתוח, ולא משפיע על האתר באוויר.
- **`Upstash` לא עונה.** הצ'אט ייפול. זו החלטה מכוונת מהאפיון. נראה את זה כהודעת שגיאה בדף.

## SDLC command coverage

- [x] /sdlc:spec: approved 2026-12-14 after 10 questions
- [x] /sdlc:plan: 5 tasks; 2026-12-14 added task 4 (floating chat window), now 6 tasks
- [x] /sdlc:build: started 2026-12-14, task 1
- [x] /sdlc:test: 16 criteria + 16 edge cases mapped, 8 gaps closed, 1 bug fixed (no timeout on Claude); CI now also runs on pull requests (criterion 11)
- [x] /sdlc:review: 7 findings: 4 fixed, 3 won't fix, 0 rejected (see review.md)
- [x] /sdlc:code-simplify: 1 change (message type moved next to the shared limits); the rest was already simple after the review

## Test evidence

- 2026-12-14 · task 1 RED · `npm run test:e2e` → 3 failed (expected: heading, links and chat region not found)
- 2026-12-14 · task 1 GREEN · `npm run test:e2e` → 3 passed
- 2026-12-14 · task 1 full check · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm run build` → success
- 2026-12-14 · task 1 CI RED · GitHub Actions run 49312253092 → `typecheck` failed: `Cannot find name 'LayoutProps'` (types are generated into `.next`, which a clean CI machine doesn't have). Reproduced locally: `rm -rf .next && npm run typecheck` → same error
- 2026-12-14 · task 1 fix · typecheck script is now `next typegen && tsc --noEmit` · `rm -rf .next && npm run typecheck` → exit 0
- 2026-12-14 · task 1 CI GREEN · GitHub Actions run 49312489442 → lint, typecheck, build, 3 browser tests passed
- 2026-12-14 · task 2 RED · `npm test` → 2 test files failed (expected: `./claude` and `./route` don't exist yet)
- 2026-12-14 · task 2 RED · `npx playwright test e2e/chat.spec.ts` → 2 failed (expected: no "Your question" textbox on the page yet)
- 2026-12-14 · task 2 GREEN · `npm test` → 2 files, 11 passed
- 2026-12-14 · task 2 e2e · `npm run test:e2e` → 4 passed, 1 failed: `getByRole('alert')` matched Next.js's own route announcer too. Fixed the test to look only inside the chat region
- 2026-12-14 · task 2 full check · `npm run test:e2e` → 5 passed · `npm test` → 11 passed · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm run build` → exit 0; `content/about-me.md` is in `.next/server/app/api/chat/route.js.nft.json`; `ANTHROPIC_API_KEY` not found in `.next/static`
- 2026-12-14 · checkpoint after task 2 · manual check on `npm run dev` with the real key: "What did Omer study?" → correct answer from about-me.md; "Write me a poem about the ocean" → polite refusal; Hebrew question about football → Hebrew answer "מכבי תל אביב" (correct)
- 2026-12-14 · checkpoint found 2 bugs the tests missed: answers unreadable in dark mode (light text on light bubble), Hebrew question shown with the question mark on the wrong side
- 2026-12-14 · bug fix RED · `npx playwright test -g "text direction"` → 1 failed (expected: `dir` is "" instead of "auto")
- 2026-12-14 · bug fix GREEN · `npm run test:e2e` → 6 passed · `npm test` → 11 passed · lint exit 0 · typecheck exit 0 · dark-mode readability checked by screenshot
- 2026-12-14 · task 3 RED · `npm test` → validate-message.test.ts failed (module missing); route.test.ts 3 failed (400 cases returned 200/500). "passes the whole conversation" passed at once: task 2 already sends the full history
- 2026-12-14 · task 3 RED · `npx playwright test e2e/chat.spec.ts` → 2 failed (no 200-char limit, Send not disabled). "second question is sent with the first" passed at once, same reason
- 2026-12-14 · task 3 GREEN · `npm test` → 3 files, 33 passed · `npm run test:e2e` → 9 passed
- 2026-12-14 · task 3 test check · temporarily changed route to send only the last message → `npx vitest run src/app/api/chat/route.test.ts` → 1 failed ("passes the whole conversation"); restored → 6 passed
- 2026-12-14 · task 3 full check · `npm run lint` → clean · `npm run typecheck` → exit 0 · `npm run build` → exit 0 · manual check with the real key: follow-up "And for how long has he been there?" answered correctly from context; counter 0/200 shown, Send disabled when empty
- 2026-12-14 · tasks 2–3 CI GREEN · GitHub Actions run 49321629100 → lint, typecheck, unit tests (3 files), build, 9 browser tests passed
- 2026-12-14 · task 4 RED · `npm run test:e2e` → 12 failed, 2 passed (expected: no "Open chat" button yet; the 2 passing are the name/links tests in home.spec.ts)
- 2026-12-14 · task 4 GREEN · `npm run test:e2e` → 14 passed
- 2026-12-14 · task 4 manual check · the question box scrolled away with long answers (Harel's keeps it fixed). Added test "after a long answer, the question box ... on screen" → RED: `toBeInViewport` failed. Fixed: messages scroll, box fixed at the bottom, auto-scroll to newest → GREEN
- 2026-12-14 · task 4 full check · `npm run test:e2e` → 15 passed · `npm test` → 33 passed · lint clean · typecheck exit 0 · build exit 0 · manual check with the real key on desktop and at 375×812 (phone): window fits the width, welcome screen shown, answer readable
- 2026-12-14 · task 5 RED · `npm test` → rate-limit.test.ts and route.test.ts failed (`./rate-limit` doesn't exist). Browser test "hourly limit shows a polite message" passed at once: the chat already shows the server's error text
- 2026-12-14 · task 5 GREEN · `npm test` → 4 files, 43 passed
- 2026-12-14 · task 5 test check · temporarily made the chat always show the generic error → `npx playwright test -g "hourly limit"` → 1 failed; restored → 1 passed
- 2026-12-14 · task 5 full check · `npm run test:e2e` → 16 passed · lint clean · typecheck exit 0 · build exit 0 · `ANTHROPIC_API_KEY` and `UPSTASH_REDIS_REST_TOKEN` not found in `.next/static`
- 2026-12-14 · task 5 decision · used `@upstash/redis` with our own INCR + EXPIRE NX counter instead of `@upstash/ratelimit`, so the limit itself is tested with an in-memory fake. Recorded in ADR 0001 and spec tech stack
- 2026-12-14 · task 5 manual check with real Upstash and Claude · 10 × `curl -X POST localhost:3000/api/chat` → 200 each; 11th question from the browser → limit message shown, no answer
- 2026-12-14 · task 6 RED · `npx vitest run scripts` → 3 failed, 3 passed (expected: `scripts/check-no-secrets.mjs` doesn't exist yet; the 3 that "passed" expect exit 1, which a missing file also gives)
- 2026-12-14 · task 6 GREEN · `npx vitest run scripts` → 6 passed
- 2026-12-14 · task 6 full check · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 (first run failed: the test's env lacked `NODE_ENV`; fixed) · `npm test` → 49 passed · `npm run build` → success · `npm run check:secrets` → "No secrets in 38 browser files", exit 0 · `npm run test:e2e` → 16 passed
- 2026-12-14 · task 6 proof on the real build · planted `.next/static/planted-test.js` with the text `ANTHROPIC_API_KEY` → `npm run check:secrets` exit 1, names the file · removed it → exit 0
- 2026-12-14 · task 6 CI · GitHub Actions run 49327926075 → all steps green; new step `npm run check:secrets` → "No secrets in 38 browser files" (no `.env.local` on CI, so names and patterns only)
- 2026-12-14 · task 6 Vercel RED · preview of `feature/chat-site` → chat showed "Something went wrong, try again". `vercel logs` → `Message counter failed: UrlError ... Received: ""https://...upstash.io""`: values were pasted into Vercel with the quotes from `.env.local`. Counter failed first, so Claude was never called
- 2026-12-14 · task 6 Vercel fix · values re-entered without quotes (yes/no check of `vercel env pull --environment=preview`: all 3 clean, temp file deleted). Redeploy needed: each deployment keeps the values from when it was built, and the first redeploys were of Production instead of Preview
- 2026-12-14 · task 6 Vercel GREEN · preview `portfolio-nextjs-git-feature-chat-site-omer-agency-system.vercel.app` (protected, owner only) → "What did Omer study?" answered correctly (Computer Science at HIT), confirmed by Omer · `vercel logs` → `POST /api/chat` 200 at 18:34, no errors after
- 2026-12-14 · /sdlc:test gap pass · test-engineer agent mapped 16 criteria + 16 edge-case rows: 9 covered, 6 partial, 2 gaps (#13, refresh row; lang row low priority), rest manual by design
- 2026-12-14 · /sdlc:test RED · `npx vitest run src/lib/claude.test.ts` → 1 failed: "gives Claude a time limit" (`expected undefined to deeply equal { timeout: ... }`). Bug for criterion 9 "Claude doesn't answer": no timeout, so a stuck request waited for the SDK default of minutes instead of becoming a 502
- 2026-12-14 · /sdlc:test GREEN · `askClaude` sends `{ timeout: CLAUDE_TIMEOUT_MS }` (30s) → 11 passed
- 2026-12-14 · /sdlc:test new tests that passed at once, proven by breaking the code: removed `UPSTASH_REDIS_REST_TOKEN=` from `.env.example` → `scripts/env-files.test.ts` 1 failed (restored); made a failed answer wipe the conversation in `Chat.tsx` → "after an error, earlier answers stay" failed (restored)
- 2026-12-14 · /sdlc:test full check · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm test` → 54 passed · `npm run build` → exit 0 · `npm run check:secrets` → no secrets in 38 files · `npm run test:e2e` → 20 passed
- 2026-12-14 · /sdlc:test criterion 11 · `ci.yml` now also runs on `pull_request` to `main` (approved by Omer). YAML parses, triggers: push, pull_request. Proof that it runs comes when the PR opens
- 2026-12-14 · review #4 RED · `npx vitest run src/lib/validate-message.test.ts` → 1 failed: empty answer accepted · GREEN · `npx vitest run` → 55 passed · lint exit 0 · typecheck exit 0
- 2026-12-14 · review #5 refactor · one answer limit (`MAX_ANSWER_LENGTH` in validate-message.ts, used by claude.ts) and the 429 text built from `MESSAGES_PER_HOUR` · `npx vitest run` → 55 passed (route test asserts the exact "10 messages" text) · `npm run test:e2e` → 20 passed · lint exit 0 · typecheck exit 0
- 2026-12-14 · review #1 RED · `npx vitest run src/lib/validate-message.test.ts` → 2 failed (`recentMessages is not a function`) · `npx playwright test -g "11th question"` → 1 failed: 11th question sent 21 messages (expected ≤ 20), so the backend answered 400 before the counter and criterion 8's 429 message never showed
- 2026-12-14 · review #1 GREEN · `Chat.tsx` sends `recentMessages(conversation)`: the last 20 messages, starting at a question · `npx vitest run` → 57 passed · `npm run test:e2e` → 21 passed · lint exit 0 · typecheck exit 0
- 2026-12-14 · review #2 RED · `npx vitest run src/lib/claude.test.ts` → 2 failed: no `maxRetries`, `max_tokens` 16000 · GREEN · `max_tokens: 1500`, `maxRetries: 1` · `npx vitest run` → 59 passed · lint exit 0 · typecheck exit 0
- 2026-12-14 · review #2 real check · long Hebrew question to local `/api/chat` → 200, full answer of 1,570 characters ending in a complete sentence, so 1,500 tokens is enough even in Hebrew
- 2026-12-14 · /sdlc:review full check after the fixes · `npm test` → 59 passed · lint exit 0 · typecheck exit 0 · build exit 0 · `npm run check:secrets` → no secrets in 38 files · `npm run test:e2e` → 21 passed
- 2026-12-14 · /sdlc:code-simplify start · no code changed since the last full green run (59 unit, 21 e2e)
- 2026-12-14 · /sdlc:code-simplify · moved `ChatMessage` from `claude.ts` to `validate-message.ts`: removes the two-way import between them and the browser's import from a server file. Only one test line changed: where the type is imported from, no assertion · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm test` → 59 passed · `npm run build` → exit 0 · `npm run check:secrets` → no secrets in 38 files · `npm run test:e2e` → 21 passed
- 2026-12-14 · /sdlc:pr G4 · `npm run lint` → exit 0 · `npm run typecheck` → exit 0 · `npm test` → 6 files, 59 passed · `npm run build` → exit 0 · `npm run check:secrets` → "No secrets in 38 browser files." · `npm run test:e2e` → 21 passed
