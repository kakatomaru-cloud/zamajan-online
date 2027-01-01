'use strict';
// Public shop HTML only. No shopping API, accounts, cookies, headless bypass, or user-supplied target URLs.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const CATALOG=path.join(__dirname,'public/minigames/pc-compare/catalog.json');
const UA='PCCompareKun/1.0 (public product availability check)';
const TTL=90_000, DEADLINE=42_000, MAX_BYTES=4_000_000;
const norm=v=>String(v??'').normalize('NFKC').toLowerCase().replace(/[\s‐‑–—-]/g,'');
const day=ms=>new Date(ms+9*3600000).toISOString().slice(0,10);
const urlKey=v=>{try{const u=new URL(v);u.hash='';for(const k of [...u.searchParams.keys()])if(/^utm_|^(adid|argument|dmai|a8|mn)$/i.test(k))u.searchParams.delete(k);u.searchParams.sort();u.pathname=u.pathname.replace(/\/$/,'')||'/';return u.href}catch{return ''}};
const hostMap={
 'www.frontier-direct.jp':/^\/direct\/g\/g[^/]+\/?$/i,
 'www.dospara.co.jp':/^\/(?:TC\d+\/)?MC\d+\.html$/i,
 'www.mouse-jp.co.jp':/^\/store\/g\/g[^/]+\/?$/i,
 'www.pc-koubou.jp':/^\/products\/detail\.php$/i,
 'www.ark-pc.co.jp':/^\/bto\/customizer\/?$/i,
 'pc-seven.co.jp':/^\/spc\/\d+\.html$/i,'www.pc-seven.co.jp':/^\/spc\/\d+\.html$/i,
 'store.asus.com':/^\/jp\/[^/]+\.html$/i,
 'shop.tsukumo.co.jp':/^\/goods\/\d+\/?$/i,
 'www.tsukumo.co.jp':null,'jp.ext.hp.com':null,'www.hp.com':null,'www.sycom.co.jp':null,'www.dell.com':null,'jpstore.msi.com':null,'store.shopping.yahoo.co.jp':/^\/tsukumo-y\/[^/]+\.html$/i
};
function allowed(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&Object.hasOwn(hostMap,u.hostname)&&(u.hostname!=='store.shopping.yahoo.co.jp'||u.pathname.startsWith('/tsukumo-y/')||u.pathname==='/robots.txt')}catch{return false}}
function productUrl(v,base){try{const u=new URL(v,base);if(!allowed(u.href)||u.hostname!==new URL(base).hostname||!hostMap[u.hostname]?.test(u.pathname))return '';if(u.hostname==='www.pc-koubou.jp'&&!/^\d+$/.test(u.searchParams.get('product_id')||''))return '';if(u.hostname==='www.ark-pc.co.jp'&&!/^\d+$/.test(u.searchParams.get('pc_id')||''))return '';return urlKey(u.href)}catch{return ''}}
const entity=s=>String(s||'').replace(/&(?:nbsp|amp|quot|apos|lt|gt|yen|#\d+|#x[\da-f]+);/gi,m=>{const k=m.slice(1,-1).toLowerCase();if(k[0]==='#'){const n=k[1]==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):' '}return ({nbsp:' ',amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',yen:'¥'})[k]||' '});
const clean=s=>entity(String(s||'').replace(/<[^>]+>/g,' ')).normalize('NFKC').replace(/\s+/g,' ').trim();
const attrs=tag=>Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)].map(m=>[m[1].toLowerCase(),entity(m[2]??m[3]??m[4])]));
function ldProducts(html){
 const out=[];
 const visit=(o,depth=0)=>{if(!o||typeof o!=='object'||depth>12)return;if(Array.isArray(o)){o.forEach(x=>visit(x,depth+1));return}const types=[o['@type']].flat();if(types.some(t=>String(t).split('/').pop()==='Product'))out.push(o);for(const key of ['@graph','itemListElement','item','mainEntity','hasVariant'])if(o[key])visit(o[key],depth+1)};
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)){if(!/application\/ld\+json/i.test(attrs(m[1]).type||''))continue;try{visit(JSON.parse(m[2].trim()))}catch{}}
 return out;
}
function status(v){const a=String(v||'').split(/[/#]/).pop().toLowerCase();return ['outofstock','soldout','discontinued','preorder','presale','backorder'].includes(a)?'unavailable':['instock','limitedavailability','onlineonly'].includes(a)?'in_stock':null}
// OnlineOnly is a sales channel, not stock; reject it. LimitedAvailability is explicit stock.
function offerStatus(v){return String(v||'').split(/[/#]/).pop().toLowerCase()==='onlineonly'?null:status(v)}
function yen(v){const s=String(v??'').normalize('NFKC').replace(/,/g,'').trim();return /^\d+(?:\.0+)?$/.test(s)&&Number(s)>=30000&&Number(s)<=10000000?Number(s):null}
function nameMatches(a,b){const x=norm(a),y=norm(b);return !!x&&!!y&&(x===y||(Math.min(x.length,y.length)>=10&&(x.includes(y)||y.includes(x))))}
function productIdentity(product,p){return [product.name,product.sku,product.mpn,product.model].some(x=>nameMatches(x,p.name)||nameMatches(x,p.id.split(':').at(-1)))}
function productCondition(product){
 const raw=[product.itemCondition,...[product.offers].flat().map(o=>o?.itemCondition)].filter(Boolean).map(x=>String(x).split(/[/#]/).pop().toLowerCase());
 if(raw.length&&raw.every(x=>x==='newcondition'))return '新品';
 if(raw.length&&raw.every(x=>x==='usedcondition'))return '中古';
 if(raw.length)return null;
 const name=clean(product.name),desc=clean(product.description);
 if(/中古|整備済|refurbished|used\b/i.test(name+' '+desc))return /中古|used\b/i.test(name)?'中古':null;
 if(/新品|\bbrand new\b/i.test(name+' '+desc))return '新品';
 return null;
}
function observeOffer(product){
 const os=[product.offers].flat().filter(x=>x&&typeof x==='object'&&(!x['@type']||[x['@type']].flat().some(t=>String(t).split('/').pop()==='Offer')));
 if(!os.length)return null;
 const states=os.map(o=>offerStatus(o.availability));
 if(states.every(x=>x==='unavailable'))return {state:'unavailable'};
 if(!states.every(x=>x==='in_stock'))return null;
 const prices=os.map(o=>String(o.priceCurrency||'').toUpperCase()==='JPY'?yen(o.price):null);
 if(!prices[0]||prices.some(x=>x!==prices[0]))return null;
 return {state:'in_stock',price:prices[0],evidence:'商品ページの構造化在庫・価格'};
}
// Small bounded HTML tree, used only for local text reading; scripts, templates and hidden widgets are ignored.
const voidTags=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
function htmlTree(html){
 html=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'');
 const root={tag:'root',a:{},children:[],parent:null},stack=[root];
 for(const m of html.matchAll(/<\/?[a-z][^>]*>|[^<]+/gi)){
  const raw=m[0];if(raw[0]!=='<'){stack.at(-1).children.push(entity(raw));continue}
  const t=raw.match(/^<\/?([\w:-]+)/)?.[1]?.toLowerCase();if(!t)continue;
  if(raw.startsWith('</')){const i=stack.findLastIndex?stack.findLastIndex(e=>e.tag===t):(()=>{for(let j=stack.length-1;j>=0;j--)if(stack[j].tag===t)return j;return -1})();if(i>0)stack.length=i;continue}
  if(['li','p','tr','td','th','option'].includes(t)&&stack.at(-1).tag===t)stack.pop();
  const parent=stack.at(-1),el={tag:t,a:attrs(raw),parent,children:[],hidden:/\s(?:hidden)(?:\s|=|>)/i.test(raw)||/display\s*:\s*none/i.test(attrs(raw).style||'')||attrs(raw)['aria-hidden']==='true'};
  parent.children.push(el);if(!voidTags.has(t)&&!raw.endsWith('/>')&&stack.length<100)stack.push(el)
 }
 return root
}
function walk(n,out=[]){if(!n||typeof n==='string'||n.hidden||['nav','header','footer','aside'].includes(n.tag))return out;out.push(n);for(const c of n.children)walk(c,out);return out}
function txt(n,limit=2600){if(typeof n==='string')return n.slice(0,limit);if(!n||n.hidden||['nav','header','footer','aside'].includes(n.tag))return '';let t='';for(const c of n.children){t+=' '+txt(c,limit-t.length);if(t.length>=limit)return t.slice(0,limit)}return t.replace(/\s+/g,' ').trim()}
function cardObservation(text){
 const t=clean(text);
 // Require explicit scoped stock evidence, never a generic cart button or a missing page as proof.
 const unavailable=/在庫(?:状況)?\s*[：:]?\s*(?:なし|切れ|0\s*(?:台|個))|売り切れ|売切れ|完売|販売終了|注文受付終了|入荷待ち|予約受付/.test(t);
 const available=/在庫(?:状況)?\s*[：:]?\s*(?:あり|有り)|在庫数\s*[：:]?\s*[1-9]\d*\s*(?:台|個)|残り\s*[1-9]\d*\s*(?:台|個)/.test(t);
 const order=/注文受付中|受注受付中|受注生産.{0,20}(?:注文受付|購入可能)/.test(t);
 if(unavailable&&!available&&!order)return {state:'unavailable'};
 if(unavailable||!available&&!order)return null;
 // Require an explicit tax-inclusive price and one unique value. Never pick a discount/reference amount.
 if(/(?:円|¥)\s*(?:から|〜|～)|価格\s*[：:]?\s*.*?〜/.test(t))return null;
 const values=[...t.matchAll(/([1-9][\d,]{4,8})\s*円\s*[（(]?\s*税込|税込\s*[）)]?\s*[：:]?\s*¥?\s*([1-9][\d,]{4,8})\s*円?/g)].map(m=>yen(m[1]||m[2])).filter(Boolean);
 const prices=[...new Set(values)];if(prices.length!==1)return null;
 // Other explicit yen prices may mean multiple configurations or options.
 const other=[...t.matchAll(/([1-9][\d,]{4,8})\s*円/g)].map(m=>yen(m[1])).filter(Boolean);
 if(other.some(x=>x!==prices[0]))return null;
 return {state:available?'in_stock':'orderable',price:prices[0],evidence:available?'商品欄の在庫表示・税込価格':'商品欄の注文受付表示・税込価格'}
}
function scopedCards(tree,known,url){
 const all=walk(tree),observations=new Map(),discovered=[];
 // Only headings and links, then the smallest product-associated ancestor. Never search whole-page text for stock.
 const anchors=all.filter(n=>/^h[1-5]$/.test(n.tag)||n.tag==='a'||n.a.itemprop==='name');
 for(const a of anchors){
  const title=txt(a,320);if(title.length<5||title.length>=320)continue;
  const matches=known.filter(p=>nameMatches(title,p.name)||nameMatches(title,p.id.split(':').at(-1)));
  for(let n=a,i=0;n&&i<7&&!['body','html','root','main'].includes(n.tag);n=n.parent,i++){
   const t=txt(n,2601);if(t.length>=2601)break;
   // A scope with another named product risks borrowing that item's stock/price.
   if(matches.length===1&&known.some(p=>p.id!==matches[0].id&&norm(t).includes(norm(p.name))&&norm(p.name).length>=6))break;
   const obs=cardObservation(t);if(!obs)continue;
   if(matches.length===1){const old=observations.get(matches[0].id);if(!old)observations.set(matches[0].id,{...obs,text:t});else if(old.state!==obs.state||old.price!==obs.price)observations.set(matches[0].id,{state:'conflict'});}
   if(matches.length===0&&a.tag==='a'&&a.a.href&&obs.state!=='unavailable'&&new Set(walk(n).filter(x=>x.tag==='a'&&x.a.href).map(x=>productUrl(x.a.href,url)).filter(Boolean)).size===1){
    const href=productUrl(a.a.href,url);if(href)discovered.push({name:title,url:href,obs,text:t});
   }
   break;
  }
 }
 return {observations,discovered,links:all.filter(n=>n.tag==='a'&&n.a.href).map(n=>productUrl(n.a.href,url)).filter(Boolean)};
}
// OS is independently observed in the exact product scope, even if other specs are incomplete.
function parseOS(value){
 const t=clean(value).replace(/[®™]/g,'');
 const matches=[...t.matchAll(/(?:Windows|Win)\s*(11|10)\s*(Home|Pro(?:\s+for\s+Workstations)?|Enterprise|Education)?(?![a-z])/gi)].filter(m=>!/^(?:\s*(?:をおすすめ|をお勧め|を推奨|にアップグレード)|\s*recommended)/i.test(t.slice(m.index+m[0].length)));
 const versions=[...new Set(matches.map(m=>m[1]))],editions=[...new Set(matches.map(m=>(m[2]||'').toLowerCase()).filter(Boolean))];
 const none=/OS\s*(?:なし|無し|非搭載|未搭載)|(?:No OS|FreeDOS)/i.test(t);
 if(versions.length>1||versions.length&&none)return '未確認';
 if(versions.length===1){
  const names={home:'Home',pro:'Pro',enterprise:'Enterprise',education:'Education','pro for workstations':'Pro for Workstations'};
  return 'Windows '+versions[0]+(editions.length===1&&names[editions[0]]?' '+names[editions[0]]:'');
 }
 if(none)return 'OSなし';
 return null;
}
// New listings require a single explicit configuration, not guessed specs from product family or model numbers.
function parseConfig(s){
 const t=clean(s),unique=a=>[...new Set(a.map(x=>x.trim()))];
 const gpu=unique([...t.matchAll(/\b(RTX|GTX|RX)\s*[- ]?(\d{4})(?:\s*(Ti(?:\s*SUPER)?|SUPER|XTX|XT|GRE))?/gi)].map(m=>m[1].toUpperCase()+' '+m[2]+(m[3]?' '+m[3].replace(/ti/i,'Ti').replace(/super/i,'Super').replace(/xtx|xt|gre/i,x=>x.toUpperCase()):'')));
 const cpu=unique([...t.matchAll(/\b(?:Ryzen\s*[3579]\s+\d{3,4}[A-Z0-9]*|Core\s+Ultra\s*[3579]\s+\d{3}[A-Z]*(?:\s+Plus)?|Core\s+i[3579]\s*[- ]?\d{4,5}[A-Z]*)\b/gi)].map(m=>m[0].replace(/\s+/g,' ')));
 const ram=unique([...t.matchAll(/(?:メモリ(?:ー)?|RAM|Memory)\s*[：:]?\s*(\d{1,3})\s*GB|\b(\d{1,3})\s*GB\s*(?:\([^)]{1,30}\)\s*)?(?:DDR[45]\s*)?(?:メモリ(?:ー)?|RAM)/gi)].map(m=>m[1]||m[2]));
 const ssdForward=[...t.matchAll(/(?:SSD|ストレージ)\s*[：:]?\s*(\d+(?:\.\d+)?)\s*(TB|GB)/gi)],ssdBack=[...t.matchAll(/\b(\d+(?:\.\d+)?)\s*(TB|GB)\s*(?:NVMe\s*)?SSD/gi)];
 const ssd=unique((ssdForward.length?ssdForward:ssdBack).map(m=>String(Number(m[1])*(/tb/i.test(m[2])?1000:1))));
 const laptop=/ノート(?:PC|パソコン)|Laptop/i.test(t),desktop=/デスクトップ|Desktop|タワー型/i.test(t);
 if(gpu.length!==1||cpu.length!==1||ram.length!==1||ssd.length!==1||laptop===desktop||Number(ram[0])<8||Number(ssd[0])<128)return null;
 return {gpu:gpu[0],cpu:cpu[0],ram:Number(ram[0]),ssd:Number(ssd[0]),type:laptop?'laptop':'desktop'};
}
function robotsPolicy(text,agent='pccomparekun'){
 const groups=[];let current=null;
 for(const line of text.split(/\r?\n/)){const m=line.replace(/#.*$/,'').match(/^\s*([^:]+):\s*(.*?)\s*$/);if(!m)continue;const k=m[1].trim().toLowerCase(),v=m[2];if(k==='user-agent'){if(!current||current.rules.length||current.delay!=null){current={agents:[],rules:[]};groups.push(current)}current.agents.push(v.toLowerCase())}else if(current&&['allow','disallow'].includes(k)&&v)current.rules.push({allow:k==='allow',path:v});else if(current&&k==='crawl-delay'&&/^\d+(?:\.\d+)?$/.test(v))current.delay=Number(v)*1000}
 const exact=groups.filter(g=>g.agents.some(a=>a!=='*'&&agent.includes(a))),selected=exact.length?exact:groups.filter(g=>g.agents.includes('*'));
 return {delay:Math.max(700,...selected.map(g=>g.delay||0)),allows(u){const target=u.pathname+u.search,matching=selected.flatMap(g=>g.rules).filter(r=>{const p=r.path;const re='^'+p.replace(/[-/\\^+?.()|[\]{}]/g,'\\$&').replace(/\*/g,'.*').replace(/\\\$$/,'$');try{return new RegExp(re).test(target)}catch{return false}}).sort((a,b)=>b.path.length-a.path.length||Number(b.allow)-Number(a.allow));return !matching.length||matching[0].allow}}
}
async function bodyText(response,max=MAX_BYTES){
 const type=response.headers.get('content-type')||'';if(!/text\/|application\/xhtml\+xml/i.test(type))throw Error('non-html');
 if(Number(response.headers.get('content-length'))>max)throw Error('too large');
 const chunks=[];let size=0;const reader=response.body.getReader();
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('too large');chunks.push(Buffer.from(value))}}finally{await reader.cancel().catch(()=>{})}
 const bytes=Buffer.concat(chunks),charset=type.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1]||bytes.subarray(0,4096).toString('latin1').match(/charset\s*=\s*["']?([\w-]+)/i)?.[1]||'utf-8';
 try{return new TextDecoder(charset).decode(bytes)}catch{return bytes.toString('utf8')}
}
function createScanner({fetcher=global.fetch,clock=Date.now,deadlineMs=DEADLINE,delayMs=700}={}){
 const robots=new Map(),blocked=new Map();let inFlight=null,cached=null;
 async function scan(seed){
  const started=clock(),end=started+deadlineMs,observed=new Map(),added=new Map(),checkedPages=new Set(),failedPages=new Set(),attempts=new Set(),known=[...seed.items];
  const sourceGroups=new Map();for(const p of known){const u=p.sourceUrl||p.url;if(!allowed(u))continue;const h=new URL(u).hostname;if(!sourceGroups.has(h))sourceGroups.set(h,[]);sourceGroups.get(h).push(p)}
  async function request(url,max=MAX_BYTES,robot=false){
   if(!allowed(url)||clock()>=end)throw Error('not allowed or timeout');
   const c=new AbortController(),timer=setTimeout(()=>c.abort(),Math.max(1,Math.min(4500,end-clock())));
   try{const r=await fetcher(url,{signal:c.signal,redirect:'manual',headers:{'User-Agent':UA,'Accept':robot?'text/plain':'text/html,application/xhtml+xml','Cache-Control':'no-cache'}});
    if(r.status===404&&robot&&!r.headers.get('location'))return null;
    if([403,429,503].includes(r.status)){blocked.set(new URL(url).hostname,clock()+30*60_000);throw Error('access unavailable')}
    if(!r.ok)throw Error('HTTP '+r.status);
    if(!robot&&/text\/plain/i.test(r.headers.get('content-type')||''))throw Error('not HTML');
    const t=await bodyText(r,max);
    if(!robot&&/Hello WaitingRoom|ただいまサイトが混み合っております|cf-chl-|captcha challenge|Access Denied/i.test(t.slice(0,30000))){blocked.set(new URL(url).hostname,clock()+30*60_000);throw Error('waiting room or denial')}
    return t
   }finally{clearTimeout(timer)}
  }
  async function policy(origin,host){
   if(robots.has(host)&&robots.get(host).until>clock())return robots.get(host).value;
   try{const t=await request(origin+'/robots.txt',300000,true);const value=t===null?robotsPolicy(''):robotsPolicy(t);robots.set(host,{until:clock()+3600000,value});return value}catch{robots.set(host,{until:clock()+300000,value:null});return null}
  }
  function add(p,obs,sourceUrl,config=null,os=null){
   if(!obs||obs.state==='conflict'){if(obs)observed.set(p.id,{state:'conflict'});return}
   const at=new Date(clock()).toISOString(),prev=observed.get(p.id);
   // Conflicts between listing and detail are not treated as in stock.
   if(prev&&(prev.state!==obs.state||prev.price!==obs.price)&&prev.state!=='conflict'){observed.set(p.id,{state:'conflict'});return}
   if(prev?.state==='conflict')return;
   const combinedOS=prev?.os&&os?prev.os==='未確認'||os==='未確認'?'未確認':parseOS(prev.os+' '+os):os||prev?.os||null;
   observed.set(p.id,{...obs,at,sourceUrl,config:config||prev?.config||null,os:combinedOS,osSourceUrl:os?sourceUrl:prev?.osSourceUrl,osCheckedAt:os?at:prev?.osCheckedAt});
  }
  async function hostScan([host,ps]){
   const first=new URL(ps[0].sourceUrl||ps[0].url),pol=await policy(first.origin,host);if(!pol||blocked.get(host)>clock())return;
   let last=0;
   const initial=[...new Set(ps.map(p=>urlKey(p.sourceUrl||p.url)))];
   const direct=[...new Set(ps.filter(p=>p.linkType==='product').map(p=>urlKey(p.url)))];
   // New products are read directly from the store's own listing links (first 3, after list pages).
   const discoveries=new Set(),read=new Set();
   async function visit(url,isListing){
    if(read.has(url)||!allowed(url)||new URL(url).hostname!==host||blocked.get(host)>clock()||!pol.allows(new URL(url))||clock()>=end)return;
    const wait=Math.max(0,last+Math.max(delayMs,pol.delay)-clock());if(clock()+wait>=end)return;if(wait)await new Promise(r=>setTimeout(r,wait));if(clock()>=end)return;
    read.add(url);attempts.add(url);last=clock();
    let html;try{html=await request(url);checkedPages.add(url)}catch{failedPages.add(url);return}
    const ld=ldProducts(html),pageKnown=ps.filter(p=>urlKey(p.url)===url||isListing&&urlKey(p.sourceUrl||p.url)===url);
    for(const product of ld){
     const obs=observeOffer(product);if(!obs)continue;
     let productHref='';try{if(typeof product.url==='string')productHref=urlKey(new URL(product.url,url).href)}catch{}
     const matches=pageKnown.filter(p=>productIdentity(product,p)&&(!product.url||productHref===urlKey(p.url)||p.linkType==='list'));
     const configText=[product.name,product.description,JSON.stringify(product.additionalProperty||[])].join(' ');
     if(matches.length===1){add(matches[0],obs,url,parseConfig(configText),parseOS(configText));continue}
     if(matches.length>1||obs.state!=='in_stock')continue;
     // For new products use a specific product URL, verified complete specs and clear condition.
     const target=productUrl(productHref||(!isListing?url:''),url);
     const cfg=parseConfig(configText),condition=productCondition(product);
     if(target&&cfg&&condition&&product.name&&!ps.some(p=>urlKey(p.url)===target||productIdentity(product,p))){
      const id='catalog:live:'+crypto.createHash('sha256').update(target+norm(product.name)).digest('hex').slice(0,24);
      const p={id,name:clean(product.name).slice(0,180),store:ps[0].store,url:target,sourceUrl:url,linkType:'product',condition,tax:'掲載価格・税込/送料要確認',description:'公式掲載の新規構成',...cfg};added.set(id,p);add(p,obs,url,cfg,parseOS(configText))
     }
    }
    const cards=scopedCards(htmlTree(html),pageKnown,url);
    for(const p of pageKnown){const o=cards.observations.get(p.id);if(o)add(p,o,url,parseConfig(o.text||''),parseOS(o.text||''))}
    if(isListing)for(const href of cards.links)if(!direct.includes(href)&&!initial.includes(href)&&discoveries.size<3)discoveries.add(href);
    // New listing cards can be used only if price, stock and all specs are present in the same scope.
    for(const d of cards.discovered){if(!isListing||direct.includes(d.url)||initial.includes(d.url)||ps.some(p=>nameMatches(d.name,p.name))||/中古|整備済/i.test(d.text))continue;const cfg=parseConfig(d.text);if(!cfg||!/新品/.test(d.text))continue;const id='catalog:live:'+crypto.createHash('sha256').update(d.url+norm(d.name)).digest('hex').slice(0,24);if(added.size>=100)break;const p={id,name:clean(d.name).slice(0,180),store:ps[0].store,url:d.url,sourceUrl:url,linkType:'product',condition:'新品',tax:'税込・送料別途確認',description:'公式掲載の新規構成',...cfg};added.set(id,p);add(p,d.obs,url,cfg,parseOS(d.text))}
   }
   for(const url of initial)await visit(url,true);
   for(const url of discoveries)await visit(url,false);
   for(const url of direct)if(!ps.filter(p=>urlKey(p.url)===url).every(p=>observed.has(p.id)))await visit(url,false);
  }
  // Independent hosts can run in parallel; each host is sequential and obeys its crawl delay.
  await Promise.allSettled([...sourceGroups].map(hostScan));
  const checkedAt=new Date(clock()).toISOString(),items=[],unavailable=[];
  for(const p of [...known,...added.values()]){
   const o=observed.get(p.id);
   if(o?.state==='unavailable'){unavailable.push({id:p.id,checkedAt:o.at,stock:'販売終了・在庫なし等（販売ページ確認）'});continue}
   if(o&&['in_stock','orderable'].includes(o.state)&&o.price){
    items.push({...p,...(o.config||{}),...(o.os?{os:o.os,osSourceUrl:o.osSourceUrl,osCheckedAt:o.osCheckedAt}:{}),osVerified:!!o.os&&o.os!=='未確認',price:o.price,tax:o.evidence?.includes('税込')?'税込・送料別途確認':'掲載価格・税込/送料要確認',checkedAt:day(Date.parse(o.at)),liveCheckedAt:o.at,liveState:o.state,stock:o.state==='in_stock'?'在庫あり（販売ページ表示）':'注文受付中（受注生産・納期要確認）',priceNote:'',liveSourceUrl:o.sourceUrl,liveEvidence:o.evidence,specsVerified:!!o.config});
   }else if(!added.has(p.id)){items.push({...p,liveState:'unknown',stock:'現在の在庫・価格未確認',priceNote:'（以前の掲載価格）'})}
  }
  const verified=items.filter(p=>p.liveState==='in_stock'||p.liveState==='orderable').length;
  return {schemaVersion:1,kind:'live-stock-v1',updatedAt:seed.updatedAt,checkedAt,items,unavailable,stats:{verified,unknown:items.length-verified,excluded:unavailable.length,discovered:items.filter(p=>p.id.startsWith('catalog:live:')).length,pages:checkedPages.size,failed:failedPages.size,attempted:attempts.size,stores:sourceGroups.size}};
 }
 return {async get(seed){if(cached&&clock()-Date.parse(cached.checkedAt)<TTL)return cached;if(!inFlight){inFlight=scan(seed).then(r=>(cached=r)).finally(()=>inFlight=null)}return inFlight}};
}
function registerLiveStock(app,{scanner=createScanner(),catalogPath=CATALOG}={}){
 app.get('/pc-compare/live-stock',async(req,res)=>{
  res.set('Cache-Control','no-store, max-age=0');
  try{const seed=JSON.parse(fs.readFileSync(catalogPath,'utf8'));res.json(await scanner.get(seed))}catch(e){console.error('PC stock check:',e.message);res.status(503).json({kind:'live-stock-error',message:'販売情報の取得に失敗しました'})}
 });
}
module.exports={registerLiveStock,createScanner,robotsPolicy,ldProducts,observeOffer,scopedCards,htmlTree,parseConfig,parseOS,cardObservation,productUrl};
