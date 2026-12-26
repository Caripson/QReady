import {advancedEvidence} from '../advanced'
import type {MailEvidence} from '../dkim'
import {PDFDocument,PDFPage,PDFFont,rgb,type RGB} from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import {coverage,compare,toolVersion,rulesVersion,type Report,type Assessment} from '../../core/model'
import {keyAgreement} from '../../core/verdict'
import {control,statusLabel,finding,fields} from '../report'
import {type Lang,local,base} from '../shared'

export type Source={
 lang:Lang;report?:Report;previous?:Report;table:string[][];day:string;name?:string;mail?:MailEvidence & {context?:string}
}
export type Fonts=[Uint8Array,Uint8Array]
const width=595,height=842,left=42,right=553,span=right-left
const color=(r:number,g:number,b:number)=>rgb(r/255,g/255,b/255)
const navy=color(15,40,65),ink=color(18,44,68),muted=color(68,92,112),teal=color(0,111,101),mint=color(122,237,210),pale=color(232,248,244),line=color(215,228,228),fog=color(244,248,249),blue=color(38,82,147),white=rgb(1,1,1)
const safe=(s:string)=>s.normalize('NFC').replace(/[\x00-\x1f\x7f]/g,' ').replace(/[‐‑‒–—]/g,'-').replace(/\s+/g,' ').trim()
const instant=(s:string)=>s.slice(0,19).replace('T',' ')+' UTC'

