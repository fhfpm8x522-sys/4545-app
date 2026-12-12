import test from 'node:test';import assert from 'node:assert/strict';
import {userError} from '../src/lib/user-errors.mjs';
test('database and provider internals, credentials, and unknown text never enter user messages',()=>{
 for(const error of [{message:'relation private_schema.api_secrets does not exist; Bearer secret-token'},{message:'https://user:password@private.example/api?key=private'},{message:'פרטי סוד פנימיים מהמסד',details:'private',hint:'private'},'secret-token',null]){const message=userError(error,'לא ניתן לשמור כרגע');assert.ok(message.startsWith('לא ניתן לשמור כרגע.'));assert.match(message,/הסיבה המדויקת אינה זמינה/);assert.match(message,/נסה שוב/);assert.ok(!/private|secret|password|סוד/.test(message));}
});
test('auth rate limits and known recovery cases give useful, non-enumerating instructions',()=>{
 assert.match(userError({code:'over_email_send_rate_limit'}),/מספר הבקשות/);assert.ok(!userError({code:'over_email_send_rate_limit'}).includes('כדקה'));assert.match(userError({code:'email_not_confirmed'}),/לאמת/);assert.match(userError({code:'otp_expired'}),/האחרון/);
 assert.equal(userError({code:'email_exists'},'נכשל','auth'),userError({code:'user_already_exists'},'נכשל','auth'));assert.ok(!userError({code:'email_exists'},'נכשל','auth').includes('רשומה'));
});
test('permission, duplicate and network failures are classified without copying raw messages',()=>{
 assert.match(userError({code:'42501',message:'secret policy'}),/הרשאה/);assert.match(userError({code:'23505',details:'username=private'}),/כבר קיימת/);
 assert.match(userError(new TypeError('Failed to fetch')),/בדוק אם השינוי נשמר/);assert.match(userError({name:'TimeoutError'}),/לא ענה בזמן/);assert.match(userError({name:'AbortError'}),/הבקשה נעצרה/);assert.ok(!userError({name:'AbortError'}).includes('אינטרנט'));
});
test('push capability and missing setup preserve concrete user actions',()=>{
 assert.match(userError(new Error('הדפדפן אינו תומך ב־Push. internal extra'),'fallback','push'),/Safari/);
 assert.match(userError({name:'NotAllowedError'},'fallback','push'),/הגדרות/);assert.match(userError(new Error('שירות Push טרם הוגדר בשרת'),'fallback','push'),/ההעדפות הקודמות/);
});
test('recognized editorial rules are translated but arbitrary Hebrew service errors remain private',()=>{
 assert.match(userError({message:'יש להשלים תוכן משמעותי ותמונה עם קרדיט והרשאה לפני אישור או פרסום'}),/תוכן אמיתי/);
 assert.match(userError({message:'סוד כלשהו במסד'},'הפרסום לא הושלם'),/^הפרסום לא הושלם\. הסיבה המדויקת אינה זמינה/);
});
test('new server guard and storage failures explain what happened and the next safe action',()=>{
 for(const code of ['AUDIT_STAFF_REQUIRED','AUDIT_CLUB_SCOPE_REQUIRED','INVALID_AUDIT_ENTRY','CLUB_CHANGE_CLOCK_REQUIRES_RPC','FAVORITE_CLUB_CHANGE_REQUIRES_RPC','AUTH_REQUIRED','PROFILE_NOT_FOUND','INVALID_CLUB','USER_NOT_FOUND']){const message=userError({code,message:'private backend details'});assert.ok(!message.includes('private'));assert.match(message,/רענן|השתמש|התחבר|פתח|בחר|בקש/);}
 assert.match(userError({code:'BucketNotFound'}),/אינו מוגדר/);assert.match(userError({statusCode:'413'}),/הקובץ גדול/);assert.match(userError({name:'SecurityError'}),/אבטחה/);assert.match(userError({name:'QuotaExceededError'}),/מקום/);
});
test('local image validation and trusted admin error codes keep their actionable constraints',()=>{
 assert.match(userError(new Error('בחר תמונת JPG, PNG או WebP עד 10MB')),/10MB/);
 assert.match(userError({code:'PASSWORD_LENGTH',message:'private'}),/12–128/);
 assert.match(userError({code:'AUDIT_UNAVAILABLE',message:'private'}),/לא בוצע שינוי/);
 assert.match(userError(new Error('Predictions closed')),/הניחושים/);
});
