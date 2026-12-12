import test from "node:test";
import assert from "node:assert/strict";
import {createClient} from "@supabase/supabase-js";
import {loginWithProvider,nativeCallback} from "../src/lib/oauth-login.mjs";

for (const provider of ["google","apple"]) {
  test(provider+" browser keeps web redirect", async()=>{
    await loginWithProvider(provider,"https://example.org/",{signInWithOAuth:async p=>{
      assert.deepEqual(p,{provider,options:{redirectTo:"https://example.org/"}});
      return {error:null};
    }});
  });
  test(provider+" native uses S256 and cancels without creating a session",async()=>{
    const temporary=createClient("https://example.supabase.co","test",{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,flowType:"pkce"}
    }).auth;
    await loginWithProvider(provider,"",{}, {postMessage:async raw=>{
      const u=new URL(raw);
      assert.equal(u.pathname,"/auth/v1/authorize");
      assert.equal(u.searchParams.get("provider"),provider);
      assert.equal(u.searchParams.get("redirect_to"),nativeCallback);
      assert.equal(u.searchParams.get("code_challenge_method")?.toLowerCase(),"s256");
      assert.ok(u.searchParams.get("code_challenge"));
      return "";
    }},()=>temporary);
  });
}
test("only transfer an exchanged session",async()=>{
  let saved;
  const temporary={signInWithOAuth:async()=>({data:{url:"login"}}),
    exchangeCodeForSession:async code=>{assert.equal(code,"one-use");return {data:{session:{access_token:"a",refresh_token:"b",provider_token:"private"}}}}};
  await loginWithProvider("apple","",{setSession:async s=>{saved=s;return {}}},{postMessage:async()=>"one-use"},()=>temporary);
  assert.deepEqual(saved,{access_token:"a",refresh_token:"b"});
});
