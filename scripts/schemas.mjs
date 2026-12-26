import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
mkdirSync('.generated',{recursive:true})
const hash=createHash('sha256').update(readFileSync('rules/assessment.json')).digest('hex')
writeFileSync('.generated/checksum.ts','export const checksum="'+hash+'"\n')
