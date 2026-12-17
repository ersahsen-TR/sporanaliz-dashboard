const RAW='https://raw.githubusercontent.com/';
const LEAGUES=[
{name:'Süper Lig',om:'TUR_1_super-lig',of:'openfootball/europe/master/turkey/2026-27_tr1.txt',txt:true},
{name:'Premier League',om:'ENG_1_premier-league',of:'openfootball/football.json/master/2026-27/en.1.json'},
{name:'Bundesliga',om:'GER_1_bundesliga',of:'openfootball/football.json/master/2026-27/de.1.json'},
{name:'La Liga',om:'ESP_1_la-liga',of:'openfootball/football.json/master/2026-27/es.1.json'},
{name:'Ligue 1',om:'FRA_1_ligue-1',of:'openfootball/football.json/master/2026-27/fr.1.json'}];
const norm=s=>String(s??'').toLocaleLowerCase('tr-TR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/[^a-z0-9]+/g,'');
// Takım adı eşleştirme: farklı kaynak yazımları tek anahtara indirgenir.
const KEYS=['amed','kasimpasa','konyaspor','basaksehir','galatasaray','genclerbirligi','samsunspor','besiktas','trabzonspor','fenerbahce','goztepe','eyupspor','erzurum','alanyaspor','corum','gaziantep','rizespor','kocaelispor',
'arsenal','astonvilla','bournemouth','brentford','brighton','chelsea','coventry','crystalpalace','everton','fulham','hull','ipswich','leeds','liverpool','newcastle','sunderland',
'bayern','werder','mainz','koln','leverkusen','frankfurt','augsburg','paderborn','elversberg','hamburg','leipzig','dortmund','freiburg','stuttgart','unionberlin','hoffenheim','schalke',
'osasuna','celta','alaves','elche','barcelona','getafe','levante','malaga','racing','deportivo','espanyol','vallecano','betis','realmadrid','sociedad','sevilla','valencia','villarreal',
'auxerre','monaco','angers','troyes','lorient','lille','lemans','nice','lyon','marseille','parisfc','lens','strasbourg','brest','rennais','toulouse'];
const ALIAS=[[/havre/,'lehavre'],[/manchestercity|^mancity$/,'mancity'],[/manchesterunited|^manutd$/,'manutd'],[/nottingham|nottm/,'forest'],[/tottenham|^spurs$/,'spurs'],[/gladbach/,'gladbach'],[/espanyol/,'espanyol'],[/lens/,'lens'],[/athletic(club|bilbao)/,'athletic'],[/atletico/,'atletico'],[/deportivoalaves/,'alaves'],[/parissaintgermain|^psg$/,'psg'],[/staderennais|^rennes$/,'rennais']];
function key(n){const s=norm(n);for(const[r,k]of ALIAS)if(r.test(s))return k;return KEYS.find(k=>s.includes(k))||s}
function parseCSV(t){t=t.replace(/^\uFEFF/,'');const first=t.split(/\r?\n/).find(x=>x.trim())||'',d=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';const rows=[];let r=[],c='',q=false;for(let i=0;i<t.length;i++){const x=t[i];if(x==='"'){if(q&&t[i+1]==='"'){c+='"';i++}else q=!q}else if(x===d&&!q){r.push(c);c=''}else if((x==='\n'||x==='\r')&&!q){if(x==='\r'&&t[i+1]==='\n')i++;r.push(c);if(r.some(z=>z.trim()))rows.push(r);r=[];c=''}else c+=x}r.push(c);if(r.some(z=>z.trim()))rows.push(r);const h=(rows.shift()||[]).map(x=>x.trim());return rows.map(a=>Object.fromEntries(h.map((k,i)=>[k,String(a[i]??'').trim()])))}
// open-matchday saatleri UTC+1; Türkiye = +2 saat.
function omDate(d,t){const[y,m,g]=d.split('-').map(Number),[h,mi]=(t||'12:00').split(':').map(Number);return new Date(Date.UTC(y,m-1,g,h-1,mi))}
const trDay=d=>new Date(+d+3*36e5).toISOString().slice(0,10);
const trTime=d=>new Date(+d+3*36e5).toISOString().slice(11,16);
const dmy=s=>s.split('-').reverse().join('.');
const MONTH={Jan:1,Feb:2,Mar:3,Apr:4,May:5,Jun:6,Jul:7,Aug:8,Sep:9,Oct:10,Nov:11,Dec:12};
function parseTxt(t){const out=[];let date='';for(const line of t.split(/\r?\n/)){let m=line.match(/^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (\w{3}) (\d+)/);if(m){const mo=MONTH[m[1]];date=`${mo>=7?2026:2027}-${String(mo).padStart(2,'0')}-${m[2].padStart(2,'0')}`;continue}
m=line.match(/^\s+(?:\d{1,2}:\d{2}\s+)?(\S.*?)\s{2,}(\d+)-(\d+)(?:\s+\([\d-]+\))?\s{2,}(\S.*?)\s*$/);if(m){out.push({date,home:m[1],away:m[4],hg:+m[2],ag:+m[3]});continue}
m=line.match(/^\s+(?:\d{1,2}:\d{2}\s+)?(\S.*?)\s+v\s+(\S.*?)\s*$/);if(m&&date)out.push({date,home:m[1],away:m[2]})}return out}
function parseJson(t){return JSON.parse(t).matches.map(x=>{const ft=Array.isArray(x.score)?x.score:x.score?.ft;return{date:x.date,home:x.team1,away:x.team2,hg:ft?.[0],ag:ft?.[1]}})}
async function get(u){const r=await fetch(u,{cache:'no-cache'});if(!r.ok)throw new Error(r.status+' '+u);return r.text()}
let matches=[],programs=[],problems=[],loadedAt=null,buildAt='',selected=null;
async function loadLeague(L){const base=RAW+'oladeeayo/open-matchday/master/data/'+L.om+'/';
const[res,fix]=await Promise.all([get(base+'results_2627.csv'),get(base+'fixtures_2627.csv')]);
let other=[];try{const t=await get(RAW+L.of);other=L.txt?parseTxt(t):parseJson(t)}catch(e){problems.push(L.name+': openfootball okunamadı, çapraz kontrol yapılamadı.')}
const idx=new Map(other.map(x=>[key(x.home)+'|'+key(x.away),x]));
const seen=new Map();
const add=(x,played)=>{const id=L.name+'|'+key(x.home)+'|'+key(x.away);const m={id,league:L.name,home:x.home,away:x.away,date:omDate(x.date,x.time),hg:played&&x.ft_home!==''?+x.ft_home:null,ag:played&&x.ft_away!==''?+x.ft_away:null,program:''};
const o=idx.get(key(x.home)+'|'+key(x.away));
if(!o){m.check='tek';m.note='Yalnız open-matchday'}
else if(m.hg!=null&&o.hg!=null){if(m.hg===o.hg&&m.ag===o.ag){m.check='ok';m.note='İki kaynakta skor aynı'}else{m.check='conflict';m.note=`Skor çelişkisi: ${m.hg}-${m.ag} / openfootball ${o.hg}-${o.ag}`}}
else if(m.hg!=null){m.check='tek';m.note='Skor yalnız open-matchday’de'}
else if(o.date===x.date){m.check='ok';m.note='Tarih iki kaynakta aynı'}
else{m.check='date';m.note=`Tarih farkı: openfootball ${dmy(o.date)}`}
if(!seen.has(id)||played)seen.set(id,m)};
parseCSV(fix).forEach(x=>add(x,false));parseCSV(res).forEach(x=>add(x,true));
return[...seen.values()]}
function poisson(l,k){if(l===0)return k===0?1:0;let log=-l+k*Math.log(l);for(let i=2;i<=k;i++)log-=Math.log(i);return Math.exp(log)}
// SporAnaliz web sürümündeki Poisson çekirdeği; formül ve sabitler değiştirilmedi.
const WAIT='11.2.9 kuralı bekleniyor';
const srcLabel=m=>m.check==='ok'?'İki kaynak':m.check==='date'?'Tarih farkı':m.check==='conflict'?'Skor çelişkisi':'Tek kaynak';
function predict(f){const gap=matches.some(x=>x.league===f.league&&x.hg==null&&x.date<f.date&&+x.date<Date.now()-36*36e5&&[key(x.home),key(x.away)].some(k=>k===key(f.home)||k===key(f.away)));
if(gap)return{reason:'Takımın oynanmış görünen bir maçının sonucu kaynakta yok.'};
if(f.check==='conflict')return{reason:'Kaynaklar skor konusunda çelişiyor.'};
const h=matches.filter(x=>x.league===f.league&&x.hg!=null&&x.check!=='conflict'&&x.date<f.date);
if(h.length<30)return{reason:`Ligde ${h.length} uygun geçmiş maç var; en az 30 gerekli.`};
const lh=h.reduce((a,x)=>a+x.hg,0)/h.length,la=h.reduce((a,x)=>a+x.ag,0)/h.length;if(lh<=0||la<=0)return{reason:'Lig gol ortalaması hesaplanamadı.'};
const H=key(f.home),A=key(f.away);let hn=0,hf=0,ha=0,hall=0,an=0,af=0,aa=0,aall=0;
for(const x of h){const xh=key(x.home),xa=key(x.away);if(xh===H){hn++;hf+=x.hg;ha+=x.ag;hall++}else if(xa===H)hall++;if(xa===A){an++;af+=x.ag;aa+=x.hg;aall++}else if(xh===A)aall++}
if(hall<5||aall<5)return{reason:`Takım geçmişi yetersiz (ev ${hall}/5, dep ${aall}/5).`};
const k=5,sm=(t,n,p)=>(t+k*p)/(n+k),lamH=sm(hf,hn,lh)*sm(aa,an,lh)/lh,lamA=sm(af,an,la)*sm(ha,hn,la)/la,ph=[],pa=[];
for(let i=0;i<=15;i++){ph.push(poisson(lamH,i));pa.push(poisson(lamA,i))}
if(1-ph.reduce((a,b)=>a+b,0)*pa.reduce((a,b)=>a+b,0)>1e-4)return{reason:'Poisson kuyruk toleransı aşıldı.'};
let p1=0,px=0,p2=0;const cells=[];for(let i=0;i<=15;i++)for(let j=0;j<=15;j++){const p=ph[i]*pa[j];cells.push([p,i+'-'+j]);if(i>j)p1+=p;else if(i===j)px+=p;else p2+=p}
const sum=p1+px+p2;p1/=sum;px/=sum;p2/=sum;cells.sort((a,b)=>b[0]-a[0]);
return{p1:p1*100,px:px*100,p2:p2*100,lamH,lamA,top:cells.slice(0,3).map(c=>[c[1],c[0]/sum*100]),pick:[['1',p1],['X',px],['2',p2]].sort((a,b)=>b[1]-a[1])[0][0],n:h.length,teamN:`${hall}/${aall}`}}
// ---- Genişletilmiş veri ve "son maç ağırlıklı" model ----
const PREV={'Premier League':'en.1','Bundesliga':'de.1','La Liga':'es.1','Ligue 1':'fr.1'};
let hist=[];
const num=v=>v===''||v==null?null:+v;
async function loadExtra(){hist=[];const notes=[];
for(const L of LEAGUES){const base=RAW+'oladeeayo/open-matchday/master/data/'+L.om+'/';
 try{const rows=parseCSV(await get(base+'results_2627.csv'));let first={};
  try{const g=parseCSV(await get(base+'goals_2627.csv'));for(const r of g){const k=key(r.home)+'|'+key(r.away);if(r.score_home!==''&&!(k in first))first[k]=+r.score_home>0?'h':'a'}}catch(e){}
  for(const x of rows){if(x.ft_home==='')continue;const k=key(x.home)+'|'+key(x.away),m=matches.find(m=>m.league===L.name&&m.hg!=null&&key(m.home)===key(x.home)&&key(m.away)===key(x.away));if(m&&m.check==='conflict')continue;
   hist.push({league:L.name,season:'2026/27',date:omDate(x.date,x.time),home:x.home,away:x.away,hg:+x.ft_home,ag:+x.ft_away,hh:num(x.ht_home),ha:num(x.ht_away),first:first[k]||null,src:m&&m.check==='ok'?'open-matchday + openfootball':'open-matchday',
   h:{s:num(x.home_shots),t:num(x.home_target),f:num(x.home_fouls),c:num(x.home_corners),y:num(x.home_yellow),r:num(x.home_red)},a:{s:num(x.away_shots),t:num(x.away_target),f:num(x.away_fouls),c:num(x.away_corners),y:num(x.away_yellow),r:num(x.away_red)}})}
 }catch(e){notes.push(L.name+': ayrıntılı istatistik alınamadı.')}
 if(PREV[L.name])try{const j=JSON.parse(await get(RAW+'openfootball/football.json/master/2025-26/'+PREV[L.name]+'.json'));
  for(const x of j.matches){const ft=Array.isArray(x.score)?x.score:x.score?.ft;if(!ft)continue;const ht=Array.isArray(x.score)?null:x.score.ht;
   hist.push({league:L.name,season:'2025/26',date:new Date(x.date+'T12:00:00Z'),home:x.team1,away:x.team2,hg:ft[0],ag:ft[1],hh:ht?ht[0]:null,ha:ht?ht[1]:null,first:null,src:'openfootball (tek kaynak)',h:{},a:{}})}
 }catch(e){notes.push(L.name+': 2025/26 verisi alınamadı.')}}
hist.sort((a,b)=>a.date-b.date);
for(const x of hist){x.H=key(x.home);x.A=key(x.away)}
return notes}
// Takımın belirli tarihten ÖNCEKİ maçları, en yeni başta. where: 'h','a' veya boş (genel).
function lastGames(league,team,before,n,where,pool){const k=key(team),out=[];const src=pool||hist;
for(let i=src.length-1;i>=0&&out.length<n;i--){const x=src[i];if(x.league!==league||x.date>=before)continue;if(where==='h'?x.H!==k:where==='a'?x.A!==k:x.H!==k&&x.A!==k)continue;out.push(x)}return out}
const W=i=>i<5?2:1; // son 5 maç 2 kat, 6-15. maçlar 1 kat
function leagueRows(league,before){const all=hist.filter(x=>x.league===league&&x.date<before);const season=before>=new Date('2026-07-01')?'2026/27':'2025/26';const cur=all.filter(x=>x.season===season);return cur.length>=30?cur:all.slice(-300)}
// Mevcut Poisson formülü: gol beklentisi = yumuşatılmış hücum x yumuşatılmış savunma / lig ortalaması (k=5).
function expected(H,A,L,gf,ga){const k=5;const wm=(list,fn)=>{let s=0,w=0,n=0;list.forEach((x,i)=>{const v=fn(x);if(v==null)return;s+=W(i)*v;w+=W(i);n++});return{m:w?s/w:0,n}};
const avg=fn=>{const v=L.map(fn).filter(v=>v!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0};
const lh=avg(gf),la=avg(ga);if(!(lh>0&&la>0))return null;const sm=(o,p)=>(o.m*o.n+k*p)/(o.n+k);
const hf=wm(H,gf),hga=wm(H,ga),af=wm(A,ga),aga=wm(A,gf);if(Math.min(hf.n,af.n)<5)return null;
return[sm(hf,lh)*sm(aga,lh)/lh,sm(af,la)*sm(hga,la)/la]}
function grid(lh,la){const ph=[],pa=[];for(let i=0;i<=15;i++){ph.push(poisson(lh,i));pa.push(poisson(la,i))}let sum=0,p1=0,px=0,p2=0,o15=0,o25=0,o35=0,bt=0;const cells=[];
for(let i=0;i<=15;i++)for(let j=0;j<=15;j++){const p=ph[i]*pa[j];sum+=p;cells.push([p,i+'-'+j]);if(i>j)p1+=p;else if(i===j)px+=p;else p2+=p;if(i+j>1)o15+=p;if(i+j>2)o25+=p;if(i+j>3)o35+=p;if(i&&j)bt+=p}
cells.sort((a,b)=>b[0]-a[0]);const n=v=>v/sum*100;return{p1:n(p1),px:n(px),p2:n(p2),o15:n(o15),o25:n(o25),o35:n(o35),btts:n(bt),lamH:lh,lamA:la,top:cells.slice(0,3).map(c=>[c[1],n(c[0])]),pick:[['1',p1],['X',px],['2',p2]].sort((a,b)=>b[1]-a[1])[0][0]}}
function predictForm(f){const L=leagueRows(f.league,f.date),H=lastGames(f.league,f.home,f.date,15,'h'),A=lastGames(f.league,f.away,f.date,15,'a');
if(L.length<30)return{reason:'Ligde 30 geçmiş maç yok.'};
const e=expected(H,A,L,x=>x.hg,x=>x.ag);if(!e)return{reason:`Saha bazında geçmiş yetersiz (ev ${H.length}/5, dep ${A.length}/5).`};
const r=grid(e[0],e[1]);r.nH=H.length;r.nA=A.length;r.level=Math.min(H.length,A.length)>=10?'Orta':'Sınırlı';
const ht=expected(H,A,L,x=>x.hh,x=>x.ha);if(ht){const g=grid(ht[0],ht[1]);r.ht={p1:g.p1,px:g.px,p2:g.p2,pick:g.pick,o05:(1-poisson(ht[0]+ht[1],0))*100}}
const c=expected(H,A,L,x=>x.h.c??null,x=>x.a.c??null);if(c){const t=c[0]+c[1];let u=0;for(let i=0;i<=9;i++)u+=poisson(t,i);r.corners={h:c[0],a:c[1],o95:(1-u)*100}}
return r}
// Takım istatistikleri. Verisi olmayan değer null kalır (sıfır sayılmaz).
function teamStats(league,team,list){const k=key(team);const rows=list.map(x=>{const home=x.H===k;return{x,home,gf:home?x.hg:x.ag,ga:home?x.ag:x.hg,hf:home?x.hh:x.ha,ha:home?x.ha:x.hh,me:home?x.h:x.a,op:home?x.a:x.h,first:x.first?((x.first==='h')===home?1:0):(x.hg+x.ag===0?0:null)}});
const agg=(fn,mode)=>{const v=rows.map(fn).filter(v=>v!=null&&!Number.isNaN(v));if(!v.length)return{v:null,n:0};const s=v.reduce((a,b)=>a+b,0);return{v:mode==='sum'?s:mode==='pct'?s/v.length*100:s/v.length,n:v.length}};
const res=r=>r.gf>r.ga?3:r.gf===r.ga?1:0,htr=(r,c)=>r.hf==null?null:c(r.hf,r.ha)?1:0,both=(a,b)=>a==null||b==null?null:a+b;
const sh=agg(r=>r.me.s,'sum'),ot=agg(r=>r.me.t,'sum');
return[['Maç sonuçları'],['Oynanan maç',{v:rows.length,n:rows.length}],['Galibiyet',agg(r=>res(r)===3?1:0,'sum')],['Beraberlik',agg(r=>res(r)===1?1:0,'sum')],['Mağlubiyet',agg(r=>res(r)===0?1:0,'sum')],['Puan',agg(res,'sum')],['Maç başı puan',agg(res)],['Atılan gol',agg(r=>r.gf,'sum')],['Yenilen gol',agg(r=>r.ga,'sum')],['Gol / maç',agg(r=>r.gf)],['Yenilen / maç',agg(r=>r.ga)],['Gol averajı',agg(r=>r.gf-r.ga,'sum')],
['İY galibiyet',agg(r=>htr(r,(a,b)=>a>b),'sum')],['İY beraberlik',agg(r=>htr(r,(a,b)=>a===b),'sum')],['İY mağlubiyet',agg(r=>htr(r,(a,b)=>a<b),'sum')],['İY atılan',agg(r=>r.hf,'sum')],['İY yenilen',agg(r=>r.ha,'sum')],
['Gol'],['0.5 üst %',agg(r=>r.gf+r.ga>0?1:0,'pct')],['1.5 üst %',agg(r=>r.gf+r.ga>1?1:0,'pct')],['2.5 üst %',agg(r=>r.gf+r.ga>2?1:0,'pct')],['3.5 üst %',agg(r=>r.gf+r.ga>3?1:0,'pct')],['KG var %',agg(r=>r.gf&&r.ga?1:0,'pct')],['KG yok %',agg(r=>r.gf&&r.ga?0:1,'pct')],['Gol yemediği maç',agg(r=>r.ga===0?1:0,'sum')],['Gol atamadığı maç',agg(r=>r.gf===0?1:0,'sum')],['İlk golü attığı maç',agg(r=>r.first,'sum')],['İY 0.5 üst %',agg(r=>r.hf==null?null:both(r.hf,r.ha)>0?1:0,'pct')],['İY 1.5 üst %',agg(r=>r.hf==null?null:both(r.hf,r.ha)>1?1:0,'pct')],['2. yarı gol / maç',agg(r=>r.hf==null?null:r.gf-r.hf)],['2. yarı yenilen / maç',agg(r=>r.ha==null?null:r.ga-r.ha)],
['Hücum'],['Toplam şut',sh],['Şut / maç',agg(r=>r.me.s??null)],['İsabetli şut',ot],['İsabetli şut / maç',agg(r=>r.me.t??null)],['Şut isabet %',{v:sh.v?ot.v/sh.v*100:null,n:sh.n}],['Korner / maç',agg(r=>r.me.c??null)],['İY korner / maç',{v:null,n:0}],['2. yarı korner / maç',{v:null,n:0}],
['Savunma ve disiplin'],['Verilen şut / maç',agg(r=>r.op.s??null)],['Verilen isabetli / maç',agg(r=>r.op.t??null)],['Faul / maç',agg(r=>r.me.f??null)],['Sarı kart / maç',agg(r=>r.me.y??null)],['Kırmızı kart',agg(r=>r.me.r??null,'sum')],['Yenilen korner / maç',agg(r=>r.op.c??null)]]}
function formScore(team,list){const k=key(team);let s=0,w=0;list.forEach((x,i)=>{const h=x.H===k,f=h?x.hg:x.ag,a=h?x.ag:x.hg;s+=W(i)*(f>a?3:f===a?1:0);w+=W(i)});return w?s/(3*w)*100:null}
// Geriye dönük test: her maç yalnızca o maçtan önceki verilerle tahmin edilir.
function predictSeason(f){const L=hist.filter(x=>x.league===f.league&&x.season===f.season&&x.date<f.date);if(L.length<30)return{};
const H=L.filter(x=>x.H===f.H||x.A===f.H),A=L.filter(x=>x.H===f.A||x.A===f.A);if(H.length<5||A.length<5)return{};
const k=5,mean=(l,fn,p)=>(l.reduce((a,x)=>a+fn(x),0)+k*p)/(l.length+k),lh=L.reduce((a,x)=>a+x.hg,0)/L.length,la=L.reduce((a,x)=>a+x.ag,0)/L.length,hh=H.filter(x=>x.H===f.H),aa=A.filter(x=>x.A===f.A);
return grid(mean(hh,x=>x.hg,lh)*mean(aa,x=>x.hg,lh)/lh,mean(aa,x=>x.ag,la)*mean(hh,x=>x.ag,la)/la)}
function backtest(){const rows=[];for(const m of hist.filter(x=>x.date>=new Date('2026-01-01'))){const b=predictForm(m),a=predictSeason(m);if(!b.pick||!a.pick)continue;
const L=hist.filter(x=>x.league===m.league&&x.date<m.date).slice(-300),base={p1:L.filter(x=>x.hg>x.ag).length/L.length*100,px:L.filter(x=>x.hg===x.ag).length/L.length*100,p2:L.filter(x=>x.hg<x.ag).length/L.length*100,pick:'1'};rows.push({m,a,b,base})}return rows}
function score1x2(rows,pick){const n=rows.length;if(!n)return null;let hit=0,br=0,ll=0,o15=0,o25=0,o35=0,bt=0,sc=0,goal=0;
for(const r of rows){const p=r[pick],m=r.m,o=m.hg>m.ag?'1':m.hg<m.ag?'2':'X';hit+=p.pick===o;const q={'1':p.p1/100,X:p.px/100,'2':p.p2/100};br+=['1','X','2'].reduce((a,k)=>a+(q[k]-(k===o))**2,0);ll-=Math.log(Math.max(q[o],1e-9));
if(p.o25!=null){goal++;const t=m.hg+m.ag;o15+=(p.o15>=50)===(t>1);o25+=(p.o25>=50)===(t>2);o35+=(p.o35>=50)===(t>3);bt+=(p.btts>=50)===(m.hg>0&&m.ag>0);sc+=p.top[0][0]===m.hg+'-'+m.ag}}
const pc=v=>goal?v/goal*100:null;return{n,acc:hit/n*100,brier:br/n,logloss:ll/n,o15:pc(o15),o25:pc(o25),o35:pc(o35),btts:pc(bt),score:pc(sc)}}
