'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const dir=__dirname+'/public/minigames/pc-compare/',cat=JSON.parse(fs.readFileSync(dir+'catalog.json'));
class El{constructor(tag='div'){this.tag=tag;this.children=[];this.value='';this.textContent='';this.checked=false;this.attrs={};this.events={};this.classList={toggle(){}};this.dataset={};}append(...els){this.children.push(...els)}replaceChildren(...els){this.children=els;this.textContent=''}addEventListener(k,fn){this.events[k]=fn}setAttribute(k,v){this.attrs[k]=v}reset(){}get innerText(){return this.textContent+' '+this.children.map(x=>x.innerText||x).join(' ')}}
const ids=Object.fromEntries([...fs.readFileSync(dir+'index.html','utf8').matchAll(/\bid="([^"]+)"/g)].map(x=>[x[1],new El()]));
ids.sort.value='balance';ids.filter.value='all';ids.limit.value='10';ids.condition.value='new';
let local={},requests=[],remoteFail=false,remoteOld=false,livePayload=null;const context={document:{getElementById:id=>ids[id],querySelectorAll:()=>[],createElement:tag=>new El(tag)},localStorage:{getItem:k=>local[k]||null,setItem:(k,v)=>local[k]=v},fetch:async url=>{requests.push(url);if(url==='/pc-compare/live-stock')return livePayload?{ok:true,json:async()=>livePayload}:{ok:false};if(remoteFail&&url.startsWith('https:'))throw Error('offline refresh');return {ok:true,json:async()=>remoteOld&&url.startsWith('https:')?{...cat,items:cat.items.map(({os,...p})=>p)}:cat}},URL,URLSearchParams,AbortController,Intl,Date,Math,console,confirm:()=>true,setTimeout,clearTimeout};vm.createContext(context);vm.runInContext(fs.readFileSync(dir+'app.js','utf8').replace(/\}\)\(\);\s*$/, 'globalThis.__cpuTest={cpuDetail,rankEntry,CPU_DETAILS,renderPerformanceColumn,candidateRankings,cpuMark,CPU_MARK_ROWS,performanceBalance,candidatePlan,osLabel};})();'),context);
const tick=()=>new Promise(r=>setImmediate(r)),ev={preventDefault(){},target:{reset(){}}};const wait=async()=>{for(let i=0;i<5;i++)await tick()};const compare=card=>card.children.at(-1).children[0].onclick();
(async()=>{
 assert.equal(cat.items.length,93);
 const {osLabel}=context.__cpuTest;
 assert.equal(osLabel({os:'Windows 11 Home 64ビット'}),'Win11 Home');
 assert.equal(osLabel({os:'Win11Pro'}),'Win11 Pro');
 assert.equal(osLabel({description:'Windows 11 ノートPC'}),'Win11（版未確認）');
 assert.equal(osLabel({os:'Windows 11 Home / Windows 11 Pro'}),'Win11（版未確認）');
 assert.equal(osLabel({os:'OSなし'}),'OSなし');assert.equal(osLabel({}),'未確認');
 assert(cat.items.every(p=>p.os&&osLabel(p)!=='未確認'));
 assert(cat.items.filter(p=>p.os==='Windows 11 Home').every(p=>p.osSourceUrl&&p.osCheckedAt));
assert.equal(new Set(cat.items.map(x=>x.store)).size,12);assert.equal(new Set(cat.items.map(x=>x.id)).size,93);
 ids.message.value='スト6をフルHDで快適に、25万円以内、RTX 5060、メモリ16GB SSD 500GB デスクトップ';ids.chatForm.events.submit(ev);await wait();
 for(const [id,value] of Object.entries({game:'スト6',budget:'250000',gpu:'RTX 5060',ram:'16',ssd:'500',type:'desktop',resolution:'フルHD'}))assert.equal(ids[id].value,value,id);
 assert.match(ids.notice.textContent,/条件に合う/);assert(ids.makerButtons.children.some(x=>x.innerText.includes('GALLERIA')));assert(ids.makerButtons.children.some(x=>x.innerText.includes('HP・OMEN')));assert.match(ids.catalogInfo.textContent,/93台/);assert(ids.results.children.length>=2);assert(ids.results.children.every(x=>/RTX 5060/.test(x.innerText)&&!/RTX 5060 Ti/.test(x.innerText)));assert(requests.every(x=>x.includes('catalog.json')||x==='/pc-compare/live-stock'));compare(ids.results.children[0]);compare(ids.results.children[1]);assert.match(ids.comparison.innerText,/RTX 5060/);assert.equal(ids.selectedCount.textContent,'2/5件');
 assert(ids.results.children.every(c=>c.children.find(x=>x.className==='specs')?.children.some(x=>x.className==='spec os-spec'&&/OS.*Win11/.test(x.innerText))));
 assert.match(ids.comparison.innerText,/OS.*Win11/);
 remoteOld=true;ids.chatForm.events.submit(ev);await wait();assert(requests.includes('catalog.json'));assert(ids.results.children.some(c=>c.innerText.includes('Win11 Home')));remoteOld=false;
 console.log('PASS: OS labels, source provenance, cards and comparison row');


 const performanceCard=ids.results.children.find(x=>x.innerText.includes('Ryzen 7 5700X'));assert(performanceCard);const performanceSpecs=performanceCard.children.find(x=>x.className==='specs');
 assert(performanceSpecs);
 const [gpuButton,cpuButton]=performanceSpecs.children;
 const savedBefore=JSON.stringify(local);
 gpuButton.onclick();
 assert.equal(ids.performanceModal.hidden,false);
 assert.match(ids.performancePCPrice.textContent,/PC本体価格/);
 assert.equal(ids.performanceColumns.children.length,2);
 const [gpuPanel,cpuPanel]=ids.performanceColumns.children;
 assert.match(gpuPanel.innerText,/RTX 5060/);
 assert.match(gpuPanel.innerText,/8.3〜10.2万円/);
 assert.match(gpuPanel.innerText,/ミドル/);
 const flatten=el=>[el,...el.children.flatMap(x=>typeof x==='object'?flatten(x):[])];
 const selectedParts=flatten(ids.performanceColumns).filter(x=>x.attrs['aria-current']==='true');
 assert.equal(selectedParts.length,2);
 assert.match(selectedParts[0].innerText,/RTX 5060/);
 assert.match(selectedParts[1].innerText,/Ryzen|Core/);
 assert.match(ids.performanceColumns.innerText,/別試験/);
 assert.match(cpuButton.innerText,/Intel目安：Core i5-12400に近い/);
 assert.match(cpuPanel.innerText,/Core i5-12400に近い/);
 assert.match(cpuPanel.innerText,/8コア16スレッド/);
 assert.match(cpuPanel.innerText,/2022年のフルHDゲーム試験/);
 assert(flatten(cpuPanel).some(x=>x.href?.includes('amd-ryzen-7-5700x-cpu-review')));
 const {cpuDetail,rankEntry,CPU_DETAILS,renderPerformanceColumn}=context.__cpuTest;
 assert.equal(CPU_DETAILS.length,18);
 for(const p of cat.items){
  const entry=rankEntry(p.cpu,'cpu',p.type);
  if(!entry){const d=cpuDetail(p.cpu,p.type);assert(d?.source,'catalog CPU needs sourced description: '+p.cpu);assert(d.feature);}
 }
 for(const [name,pattern] of [['Ryzen 5 4500',/Core i3-12100より低い/],['Ryzen 5 5600',/Core i5-12400に近い/],['Core Ultra 5 225F',/Core Ultra 5 225（同仕様の参考）/],['Core Ultra 5 250KF Plus',/Core Ultra 5 250K Plus（同仕様の参考）/],['Core i7-14650HX',/16コア24スレッド/],['Ryzen 5 220',/6コア12スレッド/]]){
  const d=cpuDetail(name,'desktop');assert(d);
  const panel=renderPerformanceColumn({cpu:name,type:'desktop'},'cpu','cpu');
  assert.match(panel.innerText,pattern);assert.equal(flatten(panel).filter(x=>x.attrs['aria-current']==='true').length,1);assert.equal(rankEntry(name,'cpu','desktop'),null);
 }
 assert.equal(cpuDetail('Ryzen 7 9800X3D','desktop'),null);
 assert.equal(cpuDetail('AMD Ryzen 7 5700X','laptop').compare,null);
 assert.equal(cpuDetail('Ryzen 9 9999X','desktop').compare,null);
 assert.match(cpuDetail('Intel Core i7-13620H','laptop').feature,/モバイル向け/);
 console.log('PASS: sourced CPU reference for every unranked catalog CPU; separate Intel comparisons; mobile/unknown safeguards; no false rank or highlight');
 ids.performanceClose.onclick();assert.equal(ids.performanceModal.hidden,true);
 cpuButton.onclick();assert.equal(ids.performanceModal.hidden,false);
 ids.performanceModal.events.cancel(ev);assert.equal(ids.performanceModal.hidden,true);
 assert.equal(JSON.stringify(local),savedBefore);
 const gpuCompare=flatten(ids.comparison).find(x=>x.className==='compare-perf'&&x.innerText.includes('RTX 5060'));
 assert(gpuCompare);gpuCompare.onclick();assert.equal(ids.performanceModal.hidden,false);ids.performanceClose.onclick();
 console.log('PASS: both CPU/GPU open the dual-column modal; two exact highlights; prices; close/Escape; comparison table; no saved criteria changes');

 ids.gpu.value='RTX 3050 6GB';ids.chatForm.events.submit(ev);await wait();
 const lowCard=ids.results.children.find(x=>x.innerText.includes('RTX 3050 6GB'));assert(lowCard);
 const lowGpu=lowCard.children.find(x=>x.className==='specs').children[0];assert(!lowGpu.innerText.includes('17.8'));lowGpu.onclick();
 assert.match(ids.performanceColumns.children[0].innerText,/未計測・クラス不明/);
 assert.match(ids.performanceColumns.children[0].innerText,/6\/8GB混在/);ids.performanceClose.onclick();
 ids.gpu.value='RTX 5060';ids.chatForm.events.submit(ev);await wait();
 ids.sort.value='price';ids.sort.onchange();assert.match(ids.results.children[0].innerText,/174,700/);ids.limit.value='5';ids.limit.onchange();assert(ids.results.children.length<=5);
 ids.navConsult.onclick();ids.demoStart.onclick();assert.equal(ids.demoBanner.hidden,false);assert.equal(ids.results.children.length,3);compare(ids.results.children[0]);assert.equal(JSON.parse(Object.values(local)[0]).selected.length,2);ids.openCompare.onclick();assert.match(ids.comparison.innerText,/サンプル/);ids.navConsult.onclick();assert.equal(ids.navSelected.textContent,2);
 ids.clearSelected.onclick();ids.gpu.value='RTX 9999';remoteFail=true;ids.chatForm.events.submit(ev);await wait();assert.match(ids.notice.textContent,/ぴったり/);assert.match(ids.catalogInfo.textContent,/保存版/);assert.match(ids.results.children[0].innerText,/条件違い/);ids.filter.value='verified';ids.filter.onchange();assert.equal(ids.results.children.length,1);assert.match(ids.results.children[0].innerText,/一致する候補がありません/);
 ids.filter.value='all';ids.mName.value='手動候補テスト';ids.mPrice.value='199000';ids.mOs.value='Win11 Pro';ids.mUrl.value='https://example.com/pc';ids.manualForm.onsubmit(ev);assert.match(ids.comparison.innerText,/手動候補テスト/);assert.match(ids.comparison.innerText,/Win11 Pro/);assert.equal(JSON.parse(Object.values(local)[0]).manual.length,1);
 ids.navRank.onclick();assert.equal(ids.rankPanel.hidden,false);assert.equal(ids.consultPanel.hidden,true);assert.equal(ids.gpuRanking.hidden,false);assert.equal(ids.cpuRanking.hidden,true);
 const gpuRows=ids.gpuRankTable.children;assert.match(gpuRows[1].innerText,/RTX 5090/);const pair=gpuRows.find(r=>r.innerText.includes('RTX 5070 Ti')&&r.innerText.includes('RX 9070 XT'));assert(pair);assert.match(pair.innerText,/69.8/);assert.match(pair.innerText,/69.7/);
 const nearest=pair.children[1].children.find(r=>r.innerText.includes('RTX 5070 Ti')&&r.innerText.includes('RX 9070 XT'));assert(nearest,'closest 5070 Ti / 9070 XT aligned in one visual row');const part=nearest.children[1];part.onclick();assert.equal(ids.rankApply.disabled,false);assert.match(ids.rankSelected.textContent,/RX 9070 XT/);ids.rankApply.onclick();assert.equal(ids.gpu.value,'RX 9070 XT');assert.equal(ids.type.value,'desktop');assert.equal(ids.consultPanel.hidden,false);
 ids.navRank.onclick();const count=ids.gpuRankCount.textContent;ids.gpuRankAll.onclick();assert.notEqual(count,ids.gpuRankCount.textContent);assert.match(ids.gpuRankTable.innerText,/RX 6600/);ids.gpuRankAll.onclick();
 ids.rankCpuTab.onclick();assert.equal(ids.cpuRanking.hidden,false);assert.equal(ids.gpuRanking.hidden,true);assert.equal(ids.cpuMarkTable.children.length,24);assert.match(ids.cpuMarkTable.children[0].innerText,/Ryzen 9 9950X3D/);assert.match(ids.cpuMarkTable.innerText,/Core i7-14650HX/);assert.match(ids.cpuRankTable.children[0].innerText,/Ryzen 7 9850X3D/);assert.match(ids.cpuRankTable.innerText,/Core i7-13700K/);assert.match(ids.cpuExtraTable.innerText,/Ryzen 7 5700X/);assert.equal(ids.cpuReferenceList.children.length,18);assert.match(ids.cpuReferenceList.innerText,/Core i3-12100より低い/);ids.cpuRankAll.onclick();assert.match(ids.cpuRankTable.innerText,/Ryzen 9 7900X/);
 ids.cpuRankTable.children[0].children[1].onclick();ids.rankApply.onclick();assert.equal(ids.cpu.value,'Ryzen 7 9850X3D');assert.equal(ids.gpu.value,'RX 9070 XT');assert.equal(ids.rankPanel.hidden,true);
 console.log('PASS: rank screen, GPU bands, 5070 Ti and 9070 XT equivalence, old models expansion, CPU rank + separate reference, GPU/CPU selection to existing search');
 // Multi-maker catalogue: universal results alternate makers, HP/GALLERIA must be visible, no near candidates masquerading as exact.
 ids.clearSelected.onclick();ids.restart.onclick();ids.game.value='FF14';ids.budget.value='250000';ids.type.value='desktop';ids.limit.value='10';ids.chatForm.events.submit(ev);await wait();ids.sort.value='match';ids.sort.onchange();
 assert.match(ids.catalogInfo.textContent,/12店舗・93台/);assert.equal(ids.makerChoices.hidden,false);
 assert.equal(ids.makerButtons.children.length,13);
 const resultMakers=ids.results.children.map(x=>flatten(x).find(y=>y.className==='store')?.textContent);
 assert(resultMakers.includes('HP・OMEN'),resultMakers.join(', '));assert(resultMakers.includes('GALLERIA（ガレリア）'));assert(new Set(resultMakers).size>=6);
 assert(ids.results.children.every(x=>x.innerText.includes('指定条件に一致')));
 const hp=ids.makerButtons.children.find(x=>x.innerText.includes('HP・OMEN'));hp.onclick();
 assert(ids.results.children.every(x=>x.innerText.includes('HP・OMEN')));assert(ids.results.children.some(x=>x.innerText.includes('OMEN 16L')));
 const dell=ids.makerButtons.children.find(x=>x.innerText.includes('Dell・Alienware'));assert.match(dell.innerText,/条件外/);dell.onclick();
 assert.match(ids.makerInfo.textContent,/条件一致 0件/);assert.match(ids.results.children[0].innerText,/予算内で.*一致する候補がありません/);assert(!ids.results.children.some(x=>x.innerText.includes('Alienware')));
 ids.filter.value='verified';ids.filter.onchange();assert.match(ids.results.children[0].innerText,/一致する候補がありません/);ids.filter.value='all';ids.makerButtons.children[0].onclick();
 assert(ids.results.children.some(x=>x.innerText.includes('HP・OMEN')));compare(ids.results.children.find(x=>x.innerText.includes('HP・OMEN')));assert.match(ids.comparison.innerText,/HP・OMEN/);assert(JSON.parse(Object.values(local)[0]).snapshots.some(x=>x.store==='HP'));
 ids.navConsult.onclick();ids.demoStart.onclick();assert.equal(ids.makerChoices.hidden,true);ids.navConsult.onclick();
 ids.clearSelected.onclick();ids.message.value='ガレリア、予算25万円、GPU指定なし';ids.chatForm.events.submit(ev);await wait();assert.match(ids.free.value,/ドスパラ/);
 assert(ids.results.children.every(x=>x.innerText.includes('GALLERIA')||!x.innerText.includes('指定条件に一致')));
 console.log('PASS: manufacturer diversification, exact counts, HP and GALLERIA in default results, Dell near-match disclosure, selection persistence, verified-only filter, demo isolation, free brand name parsing');
 // New three-button consultation. Options are actual dialog controls, not chat presets.
 ids.clearSelected.onclick();ids.restart.onclick();assert.equal(ids.gameChoiceValue.textContent,'選ぶ');assert.equal(ids.qualityChoiceValue.textContent,'選ぶ');assert.equal(ids.budgetChoiceValue.textContent,'選ぶ');
 const choose=(id,label)=>{ids[id].onclick();assert.equal(ids.choiceModal.hidden,false);const b=ids.choiceOptions.children.find(x=>x.attrs['aria-label']===label);assert(b,label);b.onclick()};
 choose('chooseGame','スト6');assert.equal(ids.game.value,'スト6');assert.equal(ids.choiceModal.hidden,true);
 choose('chooseQuality','通常品質');assert.equal(ids.qualityChoiceValue.textContent,'通常品質');
 ids.chooseBudget.onclick();assert.equal(ids.choiceOptions.children.length,8);assert.deepEqual(ids.choiceOptions.children.map(x=>x.attrs['aria-label']),['できるだけ安く','〜15万','〜20万','〜25万','〜30万','〜35万','〜40万','〜45万']);
 ids.choiceOptions.children.find(x=>x.attrs['aria-label']==='〜25万').onclick();assert.equal(ids.budget.value,'250000');
 ids.message.value='';ids.chatForm.events.submit(ev);await wait();assert.equal(ids.resultPanel.hidden,false);assert.equal(ids.sort.value,'balance');assert.match(ids.resultConditions.innerText,/品質 通常品質/);assert.match(ids.resultConditions.innerText,/RTX 4060相当以上/);
 const actualCards=()=>ids.results.children.filter(x=>x.className?.startsWith('candidate'));
 const prices=()=>actualCards().map(x=>Number(x.children.find(y=>y.className==='price').textContent.replace(/[^0-9]/g,'')));
 const isSorted=()=>prices().every((x,i,a)=>!i||a[i-1]<=x);
 const totals=()=>actualCards().map(c=>{const badge=flatten(c).find(x=>x.className?.startsWith('balance-badge'));assert(badge);return +badge.textContent.match(/(\d+)位/)[1]});
 const isBalanceSorted=()=>totals().every((x,i,a)=>!i||a[i-1]<=x);
 const verifySums=()=>{for(const c of actualCards()){
  const all=flatten(c),gpu=all.find(x=>x.className?.includes('rank-gpu')&&x.tag==='span'),cpu=all.find(x=>x.className?.includes('rank-cpu')&&x.tag==='span'),sum=all.find(x=>x.className==='balance-sum');
  if(gpu&&cpu&&!cpu.textContent.includes('暫定'))assert.equal(sum.textContent,'順位合計 '+(+gpu.textContent.match(/\d+/)[0]+ +cpu.textContent.match(/\d+/)[0]));
  else assert.equal(sum.textContent,'性能未確認あり');
 }};
 assert(isBalanceSorted());verifySums();ids.sort.value='price';ids.sort.onchange();assert(isSorted());ids.sort.value='balance';ids.sort.onchange();assert(isBalanceSorted());verifySums();
 assert(isBalanceSorted());assert(actualCards().some(x=>x.innerText.includes('品質目安（GPU）')));assert(actualCards().filter(x=>x.innerText.includes('公式販売ページ')).every(x=>x.innerText.includes('指定条件に一致')));assert(prices().every(x=>x<=250000));
 const hpQuick=ids.makerButtons.children.find(x=>x.innerText.includes('HP・OMEN'));hpQuick.onclick();assert(isBalanceSorted());assert(actualCards().every(x=>x.innerText.includes('HP・OMEN')));
 compare(actualCards()[0]);const comparedName=actualCards()[0].children.find(x=>x.className==='product-top').children[1].children[0].textContent;ids.restart.onclick();assert.equal(ids.consultPanel.hidden,false);assert.equal(ids.game.value,'');assert.equal(ids.budget.value,'');assert.equal(ids.qualityChoiceValue.textContent,'選ぶ');assert.equal(ids.budgetChoiceValue.textContent,'選ぶ');assert.equal(ids.makerChoices.hidden,true);assert(ids.comparison.innerText.includes(comparedName));assert.equal(ids.selectedCount.textContent,'1/5件');
 ids.clearSelected.onclick();choose('chooseGame','その他');assert.equal(ids.otherGameForm.hidden,false);ids.otherGame.value='ELDEN RING';ids.otherGameForm.events.submit(ev);assert.equal(ids.game.value,'ELDEN RING');assert.equal(ids.gameChoiceValue.textContent,'ELDEN RING');
 choose('chooseQuality','最強');choose('chooseBudget','できるだけ安く');assert.equal(ids.budget.value,'');assert.equal(ids.budgetChoiceValue.textContent,'できるだけ安く');ids.chatForm.events.submit(ev);await wait();
 assert.equal(ids.sort.value,'balance');assert.match(ids.resultConditions.innerText,/RTX 5080相当以上/);assert.match(ids.guide.textContent,/固有の動作要件は未確認/);assert(isBalanceSorted());assert(actualCards().some(x=>x.innerText.includes('RTX 5080')||x.innerText.includes('RTX 5090')));
 const savedPreset=JSON.parse(Object.values(local)[0]).criteria;assert.equal(savedPreset.quality,'max');assert.equal(savedPreset.budgetMode,'cheap');
 ids.navConsult.onclick();ids.chooseQuality.onclick();ids.choiceModal.events.cancel(ev);assert.equal(ids.choiceModal.hidden,true);assert.equal(ids.qualityChoiceValue.textContent,'最強');
 ids.restart.onclick();choose('chooseGame','モンハン');choose('chooseQuality','とりあえず動けば');choose('chooseBudget','〜15万');ids.chatForm.events.submit(ev);await wait();assert.match(ids.notice.textContent,/予算内のPCが見つからなかった/);assert.equal(actualCards().length,0);assert.match(ids.pricePolicy.textContent,/150,000/);
 ids.restart.onclick();ids.message.value='FF14、〜30万円、通常品質';ids.chatForm.events.submit(ev);await wait();assert.equal(ids.gameChoiceValue.textContent,'FF14');assert.equal(ids.qualityChoiceValue.textContent,'通常品質');assert.equal(ids.budgetChoiceValue.textContent,'〜30万');assert.equal(ids.resultPanel.hidden,false);assert(isBalanceSorted());verifySums();
 // Regression for screenshot: unknown game, minimum quality, cheapest mode.
 ids.clearSelected.onclick();ids.restart.onclick();choose('chooseGame','その他');ids.otherGame.value='めっちゃかめれおん';ids.otherGameForm.events.submit(ev);choose('chooseQuality','とりあえず動けば');choose('chooseBudget','できるだけ安く');ids.chatForm.events.submit(ev);await wait();
 assert.equal(ids.sort.value,'balance');assert.equal(ids.budgetChoiceValue.textContent,'できるだけ安く');assert.match(ids.resultConditions.innerText,/ゲーム固有の動作要件未確認/);
 const cheapPlan=context.__cpuTest.candidatePlan(cat.items);assert.equal(cheapPlan.band.min,174700);assert.equal(cheapPlan.band.max,200905);assert.equal(cheapPlan.exact.length,4);
 assert.deepEqual(prices().sort((a,b)=>a-b),[174700,179900,199800,199800]);assert(isBalanceSorted());verifySums();
 assert.match(ids.pricePolicy.textContent,/174,700/);assert.match(ids.pricePolicy.textContent,/200,905/);assert(actualCards().some(c=>c.innerText.includes('条件内 最安')));
 ids.sort.value='high';ids.sort.onchange();assert(prices().every(p=>p<=cheapPlan.band.max));ids.sort.value='balance';ids.sort.onchange();
 const expensiveMaker=ids.makerButtons.children.find(x=>x.innerText.includes('Dell・Alienware'));expensiveMaker.onclick();assert.equal(actualCards().length,0);assert.match(ids.results.innerText,/最安付近の価格帯/);
 ids.makerButtons.children[0].onclick();assert.deepEqual(prices().sort((a,b)=>a-b),[174700,179900,199800,199800]);assert(isBalanceSorted());
 ids.limit.value='0';ids.limit.onchange();assert(prices().every(p=>p<=cheapPlan.band.max));ids.limit.value='10';ids.limit.onchange();
 // Explicit budget remains a hard cap even with contradictory phrases and no exact configuration.
 ids.restart.onclick();ids.message.value='めっちゃかめれおん、通常品質、できるだけ安く、15万円';ids.chatForm.events.submit(ev);await wait();assert.equal(ids.budget.value,'150000');assert.equal(ids.budgetChoiceValue.textContent,'〜15万');assert.equal(actualCards().length,0);
 // Restore normal FF14 frame for candidate ranking regressions below.
 ids.restart.onclick();ids.message.value='FF14、〜30万円、通常品質';ids.chatForm.events.submit(ev);await wait();assert(isBalanceSorted());verifySums();
 console.log('PASS: reported cheap/minimum/unknown game case, dynamic price band, cheapest card, maker and sort constraints, explicit hard cap and no out-of-budget fallback');
 console.log('PASS: game, quality and eight budget modal choices; custom game form; balance order and selectable price order; quality filtering; cheap mode; condition mismatch; cancellation; saved selection; one-click restart; free text submission');
 // Candidate ranks are based only on rendered cards, not globally ranked models.
 const {candidateRankings}=context.__cpuTest;
 const testModels=[
  {id:'a',gpu:'RTX 5070 Ti',cpu:'Ryzen 7 9800X3D',type:'desktop'},
  {id:'b',gpu:'RX 9070 XT',cpu:'Ryzen 7 5700X',type:'desktop'},
  {id:'c',gpu:'RTX 5060',cpu:'Ryzen 7 5700X',type:'desktop'},
  {id:'d',gpu:'RTX 5060',cpu:'Core Ultra 5 225F',type:'desktop'},
  {id:'e',gpu:'RTX 5090',cpu:'Core i7-14650HX',type:'laptop'}
 ];
 const localRanks=candidateRankings(testModels);
 assert.equal(localRanks.maps.gpu.get('a').rank,1);assert.equal(localRanks.maps.gpu.get('b').rank,2);
 assert.equal(localRanks.maps.gpu.get('c').rank,3);assert.equal(localRanks.maps.gpu.get('d').rank,3);
 assert.equal(localRanks.maps.gpu.get('e').rank,null);
 const expected={a:1,e:2,d:3,b:4,c:4};for(const [id,rank] of Object.entries(expected))assert.equal(localRanks.maps.cpu.get(id).rank,rank,id);
 assert.equal(localRanks.groups.cpu.length,1);assert.equal(localRanks.unknown.cpu.length,0);assert.equal(localRanks.maps.cpu.get('b').score,26536);
 const {performanceBalance}=context.__cpuTest;
 const bal=performanceBalance(testModels.map((p,i)=>({...p,price:[400000,100000,50000,300000,10000][i]})));
 assert.equal(Array.from(bal.ordered,p=>p.id).join(','),'a,d,b,c,e');
 assert.equal(bal.totals.get('a').sum,2);assert.equal(bal.totals.get('d').sum,6);assert.equal(bal.totals.get('b').sum,6);
 assert.equal(bal.totals.get('d').rank,2);assert.equal(bal.totals.get('b').rank,3);assert.equal(bal.totals.get('e').missing,1);
 const tied=performanceBalance([{...testModels[0],id:'expensive',price:300000},{...testModels[0],id:'cheap',price:100000}]);assert.equal(tied.ordered[0].id,'cheap');assert.equal(tied.totals.get('expensive').rank,tied.totals.get('cheap').rank);
 const missing=performanceBalance([{id:'unknownBoth',cpu:'?',gpu:'?',type:'desktop',price:1},{id:'knownOne',cpu:'Ryzen 7 5700X',gpu:'?',type:'desktop',price:2},{id:'knownBoth',cpu:'Ryzen 7 5700X',gpu:'RTX 5060',type:'desktop',price:3}]);assert.equal(Array.from(missing.ordered,p=>p.id).join(','),'knownBoth,knownOne,unknownBoth');
 const every=candidateRankings(cat.items),{cpuMark}=context.__cpuTest;
 assert.equal(every.groups.cpu.length,1);assert.equal(every.groups.cpu[0].rows.length,24);assert.equal(every.unknown.cpu.length,0);
 for(const p of cat.items){const r=every.maps.cpu.get(p.id);assert(r.rank>=1&&r.score>0&&!r.estimated&&!r.provisional,p.cpu);assert.equal(r.score,cpuMark(p.cpu).score);assert(cpuMark(p.cpu).source.includes('cpubenchmark.net'));}
 assert(every.groups.cpu[0].rows.every((r,i,a)=>!i||a[i-1].score>=r.score));
 assert.equal(cpuMark('AMD Ryzen™ 7 5700X Processor').score,26536);
 assert.equal(cpuMark('Intel® Core™ i7-14650HX').score,33228);
 const edge=candidateRankings([{id:'known',cpu:'Core i7-12700K',type:'desktop'},{id:'proxy',cpu:'Core i7-12700KF',type:'desktop'},{id:'new',cpu:'Ryzen 9 9999X',type:'desktop'},{id:'missing',cpu:'',type:'desktop'}]);
 assert.equal(edge.maps.cpu.get('proxy').estimated,true);assert.equal(edge.maps.cpu.get('proxy').score,34213);assert.equal(edge.maps.cpu.get('proxy').rank,1);
 assert.equal(edge.maps.cpu.get('new').rank,2);assert.equal(edge.maps.cpu.get('missing').rank,2);assert.equal(edge.maps.cpu.get('new').provisional,true);assert.equal(edge.maps.cpu.get('new').score,null);assert.equal(edge.unknown.cpu.length,0);
 assert.match(renderPerformanceColumn({cpu:'Core i7-14650HX',type:'laptop'},'cpu','cpu').innerText,/33,228点/);
 assert.match(renderPerformanceColumn({cpu:'Ryzen 9 9999X',type:'desktop'},'cpu','cpu').innerText,/暫定/);
 assert.equal(flatten(renderPerformanceColumn({cpu:'Ryzen 9 9999X',type:'desktop'},'cpu','cpu')).filter(x=>x.attrs['aria-current']==='true').length,1);
 const separate=candidateRankings([{id:'u',cpu:'Ryzen 7 5700X',gpu:'RTX 5060',type:'desktop'},{id:'v',cpu:'Core i5-14400',gpu:'RTX 5060',type:'desktop'}]);
 assert.equal(separate.groups.cpu.length,1);assert.equal(separate.maps.cpu.get('u').secondary,false);assert.equal(separate.maps.cpu.get('u').rank,1);assert.equal(separate.maps.cpu.get('v').rank,2);
 assert.equal(ids.candidateRanking.hidden,false);assert.match(ids.candidateRankCount.textContent,/表示中/);
 assert.match(ids.candidateGpuRanks.innerText,/1位/);assert.match(ids.candidateCpuRanks.innerText,/PassMark CPU Mark/);assert.match(ids.candidateCpuRanks.innerText,/1位/);assert.doesNotMatch(ids.candidateCpuRanks.innerText,/順位外/);assert(actualCards().every(c=>flatten(c).some(x=>x.className?.includes('rank-cpu')&&x.innerText.includes('位'))));assert(actualCards().some(c=>flatten(c).some(x=>x.className?.includes('candidate-rank-badge'))));
 ids.limit.value='5';ids.limit.onchange();assert.equal(ids.candidateRankCount.textContent,'表示中 '+actualCards().length+'台の比較');assert(isBalanceSorted());verifySums();
 // Fresh stock endpoint: only confirmed items are shown by default, sold stashed for comparison, unknown separate.
 ids.clearSelected.onclick();ids.restart.onclick();remoteFail=false;
 const date=new Date().toISOString(),first=cat.items[0],second=cat.items[1],old=cat.items[2];
 const confirmed=(p,price)=>({...p,price,liveState:'in_stock',liveCheckedAt:date,stock:'在庫あり（販売ページ表示）',liveSourceUrl:p.url,specsVerified:true});
 livePayload={schemaVersion:1,kind:'live-stock-v1',updatedAt:cat.updatedAt,checkedAt:date,items:[confirmed(first,123456),{...second,liveState:'unknown',stock:'現在の在庫・価格未確認'},confirmed(old,234567)],unavailable:[],stats:{verified:2,unknown:1,excluded:0,pages:3,discovered:0}};
 ids.chatForm.events.submit(ev);await wait();assert.equal(actualCards().length,2);assert.match(ids.liveLabel.textContent,/確認済み 2台/);assert(actualCards().some(c=>c.innerText.includes('123,456')));assert(isBalanceSorted());
 assert(actualCards().every(c=>c.innerText.includes('在庫あり（販売ページ表示）')));
 assert(!actualCards().some(c=>c.innerText.includes(second.name)));
 ids.liveUnknown.onclick();assert(actualCards().length>=3);assert(actualCards().some(c=>c.innerText.includes('以前の掲載価格')));
 ids.liveUnknown.onclick();assert.equal(actualCards().length,2);
 compare(actualCards().find(c=>c.innerText.includes(first.name)));livePayload={...livePayload,items:[confirmed(old,200000)],unavailable:[{id:first.id,checkedAt:date,stock:'販売終了'}],stats:{verified:1,unknown:0,excluded:1,pages:2}};
 ids.liveRefresh.onclick();await wait();assert.equal(actualCards().length,1);assert(!actualCards().some(c=>c.innerText.includes(first.name)));assert.match(ids.comparison.innerText,/販売終了・在庫なし/);
 // Live price/stock changes must not resurrect expensive candidates in cheap mode.
 ids.clearSelected.onclick();ids.restart.onclick();ids.message.value='めっちゃかめれおん、とりあえず動けば、できるだけ安く';
 const low=cat.items.find(p=>p.gpu==='RTX 5060'&&p.type==='desktop'&&p.ram>=16),high=cat.items.find(p=>p.gpu==='RTX 5080'&&p.type==='desktop'&&p.ram>=16);
 livePayload={...livePayload,items:[confirmed(low,175000),confirmed(high,650000)],unavailable:[],stats:{verified:2,unknown:0,excluded:0,pages:2}};
 ids.chatForm.events.submit(ev);await wait();assert.deepEqual(prices(),[175000]);assert.match(ids.pricePolicy.textContent,/175,000/);
 livePayload={...livePayload,items:[confirmed(low,185000),confirmed(high,650000)],unavailable:[],stats:{verified:2,unknown:0,excluded:0,pages:2}};
 ids.liveRefresh.onclick();await wait();assert.deepEqual(prices(),[185000]);assert.match(ids.pricePolicy.textContent,/185,000/);assert.equal(ids.sort.value,'balance');
 // If only an expensive PC actually satisfies the conditions, the true minimum is shown, not a fake cheap price.
 livePayload={...livePayload,items:[confirmed(high,650000)],unavailable:[{id:low.id,checkedAt:date,stock:'販売終了'}],stats:{verified:1,unknown:0,excluded:1,pages:1}};
 ids.liveRefresh.onclick();await wait();assert.deepEqual(prices(),[650000]);assert.match(ids.pricePolicy.textContent,/650,000/);
 ids.navConsult.onclick();ids.demoStart.onclick();assert.equal(actualCards().length,3);assert.equal(ids.liveStatus.hidden,true);ids.navConsult.onclick();
 console.log('PASS: candidate-specific GPU rankings and unified PassMark CPU ranks for all 93 PCs/24 distinct CPUs, ties, mobile, marked proxy and provisional unknown, card badges, page-size recalculation; live stock only, refresh, sold-out removal, unknown toggle, demo isolation');
 console.log('PASS: 93 listings 12 stores; exact GPU, budget, SSD, RAM, type; price sort and limit; comparison; sample isolation; near-match; offline catalog fallback; manual; no seller API requests');
})().catch(e=>{console.error(e);process.exitCode=1});
