import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.generated',{recursive:true})
const hash=createHash('sha256').update(readFileSync('rules/assessment.json')).digest('hex')
writeFileSync('.generated/checksum.ts','export const checksum="'+hash+'"\n')
import Ajv from 'ajv'
import formats from 'ajv-formats'
import standaloneCode from 'ajv/dist/standalone/index.js'
const read=name=>JSON.parse(readFileSync('schemas/'+name,'utf8'))
const ajv=new Ajv({strict:false,validateFormats:true,ownProperties:true,code:{source:true},inlineRefs:false})
formats(ajv,{mode:'fast'})
// Informational IRIs and internationalised e-mail fields are annotations only.
// They are never traversed, output or used in the supported CBOM subset.
ajv.addFormat('iri-reference',true)
ajv.addFormat('idn-email',true)
for(const name of ['jsf-0.82.schema.json','spdx.schema.json'])ajv.addSchema(read(name))
for(const [id,file] of [['inventory','bom-1.6.schema.json'],['report','qready-1.0.json']]){
 const validate=ajv.compile(read(file))
 writeFileSync('.generated/'+id+'.cjs',standaloneCode(ajv,validate))
 writeFileSync('.generated/'+id+'.d.cts','declare const validate:(data:unknown)=>boolean; export = validate;\n')
}
