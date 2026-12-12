// Match known failure categories; never display database/provider messages, URLs,
// SQL details, stack traces or credentials supplied by an upstream service.
export function userError(error, fallback='הפעולה לא הושלמה. אפשר לנסות שוב.', context='general') {
  const value=error&&typeof error==='object'?error:{};
  const code=String(value.code??value.error??'').toLowerCase();
  const message=String(value.message??(typeof error==='string'?error:'')).slice(0,1000).toLowerCase();
  const status=Number(value.status??value.statusCode??0);
  const securityMessages={audit_staff_required:'הרישום ביומן לא הושלם כי החשבון אינו מורשה לנהל צוות. רענן את מצב הפעולה ובקש הרשאה מ־Owner.',audit_club_scope_required:'הרישום ביומן לא הושלם כי המועדון מחוץ להרשאות החשבון. רענן את מצב הפעולה ובחר מועדון מורשה.',invalid_audit_entry:'הרישום ביומן לא הושלם כי פרטי הפעולה אינם תקינים. רענן את המסך ובדוק את מצבה לפני ניסיון נוסף.',club_change_clock_requires_rpc:'מועד החלפת הקבוצה מוגן ולא ניתן לשנותו בשמירה רגילה. השתמש בכפתור החלפת הקבוצה בפרופיל.',favorite_club_change_requires_rpc:'הקבוצה לא הוחלפה כי נדרש מסלול ההחלפה המאומת. השתמש בכפתור החלפת הקבוצה בפרופיל.',auth_required:'הפעולה דורשת חשבון מחובר. התחבר מחדש ואז נסה שוב.',profile_not_found:'הפרופיל הדרוש לפעולה אינו זמין. רענן או התחבר מחדש; אם טרם השלמת הרשמה, השלם את הפרופיל.',invalid_club:'הקבוצה שנבחרה אינה זמינה או פעילה. פתח את בחירת הקבוצות מחדש ובחר קבוצה זמינה.',user_not_found:'המשתמש שנבחר אינו זמין לפעולה. רענן את הרשימה ובחר משתמש קיים.'};
  if(Object.prototype.hasOwnProperty.call(securityMessages,code))return securityMessages[code];
  if(Object.prototype.hasOwnProperty.call(securityMessages,message))return securityMessages[message];
  const adminMessages={owner_required:'הפעולה דורשת הרשאת Owner. התחבר לחשבון המורשה או בקש הרשאה מ־Owner.',password_length:'הסיסמה אינה באורך שהפעולה מאפשרת. בחר סיסמה באורך 12–128 תווים.',club_change_failed:'לא התקבל אישור להחלפת הקבוצה והסיבה המדויקת אינה זמינה. רענן את הפרופיל ובדוק איזו קבוצה נשמרה לפני ניסיון נוסף.',audit_unavailable:'יומן הניהול אינו זמין ולכן לא בוצע שינוי. אפשר לנסות שוב מאוחר יותר.',auth_update_failed:'פרטי הכניסה לא עודכנו והסיבה המדויקת אינה זמינה כרגע. אפשר לנסות שוב.'};
  if(Object.prototype.hasOwnProperty.call(adminMessages,code))return adminMessages[code];
  if(code==='over_email_send_rate_limit'||code==='over_request_rate_limit'||status===429||/rate limit|too many requests/.test(message))return 'השירות הגביל כרגע את מספר הבקשות. המתן מעט ונסה שוב; אם מוצג מועד לחידוש המכסה, המתן עד אליו.';
  if(code==='email_not_confirmed'||message==='email not confirmed')return 'יש לאמת את כתובת האימייל לפני הכניסה. אפשר לבקש קישור אימות חדש.';
  if(code==='invalid_credentials'||message==='invalid login credentials')return 'האימייל או הסיסמה אינם נכונים. אפשר לנסות שוב או לאפס סיסמה.';
  if(['otp_expired','flow_state_expired'].includes(code))return 'קישור האימות אינו תקף עוד. בקש קישור חדש ופתח את האחרון שקיבלת.';
  if(code==='otp_disabled')return 'אימות בקוד אינו פעיל בשרת. נסה שיטת כניסה אחרת או פנה למנהל.';
  if(code==='flow_state_not_found')return 'לא נמצאו פרטי תהליך האימות במכשיר הזה. בקש קישור חדש ופתח אותו בדפדפן שבו התחלת את ההרשמה.';
  if(code==='session_not_found')return 'לא נמצא חיבור פעיל הדרוש לפעולה. התחבר מחדש ואז נסה שוב.';
  if(code==='same_password')return 'בחר סיסמה חדשה השונה מהסיסמה הנוכחית.';
  if(code==='weak_password'||message.startsWith('password should be'))return 'בחר סיסמה חזקה עם 8 תווים לפחות.';
  // Do not turn signup responses into an account-enumeration hint.
  if(['user_already_exists','email_exists','user_banned'].includes(code))return context==='auth'?'לא ניתן להשלים את הכניסה בדרך הזו והסיבה המדויקת אינה מוצגת מטעמי פרטיות. אפשר לנסות התחברות או איפוס סיסמה.':explainedFallback(fallback);
  if(['signup_disabled','email_provider_disabled','provider_disabled'].includes(code))return 'שיטת ההרשמה או ההתחברות הזו אינה פעילה בשרת. נסה שיטת כניסה אחרת או פנה למנהל.';
  if(['bucketnotfound','nosuchbucket'].includes(code)||message==='bucket not found')return 'שירות האחסון לפעולה הזו אינו מוגדר בשרת. פנה למנהל; אפשר לשמור את הקובץ במכשיר בינתיים.';
  if(status===413||['entitytoolarge','payloadtoolarge','filetoolarge'].includes(code))return 'הקובץ גדול מהמגבלה שהשרת מאפשר ולכן לא הועלה. הקטן את הקובץ ונסה שוב.';
  if(['invalidmimetype','invalidfiletype'].includes(code))return 'סוג הקובץ אינו נתמך בפעולה הזו. בחר קובץ מהסוגים שמופיעים ליד שדה ההעלאה.';
  if(['expiredtoken','signaturedoesnotmatch'].includes(code))return 'אימות הקישור לקובץ אינו תקף. רענן את האלבום לקבלת קישור חדש ואז נסה שוב.';
  if(code==='42501'||['pgrst301','pgrst302','pgrst303','bad_jwt','refresh_token_not_found','refresh_token_already_used'].includes(code)||status===401||status===403||/^(forbidden|unauthorized|authentication required)$/.test(message)||message.startsWith('אין הרשאת'))return 'אין הרשאה לפעולה הזו. התחבר מחדש ובדוק שאתה בחשבון המתאים.';
  if(message.includes('cooldown'))return 'אפשר להחליף קבוצה פעם ב־30 יום. מועד ההחלפה הבא מופיע בפרופיל.';
  if(message.startsWith('יש להשלים תוכן משמעותי'))return 'יש להשלים תוכן אמיתי ותמונת כתבה מהמקור או תמונה מורשית עם קרדיט לפני הפרסום.';
  if(message==='יש להחזיר את הכתבה לבדיקה לפני פרסום')return 'הכתבה אינה ממתינה לפרסום כרגע. רענן את הרשימה ובדוק את מצבה.';
  if(message==='הכתבה לא נמצאה'||message==='user_not_found'||code==='pgrst116')return 'הפריט אינו זמין כרגע. רענן את הרשימה ונסה שוב.';
  if(message==='בחר תמונת jpg, png או webp עד 10mb')return 'בחר תמונת JPG, PNG או WebP עד 10MB.';
  if(message==='photo unavailable')return 'לא ניתן לפתוח את התמונה כעת והסיבה המדויקת אינה זמינה. רענן את האלבום או בחר קובץ תמונה תקין ונסה שוב.';
  if(message==='daily upload limit')return 'הגעת למכסת העלאת התמונות להיום. אפשר להעלות תמונות נוספות מחר.';
  if(message==='predictions closed')return 'הניחושים למשחק הזה נסגרו. אפשר להמשיך לעקוב אחר התוצאות.';
  if(message==='lineup predictions closed'||message==='official lineup already published')return 'ניחוש ההרכב למשחק הזה סגור. אפשר לצפות בהרכב הרשמי כשיפורסם או לנחש במשחק הבא.';
  if(message.startsWith('לא התקבל אישור פרסום מהשרת'))return 'לא התקבל אישור פרסום מהשרת. רענן את הרשימה ובדוק אם הכתבה פורסמה.';
  if(context==='push'){
    if(value.name==='NotAllowedError'||message.startsWith('הרשאת התראות לא ניתנה'))return 'הרשאת ההתראות לא ניתנה. אפשר לשנות אותה בהגדרות הדפדפן.';
    if(message.startsWith('הדפדפן אינו תומך'))return 'הדפדפן אינו תומך ב־Push. באייפון יש להוסיף למסך הבית מתוך Safari ואז לפתוח את האפליקציה משם.';
    if(message==='שירות push טרם הוגדר בשרת')return 'שירות ההתראות אינו זמין כרגע. ההעדפות הקודמות נשמרו ואפשר לנסות שוב מאוחר יותר.';
  }
  if(code==='23505')return 'רשומה כזו כבר קיימת. רענן את המסך או בחר ערך אחר.';
  if(code==='23503')return 'הפריט שאליו שייכת את הפעולה אינו זמין. בחר אותו מחדש ונסה שוב.';
  if(code==='23514'||code==='22023')return 'חלק מהפרטים אינם תואמים לכללי השמירה. בדוק את השדות ונסה שוב.';
  if(code==='pgrst202')return 'הפעולה אינה זמינה בשרת כרגע. רענן את האפליקציה; אם הבעיה נמשכת, פנה למנהל להשלמת העדכון.';
  if(value.name==='QuotaExceededError')return 'השמירה המקומית נעצרה כי אין מספיק מקום זמין במכשיר. פנה מקום באחסון ונסה שוב.';
  if(value.name==='SecurityError')return 'הדפדפן חסם את הפעולה מטעמי אבטחה. פתח את האתר בדפדפן הרגיל ורענן; אם זה נמשך, פנה למנהל.';
  if(value.name==='NotReadableError')return 'המכשיר לא הצליח לקרוא את הקובץ שנבחר. בחר אותו מחדש או נסה קובץ אחר.';
  if(status===409)return 'הנתונים השתנו או שהרשומה כבר קיימת. רענן ובדוק מה נשמר לפני ניסיון נוסף.';
  if(status>=500 && status<600 && status!==504)return 'השירות לא הצליח להשלים את הבקשה. המתן מעט, רענן ובדוק אם השינוי נשמר לפני ניסיון נוסף.';
  if(status===408||status===504||value.name==='TimeoutError'||/timed? ?out/.test(message))return 'השירות לא ענה בזמן שהוקצב ולא התקבל אישור לפעולה. רענן ובדוק אם השינוי נשמר לפני ניסיון נוסף.';
  if(value.name==='AbortError')return 'הבקשה נעצרה לפני שהתקבל אישור לפעולה. רענן ובדוק אם השינוי נשמר לפני ניסיון נוסף.';
  if(/failed to fetch|fetch failed|networkerror|network request failed|load failed/.test(message))return 'החיבור לשירות לא הושלם. בדוק שיש אינטרנט, רענן ובדוק אם השינוי נשמר לפני ניסיון נוסף.';
  return explainedFallback(fallback);
}
function explainedFallback(fallback){
 const input=String(fallback||'הפעולה לא הושלמה.').trim(),text=/[.!?…]$/.test(input)?input:input+'.';
 const reason=/הסיבה|כי |משום|עקב|מחמת/.test(text)?'':' הסיבה המדויקת אינה זמינה כרגע.';
 const action=/נסה|נסו|בדוק|רענן|בחר|פנה|אפשר|התחבר|הקלד|השלם|השתמש/.test(text)?'':' נסה שוב, ואם הבעיה נמשכת פנה למנהל.';
 return text+reason+action;
}
