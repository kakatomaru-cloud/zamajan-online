(() => {
'use strict';
const $=id=>document.getElementById(id),key='zj-pc-compare-v1';
const fields=['game','budget','type','gpu','cpu','ram','ssd','resolution','condition','free'];
const defaults={game:'',budget:'',type:'',gpu:'',cpu:'',ram:'',ssd:'',resolution:'',condition:'new',free:''};
const initial='こんにちは、PC博士じゃ！遊びたいゲームや予算を教えてくれれば、PC選びをお手伝いするぞ。';
const load=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
const saved=load();let criteria={...defaults,...saved.criteria},logs=Array.isArray(saved.logs)?saved.logs.slice(-50):[{role:'ai',text:initial}];
let autoGuide=saved.autoGuide!==false;
if(logs[0]?.role==='ai')logs[0].text=initial;
let manual=Array.isArray(saved.manual)?saved.manual:[],offers=Array.isArray(saved.snapshots)?saved.snapshots.map(p=>({...p,source:'Yahoo!ショッピング（保存候補）',stock:'取得時在庫あり・現在は未確認'})):[],selected=Array.isArray(saved.selected)?saved.selected.slice(0,5):[],checkedAt='',clientId='',configured=false,serverAvailable=false,searching=false,requestId=0,controller=null;
const str=x=>String(x??''),n=x=>Number(x)||0,normalize=x=>str(x).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
const money=x=>n(x)>0?new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY',maximumFractionDigits:0}).format(x):'未確認';
const capacity=x=>n(x)>0?(n(x)>=1000?n(x)/1000+' TB':n(x)+' GB'):'未確認';
const save=()=>{try{localStorage.setItem(key,JSON.stringify({criteria,logs,manual,selected,autoGuide,snapshots:offers.filter(p=>selected.includes(p.id))}))}catch{}};
const node=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
const safeUrl=x=>{try{const u=new URL(x);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const link=(text,url)=>{const a=node('a','',text);a.href=safeUrl(url)||'#';a.target='_blank';a.rel='noopener noreferrer';return a};
function readFields(){for(const f of fields)criteria[f]=$(f).value;autoGuide=$('autoGuide').checked;save()}
function writeFields(){for(const f of fields)$(f).value=str(criteria[f]);$('autoGuide').checked=autoGuide;refreshConditions()}
function chat(role,text){logs.push({role,text});logs=logs.slice(-50);renderChat();save()}
function renderChat(){$('chat').replaceChildren(...logs.map(x=>node('div','msg '+(x.role==='user'?'user':'ai'),str(x.text))));$('chat').scrollTop=$('chat').scrollHeight}
function pushFree(value){value=value.trim().slice(0,160);if(value&&!normalize(criteria.free).includes(normalize(value)))criteria.free=(criteria.free+' '+value).trim().slice(0,160)}
function getGuide(game=criteria.game){
 const t=normalize(game+' '+criteria.free);
 if(/ワイルズ|wilds|モンハン/.test(t))return {name:'モンスターハンター系',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'重い3Dゲーム向けの余裕を持った構成例。画質・解像度・フレーム生成設定で負荷が大きく変わります。'};
 if(/ff14|ffxiv|ファイナルファンタジー14|ファイナルファンタジーxiv/.test(t))return {name:'FF14',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'高画質やWQHDを意識した構成例。ベンチスコア3万などの目標は同じ解像度・設定の実測結果を確認してください。'};
 if(/スト6|スト６|sf6|streetfighter6|ストリートファイター6/.test(t))return {name:'ストリートファイター6',gpu:'RTX 5060',cpu:'Ryzen 5',ram:'16',ssd:'1000',desc:'対戦時の安定性を重視した構成例。対戦時の設定や実機ベンチマーク、ネット環境も確認してください。'};
 if(/配信|動画編集/.test(t))return {name:'配信・動画編集',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'ゲームと同時利用を想定した構成例。配信ソフトや編集素材によって必要性能が変わります。'};
 if(game.trim())return {name:game,gpu:'',cpu:'',ram:'32',ssd:'1000',desc:'ゲームにより必要性能が違います。公式動作環境と実機比較を確認し、希望GPU・CPU・予算で絞り込んでください。'};
 return {name:'',gpu:'',cpu:'',ram:'',ssd:'',desc:'遊びたいゲームを入力すると、対応する場合は構成の目安を提案します。'};
}
function guideText(){const g=getGuide();return (g.name?g.name+'向け：'+[g.gpu,g.cpu,g.ram&&g.ram+'GB',g.ssd&&capacity(g.ssd)].filter(Boolean).join(' / ')+'。':'')+g.desc+' ※性能分類は参考です。'}
function summary(){return [criteria.game&&'用途 '+criteria.game,criteria.budget&&money(criteria.budget)+' 以下',criteria.type==='desktop'?'デスクトップ':criteria.type==='laptop'?'ノート':null,criteria.gpu,criteria.cpu,criteria.ram&&'メモリ '+criteria.ram+'GB以上',criteria.ssd&&'SSD '+capacity(criteria.ssd)+'以上',criteria.resolution,criteria.condition==='new'?'新品':criteria.condition==='used'?'中古':'新品・中古',criteria.free&&'条件 '+criteria.free].filter(Boolean)}
function queryString(){const g=getGuide();const gaming=!!(criteria.game||criteria.gpu);const type=criteria.type==='laptop'?(gaming?'ゲーミングノートPC':'ノートパソコン'):criteria.type==='desktop'?(gaming?'ゲーミング デスクトップPC':'デスクトップパソコン'):(gaming?'ゲーミングPC':'パソコン');return [type,criteria.gpu||(autoGuide?g.gpu:''),criteria.cpu,criteria.free].filter(Boolean).join(' ').slice(0,160)}
function refreshConditions(){
 $('guide').textContent=guideText();const pills=summary();const g=getGuide();if(autoGuide&&!criteria.gpu&&g.gpu)pills.push('GPUの目安 '+g.gpu);$('queryArea').replaceChildren(...pills.map(x=>node('span','query-pill',x)));
 const q=queryString();const manualQuery=[q,criteria.ram&&criteria.ram+'GB',criteria.ssd&&capacity(criteria.ssd),criteria.condition==='used'?'中古':criteria.condition==='new'?'新品':'',criteria.budget&&criteria.budget+'円以下'].filter(Boolean).join(' ');
 $('links').replaceChildren(link('Yahoo!ショッピング','https://shopping.yahoo.co.jp/search?p='+encodeURIComponent(q)+(criteria.budget?'&price_to='+encodeURIComponent(criteria.budget):'')),link('楽天市場','https://search.rakuten.co.jp/search/mall/'+encodeURIComponent(q)+'/'),link('価格.com / BTO','https://www.google.com/search?q='+encodeURIComponent('価格.com BTO '+manualQuery)),link('BTOメーカー','https://www.google.com/search?q='+encodeURIComponent(manualQuery+' (ドスパラ OR マウスコンピューター OR パソコン工房)')));renderResults();renderComparison();save()
}
function takeMessage(raw,autoSearch=true){
 readFields();const t=raw.normalize('NFKC').trim(),before=JSON.stringify(criteria);chat('user',raw);
 const games=[[/FF14|FFXIV|ファイナルファンタジー\s*(?:14|XIV)/i,'FF14'],[/スト(?:リートファイター)?\s*6|street fighter\s*6|SF6/i,'スト6'],[/モンハン(?:ワイルズ)?|monster hunter wilds/i,'モンハンワイルズ'],[/Apex(?: Legends)?|エーペックス/i,'Apex Legends'],[/VALORANT|ヴァロラント/i,'VALORANT'],[/マイクラ|Minecraft/i,'Minecraft'],[/フォートナイト|Fortnite/i,'Fortnite'],[/Cyberpunk\s*2077|サイバーパンク/i,'Cyberpunk 2077']];
 const found=games.filter(([re])=>re.test(t)).map(([,name])=>name);if(found.length)criteria.game=[...new Set([...criteria.game.split(/[、,]/).map(x=>x.trim()).filter(Boolean),...found])].join('、');
 const gameClause=t.match(/(?:ゲーム|用途)\s*[:：=]\s*([^、。\n]+)/i)||t.match(/([^、。\n]{2,45}?)(?:を遊びたい|をプレイしたい|で遊びたい)/);if(gameClause&&!found.length)criteria.game=gameClause[1].trim();
 const budget=t.match(/(\d+(?:\.\d+)?)\s*万\s*(?:円)?/)||t.match(/(\d[\d,]{3,})\s*円/);if(budget){criteria.budget=String(Math.round(Number(budget[1].replace(/,/g,''))*(budget[0].includes('万')?10000:1)))}
 if(/予算(?:指定|上限)?(?:なし|解除)|予算は気にしない/.test(t))criteria.budget='';
 const gpu=t.match(/(?:GeForce\s*)?(RTX|GTX)\s*[- ]?(\d{4})(?:\s*(Ti)(?:\s*(SUPER))?|\s*(SUPER))?/i)||t.match(/(?:Radeon\s*)?(RX)\s*[- ]?(\d{4})(?:\s*(XTX|XT))?/i)||t.match(/(Arc)\s*([AB]\d{3})/i);if(gpu)criteria.gpu=[gpu[1].toUpperCase(),gpu[2],gpu[3]&&(/ti/i.test(gpu[3])?'Ti':gpu[3].toUpperCase()),gpu[4]||gpu[5]].filter(Boolean).join(' ');
 if(/(?:グラボ|GPU)(?:は|の指定)?(?:指定なし|おまかせ|解除)/i.test(t)){criteria.gpu='';autoGuide=false;}
 const cpu=t.match(/(?:AMD\s*)?Ryzen\s*[3579](?:\s*\d{4}[A-Z0-9]*)?/i)||t.match(/(?:Intel\s*)?Core\s*(?:Ultra\s*[579]|i[3579])(?:\s*[- ]?\d{3,5}[A-Z0-9]*)?/i)||t.match(/\bi[3579]\s*[- ]?\d{0,5}[A-Z0-9]*/i);if(cpu)criteria.cpu=cpu[0].replace(/^AMD\s*|^Intel\s*/i,'').replace(/\s+/g,' ').trim();
 if(/CPU(?:は|の指定)?(?:指定なし|おまかせ|解除)/i.test(t))criteria.cpu='';
 let ram=t.match(/(?:メモリ|RAM)\s*(?:は|:|=)?\s*(16|32|64|128)\s*(?:GB)?/i)||t.match(/\b(16|32|64|128)\s*GB\s*(?:メモリ|RAM)/i);if(ram)criteria.ram=ram[1];
 let ssd=t.match(/(?:SSD|ストレージ)\s*(?:は|:|=)?\s*(\d+(?:\.\d+)?)\s*(TB|GB)/i)||t.match(/(\d+(?:\.\d+)?)\s*(TB|GB)\s*SSD/i);if(ssd){const c=Number(ssd[1])*(ssd[2].toUpperCase()==='TB'?1000:1);criteria.ssd=String([500,1000,2000,4000].find(x=>x>=c)||4000)}
 if(/ノート|ラップトップ/.test(t))criteria.type='laptop';if(/デスクトップ|タワー/.test(t))criteria.type='desktop';
 if(/新品/.test(t))criteria.condition='new';if(/中古/.test(t))criteria.condition=/中古でも|新品.*中古|中古も|どちらでも/.test(t)?'':'used';
 if(/4k/i.test(t))criteria.resolution='4K';else if(/wqhd|1440p/i.test(t))criteria.resolution='WQHD';else if(/フルHD|1080p|FHD/i.test(t))criteria.resolution='フルHD';
 const free=t.match(/(?:条件|キーワード|希望)\s*[:：=]\s*(.+)/i);if(free)pushFree(free[1]);
 const extra=[[/静音/,'静音'],[/小型|コンパクト/,'小型'],[/白(?:色|い|ケース)?/,'白'],[/黒(?:色|い|ケース)/,'黒'],[/Windows\s*11/i,'Windows 11'],[/光らない/,'非RGB'],[/配信/,'配信'],[/動画編集/,'動画編集'],[/ドスパラ/,'ドスパラ'],[/マウスコンピューター|G-Tune/i,'マウスコンピューター'],[/パソコン工房/,'パソコン工房'],[/OMEN/i,'OMEN']];
 for(const [re,word] of extra)if(re.test(t))pushFree(word);
 if(/(?:フリー条件|追加条件|キーワード)(?:を)?(?:クリア|解除|なし)/.test(t))criteria.free='';
 const changed=before!==JSON.stringify(criteria);
 if(!changed&&!/検索|比較|候補|おすすめ|どれ|選ぶ|提案|教えて|性能/.test(t)){pushFree(t);}
 writeFields();
 let answer='希望条件を整理したぞ！';
 const g=getGuide();
 if(g.gpu&&!criteria.gpu&&autoGuide)answer+=' '+g.name+'なら '+g.gpu+' を目安に探せます。';
 if(!criteria.game&&!criteria.gpu&&!criteria.cpu)answer+=' 遊びたいゲームは何ですか？';
 else if(!criteria.budget)answer+=' 予算も教えてください。';
 else answer+=autoSearch?' このまま「PCを探す」を押せばOKじゃ。':' この条件でPCを探すぞ。';
 chat('ai',answer);
 if(autoSearch&&/検索して|候補を(?:出|表示|検索)|比較して/.test(t))search();
}
function parseSpecs(text){
 const t=str(text).normalize('NFKC');
 const gpu=t.match(/(?:GeForce\s*)?(RTX|GTX)\s*[- ]?(\d{4})(?:\s*(Ti)(?:\s*(SUPER))?|\s*(SUPER))?/i)||t.match(/(?:Radeon\s*)?(RX)\s*[- ]?(\d{4})(?:\s*(XTX|XT))?/i)||t.match(/(Arc)\s*([AB]\d{3})/i);
 const cpu=t.match(/(?:AMD\s*)?Ryzen\s*[3579](?:\s*\d{4}[A-Z0-9]*)?/i)||t.match(/(?:Intel\s*)?Core\s*(?:Ultra\s*[579]|i[3579])(?:\s*[- ]?\d{3,5}[A-Z0-9]*)?/i)||t.match(/\bi[3579][- ]\d{4,5}[A-Z0-9]*/i);
 const ram=t.match(/(?:メモリ|RAM|DDR[345])\s*(?:容量)?\s*[:：=]?\s*(\d{1,3})\s*GB/i)||t.match(/\b(\d{1,3})\s*GB\s*(?:メモリ|RAM|DDR[345])/i)||t.match(/(?:^|[\/／,、 ])(16|32|64|128)\s*GB(?:[\/／,、 ]|$)/i);
 const ssd=t.match(/(?:SSD|NVMe)\s*(?:容量)?\s*[:：=]?\s*(\d+(?:\.\d+)?)\s*(TB|GB)/i)||t.match(/(\d+(?:\.\d+)?)\s*(TB|GB)\s*(?:SSD|NVMe)/i);
 return {gpu:gpu?[gpu[1].toUpperCase(),gpu[2],gpu[3]&&(/ti/i.test(gpu[3])?'Ti':gpu[3].toUpperCase()),gpu[4]||gpu[5]].filter(Boolean).join(' '):'',cpu:cpu?cpu[0].replace(/^AMD\s*|^Intel\s*/i,'').trim():'',ram:ram?Number(ram[1]):0,ssd:ssd?Number(ssd[1])*(ssd[2].toUpperCase()==='TB'?1000:1):0};
}
function assess(p){
 const checks=[];
 const eq=(label,want,actual)=>{if(!want)return;checks.push({label,status:!actual?'unknown':normalize(actual).includes(normalize(want))?'match':'miss'})};
 const min=(label,want,actual)=>{if(!want)return;checks.push({label,status:!n(actual)?'unknown':n(actual)>=n(want)?'match':'miss'})};
 if(criteria.budget)checks.push({label:'予算',status:!p.price?'unknown':p.price<=n(criteria.budget)?'match':'miss'});
 eq('GPU',criteria.gpu,p.gpu);eq('CPU',criteria.cpu,p.cpu);min('メモリ',criteria.ram,p.ram);min('SSD',criteria.ssd,p.ssd);
 if(criteria.condition)checks.push({label:'商品状態',status:!p.condition||p.condition==='未確認'?'unknown':p.condition===(criteria.condition==='new'?'新品':'中古')?'match':'miss'});
 if(criteria.type){const t=normalize(p.name+' '+p.description),type=/ノート|laptop|notebook|ラップトップ/.test(t)?'laptop':/デスクトップ|desktop|タワー|ミドルタワー/.test(t)?'desktop':'';checks.push({label:'PC種類',status:!type?'unknown':type===criteria.type?'match':'miss'})}
 if(criteria.free)checks.push({label:'フリー条件',status:criteria.free.split(/[\s、,]+/).filter(Boolean).every(x=>normalize(p.name+' '+p.description+' '+p.store).includes(normalize(x)))?'match':'unknown'});
 return {score:checks.reduce((s,c)=>s+(c.status==='match'?2:c.status==='miss'?-3:0),0),checks};
}
function productList(){
 const list=[...offers,...manual];const seen=new Set();return list.filter(p=>p&&p.id&&!seen.has(p.id)&&seen.add(p.id));
}
function spec(label,value){const d=node('div','spec');d.append(node('small','',label),node('b','',value||'未確認'));return d}
function renderResults(){
 const sort=$('sort').value,filter=$('filter').value;const list=productList().filter(p=>{const checks=assess(p).checks;return filter==='verified'?checks.length>0&&checks.every(x=>x.status==='match'):filter==='noMiss'?!checks.some(x=>x.status==='miss'):true}).sort((a,b)=>sort==='price'?(a.price||Infinity)-(b.price||Infinity):sort==='high'?(b.price||0)-(a.price||0):assess(b).score-assess(a).score||(a.price||Infinity)-(b.price||Infinity));
 const target=$('results');target.replaceChildren();$('resultTools').hidden=productList().length===0; if(!list.length){if(productList().length)target.append(node('div','empty','この表示条件に一致する候補がありません。'));return}
 for(const p of list){const card=node('article','candidate'+(selected.includes(p.id)?' selected':'')),top=node('div','product-top'),imgUrl=safeUrl(p.image);
 if(imgUrl){const img=node('img','product-photo');img.src=imgUrl;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.replaceWith(node('div','product-icon','▣'));top.append(img)}else top.append(node('div','product-icon','▣'));
 const name=node('div');name.append(node('h3','',p.name),node('div','store',p.store||'販売店未確認'));top.append(name);card.append(top,node('div','price',money(p.price)));
 const specs=node('div','specs');specs.append(spec('GPU',p.gpu),spec('CPU',p.cpu),spec('メモリ',p.ram?p.ram+' GB':'未確認'),spec('SSD',capacity(p.ssd)));card.append(specs);
 const {checks}=assess(p);const line=checks.map(x=>x.label+({match:' ✓',miss:' ×',unknown:' ?'}[x.status])).join(' / ');card.append(node('div','match'+(checks.some(x=>x.status==='miss')?' mismatch':''),line||'希望条件を指定すると一致度を確認できます。'));
 card.append(node('div','stock',p.stock||'在庫未確認'),node('div','source',[p.source,p.condition,p.tax,p.checkedAt&&'取得 '+new Date(p.checkedAt).toLocaleString('ja-JP')].filter(Boolean).join(' · ')));
 const actions=node('div','actions'),toggle=node('button','',selected.includes(p.id)?'✓ 比較中':'＋ 比較');toggle.type='button';toggle.setAttribute('aria-pressed',String(selected.includes(p.id)));toggle.onclick=()=>toggleSelection(p);actions.append(toggle);if(safeUrl(p.url))actions.append(link('販売ページ',p.url));
 if(p.source==='手動登録'||str(p.source).includes('以前の検索')){const del=node('button','','削除');del.type='button';del.onclick=()=>{manual=manual.filter(x=>x.id!==p.id);selected=selected.filter(x=>x!==p.id);renderResults();renderComparison();save()};actions.append(del)}
 card.append(actions);target.append(card);
 }
}
function toggleSelection(p){if(selected.includes(p.id))selected=selected.filter(id=>id!==p.id);else{if(selected.length>=5){$('notice').textContent='比較候補は5件までです。先に選択を解除してください。';return}selected.push(p.id)}renderResults();renderComparison();save()}
function renderComparison(){
 const list=selected.map(id=>productList().find(p=>p.id===id)).filter(Boolean),wrap=$('comparison');$('selectedCount').textContent=list.length+'/5件';$('comparePanel').hidden=list.length===0;wrap.replaceChildren();if(!list.length)return
 const table=node('table','compare-table'),head=node('thead'),hr=node('tr');hr.append(node('th','','比較項目'));for(const p of list){const th=node('th','',p.name),b=node('button','plain','外す');b.type='button';b.onclick=()=>toggleSelection(p);th.append(node('br'),b);hr.append(th)}head.append(hr);table.append(head);
 const lowest=Math.min(...list.map(p=>p.price||Infinity));const body=node('tbody');
 const rows=[['価格',p=>money(p.price),p=>p.price&&p.price===lowest],['CPU',p=>p.cpu||'未確認'],['GPU',p=>p.gpu||'未確認'],['メモリ',p=>p.ram?p.ram+' GB':'未確認'],['SSD',p=>capacity(p.ssd)],['販売店',p=>p.store||'未確認'],['状態 / 在庫',p=>[p.condition,p.stock].filter(Boolean).join(' / ')||'未確認'],['希望条件',p=>assess(p).checks.map(c=>c.label+({match:' ✓',miss:' ×',unknown:' ?'}[c.status])).join(' / ')||'指定なし'],['取得元',p=>p.source||'未確認'],['販売ページ',p=>p.url?'販売ページを確認':'未登録']];
 for(const [label,fn,best] of rows){const tr=node('tr');tr.append(node('th','',label));for(const p of list){const td=node('td',best?.(p)?'best':'');if(label==='販売ページ'&&safeUrl(p.url))td.append(link('商品を見る',p.url));else td.textContent=fn(p);tr.append(td)}body.append(tr)}table.append(body);wrap.append(table)
}
function providerStatus(active,txt){$('provider').textContent=txt;$('provider').classList.toggle('ok',active)}
async function status(){try{const response=await fetch('/api/pc-compare/status',{cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();serverAvailable=true;configured=!!data.configured;providerStatus(configured,configured?'自動検索：接続済':'自動検索：未設定')}catch{serverAvailable=false;providerStatus(false,'販売サイト検索モード');$('clientId').disabled=true;$('setClient').disabled=true;$('clientMsg').textContent='静的テスト版ではClient ID設定・自動検索を利用できません。販売サイト検索・手動比較は利用できます。';}}
async function search(){
 readFields();$('shopArea').hidden=false;if(!serverAvailable||(!configured&&!clientId)){$('notice').textContent='自動検索は未接続です。下から販売サイトを選んで探せます。';$('resultMeta').textContent='';$('resultPanel').scrollIntoView?.({behavior:'smooth',block:'nearest'});return}if(searching)controller?.abort();const id=++requestId;controller=new AbortController();searching=true;$('search').disabled=true;$('search').textContent='検索中…';$('notice').textContent='販売情報を取得しています…';$('resultMeta').textContent='検索中';const q=queryString();
 const params=new URLSearchParams({q,budget:criteria.budget,condition:criteria.condition,type:criteria.type,sort:$('sort').value==='price'?'price':'match'});
 try{
 const response=await fetch('/api/pc-compare/search?'+params,{headers:clientId?{'X-PC-Compare-Client-ID':clientId}:{},cache:'no-store',signal:controller.signal});let data;try{data=await response.json()}catch{throw Error('自動販売検索はサーバー未接続です。販売サイトで直接探せます。')};if(!response.ok)throw Error(data.error||'販売情報の取得に失敗しました。');
 if(id!==requestId)return;checkedAt=data.checkedAt;
 const previous=offers;offers=(data.items||[]).filter(p=>p&&p.id&&p.name&&safeUrl(p.url)).map(p=>({...p,...parseSpecs(p.name+' '+p.description),id:'yahoo:'+p.id,checkedAt}));
 // Keep selected offers when moving to another search, but show their original retrieval date.
 for(const p of previous)if(selected.includes(p.id)&&!offers.some(x=>x.id===p.id)&&!manual.some(x=>x.id===p.id))manual.push({...p,source:'Yahoo!ショッピング（以前の検索）',stock:'取得時在庫あり・現在は未確認'});
 if(offers.length)providerStatus(true,'自動販売検索：取得成功');
 $('resultMeta').textContent=offers.length+'件のPC候補 / 取得 '+new Date(checkedAt).toLocaleString('ja-JP');
 $('notice').textContent=offers.length?'気になるPCの「＋ 比較」を押してください。':'候補が見つかりませんでした。条件を変えるか、下の販売サイトから探せます。';
 }catch(e){if(id!==requestId||e.name==='AbortError')return;$('notice').textContent='自動検索できませんでした。下の販売サイトから探せます。';$('resultMeta').textContent='接続エラー';$('clientMsg').textContent=e.message||'販売情報を取得できませんでした。';}
 finally{if(id===requestId){searching=false;$('search').disabled=false;$('search').textContent='PCを探す';renderResults();renderComparison();save();$('resultPanel').scrollIntoView?.({behavior:'smooth',block:'nearest'})}}
}
$('chatForm').addEventListener('submit',e=>{e.preventDefault();const t=$('message').value.trim();if(t){$('message').value='';takeMessage(t)}});
$('search').onclick=()=>{const t=$('message').value.trim();if(t){$('message').value='';takeMessage(t,false)}search()};
document.querySelectorAll('[data-chat]').forEach(b=>b.onclick=()=>takeMessage(b.dataset.chat));
$('criteria').addEventListener('input',()=>{readFields();refreshConditions()});$('criteria').addEventListener('submit',e=>{e.preventDefault();search()});
$('applyGuide').onclick=()=>{const g=getGuide();for(const f of ['gpu','cpu','ram','ssd'])if(!criteria[f]&&g[f])criteria[f]=g[f];writeFields();chat('ai','空欄に構成の目安を反映しました。すでに指定した条件はそのままです。')};
$('sort').onchange=renderResults;$('filter').onchange=renderResults;
$('reset').onclick=()=>{if(!confirm('相談と検索条件を初期化しますか？保存した比較候補は残ります。'))return;criteria={...defaults};autoGuide=true;logs=[{role:'ai',text:initial}];$('message').value='';$('shopArea').hidden=true;$('notice').textContent='上の「PCを探す」を押してください。';$('resultMeta').textContent='';writeFields();renderChat();save()};
$('clearSelected').onclick=()=>{selected=[];renderResults();renderComparison();save()};
$('setClient').onclick=()=>{if(!serverAvailable)return;const value=$('clientId').value.trim();$('clientId').value='';if(!value){clientId='';$('clientMsg').textContent='Client IDを解除しました。';if(!configured)providerStatus(false,'自動販売検索：未設定');return}if(!/^[a-zA-Z0-9._-]{10,200}$/.test(value)){$('clientMsg').textContent='Client IDの形式を確認してください。';return}clientId=value;$('clientMsg').textContent='このページでClient IDを使用します。検索時に接続を確認します。';providerStatus(false,'Client ID設定済・接続未確認')};
$('manualForm').onsubmit=e=>{e.preventDefault();const name=$('mName').value.trim(),url=$('mUrl').value.trim();if(!name||url&&!safeUrl(url))return;
 const id='manual:'+Date.now()+':'+Math.random().toString(36).slice(2,8);manual.push({id,name,url,price:n($('mPrice').value),store:$('mStore').value.trim(),gpu:$('mGpu').value.trim(),cpu:$('mCpu').value.trim(),ram:n($('mRam').value),ssd:n($('mSsd').value),stock:'在庫未確認',condition:'未確認',source:'手動登録',description:''});if(selected.length<5)selected.push(id);e.target.reset();renderResults();renderComparison();save();$('notice').textContent='手動候補を追加しました。販売価格・在庫は元の商品ページで確認してください。'};
writeFields();renderChat();status();
})();
