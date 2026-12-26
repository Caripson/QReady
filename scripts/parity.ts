import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {parseReport} from '../core/files'
import {compare,coverage,demo,secondDemo} from '../core/model'
import {parseCertificate} from '../core/cert'
const json=(name:string)=>readFileSync('test-results/client/'+name,'utf8')
const at=new Date().toISOString()
const load=(name:string)=>parseReport(json(name+'/report.json'),at)
for(const name of ['results','resultat','copy']){
 const example=load(name)
 assert.deepEqual(example,demo())
 const changes=compare(example,secondDemo())
 assert.ok(changes.rows.some(x=>x.change==='untested'))
 assert.ok(changes.rows.some(x=>x.change==='added'))
}
assert.equal(coverage(parseReport(json('copy/report.cbom.json'),at)).reviewed,0)
const cert=load('out-example.pem')
const browser=parseCertificate(readFileSync('fixtures/example.pem'),cert.measuredAt)
assert.deepEqual(cert.assessments,browser.assessments)
assert.equal(coverage(load('out-metadata.json')).reviewed,0)
console.log('Native sample, web import, comparison, certificate, metadata and CycloneDX agree.')
