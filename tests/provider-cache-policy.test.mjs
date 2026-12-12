import test from 'node:test';import assert from 'node:assert/strict';import {providerCacheUsable,matchProviderTtl,leagueProviderTtl} from '../supabase/functions/football-cache-policy.mjs';
const now=Date.parse('2026-10-14T12:00:00Z');
test('a long pre-match cache cannot delay live updates and malformed ages are never fresh',()=>{const c={payload:{score:0},expires_at:new Date(now+3600000).toISOString(),updated_at:new Date(now-5*60000).toISOString()};assert.equal(providerCacheUsable(c,600,now),true);assert.equal(providerCacheUsable(c,60,now),false);assert.equal(providerCacheUsable({...c,updated_at:null},60,now),false);});
test('unsupported endpoints stay negatively cached without consuming requests every minute',()=>{assert.equal(providerCacheUsable({payload:{_4545_denied:403},expires_at:new Date(now+3600000).toISOString()},60,now),true);});

test('a pre-match 404 is retried after fifteen minutes even when the old writer used a day-long expiry',()=>{
 const c={payload:{_4545_denied:404},expires_at:new Date(now+86400000).toISOString(),updated_at:new Date(now-14*60000).toISOString()};
 assert.equal(providerCacheUsable(c,60,now),true);
 assert.equal(providerCacheUsable({...c,updated_at:new Date(now-15*60000).toISOString()},60,now),false);
 assert.equal(providerCacheUsable({...c,updated_at:null},60,now),false);
 assert.equal(providerCacheUsable({...c,updated_at:new Date(now+60000).toISOString()},60,now),false);
 assert.equal(providerCacheUsable({...c,expires_at:new Date(now-1).toISOString()},60,now),false);
});
test('finished games stay cached; approaching kickoff shortens the fixture freshness window',()=>{assert.equal(matchProviderTtl({status:'finished'},'fixture',now),86400);assert.equal(matchProviderTtl({status:'scheduled',kickoff:'2026-10-14T12:10:00Z'},'fixture',now),60);assert.equal(leagueProviderTtl([{status:'finished',kickoff:'2026-10-14T11:00:00Z'}],now),300);assert.equal(leagueProviderTtl([{status:'finished',kickoff:'2026-10-10T11:00:00Z'}],now),21600);});
