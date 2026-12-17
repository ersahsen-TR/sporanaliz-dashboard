// Maçtan önce tahmin kaydı: yalnızca henüz başlamamış ve daha önce kaydedilmemiş maçları ekler.
// Mevcut kayıtlar asla değiştirilmez. Çalıştırma: node kayit.js
const fs=require('fs');
eval(fs.readFileSync(__dirname+'/engine.js','utf8')+`;(async()=>{
const file=__dirname+'/tahmin_kayitlari.json';
const db=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{kayitlar:[]};
const got=await Promise.all(LEAGUES.map(loadLeague));matches=got.flat().sort((a,b)=>a.date-b.date);
const notes=await loadExtra();if(notes.length)throw new Error('Eksik veri, kayıt yapılmadı: '+notes.join(' '));
const now=Date.now();let added=0;
const slim=p=>p.pick?{p1:p.p1,px:p.px,p2:p.p2,pick:p.pick,o15:p.o15,o25:p.o25,o35:p.o35,btts:p.btts,top:p.top,lamH:p.lamH,lamA:p.lamA}:null;
for(const m of matches){if(m.hg!=null||+m.date<=now+10*6e4||+m.date>now+8*864e5)continue;
 if(db.kayitlar.some(k=>k.id===m.id&&Math.abs(Date.parse(k.date)-m.date)<3*864e5))continue;
 const s=predict(m);if(s.reason&&/sonucu kaynakta yok|çelişiyor/.test(s.reason))continue;
 const frm=slim(predictForm(m)),h=hist.filter(x=>x.league===m.league&&x.season==='2026/27'&&x.date<m.date);
 const g=predictSeason({league:m.league,season:'2026/27',date:m.date,H:key(m.home),A:key(m.away)});
 const sez=s.pick?{...slim(g),p1:s.p1,px:s.px,p2:s.p2,pick:s.pick,top:s.top}:null;
 if(!frm||!sez)continue;
 db.kayitlar.push({id:m.id,league:m.league,home:m.home,away:m.away,date:m.date.toISOString(),recorded:new Date(now).toISOString(),frm,sez});added++}
fs.writeFileSync(file,JSON.stringify(db,null,1));console.log('eklenen',added,'toplam',db.kayitlar.length)})().catch(e=>{console.error(e.message);process.exit(1)})`);
