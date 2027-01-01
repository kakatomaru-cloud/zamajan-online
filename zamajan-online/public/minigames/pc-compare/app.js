(() => {
'use strict';
const $=id=>document.getElementById(id),key='zj-pc-compare-v1';
const fields=['game','budget','type','gpu','cpu','ram','ssd','resolution','condition','free'];
const defaults={game:'',budget:'',type:'',gpu:'',cpu:'',ram:'',ssd:'',resolution:'',condition:'new',free:'',quality:'',budgetMode:''};
const initial='フフン、ワシに任せておけ！\nどんなPCが欲しいんじゃ？';
const load=()=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
const saved=load();let criteria={...defaults,...saved.criteria},logs=Array.isArray(saved.logs)?saved.logs.slice(-50):[{role:'ai',text:initial}];
let autoGuide=saved.autoGuide!==false;
if(logs[0]?.role==='ai')logs[0].text=initial;
let manual=Array.isArray(saved.manual)?saved.manual:[],offers=Array.isArray(saved.snapshots)?saved.snapshots.map(p=>({...p,source:'保存した候補（以前の掲載）',stock:'現在の掲載・在庫は未確認',liveState:'unknown',liveCheckedAt:null,priceNote:'（以前の掲載価格）'})):[],selected=Array.isArray(saved.selected)?saved.selected.slice(0,5):[],checkedAt='',searching=false,requestId=0,controller=null,catalogTotal=0;
let liveMode=false,showUnverified=false,liveSummary=null,lastUnavailable=new Map(),refreshTimer=null;
let currentView='consult',demoMode=false,demoRestore=[],demoItems=[],catalogPool=[],makerFilter='',matchedIds=null;
const demoCriteria={...defaults,game:'FF14',budget:'250000',gpu:'RTX 5070',ram:'32'};
const str=x=>String(x??''),n=x=>Number(x)||0,normalize=x=>str(x).normalize('NFKC').toLowerCase().replace(/\s+/g,'');
// Display the edition only when it is recorded; a legacy Windows 11 description is version-only.
function osLabel(p){
 const raw=str(p.os??p.description).normalize('NFKC').replace(/[®™]/g,'').trim();
 const found=[...raw.matchAll(/(?:Windows|Win)\s*(11|10)\s*(Home|Pro(?:\s+for\s+Workstations)?|Enterprise|Education)?(?![a-z])/gi)];
 const versions=[...new Set(found.map(m=>m[1]))],editions=[...new Set(found.map(m=>(m[2]||'').toLowerCase()).filter(Boolean))];
 const none=/OS\s*(?:なし|無し|非搭載|未搭載)|(?:No OS|FreeDOS)/i.test(raw);
 if(versions.length===1&&!none){
  const names={home:'Home',pro:'Pro',enterprise:'Enterprise',education:'Education','pro for workstations':'Pro for Workstations'};
  return 'Win'+versions[0]+(editions.length===1&&names[editions[0]]?' '+names[editions[0]]:'（版未確認）');
 }
 if(versions.length||!raw)return '未確認';
 if(none)return 'OSなし';
 if(p.os&&/^(?:Ubuntu|Linux|macOS|ChromeOS)\b/i.test(raw))return raw.slice(0,50);
 return '未確認';
}

// Comparable desktop benchmarks, reviewed 2027-01-01. Tom's Hardware 2026 hierarchies.
// GPU: 1440p ultra native rasterization, RTX 5090 = 100; CPU: 17 games at 1080p, Ryzen 7 9850X3D = 100.
// Keep independent tests separate, and do not invent scores for a model/VRAM version absent from the source.
const GPU_RANK=[
 ['RTX 5090',100],['RTX 4090',85.7],['RTX 5080',76.7],['RX 7900 XTX',73.1],
 ['RTX 4080 Super',70.9],['RTX 4080',70.3],['RTX 5070 Ti',69.8],['RX 9070 XT',69.7],
 ['RX 7900 XT',64.6],['RTX 4070 Ti Super',62.1],['RX 9070',62.1],
 ['RTX 3090 Ti',59.7],['RTX 4070 Ti',58.6],['RTX 5070',57.6],
 ['RTX 3090',54.7],['RTX 4070 Super',54.5],['RX 6950 XT',53.5],['RTX 3080 Ti',53.3],['RX 9070 GRE',51.8],['RX 7800 XT',50.7],['RX 6900 XT',50.2],
 ['RTX 3080',49.0],['RX 6800 XT',47.6],['RTX 4070',46.5],
 ['RTX 5060 Ti 16GB',43.9],['RX 7700 XT',43.4],['RTX 5060 Ti 8GB',41.0],['RX 9060 XT 16GB',40.2],['RTX 3070 Ti',40.0],
 ['RX 9060 XT 8GB',37.3],['RTX 4060 Ti 16GB',36.2],['RTX 5060',35.8],['RTX 4060 Ti 8GB',35.2],
 ['RTX 3070',34.8],['RX 6750 XT',34.4],['RX 6700 XT',32.5],['RTX 3060 Ti',30.5],['RX 7600 XT',30.0],
 ['RTX 4060',28.4],['RX 7600',27.2],['RTX 5050',27.1],['RTX 3060 12GB',25.0],
 ['RX 6600 XT',24.3],['RX 6650 XT',22.7],['RTX 3050',17.8],['RX 6600',14.9]
].map(([name,score])=>({name,score,brand:name.startsWith('RX')?'radeon':'nvidia'})).sort((a,b)=>b.score-a.score);
const CPU_RANK=[
 ['Ryzen 7 9850X3D',100],['Ryzen 7 9800X3D',97],['Ryzen 9 9950X3D',95.7],
 ['Ryzen 9 9900X3D',86.9],['Ryzen 7 7800X3D',85.6],['Ryzen 9 7950X3D',83.9],['Ryzen 5 7600X3D',80.6],
 ['Core i9-14900K',78.2],['Core Ultra 7 270K Plus',77.5],['Ryzen 9 9950X',76.9],['Core i9-13900K',76.8],['Core i7-14700K',76.4],['Core i7-13700K',75.8],['Ryzen 9 9900X',73.9],
 ['Core Ultra 5 250K Plus',73.3],['Core i5-14600K',72.8],['Ryzen 5 9600X',72.6],['Core Ultra 9 285K',71.8],['Ryzen 9 7950X',71],
 ['Core i5-13600K',70.9],['Ryzen 7 7700X',70.6],['Core Ultra 7 265K',70.3],['Ryzen 9 7900X',69.2],['Ryzen 5 7600X',67.3],['Core Ultra 5 245K',67.1],
 ['Core i7-12700K',65.8],['Core Ultra 5 225',62.5],['Core i5-12600K',60.8],['Core i5-14400',58]
].map(([name,score])=>({name,score,brand:name.startsWith('Ryzen')?'amd':'intel'})).sort((a,b)=>b.score-a.score);
const CPU_EXTRA=[
 ['Ryzen 7 9850X3D',141.6],['Ryzen 7 9800X3D',140.3],['Ryzen 9 9950X3D',137.1],['Ryzen 7 7800X3D',133.2],['Core Ultra 7 270K Plus',129.5],['Ryzen 7 9700X',128.7],['Core Ultra 9 285K',128.7],['Core Ultra 5 250K Plus',127.4],['Core Ultra 7 265K',127.1],['Ryzen 7 7700',125.5],['Ryzen 5 7500F',121.7],['Ryzen 7 5700X',114.5]
].map(([name,fps])=>({name,score:fps,fps:true,brand:name.startsWith('Ryzen')?'amd':'intel'})).sort((a,b)=>b.score-a.score);
// PassMark CPU Mark (overall CPU throughput, not game FPS). Reviewed 2027-01-01.
// All 24 CPU models in catalog.json have published benchmark averages on one scale.
const CPU_MARK_DAY='2027-01-01',CPU_MARK_LIST='https://www.cpubenchmark.net/cpu-list/';
const CPU_MARK_CATALOG=[
 ['Ryzen 7 5700X',26536,3387,4814],['Ryzen 7 9800X3D',39915,4420,6344],
 ['Ryzen 7 9700X',36907,4643,6205],['Core Ultra 7 270K Plus',68475,5073,7114],
 ['Ryzen 5 4500',15913,2583,4816],['Ryzen 5 7500F',26487,3823,5648],
 ['Ryzen 7 7800X3D',34284,3760,5299],['Ryzen 7 7700',34306,4050,5169],
 ['Core Ultra 5 225F',30933,4402,6457],['Core i7-14650HX',33228,3842,5844],
 ['Core Ultra 5 250KF Plus',51051,4787,7246],['Core Ultra 7 265F',49622,4758,6558],
 ['Ryzen 7 8745HX',31440,3891,'https://www.cpubenchmark.net/compare/6906vs6344/AMD-Ryzen-7-8745HX-vs-AMD-Ryzen-7-9800X3D'],
 ['Ryzen 5 5600',21490,3254,4811],['Ryzen 5 220',18493,3626,6616],
 ['Core i5-14400',24885,3739,5868],['Ryzen 9 9950X3D',70128,4737,6549],
 ['Core i7-14700HX',36312,3931,5697],['Core Ultra 7 255HX',47752,4537,'https://www.cpubenchmark.net/cpu.php?cpu=Intel+Core+Ultra+7+255HX'],
 ['Core Ultra 5 225',30425,4422,6469],['Core i5-14500HX',28572,3648,6004],
 ['Core i5-14450HX',23365,3607,6241],['Core i5-13420H',16714,3344,5434],['Ryzen 7 8700F',30820,3873,6104]
];
const CPU_MARK_EXTRA=[
 ['Core i5-13600K',37418],['Core Ultra 7 265K',58558],['Core Ultra 5 245K',42956],
 ['Core i7-12700K',34213],['Core i5-12600K',27497],['Core i5-12400',18839],['Core i3-12100',12565],
 ['Core i9-14900K',58127],['Core i9-13900K',57990],['Core i7-14700K',51858],['Core i7-13700K',45565],
 ['Core Ultra 5 250K Plus',51651],['Core i5-14600K',38302],['Core Ultra 9 285K',67230],
 ['Core i5-14400F',25364],['Core i7-13700',35801],['Core i7-14700',40108],['Core i7-14700F',41245],
 ['Core i5-13400',23897],['Core i5-13400F',24869],['Core i7-12700',29723],
 ['Ryzen 7 9850X3D',41343],['Ryzen 9 9900X3D',56031],['Ryzen 9 7950X3D',62306],['Ryzen 9 9950X',65681],
 ['Ryzen 7 5800X3D',28296],['Ryzen 5 7600X',28248],['Ryzen 7 8845HS',28221],['Ryzen 5 9500F',28189],
 ['Ryzen 7 7840HS',28156],['Ryzen 5 5500',19251],['Ryzen 5 7500X3D',25047]
];
const cpuKey=value=>normalize(str(value).trim().replace(/®|™|\((?:R|TM)\)/gi,'').replace(/(?:processor|プロセッサー?)$/i,'')).replace(/^(amd|intel)/,'').replace(/[-‐‑–—]/g,'');
const cpuMobile=name=>/(?:hx|hs|h|u|v|p)$/i.test(str(name))&&/\d/.test(str(name));
const CPU_MARK_ROWS=[...CPU_MARK_CATALOG,...CPU_MARK_EXTRA].map(([name,score,thread=null,id=null])=>({name,score,thread,source:typeof id==='number'?'https://www.cpubenchmark.net/cpu.php?id='+id:id||CPU_MARK_LIST,brand:name.startsWith('Ryzen')?'amd':'intel',cpuMark:true})).sort((a,b)=>b.score-a.score);
const CPU_MARK_MAP=new Map(CPU_MARK_ROWS.map(row=>[cpuKey(row.name),row]));
const CPU_MARK_COMPACT=new Set(CPU_MARK_CATALOG.map(([name])=>name));
const CPU_MARK_BANDS=[[60000,Infinity,'最高クラス'],[45000,60000,'上位'],[30000,45000,'高性能'],[20000,30000,'ミドル'],[0,20000,'入門']];
const cpuMarkPoints=score=>score==null?'点数未確認':score.toLocaleString('ja-JP')+'点';
function cpuMark(value){
 const name=str(value).trim()||'型番未確認',key=cpuKey(name),exact=CPU_MARK_MAP.get(key);
 if(exact)return exact;
 // Only closely corresponding Intel F/KF and non-F variants may use a proxy.
 // Never treat a proxy as a measured result or guess the score of an unidentified CPU.
 if(key.startsWith('core')){
  const family=k=>k.replace(/(\d+k?)f(plus)?$/,'$1$2');
  const ref=CPU_MARK_ROWS.find(x=>cpuKey(x.name)!==key&&family(cpuKey(x.name))===family(key));
  if(ref)return {...ref,name,thread:null,estimated:true,referenceModel:ref.name};
 }
 return {name,score:null,thread:null,cpuMark:true,provisional:true,brand:cpuBrand(name)};
}
function cpuBrand(name){return /ryzen|amd/i.test(name)?'amd':/core|intel/i.test(name)?'intel':''}
const cpuMarkLabel=r=>r.provisional?'性能順未確定':(r.estimated?'参考 約':'')+cpuMarkPoints(r.score);
const GPU_BANDS=[
 [90,101,'最高峰'],[73,90,'超上位'],[67,73,'上位'],[61,67,'上位〜高性能'],
 [55,61,'高性能'],[50,55,'準上位'],[45,50,'中上位'],[40,45,'ミドル上位'],[35,40,'ミドル'],[25,35,'入門〜ミドル'],[0,25,'入門']
];
const modelKey=x=>normalize(x).match(/(?:rtx|gtx|rx)\d{4}(?:ti(?:super)?|super|xtx|xt|gre)?/)?.[0]||'';
function gpuScore(value,type=''){
 const v=normalize(value);
 if(type==='laptop'||/ノート|laptop|mobile/.test(v))return null;
 const m=modelKey(v),ram=m?v.slice(v.indexOf(m)+m.length).match(/(\d+)gb/)?.[1]:undefined;
 if(m==='rtx3050'&&(ram==='6'||v.includes('vram未確認')))return null;
 const matches=GPU_RANK.filter(x=>modelKey(x.name)===m&&m);
 if(!matches.length)return null;
 const exact=matches.find(x=>ram&&normalize(x.name).includes(ram+'gb'));
 if(exact)return exact.score;
 if(matches.length>1)return null;
 if(/\d+gb/.test(normalize(matches[0].name))&&!ram)return null;
 if(ram&&/\d+gb/.test(normalize(matches[0].name))&&!normalize(matches[0].name).includes(ram+'gb'))return null;
 return matches[0].score;
}
function cpuScore(value){
 const key=normalize(value).replace(/^amd|^intel/,'');
 return CPU_RANK.find(x=>normalize(x.name)===key)?.score??null;
}
const GPU_FEATURED=new Set(['RTX 5090','RTX 4090','RTX 5080','RX 7900 XTX','RTX 4080 Super','RTX 4080','RTX 5070 Ti','RX 9070 XT','RX 7900 XT','RTX 4070 Ti Super','RX 9070','RTX 4070 Ti','RTX 5070','RTX 4070 Super','RX 9070 GRE','RX 7800 XT','RTX 4070','RTX 5060 Ti 16GB','RX 7700 XT','RTX 5060 Ti 8GB','RX 9060 XT 16GB','RX 9060 XT 8GB','RTX 5060','RTX 4060 Ti 16GB','RTX 4060 Ti 8GB','RTX 4060','RX 7600','RTX 5050','RTX 3050']);
const CPU_FEATURED=new Set(['Ryzen 7 9850X3D','Ryzen 7 9800X3D','Ryzen 9 9950X3D','Ryzen 7 7800X3D','Core i9-14900K','Core Ultra 7 270K Plus','Core i7-14700K','Core i7-13700K','Core Ultra 5 250K Plus','Core i5-14600K','Ryzen 5 9600X','Core Ultra 9 285K','Ryzen 7 7700X','Core Ultra 7 265K','Core Ultra 5 225','Core i5-14400']);
// Static, researched Japanese single-part prices. These are not live offers or PC prices.
// Each source has a different observation metric; keep it visible, even for compact rows.
const MARKET_SOURCES={
 gpu:{label:'楽天掲載 最安〜中央値',day:'2026-12-31',url:'https://pc.gadelog.com/price/gpu/'},
 cpu:{label:'楽天掲載 最安〜中央値',day:'2026-12-31',url:'https://pc.gadelog.com/price/cpu/'},
 akiba:{label:'秋葉原店頭 最安〜平均',day:'2026-12-19',url:'https://akiba-pc.watch.impress.co.jp/docs/price/monthly_repo/2167055.html'},
 watch:{label:'登録店 掲載最安（参考）',day:'2027-01-01',url:'https://gpupricewatch.jp/gpus'},
 dospara:{label:'ドスパラ 中古掲載例',day:'2027-01-01',url:'https://www.dospara.co.jp/SBR1522?srule=%E4%BE%A1%E6%A0%BC%E3%81%AE%E9%AB%98%E3%81%84%E9%A0%86'},
 kakaku7700:{label:'価格.com BOX掲載最安（参考）',day:'2026-12下旬',url:'https://kakaku.com/item/K0001711744/'},
 priceRank:{label:'プライスランク 中古掲載最安',day:'2026-12-31',url:'https://price-rank.com/p/194599?condition=used'},
};
const MARKET=new Map([
 ...[
 ['RTX 5050',74800,93125],['RTX 5060',82800,102096],['RTX 5060 Ti 8GB',89800,121256],['RTX 5060 Ti 16GB',149800,173390],
 ['RTX 5070',153430,199865],['RTX 5070 Ti',242800,305930],['RTX 5080',309800,413092],
 ['RX 9060 XT 16GB',97800,151495],['RX 9070',153999,209435],['RX 9070 XT',142048,230998],
 ['RTX 3050',40800,57348,'新品・6/8GB混在'],['RTX 4060',55980,74200,'中古'],['RTX 4070',99980,122078,'中古'],['RTX 3060 12GB',77080,80250,'中古'],['RTX 3070',42800,47980,'中古']
 ].map(([name,low,high,condition='新品'])=>[normalize(name),{low,high,condition,source:'gpu'}]),
 ...[
 ['RTX 5090',716800],['RX 9070 GRE',79800],['RX 9060 XT 8GB',79981]
 ].map(([name,low])=>[normalize(name),{low,condition:'新品',source:'watch'}]),
 ...[
 ['RTX 4090',559900,587900],['RTX 4080',193900,194900],['RX 7900 XT',158900],['RTX 4070 Ti Super',189900]
 ].map(([name,low,high])=>[normalize(name),{low,high,condition:'中古',source:'dospara'}]),
 [normalize('RX 7900 XTX'),{low:174878,condition:'中古',source:'priceRank'}],
 [normalize('RX 7800 XT'),{low:83900,condition:'中古',source:'dospara',url:'https://www.dospara.co.jp/SBR1522/IC698533.html',day:'2026-12下旬'}],
 ...[
 ['Ryzen 7 5700X',28980,44922],['Ryzen 7 9700X',45450,81160],['Ryzen 7 7800X3D',49800,75495]
 ].map(([name,low,high])=>[normalize(name),{low,high,condition:'新品',source:'cpu'}]),
 ...[
 ['Core Ultra 7 270K Plus',53780,53780],['Core Ultra 5 250K Plus',35624,37624],['Core Ultra 5 250KF Plus',33780,33796],
 ['Core Ultra 9 285K',115800,117860],['Core Ultra 7 265K',44780,51460],['Core Ultra 5 245K',29980,32735],['Core Ultra 5 225',30880,31105],
 ['Core i5-14400',32780,32784],['Core i5-14400F',26480,26580],['Ryzen 9 9950X3D',131580,131986],['Ryzen 9 9900X3D',102480,102480],
 ['Ryzen 7 9850X3D',76870,78515],['Ryzen 7 9800X3D',74800,74800],['Ryzen 9 9950X',103482,106641],['Ryzen 9 9900X',71000,73486],
 ['Ryzen 5 9600X',41280,42986],['Ryzen 5 7500F',29280,29280]
 ].map(([name,low,high])=>[normalize(name),{low,high,condition:'新品',source:'akiba'}]),
 [normalize('Ryzen 7 7700'),{low:37800,condition:'新品',source:'kakaku7700'}],
 [normalize('Ryzen 5 4500'),{low:7990,high:9990,condition:'中古',source:'dospara',url:'https://www.dospara.co.jp/SBR1517/IC698721-27.html',day:'2026-12下旬'}]
]);
const CPU_BANDS=[[90,101,'最高峰'],[80,90,'超上位'],[70,80,'高性能'],[60,70,'ミドル'],[0,60,'入門']];
const GPU_COMPACT=new Set(['RTX 5090','RTX 5080','RX 7900 XTX','RTX 4090','RTX 5070 Ti','RX 9070 XT','RX 9070','RTX 4070 Ti Super','RTX 5070','RX 9070 GRE','RX 7800 XT','RTX 4070','RTX 5060 Ti 16GB','RX 9060 XT 16GB','RTX 5060','RX 9060 XT 8GB','RTX 5050','RTX 4060','RTX 3050']);
function rankEntry(value,kind,type){
 if(type!=='desktop')return null;
 if(kind==='cpu')return CPU_RANK.find(x=>normalize(x.name)===normalize(value).replace(/^amd|^intel/,''))||null;
 const score=gpuScore(value,type);
 return score===null?null:GPU_RANK.find(x=>modelKey(x.name)===modelKey(value)&&x.score===score)||null;
}
// Supplementary CPU descriptions: no synthetic ranking scores. Comparisons remain in their original test context.
const CPU_OLD_TEST='https://www.tomshardware.com/reviews/amd-ryzen-4-4500-ryzen-3-4100-cpu-review/3';
const CPU_EXTRA_TEST='https://shi-blogdayo.com/core-ultra-7-270k-plus-rtx5070ti/';
const AMD_2022='https://www.amd.com/en/newsroom/press-releases/2022-3-15-amd-launches-the-ultimate-gaming-processor-brings.html';
const INTEL_HX='https://www.intel.com/content/www/us/en/products/compare.html?productIds=235996,235997,235998,235999';
const cpuInfo=(name,feature,source,compare=null,mobile=false)=>({name,feature,source,compare,mobile});
const cpuNear=(name,label,note,source)=>({name,label,note,source});
const CPU_DETAILS=[
 cpuInfo('Ryzen 7 5700X','8コア16スレッド・Zen 3／AM4',AMD_2022,cpuNear('Core i5-12400','に近い','2022年のフルHDゲーム試験：76.7 対 77.1（5800X3D＝100）。現在の順位とは別条件。','https://www.tomshardware.com/reviews/amd-ryzen-7-5700x-cpu-review/3')),
 cpuInfo('Ryzen 5 5600','6コア12スレッド・Zen 3／AM4',AMD_2022,cpuNear('Core i5-12400','に近い','2022年のフルHDゲーム試験：97.4 対 100（i5-12400＝100）。現在の順位とは別条件。',CPU_OLD_TEST)),
 cpuInfo('Ryzen 5 4500','6コア12スレッド・Zen 2／AM4',AMD_2022,cpuNear('Core i3-12100','より低い','2022年のフルHDゲーム試験：67.1 対 88.4（i5-12400＝100）。同等ではありません。',CPU_OLD_TEST)),
 cpuInfo('Ryzen 7 9700X','8コア16スレッド・Zen 5／AM5','https://www.amd.com/en/products/processors/desktops/ryzen/9000-series/amd-ryzen-7-9700X.html',cpuNear('Core Ultra 5 250K Plus','に近い','別の18ゲーム試験（RTX 5070 Ti）：128.7 対 127.4 fps。GPUやゲームが違えば差も変わります。',CPU_EXTRA_TEST)),
 cpuInfo('Ryzen 7 7700','8コア16スレッド・Zen 4／AM5','https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-7-7700.html',cpuNear('Core Ultra 7 265K','に近い','別の18ゲーム試験（RTX 5070 Ti）：125.5 対 127.1 fps。GPUやゲームが違えば差も変わります。',CPU_EXTRA_TEST)),
 cpuInfo('Ryzen 5 7500F','6コア12スレッド・Zen 4／AM5','https://www.amd.com/en/products/processors/desktops/ryzen/7000-series/amd-ryzen-5-7500f.html',cpuNear('Core Ultra 7 265K','に近い','別の18ゲーム試験（RTX 5070 Ti）：121.7 対 127.1 fps。GPUやゲームが違えば差も変わります。',CPU_EXTRA_TEST)),
 cpuInfo('Ryzen 5 220','6コア12スレッド・Zen 4/4c。省電力型（標準28W）','https://www.amd.com/en/products/processors/laptop/ryzen/200-series/amd-ryzen-5-220.html',null,true),
 cpuInfo('Ryzen 7 8745HX','8コア16スレッド・Zen 4。高性能HX系（標準55W）','https://www.amd.com/en/products/processors/laptop/ryzen/8000-series/amd-ryzen-7-8745hx.html',null,true),
 cpuInfo('Ryzen 7 8700F','8コア16スレッド・Zen 4／AM5・L3 16MB','https://www.amd.com/en/products/processors/desktops/ryzen/8000-series/amd-ryzen-7-8700f.html'),
 cpuInfo('Core Ultra 5 225F','10コア10スレッド（6P＋4E）・内蔵GPUなし','https://www.intel.com/content/www/us/en/products/sku/241069/intel-core-ultra-5-processor-225f-20m-cache-up-to-4-90-ghz/specifications.html',cpuNear('Core Ultra 5 225','（同仕様の参考）','コア数、最大クロック、キャッシュが同じ。Fは内蔵GPUなし。ゲーム実測の同等性は未確認。','https://www.intel.com/content/www/us/en/products/sku/241070/intel-core-ultra-5-processor-225-20m-cache-up-to-4-90-ghz/specifications.html')),
 cpuInfo('Core Ultra 5 250KF Plus','18コア18スレッド（6P＋12E）・内蔵GPUなし','https://www.intel.com/content/www/us/en/products/sku/245689/intel-core-ultra-5-processor-250kf-plus-30m-cache-up-to-5-30-ghz/specifications.html',cpuNear('Core Ultra 5 250K Plus','（同仕様の参考）','コア数、最大クロック、キャッシュが同じ。KFは内蔵GPUなし。ゲーム実測の同等性は未確認。','https://www.intel.com/content/www/us/en/products/sku/245694/intel-core-ultra-5-processor-250k-plus-30m-cache-up-to-5-30-ghz/specifications.html')),
 cpuInfo('Core Ultra 7 265F','20コア20スレッド（8P＋12E）・内蔵GPUなし','https://www.intel.com/content/www/us/en/products/sku/241064/intel-core-ultra-7-processor-265f-30m-cache-up-to-5-30-ghz/specifications.html',cpuNear('Core Ultra 7 265K','（同系列の参考）','同じコア構成ですが、Kはクロック・電力設定が異なります。同等とは限りません。','https://www.intel.com/content/www/us/en/support/articles/000099656/processors.html')),
 cpuInfo('Core i7-14650HX','第14世代・16コア24スレッド（8P＋8E）・HX系',INTEL_HX,null,true),
 cpuInfo('Core i7-14700HX','第14世代・20コア28スレッド（8P＋12E）・HX系',INTEL_HX,null,true),
 cpuInfo('Core i5-14500HX','第14世代・14コア20スレッド（6P＋8E）・HX系',INTEL_HX,null,true),
 cpuInfo('Core i5-14450HX','第14世代・10コア16スレッド（6P＋4E）・HX系',INTEL_HX,null,true),
 cpuInfo('Core i5-13420H','第13世代・8コア12スレッド（4P＋4E）・H系','https://www.intel.com/content/www/us/en/products/sku/232173/intel-core-i513420h-processor-12m-cache-up-to-4-60-ghz/specifications.html?wapkw=13420',null,true),
 cpuInfo('Core Ultra 7 255HX','20コア20スレッド（8P＋12E）・HX系','https://www.intel.com/content/www/us/en/products/sku/242292/intel-core-ultra-7-processor-255hx-30m-cache-up-to-5-20-ghz/specifications.html',null,true)
];
const cpuDetailMap=new Map(CPU_DETAILS.map(d=>[normalize(d.name),d]));
function cpuDetail(value,type){
 if(rankEntry(value,'cpu',type))return null;
 const model=normalize(value).replace(/^(amd|intel)/,'');
 const found=cpuDetailMap.get(model);
 if(found)return {...found,compare:type==='desktop'&&!found.mobile?found.compare:null};
 // Unknown models: explain only unambiguous naming information; never guess a numeric score or equivalent model.
 const intel=/^core(?:i[3579]-?\d{4,5}|ultra[3579]\d{3})/.test(model);
 const ryzen=/^ryzen[3579]\d{3,4}/.test(model);
 const mobile=(intel||ryzen)&&/(?:hx|hs|h|u|v)$/.test(model);
 const features=[];
 if(mobile)features.push('モバイル向け型番');
 if(intel&&model.endsWith('f'))features.push('内蔵GPUなしのF系');
 if(intel&&/k(?:f)?(?:plus)?$/.test(model))features.push('倍率ロック解除のK系');
 if(ryzen&&model.endsWith('x3d'))features.push('大容量キャッシュのX3D系');
 if(!features.length)features.push(intel||ryzen?'個別型番の性能・仕様は未確認':'CPUの詳細型番・仕様を確認してください');
 return {name:value,feature:features.join('・'),source:null,compare:null,mobile};
}
function cpuBrief(detail){
 return detail?.compare?'Intel目安：'+detail.compare.name+detail.compare.label:detail?'特徴：'+detail.feature:'';
}
function cpuContext(detail,includeName=false){
 const block=node('div','cpu-context');
 if(includeName)block.append(node('strong','cpu-context-name',detail.name));
 block.append(node('span','cpu-context-label',detail.compare?'Intelの目安':'CPUの特徴'));
 if(detail.compare)block.append(node('b','cpu-context-main',detail.compare.name+detail.compare.label));
 block.append(node('p','cpu-context-feature',detail.feature));
 const note=detail.compare?detail.compare.note:detail.mobile?'電力設定・冷却が異なると性能も変わります。デスクトップの順位は当てはめません。':'同条件のゲーム実測がないため、Intel同等品・順位は未確認。';
 block.append(node('small','cpu-context-note',note));
 if(detail.compare||detail.source){const refs=node('div','cpu-context-links');if(detail.compare)refs.append(link('比較元',detail.compare.source));if(detail.source)refs.append(link('メーカー仕様',detail.source));block.append(refs)}
 return block;
}
function marketFor(value,kind,type='desktop'){
 if(type!=='desktop')return null;
 const raw=normalize(value).replace(/^amd|^intel/,'');
 if(MARKET.has(raw))return MARKET.get(raw);
 if(kind==='gpu'){
  // RTX 3050 prices deliberately combine both memory variants.
  if(modelKey(value)==='rtx3050'&&!/laptop|mobile|ノート/.test(raw))return MARKET.get(normalize('RTX 3050'));
  const row=rankEntry(value,kind,type);
  if(row)return MARKET.get(normalize(row.name))||null;
 }
 return null;
}
const marketAmount=x=>(Math.round(x/1000)/10).toFixed(1);
function marketLabel(price){
 if(!price)return '単体相場 未確認';
 const lo=marketAmount(price.low),hi=price.high?marketAmount(price.high):lo;
 return price.condition+' '+(lo===hi?'約'+lo:lo+'〜'+hi)+'万円';
}
function marketNode(value,kind,type='desktop',linked=false){
 const price=marketFor(value,kind,type),s=price&&MARKET_SOURCES[price.source],amount=marketLabel(price);
 const el=linked&&s?link(amount,price.url||s.url):node('span','',amount);
 el.className='part-market'+(!price?' no-market':'')+(price?.condition.startsWith('中古')?' used':'');
 if(s){const exact=money(price.low)+(price.high&&price.high!==price.low?'〜'+money(price.high):'');el.title=s.label+'・'+(price.day||s.day)+'・'+exact;el.append(node('small','market-meta',s.label+' '+(price.day||s.day).replace(/^202[67]-/,'')))}
 return el;
}
function bandFor(entry,bands){return entry&&bands.find(([min,max])=>entry.score>=min&&entry.score<max)}
function bandRange(min,max){return min===0?max+'未満':min+'〜'+(max===101?'100':(max-1)+'.9')}
function partClass(name,kind,entry,extra,type){
 if(type==='laptop')return 'ノート用・別性能';
 if(type!=='desktop')return 'PC種類未確認';
 if(entry)return bandFor(entry,kind==='gpu'?GPU_BANDS:CPU_BANDS)?.[2]||'未分類';
 if(extra){const pos=CPU_EXTRA.findIndex(p=>p.name===extra.name)+1;return '別試験 '+pos+'/'+CPU_EXTRA.length+'位（'+(pos<=4?'上位':pos<=8?'中位':'下位')+'）'}
 return kind==='cpu'?'一覧外・参考情報':'未計測・クラス不明';
}
function modalPart(part,kind,isSelected=false,displayName=part.name,type='desktop'){
 const line=node('div','perf-part '+(part.brand||'')+(isSelected?' current-part':''));
 const main=node('div','perf-part-main'),name=node('b','perf-part-name',displayName);
 main.append(name);
 if(part.rank!=null)main.append(node('span','perf-score',(part.provisional?'暫定':part.estimated?'参考':'')+part.rank+'位'));
 if(part.score!=null)main.append(node('span','perf-score',part.cpuMark?cpuMarkLabel(part):part.score.toFixed(1)+(part.fps?' fps':'')));
 if(isSelected)main.append(node('span','perf-marker','▲ 搭載'));
 line.append(main,marketNode(displayName,kind,type,true));
 if(isSelected)line.setAttribute('aria-current','true');
 return line;
}
function renderCpuMarkColumn(p,focusKind){
 const name=p.cpu||'型番未確認',selected=cpuMark(name),type=p.type||'',detail=cpuDetail(name,type);
 const col=node('section','performance-column cpu'+(focusKind==='cpu'?' clicked-column':''));
 const head=node('div','perf-col-head'),summary=node('div','perf-current');
 head.append(node('h3','','🧠 CPU（総合性能）'),node('small','perf-basis','PassMark CPU Mark ・ 高いほど速い'));
 const rows=CPU_MARK_ROWS.filter(r=>CPU_MARK_COMPACT.has(r.name)||r===selected);
 if(!rows.includes(selected))rows.push(selected);
 rows.sort((a,b)=>(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name));
 let rank=0,last=Infinity;const entries=rows.map(r=>{if(r.score!==last){rank++;last=r.score}return {...r,rank,selected:r===selected}});
 const chosen=entries.find(r=>r.selected),band=selected.score==null?null:bandFor(selected,CPU_MARK_BANDS);
 summary.append(node('span','perf-current-label','このPCの搭載CPU・掲載型番内の参考順位'),node('strong','perf-current-name',name),node('span','perf-class',(chosen.provisional?'暫定':chosen.estimated?'参考':'')+chosen.rank+'位 · '+(band?band[2]+' · ':'')+cpuMarkLabel(selected)),marketNode(name,'cpu',type,true));
 if(selected.source){const src=link('測定元：PassMark '+CPU_MARK_DAY,selected.source);src.className='perf-basis';summary.append(src)}
 if(selected.estimated)summary.append(node('small','perf-basis','実測なし：'+selected.referenceModel+' の参考値'));
 if(selected.provisional)summary.append(node('small','perf-basis','型番・測定値を確認できないため暫定の位置です。実際に遅いという意味ではありません。'));
 if(selected.thread)summary.append(node('small','perf-basis','単一スレッド '+cpuMarkPoints(selected.thread)));
 const game=rankEntry(name,'cpu',type),extra=CPU_EXTRA.find(x=>cpuKey(x.name)===cpuKey(name));
 if(game||extra)summary.append(node('small','perf-basis','ゲーム別試験：'+(game?'17ゲーム '+game.score.toFixed(1)+' / 100':'18ゲーム '+extra.score.toFixed(1)+' fps')));
 if(detail)summary.append(cpuContext(detail));head.append(summary);col.append(head);
 const table=node('div','perf-scroll');table.setAttribute('aria-label','CPU総合性能順');
 for(const [min,max,label] of CPU_MARK_BANDS){
  const shown=entries.filter(r=>r.score!=null&&r.score>=min&&r.score<max);if(!shown.length)continue;
  const current=shown.some(r=>r.selected),row=node('div','perf-tier'+(current?' current-tier':''));
  const level=node('div','perf-tier-label');level.append(node('b','',label),node('small','',max===Infinity?cpuMarkPoints(min)+'〜':(min/10000)+'〜'+(max/10000)+'万'));
  if(current)level.append(node('span','here-label','ここ！'));
  const parts=node('div','perf-tier-parts');
  for(const r of shown)parts.append(modalPart(r,'cpu',r.selected,r.selected?name:r.name,r.selected?type:cpuMobile(r.name)?'laptop':'desktop'));
  row.append(level,parts);table.append(row);
 }
 if(chosen.provisional){const row=node('div','perf-unranked current-tier');row.append(node('strong','','暫定比較・測定値未確認'),modalPart(chosen,'cpu',true,name,type));table.append(row)}
 table.append(node('small','perf-extra-note','総合ベンチマークの順位。ゲームではX3D等が逆転することがあり、ノートPCは電力・冷却で変動します。'));
 col.append(table);return col;
}
function renderPerformanceColumn(p,kind,focusKind){
 if(kind==='cpu')return renderCpuMarkColumn(p,focusKind);
 const name=p.gpu||'未確認',type=p.type||'',entry=rankEntry(name,'gpu',type);
 const bands=GPU_BANDS,items=GPU_RANK,compact=GPU_COMPACT;
 const col=node('section','performance-column '+kind+(kind===focusKind?' clicked-column':''));
 const head=node('div','perf-col-head'),title=node('h3','','🎮 GPU（グラボ）');
 head.append(title,node('small','perf-basis','WQHD・通常描画 / 5090＝100'));
 const summary=node('div','perf-current');summary.append(node('span','perf-current-label','このPCの搭載パーツ'),node('strong','perf-current-name',name),node('span','perf-class',partClass(name,kind,entry,null,type)+(entry?'  '+entry.score.toFixed(1)+'点':'')),marketNode(name,kind,type,true));head.append(summary);col.append(head);
 const table=node('div','perf-scroll');table.setAttribute('aria-label','GPU性能順');
 for(const band of bands){
  const [min,max,label]=band,shown=items.filter(x=>x.score>=min&&x.score<max&&(compact.has(x.name)||x===entry));
  if(!shown.length)continue;
  const current=entry&&entry.score>=min&&entry.score<max;
  const row=node('div','perf-tier'+(current?' current-tier':''));
  const level=node('div','perf-tier-label');level.append(node('b','',label),node('small','',bandRange(min,max)));
  if(current)level.append(node('span','here-label','ここ！'));
  const parts=node('div','perf-tier-parts');
  shown.forEach(x=>parts.append(modalPart(x,kind,x===entry,x===entry?name:x.name)));
  row.append(level,parts);table.append(row);
 }
 if(!entry){
  const row=node('div','perf-unranked current-tier');row.append(node('strong','',type==='laptop'?'ノートPC（別の性能表が必要）':'順位外・同一条件の計測なし'),modalPart({name,score:null},kind,true,name,type),node('small','','同じ型番でも性能を推測して順位付けしません。'));table.append(row);
 }
 col.append(table);return col;
}
let performanceTrigger=null;
function openPerformance(p,focusKind,trigger){
 performanceTrigger=trigger||null;
 $('performancePC').textContent=p.name||'選択したPC';
 $('performancePCPrice').textContent=(demoMode?'サンプル価格 ':'PC本体価格 ')+priceText(p);
 $('performanceColumns').replaceChildren(renderPerformanceColumn(p,'gpu',focusKind),renderPerformanceColumn(p,'cpu',focusKind));
 const modal=$('performanceModal');modal.hidden=false;
 if(typeof modal.showModal==='function'&&!modal.open)modal.showModal();
 // On smaller screens keep the selected row in each independently scrollable table visible.
 if(typeof modal.querySelectorAll==='function')for(const pane of modal.querySelectorAll('.perf-scroll')){
  const active=pane.querySelector('.current-part');if(active&&active.getBoundingClientRect().bottom>pane.getBoundingClientRect().bottom)pane.scrollTop+=active.getBoundingClientRect().bottom-pane.getBoundingClientRect().bottom+8;
 }
}
function closePerformance(){
 const modal=$('performanceModal');
 if(modal.open&&typeof modal.close==='function')modal.close();
 modal.hidden=true;performanceTrigger?.focus?.();performanceTrigger=null;
}
function performanceButton(p,kind,cls,label){
 const b=node('button',cls);b.type='button';b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-label',label+' '+(p[kind]||'未確認')+' のGPU・CPU性能比較を開く');
 b.onclick=()=>openPerformance(p,kind,b);return b;
}

let rankKind='gpu',rankChoice=null,allGpu=false,allCpu=false;
const money=x=>n(x)>0?new Intl.NumberFormat('ja-JP',{style:'currency',currency:'JPY',maximumFractionDigits:0}).format(x):'未確認';
const capacity=x=>n(x)>0?(n(x)>=1000?n(x)/1000+' TB':n(x)+' GB'):'未確認';
const save=()=>{try{localStorage.setItem(key,JSON.stringify({criteria,logs,manual,selected:demoMode?demoRestore:selected,autoGuide,snapshots:allProducts(false).filter(p=>p.source!=='手動登録'&&(demoMode?demoRestore:selected).includes(p.id))}))}catch{}};
const node=(tag,cls,txt)=>{const a=document.createElement(tag);if(cls)a.className=cls;if(txt!==undefined)a.textContent=txt;return a};
const safeUrl=x=>{try{const u=new URL(x);return ['https:','http:'].includes(u.protocol)?u.href:''}catch{return ''}};
const link=(text,url)=>{const a=node('a','',text);a.href=safeUrl(url)||'#';a.target='_blank';a.rel='noopener noreferrer';return a};
function readFields(){const oldBudget=criteria.budget;for(const f of fields)criteria[f]=$(f).value;if(criteria.budget||oldBudget!==criteria.budget)criteria.budgetMode='';autoGuide=$('autoGuide').checked;save()}
function writeFields(){for(const f of fields)$(f).value=str(criteria[f]);$('autoGuide').checked=autoGuide;refreshConditions()}
function chat(role,text){logs.push({role,text});logs=logs.slice(-50);renderChat();save()}
function renderChat(){
 $('chat').replaceChildren(...logs.map(x=>node('div','msg '+(x.role==='user'?'user':'ai'),str(x.text))));$('chat').scrollTop=$('chat').scrollHeight;
 const lastAi=[...logs].reverse().find(x=>x.role==='ai'),lastUser=[...logs].reverse().find(x=>x.role==='user');
 $('latestReply').textContent=lastAi?.text||initial;$('lastQuestion').hidden=!lastUser;$('lastQuestion').textContent=lastUser?str(lastUser.text):'';
}
function showView(view){
 if(view==='consult'&&demoMode)stopDemo();
 currentView=view;
 for(const [name,panel,nav] of [['consult','consultPanel','navConsult'],['results','resultPanel','navResults'],['compare','comparePanel','navCompare'],['rank','rankPanel','navRank']]){
  $(panel).hidden=view!==name;$(nav).classList.toggle('active',view===name);$(nav).setAttribute('aria-current',view===name?'page':'false');
 }
 if(view==='compare')renderComparison();
 if(view==='rank')renderRankTables();
 if(typeof window!=='undefined')window.scrollTo?.({top:0,behavior:'instant'});
}
function renderResultConditions(){
 const pills=summary(demoMode?demoCriteria:criteria);
 const g=getGuide();if(!demoMode&&criteria.quality&&g.gpu){pills.push('品質目安 '+g.gpu+'相当以上 / '+g.ram+'GB');if(!g.gameSpecific)pills.push('ゲーム固有の動作要件未確認')}else if(!demoMode&&autoGuide&&!criteria.gpu&&g.gpu)pills.push('GPU目安 '+g.gpu);
 $('resultConditions').replaceChildren(...pills.map(x=>node('span','query-pill',x)));
}
function setDemoUi(active){
 $('catalogInfo').hidden=active;$('demoBanner').hidden=!active;$('compareDemoBanner').hidden=!active;$('manual').hidden=active;$('resultDemo').hidden=active;
}
function startDemo(){
 if(demoMode){showView('results');return}
 if(searching){++requestId;controller?.abort();searching=false;$('consultSubmit').disabled=false;$('consultSubmit').textContent='💬 相談する'}
 demoRestore=[...selected];selected=[];demoMode=true;
 demoItems=[
  {id:'demo:a',type:'desktop',name:'サンプルA・バランス型PC',price:229800,gpu:'RTX 5070',cpu:'Ryzen 7 7700',ram:32,ssd:1000,os:'Windows 11 Home',condition:'新品'},
  {id:'demo:b',type:'desktop',name:'サンプルB・価格優先PC',price:169800,gpu:'RTX 5060',cpu:'Core i5-14400',ram:16,ssd:1000,os:'Windows 11 Home',condition:'新品'},
  {id:'demo:c',type:'desktop',name:'サンプルC・高性能PC',price:289800,gpu:'RTX 5070 Ti',cpu:'Ryzen 7 9800X3D',ram:32,ssd:2000,os:'Windows 11 Pro',condition:'新品'}
 ].map(x=>({...x,source:'操作サンプル（架空）',stock:'実際の販売情報ではありません',store:'サンプル',description:''}));
 setDemoUi(true);$('shopArea').hidden=true;$('sort').value='balance';$('filter').value='all';
 $('notice').textContent='フフン、3台を用意したぞ！「＋ 比較」で好きなPCを選んでみてくれ。';$('resultMeta').textContent='3件・サンプル';
 renderResultConditions();renderResults();renderComparison();showView('results');
}
function stopDemo(){
 if(!demoMode)return;selected=[...demoRestore];demoRestore=[];demoMode=false;demoItems=[];setDemoUi(false);
 $('notice').textContent='希望を変更して、実際のPCを探してみるんじゃ。';$('resultMeta').textContent='';$('shopArea').hidden=true;
 renderResultConditions();renderResults();renderComparison();
}
function pushFree(value){value=value.trim().slice(0,160);if(value&&!normalize(criteria.free).includes(normalize(value)))criteria.free=(criteria.free+' '+value).trim().slice(0,160)}
function baseGuide(game=criteria.game){
 const t=normalize(game+' '+criteria.free);
 if(/ワイルズ|wilds|モンハン/.test(t))return {name:'モンスターハンター系',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'重い3Dゲーム向けの余裕を持った構成例。画質・解像度・フレーム生成設定で負荷が大きく変わります。'};
 if(/ff14|ffxiv|ファイナルファンタジー14|ファイナルファンタジーxiv/.test(t))return {name:'FF14',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'高画質やWQHDを意識した構成例。ベンチスコア3万などの目標は同じ解像度・設定の実測結果を確認してください。'};
 if(/スト6|スト６|sf6|streetfighter6|ストリートファイター6/.test(t))return {name:'ストリートファイター6',gpu:'RTX 5060',cpu:'Ryzen 5',ram:'16',ssd:'1000',desc:'対戦時の安定性を重視した構成例。対戦時の設定や実機ベンチマーク、ネット環境も確認してください。'};
 if(/配信|動画編集/.test(t))return {name:'配信・動画編集',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',desc:'ゲームと同時利用を想定した構成例。配信ソフトや編集素材によって必要性能が変わります。'};
 if(game.trim())return {name:game,gpu:'',cpu:'',ram:'32',ssd:'1000',desc:'ゲームにより必要性能が違います。公式動作環境と実機比較を確認し、希望GPU・CPU・予算で絞り込んでください。'};
 return {name:'',gpu:'',cpu:'',ram:'',ssd:'',desc:'遊びたいゲームを入力すると、対応する場合は構成の目安を提案します。'};
}
const QUALITY_LABELS={max:'最強',standard:'通常品質',minimum:'とりあえず動けば'};
const GAME_CHOICES=[
 {value:'スト6',label:'スト6',icon:'🥊',desc:'ストリートファイター6'},
 {value:'FF14',label:'FF14',icon:'⚔️',desc:'ファイナルファンタジーXIV'},
 {value:'モンハンワイルズ',label:'モンハン',icon:'🐉',desc:'モンスターハンターワイルズ'},
 {value:'other',label:'その他',icon:'✏️',desc:'ゲーム名を自由入力'}
];
const QUALITY_CHOICES=[
 {value:'max',label:'最強',icon:'👑',desc:'上位GPU・メモリ32GBを目安'},
 {value:'standard',label:'通常品質',icon:'✨',desc:'ゲームに合わせたバランス重視'},
 {value:'minimum',label:'とりあえず動けば',icon:'🔰',desc:'低めの構成目安で価格を抑える'}
];
const BUDGET_CHOICES=[{value:'cheap',label:'できるだけ安く',icon:'🪙',desc:'条件を満たす最安付近だけを比較'},...[15,20,25,30,35,40,45].map(v=>({value:String(v*10000),label:'〜'+v+'万',icon:'💴'}))];
const CHOICES={
 game:{title:'🎮 やりたいゲーム',hint:'遊びたいゲームを選んでね。',options:GAME_CHOICES,trigger:'chooseGame'},
 quality:{title:'✨ クオリティ',hint:'希望する性能帯を選択。実際の画質や動作はゲーム・設定で変わります。',options:QUALITY_CHOICES,trigger:'chooseQuality'},
 budget:{title:'💰 予算',hint:'PC本体の上限予算。できるだけ安くなら条件を満たす最安価格＋15%以内（最大3万円）で比較します。',options:BUDGET_CHOICES,trigger:'chooseBudget'}
};
let choiceKind='',choiceTrigger=null;
function gameLabel(v){return GAME_CHOICES.find(x=>x.value===v)?.label||v||'選ぶ'}
function budgetLabel(c=criteria){return c.budgetMode==='cheap'?'できるだけ安く':c.budget?('〜'+(Number(c.budget)/10000).toLocaleString('ja-JP')+'万'):'選ぶ'}
function updateChoiceButtons(){
 for(const [tag,value,id] of [['chooseGame',gameLabel(criteria.game),'gameChoiceValue'],['chooseQuality',QUALITY_LABELS[criteria.quality]||'選ぶ','qualityChoiceValue'],['chooseBudget',budgetLabel(),'budgetChoiceValue']]){
  $(id).textContent=value;$(tag).setAttribute('aria-label',({chooseGame:'やりたいゲーム',chooseQuality:'クオリティ',chooseBudget:'予算'}[tag])+'：'+value);
 }
}
function closeChoice(){
 const modal=$('choiceModal');if(modal.open&&typeof modal.close==='function')modal.close();
 modal.hidden=true;choiceTrigger?.focus?.();choiceKind='';choiceTrigger=null;
}
function chooseValue(kind,value){
 if(kind==='game')criteria.game=value;
 else if(kind==='quality')criteria.quality=value;
 else if(kind==='budget'){criteria.budgetMode=value==='cheap'?'cheap':'';criteria.budget=value==='cheap'?'':value}
 writeFields();closeChoice();
}
function openChoice(kind){
 readFields();const config=CHOICES[kind];choiceKind=kind;choiceTrigger=$(config.trigger);$('choiceTitle').textContent=config.title;$('choiceHint').textContent=config.hint;$('otherGameForm').hidden=true;$('otherGame').value='';
 const current=kind==='game'?(GAME_CHOICES.slice(0,3).some(x=>x.value===criteria.game)?criteria.game:criteria.game?'other':''):kind==='quality'?criteria.quality:criteria.budgetMode==='cheap'?'cheap':criteria.budget;
 const list=$('choiceOptions');list.className='choice-options '+kind+'-options';
 list.replaceChildren(...config.options.map(opt=>{
  const b=node('button','choice-option'+(opt.value===current?' selected':''));b.type='button';b.setAttribute('aria-pressed',String(opt.value===current));b.setAttribute('aria-label',opt.label);
  const copy=node('span','choice-option-copy');copy.append(node('b','',opt.label));if(opt.desc)copy.append(node('small','',opt.desc));b.append(node('span','choice-option-icon',opt.icon),copy);
  b.onclick=()=>{if(kind==='game'&&opt.value==='other'){$('otherGameForm').hidden=false;$('otherGame').value=current==='other'?criteria.game:'';$('otherGame').focus?.()}else chooseValue(kind,opt.value)};
  return b
 }));
 const modal=$('choiceModal');modal.hidden=false;if(!modal.open&&typeof modal.showModal==='function')modal.showModal();
}
function getGuide(game=criteria.game){
 const base=baseGuide(game),q=criteria.quality;
 if(!QUALITY_LABELS[q])return base;
 const t=normalize(game),sf=/スト6|sf6|streetfighter6|ストリートファイター6/.test(t),mh=/モンハン|ワイルズ|wilds|monsterhunter/.test(t),ff=/ff14|ffxiv|ファイナルファンタジー14|ファイナルファンタジーxiv/.test(t);
 // Heuristic reference tiers, not measured per-game FPS. The benchmark scale is shared by GeForce and Radeon.
 const targets=mh?{max:'RTX 5080',standard:'RTX 5060 Ti 8GB',minimum:'RTX 5060'}:ff?{max:'RTX 5080',standard:'RTX 5060',minimum:'RTX 4060'}:sf?{max:'RTX 5070 Ti',standard:'RTX 4060',minimum:'RX 6600'}:{max:'RTX 5080',standard:'RTX 5060',minimum:'RTX 3050'};
 return {...base,gameSpecific:sf||mh||ff,gpu:targets[q],ram:q==='max'?'32':'16',cpu:q==='max'?'Ryzen 7':'',ssd:'',desc:'「'+QUALITY_LABELS[q]+'」の構成目安。GPUの同一試験で目安スコアの95%以上、メモリ'+(q==='max'?'32':'16')+'GB以上で絞り込みます。'+(!sf&&!mh&&!ff?'このゲーム固有の動作要件は未確認です。':'')+'実動作・画質を保証するものではありません。ノート版や未計測GPUは要確認。'};
}
function guideText(){const g=getGuide();return (g.name?g.name+'向け：'+[g.gpu,g.cpu,g.ram&&g.ram+'GB',g.ssd&&capacity(g.ssd)].filter(Boolean).join(' / ')+'。':'')+g.desc+' ※性能分類は参考です。'}
function summary(c=criteria){return [c.game&&'用途 '+c.game,c.quality&&'品質 '+(QUALITY_LABELS[c.quality]||c.quality),c.budget&&money(c.budget)+' 以下',c.budgetMode==='cheap'?'できるだけ安く':null,c.type==='desktop'?'デスクトップ':c.type==='laptop'?'ノート':null,c.gpu,c.cpu,c.ram&&'メモリ '+c.ram+'GB以上',c.ssd&&'SSD '+capacity(c.ssd)+'以上',c.resolution,c.condition==='new'?'新品':c.condition==='used'?'中古':'新品・中古',c.free&&'条件 '+c.free].filter(Boolean)}
function queryString(){const g=getGuide();const gaming=!!(criteria.game||criteria.gpu);const type=criteria.type==='laptop'?(gaming?'ゲーミングノートPC':'ノートパソコン'):criteria.type==='desktop'?(gaming?'ゲーミング デスクトップPC':'デスクトップパソコン'):(gaming?'ゲーミングPC':'パソコン');return [type,criteria.gpu||((criteria.quality||autoGuide)?g.gpu:''),criteria.cpu,criteria.free].filter(Boolean).join(' ').slice(0,160)}
function refreshConditions(){
 updateChoiceButtons();$('guide').textContent=guideText();const pills=summary();const g=getGuide();if(criteria.quality&&g.gpu)pills.push('品質目安 '+g.gpu+'相当以上 / '+g.ram+'GB');else if(autoGuide&&!criteria.gpu&&g.gpu)pills.push('GPUの目安 '+g.gpu);$('queryArea').replaceChildren(...pills.map(x=>node('span','query-pill',x)));
 const q=queryString();const manualQuery=[q,criteria.ram&&criteria.ram+'GB',criteria.ssd&&capacity(criteria.ssd),criteria.condition==='used'?'中古':criteria.condition==='new'?'新品':'',criteria.budget&&criteria.budget+'円以下'].filter(Boolean).join(' ');
 renderResultConditions();$('links').replaceChildren(link('Yahoo!ショッピング','https://shopping.yahoo.co.jp/search?p='+encodeURIComponent(q)+(criteria.budget?'&price_to='+encodeURIComponent(criteria.budget):'')),link('楽天市場','https://search.rakuten.co.jp/search/mall/'+encodeURIComponent(q)+'/'),link('価格.com / BTO','https://www.google.com/search?q='+encodeURIComponent('価格.com BTO '+manualQuery)),link('BTOメーカー','https://www.google.com/search?q='+encodeURIComponent(manualQuery+' (GALLERIA OR HP OMEN OR マウスコンピューター OR パソコン工房 OR FRONTIER OR arkhive OR ZEFT OR ASUS OR MSI OR Alienware OR G-GEAR OR G-Master)')));renderResults();renderComparison();save()
}
function takeMessage(raw,autoSearch=true){
 readFields();const t=raw.normalize('NFKC').trim(),before=JSON.stringify(criteria);chat('user',raw);
 const games=[[/FF14|FFXIV|ファイナルファンタジー\s*(?:14|XIV)/i,'FF14'],[/スト(?:リートファイター)?\s*6|street fighter\s*6|SF6/i,'スト6'],[/モンハン(?:ワイルズ)?|monster hunter wilds/i,'モンハンワイルズ'],[/Apex(?: Legends)?|エーペックス/i,'Apex Legends'],[/VALORANT|ヴァロラント/i,'VALORANT'],[/マイクラ|Minecraft/i,'Minecraft'],[/フォートナイト|Fortnite/i,'Fortnite'],[/Cyberpunk\s*2077|サイバーパンク/i,'Cyberpunk 2077']];
 const found=games.filter(([re])=>re.test(t)).map(([,name])=>name);if(found.length)criteria.game=[...new Set([...criteria.game.split(/[、,]/).map(x=>x.trim()).filter(Boolean),...found])].join('、');
 const gameClause=t.match(/(?:ゲーム|用途)\s*[:：=]\s*([^、。\n]+)/i)||t.match(/([^、。\n]{2,45}?)(?:を遊びたい|をプレイしたい|で遊びたい)/);if(gameClause&&!found.length)criteria.game=gameClause[1].trim();
 const budget=t.match(/(\d+(?:\.\d+)?)\s*万\s*(?:円)?/)||t.match(/(\d[\d,]{3,})\s*円/);if(budget){criteria.budget=String(Math.round(Number(budget[1].replace(/,/g,''))*(budget[0].includes('万')?10000:1)));criteria.budgetMode=''}
 if(/予算(?:指定|上限)?(?:なし|解除)|予算は気にしない/.test(t)){criteria.budget='';criteria.budgetMode=''}
 if(!budget&&/できるだけ安く|なるべく安く|最安(?:で|重視)/.test(t)){criteria.budget='';criteria.budgetMode='cheap'}
 if(/とりあえず動けば|動けばいい|動けば十分/.test(t))criteria.quality='minimum';else if(/通常品質/.test(t))criteria.quality='standard';else if(/最強/.test(t))criteria.quality='max';
 const gpu=t.match(/(?:GeForce\s*)?(RTX|GTX)\s*[- ]?(\d{4})(?:\s*(Ti)(?:\s*(SUPER))?|\s*(SUPER))?/i)||t.match(/(?:Radeon\s*)?(RX)\s*[- ]?(\d{4})(?:\s*(XTX|XT|GRE))?/i)||t.match(/(Arc)\s*([AB]\d{3})/i);if(gpu)criteria.gpu=[gpu[1].toUpperCase(),gpu[2],gpu[3]&&(/ti/i.test(gpu[3])?'Ti':gpu[3].toUpperCase()),gpu[4]||gpu[5]].filter(Boolean).join(' ');
 if(/(?:グラボ|GPU)(?:は|の指定)?(?:指定なし|おまかせ|解除)/i.test(t)){criteria.gpu='';autoGuide=false;}
 const cpu=t.match(/(?:AMD\s*)?Ryzen\s*[3579](?:\s*\d{4}[A-Z0-9]*)?/i)||t.match(/(?:Intel\s*)?Core\s*(?:Ultra\s*[579]|i[3579])(?:\s*[- ]?\d{3,5}[A-Z0-9]*)?/i)||t.match(/\bi[3579]\s*[- ]?\d{0,5}[A-Z0-9]*/i);if(cpu)criteria.cpu=cpu[0].replace(/^AMD\s*|^Intel\s*/i,'').replace(/\s+/g,' ').trim();
 if(/CPU(?:は|の指定)?(?:指定なし|おまかせ|解除)/i.test(t))criteria.cpu='';
 let ram=t.match(/(?:メモリ|RAM)\s*(?:は|:|=)?\s*(16|32|64|128)\s*(?:GB)?/i)||t.match(/\b(16|32|64|128)\s*GB\s*(?:メモリ|RAM)/i);if(ram)criteria.ram=ram[1];
 let ssd=t.match(/(?:SSD|ストレージ)\s*(?:は|:|=)?\s*(\d+(?:\.\d+)?)\s*(TB|GB)/i)||t.match(/(\d+(?:\.\d+)?)\s*(TB|GB)\s*SSD/i);if(ssd){const c=Number(ssd[1])*(ssd[2].toUpperCase()==='TB'?1000:1);criteria.ssd=String([500,1000,2000,4000].find(x=>x>=c)||4000)}
 if(/ノート|ラップトップ/.test(t))criteria.type='laptop';if(/デスクトップ|タワー/.test(t))criteria.type='desktop';
 if(/新品/.test(t))criteria.condition='new';if(/中古/.test(t))criteria.condition=/中古でも|新品.*中古|中古も|どちらでも/.test(t)?'':'used';
 if(/4k/i.test(t))criteria.resolution='4K';else if(/wqhd|1440p/i.test(t))criteria.resolution='WQHD';else if(/フルHD|1080p|FHD/i.test(t))criteria.resolution='フルHD';
 const free=t.match(/(?:条件|キーワード|希望)\s*[:：=]\s*(.+)/i);if(free)pushFree(free[1]);
 const extra=[[/静音/,'静音'],[/小型|コンパクト/,'小型'],[/白(?:色|い|ケース)?/,'白'],[/黒(?:色|い|ケース)/,'黒'],[/Windows\s*11/i,'Windows 11'],[/光らない/,'非RGB'],[/配信/,'配信'],[/動画編集/,'動画編集'],[/ドスパラ|GALLERIA|ガレリア/i,'ドスパラ'],[/マウスコンピューター|G-Tune/i,'マウスコンピューター'],[/パソコン工房|LEVEL∞/i,'パソコン工房'],[/\bHP\b|OMEN|ヒューレット/i,'HP'],[/FRONTIER|フロンティア/i,'FRONTIER'],[/arkhive|アーク/i,'アーク'],[/SEVEN|ZEFT|セブン/i,'SEVEN'],[/サイコム|Sycom|G-Master/i,'サイコム'],[/ASUS|エイスース|ROG|TUF Gaming/i,'ASUS'],[/MSI|エムエスアイ/i,'MSI'],[/Dell|デル|Alienware|エイリアンウェア/i,'Dell'],[/TSUKUMO|ツクモ|G-GEAR/i,'TSUKUMO']];
 for(const [re,word] of extra)if(re.test(t))pushFree(word);
 if(/(?:フリー条件|追加条件|キーワード)(?:を)?(?:クリア|解除|なし)/.test(t))criteria.free='';
 const changed=before!==JSON.stringify(criteria);
 if(!changed&&!found.length&&!gpu&&!cpu&&!budget&&!ram&&!ssd&&!/検索|比較|候補|おすすめ|どれ|選ぶ|提案|教えて|性能|最強|通常品質|とりあえず動けば|できるだけ安く|なるべく安く/.test(t)){pushFree(t);}
 writeFields();
 let answer='よし、だいぶ分かってきたぞ！';
 const g=getGuide();
 if(g.gpu&&!criteria.gpu&&autoGuide)answer+='\n'+g.name+'なら '+g.gpu+' が探す目安じゃ。';
 if(!criteria.game&&!criteria.gpu&&!criteria.cpu)answer+='\n遊びたいゲームを教えてくれ！';
 else if(!criteria.budget&&criteria.budgetMode!=='cheap'&&autoSearch)answer+='\n予算はどれくらいじゃ？';
 else answer+=autoSearch?'\nこの条件で探してみるか？':'\nさっそく探すぞ！';
 chat('ai',answer);
 if(autoSearch&&/検索して|候補を(?:出|表示|検索)|比較して/.test(t))search();
}
function parseSpecs(text){
 const t=str(text).normalize('NFKC');
 const gpu=t.match(/(?:GeForce\s*)?(RTX|GTX)\s*[- ]?(\d{4})(?:\s*(Ti)(?:\s*(SUPER))?|\s*(SUPER))?/i)||t.match(/(?:Radeon\s*)?(RX)\s*[- ]?(\d{4})(?:\s*(XTX|XT|GRE))?/i)||t.match(/(Arc)\s*([AB]\d{3})/i);
 const cpu=t.match(/(?:AMD\s*)?Ryzen\s*[3579](?:\s*\d{4}[A-Z0-9]*)?/i)||t.match(/(?:Intel\s*)?Core\s*(?:Ultra\s*[579]|i[3579])(?:\s*[- ]?\d{3,5}[A-Z0-9]*)?/i)||t.match(/\bi[3579][- ]\d{4,5}[A-Z0-9]*/i);
 const ram=t.match(/(?:メモリ|RAM|DDR[345])\s*(?:容量)?\s*[:：=]?\s*(\d{1,3})\s*GB/i)||t.match(/\b(\d{1,3})\s*GB\s*(?:メモリ|RAM|DDR[345])/i)||t.match(/(?:^|[\/／,、 ])(16|32|64|128)\s*GB(?:[\/／,、 ]|$)/i);
 const ssd=t.match(/(?:SSD|NVMe)\s*(?:容量)?\s*[:：=]?\s*(\d+(?:\.\d+)?)\s*(TB|GB)/i)||t.match(/(\d+(?:\.\d+)?)\s*(TB|GB)\s*(?:SSD|NVMe)/i);
 return {gpu:gpu?[gpu[1].toUpperCase(),gpu[2],gpu[3]&&(/ti/i.test(gpu[3])?'Ti':gpu[3].toUpperCase()),gpu[4]||gpu[5]].filter(Boolean).join(' '):'',cpu:cpu?cpu[0].replace(/^AMD\s*|^Intel\s*/i,'').trim():'',ram:ram?Number(ram[1]):0,ssd:ssd?Number(ssd[1])*(ssd[2].toUpperCase()==='TB'?1000:1):0};
}
function assess(p){
 const checks=[],c=demoMode?demoCriteria:criteria;
 const eq=(label,want,actual)=>{if(!want)return;let match=normalize(actual).includes(normalize(want));if(label==='GPU'){const model=v=>normalize(v).match(/(?:rtx|gtx|rx)\d{4}(?:ti(?:super)?|super|xtx|xt|gre)?|arc[ab]\d{3}/)?.[0]||'';const w=model(want),a=model(actual);if(w&&a){match=w===a;const vram=normalize(want).match(/(\d+)gb/);if(vram)match=match&&normalize(actual).includes(vram[0]);if(/laptop|ノート/.test(normalize(want)))match=match&&/laptop|ノート/.test(normalize(actual))}}checks.push({label,status:!actual?'unknown':match?'match':'miss'})};
 const min=(label,want,actual)=>{if(!want)return;checks.push({label,status:!n(actual)?'unknown':n(actual)>=n(want)?'match':'miss'})};
 if(c.budget)checks.push({label:'予算',status:!p.price?'unknown':p.price<=n(c.budget)?'match':'miss'});
 eq('GPU',c.gpu,p.gpu);eq('CPU',c.cpu,p.cpu);min('メモリ',c.ram,p.ram);min('SSD',c.ssd,p.ssd);
 if(!demoMode&&QUALITY_LABELS[c.quality]){const g=getGuide(c.game),target=gpuScore(g.gpu),actual=p.type==='desktop'?gpuScore(p.gpu,p.type):null;checks.push({label:'品質目安（GPU）',status:target===null||actual===null?'unknown':actual>=target*.95?'match':'miss'});if(n(c.ram)<n(g.ram))min('品質目安（メモリ）',g.ram,p.ram)}
 if(c.condition)checks.push({label:'商品状態',status:!p.condition||p.condition==='未確認'?'unknown':p.condition===(c.condition==='new'?'新品':'中古')?'match':'miss'});
 if(c.type){const t=normalize(p.name+' '+p.description),type=p.type||(/ノート|laptop|notebook|ラップトップ/.test(t)?'laptop':/デスクトップ|desktop|タワー|ミドルタワー/.test(t)?'desktop':'');checks.push({label:'PC種類',status:!type?'unknown':type===c.type?'match':'miss'})}
 if(c.free)checks.push({label:'フリー条件',status:c.free.split(/[\s、,]+/).filter(Boolean).every(x=>normalize(p.name+' '+p.description+' '+p.store+' '+makerLabel(p)+' '+makerAliases(p)+' '+p.gpu+' '+p.cpu+' '+str(p.os)+' '+osLabel(p)).includes(normalize(x)))?'match':'unknown'});
 return {score:checks.reduce((s,c)=>s+(c.status==='match'?2:c.status==='miss'?-3:0),0),checks};
}
function gameRank(p){
 if(demoMode||(!autoGuide&&!criteria.quality)||criteria.gpu)return 0;
 const target=gpuScore(getGuide().gpu),actual=gpuScore(p.gpu,p.type);
 if(target===null||actual===null)return 0;
 // Use the same native-raster reference for both brands, not model-number size.
 const ratio=actual/target;
 return ratio>=0.95?6-Math.min(Math.max(0,ratio-1)*3,4):-Math.min((1-ratio)*12,4);
}
function candidateRank(p){
 // A missing comparable gaming score is not better than a measured, lower score.
 const unknown= !demoMode&&(autoGuide||criteria.quality)&&!criteria.gpu&&gpuScore(getGuide().gpu)!==null&&gpuScore(p.gpu,p.type)===null;
 return assess(p).score*20+(unknown?-5:gameRank(p));
}
function priceText(p){return money(p.price)+(p.priceNote||(['in_stock','orderable'].includes(p.liveState)&&!freshLive(p)?'（以前の確認価格）':''))}
function ageDays(day){const t=Date.parse(str(day).slice(0,10)+'T00:00:00+09:00');return Number.isFinite(t)?Math.max(0,Math.floor((Date.now()-t)/86400000)):Infinity}
const freshLive=p=>['in_stock','orderable'].includes(p.liveState)&&Number.isFinite(Date.parse(p.liveCheckedAt))&&Date.now()-Date.parse(p.liveCheckedAt)<5*60_000&&Date.parse(p.liveCheckedAt)<=Date.now()+60_000;
const jstTime=v=>{try{return new Intl.DateTimeFormat('ja-JP',{timeZone:'Asia/Tokyo',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).format(new Date(v))}catch{return '未確認'}};
function publishedStock(p){if(p.liveState==='unavailable')return '販売終了・在庫なし等（再確認済み）';if(freshLive(p))return p.stock;if(p.liveState==='in_stock'||p.liveState==='orderable')return '最新確認が必要（以前の在庫表示）';if(p.liveState==='unknown')return '現在の在庫・価格未確認';return p.checkedAt&&ageDays(p.checkedAt)>7?'掲載が古い・現在の在庫は要確認':p.stock||'在庫未確認'}
function stockPool(){return liveMode&&!showUnverified?catalogPool.filter(freshLive):catalogPool}
function liveCandidate(p){return demoMode||!liveMode||showUnverified||freshLive(p)}
function refreshStockMatches(){const pool=stockPool(),{exact,matched}=candidatePlan(pool);matchedIds=new Set(matched.map(p=>p.id));offers=uniqueProducts([...matched,...offers.filter(p=>selected.includes(p.id))]);return {exact,matched,pool}}
function renderLiveStatus(){
 const box=$('liveStatus');box.hidden=demoMode||!liveSummary;if(box.hidden)return;
 const live=liveMode,stats=liveSummary.stats||{},confirmed=catalogPool.filter(freshLive).length;
 $('liveLabel').textContent=searching?'🔄 販売店に確認中…':live?(confirmed?'🟢 在庫・価格確認済み '+confirmed+'台':'🟠 確認できる在庫なし'):'🟠 保存版・在庫未確認';
 $('liveLabel').className='live-label '+(!searching&&live&&confirmed?'live-ok':'live-warn');
 $('liveDetail').textContent=searching?'販売ページを順番にチェックしています。しばらくお待ちください。':live?('確認 '+jstTime(liveSummary.checkedAt)+' ｜ 未確認 '+(catalogPool.length-confirmed)+'台 ｜ 販売終了等 '+(stats.excluded||0)+'台除外'+(stats.discovered?' ｜ 新着 '+stats.discovered+'台':'')+' ｜ ページ確認 '+(stats.pages||0)+'件'):'このテスト版は販売店への直接確認ができません。以前の掲載価格・構成のみ表示しています。';
 $('liveRefresh').disabled=searching;$('liveRefresh').textContent=live?'↻ 最新に更新':'↻ 再確認';$('liveUnknown').hidden=!live;$('liveUnknown').textContent=showUnverified?'確認済みだけ表示':'未確認の候補も見る';$('liveUnknown').setAttribute('aria-pressed',String(showUnverified));
}
function scheduleLiveRefresh(){
 if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=null;
 if(typeof window==='undefined'||!liveMode||demoMode)return;
 refreshTimer=setTimeout(()=>{if(currentView==='results'&&!demoMode&&!searching&&document.visibilityState!=='hidden'&&!$('performanceModal').open)search({refresh:true});else scheduleLiveRefresh()},180000);
}
const MAKERS={
 'HP':['HP・OMEN','ヒューレットパッカード OMEN オーメン HyperX'],
 'ドスパラ':['GALLERIA（ガレリア）','ドスパラ GALLERIA ガレリア'],
 'マウスコンピューター':['マウス・G-Tune','マウスコンピューター G-Tune NEXTGEAR マウス'],
 'パソコン工房':['パソコン工房・LEVEL∞','パソコン工房 LEVEL∞ レベルインフィニティ'],
 'FRONTIER':['FRONTIER','フロンティア'],
 'アーク':['アーク・arkhive','ARK arkhive アーク'],
 'SEVEN':['SEVEN・ZEFT','セブン ZEFT'],
 'サイコム':['サイコム・G-Master','Sycom G-Master'],
 'ASUS':['ASUS・TUF / ROG','エイスース TUF ROG'],
 'MSI':['MSI','エムエスアイ'],
 'Dell':['Dell・Alienware','デル エイリアンウェア Alienware'],
 'TSUKUMO':['ツクモ・G-GEAR','TSUKUMO G-GEAR ツクモ']
};
const makerLabel=p=>MAKERS[p.store]?.[0]||p.store||'販売店未確認';
const makerAliases=p=>MAKERS[p.store]?.[1]||'';
function uniqueProducts(list){const seen=new Set();return list.filter(p=>p&&p.id&&!seen.has(p.id)&&seen.add(p.id))}
function productList(){return uniqueProducts(demoMode?demoItems:[...(matchedIds?offers.filter(p=>matchedIds.has(p.id)):offers),...manual])}
function allProducts(includeDemo=true){return uniqueProducts(demoMode&&includeDemo?demoItems:[...catalogPool,...offers,...manual])}
const exactMatch=p=>assess(p).checks.every(x=>x.status==='match');
const byMatch=(a,b)=>candidateRank(b)-candidateRank(a)||(a.price||Infinity)-(b.price||Infinity);
function balancedSort(list){
 // Keep actual matches above imperfect matches; alternate makers inside each group.
 const out=[];
 for(const group of [list.filter(exactMatch),list.filter(p=>!exactMatch(p))]){
  const buckets=new Map();
  for(const p of group.sort(byMatch)){const k=p.store||'その他';if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(p)}
  while([...buckets.values()].some(q=>q.length))for(const q of [...buckets.values()].filter(q=>q.length).sort((a,b)=>byMatch(a[0],b[0])))out.push(q.shift());
 }
 return out;
}
function nearMatches(pool,limit=20){
 const ranked=[...pool].sort(byMatch),best=ranked.length?assess(ranked[0]).score:0;
 return performanceBalance(ranked.filter(p=>assess(p).score>=best-2)).ordered.slice(0,limit);
}
// Budget is a hard constraint. Cheap mode means a narrow price band around the
// cheapest setup that meets the requested conditions, not unlimited budget.
const budgetEligible=p=>!criteria.budget||(n(p.price)>0&&n(p.price)<=n(criteria.budget));
const CHEAP_MARGIN=.15,CHEAP_MAX_ADD=30000;
function candidatePlan(pool){
 const within=pool.filter(budgetEligible),allExact=within.filter(exactMatch);
 const candidates=allExact.length?allExact:nearMatches(within,Infinity);
 const cheap=criteria.budgetMode==='cheap'&&!criteria.budget,priced=candidates.filter(p=>n(p.price)>0);
 const floor=cheap&&priced.length?Math.min(...priced.map(p=>n(p.price))):null;
 const band=floor==null?null:{min:floor,max:floor+Math.min(Math.floor(floor*CHEAP_MARGIN),CHEAP_MAX_ADD)};
 const affordable=p=>!cheap||(band&&n(p.price)>=band.min&&n(p.price)<=band.max);
 const exact=allExact.filter(affordable),matched=candidates.filter(affordable);
 return {within,allExact,exact,matched,cheap,band,affordable,reference:!allExact.length,overBudget:pool.length>0&&!within.length};
}
function renderPricePolicy(plan){
 const el=$('pricePolicy');el.hidden=demoMode||searching||(!plan.cheap&&!criteria.budget);if(el.hidden){el.textContent='';return}
 if(plan.cheap){
  el.textContent=plan.band?(plan.reference?'条件一致なし・参考候補の':'条件に合う')+'最安 '+money(plan.band.min)+' ｜ 比較対象 '+money(plan.band.min)+'〜'+money(plan.band.max)+'（最安＋15％以内・最大3万円）':'価格が確認できる'+(plan.reference?'参考':'条件一致')+'候補がありません。';
 }else el.textContent='予算上限 '+money(n(criteria.budget))+' ｜ 予算超過・価格未確認のPCは表示しません。';
}
function renderMakerChoices(plan=candidatePlan(stockPool())){
 const section=$('makerChoices'),buttons=$('makerButtons'),info=$('makerInfo');
 section.hidden=demoMode||!stockPool().length;buttons.replaceChildren();info.hidden=true;info.textContent='';
 if(section.hidden)return;
 const counts=new Map(),exactIds=new Set(plan.exact.map(p=>p.id));
 for(const p of stockPool()){const k=p.store;if(!counts.has(k))counts.set(k,{all:0,exact:0});const v=counts.get(k);v.all++;if(exactIds.has(p.id))v.exact++}
 if(makerFilter&&!counts.has(makerFilter))makerFilter='';
 const make=(k,label,exact,all)=>{
  const active=makerFilter===k,b=node('button','maker-chip'+(active?' active':'')+(!exact&&k?' no-exact':''));
  b.type='button';b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',label+'、条件一致 '+exact+'件、掲載 '+all+'件');
  b.append(node('span','maker-name',label),node('span','maker-count',exact?exact+'件':k?'条件外':'0件'));
  b.onclick=()=>{makerFilter=k;renderResults()};buttons.append(b);
 };
 make('','すべて',plan.exact.length,stockPool().length);
 const order=['HP','ドスパラ',...Object.keys(MAKERS).filter(k=>k!=='HP'&&k!=='ドスパラ')];
 for(const [k,v] of [...counts].sort((a,b)=>(order.indexOf(a[0])<0?99:order.indexOf(a[0]))-(order.indexOf(b[0])<0?99:order.indexOf(b[0]))))make(k,makerLabel({store:k}),v.exact,v.all);
 if(makerFilter){const v=counts.get(makerFilter);info.hidden=false;info.textContent=makerLabel({store:makerFilter})+'：条件一致 '+v.exact+'件 / 掲載 '+v.all+'件。'+(!v.exact?(plan.cheap?(plan.matched.some(p=>p.store===makerFilter)?'条件一致はありません。最安付近の参考候補のみ表示します。':'最安付近の価格帯に一致する候補はありません。'):criteria.budget?'予算内で近い候補のみ表示します。予算超過は除外します。':'近い候補がある場合のみ、条件違いを明示して表示します。'):'条件に合う候補を表示します。')}
}
function visibleProducts(plan=candidatePlan(stockPool())){
 if(demoMode)return productList();
 if(!makerFilter){
  const allowed=productList().filter(p=>budgetEligible(p)&&plan.affordable(p));
  // Registered comparisons stay saved; do not let manually added off-condition PCs
  // displace the verified recommendations.
  return plan.exact.length?allowed.filter(exactMatch):allowed;
 }
 if(plan.cheap)return plan.matched.filter(p=>p.store===makerFilter);
 const group=plan.within.filter(p=>p.store===makerFilter),exact=group.filter(exactMatch);
 return exact.length?exact:nearMatches(group,20);
}
// Candidate-only rankings: unique models, descending performance, dense ties. CPU uses one common benchmark.
function candidateRankings(list){
 const maps={gpu:new Map(),cpu:new Map()},groups={gpu:[],cpu:[]};
 const gpuLookup=p=>rankEntry(p.gpu,'gpu',p.type);
 function addGroup(kind,ps,lookup,title,secondary=false,unit='点'){
  const byModel=new Map(),ids=new Map(),remaining=[];
  for(const p of ps){const e=lookup(p);if(!e){remaining.push(p);continue}if(!byModel.has(e.name))byModel.set(e.name,{...e,count:0});byModel.get(e.name).count++;ids.set(p.id,e.name)}
  const rows=[...byModel.values()].sort((a,b)=>(b.score??-1)-(a.score??-1)||a.name.localeCompare(b.name));let rank=0,last=Infinity;
  for(const row of rows){if(row.score!==last){rank++;last=row.score}row.rank=rank;row.secondary=secondary;row.unit=unit;const data={...row,rank,secondary,title,score:row.score,unit};for(const [id,name] of ids)if(name===row.name)maps[kind].set(id,data)}
  if(rows.length)groups[kind].push({title,secondary,rows});
  return remaining;
 }
 const gUnknown=addGroup('gpu',list,gpuLookup,'WQHDゲーム性能');
 addGroup('cpu',list,p=>cpuMark(p.cpu),'PassMark CPU Mark・総合性能');
 const unknownRow=(ps,kind)=>{const m=new Map();for(const p of ps){const name=p[kind]||'型番未確認',key=normalize(name)+'|'+(p.type||'未確認');if(!m.has(key))m.set(key,{name:name+(p.type==='laptop'?'（ノート）':''),count:0,reference:kind==='cpu'?cpuBrief(cpuDetail(name,p.type)):''});m.get(key).count++;maps[kind].set(p.id,{rank:null})}return [...m.values()]};
 return {maps,groups,unknown:{gpu:unknownRow(gUnknown,'gpu'),cpu:[]}};
}
// Balance uses exactly the same ordinal component rankings shown in the candidate panel.
 // First choose from the whole filtered pool, then recompute the displayed subset so its
 // 1..N ranks, rank sums and card order agree. Never substitute a made-up GPU benchmark.
function performanceBalance(list,rankings=candidateRankings(list)){
 const totals=new Map();
 for(const p of list){
  const g=rankings.maps.gpu.get(p.id),c=rankings.maps.cpu.get(p.id);
  const gpu=g?.rank??null,cpu=c&&!c.provisional?c.rank:null;
  const missing=Number(gpu==null)+Number(cpu==null),known=[gpu,cpu].filter(r=>r!=null);
  totals.set(p.id,{gpu,cpu,missing,estimated:!!c?.estimated,sum:missing?null:gpu+cpu,known:known.reduce((a,b)=>a+b,0),worst:known.length?Math.max(...known):0});
 }
 // Known pairs first; then rank sum (lower is better), then weaker component.
 // Price breaks only exact balance ties and does not determine the performance rank.
 const compare=(a,b)=>a.missing-b.missing||a.known-b.known||a.worst-b.worst;
 const ordered=[...list].sort((a,b)=>compare(totals.get(a.id),totals.get(b.id))||(a.price||Infinity)-(b.price||Infinity)||str(a.id).localeCompare(str(b.id)));
 let rank=0,prev=null;
 for(const p of ordered){const row=totals.get(p.id);if(!prev||compare(prev,row)!==0)rank++;row.rank=rank;prev=row}
 return {ordered,totals};
}
function balanceBadge(row){
 const el=node('span','balance-badge'+(row.missing?' balance-provisional':row.estimated?' balance-reference':row.rank===1?' balance-first':''),(row.missing?'総合 暫定':row.estimated?'総合 参考':'総合 ')+row.rank+'位');
 el.title=row.missing?'GPUまたはCPUの性能値が未確認。比較可能なパーツで暫定評価。':'GPU '+row.gpu+'位 ＋ CPU '+row.cpu+'位 ＝ '+row.sum+'（小さいほど上）'+(row.estimated?'・CPUは参考値':'')+'。同点なら弱い側の順位を優先。';
 return el;
}
function rankBadge(rank,kind){
 if(!rank||rank.rank==null)return node('span','candidate-rank-badge rank-unknown',kind==='cpu'?'暫定':'順位外');
 const el=node('span','candidate-rank-badge rank-'+kind+(rank.rank===1&&!rank.provisional&&!rank.estimated?' rank-first':'')+(rank.secondary||rank.estimated?' rank-secondary':'')+(rank.provisional?' rank-unknown':''),(rank.provisional?'暫定 ':rank.estimated?'参考 ':rank.secondary?'別試験 ':'')+rank.rank+'位');el.title=rank.title+'・'+(kind==='cpu'?cpuMarkLabel(rank):rank.score.toFixed(1)+' '+rank.unit)+(rank.referenceModel?'（'+rank.referenceModel+'参照）':'');return el;
}
function renderCandidateRank(list,rankings){
 const aside=$('candidateRanking');aside.hidden=!list.length;if(!list.length)return;
 $('candidateRankCount').textContent='表示中 '+list.length+'台の比較';
 for(const kind of ['gpu','cpu']){
  const wrap=$(kind==='gpu'?'candidateGpuRanks':'candidateCpuRanks');wrap.replaceChildren();
  for(const group of rankings.groups[kind]){
   const section=node('div','candidate-rank-group');section.append(node('small','candidate-rank-basis',group.title));
   for(const r of group.rows){
    const row=node('div','candidate-rank-row'),label=node('div','candidate-rank-label');
    label.append(node('strong','',r.name),node('small','candidate-rank-count',r.count+'台 · '+(kind==='cpu'?cpuMarkLabel(r):r.score.toFixed(1)+' '+r.unit)));
    if(r.referenceModel)label.append(node('small','candidate-rank-ref',r.referenceModel+'参照'));
    row.append(rankBadge({...r,title:group.title},kind),label);section.append(row);
   }
   wrap.append(section);
  }
  if(rankings.unknown[kind].length){
   const section=node('details','candidate-rank-group candidate-rank-unmeasured');section.append(node('summary','candidate-rank-basis','順位外 '+rankings.unknown[kind].length+'型番（展開）'));
   for(const r of rankings.unknown[kind]){const row=node('div','candidate-rank-row'),label=node('div','candidate-rank-label');label.append(node('strong','',r.name),node('small','candidate-rank-count',r.count+'台'));if(r.reference)label.append(node('small','candidate-rank-ref',r.reference));row.append(rankBadge(null,kind),label);section.append(row)}wrap.append(section);
  }
 }
}
function spec(label,value,score=null,p=null,localRank=null){
 const d=p?performanceButton(p,label.toLowerCase(),'spec spec-click',label):node('div','spec');const b=node('b','spec-model',value||'未確認');
 if(p&&localRank)b.append(rankBadge(localRank,label.toLowerCase()));
 d.append(node('small','',label),b);
 if(label==='CPU'&&localRank)d.append(node('small','spec-rank-score',localRank.provisional?'性能順未確定':'CPU Mark '+cpuMarkLabel(localRank)));
 else if(score!==null)d.append(node('small','spec-rank-score',`WQHD比 ${score.toFixed(1)} / 100`));
 if(p&&label==='CPU'&&score===null&&!demoMode){const detail=cpuDetail(value,p.type);if(detail)d.append(node('small','cpu-card-reference',cpuBrief(detail)))}
 if(p)d.append(node('span','spec-open','性能・相場 ↗'));return d
}
function renderResults(){
 const plan=candidatePlan(stockPool());renderMakerChoices(plan);renderPricePolicy(plan);
 const sort=$('sort').value,filter=$('filter').value;
 renderLiveStatus();
 const filtered=visibleProducts(plan).filter(p=>liveCandidate(p)).filter(p=>{const checks=assess(p).checks;return filter==='verified'?checks.length>0&&checks.every(x=>x.status==='match'):filter==='noMiss'?!checks.some(x=>x.status==='miss'):true});
 const list=sort==='balance'?performanceBalance(filtered).ordered:sort==='match'?balancedSort(filtered):filtered.sort((a,b)=>sort==='price'?(a.price||Infinity)-(b.price||Infinity):sort==='high'?(b.price||0)-(a.price||0):byMatch(a,b));
 const target=$('results'),count=visibleProducts(plan).filter(liveCandidate).length;target.replaceChildren();$('candidateRanking').hidden=true;$('shownCount').textContent='';$('candidateCount').textContent=count;$('candidateCount').hidden=count===0;$('resultTools').hidden=count===0&&!catalogPool.length; if(!list.length){if(count||catalogPool.length||liveMode)target.append(node('div','empty',liveMode&&!showUnverified&&!stockPool().length?'販売店で在庫・価格を確認できたPCはありません。未確認の候補も見る、または公式販売ページで確認してください。':criteria.budget&&(!plan.within.length||makerFilter)?'予算内でこの表示条件に一致する候補がありません。':plan.cheap?'最安付近の価格帯でこの表示条件に一致する候補がありません。':'この表示条件に一致する候補がありません。'));return}
 const limit=demoMode?Infinity:Number($('limit').value)||Infinity; $('shownCount').textContent=list.length>limit?`表示 ${limit} / ${list.length}件`:list.length?`表示 ${list.length}件`:''; const visible=list.slice(0,limit);if(!demoMode&&plan.cheap&&sort==='balance'&&visible.length){const cheapest=filtered.reduce((a,b)=>(n(a.price)||Infinity)<=(n(b.price)||Infinity)?a:b);if(!visible.some(p=>p.id===cheapest.id))visible[visible.length-1]=cheapest;}const rankings=candidateRankings(visible),balance=performanceBalance(visible,rankings),shown=sort==='balance'?balance.ordered:visible;renderCandidateRank(shown,rankings); for(const p of shown){const card=node('article','candidate'+(selected.includes(p.id)?' selected':'')),top=node('div','product-top'),imgUrl=safeUrl(p.image);
 const {checks}=assess(p),yes=checks.filter(x=>x.status==='match').length,no=checks.filter(x=>x.status==='miss').length,unknown=checks.filter(x=>x.status==='unknown').length;
 const lead=node('div','candidate-lead'),badgeText=no?'条件違い '+no+'件':checks.length&&yes===checks.length?(p.liveState==='unknown'?'参考：指定条件に一致':'✓ 指定条件に一致'):unknown?'要確認 '+unknown+'件':'条件未指定';
 const overall=balance.totals.get(p.id),balanceTag=node('div','balance-tag');
 balanceTag.append(balanceBadge(overall),node('small','balance-sum',overall.sum==null?'性能未確認あり':'順位合計 '+overall.sum));
 lead.append(balanceTag,node('span','match-badge '+(no?'bad':unknown?'pending':yes?'good':''),badgeText));card.append(lead);
 if(imgUrl){const img=node('img','product-photo');img.src=imgUrl;img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';img.onerror=()=>img.replaceWith(node('div','product-icon','🖥️'));top.append(img)}else top.append(node('div','product-icon','🖥️'));
 const name=node('div');name.append(node('h3','',p.name),node('div','store',makerLabel(p)));top.append(name);const priceEl=node('div','price',money(p.price));const priceNote=p.priceNote||(['in_stock','orderable'].includes(p.liveState)&&!freshLive(p)?'（以前の確認価格）':'');if(priceNote)priceEl.append(node('small','price-note',priceNote));if(!demoMode&&plan.band&&p.price===plan.band.min)priceEl.append(node('small','cheapest-label',plan.reference?'参考候補内 最安':'条件内 最安'));card.append(top,priceEl);
 const specs=node('div','specs');specs.append(spec('GPU',p.gpu,p.type!=='desktop'?null:gpuScore(p.gpu,p.type),p,rankings.maps.gpu.get(p.id)),spec('CPU',p.cpu,demoMode||p.type!=='desktop'?null:cpuScore(p.cpu),p,rankings.maps.cpu.get(p.id)),spec('メモリ',p.ram?p.ram+' GB':'未確認'),spec('SSD',capacity(p.ssd)));const os=spec('OS',osLabel(p));os.className='spec os-spec';if(p.osSourceUrl)os.title='OS掲載情報：'+(str(p.osCheckedAt).slice(0,10)||'確認日不明');specs.append(os);card.append(specs);
 const matchLine=node('div','match');if(!demoMode&&!criteria.quality&&autoGuide&&!criteria.gpu&&getGuide().gpu){const rank=gameRank(p);matchLine.append(node('span','check-pill '+(rank>0?'matching':'unknown'),rank>0?'GPU目安の範囲（参考）':rank<0?'GPU目安より下（参考）':'GPU目安は要確認'))}for(const check of checks)matchLine.append(node('span','check-pill '+({match:'matching',miss:'missing',unknown:'unknown'}[check.status]),({match:'✓ ',miss:'× ',unknown:'? '}[check.status])+check.label));if(!checks.length)matchLine.append(node('span','check-pill','条件指定なし'));card.append(matchLine);
 const stockEl=node('div','stock '+(freshLive(p)?'stock-live':p.liveState?'stock-unverified':''),publishedStock(p));if(freshLive(p)&&safeUrl(p.liveSourceUrl))stockEl.append(link('確認元 ↗',p.liveSourceUrl));card.append(stockEl,node('div','source',[p.source,p.condition,p.tax,p.liveCheckedAt?'確認 '+jstTime(p.liveCheckedAt):p.checkedAt&&'掲載記録 '+str(p.checkedAt).slice(0,10),freshLive(p)&&!p.specsVerified?'構成は以前の掲載記録（要確認）':''].filter(Boolean).join(' · ')));
 const actions=node('div','actions'),toggle=node('button','',selected.includes(p.id)?'✓ 比較中':'＋ 比較');toggle.type='button';toggle.setAttribute('aria-pressed',String(selected.includes(p.id)));toggle.onclick=()=>toggleSelection(p);actions.append(toggle);if(safeUrl(p.url))actions.append(link(p.linkType==='list'?'掲載一覧':'販売ページ',p.url));
 if(p.source==='手動登録'||str(p.source).includes('以前の検索')){const del=node('button','','削除');del.type='button';del.onclick=()=>{manual=manual.filter(x=>x.id!==p.id);selected=selected.filter(x=>x!==p.id);renderResults();renderComparison();save()};actions.append(del)}
 card.append(actions);target.append(card);
 }
}
function toggleSelection(p){if(selected.includes(p.id))selected=selected.filter(id=>id!==p.id);else{if(selected.length>=5){$('notice').textContent='比較候補は5件までです。先に選択を解除してください。';return}selected.push(p.id)}renderResults();renderComparison();save()}
function renderComparison(){
 const list=selected.map(id=>allProducts().find(p=>p.id===id)).filter(Boolean),wrap=$('comparison');$('selectedCount').textContent=list.length+'/5件';$('navSelected').textContent=list.length;$('dockCount').textContent=list.length;$('compareDock').hidden=list.length===0;wrap.replaceChildren();
 if(!list.length){$('compareReply').textContent='まずはPC候補から「＋ 比較」で選んでくれ！';wrap.append(node('div','empty','まだPCが選ばれていません。'));return}
 $('compareReply').textContent=list.length===1?'もう1台選べば違いが見えてくるぞ！':'価格やパーツを見比べるのじゃ。黄色がいちばん安いPCじゃぞ！';
 const table=node('table','compare-table'),head=node('thead'),hr=node('tr');hr.append(node('th','','比較項目'));for(const p of list){const th=node('th','',p.name),b=node('button','plain','外す');b.type='button';b.onclick=()=>toggleSelection(p);th.append(node('br'),b);hr.append(th)}head.append(hr);table.append(head);
 const comparedRanks=candidateRankings(list);
 const lowest=Math.min(...list.filter(p=>!liveMode||freshLive(p)).map(p=>p.price||Infinity));const body=node('tbody');
 const rows=[['価格',p=>priceText(p),p=>p.price&&p.price===lowest],['CPU',p=>p.cpu||'未確認'],['GPU',p=>p.gpu||'未確認'],['メモリ',p=>p.ram?p.ram+' GB':'未確認'],['SSD',p=>capacity(p.ssd)],['OS',p=>osLabel(p)],['メーカー・販売店',p=>makerLabel(p)],['状態 / 在庫',p=>[p.condition,publishedStock(p)].filter(Boolean).join(' / ')||'未確認'],['希望条件',p=>assess(p).checks.map(c=>c.label+({match:' ✓',miss:' ×',unknown:' ?'}[c.status])).join(' / ')||'指定なし'],['取得元',p=>p.source||'未確認'],['販売ページ',p=>p.url?'販売ページを確認':'未登録']];
 for(const [label,fn,best] of rows){const tr=node('tr',label==='価格'?'price-row':'');tr.append(node('th','',label));for(const p of list){const td=node('td',best?.(p)?'best':'');if(label==='販売ページ'&&safeUrl(p.url))td.append(link(p.linkType==='list'?'掲載一覧':'商品を見る',p.url));else if(label==='CPU'||label==='GPU'){const b=performanceButton(p,label.toLowerCase(),'compare-perf',label);b.append(node('b','',fn(p)));if(label==='CPU'){const r=comparedRanks.maps.cpu.get(p.id);b.append(node('small','','比較中 '+(r.provisional?'暫定 ':r.estimated?'参考 ':'')+r.rank+'位 · '+cpuMarkLabel(r)))}if(label==='CPU'&&!demoMode){const detail=cpuDetail(p.cpu,p.type);if(detail)b.append(node('small','cpu-card-reference',cpuBrief(detail)))}b.append(node('small','','性能・相場 ↗'));td.append(b)}else td.textContent=fn(p);tr.append(td)}body.append(tr)}table.append(body);wrap.append(table)
}
function rankBtn(part,kind){
 const b=node('button','rank-part '+part.brand+(rankChoice?.name===part.name&&rankChoice?.kind===kind?' chosen':''));
 b.type='button';b.setAttribute('aria-pressed',String(rankChoice?.name===part.name&&rankChoice?.kind===kind));
 const line=node('span','rank-partline'),name=node('span','rank-name',part.name),score=node('b','rank-score',part.cpuMark?cpuMarkLabel(part):part.fps?part.score.toFixed(1)+' fps':part.score.toFixed(1));
 line.append(name,score);const meter=node('span','rank-meter'),fill=node('span','rank-fill');meter.setAttribute('aria-hidden','true');fill.setAttribute('style','width:'+Math.min(100,part.cpuMark?part.score/CPU_MARK_ROWS[0].score*100:part.fps?part.score/CPU_EXTRA[0].score*100:part.score)+'%');meter.append(fill);b.append(line,meter,marketNode(part.name,kind,part.cpuMark&&cpuMobile(part.name)?'laptop':'desktop'));
 b.setAttribute('aria-label',part.name+'、'+(part.cpuMark?cpuMarkLabel(part):part.fps?part.score.toFixed(1)+' FPS':part.score.toFixed(1)+'点')+'、検索条件に選択');
 b.onclick=()=>{rankChoice={name:part.name,kind,type:kind==='cpu'&&part.cpuMark&&cpuMobile(part.name)?'laptop':'desktop'};renderRankTables()};return b;
}
function renderRankTables(){
 const gpu=rankKind==='gpu';$('gpuRanking').hidden=!gpu;$('cpuRanking').hidden=gpu;
 $('rankGpuTab').classList.toggle('active',gpu);$('rankCpuTab').classList.toggle('active',!gpu);
 $('rankGpuTab').setAttribute('aria-pressed',String(gpu));$('rankCpuTab').setAttribute('aria-pressed',String(!gpu));
 if(gpu){
  const header=node('div','gpu-rank-row gpu-rank-head');header.append(node('div','rank-col-title tier','性能帯'),node('div','rank-col-title nvidia','GeForce RTX'),node('div','rank-col-title radeon','Radeon RX'));
  const active=allGpu?GPU_RANK:GPU_RANK.filter(p=>GPU_FEATURED.has(p.name));
  $('gpuRankCount').textContent=(allGpu?'全掲載':'主要')+' '+active.length+'モデル';
  $('gpuRankAll').textContent=allGpu?'主要モデルに戻す −':'旧世代も表示 ＋';$('gpuRankAll').setAttribute('aria-pressed',String(allGpu));
  const rows=GPU_BANDS.filter(([min,max])=>active.some(p=>p.score>=min&&p.score<max)).map(([min,max,label])=>{
   const row=node('div','gpu-rank-row'),tier=node('div','rank-tier'+(min>=73?' top':''));
   tier.append(node('b','',label),node('span','',min===90?'90〜100':min===0?'25未満':min+'〜'+(max-1)+'.9'));row.append(tier);
   // Align nearest benchmark scores across the two vendors, rather than aligning by list position.
   const inBand=active.filter(p=>p.score>=min&&p.score<max);
   const left=inBand.filter(p=>p.brand==='nvidia'),right=inBand.filter(p=>p.brand==='radeon'),pairs=[];
   while(left.length&&right.length){
    let best=[0,0,Infinity];
    left.forEach((a,i)=>right.forEach((b,j)=>{const gap=Math.abs(a.score-b.score);if(gap<best[2])best=[i,j,gap]}));
    pairs.push([left.splice(best[0],1)[0],right.splice(best[1],1)[0]]);
   }
   for(const a of left)pairs.push([a,null]);for(const b of right)pairs.push([null,b]);
   pairs.sort((a,b)=>Math.max(b[0]?.score??0,b[1]?.score??0)-Math.max(a[0]?.score??0,a[1]?.score??0));
   const area=node('div','rank-pair-area');
   for(const [a,b] of pairs){const line=node('div','rank-pair');line.append(a?rankBtn(a,'gpu'):node('div','rank-no-model','—'),b?rankBtn(b,'gpu'):node('div','rank-no-model','—'));area.append(line)}
   row.append(area);return row;
  });
  $('gpuRankTable').replaceChildren(header,...rows);
 }else{
  const renderCpu=(items,id)=>{
   const rows=items.map((p,i)=>{const row=node('div','cpu-rank-row');row.append(node('span','cpu-rank-number',String(i+1)),rankBtn(p,'cpu'));return row});
   $(id).replaceChildren(...rows);
  };
  renderCpu(CPU_MARK_ROWS.filter(p=>CPU_MARK_COMPACT.has(p.name)),'cpuMarkTable');
  const active=allCpu?CPU_RANK:CPU_RANK.filter(p=>CPU_FEATURED.has(p.name));
  $('cpuRankCount').textContent=(allCpu?'全掲載':'主要')+' '+active.length+'モデル';
  $('cpuRankAll').textContent=allCpu?'主要モデルに戻す −':'全モデル表示 ＋';$('cpuRankAll').setAttribute('aria-pressed',String(allCpu));
  renderCpu(active,'cpuRankTable');renderCpu(CPU_EXTRA,'cpuExtraTable');
  $('cpuReferenceList').replaceChildren(...CPU_DETAILS.map(d=>cpuContext(d,true)));
 }
 $('rankSelected').textContent=rankChoice?(rankChoice.kind==='gpu'?'グラボ：':'CPU：')+rankChoice.name+(rankChoice.type==='laptop'?'（ノートPC用）':'（デスクトップ用）'):'型番を押すと検索条件に追加できます。';
 $('rankApply').disabled=!rankChoice;$('rankSelectDock').classList.toggle('has-choice',!!rankChoice);
}
function applyRankSelection(){
 if(!rankChoice)return;
 if(demoMode)stopDemo();readFields();
 const part=rankChoice;criteria[part.kind]=part.name;criteria.type=part.type||'desktop';writeFields();showView('consult');chat('ai',part.name+' を'+(criteria.type==='laptop'?'ノートPC':'デスクトップPC')+'の検索条件に追加したぞ！ 予算などを選んで「相談する」を押すのじゃ。');
 rankChoice=null;
}
function providerStatus(active,txt){$('provider').textContent=txt;$('provider').classList.toggle('ok',active)}
const catalogUrl='https://raw.githubusercontent.com/kakatomaru-cloud/zamajan-online/pc-compare-test-20261227/zamajan-online/public/minigames/pc-compare/catalog.json';
const allowedHosts=new Set(['www.frontier-direct.jp','www.dospara.co.jp','www.mouse-jp.co.jp','www.pc-koubou.jp','www.tsukumo.co.jp','shop.tsukumo.co.jp','www.hp.com','jp.ext.hp.com','www.sycom.co.jp','www.pc-seven.co.jp','pc-seven.co.jp','www.ark-pc.co.jp','store.asus.com','www.dell.com','jpstore.msi.com']);
function allowedListing(url){const u=new URL(url);return u.protocol==='https:'&&(allowedHosts.has(u.hostname)||(u.hostname==='store.shopping.yahoo.co.jp'&&u.pathname.startsWith('/tsukumo-y/')))}
function validCatalog(data){
 if(data?.schemaVersion!==1||!Array.isArray(data.items)||!/^\d{4}-\d{2}-\d{2}$/.test(data.updatedAt)||data.items.length>1500)throw Error('Invalid catalog');
 const items=data.items.filter(p=>{try{return p&&str(p.id).startsWith('catalog:')&&p.name&&p.store&&p.gpu&&p.cpu&&p.price>0&&p.ram>0&&p.ssd>0&&['desktop','laptop'].includes(p.type)&&['新品','中古'].includes(p.condition)&&!/(売り切れ|販売終了|在庫なし|完売)/.test(str(p.stock))&&/^\d{4}-\d{2}-\d{2}$/.test(str(p.checkedAt))&&allowedListing(p.url)}catch{return false}}).map(p=>({...p,source:'公式販売ページ・掲載情報',liveState:'unknown',liveCheckedAt:null,priceNote:'（以前の掲載価格）',stock:'現在の在庫・価格未確認'}));
 if(!items.length)throw Error('No verified listings');return {updatedAt:data.updatedAt,items};
}
async function fetchCatalogFile(url,signal,timeoutMs=5000){const c=new AbortController(),abort=()=>c.abort();if(signal?.aborted)abort();signal?.addEventListener('abort',abort,{once:true});const timeout=setTimeout(abort,timeoutMs);try{return await fetch(url,{cache:'no-store',signal:c.signal})}finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort)}}
function validateLive(data){
 if(data?.kind!=='live-stock-v1'||data.schemaVersion!==1||!Array.isArray(data.items)||data.items.length>1500||!Array.isArray(data.unavailable)||!Number.isFinite(Date.parse(data.checkedAt))||!/^\d{4}-\d{2}-\d{2}$/.test(data.updatedAt))throw Error('Invalid live data');
 const items=data.items.filter(p=>{try{return p&&str(p.id).startsWith('catalog:')&&p.name&&p.store&&p.gpu&&p.cpu&&p.price>0&&p.ram>0&&p.ssd>0&&['desktop','laptop'].includes(p.type)&&['新品','中古'].includes(p.condition)&&allowedListing(p.url)&&['in_stock','orderable','unknown'].includes(p.liveState)}catch{return false}}).map(p=>{
 const confirmed=freshLive(p)&&safeUrl(p.liveSourceUrl)&&allowedListing(p.liveSourceUrl);
 return confirmed?{...p,source:'公式販売ページ・最新確認'}:{...p,source:'公式販売ページ・掲載情報',liveState:'unknown',liveCheckedAt:null,stock:'現在の在庫・価格未確認',priceNote:'（以前の掲載価格）'};
 });
 return {...data,items,live:true};
}
async function loadCatalog(signal){
 // Site's own same-origin endpoint; no vendor API or credentials. Static previews cannot execute the server.
 try{const r=await fetchCatalogFile('/pc-compare/live-stock',signal,48000);if(!r.ok)throw Error();return validateLive(await r.json())}catch(e){if(signal?.aborted)throw e}
 try{const r=await fetchCatalogFile(catalogUrl+'?t='+Date.now(),signal);if(!r.ok)throw Error();const data=await r.json();if(!data?.items?.some(p=>str(p.os).trim()))throw Error('Catalog before OS update');return {...validCatalog(data),fallback:false,live:false}}catch(e){if(signal?.aborted)throw e;const r=await fetchCatalogFile('catalog.json',signal);if(!r.ok)throw Error();return {...validCatalog(await r.json()),fallback:true,live:false}}
}
async function search({refresh=false}={}){
 if(demoMode)stopDemo();readFields();showView('results');$('shopArea').hidden=false;if(searching)controller?.abort();const id=++requestId;controller=new AbortController();searching=true;$('consultSubmit').disabled=true;$('consultSubmit').textContent='検索中…';$('notice').textContent='公式販売ページで最新の価格と在庫を確認中じゃ…';$('resultMeta').textContent='確認中';if(!refresh){$('filter').value='all';$('sort').value='balance';makerFilter='';showUnverified=false}matchedIds=new Set();liveSummary={checkedAt:null,stats:{}};renderResults();
 try{
 const data=await loadCatalog(controller.signal);if(id!==requestId)return;checkedAt=data.updatedAt;catalogTotal=data.items.length;
 const previous=allProducts().filter(p=>selected.includes(p.id)&&p.source!=='手動登録');
 liveMode=!!data.live;liveSummary=data;lastUnavailable=new Map((data.unavailable||[]).map(x=>[x.id,x]));
 if(!liveMode)showUnverified=true;
 const fresh=data.items.filter(p=>ageDays(p.checkedAt)<=7);catalogPool=liveMode?data.items:(fresh.length?fresh:data.items);
 const pool=stockPool(),plan=candidatePlan(pool),{exact,matched}=plan,foundCount=matched.length;
 matchedIds=new Set(matched.map(p=>p.id));offers=[...matched].sort((a,b)=>a.price-b.price||byMatch(a,b));
 // Sold-out saved comparisons remain visible only in comparison, never in the search results.
 for(const old of previous){if(!selected.includes(old.id)||offers.some(p=>p.id===old.id))continue;const next=data.items.find(p=>p.id===old.id),sold=lastUnavailable.get(old.id);offers.push(next||{...old,source:'保存した候補（以前の掲載）',liveState:sold?'unavailable':'unknown',liveCheckedAt:sold?.checkedAt||null,stock:sold?'販売終了・在庫なし等':'現在の掲載・在庫は未確認',priceNote:'（以前の掲載価格）'})}
 const stores=new Set(data.items.map(p=>p.store)).size,confirmed=data.items.filter(freshLive).length;
 providerStatus(liveMode&&confirmed>0,liveMode?'販売店の最新確認 '+confirmed+'台':'保存版・現在の在庫未確認');
 $('resultMeta').textContent=liveMode?foundCount+'件 / 最新確認 '+jstTime(data.checkedAt):foundCount+'件 / 掲載記録 '+checkedAt;
 $('catalogInfo').textContent=liveMode?'公式販売ページ：'+stores+'店舗・'+catalogTotal+'台（確認済み '+confirmed+'台）。価格・在庫は確認時点の情報です。':'掲載情報：'+stores+'店舗・'+catalogTotal+'台 / 掲載確認 '+checkedAt+(data.fallback?'（保存版）':'（掲載記録）')+'。現在の在庫・価格は未確認です。';
 $('notice').textContent=liveMode?(pool.length?(exact.length?'最新の価格と在庫を確認した候補じゃ！':'ぴったりの候補はなかったぞ。近い候補を確認してくれ！'):'在庫と価格を確認できる候補がなかったぞ。未確認の候補は別表示できるぞ。'):'販売店の最新在庫確認にはサーバー接続が必要じゃ。以前の掲載情報を参考として表示するぞ。';
 // Keep useful matching/quality notices, including the no-exact distinction in the static preview.
 if(!liveMode)$('notice').textContent+=(exact.length?' 条件に合う掲載候補じゃ。':' ぴったりの掲載候補はなかったぞ。');
 if(plan.overBudget)$('notice').textContent='指定予算内のPCが見つからなかったぞ。予算を超えるPCは表示しないようにしたぞ。';
 else if(plan.cheap&&plan.band)$('notice').textContent+=' 条件'+(plan.reference?'に近い候補':'に合う候補')+'の最安付近に絞って比較するぞ。';
 if(criteria.quality){const guide=getGuide();$('notice').textContent+=guide.gameSpecific?' 画質・実際の動作は目安じゃ。':' このゲーム固有の要件は未確認じゃ。一般的な構成目安で比較しているぞ。';}
 }catch(e){if(id!==requestId||controller.signal.aborted)return;liveMode=false;liveSummary={};catalogPool=[];offers=offers.filter(p=>selected.includes(p.id)).map(p=>({...p,liveState:'unknown',liveCheckedAt:null,priceNote:'（以前の掲載価格）'}));$('notice').textContent='掲載情報を取得できなかったぞ。販売サイトで直接確認してくれ！';$('resultMeta').textContent='取得できませんでした';providerStatus(false,'掲載情報を取得できませんでした');}
 finally{if(id===requestId){searching=false;$('consultSubmit').disabled=false;$('consultSubmit').textContent='💬 相談する';renderResults();renderComparison();save();scheduleLiveRefresh();}}
}
$('liveRefresh').onclick=()=>search({refresh:true});
$('liveUnknown').onclick=()=>{if(!liveMode||searching)return;showUnverified=!showUnverified;const {matched}=refreshStockMatches();$('resultMeta').textContent=matched.length+'件 / 最新確認 '+jstTime(liveSummary.checkedAt);$('notice').textContent=showUnverified?'未確認の候補も表示中。以前の価格・在庫は参考にしてくれ。':'在庫と価格を確認できた候補を表示中じゃ。';if(criteria.budgetMode==='cheap')$('notice').textContent+=' 最安付近だけを比較するぞ。';renderResults();renderComparison()};
$('performanceClose').onclick=closePerformance;$('performanceModal').addEventListener('cancel',e=>{e.preventDefault();closePerformance()});$('performanceModal').addEventListener('click',e=>{if(e.target===$('performanceModal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePerformance()}});
$('navConsult').onclick=()=>showView('consult');$('navResults').onclick=()=>showView('results');$('navCompare').onclick=()=>showView('compare');$('navRank').onclick=()=>showView('rank');$('quickRank').onclick=()=>showView('rank');$('rankGpuTab').onclick=()=>{rankKind='gpu';renderRankTables()};$('rankCpuTab').onclick=()=>{rankKind='cpu';renderRankTables()};$('rankApply').onclick=applyRankSelection;$('gpuRankAll').onclick=()=>{allGpu=!allGpu;renderRankTables()};$('cpuRankAll').onclick=()=>{allCpu=!allCpu;renderRankTables()};
 $('backConsult').onclick=()=>showView('consult');$('backResults').onclick=()=>showView('results');$('openCompare').onclick=()=>showView('compare');
 $('editConditions').onclick=()=>{$('advanced').open=!$('advanced').open};
 $('demoStart').onclick=startDemo;$('resultDemo').onclick=startDemo;$('demoExit').onclick=()=>{stopDemo();showView('consult')};
 for(const kind of Object.keys(CHOICES))$(CHOICES[kind].trigger).onclick=()=>openChoice(kind);
 $('choiceClose').onclick=closeChoice;$('choiceModal').addEventListener('cancel',e=>{e.preventDefault();closeChoice()});$('choiceModal').addEventListener('click',e=>{if(e.target===$('choiceModal')){const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeChoice()}});
 $('otherGameForm').addEventListener('submit',e=>{e.preventDefault();const name=$('otherGame').value.trim();if(name&&choiceKind==='game')chooseValue('game',name)});
 function consult(){const t=$('message').value.trim();if(t){$('message').value='';takeMessage(t,false)}else{readFields();const chosen=summary().filter(x=>x!=='新品');if(chosen.length)chat('user',chosen.join(' / '));chat('ai','よし、この条件で探すぞ！')}return search()}
 $('chatForm').addEventListener('submit',e=>{e.preventDefault();consult()});
$('criteria').addEventListener('input',()=>{readFields();refreshConditions()});$('criteria').addEventListener('submit',e=>{e.preventDefault();consult()});
$('applyGuide').onclick=()=>{const g=getGuide();for(const f of ['gpu','cpu','ram','ssd'])if(!criteria[f]&&g[f])criteria[f]=g[f];writeFields();chat('ai','空欄に構成の目安を反映しました。すでに指定した条件はそのままです。')};
$('sort').onchange=renderResults;$('filter').onchange=renderResults;$('limit').onchange=renderResults;
$('restart').onclick=()=>{if(refreshTimer)clearTimeout(refreshTimer);refreshTimer=null;liveMode=false;liveSummary=null;showUnverified=false;if(demoMode)stopDemo();if(searching){++requestId;controller?.abort();searching=false;$('consultSubmit').disabled=false;$('consultSubmit').textContent='💬 相談する'}if(choiceKind)closeChoice();offers=allProducts(false).filter(p=>selected.includes(p.id)&&p.source!=='手動登録');catalogPool=[];matchedIds=new Set();makerFilter='';checkedAt='';catalogTotal=0;criteria={...defaults};autoGuide=true;logs=[{role:'ai',text:initial}];$('message').value='';$('shopArea').hidden=true;$('notice').textContent='相談画面で希望を教えてくれ！';$('resultMeta').textContent='';$('catalogInfo').textContent='';$('sort').value='balance';$('filter').value='all';$('limit').value='10';$('advanced').open=false;showView('consult');writeFields();renderChat();save()};
$('clearSelected').onclick=()=>{selected=[];renderResults();renderComparison();save()};
$('manualForm').onsubmit=e=>{e.preventDefault();const name=$('mName').value.trim(),url=$('mUrl').value.trim();if(!name||url&&!safeUrl(url))return;
 const id='manual:'+Date.now()+':'+Math.random().toString(36).slice(2,8);manual.push({id,name,url,price:n($('mPrice').value),store:$('mStore').value.trim(),gpu:$('mGpu').value.trim(),cpu:$('mCpu').value.trim(),ram:n($('mRam').value),ssd:n($('mSsd').value),os:$('mOs').value.trim(),stock:'在庫未確認',condition:'未確認',source:'手動登録',description:''});if(selected.length<5)selected.push(id);e.target.reset();renderResults();renderComparison();save();$('notice').textContent='手動候補を追加しました。販売価格・在庫は元の商品ページで確認してください。'};
document.querySelectorAll('.mini-mascot').forEach(img=>img.src=$('professorImage').src);
writeFields();renderChat();showView('consult');providerStatus(false,'検索時に公式販売ページの在庫を確認');
})();
