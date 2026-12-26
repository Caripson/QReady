// Render a twisted torus at build time. The page needs no graphics runtime.
import sharp from 'sharp'
const {cos,sin,PI}=Math,tau=2*PI
export async function illustration(dir:string,dark:boolean){
 let seed=68
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 const num=(n:number)=>n.toFixed(2)
 const path=(p:string,color:string,width:number,alpha:number)=>`<path d="${p}" stroke="${color}" fill="none" stroke-width="${width}" opacity="${num(alpha)}"/>`
 const dot=(x:number,y:number,r:number,c:string,a=1)=>`<circle cx="${num(x)}" cy="${num(y)}" r="${r}" fill="${c}" opacity="${num(a)}"/>`
 const trace=(f:(t:number)=>number[],steps:number,offset=0,length=tau)=>{
  let p=''
  for(let i=0;i<=steps;i++){
   const [x,y]=f(i/steps*length+offset)
   p+=(i?'L':'M')+num(x)+','+num(y)
  }
  return p
 }
 const aqua=dark?'#3ce9d2':'#009d93',ink=dark?'#738fff':'#173865',sky=dark?'#64bdf1':'#2786aa'
 const amber=dark?'#ffd796':'#ed9442'
 let behind='',front=''
 for(let i=0;i<500;i++){
  const t=rand()*tau,d=rand()*110+156,x=306+1.15*d*cos(t),y=255+d*sin(t)
  behind+=dot(x,y,rand()>.12?.7:1.55,i%3===0?sky:aqua,rand()*.45+.05)
 }
 for (const [a,b,r,t,c] of [[292,127,-.58,3.54,aqua],[276,151,.59,6.03,ink],[259,206,-.86,1.37,amber],[282,123,-.52,5.64,ink]] as const) {
  const pos=(k:number)=>[306+a*cos(k)*cos(r)-b*sin(k)*sin(r),255+a*cos(k)*sin(r)+b*sin(k)*cos(r)]
  behind+=path(trace(pos,240),sky,.8,.39)
  for(const angle of [t,t+PI-.24]){
    const [x,y]=pos(angle)
    behind+=dot(x,y,9,c,.13)+dot(x,y,4.6,c)
  }
 }
 const point=(u:number,v:number)=>{
  const radius=124+3*cos(3*u)
  const phi=v+2*u+.32*sin(u*3)
  const r=76+7*cos(2*u+.6)
  let x=(radius+r*cos(phi))*cos(u)
  let y=(radius+r*cos(phi))*sin(u)
  let z=85*sin(2*u+.73)+r*sin(phi)
  const tilt=.82
  const w=y*cos(tilt)-z*sin(tilt)
  z=y*sin(tilt)+z*cos(tilt)
  let a=-.69
  return [306+1.05*(x*cos(a)-w*sin(a)),255+1.05*(x*sin(a)+w*cos(a)),z]
 }
 const pieces:{z:number,p:string}[]=[]
 function color(u:number,v:number){
   const f=.5+.5*cos(u-.25+.4*sin(v))
   const start=dark?[124,162,255]:[11,48,93],end=dark?[50,247,209]:[2,179,156]
   return 'rgb('+start.map((s,i)=>Math.round(s+(end[i]-s)*f)).join(',')+')'
 }
 for(let j=0;j<170;j++){
  const u=tau*j/170
  for(let k=0;k<8;k++){
   const v=k*tau/8
   const [x,y,z]=point(u,v)
   let p=path(trace(t=>point(u,t),16,v,tau/8+.0005),color(u,v),1.04,.59+.28*(z/190))
   if(j%3===0)p+=dot(x,y,1.32,color(u,v),.95)
   pieces.push({z,p})
  }
 }
 for(let i=0;i<44;i++){
  const v=tau*i/44
  for(let k=0;k<16;k++){
   const u=k*tau/16
   const [,,z]=point(u,v)
   const p=path(trace(t=>point(t,v),26,u,tau/16+.0005),color(u,v),.78,.41+.2*(z/190))
   pieces.push({z,p})
  }
 }
 for(const p of pieces.sort((a,b)=>a.z-b.z))front+=p.p
 for(const [u,v,c] of [[.23,.7,aqua],[1.5,2.1,sky],[2.5,1.22,amber],[3.56,2,ink],[4,.3,aqua],[5,.3,amber],[5.65,5,sky],[.73,2,ink]] as const){
  const [x,y]=point(u,v)
  front+=dot(x,y,10,c,.2)+dot(x,y,5.5,dark?'#0c2940':'white')+dot(x,y,4,c)
 }
 const svg=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1464" height="1224" viewBox="0 0 612 510">${behind}${front}</svg>`)
 const name=dark?'night':'day'
 await sharp(svg).resize(1120).webp({quality:86,alphaQuality:80,effort:5}).toFile(dir+'/quantum-'+name+'.webp')
 if(!dark)for(const lang of ['sv','en']){
  const title=lang==='sv'?['Hur redo är ni','för kvantdatorer?']:['Are you ready for','quantum computers?']
  const bg=Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect fill="#f3faf7" width="1200" height="630"/><g font-family="sans-serif" font-weight="bold"><text x="72" y="130" fill="#00766d" font-size="46">QReady</text><text x="72" y="290" font-size="48" fill="#102741">${title[0]}</text><text x="72" y="354" font-size="48" fill="#102741">${title[1]}</text><text x="72" y="528" fill="#32576d" font-size="26">${lang==='sv'?'Skapat av':'Created by'} Johan Caripson</text></g></svg>`)
  await sharp(bg).composite([{input:await sharp(svg).resize(615).png().toBuffer(),left:564,top:60}]).png().toFile(dir+'/share-'+lang+'.png')
 }
}
