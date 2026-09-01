# BowlShift - מערכת ניהול ושיבוץ עובדים

מערכת Web בעברית מלאה (RTL) לניהול עובדים, יצירת טופס הגשת זמינות ב-Google Forms, ושיבוץ אוטומטי לפי התשובות.
נבנתה עבור משתמש יחיד - מנהל העסק - עם דגש על נגישות מרבית: פונטים גדולים, ניגודיות גבוהה, כפתורים בולטים, ובלי שום גרירה ושחרור.

## טכנולוגיות

- **Next.js** (App Router) + TypeScript
- **Tailwind CSS** + **shadcn/ui** (קומפוננטות נגישות, RTL)
- **Supabase** - אימות (אימייל + סיסמה) ומסד נתונים עם RLS
- כל פעולות ה-DB מתבצעות דרך **Server Actions** בלבד

## מה יש במערכת

| מסך | ייעוד |
|---|---|
| `/login` | כניסה באימייל וסיסמה (אין הרשמה פתוחה) |
| `/` (דף הבית) | שני כפתורים גדולים: **צור / עדכן טופס הגשה** (Google Forms) ו-**בנה סידור משמרות** |
| `/availability` | הורדת קובץ Excel של זמינות כל העובדים, מותאם להדפסה בעמוד אחד |
| `/employees` | ניהול עובדים: הוספה, עריכה, הפעלה/השבתה, מחיקה, ויצירת הטופס |

### זרימת האוטומציה

1. **תחילת שבוע** - המנהל לוחץ **"צור / עדכן טופס הגשה"**. השרת שולף את העובדים
   **הפעילים** מ-Supabase, מחשב את תאריכי השבוע הקרוב, וקורא ל-Apps Script שמעדכן
   טופס Google קבוע (רשימת עובדים נפתחת + רשת זמינות בוקר/ערב/כפולה לכל יום) ומנקה תשובות
   ישנות. חוזר קישור לשיתוף (וואטסאפ / העתקה).
2. **העובדים ממלאים** את הטופס - תשובה אחת לכל עובד.
3. **סוף שבוע** - המנהל לוחץ **"בנה סידור משמרות"**, שמפעיל את ה-Webhook (Make).
4. **Make** קורא את כל התשובות מ-Apps Script (`?action=responses`), שולח אותן ל-
   `/api/build-xlsx`, ומקבל בחזרה קובץ סידור, קובץ זמינות עובדים מוכן להדפסה (PDF) וגוף מייל
   (HTML) - ושולח את שני הקבצים במייל.

**אין טבלת משמרות במסד הנתונים** - השיבוץ נבנה דטרמיניסטית ב-`/api/build-xlsx`
מתוך התשובות (ארכיטקטורת Stateless). הטופס עצמו שייך לחשבון ה-Google של המנהל
(נוצר ע"י Apps Script), ולכן Make יכול לקרוא ממנו את התשובות.

### מבנה התשובות מ-Apps Script (`?action=responses`)

```json
{
  "ok": true,
  "week": "21/06-27/06",
  "employees": [
    {
      "name": "ישראל ישראלי",
      "avail": {
        "sun": { "b": true, "e": false, "d": false },
        "mon": { "b": false, "e": true, "d": true }
      }
    }
  ]
}
```

זהו בדיוק הפורמט ש-`/api/build-xlsx` מצפה לו. השמות והעדיפויות הסמכותיים מצורפים
בצד השרת מ-Supabase (התאמה מטושטשת מגנה מפני אי-התאמות קלות).

הקמת מנוע הטפסים: ראו [`apps-script/README.md`](apps-script/README.md).

## הקמה - צעד אחר צעד

### 1. הקמת פרויקט Supabase

1. היכנסו ל-[supabase.com](https://supabase.com) וצרו פרויקט חדש.
2. פתחו **SQL Editor** והריצו את כל התוכן של [`supabase/schema.sql`](supabase/schema.sql) - זה יוצר את טבלת `employees`, את רשימת התפקידים ואת חוקי ה-RLS.
3. צרו את משתמש המנהל: **Authentication → Users → Add user → Create new user**. הזינו אימייל וסיסמה וסמנו **Auto Confirm User**.

### 2. משתני סביבה

ערכו את הקובץ `.env.local` (קיים כבר עם placeholders):

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT-REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR-SERVICE-ROLE-KEY

# הפעלת בניית הסידור (Webhook של Make)
WEBHOOK_URL=https://your-make-webhook

# מנוע טופס ההגשה (Apps Script) - ראו apps-script/README.md
FORMS_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
FORMS_SHARED_SECRET=a-long-random-secret
```

- את ה-URL והמפתח מוצאים ב-**Project Settings → API**.
- כל המשתנים ללא `NEXT_PUBLIC_` הם צד שרת בלבד - הם לעולם לא נחשפים לדפדפן.
- `WEBHOOK_URL` מקבל כעת אות הפעלה בלבד (`{ "action": "build_schedule" }`), לא תמונה.

### קבצי המייל ב-Make

התשובה של `/api/build-xlsx` כוללת שני קבצים בקידוד Base64:

- `filename` + `xlsx_base64` — סידור המשמרות.
- `availability_filename` + `availability_xlsx_base64` — טופס זמינות העובדים כ-PDF מוכן להדפסה ישירה מהמייל (שמות השדות נשמרו כדי שלא יהיה צורך לשנות את המיפוי הקיים ב-Make).
- `availability_excel_filename` + `availability_excel_base64` — עותק Excel, אם רוצים לצרף אותו בנוסף.

במודול שליחת המייל ב-Make יש למפות את שני זוגות השדות כשני קבצים מצורפים.

### 3. הרצה

```bash
npm install
npm run dev
```

האפליקציה זמינה ב-`http://localhost:3000`. כל הנתיבים מוגנים - בלי התחברות תועברו אוטומטית ל-`/login`.

## החלטות תכנון שכדאי להכיר

- **תפקידים**: דלפק, קפיטריה, מטבח, לייזר, מלצר, פיקולו. עדיפות 1 חובה; עדיפויות 2 ו-3 אופציונליות, ואסור לחזור על אותו תפקיד פעמיים (נאכף גם ב-DB).
- **השבתה במקום מחיקה**: עובד שהפסיק זמנית מסומן "לא פעיל" ולא נשלח ל-Webhook, אבל נשאר ברשימה. מחיקה לצמיתות דורשת אישור כפול.
- **דחיסת תמונה**: לפני השליחה התמונה מוקטנת בצד הלקוח (עד 1600px, JPEG) כדי שהשליחה תהיה מהירה גם בחיבור סלולרי. מגבלת Server Actions הורחבה ל-10MB.
- **הגנת נתיבים**: `src/proxy.ts` מרענן את הסשן ומפנה משתמש לא מחובר ל-`/login`; בנוסף כל Server Action מאמת הרשאה בעצמו.
