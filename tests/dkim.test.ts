import test from 'node:test'
import assert from 'node:assert/strict'
import {createPublicKey} from 'node:crypto'
import {inspectDkim} from '../core/dkim'
import {dkimFields,emptyDkim} from '../site/assets/dkim'
import {mailEvidence} from '../site/dkim'
import example from '../fixtures/dkim.json'

const p=example.txt.split('p=')[1]
const ed='v=DKIM1; k=ed25519; p=11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo='
const rsa={key:'RSA',bits:2048,testing:false,sha256:true}
test('DKIM public key evidence uses the actual public key and supports the default type',async()=>{
 const pkcs1=createPublicKey({format:'der',type:'spki',key:Buffer.from(p,'base64')}).export({type:'pkcs1',format:'der'}).toString('base64')
 for(const txt of [example.txt,'p='+p,'p='+pkcs1,'p='+p+'; s=email;','v=DKIM1; p='+p.slice(0,39)+'\r\n '+p.slice(39)+'; h=sha256;']){
  assert.deepEqual(await inspectDkim([txt]),{observation:rsa})
 }
 assert.deepEqual(await inspectDkim(['"v=DKIM1; k=rsa; p='+p.slice(0,99)+'" "'+p.slice(99)+'"'],true),{observation:rsa})
 assert.deepEqual(await inspectDkim(['p='+p+'; t=y:s; h=sha1']),{observation:{...rsa,testing:true,sha256:false}})
 assert.deepEqual(await inspectDkim([ed]),{observation:{...rsa,key:'Ed25519',bits:256}})
})
test('DKIM separates empty TXT, missing, revoked, ambiguous, malformed and unsupported records',async()=>{
 for(const [records,issue] of [
  [[''],'empty'],[[],'missing'],[['some unrelated text'],'missing'],
  [['v=DKIM1; p=;'],'revoked'],[['p='],'revoked'],[[example.txt,ed],'ambiguous'],
  [['v=DKIM1; k=rsa'],'invalid'],[['p=QQ=='],'invalid'],[['p=***;'],'invalid'],
  [['p='+p+'; p='+p],'invalid'],[['p='+p+'; v=DKIM1'],'invalid'],
  [['v=DKIM2; p='+p],'invalid'],[['k=ed25519; p='+p],'invalid'],[['k=future; p=AQID'],'unsupported'],
  [['k=rsa; s=other; p='+p],'service'],[['p='+'x'.repeat(8192)],'size'],
  [['p='+Buffer.concat([Buffer.from(p,'base64'),Buffer.from('x')]).toString('base64')],'invalid'],
 ] as [string[],string][]){assert.deepEqual(await inspectDkim(records),{issue})}
 assert.deepEqual(await inspectDkim(['DKIM-Signature: v=1; s=mail; d=example.org;'],true),{issue:'invalid'})
})
test('DKIM accepts the chosen names for one domain only and excludes guessing',()=>{
 assert.deepEqual(dkimFields('d=Example.org;','s=mail;'),{host:'example.org',selectors:['mail'],names:['mail._domainkey.example.org']})
 assert.deepEqual(dkimFields('','one._domainkey.example.org.\ntwo._domainkey.example.org\nalt.three._domainkey.example.org')?.selectors,['one','two','alt.three'])
 for(const [h,s] of [['example.org',''],['example.org','*'],['example.org','s1 s1'],['example.org','s1 s2 s3 s4'],['example.org','s1._domainkey.example.net'],['','a._domainkey.example.org b._domainkey.example.net'],['','mail'],['127.0.0.1','mail'],['example.local','m'],['a@b.net','x'],['example.org','a..b'],['example.org','a'.repeat(64)],['example.org','a'.repeat(61)+('.'+'b'.repeat(61)).repeat(3)]]){
  assert.equal(dkimFields(h,s),undefined)
 }
})
test('DKIM exports distinguish pasted records, DNS publication and actual signing',async()=>{
 const d=emptyDkim()
 d.mode='dns'
 d.host='example.org'
 d.rows=[{...await inspectDkim([example.txt]),selector:'secret-marker',at:'2026-01-02T03:04:05Z'},{issue:'empty',selector:'other',at:'2026-01-02T03:04:05Z'}]
 const report=mailEvidence('en',d,true)
 assert.match(report.headline,/published in DNS/)
 assert.match(report.rotation,/Amazon SES/)
 assert.doesNotMatch(JSON.stringify(report),/secret-marker|example.org|MIIBIjAN/)
 assert.match(report.note,/does not establish use/)
 assert.match(JSON.stringify(mailEvidence('sv',d,false)),/secret-marker/)
 d.mode='txt'
 assert.doesNotMatch(mailEvidence('en',d,false).headline,/published/)
})
