'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),register=require('./pc-compare-routes');
const fakeData=[{name:'TEST PC Ryzen 7 9800X3D RTX 5070 メモリ32GB SSD 1TB',price:220000,code:'test1',url:'https://store.shopping.yahoo.co.jp/test/test1.html',inStock:true,condition:'new',seller:{name:'TEST販売店'},priceLabel:{taxable:true},description:'デスクトップ ゲーミングPC'},{name:'TEST PC Core i7-14700 RTX 5060 メモリ16GB SSD 500GB',price:150000,code:'test2',url:'https://store.shopping.yahoo.co.jp/test/test2.html',inStock:true,condition:'new',seller:{name:'TEST販売店'},description:'ノートPC'},{name:'売り切れテスト',price:1,code:'test3',url:'https://store.shopping.yahoo.co.jp/test/test3.html',inStock:false}];
class El{
 constructor(tag='div'){this.tag=tag;this.children=[];this.value='';this.textContent='';this.checked=false;this.attrs={};this.events={};this.classList={toggle(){}};this.dataset={};}
 append(...els){this.children.push(...els)}
 replaceChildren(...els){this.children=els;this.textContent=''}
 addEventListener(k,fn){this.events[k]=fn}
 setAttribute(k,v){this.attrs[k]=v}
 reset(){}
 get innerText(){return this.textContent+' '+this.children.map(x=>x.innerText||x).join(' ')}
}
const ids=Object.fromEntries([...fs.readFileSync(__dirname+'/public/minigames/pc-compare/index.html','utf8').matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new El()]));
ids.sort.value='match';ids.filter.value='all';ids.condition.value='new';
let local={};const handlers={};let lastRequest;
const api=register({get:(url,fn)=>handlers[url]=fn},{appId:'test-app-id-123456789',fetchImpl:async url=>{lastRequest=new URL(url);return {ok:true,json:async()=>({hits:fakeData,totalResultsAvailable:3})}}});
function callApi(path,query={},header=''){return new Promise((resolve,reject)=>{let status=200;const res={set:()=>res,status:n=>{status=n;return res},json:data=>resolve({status,data})};Promise.resolve(handlers[path]({query,ip:'test',get:()=>header},res)).catch(reject)})}
const context={document:{getElementById:id=>ids[id],querySelectorAll:()=>[],createElement:tag=>new El(tag)},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>local[k]=v},fetch:async url=>{const u=new URL(url,'http://localhost');const {status,data}=await callApi(u.pathname,Object.fromEntries(u.searchParams));return {ok:status===200,json:async()=>data}},URL,URLSearchParams,AbortController,Intl,Date,Math,console,confirm:()=>true};vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/public/minigames/pc-compare/app.js','utf8'),context);
const tick=()=>new Promise(r=>setImmediate(r)),ev={preventDefault(){},target:{reset(){}}};
(async()=>{
 await tick();ids.message.value='FF14をWQHDで快適に、25万円以内、RTX 5070、Ryzen 7、メモリ32GB SSD 1TB デスクトップ';ids.search.onclick();
 for(const [id,value] of Object.entries({game:'FF14',budget:'250000',gpu:'RTX 5070',cpu:'Ryzen 7',ram:'32',ssd:'1000',type:'desktop',resolution:'WQHD'}))assert.equal(ids[id].value,value,id);
 await tick();await tick();assert.equal(ids.shopArea.hidden,false);
 assert.equal(ids.results.children.length,2);assert.equal(lastRequest.searchParams.get('price_to'),'250000');assert.equal(lastRequest.searchParams.get('genre_category_id'),'49349');assert.equal(lastRequest.searchParams.get('in_stock'),'true');
 const compare=card=>card.children.at(-1).children[0].onclick();
 compare(ids.results.children[0]);compare(ids.results.children[1]);assert.match(ids.comparison.innerText,/RTX 5070/);assert.match(ids.comparison.innerText,/RTX 5060/);
 ids.sort.value='price';ids.sort.onchange();assert.match(ids.results.children[0].innerText,/150,000/);
 ids.filter.value='verified';ids.filter.onchange();assert.equal(ids.results.children.length,1);ids.filter.value='all';ids.filter.onchange();
 ids.mName.value='手動候補テスト';ids.mPrice.value='199000';ids.mUrl.value='https://example.com/pc';ids.manualForm.onsubmit(ev);assert.equal(ids.results.children.length,3);assert.match(ids.selectedCount.textContent,/3\/5/);assert.equal(ids.comparePanel.hidden,false);
 const persisted=JSON.parse(Object.values(local)[0]);assert.equal(persisted.snapshots.length,2);assert.equal(persisted.manual.length,1);
 const missing={};register({get:(url,fn)=>missing[url]=fn},{appId:'',fetchImpl:()=>{throw Error('should not call')}});
 let errorCode;await missing['/api/pc-compare/search']({query:{q:'ゲーミングPC'},get:()=>''},{set:()=>{},status:n=>({json:obj=>{errorCode=n;assert.equal(obj.code,'NOT_CONFIGURED')}})});assert.equal(errorCode,503);
 assert.equal(register.normalizeHit(fakeData[2]),null);assert.equal(register.normalizeHit({...fakeData[0],url:'javascript:alert(1)'}),null);
 console.log('PASS: rules chat, game/GPU/CPU/budget/RAM/SSD, API query/category/stock filter, price sort, match filter, multi-PC comparison, manual candidate, local save, no credentials, URL validation');
})().catch(e=>{console.error(e);process.exitCode=1});
