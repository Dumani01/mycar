import {useEffect,useState,type FormEvent} from 'react';
import {ArrowUpRight,Building2,RefreshCw,Search} from 'lucide-react';
import {convertUsdToCrc} from '../../shared/currency';
import './hacienda-tools.css';
import './hacienda-converter.css';

interface ExchangeRate {buy:{date:string;value:number};sell:{date:string;value:number};source:string;retrievedAt:string;cached?:boolean;stale?:boolean}
interface Contributor {identification:string;name:string;identificationType:string|null;regime:{code:string|number|null;description:string|null};situation:{delinquent:string|null;missingFiling:string|null;status:string|null;taxAdministration:string|null};activities:{codigo:string|null;descripcion:string|null}[];retrievedAt:string;source:string;cached?:boolean}

async function api<T>(path:string,options:RequestInit={}):Promise<T>{
  let response:Response;
  try{response=await fetch(path,{credentials:'same-origin',cache:'no-store',...options,headers:{'content-type':'application/json','x-mycar-request':'same-origin',...options.headers}});}
  catch{throw new Error('No se pudo conectar con MyCar. Comprueba que la API esté activa.');}
  const data=await response.json().catch(()=>null) as ({error?:string}&T)|null;
  if(!response.ok)throw new Error(data?.error||'No se pudo consultar Hacienda.');
  return data as T;
}
const money=(value:number)=>new Intl.NumberFormat('es-CR',{style:'currency',currency:'CRC',minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const date=(value:string)=>new Intl.DateTimeFormat('es-CR',{dateStyle:'medium',timeZone:'America/Costa_Rica'}).format(new Date(`${value}T12:00:00-06:00`));

export function HaciendaTools({isAdmin}:{isAdmin:boolean}){
  const [rate,setRate]=useState<ExchangeRate|null>(null),[rateError,setRateError]=useState(''),[rateBusy,setRateBusy]=useState(false);
  const [dollarAmount,setDollarAmount]=useState('100');
  const [identification,setIdentification]=useState(''),[person,setPerson]=useState<Contributor|null>(null),[personError,setPersonError]=useState(''),[personBusy,setPersonBusy]=useState(false);
  const loadRate=async()=>{setRateBusy(true);setRateError('');try{setRate(await api<ExchangeRate>('/api/integrations/hacienda/exchange-rate'));}catch(error){setRateError(error instanceof Error?error.message:'No se pudo consultar el tipo de cambio.');}finally{setRateBusy(false);}};
  useEffect(()=>{if(isAdmin)void loadRate();},[isAdmin]);
  const lookup=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setPerson(null);setPersonError('');setPersonBusy(true);
    try{setPerson(await api<Contributor>('/api/integrations/hacienda/contributors/lookup',{method:'POST',body:JSON.stringify({identification})}));}
    catch(error){setPersonError(error instanceof Error?error.message:'No se pudo consultar el contribuyente.');}
    finally{setPersonBusy(false);}
  };
  if(!isAdmin)return <section className="panel hacienda-restricted"><Building2 size={20}/><div><h3>Integración de Hacienda</h3><p>Disponible para administradores autenticados del taller.</p></div></section>;
  return <section className="hacienda-tools" aria-labelledby="hacienda-tools-title">
    <div className="hacienda-section-heading"><div><span className="eyebrow">COSTA RICA · SERVICIO OFICIAL</span><h2 id="hacienda-tools-title">Ministerio de Hacienda</h2><p>Consulta datos tributarios y el tipo de cambio de referencia desde MyCar.</p></div><a href="https://api.hacienda.go.cr/docs" target="_blank" rel="noreferrer">Documentación oficial <ArrowUpRight size={15}/></a></div>
    <section className="panel hacienda-rate" aria-labelledby="hacienda-rate-title"><div className="panel-title"><div><span className="eyebrow">INDICADORES CAMBIARIOS</span><h3 id="hacienda-rate-title">Dólar estadounidense · USD / CRC</h3></div><button className="secondary hacienda-refresh" onClick={()=>void loadRate()} disabled={rateBusy} type="button"><RefreshCw size={15} className={rateBusy?'hacienda-spinning':''}/>{rateBusy?'Actualizando':'Actualizar'}</button></div>
      {rateError&&!rate&&<div className="info-banner error" role="alert">{rateError}</div>}
      {rate&&<><div className="hacienda-rate-values"><div><span>Compra</span><strong>{money(rate.buy.value)}</strong><small>₡ por USD · {date(rate.buy.date)}</small></div><div><span>Venta</span><strong>{money(rate.sell.value)}</strong><small>₡ por USD · {date(rate.sell.date)}</small></div></div><div className="hacienda-converter"><div className="hacienda-converter-copy"><span className="eyebrow">CONVERSIÓN ORIENTATIVA</span><h4>De dólares a colones</h4><p>Usamos la tasa de compra: el valor de referencia al cambiar USD por CRC.</p></div><label htmlFor="hacienda-usd-amount">Monto en dólares<input id="hacienda-usd-amount" type="number" min="0.01" max="999999999999.99" step="0.01" inputMode="decimal" value={dollarAmount} onChange={event=>setDollarAmount(event.target.value)} aria-describedby="hacienda-conversion-note"/></label><div className="hacienda-conversion-result" aria-live="polite"><span>Estimado en colones</span><strong>{(()=>{const result=convertUsdToCrc(Number(dollarAmount),rate.buy.value);return result===null?'—':money(result);})()}</strong><small>{money(rate.buy.value)} por USD · tasa del {date(rate.buy.date)}</small></div><p id="hacienda-conversion-note">Es una estimación de referencia; no cambia tus presupuestos ni sustituye la tasa de tu entidad financiera.</p></div>{rate.stale&&<p className="hacienda-cached-warning" role="status">Hacienda no respondió; se muestra el último dato guardado en memoria ({date(rate.sell.date)}).</p>}{rateError&&<p className="hacienda-cached-warning" role="status">{rateError}</p>}<p className="hacienda-disclaimer">Tasas oficiales consultadas desde Hacienda. La compra y venta se muestran por separado.</p></>}
      {!rate&&!rateError&&<p className="muted" role="status">Consultando el tipo de cambio…</p>}
    </section>
    <section className="panel hacienda-taxpayer" aria-labelledby="hacienda-taxpayer-title"><div className="panel-title"><div><span className="eyebrow">CONSULTA DE CONTRIBUYENTES</span><h3 id="hacienda-taxpayer-title">Buscar por identificación</h3></div><Building2 size={20}/></div><p className="muted">Consulta nombre, régimen, situación tributaria y actividades económicas registrados en Hacienda. La ficha se consulta solo cuando la solicitas.</p>
      <form className="hacienda-lookup" onSubmit={lookup}><label htmlFor="hacienda-identification">Número de identificación</label><div><input id="hacienda-identification" type="text" inputMode="numeric" autoComplete="off" maxLength={12} minLength={9} pattern="[0-9]{9,12}" value={identification} onChange={event=>setIdentification(event.target.value.replace(/\D/g,'').slice(0,12))} placeholder="9 a 12 dígitos" required aria-describedby="hacienda-id-note"/><button className="primary" type="submit" disabled={personBusy||!/^[0-9]{9,12}$/.test(identification)}><Search size={16}/>{personBusy?'Consultando…':'Consultar'}</button></div><small id="hacienda-id-note">La identificación se envía a Hacienda. La respuesta se conserva temporalmente en memoria del servidor por hasta 24 horas; no se guarda en la base de datos ni en el historial de MyCar.</small></form>
      {personError&&<div className="info-banner error" role="alert">{personError}</div>}
      {person&&<article className="hacienda-person-result" aria-live="polite"><div className="hacienda-person-heading"><div><small>CONTRIBUYENTE · {person.identification}</small><h4>{person.name}</h4></div><span className="pill">{person.situation.status||'Sin estado reportado'}</span></div><dl><div><dt>Tipo de identificación</dt><dd>{person.identificationType||'No indicado'}</dd></div><div><dt>Régimen</dt><dd>{person.regime.description||'No indicado'}</dd></div><div><dt>Moroso</dt><dd>{person.situation.delinquent||'No indicado'}</dd></div><div><dt>Omiso</dt><dd>{person.situation.missingFiling||'No indicado'}</dd></div><div><dt>Administración tributaria</dt><dd>{person.situation.taxAdministration||'No indicada'}</dd></div></dl>{person.activities.length>0&&<div className="hacienda-activities"><h5>Actividades económicas</h5>{person.activities.map((activity,index)=><p key={`${activity.codigo||'actividad'}-${index}`}><strong>{activity.codigo||'Actividad'}</strong>{activity.descripcion&&<span>{activity.descripcion}</span>}</p>)}</div>}<small className="hacienda-source">Fuente: {person.source}{person.cached?' · respuesta en caché':''}</small></article>}
    </section>
    <p className="hacienda-data-note">Uso exclusivo para consultas operativas autorizadas del taller. Verifica la identificación con la persona antes de usar estos datos.</p>
  </section>;
}
