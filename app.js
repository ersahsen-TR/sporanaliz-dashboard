const manual=(()=>{try{return JSON.parse(localStorage.getItem('sa_results'))||{}}catch(e){return{}}})();
function saveManual(){try{localStorage.setItem('sa_results',JSON.stringify(manual))}catch(e){}}
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const pc=v=>v==null?'—':v.toFixed(1).replace('.',',')+'%';
const nf=(v,d=2)=>v==null?'veri yok':(Number.isInteger(v)?String(v):v.toFixed(d).replace('.',','));
let ledger=[],testRows=null;
const score=m=>m.hg!=null?[m.hg,m.ag]:manual[m.id]||null;
const outcome=s=>s[0]>s[1]?'1':s[0]<s[1]?'2':'X';
function applyPrograms(){matches.forEach(m=>{const p=programs.find(p=>p.k===m.league+'|'+key(m.home)+'|'+key(m.away));m.program=p?p.code:''});
const s=$('program'),old=s.value;s.length=1;[...new Set(programs.map(p=>p.code))].forEach(c=>s.add(new Option(c,c)));s.value=old}
async function load(){$('status').textContent='Veriler yükleniyor…';problems=[];
const got=await Promise.all(LEAGUES.map(L=>loadLeague(L).catch(e=>{problems.push(L.name+': veri alınamadı ('+e.message.slice(0,3)+').');return[]})));
matches=got.flat().sort((a,b)=>a.date-b.date);try{buildAt=JSON.parse(await get(RAW+'oladeeayo/open-matchday/master/build_summary.json')).generated_utc||''}catch(e){}
loadedAt=new Date();matches.forEach(m=>{m.sez=predict(m)});
problems.push(...await loadExtra());
matches.forEach(m=>{const blocked=m.sez.reason&&/sonucu kaynakta yok|çelişiyor/.test(m.sez.reason);m.frm=blocked?{reason:m.sez.reason}:predictForm(m)});
ledger=await readLedger();
applyModel();applyPrograms();teamLists();summary();live();testRows=null;$('bt').replaceChildren();render()}
// Kayıt defteri doğrudan depodan okunur (Pages kopyası workflow commit'lerinden sonra güncellenmez).
// Önce GitHub API, olmazsa raw adresi; ikisi de önbelleksiz. Eski Pages kopyasına düşülmez.
async function readLedger(){const repo='ersahsen-TR/sporanaliz-dashboard';
for(const[u,h]of[['https://api.github.com/repos/'+repo+'/contents/tahmin_kayitlari.json?ref=main',{Accept:'application/vnd.github.raw+json'}],['https://raw.githubusercontent.com/'+repo+'/main/tahmin_kayitlari.json?t='+Date.now(),{}]]){
try{const r=await fetch(u,{cache:'no-store',headers:h});if(r.ok){const k=(await r.json()).kayitlar;if(Array.isArray(k))return k}}catch(e){}}
problems.push('Tahmin kayıt defteri depodan okunamadı.');return[]}
const FIELDS=['reason','p1','px','p2','lamH','lamA','top','pick','n','teamN','o15','o25','o35','btts','ht','corners','level','nH','nA'];
function applyModel(){const f=$('model').value==='frm';matches.forEach(m=>{FIELDS.forEach(k=>delete m[k]);Object.assign(m,f?m.frm:m.sez)})}
function visible(){const now=Date.now(),w=$('when').value,from=$('from').value,to=$('to').value,q=norm($('search').value);return matches.filter(m=>{
const played=score(m)!=null,t=+m.date;
if(from||to){const d=trDay(m.date);if((from&&d<from)||(to&&d>to))return false}else if(w==='past'){if(!played)return false}else{if(m.hg!=null||t<now-3*36e5)return false;if(w==='week'&&t>now+7*864e5)return false}
if($('league').value&&m.league!==$('league').value)return false;if($('program').value&&m.program!==$('program').value)return false;
if($('pick').value&&m.pick!==$('pick').value)return false;if($('suff').value&&(($('suff').value==='yes')!==!!m.pick))return false;
return!q||norm(m.home+m.away).includes(q)})}
function status(m){if(!m.pick)return['Veri yetersiz: '+m.reason,'warn'];if(m.check==='conflict')return[m.note,'bad'];if(m.check==='date')return['Analiz edildi · '+m.note,'warn'];return['Analiz edildi · '+m.note,m.check==='ok'?'ok':'']}
function render(){const rows=visible();if($('when').value==='past')rows.reverse();
const done=rows.filter(m=>m.pick),waiting=done.filter(m=>score(m)==null);
$('kpis').replaceChildren(...[['Toplam maç',rows.length],['Analiz edilen',done.length],['Sonuç bekleyen tahmin',waiting.length],['Veri yetersiz',rows.length-done.length],['Güçlü tahmin',WAIT],['Veri güncellemesi',buildAt?new Date(buildAt).toLocaleString('tr-TR'):'—','open-matchday derlemesi'],['Kayıtlı tahmin',ledger.length],['Son analiz',loadedAt?loadedAt.toLocaleTimeString('tr-TR'):'—']].map(([l,v,f])=>{const c=el('div',null,'card'),val=el('div',v,'kvalue');if(String(v).length>8)val.style.fontSize='18px';c.append(el('div',l,'klabel'),val,el('div',f||'','kfoot'));return c}));
const last=matches.filter(m=>m.hg!=null).reduce((a,m)=>!a||m.date>a?m.date:a,null);
const stale=buildAt&&Date.now()-Date.parse(buildAt)>48*36e5;
$('status').textContent=(stale?'UYARI: open-matchday 48 saatten uzun süredir güncellenmedi. ':'')+(problems.length?problems.join(' ')+' ':'')+(last?`Son sonuç: ${dmy(trDay(last))}. Çelişkili skor: ${matches.filter(m=>m.check==='conflict').length}. Kaynaklar günde bir güncellenir; canlı skor değildir.`:'Geçmiş sonuç yüklenemedi.');
$('count').textContent=rows.length+' maç · ayrıntı için satıra tıkla';
const b=$('tbody');b.replaceChildren();if(!rows.length){const td=el('td','Filtreye uygun maç yok.','empty');td.colSpan=16;const tr=el('tr');tr.append(td);b.append(tr)}
for(const m of rows){const s=score(m),tr=el('tr'),[txt,cls]=status(m);
[m.program||'—',m.league,dmy(trDay(m.date))+' '+trTime(m.date),m.home+' – '+m.away,pc(m.p1),pc(m.px),pc(m.p2),m.pick||'—',m.pick?m.lamH.toFixed(2)+' – '+m.lamA.toFixed(2):'—',m.pick?m.top[0][0]:'—',m.pick?(m.level||'Yeterli'):'Yetersiz',WAIT,WAIT,srcLabel(m),s?`${s[0]}-${s[1]}`+(m.pick?(outcome(s)===m.pick?' ✓':' ✗'):''):'—'].forEach((v,i)=>tr.append(el('td',v,i===3?'team':i>3&&i<7?'prob':'')));
const td=el('td');td.append(el('span',txt,'pill '+cls));tr.append(td);tr.onclick=()=>{selected=m.id;detail();$('detail').scrollIntoView({behavior:'smooth'})};b.append(tr)}
stats()}
function form(team,before,where){const k=key(team);const l=matches.filter(x=>x.hg!=null&&x.date<before&&(where==='h'?key(x.home)===k:where==='a'?key(x.away)===k:key(x.home)===k||key(x.away)===k)).slice(-5).reverse();
return l.map(x=>`${dmy(trDay(x.date))}  ${x.home} ${x.hg}-${x.ag} ${x.away}`)}
function pool(){const p=$('period').value;return p==='2026'?hist.filter(x=>x.date>=new Date('2026-01-01')):p==='2627'?hist.filter(x=>x.season==='2026/27'):hist}
function chart(team,list){const k=key(team),r=list.slice().reverse(),NS='http://www.w3.org/2000/svg',s=document.createElementNS(NS,'svg');s.setAttribute('viewBox',`0 0 ${Math.max(r.length,1)*30} 90`);s.style.width='100%';s.style.maxHeight='140px';
const add=(t,a,txt)=>{const e=document.createElementNS(NS,t);for(const[n,v]of Object.entries(a))e.setAttribute(n,v);if(txt!=null)e.textContent=txt;s.append(e)};
r.forEach((x,i)=>{const h=x.H===k,f=h?x.hg:x.ag,a=h?x.ag:x.hg,x0=i*30;add('rect',{x:x0+4,y:70-f*10,width:10,height:Math.max(f*10,1),fill:'#48d7d0'});add('rect',{x:x0+16,y:70-a*10,width:10,height:Math.max(a*10,1),fill:'#ff7d86'});add('text',{x:x0+15,y:84,'text-anchor':'middle','font-size':10,fill:'#9fb0c6'},f>a?'G':f===a?'B':'M')});return s}
function reasons(m,n){const P=pool(),H=lastGames(m.league,m.home,m.date,n,'h',P),A=lastGames(m.league,m.away,m.date,n,'a',P),hg=lastGames(m.league,m.home,m.date,n,'',P),ag=lastGames(m.league,m.away,m.date,n,'',P);
const g=(t,l)=>Object.fromEntries(teamStats(m.league,t,l).filter(r=>r[1]).map(r=>[r[0],r[1]]));const h=g(m.home,H),a=g(m.away,A),ha=g(m.home,hg),aa=g(m.away,ag),out=[];
out.push(`${m.home} son ${ha['Oynanan maç'].v} maçında ${ha['Galibiyet'].v??0} galibiyet aldı.`);
out.push(`${m.home} iç sahada son ${H.length} maçta maç başı ${nf(h['Gol / maç'].v)} gol attı, ${nf(h['Yenilen / maç'].v)} gol yedi.`);
out.push(`${m.away} deplasmanda son ${A.length} maçta maç başı ${nf(a['Gol / maç'].v)} gol attı, ${nf(a['Yenilen / maç'].v)} gol yedi.`);
if(h['İsabetli şut / maç'].n)out.push(`${m.home} iç sahada maç başı ${nf(h['İsabetli şut / maç'].v,1)} isabetli şut üretti (${h['İsabetli şut / maç'].n} maç verisi).`);
out.push(`${m.away} son ${aa['Oynanan maç'].v} maçında karşılıklı gol oranı ${pc(aa['KG var %'].v)}.`);
if(m.pick)out.push(`Modele etkisi: gol beklentisi yalnızca gollerden hesaplanır (${m.home} ${nf(m.lamH)}, ${m.away} ${nf(m.lamA)}). Şut, korner, faul ve kart bilgisi 1-X-2 olasılığını değiştirmez.`);
return out}
function trend(team,list){const k=key(team),a=list.slice(0,5),b=list.slice(5,10);if(b.length<5)return`${team}: trend için 10 maç yok (${list.length}).`;
const av=(l,fn)=>{const v=l.map(x=>fn(x,x.H===k)).filter(v=>v!=null);return v.length?v.reduce((s,y)=>s+y,0)/v.length:null};
const line=(name,fn,up,down)=>{const x=av(a,fn),y=av(b,fn);if(x==null||y==null)return`${name}: veri yok`;return`${name}: ${nf(y)} → ${nf(x)} (${x-y>0.2?up:y-x>0.2?down:'yatay'})`};
return`${team} (önceki 5 → son 5) · `+[line('gol',(x,h)=>h?x.hg:x.ag,'yükseliş','düşüş'),line('yenilen gol',(x,h)=>h?x.ag:x.hg,'savunma kötüleşiyor','savunma iyileşiyor'),line('isabetli şut',(x,h)=>(h?x.h.t:x.a.t)??null,'hücum yükseliyor','hücum düşüyor')].join(' · ')}
function detail(){const m=matches.find(x=>x.id===selected)||(selected&&selected.custom),d=$('detail');if(!m){d.style.display='none';return}d.style.display='block';const n=+$('win').value,P=pool();
const head=el('div',null,'panelhead'),close=el('button','Kapat');close.onclick=()=>{selected=null;detail()};head.append(el('h2',`${m.home} – ${m.away}`+(m.custom?' · takım karşılaştırması':` · ${dmy(trDay(m.date))} ${trTime(m.date)}`)),close);
const cols=el('div',null,'cols');const col=(t,lines)=>{const c=el('div');c.append(el('h3',t),...(lines.length?lines:['Kayıt yok']).map(x=>el('p',x,'small')));cols.append(c)};
if(!m.custom){col('Tahmin ('+($('model').value==='frm'?'son 15 ağırlıklı':'sezon modeli')+')',m.pick?[`1: ${pc(m.p1)}  X: ${pc(m.px)}  2: ${pc(m.p2)}`,`Beklenen gol: ${nf(m.lamH)} – ${nf(m.lamA)}`,'En olası skorlar: '+m.top.map(t=>`${t[0]} (${pc(t[1])})`).join(', '),...[['1,5',m.o15],['2,5',m.o25],['3,5',m.o35]].map(([l,v])=>`${l} üst ${pc(v)} · alt ${pc(v==null?null:100-v)}`),`Karşılıklı gol: var ${pc(m.btts)} · yok ${pc(100-m.btts)}`,m.ht?`İlk yarı 1-X-2: ${pc(m.ht.p1)} / ${pc(m.ht.px)} / ${pc(m.ht.p2)} · İY 0,5 üst ${pc(m.ht.o05)}`:'İlk yarı: veri yetersiz',m.corners?`Korner (test edilmedi): ${nf(m.corners.h,1)} – ${nf(m.corners.a,1)} · 9,5 üst ${pc(m.corners.o95)}`:'Korner: veri yetersiz',`Dayanak: ev ${m.nH??m.teamN} / dep ${m.nA??''} maç`,`Veri yeterliliği: ${m.level||'Yeterli'} · Güven: ${WAIT}`,m.note]:[m.reason,m.note]);
col('Tahmin gerekçesi',reasons(m,n));
const o=m.frm,s=m.sez;col('İki model',[s?.pick?`Sezon: ${pc(s.p1)} / ${pc(s.px)} / ${pc(s.p2)}`:'Sezon: '+(s?.reason||'—'),o?.pick?`Son 15 ağırlıklı: ${pc(o.p1)} / ${pc(o.px)} / ${pc(o.p2)}`:'Son 15: '+(o?.reason||'—')])}
const views=[['Genel',''],['İç saha','h'],['Deplasman','a']],sets=[m.home,m.away].flatMap(t=>views.map(([l,w])=>{const list=lastGames(m.league,t,m.date,n,w,P);return{t,l,list,st:teamStats(m.league,t,list)}}));
const wrap=el('div',null,'tablewrap'),tb=el('table'),hr=el('tr');['İstatistik (maç sayısı)',...sets.map(s=>`${s.t} · ${s.l}`)].forEach(v=>hr.append(el('th',v)));tb.append(hr);
sets[0].st.forEach((row,i)=>{const tr=el('tr');if(!row[1]){const td=el('td',row[0],'team');td.colSpan=7;tr.append(td)}else{tr.append(el('td',row[0]));sets.forEach(s=>{const c=s.st[i][1];tr.append(el('td',c.n?`${nf(c.v)} (${c.n})`:'veri yok'))})}tb.append(tr)});wrap.append(tb);
const form=el('div',null,'cols');[m.home,m.away].forEach(t=>{const c=el('div'),l15=lastGames(m.league,t,m.date,15,'',P);const f=k=>{const l=l15.slice(0,k);return `son ${k}: ${l.map(x=>{const h=x.H===key(t),a=h?x.hg:x.ag,b=h?x.ag:x.hg;return a>b?'G':a===b?'B':'M'}).join('')||'—'} (${l.length} maç)`};
c.append(el('h3',t+' · form'),el('p',f(5),'small'),el('p',f(10),'small'),el('p',f(15),'small'),el('p',`Ağırlıklı form puanı: ${nf(formScore(t,l15),1)} / 100 (son 5 maç 2 kat, 6–15. maçlar 1 kat)`,'small'),el('p',trend(t,l15),'small'),el('p','Turkuaz: atılan, kırmızı: yenilen gol (soldan sağa eskiden yeniye)','small'),chart(t,l15.slice(0,n)),
...lastGames(m.league,t,m.date,n,'',P).map(x=>el('p',`${dmy(trDay(x.date))} · ${x.league} · ${x.home} ${x.hg}-${x.ag} ${x.away} · ${x.src}`,'small')));form.append(c)});
d.replaceChildren(head,cols,el('h2',`Son ${n} maç performansı`),wrap,form);
if(m.league==='Süper Lig')d.append(el('p','Süper Lig uyarısı: Aralık 2025 – Mayıs 2026 sonuçları onaylı kaynaklarda yok; yalnızca 2026/27 maçları kullanılır.','small'));
if(!m.custom&&m.hg==null){const box=el('div',null,'controls'),a=el('input'),b=el('input'),save=el('button','Sonucu kaydet'),del=el('button','Sil');a.type=b.type='number';a.min=b.min=0;const s=manual[m.id];if(s){a.value=s[0];b.value=s[1]}
save.onclick=()=>{const x=a.valueAsNumber,y=b.valueAsNumber;if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0)return;manual[m.id]=[x,y];saveManual();render();detail()};del.onclick=()=>{delete manual[m.id];saveManual();render();detail()};
box.append(el('span','Gerçekleşen sonuç (yalnız bu tarayıcıda saklanır):','small'),a,b,save,del);d.append(box)}}
function table(head,rows){const t=el('table');t.style.minWidth='0';const h=el('tr');head.forEach(v=>h.append(el('th',v)));t.append(h);rows.forEach(r=>{const tr=el('tr');r.forEach(v=>tr.append(el('td',v)));t.append(tr)});const w=el('div',null,'tablewrap');w.append(t);return w}
const HEAD=['Grup / model','Maç','1X2','Brier','Log Loss','1,5 ü/a','2,5 ü/a','3,5 ü/a','KG','Skor'];
const line=(label,s)=>s?[label,s.n,pc(s.acc),nf(s.brier,3),nf(s.logloss,3),pc(s.o15),pc(s.o25),pc(s.o35),pc(s.btts),pc(s.score)]:[label,0,'—','—','—','—','—','—','—','—'];
const groups=(R,lg)=>[['Tümü',R],['Son 30',R.slice(-30)],['Son 50',R.slice(-50)],['Son 100',R.slice(-100)],...LEAGUES.map(L=>[L.name,R.filter(r=>lg(r)===L.name)])];
function runTest(){testRows=testRows||backtest();const rows=[];for(const[g,l]of groups(testRows,r=>r.m.league))for(const[n,k]of[['sezon','a'],['son 15','b'],['taban (lig oranı)','base']])rows.push(line(g+' · '+n,score1x2(l,k)));$('bt').replaceChildren(table(HEAD,rows))}
function live(){const R=[];for(const k of ledger){const m=matches.find(x=>x.id===k.id&&x.hg!=null&&Math.abs(x.date-Date.parse(k.date))<3*864e5);if(m&&m.check!=='conflict'&&Date.parse(k.recorded)<Date.parse(k.date)&&k.frm&&k.sez)R.push({m,a:k.sez,b:k.frm})}
R.sort((a,b)=>a.m.date-b.m.date);const info=el('p',`Kayıtlı tahmin: ${ledger.length} · sonuçlanan: ${R.length}. Kayıtlar maç başlamadan önce yazılır ve sonradan değiştirilmez.`,'small');
const rows=[];if(R.length)for(const[g,l]of groups(R,r=>r.m.league))for(const[n,k]of[['sezon','a'],['son 15','b']])rows.push(line(g+' · '+n,score1x2(l,k)));
$('live').replaceChildren(info,...(R.length?[table(HEAD,rows)]:[]))}
function summary(){const rows=LEAGUES.map(L=>{const a=hist.filter(x=>x.league===L.name&&x.date>=new Date('2026-01-01')),b=a.filter(x=>x.season==='2026/27');return[L.name,a.length,b.length,a.length?dmy(trDay(a[0].date)):'—',a.length?dmy(trDay(a.at(-1).date)):'—',b.filter(x=>x.h.s!=null).length]});
$('summary').replaceChildren(table(['Lig','2026 yılında oynanan','2026/27 sezonu','İlk','Son','Şut/korner verili'],rows),el('p','2025/26 kaynağı openfootball (tek kaynak; İngiltere, Almanya, İspanya, Fransa). 2026/27 kaynağı open-matchday. İlk golü atan bilgisi yalnız Bundesliga’da; ilk yarı korneri hiçbir kaynakta yok.','small'))}
function teamLists(){const list=LEAGUES.flatMap(L=>[...new Map(matches.filter(m=>m.league===L.name).map(m=>[key(m.home),m.home])).values()].sort().map(t=>[L.name+'|'+t,L.name+' · '+t]));
for(const id of['t1','t2']){const s=$(id);s.length=1;list.forEach(([v,l])=>s.add(new Option(l,v)))}}
function stats(){const lg=$('league').value,done=matches.filter(m=>m.pick&&score(m)&&(!lg||m.league===lg)&&m.check!=='conflict');
const t=el('table');t.style.minWidth='0';const add=(label,list)=>{const hit=list.filter(m=>outcome(score(m))===m.pick).length,tr=el('tr');[label,list.length,hit,list.length?pc(hit/list.length*100):'—'].forEach(v=>tr.append(el('td',v)));t.append(tr)};
const h=el('tr');['Grup','Maç','İsabet','Oran'].forEach(v=>h.append(el('th',v)));t.append(h);add('Tümü',done);['1','X','2'].forEach(p=>add('Tercih '+p,done.filter(m=>m.pick===p)));LEAGUES.forEach(L=>add(L.name,done.filter(m=>m.league===L.name)));
$('stats').replaceChildren(t)}
$('prog').onchange=async e=>{const f=e.target.files[0];if(!f)return;const rows=parseCSV(await f.text());let ok=0,bad=0;
for(const r of rows){const lg=norm(r['Lig']).includes('superlig')?'Süper Lig':r['Lig'],k=lg+'|'+key(r['Ev sahibi'])+'|'+key(r['Deplasman']);if(matches.some(m=>m.id===k)){programs=programs.filter(p=>p.k!==k);programs.push({k,code:r['Program kodu']||f.name});ok++}else bad++}
applyPrograms();$('program').value=rows[0]?.['Program kodu']||'';$('when').value='future';render();$('status').textContent=`Program yüklendi: ${ok} maç eşleşti, ${bad} eşleşmedi.`;e.target.value=''};
$('export').onclick=()=>{const rows=[['Program','Lig','Tarih','Saat (TR)','Ev sahibi','Deplasman','1','X','2','Model tercihi','Ev gol beklentisi','Dep gol beklentisi','Skor 1','Skor 2','Skor 3','Güven','Risk','Kaynak','Sonuç','Durum']];
for(const m of visible()){const s=score(m);rows.push([m.program,m.league,dmy(trDay(m.date)),trTime(m.date),m.home,m.away,m.p1?.toFixed(2)??'',m.px?.toFixed(2)??'',m.p2?.toFixed(2)??'',m.pick||'',m.lamH?.toFixed(3)??'',m.lamA?.toFixed(3)??'',...(m.top?m.top.map(t=>t[0]):['','','']),WAIT,WAIT,srcLabel(m),s?s.join('-'):'',status(m)[0]])}
const a=el('a');a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='SporAnaliz_Tahminler.csv';document.body.append(a);a.click();a.remove()};
LEAGUES.forEach(L=>$('league').add(new Option(L.name,L.name)));
$('model').onchange=()=>{applyModel();render();detail()};$('win').onchange=$('period').onchange=detail;$('runbt').onclick=runTest;
$('compare').onclick=()=>{const[a,b]=[$('t1').value,$('t2').value].map(v=>v.split('|'));if(!a[1]||!b[1])return;if(a[0]!==b[0]){$('status').textContent='Karşılaştırma için aynı ligden iki takım seç.';return}selected={custom:{custom:true,league:a[0],home:a[1],away:b[1],date:new Date()}};detail();$('detail').scrollIntoView()};
['program','league','when','pick','suff'].forEach(id=>$(id).onchange=()=>{if(id==='when')$('from').value=$('to').value='';render()});$('from').onchange=$('to').onchange=render;$('search').oninput=render;$('refresh').onclick=load;load();
