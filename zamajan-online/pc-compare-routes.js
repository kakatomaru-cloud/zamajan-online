'use strict';
// Yahoo! Shopping v3 API. No scraping, fabricated offers, or persistent credentials.
const API='https://shopping.yahooapis.jp/ShoppingWebService/V3/itemSearch';
const short=(value,max=200)=>String(value??'').trim().slice(0,max);
const safeUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'?u.href:''}catch{return ''}};
const clean=value=>short(value,4500).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
function normalizeHit(h){
 const price=Number(h.price),url=safeUrl(h.url);
 if(!Number.isFinite(price)||price<=0||!url||h.inStock!==true||!h.name)return null;
 return {id:short(h.code,160)||url,name:clean(h.name).slice(0,350),price,url,
  image:safeUrl(h.exImage?.url||h.image?.medium),store:clean(h.seller?.name||'Yahoo!ショッピング').slice(0,120),
  description:clean(h.description),condition:h.condition==='used'?'中古':h.condition==='new'?'新品':'未確認',
  source:'Yahoo!ショッピング',stock:'在庫あり（取得時点）',tax:h.priceLabel?.taxable===true?'税込':h.priceLabel?.taxable===false?'税区分要確認':'税区分要確認'};
}
function buildParams(query,clientId){
 const p=new URLSearchParams({appid:clientId,query:short(query.q,160),in_stock:'true',results:'30',image_size:'300',sort:query.sort==='price'?'+price':'-score'});
 p.set('genre_category_id',query.type==='desktop'?'49349':query.type==='laptop'?'14249':'49349,14249');
 const budget=Number(query.budget);if(Number.isFinite(budget)&&budget>=5000&&budget<=10000000)p.set('price_to',String(Math.floor(budget)));
 if(query.condition==='new'||query.condition==='used')p.set('condition',query.condition);
 return p;
}
function register(app,{fetchImpl=global.fetch,appId=process.env.YAHOO_SHOPPING_APP_ID||''}={}){
 const cache=new Map(),limits=new Map();let lastCall=0,active=0;
 app.get('/api/pc-compare/status',(req,res)=>{res.set('Cache-Control','no-store').json({configured:!!appId,provider:'Yahoo!ショッピング'});});
 app.get('/api/pc-compare/search',async(req,res)=>{
  res.set('Cache-Control','no-store');
  const ownId=short(req.get('X-PC-Compare-Client-ID'),200),clientId=appId||ownId;
  if(!clientId)return res.status(503).json({error:'販売情報APIが未設定です。Client IDを設定するか、販売サイト検索を利用してください。',code:'NOT_CONFIGURED'});
  if(!/^[a-zA-Z0-9._-]{10,200}$/.test(clientId))return res.status(400).json({error:'Client IDの形式を確認してください。'});
  const q=short(req.query.q,160);if(!q)return res.status(400).json({error:'検索条件が空です。'});
  const now=Date.now(),ip=req.ip||'unknown',params=buildParams({...req.query,q},clientId);
  // Do not include the Client ID in cache keys or logs. Private IDs use no shared cache.
  const key=JSON.stringify([q,params.get('price_to'),params.get('condition'),params.get('sort'),params.get('genre_category_id')]);
  const cached=appId&&cache.get(key);
  if(cached&&now-cached.time<120000)return res.json({...cached.data,cached:true});
  for(const [k,v] of limits)if(now-v.start>60000)limits.delete(k);
  const limit=limits.get(ip)||{start:now,count:0};
  if(limit.count>=8||now-lastCall<1100||active>=2)return res.status(429).json({error:'検索が集中しています。少し待って再検索してください。'});
  limit.count++;limits.set(ip,limit);lastCall=now;active++;
  try{
   const response=await fetchImpl(API+'?'+params.toString(),{headers:{Accept:'application/json'},signal:AbortSignal.timeout(10000)});
   if(!response.ok){return res.status(response.status===429?429:502).json({error:response.status===401||response.status===403?'Yahoo!のClient IDまたは利用権限を確認してください。':'販売情報の取得に失敗しました。時間をおいて再検索してください。'});}
   const raw=await response.json();
   if(!Array.isArray(raw.hits))return res.status(502).json({error:'販売情報の形式を確認できませんでした。'});
   const items=raw.hits.map(normalizeHit).filter(Boolean);
   const data={source:'Yahoo!ショッピング',checkedAt:new Date().toISOString(),items,total:Number(raw.totalResultsAvailable)||items.length,cached:false};
   if(appId){if(cache.size>=120)cache.delete(cache.keys().next().value);cache.set(key,{time:Date.now(),data});}
   return res.json(data);
  }catch{return res.status(502).json({error:'販売情報への接続に失敗しました。販売サイト検索で確認するか、再検索してください。'});}
  finally{active--;}
 });
}
module.exports=register;
module.exports.normalizeHit=normalizeHit;
module.exports.buildParams=buildParams;
