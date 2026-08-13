/**
 * BowlShift – מנוע טופס ההגשה (Google Forms)
 * ----------------------------------------------------------------------------
 * מופעל ע"י אפליקציית BowlShift ו-Make דרך Web App אחד.
 *
 *  action=build      (POST, JSON)  – בונה/מעדכן את הטופס הקבוע לשבוע הקרוב
 *                                    ומחזיר { ok, formUrl }.
 *  action=responses  (GET/POST)    – מחזיר את כל התשובות בפורמט שהשרת מצפה לו:
 *                                    { ok, week, employees:[{ name, avail }] }.
 *
 * הטופס נוצר פעם אחת ומזוהה לפי FORM_ID ב-Script Properties – כך הקישור קבוע
 * וכל "build" רק מרענן את התוכן (תאריכים + רשימת עובדים) ומנקה תשובות ישנות.
 */

var SHIFT_COLS = ['בוקר', 'ערב', 'כפולה'];

function doPost(e) { return handle(e); }
function doGet(e) { return handle(e); }

function handle(e) {
  try {
    var params = parseInput(e);
    var expected = PropertiesService.getScriptProperties().getProperty('SHARED_SECRET');
    if (expected && String(params.secret || '') !== expected) {
      return json({ ok: false, error: 'unauthorized' });
    }
    switch (params.action) {
      case 'build':     return json(buildForm(params));
      case 'responses': return json(getResponses());
      default:          return json({ ok: false, error: 'unknown action: ' + params.action });
    }
  } catch (err) {
    return json({ ok: false, error: String(err) });
  }
}

/** מאחד פרמטרים מ-query string ומגוף JSON */
function parseInput(e) {
  var p = {};
  if (e && e.parameter) for (var k in e.parameter) p[k] = e.parameter[k];
  if (e && e.postData && e.postData.contents) {
    try {
      var body = JSON.parse(e.postData.contents);
      for (var b in body) p[b] = body[b];
    } catch (ignore) {}
  }
  return p;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/** פותח את הטופס הקבוע, או יוצר אותו בפעם הראשונה */
function getOrCreateForm() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('FORM_ID');
  if (id) {
    try { return FormApp.openById(id); } catch (ignore) { /* נמחק – ניצור חדש */ }
  }
  var form = FormApp.create('טופס הגשת משמרות');
  props.setProperty('FORM_ID', form.getId());
  return form;
}

/** בונה/מעדכן את הטופס לשבוע הנוכחי. params: { week, days:[{key,label}], employees:[name] } */
function buildForm(params) {
  var form = getOrCreateForm();
  var week = params.week || '';
  var days = params.days || [];        // [{ key, label }]
  var employees = params.employees || [];

  form.setTitle('טופס הגשת משמרות' + (week ? ' · שבוע ' + week : ''));
  form.setDescription(
    'סמנו לכל יום את המשמרות שאתם זמינים בהן (בוקר / ערב / כפולה).\n' +
    'סימון כפולה אומר שאפשר לשבץ אתכם גם בבוקר וגם בערב באותו יום, רק אם אין אפשרות אחרת. אפשר לסמן כמה אפשרויות או להשאיר יום ריק.'
  );
  form.setCollectEmail(false);
  form.setAllowResponseEdits(false);
  form.setAcceptingResponses(true);

  // ניקוי כל הפריטים הקיימים ובנייה מחדש (מונע כפילויות)
  form.getItems().forEach(function (item) { form.deleteItem(item); });

  // 1) שם העובד – רשימה נפתחת מתוך העובדים הפעילים
  form.addListItem()
    .setTitle('שם העובד')
    .setRequired(true)
    .setChoiceValues(employees.length ? employees : ['(אין עובדים פעילים)']);

  // 2) רשת זמינות – שורה לכל יום, עמודות בוקר/ערב/כפולה (בחירה מרובה)
  // setRequired(false): מותר להשאיר יום ריק (לא זמין) או לסמן כמה אפשרויות.
  form.addCheckboxGridItem()
    .setTitle('זמינות למשמרות')
    .setRequired(false)
    .setRows(days.map(function (d) { return d.label; }))
    .setColumns(SHIFT_COLS);

  // שמירת ההקשר לפענוח התשובות (סדר הימים תואם לסדר השורות ברשת)
  var props = PropertiesService.getScriptProperties();
  props.setProperty('WEEK', week);
  props.setProperty('DAY_KEYS', JSON.stringify(days.map(function (d) { return d.key; })));

  // ניקוי תשובות מהשבוע הקודם
  form.deleteAllResponses();

  return { ok: true, formUrl: form.getPublishedUrl(), editUrl: form.getEditUrl() };
}

/** קורא את כל התשובות ומחזיר אותן בפורמט שהשרת (/api/build-xlsx) מצפה לו */
function getResponses() {
  var form = getOrCreateForm();
  var props = PropertiesService.getScriptProperties();
  var week = props.getProperty('WEEK') || '';
  var dayKeys = JSON.parse(props.getProperty('DAY_KEYS') || '[]');

  // עובד יכול להגיש שוב כדי לתקן - שומרים את התשובה האחרונה לכל שם
  var byName = {};
  var order = [];
  var responses = form.getResponses();

  for (var r = 0; r < responses.length; r++) {
    var itemResponses = responses[r].getItemResponses();
    var name = '';
    var avail = {};

    for (var j = 0; j < itemResponses.length; j++) {
      var ir = itemResponses[j];
      var type = ir.getItem().getType();

      if (type === FormApp.ItemType.LIST) {
        name = String(ir.getResponse() || '').trim();
      } else if (type === FormApp.ItemType.CHECKBOX_GRID) {
        // String[][] – מערך עמודות שנבחרו לכל שורה, לפי סדר השורות
        var grid = ir.getResponse() || [];
        for (var k = 0; k < dayKeys.length; k++) {
          var sel = grid[k] || [];
          avail[dayKeys[k]] = {
            b: sel.indexOf('בוקר') !== -1,
            e: sel.indexOf('ערב') !== -1,
            d: sel.indexOf('כפולה') !== -1
          };
        }
      }
    }

    if (name) {
      if (!(name in byName)) order.push(name);
      byName[name] = { name: name, avail: avail }; // אחרון מנצח
    }
  }

  var employees = order.map(function (n) { return byName[n]; });
  return { ok: true, week: week, employees: employees };
}

/**
 * הרצה ידנית פעם אחת: מגדיר את הסוד המשותף ומאשר את ההרשאות.
 * החליפו את הערך לסוד משלכם (זהה ל-FORMS_SHARED_SECRET באפליקציה וב-Make).
 * אין לשמור את הסוד האמיתי בקוד שמוקדש ל-git - אפשר גם להגדיר אותו ידנית
 * תחת Project Settings → Script Properties (מפתח SHARED_SECRET).
 */
function setup() {
  PropertiesService.getScriptProperties().setProperty('SHARED_SECRET', 'PUT-YOUR-SHARED-SECRET-HERE');
  Logger.log('SHARED_SECRET נשמר. כעת פרסמו כ-Web App.');
}
