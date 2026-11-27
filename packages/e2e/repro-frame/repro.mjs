import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
const dir = fileURLToPath(new URL('.', import.meta.url));
const pages = Object.fromEntries(['host','frame'].map(k => ['/'+k+'.html',readFileSync(new URL(k+'.html', import.meta.url))]));
const server = createServer((req,res) => {res.writeHead(pages[req.url]?200:404,{'Content-Type':'text/html'});res.end(pages[req.url]);});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const client = new Client({name:'frame-repro',version:'1'});
const transport = new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('../dist/cli/bin.js',import.meta.url)),'mcp'],cwd:dir,env:{...process.env,E2E_TELEMETRY_DISABLED:'1',APP_URL:'http://127.0.0.1:'+server.address().port+'/host.html'}});
try {
 await client.connect(transport);
 async function invoke(name,args) {
   const r = await client.callTool({name,arguments:args});
   const text=r.content.map(x=>x.text).filter(Boolean).join('\n');
   assert.ok(!r.isError,text); return text;
 }
 const call=(tool,args={})=>invoke('call',{tool,args});
 await invoke('open_session',{});
 const screen=await call('observe');
 console.log('observe:',screen);
 const target=/#(n\d+)/.exec(screen.split('\n').find(l=>l.includes('button "Save"'))??'')?.[1];
 assert.ok(target);
 console.log('locate:',await call('locate',{role:'button',name:'Save'}));
 console.log('tap:',await call('tap',{target}));
 const after=await call('observe'); console.log('after tap:',after);
 const draft=await call('test_lines'); console.log('draft after tap:',draft);
 assert.match(after,/status "1"/);
 const code="await browser.frameLocator('iframe').getByRole('button', 'Save').tap();";
 console.log('run_code:',await call('run_code',{code}));
 const afterControl=await call('observe'); console.log('after control:',afterControl); assert.match(afterControl,/status "2"/);
 const control=await call('test_lines'); console.log('draft after control:',control);
 assert.ok(control.includes(code),'control did not record');
 assert.match(draft,/frameLocator\(.*\).*\.tap\(\)/,'node tap should record a frame-scoped line');
} finally {await client.close(); server.close();}
