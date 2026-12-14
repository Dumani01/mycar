import {randomBytes} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';

const backendFile=resolve('backend/.env');
let backend=await readFile(backendFile,'utf8');
const get=(key)=>backend.match(new RegExp(`^${key}=(.*)$`,'m'))?.[1]?.trim()||'';
const set=(key,value)=>{
  const line=`${key}=${value}`;
  backend=new RegExp(`^${key}=.*$`,'m').test(backend)?backend.replace(new RegExp(`^${key}=.*$`,'m'),line):`${backend.trimEnd()}\n${line}\n`;
};
const secret=get('MYCAR_AUTOMATION_SECRET')||randomBytes(48).toString('hex');
if(secret.length<32)throw new Error('Existing automation secret is too short');
set('MYCAR_AUTOMATION_SECRET',secret);
if(!get('MYCAR_AUTOMATION_STARTED_AT'))set('MYCAR_AUTOMATION_STARTED_AT',new Date().toISOString().replace(/\.\d{3}Z$/,'Z'));
await writeFile(backendFile,backend,{mode:0o600});
const folder=resolve('tmp/n8n-live');
await mkdir(folder,{recursive:true});
await writeFile(resolve('tmp/n8n-live.env'),[
  `N8N_USER_FOLDER=${folder.replaceAll('\\','/')}`,
  'N8N_HOST=127.0.0.1',
  'N8N_LISTEN_ADDRESS=127.0.0.1',
  'N8N_PORT=5678',
  'N8N_PROTOCOL=http',
  'N8N_SECURE_COOKIE=false',
  'N8N_BLOCK_ENV_ACCESS_IN_NODE=false',
  'MYCAR_API_BASE_URL=http://127.0.0.1:3009',
  `MYCAR_AUTOMATION_SECRET=${secret}`,
  '',
].join('\n'),{mode:0o600});
console.log(JSON.stringify({result:'PASS',backend:'backend/.env',n8n:'tmp/n8n-live.env',secretPrinted:false}));
