// 1. asama: kaynaklari indirir, baslamamis maclarin ADAY tahminlerini aday.json'a yazar. Defteri degistirmez.
const fs=require('fs');
const PENCERE_SAAT=48;
function hata(msg){msg=String(msg).replace(/[\r\n]+/g,' ');console.log('::error::'+msg);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'**Tahmin kaydi basarisiz:** '+msg+'\n');process.exit(1)}
const ulasilamayan=[];const asil=global.fetch;
global.fetch=async(u,o)=>{const istege=u.includes('TUR_1_super-lig/goals_2627.csv'); // bu dosya kaynakta hic yok
 try{const r=await asil(u,{...o,signal:AbortSignal.timeout(30000)});if(!r.ok&&!(istege&&r.status===404))ulasilamayan.push(r.status+' '+u);return r}
 catch(e){ulasilamayan.push(e.message+' '+u);throw e}};
eval(fs.readFileSync(__dirname+'/engine.js','utf8')+`;(async()=>{
const ozet=JSON.parse(await get(RAW+'oladeeayo/open-matchday/master/build_summary.json'));
const yas=(Date.now()-Date.parse(ozet.generated_utc))/36e5;
if(!(yas<48))hata('Kaynak verisi guncel degil: '+ozet.generated_utc);
const got=await Promise.all(LEAGUES.map(loadLeague));matches=got.flat().sort((a,b)=>a.date-b.date);
const notlar=await loadExtra();
if(ulasilamayan.length||notlar.length)hata('Veri kaynagina ulasilamadi: '+[...ulasilamayan,...notlar].join(' | '));
for(const L of LEAGUES)if(!matches.some(m=>m.league===L.name)||!hist.some(x=>x.league===L.name))hata(L.name+': veri bos geldi.');
const now=Date.now(),adaylar=[],atlanan=[];
for(const m of matches){
 if(m.hg!=null||!(+m.date>now+10*6e4)||+m.date>now+PENCERE_SAAT*36e5)continue;
 const s=predict(m);const f=s.reason?s:predictForm(m);
 if(!s.pick||!f.pick){atlanan.push(m.home+' - '+m.away+': '+(s.reason||f.reason));continue}
 const g=predictSeason({league:m.league,season:'2026/27',date:m.date,H:key(m.home),A:key(m.away)});
 const ortak=p=>({p1:p.p1,px:p.px,p2:p.p2,pick:p.pick,o15:p.o15,o25:p.o25,o35:p.o35,btts:p.btts,top:p.top,lamH:p.lamH,lamA:p.lamA});
 adaylar.push({id:m.id,league:m.league,season:'2026/27',home:m.home,away:m.away,date:m.date.toISOString(),recorded:new Date(now).toISOString(),
  sez:{...ortak(g),p1:s.p1,px:s.px,p2:s.p2,pick:s.pick,top:s.top},
  frm:{...ortak(f),ht:f.ht||null,corners:f.corners||null,nH:f.nH,nA:f.nA,level:f.level},
  kaynak:{veri_zamani:ozet.generated_utc,capraz_kontrol:m.check,kod_surumu:process.env.GITHUB_SHA||null}})}
fs.writeFileSync('aday.json',JSON.stringify({adaylar,atlanan},null,1));
console.log('aday',adaylar.length,'atlanan',atlanan.length);atlanan.forEach(x=>console.log('  '+x));
})().catch(e=>hata(e.message))`);
