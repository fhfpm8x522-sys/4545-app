import test from 'node:test';
import assert from 'node:assert/strict';
import {legacyAdminError} from '../public/admin-full/error-messages.mjs';

test('known login and session errors give a reason and next action without exposing provider details',()=>{
 const login=legacyAdminError({code:'invalid_credentials',message:'Invalid login credentials'},'הכניסה לא הושלמה');
 assert.match(login,/פרטי הכניסה לא אושרו/);assert.match(login,/בדוק את האימייל והסיסמה/);
 const session=legacyAdminError({code:'PGRST301',message:'secret JWT parser detail'},'טעינת הניהול לא הושלמה');
 assert.match(session,/לא ניתן לאמת/);assert.match(session,/היכנס מחדש/);assert.doesNotMatch(session,/parser|JWT/);
});

test('new audit and club guards are explained as account or workflow restrictions with a route forward',()=>{
 for(const code of ['AUDIT_STAFF_REQUIRED','AUDIT_CLUB_SCOPE_REQUIRED']){
  const text=legacyAdminError({message:code});assert.match(text,/השירות לא אישר/);assert.match(text,/פנה לבעל המערכת/);
 }
 for(const code of ['CLUB_CHANGE_CLOCK_REQUIRES_RPC','FAVORITE_CLUB_CHANGE_REQUIRES_RPC']){
  const text=legacyAdminError({message:code});assert.match(text,/מסך החלפת הקבוצה/);assert.match(text,/עבור לפרופיל/);assert.doesNotMatch(text,/RPC|CLOCK/);
 }
 assert.match(legacyAdminError({message:'CLUB_CHANGE_COOLDOWN'}),/30 ימים.*בדוק בפרופיל/u);
});

test('news publication failures explain required content, imagery or changed review state',()=>{
 const content=legacyAdminError({message:'יש להשלים תוכן משמעותי ותמונת כתבה מהמקור או תמונה מורשית עם קרדיט לפני אישור ופרסום'},'פרסום הכתבה לא הושלם');
 assert.match(content,/לכתבה חסר תוכן/);assert.match(content,/פתח את עורך החדשות/);assert.match(content,/קרדיט/);
 const state=legacyAdminError({message:'סטטוס הכתבה השתנה. יש לרענן את הרשימה'});
 assert.match(state,/מצב הכתבה השתנה/);assert.match(state,/רענן את הרשימה/);
});

test('an unknown error honestly says the cause is unknown and never guesses authentication, network or database causes',()=>{
 const raw='SQL failed at profiles.secret_column: https://private.example.org/?key=sb_secret_example Bearer eyJ.fake.private stack:password=private';
 const text=legacyAdminError({message:raw},'שמירת הפרטים לא הושלמה');
 assert.match(text,/סיבת הכשל לא זוהתה בוודאות/);assert.match(text,/נסה שוב/);
 for(const leaked of ['profiles','secret_column','private.example','sb_secret','eyJ','password','SQL','Bearer'])assert.ok(!text.includes(leaked),leaked+' leaked');
 assert.doesNotMatch(text,/אין הרשאה|לא ניתן לאמת|אינטרנט/);
});

test('network uncertainty tells the user to check saved state before resubmitting a mutation',()=>{
 const text=legacyAdminError(new TypeError('Failed to fetch'),'שמירת הפרטים לא הושלמה');
 assert.match(text,/לא התקבלה תשובה מהשירות בזמן/);assert.match(text,/לפני שליחה חוזרת.*בדוק אם הוא כבר נשמר/);
 assert.doesNotMatch(text,/לא נשמר|נמחק/);
});

test('constraints and metadata failures have an explanation and practical next step without leaking row values',()=>{
 const duplicate=legacyAdminError({code:'23505',message:'users_secret_key value victim@example.org'});
 assert.match(duplicate,/כבר קיימת רשומה/);assert.match(duplicate,/בחר ערך אחר/);assert.doesNotMatch(duplicate,/victim|users_secret/);
 const audit=legacyAdminError({message:'INVALID_AUDIT_ENTRY'},'השינוי נשמר, אך רישום הפעולה ביומן לא הושלם');
 assert.match(audit,/השינוי נשמר/);assert.match(audit,/בדוק את מצב הפריט לפני ניסיון נוסף/);
});
