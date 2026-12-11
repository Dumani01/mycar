import {createApp} from './server.mjs';

// Explicit recovery-only entry point. The normal API uses Supabase/PostgreSQL.
process.env.DB_DRIVER='mysql';
const port=Number(process.env.PORT||3009);
createApp().listen(port,'127.0.0.1',error=>{
  if(error){console.error(`No se pudo iniciar MySQL en el puerto ${port}: ${error.code||'error de conexión'}`);process.exitCode=1;return;}
  console.log(`MyCar API histórica en MySQL: http://127.0.0.1:${port}`);
});
