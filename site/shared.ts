import measurements from './content/measurements.json'
import { ArrowRight,ArrowUpRight,ArrowLeft,ArrowDown,Menu,Moon,Sun,Clock3,ShieldCheck,LockKeyhole,FileText,Compass,Building2,CodeXml,BookOpen,Monitor,Terminal,Languages,FileCheck2,FlaskConical,KeyRound,Globe2,ClipboardList,Copy,Check,X,Download,Printer,RotateCcw,Info,CircleHelp,CircleCheck,TriangleAlert,CircleMinus,CircleDashed,ChevronDown,ChevronRight,ChevronLeft,FolderOpen,GitCompareArrows,Upload,Lightbulb,UserRound,CalendarDays,Search,MessageSquareText,Layers3,Network,Workflow,PenLine,Shield,ScrollText,FileJson,NotebookPen,ClipboardCheck,Eye,LifeBuoy,SquareTerminal,FileSearch,Loader,HeartHandshake,Globe,Timer,MousePointerClick,ArrowUp,FileLock2,HelpCircle, type IconNode} from 'lucide'
import {escapeHTML as e} from '../core/export'
const icons={ArrowRight,ArrowUpRight,ArrowLeft,ArrowDown,Menu,Moon,Sun,Clock3,ShieldCheck,LockKeyhole,FileText,Compass,Building2,CodeXml,BookOpen,Monitor,Terminal,Languages,FileCheck2,FlaskConical,KeyRound,Globe2,ClipboardList,Copy,Check,X,Download,Printer,RotateCcw,Info,CircleHelp,CircleCheck,TriangleAlert,CircleMinus,CircleDashed,ChevronDown,ChevronRight,ChevronLeft,FolderOpen,GitCompareArrows,Upload,Lightbulb,UserRound,CalendarDays,Search,MessageSquareText,Layers3,Network,Workflow,PenLine,Shield,ScrollText,FileJson,NotebookPen,ClipboardCheck,Eye,LifeBuoy,SquareTerminal,FileSearch,Loader,HeartHandshake,Globe,Timer,MousePointerClick,ArrowUp,FileLock2,HelpCircle}
export type Icon=keyof typeof icons
export function icon(name:Icon,size=20){
 const nodes:IconNode=icons[name]
 return `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${nodes.map(([tag,attr])=>`<${tag} ${Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')}/>`).join('')}</svg>`
}
export type Lang='sv'|'en'
export const local=(lang:Lang)=>(sv:string,en:string)=>lang==='sv'?sv:en
export type T=ReturnType<typeof local>
export const base='/QReady/'
export const github='https://github.com/Caripson/QReady'
export const host='https://caripson.github.io'
export const routes={
 home:['',''], dkim:['tester/dkim','checks/dkim'], statistics:['statistik','statistics'], start:['kom-igang','get-started'], qday:['q-day','q-day'], checks:['tester','checks'], tools:['verktyg','tools'], guides:['guider','guides'], contribute:['bidra','contribute'], report:['rapport','report'], method:['metod','method'], sources:['kallor','sources'], help:['hjalp','help'], privacy:['integritet','privacy'], licence:['licens','licence'], about:['om','about'], changes:['andringar','changes'],
 p1:['tester/snabbtest','checks/quick-check'],p2:['tester/skyddstid','checks/protection'],p3:['tester/leverantor','checks/supplier'],p4:['tester/overgang','checks/migration'],t1:['tester/certifikat','checks/certificate'],t2:['tester/inventering','checks/inventory'],t3:['tester/anslutning','checks/connection'],t4:['tester/jamfor','checks/compare'],
 macos:['verktyg/macos','tools/macos'],windows:['verktyg/windows','tools/windows'],linux:['verktyg/linux','tools/linux'],
 first:['guider/fem-minuter','guides/five-minutes'],map:['guider/inventera','guides/map'],ask:['guider/fraga-leverantoren','guides/ask-your-supplier'],action:['guider/handlingsplan','guides/action-plan'],tls:['guider/tls','guides/tls'],inventory:['guider/kryptoinventering','guides/cryptographic-inventory'],repeat:['guider/omtest','guides/repeat']
} as const
export type Page=keyof typeof routes
export const pages=Object.keys(routes) as Page[]
export const url=(lang:Lang,id:Page)=>base+lang+'/'+(id==='home'?'':routes[id][lang==='sv'?0:1]+'/')
export const names=(t:T):Record<Page,string>=>({
 home:'QReady',dkim:t('Kontrollera DKIM','Check DKIM'),statistics:t('Statistik','Statistics'),start:t('Kom igång','Get started'),checks:t('Tester','Checks'),tools:t('Verktyg','Tools'),guides:t('Guider','Guides'),contribute:t('Bidra','Contribute'),
 qday:t('Vad är Q-day?','What is Q-day?'),report:t('Exempelrapport','Example report'),method:t('Metod','Method'),sources:t('Källor','Sources'),help:t('Hjälp','Help'),privacy:t('Kakor och integritet','Cookies and privacy'),licence:t('Licens','Licence'),about:t('Om QReady','About QReady'),changes:t('Ändringslogg','Changelog'),
 p1:t('Snabbtest','Quick check'),p2:t('Vad behöver skyddas längst?','What needs long-term protection?'),p3:t('Bedöm leverantörens svar','Review a supplier response'),p4:t('Öva en övergång','Rehearse a migration'),
 t1:t('Läs ett publikt certifikat','Inspect a public certificate'),t2:t('Granska en inventering','Review an inventory'),t3:t('Tolka en anslutning','Read a connection report'),t4:t('Jämför två mätningar','Compare two reports'),
 macos:'macOS',windows:'Windows',linux:'Linux',first:t('Kom igång på fem minuter','Get started in five minutes'),map:t('Inventera en tjänst','Map one service'),ask:t('Fråga leverantören','Ask your supplier'),action:t('Från svar till åtgärd','Turn answers into action'),tls:t('Vad mäter TLS-testet?','What does the TLS check measure?'),inventory:t('Läs en kryptoinventering','Read a cryptographic inventory'),repeat:t('Gör om testet','Repeat the check')
})
export function ui(lang:Lang){
 const t=local(lang),n=names(t)
 const link=(page:Page,text=n[page],cls='')=>`<a href="${url(lang,page)}" class="${cls}">${text}</a>`
 const cta=(page:Page,text=n[page],cls='primary')=>link(page,text+icon('ArrowRight'), 'btn '+cls)
 return {t,n,link,cta}
}
export const button=(act:string,label:string,cls='btn secondary',extra='')=>`<button type="button" class="${cls}" data-action="${act}" ${extra}>${label}</button>`
export function fold(title:string,html:string,open=false){
 return `<details${open?' open':''}><summary>${title}${icon('ChevronDown',18)}</summary><div class="fold">${html}</div></details>`
}
export const brandMark=`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="44" viewBox="0 0 40 44" fill="none" aria-hidden="true"><path d="M20 1.8 37.5 8v12c0 10.1-7.9 17.7-17.5 22.2C10.4 37.7 2.5 30.1 2.5 20V8z" fill="#00897e"/><path d="M20 1.8 37.5 8v12c0 10.1-7.9 17.7-17.5 22.2z" fill="#006962"/><path d="m11.8 21.3 5.2 5.1L28.7 14.8" stroke="#fff" stroke-width="3.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`
export const intro=(eyebrow:string,title:string,body:string)=>`<div class="intro"><span class="over">${eyebrow}</span><h1>${title}</h1><p class="lead">${body}</p></div>`
export const stamp=(t:T)=>t('Skapat av Johan Caripson','Created by Johan Caripson')
export const safeAttr=e
export const checks=['p1','p2','p3','p4','t1','t2','t3','t4'] as const
export type Check=typeof checks[number]
export const guidePages=['first','map','ask','action','tls','inventory','repeat'] as const
export const systems=['macos','windows','linux'] as const
export const isCheck=(id:Page):id is Check=>checks.some(c=>c===id)
export const isInteractive=(id:Page)=>isCheck(id)||['home','report','ask','action','map','dkim'].includes(id)
export function card(lang:Lang,id:Page,i:Icon,title:string,desc:string,time:string='',style='',fragment:''|'#browser'='',mark:Icon='Clock3'){
 return `<a class="card ${style}" href="${url(lang,id)}${fragment}"><div class="cardtop"><span class="tile">${icon(i,26)}</span>${icon('ArrowUpRight',22)}</div><h3>${title}</h3><p>${desc}</p>${time?`<span class="time">${icon(mark,16)}${time}</span>`:''}</a>`
}
export const refs={
 dkim:'https://www.rfc-editor.org/rfc/rfc6376.html#section-3.6',
 dkimRsa:'https://www.rfc-editor.org/rfc/rfc8301.html#section-3.2',
 dkimEd:'https://www.rfc-editor.org/rfc/rfc8463.html#section-4',
 authResults:'https://www.rfc-editor.org/rfc/rfc8601.html',
 ses:'https://aws.amazon.com/blogs/messaging-and-targeting/dkim-troubleshooting-series-your-dkim-status-is-pending/',
 hostinger:measurements.hostinger.url,pluto:measurements.pluto.url,
 nist:'https://csrc.nist.gov/projects/post-quantum-cryptography',
 first:'https://www.nist.gov/news-events/news/2024/08/nist-releases-first-3-finalized-post-quantum-encryption-standards',
 ncsc:'https://www.ncsc.se/sv/aktuellt/oka-takten-i-overgangen-till-kvantsaker-kryptografi/',
 tls13:'https://www.rfc-editor.org/rfc/rfc9846.html',
 tlsNames:'https://www.rfc-editor.org/rfc/rfc9525.html',
 ocsp:'https://www.rfc-editor.org/rfc/rfc6960.html',
 rfc10024:'https://www.rfc-editor.org/rfc/rfc10024.html',
 longTerm:'https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/FAQ/index.html#what-is-the-harvest-now-decrypt-later-cybersecurity-threat',
 inventory:'https://pages.nist.gov/nccoe-migration-post-quantum-cryptography/FAQ/index.html#discovery-and-inventory',
 mlkem:'https://csrc.nist.gov/pubs/fips/203/final',
 http2:'https://www.rfc-editor.org/rfc/rfc9113.html#section-3.1',
 cbom:'https://cyclonedx.org/docs/1.6/json/',
 sweden:'https://www.ncsc.se/siteassets/publikationer/nationella-rekommendationer-for-overgangen-till-kvantsaker-kryptografi-2026_tga.pdf',
 viewerTLS:'https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/adding-cloudfront-headers.html#tls-related-versions',
 githubCookies:'https://docs.github.com/en/site-policy/privacy-policies/github-cookies',
 pages:'https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages'
}
export const source=(key:keyof typeof refs,text:string)=>`<a href="${refs[key]}" rel="noreferrer">${text} ${icon('ArrowUpRight',15)}</a>`
