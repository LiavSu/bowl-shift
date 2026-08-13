# BowlShift – הקמת מנוע טופס ההגשה (Google Apps Script)

ה-Apps Script הזה יוצר ומעדכן את טופס Google של הגשת המשמרות, ומחזיר את התשובות
ל-Make. הוא רץ בחשבון ה-Google שלכם — ולכן הטופס שייך לכם ו-Make יכול לקרוא ממנו.

## שלבי הקמה (פעם אחת)

1. היכנסו ל-[script.google.com](https://script.google.com) ← **New project**.
2. מחקו את קוד ברירת המחדל והדביקו את כל התוכן של [`Code.gs`](Code.gs).
3. בקובץ, פונקציית `setup()` — החליפו את `'CHANGE-ME-TO-A-LONG-RANDOM-SECRET'`
   בסוד אקראי ארוך משלכם. **שמרו את הסוד הזה** — הוא יוגדר גם באפליקציה וגם ב-Make.
4. בחרו בתפריט הפונקציות את `setup` ולחצו **Run**. אשרו את ההרשאות שיתבקשו
   (Google ישאל הרשאה ל-Forms/Drive — זה תקין; אשרו).
5. **Deploy ← New deployment**:
   - **Select type** → **Web app**
   - **Execute as**: *Me* (החשבון שלכם)
   - **Who has access**: **Anyone**
   - לחצו **Deploy** והעתיקו את **Web app URL** (מסתיים ב-`/exec`).

> כל שינוי עתידי בקוד מחייב **Deploy ← Manage deployments ← Edit ← New version**
> כדי שייכנס לתוקף (ה-URL נשאר זהה).

## חיבור לאפליקציה (BowlShift)

הוסיפו ל-`.env.local` (ובסביבת הפרודקשן):

```env
FORMS_SCRIPT_URL=https://script.google.com/macros/s/XXXX/exec
FORMS_SHARED_SECRET=הסוד-שהגדרתם-ב-setup
```

## חיבור ל-Make

ב-Make משתמשים באותו URL ואותו סוד כדי לקרוא את התשובות:

```
GET  {FORMS_SCRIPT_URL}?action=responses&secret={FORMS_SHARED_SECRET}
```

מחזיר JSON מוכן ל-`/api/build-xlsx`:

```json
{
  "ok": true,
  "week": "21/06-27/06",
  "employees": [
    { "name": "ישראל ישראלי", "avail": { "sun": { "b": true, "e": false, "d": false }, "mon": { "b": false, "e": true, "d": true } } }
  ]
}
```

## בדיקה מהירה

- מהאפליקציה: לחצו **"צור / עדכן טופס הגשה"** — אמור לחזור קישור לטופס.
- מהדפדפן: פתחו את `{FORMS_SCRIPT_URL}?action=responses&secret=...` — אמור להחזיר
  `employees: []` (או תשובות אם כבר מילאו).
