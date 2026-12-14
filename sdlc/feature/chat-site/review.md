# Review: צ'אט בינה מלאכותית שעונה על עומר

- תאריך: 2026-12-14
- מבקר: סוכן `code-reviewer`, בהקשר נפרד, על `git diff 91f834d` (בלי `package-lock.json`)
- כל ממצא נבדק מול הקוד לפני שנרשם. אף ממצא לא הופרך.

| # | חומרה | ציר | איפה | מה הבעיה | תיקון מוצע | Status |
|---|---|---|---|---|---|---|
| 1 | Important | נכונות, אפיון | `src/lib/validate-message.ts:27`, `src/app/api/chat/route.ts:16-31` | אחרי 10 שאלות ו־10 תשובות יש 20 הודעות. השאלה ה־11 שולחת 21, והבדיקה מחזירה 400 לפני שהמונה נבדק. המבקר רואה "A conversation can have at most 20 messages" במקום הודעת ה־429 מקריטריון 8, והצ'אט תקוע עד רענון. הבדיקות לא תפסו את זה כי הן מזייפות את הבק ואת המונה | הדפדפן שולח רק את 19 ההודעות האחרונות, החל משאלה. בדיקה עם 21 הודעות | fixed (81ce380): the browser sends the last 20 messages, starting at a question. Unit + browser test with 11 questions |
| 2 | Important | אבטחה, עלות | `src/lib/claude.ts:58`, `:63` | `max_tokens: 16000`, אבל התשובה נחתכת ל־2,000 תווים, בערך 600 טוקנים. החבילה מנסה שוב עד פעמיים אחרי הגבלת הזמן, אז שאלה אחת יכולה לעלות 3 תשובות ארוכות ולחכות 90 שניות | `max_tokens` בערך 800, ו־`maxRetries: 0` ליד `timeout` | fixed (660cb62): `max_tokens: 1500`, `maxRetries: 1`. Checked with a real long Hebrew answer |
| 3 | Important | אבטחה, עלות | `src/lib/rate-limit.ts:17`, `:26-30` | ההגבלה היא רק לפי כתובת. בכתובות `IPv6` לכל חיבור ביתי יש מיליארדי כתובות, ואפשר לעקוף. בלי הכותרת, כולם חולקים את `local`. ב־`Vercel` הכותרת נכתבת על ידי הפלטפורמה, אז זיוף שלה פחות מדאיג שם | מונה כללי ליום, למשל 300 הודעות, מעל ההגבלה לכל מבקר. אפשר גם לספור `IPv6` לפי 64 הביטים הראשונים | won't fix: Omer has a spending cap at Anthropic, and on Vercel the address comes from the platform. A daily limit for the whole site is a new feature that isn't in the spec, so it can be its own task |
| 4 | Suggestion | נכונות | `src/lib/validate-message.ts:43-46` | תשובה ריקה מהעוזר עוברת את הבדיקה. `Claude` דוחה אותה, אז המבקר מקבל 502 ונספרת לו הודעה, במקום 400 | לדחות תשובה ריקה או רק רווחים, עם 400 | fixed (6d2bea1) |
| 5 | Suggestion | קריאות | `src/lib/claude.ts:6`, `src/lib/validate-message.ts:4`, `src/app/api/chat/route.ts:6` | אותו גבול כתוב פעמיים: 2000 בשני קבצים. ההודעה של 429 כותבת "10" ביד במקום להשתמש ב־`MESSAGES_PER_HOUR`. מי שמשנה רק מקום אחד ישבור את השני | קבוע אחד שמשותף לשני הקבצים, וההודעה נבנית מהקבוע | fixed (db93b46) |
| 6 | Suggestion | ביצועים | `src/lib/claude.ts:52-53`, `src/lib/rate-limit.ts:18-21` | בכל שאלה הקובץ `about-me.md` נקרא מחדש, נוצר חיבור חדש ל־`Claude`, ויש שתי פניות נפרדות ל־`Upstash` | לשמור את הקובץ והחיבור בזיכרון, ולשלוח את שתי הפקודות ל־`Upstash` בפנייה אחת | won't fix: a portfolio with few visitors won't feel the difference |
| 7 | Suggestion | אבטחה, גיטהאב | `scripts/check-no-secrets.mjs:43-45` | בגיטהאב אין מפתחות, אז בדיקת הערכים האמיתיים רצה רק במחשב. טוקן של `Upstash` שידלוף לא ייתפס שם, כי אין לו צורה מזוהה | לכתוב בסקריפט שבדיקת הערכים מקומית בלבד, או להוסיף צורה לטוקן | won't fix: a note in the script says the value check runs only on your computer |

## מה טוב, לפי המבקר

- הבדיקה של הבקשה רצה לפני המונה, אז בקשות לא תקינות לא נספרות.
- כש־`Upstash` לא עונה, לא פונים ל־`Claude`. ההחלטה מתועדת במסמך ההחלטה 0001.
- חלקים קטנים עם נקודות החלפה ברורות לבדיקות, ובדיקות שנקראות כמו האפיון.
