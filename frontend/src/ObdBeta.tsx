import {Activity,CarFront,CircleAlert,Gauge,ShieldCheck,Usb,Wrench} from 'lucide-react';
import './obd-beta.css';

const readings=[{name:'Revoluciones',unit:'RPM',icon:Gauge},{name:'Temperatura del motor',unit:'°C',icon:Activity},{name:'Voltaje',unit:'V',icon:Usb},{name:'Códigos de diagnóstico',unit:'DTC',icon:Wrench}];

export function ObdBeta(){
  return <div className="obd-beta">
    <div className="section-title"><div><span className="eyebrow">LABORATORIO MYCAR · BETA</span><h2>Escáner OBD-II</h2><p>Una vista inicial para consultar el estado del vehículo desde un adaptador compatible.</p></div><span className="pill"><CircleAlert size={14}/> Sin conexión</span></div>
    <section className="panel obd-intro"><div className="obd-intro-icon"><CarFront size={32}/></div><div><span className="eyebrow">PRÓXIMAMENTE</span><h3>Tu vehículo, más claro por dentro</h3><p>Cuando conectemos un lector OBD-II compatible, aquí podrás revisar lecturas en vivo y códigos de diagnóstico. La versión beta será de solo lectura.</p></div></section>
    <div className="obd-grid"><section className="panel obd-connection"><div className="panel-title"><h3>Conexión del escáner</h3><Usb size={20}/></div><ol><li>Conecta el adaptador al puerto OBD-II del vehículo.</li><li>Vincúlalo con un lector compatible.</li><li>Autoriza la lectura desde MyCar.</li></ol><p className="obd-status"><span/> Adaptador no conectado</p><small>La conexión y la lectura física aún no están implementadas. No se envían comandos al vehículo.</small></section><section className="panel obd-readings"><div className="panel-title"><h3>Lecturas previstas</h3><Gauge size={20}/></div><div className="obd-reading-grid">{readings.map(item=><div key={item.name}><item.icon size={19}/><span>{item.name}</span><strong>— <small>{item.unit}</small></strong></div>)}</div><p>Los guiones indican que no hay datos del vehículo. No representan una medición.</p></section></div>
    <div className="obd-safety"><ShieldCheck size={18}/><span>Las lecturas serán orientativas. Un código DTC requiere interpretación y confirmación de un mecánico.</span></div>
  </div>;
}
