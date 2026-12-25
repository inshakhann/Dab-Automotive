const {getSetting}=require('../modules/settings/settings.service');
async function analyzeWithBert(text,onAttempt=()=>{}){
 const url=await getSetting('bert.base_url')||process.env.BERT_SERVICE_URL;
 if(!url)return null;
 onAttempt();
 try{
 const key=await getSetting('bert.api_key');
 const timeoutMs=Number(process.env.BERT_TIMEOUT_MS)||5000;
 const response=await fetch(`${url.replace(/\/$/,'')}/predict`,{redirect:'error',method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:`Bearer ${key}`}:{})},body:JSON.stringify({text}),signal:AbortSignal.timeout(Math.min(Math.max(timeoutMs,100),30000))});
 if(!response.ok)return null;
 const data=await response.json();
 if(!['POSITIVE','NEGATIVE','NEUTRAL'].includes(data.sentiment_label)||!Number.isFinite(data.confidence_score)||data.confidence_score<0||data.confidence_score>1)return null;
 return {...data,model_version:String(data.model_version||'configured-bert').slice(0,50)};
 }catch{return null;}
}
module.exports={analyzeWithBert};