export async function fetchFonts():Promise<Fonts>{
 return Promise.all(([400,700] as const).map(async w=>{
 const r=await fetch(base+'assets/pdf-'+w+'.woff',{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
 if(!r.ok)throw Error('font')
 return new Uint8Array(await r.arrayBuffer())
 })) as Promise<Fonts>
}

export async function pdfReport(input:Source,fonts:Fonts){
 const {lang,report:r,previous,table,name,day,mail}=input,t=local(lang)
 const doc=await PDFDocument.create()
 doc.registerFontkit(fontkit)
 const [normal,bold]=await Promise.all(fonts.map(f=>doc.embedFont(f,{subset:true})))
 const headline=mail?mail.host||t('DKIM-rapport','DKIM report'):r?.scope==='demo'?t('Tjänst A','Service A'):r?.scope==='tls'?name||t('TLS-rapport','TLS report'):r?.scope==='file'?t('Certifikatanalys','Certificate analysis'):r?t('Inventering','Inventory'):t('Handlingsplan','Action plan')
 const title=previous?t('Jämförelse','Comparison'):headline
 const date=mail?instant(mail.rows[0].at):r?instant(r.measuredAt):day
 doc.setTitle('QReady · '+title)
 doc.setAuthor('Johan Caripson')
 doc.setCreator('QReady '+toolVersion)
 doc.setProducer('QReady · pdf-lib')
 doc.setLanguage(lang==='sv'?'sv-SE':'en-GB')
 doc.setSubject(t('Underlag för kvantberedskap','Quantum readiness assessment'))
 let page:PDFPage
 let y=0
 const text=(s:string,x:number,top:number,size=10,font=normal,fill=ink)=>{
  page.drawText(safe(s),{x,y:height-top-size,size,font,color:fill})
 }
 const length=(s:string,f:PDFFont,size:number)=>f.widthOfTextAtSize(safe(s),size)
 const rightText=(s:string,x:number,top:number,size=10,font=normal,fill=ink)=>text(s,x-length(s,font,size),top,size,font,fill)
 const box=(x:number,top:number,w:number,h:number,fill:RGB)=>page.drawRectangle({x,y:height-top-h,width:w,height:h,color:fill})
 const rule=(top:number,x=left,w=span)=>box(x,top,w,.7,line)
 function lines(value:string,w:number,size:number,f=normal){
  const out:string[]=[]
  let buf=''
  for(const word of safe(value).split(' ')){
   if(buf&&length(buf+' '+word,f,size)>w){out.push(buf);buf=''}
   if(length(word,f,size)>w){
    for(const ch of word){
     if(length(buf+ch,f,size)>w){out.push(buf);buf=''}
     buf+=ch
    }
   }else buf=buf?buf+' '+word:word
  }
  if(buf||!out.length)out.push(buf)
  return out
 }
 function paragraph(s:string,x:number,top:number,w:number,size=10,font=normal,fill=muted,gap=1.42){
  for(const row of lines(s,w,size,font)){text(row,x,top,size,font,fill);top+=size*gap}
  return top
 }
 function brand(top:number,dark=false){
  page.drawSvgPath('M0,4 L10,0 L20,4 L20,12 Q20,18 10,24 Q0,18 0,12 Z',{x:left,y:height-top,color:dark?mint:teal,scale:.88})
  page.drawSvgPath('M5,11 L9,15 L16,7',{x:left,y:height-top,borderColor:dark?navy:white,borderWidth:2,scale:.88})
  text('QReady',left+25,top-1,15,bold,dark?white:ink)
 }
 function add(cover=false){
  page=doc.addPage([width,height])
  if(cover){
   box(0,0,width,161,navy)
   for(let i=0;i<32;i++){
    const u=i/31
    page.drawSvgPath('M0,'+(32+u*50)+' C60,'+(130-u*160)+' 100,'+(-64+u*145)+' 200,'+(36+u*54),{x:395,y:height-44,borderColor:mint,borderOpacity:.5,borderWidth:.48})
   }
   for(const [x,pos] of [[420,105],[504,67],[563,85]])page.drawCircle({x,y:height-pos,size:2.5,color:mint})
   brand(26,true)
   const coverType=mail?'DKIM    /    '+mail.mode.toUpperCase():previous?t('JÄMFÖRELSE','COMPARISON'):r?.scope==='demo'?t('FIKTIVT EXEMPEL','FICTIONAL EXAMPLE'):r?.client.advanced?t('FÖRDJUPAT TLS-TEST','ADVANCED TLS TEST'):r?.scope==='tls'?t('TEKNISK TLS-RAPPORT','TECHNICAL TLS REPORT'):r?t('TEKNISK RAPPORT','TECHNICAL REPORT'):t('SJÄLVSKATTNING','SELF-ASSESSMENT')
   text(coverType,left,65,9,bold,mint)
   const shown=length(title,bold,27)<=345?title:mail?t('DKIM-rapport','DKIM report'):t('TLS-rapport','TLS report')
   text(shown,left,79,27,bold,white)
   text(date+'    /    v'+(r?.toolVersion??toolVersion),left,126,9,normal,white)
   y=183
   if(shown!==title)y=paragraph(title,left,y,span,11,bold)+12
  }else{
   brand(29)
   rightText(t('KVANTBEREDSKAP','QUANTUM READINESS')+'    /    '+date.slice(0,10),right,36,8.5,bold,muted)
   rule(63);y=82
  }
 }
 const ensure=(h:number)=>{if(y+h>779)add()}
 function section(label:string){
  ensure(57)
  text(label,left,y,16,bold)
  y+=31
 }
 function note(label:string,message:string){
  const h=lines(message,span-34,10).length*14.2+43
  ensure(h+10)
  box(left,y,span,h,pale);box(left,y,3,h,teal)
  text(label,left+16,y+11,11,bold,teal)
  paragraph(message,left+16,y+29,span-34,10,normal,ink)
  y+=h+16
 }
 function row(k:string,v:string,tag='',tone=teal){
  const w=tag?160:325
  const label=lines(k,159,9.5,bold),value=lines(v,w,10,bold)
  const h=Math.max(label.length,value.length)*14+15
  ensure(h)
  rule(y)
  paragraph(k,left+3,y+7,159,9.5,bold,muted)
  paragraph(v,left+170,y+7,w,10,bold,ink)
  if(tag){
   const f=length(tag,bold,9)>145?8:9
   rightText(tag,right-6,y+8,f,bold,tone)
  }
  y+=h
 }
 const unknown=t('Ej verifierat','Unverified')
 const ordered=(a:Assessment)=>['agreement','signature','symmetric','hash','key'].indexOf(a.use)===-1?6:['agreement','signature','symmetric','hash','key'].indexOf(a.use)
 const list=r?[...r.assessments].sort((a,b)=>ordered(a)-ordered(b)):[]
 add(true)
 if(previous&&r){
  section(t('Förändringar mellan mätningarna','Changes between measurements'))
  const cmp=compare(previous,r)
  const labels:Record<string,string>={added:t('Tillkommet','Added'),untested:t('Ej omtestat','Not retested'),changed:t('Ändrat','Changed'),same:t('Oförändrat','Unchanged'),incomparable:t('Ej jämförbart','Incomparable')}
  row(t('Tidigare','Earlier'),instant(previous.measuredAt),previous.rulesetVersion,muted)
  row(t('Senare','Later'),instant(r.measuredAt),r.rulesetVersion,muted)
  if(cmp.rulesChanged||cmp.scopeChanged)note(t('Olika förutsättningar','Different conditions'),t('Regler eller omfattning skiljer sig. Granska rapporterna var för sig.','The rules or scope differ. Review each report separately.'))
  for(const x of cmp.rows)row(control(t,(x.before??x.after)!),[x.before?.value||'-',x.after?.value||'-'].join(' / '),labels[x.change],x.change==='same'?muted:blue)
  y+=18
 }
 if(r){
  const c=r.client,h=c.handshake,leaf=c.chain?.[0]
  const counts=coverage(r),extra=advancedEvidence(lang,r)
  if(!previous){
   if(h&&keyAgreement(r)==='hybrid'){
    note(t('Nyckelutbyte med postkvantstöd','Post-quantum key exchange'),t('Anslutningen använde ett hybridnyckelutbyte. Certifikatets signatur bedöms separat.','This connection used hybrid key agreement. The certificate signature is assessed separately.'))
   }else if(h&&keyAgreement(r)==='traditional'){
    note(t('Klassiskt nyckelutbyte','Traditional key agreement'),t('Resultatet gäller den uppmätta anslutningen. Andra klienter kan förhandla andra grupper.','This result describes one connection. Other clients can negotiate different groups.'))
   }else if(c.error){
    note(unknown,t('Anslutningen kunde inte verifieras. Kontrollera tjänstens tillgänglighet och certifikat.','The connection could not be verified. Check service availability and its certificate.'))
   }else if(r.scope==='file'){
    note(t('En lokal certifikatfil','One local certificate file'),t('Tillit, spärrstatus och förhandlat nyckelutbyte ingick inte i kontrollen.','Trust, revocation and negotiated key agreement were outside this check.'))
   }
  }
  section(previous?t('Senaste resultat','Latest results'):t('Resultat','Results'))
  if(h){
   row(t('TLS-version','TLS version'),c.protocol||unknown,c.validation==='valid'?t('Verifierad','Verified'):unknown)
   row(t('HTTP-version','HTTP version'),h.alpn==='h2'?'HTTP/2':h.alpn==='http/1.1'?'HTTP/1.1':unknown,h.alpn?'ALPN · '+h.alpn:'',blue)
  }
  for(const a of list){
   const v=a.use==='signature'&&leaf?leaf.signature:a.value||t('Underlag saknas','No evidence')
   row(control(t,a),v,statusLabel(t,a),a.status==='verified'?teal:a.status==='unknown'?muted:blue)
  }
  if(leaf)row(t('Giltigt till','Valid until'),leaf.notAfter.slice(0,10),'UTC',muted)
  rule(y);y+=14
  const summary=counts.reviewed+' '+t('av','of')+' '+counts.total+' '+t('kontroller bedömda','checks assessed')
  ensure(38)
  text(summary,left,y,10,bold,ink)
  rightText(t('Återstår','Remaining')+'    '+counts.remaining,right,y,10,bold,muted)
  y+=33
  if(h){
   ensure(110)
   section(t('Anslutningstid','Connection time'))
   const total=h.dnsMs+h.tcpMs+h.tlsMs
   ;[h.dnsMs,h.tcpMs,h.tlsMs,total].forEach((value,i)=>{
    const x=left+i*130
    box(x,y,121,63,fog)
    text(['DNS','TCP','TLS',t('Totalt','Total')][i],x+11,y+8,8.5,bold,muted)
    text(value+' ms',x+11,y+21,13,bold)
    box(x+11,y+48,99,3,line)
    box(x+11,y+48,99*value/Math.max(1,total),3,teal)
   })
   y+=85
  }
  if(r.scope==='demo'&&r.observations.some(x=>x.control==='legacy'))note(t('Skyddstid · 10 år','Protection period · 10 years'),t('Underlag saknas för arkivet och den äldre integrationen. Be leverantören om ett avgränsat prov och en tidplan.','The archive and legacy integration lack evidence. Request a scoped test and timeline from the supplier.'))
  if(r.scope==='tls'||r.scope==='demo'){
   const caution=extra?t('Resultatet ovan gäller standardklienten. På nästa sida jämförs klientprofiler mot samma server på port 443.','The results above cover the default client. The next page compares client profiles on the same server on port 443.'):t('En enda anslutning med en klient. Övriga protokoll, klienter och lagrad information är inte testade.','One connection with one client. Other protocols, clients and data at rest remain untested.')
   ensure(38);y=paragraph(caution,left,y,span,9.5)+10
  }
  if(extra){
   add()
   section(t('Klientjämförelse','Client comparison'))
   note(extra.summary,extra.overview)
   for(const [i,p] of extra.profiles.entries()){
    const top=p.status==='ok'?p.selected:p.reason
    const caption=p.status==='ok'?p.cipher+'   /   '+t('Certifikat','Certificate')+' · '+p.cert+'   /   HRR · '+p.retryText:''
    const size=caption&&length(caption,normal,9)>span-28?8:9
    const bh=50+lines(top,span-28,9.5).length*13
    ensure(bh+8)
    box(left,y,span,bh,fog);box(left,y,2,bh,p.status==='ok'?teal:blue)
    text('0'+(i+1)+'   '+p.label,left+14,y+8,10.5,bold,ink)
    rightText(p.outcome,right-12,y+8,10,bold,p.status==='ok'?teal:blue)
    rightText(p.time+'    /    '+p.traffic,right-120,y+9,9,normal,muted)
    paragraph(top,left+14,y+26,span-28,9.5,normal,ink,1.35)
    if(caption)text(caption,left+14,y+43,size,normal,muted)
    y+=bh+7
   }
   y=paragraph(extra.note+' '+extra.timeNote,left,y+4,span,9.5)+9
   y=paragraph(t('HRR avser HelloRetryRequest. Certifikatet jämförs med standardklientens servercertifikat. Hybridgrupper enligt RFC 10024.','HRR means HelloRetryRequest. The certificate is compared with the default client’s server certificate. Hybrid groups per RFC 10024.'),left,y,span,9.5)+8
   add()
   section(t('Fördjupad certifikatkontroll','Certificate inspection'))
   for(const [label,value] of extra.checks)row(label,value)
   y=paragraph(extra.caveat,left,y+10,span,9.5)+16
   if(extra.advice.length){
    section(t('Följ upp','Follow up'))
    for(const item of extra.advice){
     ensure(lines(item,span-22,10).length*15+10)
     box(left,y+4,5,5,teal)
     y=paragraph(item,left+15,y,span-22,10,normal,ink)+8
    }
    y+=12
   }
  }
  if(h||leaf){
   if(y>(extra?500:330))add()
   if(h){
    section(extra?t('TLS-förhandling · standardklient','TLS handshake · default client'):t('TLS-förhandling','TLS handshake'))
    row(t('Kryptosvit','Cipher suite'),h.cipher)
    row(t('Nätverk','Network'),h.family+' · TCP 443')
    row('HelloRetryRequest',h.helloRetry?t('Ja','Yes'):t('Nej','No'))
    row(t('Återupptagen session','Resumed session'),h.resumed?t('Ja','Yes'):t('Nej','No'))
    row('OCSP stapling',extra?extra.ocsp:h.ocspStapled?t('Observerat','Present'):t('Ej observerat','Not observed'))
    row(t('Skickade certifikat','Certificates sent'),String(h.presented))
    row(t('Tidsstämplar i TLS','Timestamps in TLS'),String(h.tlsScts))
    y+=18
   }
   if(c.chain){
    const chainTitle=h?t('Verifierad certifikatkedja','Verified certificate path'):t('Certifikatuppgifter','Certificate details')
    ensure(142);section(chainTitle)
    for(const [i,cert] of c.chain.entries()){
     const label=!h?t('Valt certifikat','Selected certificate'):!i?t('Servercertifikat','Server certificate'):i===c.chain.length-1?t('Betrodd rot','Trust anchor'):t('Mellancertifikat','Intermediate')
     const uses=cert.usage.join(', ')||'-'
     const bh=80+lines(uses,span-35,9).length*13
     ensure(bh+8);box(left,y,span,bh,fog);box(left,y,2,bh,i===0?teal:line)
     text('0'+(i+1)+'   '+label,left+14,y+10,11,bold,ink)
     rightText(cert.key+' '+cert.parameter+'   /   '+cert.signature,right-14,y+11,9.5,bold,teal)
     text(cert.notBefore.slice(0,10)+'   -   '+cert.notAfter.slice(0,10)+'    UTC',left+14,y+30,9,normal,muted)
     text('SAN   '+cert.dnsNames+' DNS  ·  '+cert.wildcards+' '+t('jokertecken','wildcards')+'  ·  '+cert.ipNames+' IP      /      X.509 v'+cert.version+'      /      CA   '+(cert.isCA?t('Ja','Yes'):t('Nej','No')),left+14,y+46,9,normal,muted)
     paragraph(uses,left+14,y+63,span-35,9,normal,ink)
     y+=bh+9
    }
    const noteText=extra?t('Signaturerna på certifikatloggarnas tidsstämplar har inte verifierats.','Certificate transparency timestamp signatures were not validated.'):t('Spärrstatus och tidsstämplarnas signaturer har inte validerats.','Revocation status and timestamp signatures were not validated.')
    ensure(23);y=paragraph(noteText,left,y+3,span,9)+15
   }
  }
  if(y>350)add()
  section(t('Vad betyder resultatet?','Understanding the findings'))
  for(const a of list){
   const [,why,limit,next]=finding(t,a)
   const title=control(t,a)
   const body=why+' '+limit
   const bh=lines(body,span,10).length*14.2+lines(next,span,10,bold).length*14.2+51
   ensure(bh)
   rule(y);text(title,left,y+10,11,bold);rightText(a.rule+'   /   '+a.reference,right,y+11,9,bold,muted)
   y=paragraph(body,left,y+30,span)
   y=paragraph(next,left,y+5,span,10,bold,teal)+14
  }
  ensure(89);y+=6
  text(t('Regler och underlag','Rules and evidence'),left,y,11,bold)
  y=paragraph('QReady '+r.toolVersion+'    /    '+t('Regler','Rules')+' '+r.rulesetVersion+'    /    '+instant(r.assessedAt),left,y+18,span,9)+3
  y=paragraph('SHA-256    '+r.rulesetChecksum,left,y,span,8.5)+6
  y=paragraph(t('Källor och metod','Sources and method')+'    caripson.github.io/QReady/'+lang+'/'+(lang==='sv'?'metod':'method')+'/',left,y,span,9,bold,teal)+14
 }
 if(mail){
  note(mail.headline,mail.scope)
  section(mail.live?t('Resultat per väljare','Results by selector'):t('Offentlig TXT-post','Public TXT record'))
  for(const entry of mail.rows){
   const k=lines(entry.name,199,9,bold)
   const description=lines(entry.detail,span-230,9.5)
   const h=Math.max(k.length*13+32,description.length*14+34)
   ensure(h)
   rule(y)
   paragraph(entry.name,left+3,y+8,199,9,bold,ink)
   text(instant(entry.at),left+3,y+11+k.length*13,8,normal,muted)
   text(entry.title,left+220,y+7,10.5,bold,entry.found?teal:muted)
   paragraph(entry.detail,left+220,y+23,span-230,9.5)
   y+=h
  }
  rule(y);y+=16
  if(mail.rotation)note(t('Nyckelbyte i Amazon SES','Amazon SES key rotation'),mail.rotation)
  const copy=(s:string)=>{ensure(15*lines(s,span,10).length+9);y=paragraph(s,left,y,span,10,normal,ink)+8}
  if(mail.context){
   ensure(60);text(t('Uppgifter från domänägaren','Information supplied by the domain owner'),left,y,11,bold,teal);y+=18
   copy(mail.context)
  }
  copy(mail.note)
  copy(mail.limit)
  ensure(40)
  rule(y+4)
  text(t('Metod och källor','Method and sources')+'    /    RFC 6376, 8301, 8463, 8601'+(mail.rotation?'    /    AWS Messaging Blog · SES DKIM':''),left,y+13,8.5,bold,muted)
  text('caripson.github.io/QReady/'+lang+'/'+(lang==='sv'?'tester':'checks')+'/dkim/',left,y+27,9,bold,teal)
 }else{
 if(r&&y>250)add()
 if(!r)note(t('Baserat på dina svar','Based on your answers'),t('Den här planen bygger på en självskattning. Prioritera en tjänst och följ upp med en teknisk mätning.','This plan is based on a self-assessment. Prioritise a service and follow up with a technical measurement.'))
 section(t('Handlingsplan','Action plan'))
 const labels=fields(t)
 for(const [i,item] of table.entries()){
  const start=[0,31,61][i]??i*30+1
  const nameLines=lines(item[0]||'-',span-120,13,bold)
  const hh=nameLines.length*17+20
  const sizes=item.slice(1).map(s=>lines(s||'-',span-130,10).length*14.2+13)
  const block=hh+sizes.reduce((a,b)=>a+b,0)
  ensure(block<=670?block:hh+sizes[0])
  box(left,y,span,hh,pale)
  text(start+'-'+30*(i+1)+' '+t('dagar','days'),left+13,y+11,10,bold,teal)
  paragraph(item[0]||'-',left+105,y+8,span-120,13,bold,ink,1.3)
  y+=hh
  for(let n=1;n<item.length;n++){
   ensure(sizes[n-1])
   text(labels[n],left+13,y+6,9,bold,muted)
   paragraph(item[n]||'-',left+116,y+5,span-130,10,normal,ink)
   y+=sizes[n-1]
   rule(y)
  }
  y+=18
 }
 ensure(34)
 paragraph(t('Planeringsunderlag. Ingen certifiering.','For planning purposes. No certification.')+'    /    '+t('Regler','Rules')+' '+(r?.rulesetVersion??rulesVersion),left,y,span,9)
 }
 const pages=doc.getPages()
 for(const [i,p] of pages.entries()){
  page=p
  rule(790)
  text('QReady    /    '+t('Skapat av','Created by')+' Johan Caripson    /    Apache-2.0',left,804,8.5,normal,muted)
  rightText(String(i+1).padStart(2,'0')+'    /    '+String(pages.length).padStart(2,'0'),right,803,9,bold,teal)
 }
 const bytes=await doc.save()
 return {bytes,pages:pages.length}
}
