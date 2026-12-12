// Only known categories reach the UI. SQL text, URLs and credentials from an
// upstream exception are never reproduced in an administration notification.
export function legacyAdminError(error, operation='הפעולה לא הושלמה') {
 const value=error&&typeof error==='object'?error:{};
 const code=String(value.code??'').toLowerCase(),status=Number(value.status??0);
 const message=String(value.message??(typeof error==='string'?error:'')).slice(0,1000).toLowerCase();
 let reason='סיבת הכשל לא זוהתה בוודאות.',next='רענן את העמוד ונסה שוב. אם השגיאה חוזרת, פנה למנהל.';
 if(code==='invalid_credentials'||message==='invalid login credentials') {reason='פרטי הכניסה לא אושרו.';next='בדוק את האימייל והסיסמה, או השתמש באיפוס סיסמה באפליקציה.';}
 else if(code==='email_not_confirmed') {reason='כתובת האימייל טרם אומתה.';next='פתח את קישור האימות האחרון שקיבלת, או בקש קישור חדש במסך הכניסה.';}
 else if(['pgrst301','pgrst302','pgrst303','bad_jwt','refresh_token_not_found','refresh_token_already_used'].includes(code)||message==='auth_required') {reason='לא ניתן לאמת את החיבור לחשבון.';next='היכנס מחדש לחשבון המתאים ונסה שוב.';}
 else if(status===409){reason='הנתונים השתנו או שהרשומה קיימת.';next='רענן ובדוק את הרשומה לפני שמירה חוזרת.';}
 else if(status>=500&&status<600){reason='השירות לא השלים את הבקשה או שלא התקבל אישור.';next='המתן מעט, רענן ובדוק אם השינוי נשמר לפני שליחה חוזרת.';}
 else if(status===429||/rate limit|too many requests/.test(message)) {reason='בוצעו יותר מדי בקשות בזמן קצר.';next='המתן כדקה ונסה שוב. אין צורך לשלוח את אותה פעולה שוב ושוב.';}
 else if(/audit_staff_required|audit_club_scope_required/.test(message)) {reason='השירות לא אישר רישום פעולה לחשבון או למועדון שנבחר.';next='פנה לבעל המערכת כדי לבדוק הרשאות; לפני ניסיון נוסף בדוק את מצב הפריט.';}
 else if(code==='42501'||status===401||status===403||/forbidden|unauthorized/.test(message)||message.startsWith('אין הרשאה')) {reason='לחשבון הנוכחי אין הרשאה מתאימה לפעולה או למועדון שנבחר.';next='בחר מועדון שבניהולך או התחבר לחשבון מורשה. מנהל יכול לבדוק את ההרשאות.';}
 else if(/club_change_cooldown/.test(message)) {reason='טרם חלפו 30 ימים מהחלפת הקבוצה הקודמת.';next='בדוק בפרופיל את המועד הבא להחלפה; Owner יכול לבצע החלפה מורשית במידת הצורך.';}
 else if(/favorite_club_change_requires_rpc|club_change_clock_requires_rpc/.test(message)) {reason='שינוי זה זמין דרך מסך החלפת הקבוצה, כדי לשמור על מגבלת ההחלפה.';next='עבור לפרופיל או לניהול המשתמשים ובצע את ההחלפה במסלול המוגן.';}
 else if(message.startsWith('יש להשלים תוכן')) {reason='לכתבה חסר תוכן משמעותי או צילום מתאים עם מקור וקרדיט.';next='פתח את עורך החדשות המלא, השלם תקציר ותמונה ובדוק שוב בתצוגה המקדימה.';}
 else if(message.includes('סטטוס הכתבה השתנה')||message.includes('להחזיר את הכתבה לבדיקה')) {reason='מצב הכתבה השתנה מאז טעינת הרשימה.';next='רענן את הרשימה, בדוק את מצב הכתבה ורק אז אשר או פרסם אותה.';}
 else if(code==='23505') {reason='כבר קיימת רשומה עם אותו ערך ייחודי.';next='בחר ערך אחר או רענן את הרשימה; אם הרשומה כבר נשמרה, ערוך אותה במקום ליצור עותק.';}
 else if(code==='23503') {reason='הפעולה קשורה לרשומה חסרה או לרשומה שעדיין נמצאת בשימוש.';next='בחר מחדש את המועדון או הפריט המקושר ובדוק את התלות לפני שמירה או מחיקה.';}
 else if(['23514','22023','22p02'].includes(code)||message==='invalid_club') {reason='אחד הפרטים אינו מתאים לכללי הטופס.';next='בדוק את השדות, התאריך והמועדון שנבחרו, תקן את הפרט ונסה שוב.';}
 else if(value.name==='AbortError'||value.name==='TimeoutError'||/failed to fetch|fetch failed|networkerror|network request failed|load failed|timed? ?out/.test(message)) {reason='לא התקבלה תשובה מהשירות בזמן.';next='בדוק את חיבור האינטרנט. לפני שליחה חוזרת של שינוי, בדוק אם הוא כבר נשמר ברשימה.';}
 else if(message==='user_not_found'||code==='pgrst116') {reason='הפריט אינו זמין או שכבר השתנה.';next='רענן את הרשימה ובחר את הפריט מחדש.';}
 else if(message==='invalid_audit_entry') {reason='פרטי התיעוד אינם מתאימים לכללי יומן הפעולות.';next='בדוק את מצב הפריט לפני ניסיון נוסף ופנה למנהל אם רישום הפעולה עדיין חסר.';}
 return `${String(operation).replace(/[.\s]+$/u,'')}. ${reason} ${next}`;
}
