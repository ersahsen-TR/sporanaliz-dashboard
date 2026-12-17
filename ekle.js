// 2. asama: adaylari deftere YALNIZCA EKLER. Eski kayitlar degismez. Internet kullanmaz.
const fs=require('fs');
const DOSYA=__dirname+'/tahmin_kayitlari.json';
function hata(msg){console.log('::error::'+msg);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'**Tahmin kaydi basarisiz:** '+msg+'\n');process.exit(1)}
const sezon=d=>{const t=new Date(d),y=t.getUTCFullYear()-(t.getUTCMonth()<6?1:0);return y+'/'+String(y+1).slice(2)};
const anahtar=k=>[k.league,k.season||sezon(k.date),...k.id.split('|').slice(1)].join('|');
const sayi=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const tamam=p=>p&&['p1','px','p2','o15','o25','o35','btts','lamH','lamA'].every(a=>sayi(p[a]))&&Math.abs(p.p1+p.px+p.p2-100)<0.01&&['1','X','2'].includes(p.pick)&&p.top?.length;
try{
 const db=JSON.parse(fs.readFileSync(DOSYA,'utf8'));          // dosya yoksa veya bozuksa dur, yeniden olusturma
 const {adaylar}=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
 if(!Array.isArray(db.kayitlar)||!Array.isArray(adaylar))hata('Dosya yapisi beklenen gibi degil.');
 const once=db.kayitlar.map(k=>JSON.stringify(k));
 const var_=new Set(db.kayitlar.map(anahtar)),yeni=[],now=Date.now();
 for(const k of adaylar){
  if(!(k.id&&k.league&&k.season&&k.home&&k.away&&tamam(k.sez)&&tamam(k.frm)&&Date.parse(k.recorded)<=now+6e4))hata('Eksik veya hatali aday, hicbir sey yazilmadi: '+k.id);
  if(!(Date.parse(k.date)>now+10*6e4))continue;               // mac baslamis veya baslamak uzere
  if(var_.has(anahtar(k)))continue;                            // mukerrer
  var_.add(anahtar(k));yeni.push(k)}
 if(yeni.length){
  db.kayitlar.push(...yeni);
  if(once.some((s,i)=>s!==JSON.stringify(db.kayitlar[i])))hata('Eski kayit degisti, yazma iptal.');
  fs.writeFileSync(DOSYA+'.tmp',JSON.stringify(db,null,1));fs.renameSync(DOSYA+'.tmp',DOSYA)}
 const m='eklenen '+yeni.length+', toplam '+db.kayitlar.length;console.log(m);
 if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,m+'\n');
}catch(e){hata(e.message)}
