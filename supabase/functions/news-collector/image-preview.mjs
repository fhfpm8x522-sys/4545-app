import {allowedArticleFetchUrl,extractArticleMetadata,publicHttpsUrl,sourcePreviewMetadata} from './content.mjs';

const imageHosts={
  'sports.walla.co.il':['images.wcdn.co.il','images.walla.co.il'],
  'www.htafc.co.il':['www.htafc.co.il','htafc.co.il'],
  'www.maccabi-tlv.co.il':['cdn.maccabi-tlv.co.il','static.maccabi-tlv.co.il','www.maccabi-tlv.co.il'],
};

function publisherImageUrl(value,sourceUrl){
  const url=publicHttpsUrl(value);if(!url)return null;
  return imageHosts[new URL(sourceUrl).hostname]?.includes(new URL(url).hostname)?url:null;
}

// Check only headers of photo URLs. WordPress can return an obsolete CDN host;
// the article's current OG metadata may point to the publisher's working host.
// No image body is read, no host/path is guessed and no rights are asserted.
export async function resolvePublisherImage(metadata,sourceUrl,fetcher=fetch,options={}){
  const source=allowedArticleFetchUrl(sourceUrl,Object.keys(imageHosts));if(!source)return null;
  const timeout=Math.max(100,Math.min(8000,Number(options.timeoutMs)||8000));
  const checked=new Map();
  async function validPhoto(value){
    const image=publisherImageUrl(value,source);if(!image)return false;
    if(checked.has(image))return checked.get(image);
    try{
      const response=await fetcher(image,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(timeout)});
      const valid=response.ok && /^image\//i.test(response.headers.get('content-type')??'');
      // HEAD responses have no body. Cancel a nonconforming server response
      // without reading it, keeping photo validation independent of file size.
      if(response.body)await response.body.cancel();
      checked.set(image,valid);return valid;
    }catch{checked.set(image,false);return false;}
  }
  const candidate=sourcePreviewMetadata(metadata,source);
  if(candidate && await validPhoto(candidate.image_candidate_url))return candidate;
  try{
    const response=await fetcher(source,{method:'GET',redirect:'error',signal:AbortSignal.timeout(timeout),headers:{Accept:'text/html'}});
    if(!response.ok || !response.headers.get('content-type')?.includes('text/html'))return null;
    const html=await response.text();if(html.length>1_000_000)return null;
    const current=extractArticleMetadata(html,source),preview=sourcePreviewMetadata(current,source);
    if(!preview || !await validPhoto(preview.image_candidate_url))return null;
    return {...preview,image_attribution:preview.image_attribution??candidate?.image_attribution??null};
  }catch{return null;}
}
