import {createRecoveryMailer} from '../backend/password-recovery.mjs';
// Solo conexión/autenticación; nunca envía un mensaje ni imprime credenciales.
const mailer=createRecoveryMailer();
if(!mailer){console.log('Correo no configurado. Completa remitente y autorización OAuth según docs/MICROSOFT_CORREO_2026-12-07.md.');process.exitCode=2;}
else{
  try{await mailer.verify();console.log('Conexión y autenticación SMTP verificadas. Todavía falta comprobar recepción de un correo real.');}
  catch{console.error('No se pudo verificar el correo. Revisa autorización del remitente, configuración de Microsoft 365 y conexión. No se enviaron mensajes.');process.exitCode=1;}
}
