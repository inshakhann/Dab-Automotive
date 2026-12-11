const {getSetting}=require('../modules/settings/settings.service');
async function analyzeWithBert(text){
 const url=await getSetting('bert.base_url')||process.env.BERT_SERVICE_URL;
 if(!url)return null;
 try{
 const key=await getSetting('bert.api_key');
 const response=await fetch(`${url.replace(/\/$/,'')}/predict`,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},body:JSON.stringify({text}),signal:AbortSignal.timeout(5000)});
 if(!response.ok)return null;
 const data=await response.json();
 if(!['POSITIVE','NEGATIVE','NEUTRAL'].includes(data.sentiment_label)||!Number.isFinite(Number(data.confidence_score))||Number(data.confidence_score)<0||Number(data.confidence_score)>1)return null;
 return {...data,model_version:String(data.model_version||'configured-bert').slice(0,50)};
 }catch{return null;}
}
module.exports={analyzeWithBert};
