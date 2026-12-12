import test from 'node:test';
import assert from 'node:assert/strict';
import {resolvePublisherImage} from '../supabase/functions/news-collector/image-preview.mjs';

const source='https://www.maccabi-tlv.co.il/news/story',bad='https://cdn.maccabi-tlv.co.il/old.jpg',good='https://static.maccabi-tlv.co.il/current.jpg';
function response(status,type,text=''){
  return {ok:status>=200&&status<300,status,headers:new Headers({'content-type':type}),body:null,text:async()=>text};
}

test('broken WordPress CDN image falls back to current publisher OG and checks photo headers only',async()=>{
  const calls=[];
  const fetcher=async(url,options)=>{calls.push({url,method:options.method,redirect:options.redirect});if(url===bad)return response(404,'text/html');if(url===source)return response(200,'text/html',`<meta property="og:image" content="${good}"><meta property="og:site_name" content="מכבי תל אביב">`);if(url===good)return {...response(200,'image/jpeg'),text:async()=>{throw Error('Photo body must never be read');}};throw Error('Unexpected URL');};
  const p=await resolvePublisherImage({image_candidate_url:bad},source,fetcher);
  assert.equal(p.image_candidate_url,good);assert.equal(p.image_source_url,source);
  assert.deepEqual(calls.map(c=>[c.method,c.url]),[['HEAD',bad],['GET',source],['HEAD',good]]);
  assert.ok(calls.every(c=>c.redirect==='error'));assert.equal(Object.hasOwn(p,'image_rights_verified'),false);
});

test('working source image needs one HEAD, without fetching the article or downloading the photo',async()=>{
  let calls=0;
  const p=await resolvePublisherImage({image_candidate_url:good,source_name:'מקור'},source,async(url,options)=>{calls++;assert.equal(url,good);assert.equal(options.method,'HEAD');return {...response(200,'image/webp'),text:async()=>{throw Error('Do not read image body');}};});
  assert.equal(calls,1);assert.equal(p.image_candidate_url,good);
});

test('non-image and missing fallback responses cannot become valid article previews',async()=>{
  const p=await resolvePublisherImage({image_candidate_url:bad},source,async(url)=>url===source?response(200,'text/html',`<meta property="og:image" content="${good}">`):response(200,'text/html','Not an image'));
  assert.equal(p,null);
});

test('photo checks cannot contact private or unrelated image hosts; article redirects are never followed',async()=>{
  const calls=[];
  const p=await resolvePublisherImage({image_candidate_url:'https://127.0.0.1/private'},source,async(url,options)=>{calls.push(url);assert.equal(options.redirect,'error');return response(302,'text/html');});
  assert.equal(p,null);assert.deepEqual(calls,[source]);
  let fetched=false;assert.equal(await resolvePublisherImage({image_candidate_url:good},'https://attacker.co.il/story',async()=>{fetched=true;}),null);assert.equal(fetched,false);
});
