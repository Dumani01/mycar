import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const secret='mycar-n8n-qa-secret-with-32-characters';
const received=[];
const server=createServer(async(req,res)=>{
  let body='';for await(const chunk of req)body+=chunk;
  try{
    const data=JSON.parse(body);
    if(req.method!=='POST'||req.url!=='/api/automation/run'||req.headers['x-mycar-automation-key']!==secret||!['WF-01','WF-02','WF-03'].includes(data.job))throw new Error('Invalid workflow request');
    received.push(data.job);
    res.writeHead(200,{'content-type':'application/json'}).end(JSON.stringify({job:data.job,scanned:1,created:1,duplicates:0}));
  }catch{res.writeHead(400).end('invalid');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const address=server.address();
const folder=resolve('tmp/n8n-qa');await mkdir(folder,{recursive:true});
const run=args=>new Promise((resolveRun,reject)=>{
  const bin=process.platform==='win32'?'n8n.cmd':'n8n';
  const child=spawn(bin,args,{
    shell:process.platform==='win32',
    env:{...process.env,N8N_USER_FOLDER:folder,N8N_BLOCK_ENV_ACCESS_IN_NODE:'false',MYCAR_API_BASE_URL:`http://127.0.0.1:${address.port}`,MYCAR_AUTOMATION_SECRET:secret},
    stdio:['ignore','pipe','pipe'],
  });
  let stdout='',stderr='';
  child.stdout.on('data',chunk=>stdout+=chunk.toString());
  child.stderr.on('data',chunk=>stderr+=chunk.toString());
  const timeout=setTimeout(()=>{child.kill();reject(new Error('n8n execute timeout'));},120000);
  child.on('error',error=>{clearTimeout(timeout);reject(error);});
  child.on('close',code=>{
    clearTimeout(timeout);
    if(code!==0)return reject(new Error(`n8n exit ${code}: ${(stdout+'\n'+stderr).slice(0,900).replaceAll(secret,'[redacted]')}`));
    resolveRun(stdout);
  });
});
try{
  for(const [job,file,id] of [['WF-01','workflows/n8n/WF-01-recordatorios-preventivos.json','mycar-wf01'],['WF-02','workflows/n8n/WF-02-solicitudes.json','mycar-wf02'],['WF-03','workflows/n8n/WF-03-servicios-cerrados.json','mycar-wf03']]){
    await run(['import:workflow','--input',resolve(file)]);
    const output=await run(['execute','--id',id,'--rawOutput']);
    if(received.at(-1)!==job)throw new Error(`${job} did not call the mock API: ${output.slice(0,1200).replaceAll(secret,'[redacted]')}`);
    console.log(`${job}: n8n executed and sent the protected HTTP request`);
  }
  await writeFile(resolve('docs/evidence/n8n-workflows-local-2026-12-14.json'),JSON.stringify({
    date:'2026-12-14',
    runner:'n8n CLI 2.44.6',
    environment:'isolated local n8n folder; mock MyCar API; no customer database',
    workflows:received.map(job=>({job,result:'HTTP request received with valid key and job code'})),
    limit:'This proves execution and HTTP contract only. Production scheduler, SQL notifications and validated preventive source data remain unverified.',
  },null,2)+'\n');
}finally{await new Promise(resolve=>server.close(resolve));}
