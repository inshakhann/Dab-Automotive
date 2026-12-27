const {getSetting}=require('../modules/settings/settings.service');
const {httpError}=require('../common/errors');
const cache=new Map();

async function request(service,url,body,fields) {
  const maps=service==='maps';
  const prefix=maps?'GOOGLE_MAPS':'GOOGLE_TRANSLATE';
  if(process.env[prefix+'_ENABLED']!=='true')throw httpError(503,'Google provider disabled.');
  const key=process.env[prefix+'_API_KEY']||await getSetting(service+'.api_key');
  if(!key)throw httpError(503,'Google provider key missing.');
  try{
    const response=await fetch(url,{
      method:body?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(4500),
      headers:{'X-Goog-Api-Key':key,'Content-Type':'application/json',...(fields?{'X-Goog-FieldMask':fields}:{})},
      body:body?JSON.stringify(body):undefined
    });
    if(response.ok)return await response.json();
  }catch{/* Never propagate provider bodies, keys or locations. */}
  throw httpError(502,'Google provider unavailable.');
}

async function route(latitude,longitude,workshopLatitude,workshopLongitude){
  const waypoint=(latitude,longitude)=>({location:{latLng:{latitude,longitude}}});
  const result=await request('maps','https://routes.googleapis.com/directions/v2:computeRoutes',{
    origin:waypoint(latitude,longitude),destination:waypoint(workshopLatitude,workshopLongitude),travelMode:'DRIVE'
  },'routes.distanceMeters');
  const meters=result?.routes?.[0]?.distanceMeters;
  if(!Number.isSafeInteger(meters)||meters<0)throw httpError(502,'No driving route returned.');
  const pin=await request('maps','https://geocode.googleapis.com/v4/geocode/location/'+latitude+','+longitude);
  const address=pin?.results?.[0]?.formattedAddress;
  if(typeof address!=='string'||!address.trim())throw httpError(502,'No address returned.');
  return {address,distance:meters/1000};
}

async function translate(text,target,privateText=false){
  const key=require('node:crypto').createHash('sha256').update(target+'|'+text).digest('hex');
  const entry=!privateText && cache.get(key);
  if(process.env.GOOGLE_TRANSLATE_ENABLED==='true' && entry?.expires>Date.now())
    return {translated:entry.value,cached:true};
  const result=await request('translate','https://translation.googleapis.com/language/translate/v2',{q:text,target,format:'text'});
  const value=result?.data?.translations?.[0]?.translatedText;
  if(typeof value!=='string'||!value.trim())throw httpError(502,'No translation returned.');
  if(!privateText){
    if(cache.size>=256)cache.delete(cache.keys().next().value);
    cache.set(key,{value,expires:Date.now()+300000});
  }
  return {translated:value,cached:false};
}
module.exports={route,translate};
