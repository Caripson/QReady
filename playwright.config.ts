import {defineConfig} from '@playwright/test'
const port=process.env.QREADY_TEST_PORT||'4174'
const baseURL=process.env.QREADY_BASE_URL||'http://127.0.0.1:'+port+'/QReady/'
export default defineConfig({
 testDir:'tests',testMatch:'**/*.spec.ts',timeout:45000,expect:{timeout:6000},workers:2,reporter:'list',
 use:{baseURL,trace:'retain-on-failure',reducedMotion:'reduce',viewport:{width:1280,height:910}},
 projects:(['chromium','firefox','webkit'] as const).map(name=>({name,use:{browserName:name,launchOptions:{executablePath:process.env['QREADY_'+name.toUpperCase()]}}})),
 webServer:process.env.QREADY_BASE_URL?undefined:{command:'node scripts/serve.mjs',env:{PORT:port},url:baseURL,reuseExistingServer:false}
})
