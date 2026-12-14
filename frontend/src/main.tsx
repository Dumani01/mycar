import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, Bell, CalendarDays, CarFront, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, ClipboardCheck, Clock3, FileText, Gauge, History, LayoutDashboard, LogOut, Menu, MessageSquare, Plus, Search, Settings2, ShieldCheck, Sparkles, Users, Wrench, X, Zap, CircleCheck, CircleAlert, SlidersHorizontal, Download, LockKeyhole, Mail, Layers3, BookOpen, Pencil, Landmark } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { VehiclePhoto, PhotoPicker } from './VehiclePhoto';
import {VehicleCarousel} from './VehicleCarousel';
import { LiquidCollar } from './components/ui/border-chrome-ring';
import { MeshBackground } from './components/ui/mesh-background';
import { CarChat } from './CarChat';
import PrismSilkFooter from './components/ui/prism-silk-footer';
import Navbar2 from './components/ui/navbar2';
import {Login3} from './components/ui/login-3';
import {OwnerRegistration} from './components/ui/owner-registration';
import {HaciendaTools} from './HaciendaTools';
import {POLICY_CONTENT,PRIVACY_VERSION} from './policy-content';
import {MyCarMark} from './components/ui/mycar-mark';
import {NotificationInboxPopover} from './components/ui/notification-inbox-popover';
import {Glitchy404} from './components/ui/glitchy-404';
import {ThemeToggle} from './components/ui/theme-toggle';
import {PublicWelcome} from './PublicWelcome';
import {ServerGarage} from './ServerGarage';
import {ServerCatalog} from './ServerCatalog';
import {ServerRequests} from './ServerRequests';
import {ServerWorkOrders} from './ServerWorkOrders';
import {ServerTeam} from './ServerTeam';
import {ServerCrm} from './ServerCrm';
import {BugReports} from './BugReports';
import {ChangePassword} from './ChangePassword';
import {PasswordRecovery} from './PasswordRecovery';
import {PrivacyRequests} from './PrivacyRequests';
import {RagLibrary} from './RagLibrary';
import {Marketplace} from './Marketplace';
import {ObdBeta} from './ObdBeta';
import {getAccount,signIn,signOut,type AccountUser} from './auth-client';

import {AnimatedCards} from './components/ui/animated-card';
import './navbar2.css';
import { amount, catalog, changeStage, checklist, labels, MECHANIC, OWNER, total, uid, visibleJobs } from './domain';
import type { Job, Role, Stage, Store, Vehicle } from './domain';
import './styles.css';
import './theme.css';
import './layout-wide.css';

type Page = 'inicio' | 'vehiculos' | 'citas' | 'presupuestos' | 'ordenes' | 'historial' | 'ia' | 'catalogo' | 'equipo' | 'reportes' | 'integraciones' | 'cuenta' | 'obd' | 'crm' | 'fallos' | 'marketplace' | 'error';
type ModalState = { kind: 'vehicle' | 'km' | 'appointment' | 'job' | 'privacy' | 'help' | 'photo'; id?: string } | null;
const roleNames: Record<Role, string> = { propietario: 'Propietario', mecanico: 'Mecánico', administrador: 'Administrador' };
const pageNames: Record<Page, string> = { marketplace: 'Marketplace', inicio: 'Mi resumen', vehiculos: 'Mis vehículos', citas: 'Citas y solicitudes', presupuestos: 'Presupuestos', ordenes: 'Órdenes de trabajo', historial: 'Historial de servicios', ia: 'Centro de asistencia IA', catalogo: 'Catálogo de servicios', equipo: 'Equipo del taller', reportes: 'Resumen del taller', integraciones: 'Integraciones y bitácora', cuenta: 'Mi cuenta', fallos: 'Reportar un problema', crm: 'CRM · Clientes', obd: 'Lecturas OBD-II', error: 'Página no encontrada' };
const agents: { id: string; name: string; description: string; roles: Role[]; icon: LucideIcon }[] = [
  { id: 'AG-01', name: 'Asesor de mantenimiento', description: 'Organiza los próximos cuidados de tu vehículo.', roles: ['propietario'], icon: Wrench },
  { id: 'AG-02', name: 'Clasificador de solicitudes', description: 'Sugiere categorías para las nuevas solicitudes.', roles: ['administrador'], icon: Layers3 },
  { id: 'AG-03', name: 'Asistente de presupuestos', description: 'Prepara propuestas con tu catálogo de servicios.', roles: ['administrador'], icon: FileText },
  { id: 'AG-04', name: 'Resumidor de historial', description: 'Encuentra lo importante en cada mantenimiento.', roles: ['propietario', 'mecanico'], icon: History },
  { id: 'AG-05', name: 'Asistente automotriz', description: 'Resuelve tus dudas con explicaciones sencillas.', roles: ['propietario'], icon: MessageSquare },
  { id: 'AG-09', name: 'Investigador de fallas por kilometraje', description: 'Busca patrones y fuentes técnicas para tu marca, modelo, año y versión.', roles: ['propietario'], icon: Search },
  { id: 'AG-06', name: 'Planificador operativo', description: 'Revisa la agenda y la carga de trabajo.', roles: ['administrador'], icon: CalendarDays },
  { id: 'AG-07', name: 'Analista de taller', description: 'Interpreta los indicadores de tu operación.', roles: ['administrador'], icon: Activity },
  { id: 'AG-08', name: 'Auditor documental', description: 'Revisa checklist y documentación del servicio.', roles: ['mecanico', 'administrador'], icon: ClipboardCheck },
];
function dateText(date: string, short = false) {
  return new Intl.DateTimeFormat('es-CR', { day: 'numeric', month: short ? 'short' : 'long', year: short ? undefined : 'numeric', timeZone: 'America/Costa_Rica' }).format(new Date(`${date}T12:00:00-06:00`));
}
function Badge({ stage }: { stage: Stage }) { return <span className={`badge stage-${stage}`}><span />{labels[stage]}</span>; }
function Empty({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) { return <div className="empty"><div className="empty-icon"><Layers3 size={28}/></div><h3>{title}</h3><p>{description}</p>{action}</div>; }
function SectionTitle({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: React.ReactNode }) { return <div className="section-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2>{description && <p>{description}</p>}</div>{action}</div>; }
function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close(); }, []);
  return <dialog ref={ref} aria-labelledby={titleId} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => { if (e.target === e.currentTarget) onClose(); }}><div className="dialog-head"><h2 id={titleId}>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Cerrar ventana"><X size={20}/></button></div>{children}</dialog>;
}

function App() {
  const [resetToken,setResetToken]=useState(()=>new URLSearchParams(window.location.hash.slice(1)).get('recover')?.slice(0,256)||'');
  useEffect(()=>{if(resetToken)window.history.replaceState(null,'',window.location.pathname+window.location.search);},[resetToken]);
  const [theme,setTheme]=useState<'dark'|'light'>(()=>localStorage.getItem('mycar-theme')==='light'?'light':'dark');
  useLayoutEffect(()=>{document.documentElement.classList.toggle('light',theme==='light');document.documentElement.classList.toggle('dark',theme==='dark');document.documentElement.style.colorScheme=theme;document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute('content',theme==='light'?'#f8f5ec':'#09090b');},[theme]);
  useEffect(()=>{localStorage.setItem('mycar-theme',theme);},[theme]);
  const [store, setStore] = useState<Store>(() => ({ version: 1, vehicles: [], jobs: [], notices: [], profile: { name: '', email: '', phone: '' }, privacyRequests: [], logs: [] }));
  const [role, setRole] = useState<Role>('propietario');
  const [account,setAccount]=useState<AccountUser|null>(null);
  const [page, setPage] = useState<Page>(()=>window.location.pathname==='/'?'inicio':'error');
  const [accountLoaded, setAccountLoaded] = useState(false);
  useEffect(()=>{
    let active=true;
    void getAccount().then(user=>{
      if(!active||!user)return;
      setAccount(user);
      setRole(user.roles.includes('administrador')?'administrador':user.roles.includes('mecanico')?'mecanico':'propietario');
      if(window.location.pathname==='/')setPage(user.roles.includes('administrador')?'catalogo':user.roles.includes('propietario')?'vehiculos':'ordenes');
    }).catch(()=>{}).finally(()=>{if(active)setAccountLoaded(true);});
    return()=>{active=false;};
  },[]);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatAgentId, setChatAgentId] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [toast, setToast] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);


  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen || !window.matchMedia('(max-width:980px)').matches) return;
    const sidebar = sidebarRef.current;
    if (!sidebar) return;
    const controls = () => Array.from(sidebar.querySelectorAll<HTMLElement>('button:not(:disabled), select, a[href], input:not(:disabled), summary')).filter(item=>item.getClientRects().length>0);
    controls()[0]?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); setMobileOpen(false); }
      if (event.key === 'Tab') {
        const items = controls(); const first = items[0]; const last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); menuButtonRef.current?.focus(); };
  }, [mobileOpen]);
  const [auth, setAuth] = useState<null | 'login' | 'register' | 'recover'>(resetToken?'recover':null);
  useEffect(()=>{
    const receiveRecovery=()=>{const token=new URLSearchParams(window.location.hash.slice(1)).get('recover');if(token){setResetToken(token.slice(0,256));setAuth('recover');}};
    window.addEventListener('hashchange',receiveRecovery);
    return()=>window.removeEventListener('hashchange',receiveRecovery);
  },[]);
  const [search, setSearch] = useState('');
  const [agent, setAgent] = useState<string | null>(null);

  const [selectedCar, setSelectedCar] = useState('');
  useEffect(() => { if (toast) { const t = setTimeout(() => setToast(''), 5500); return () => clearTimeout(t); } }, [toast]);
  const jobs = visibleJobs(store, role);
  const vehicle = store.vehicles.find(v => v.id === selectedCar && v.ownerId === OWNER) || store.vehicles.find(v => v.ownerId === OWNER);
  const notices = !account && role === 'propietario' ? store.notices.filter(n => n.ownerId === OWNER) : [];
  const unread = notices.filter(n => !n.read).length;
  const pending = jobs.filter(j => j.stage === 'presupuestada');
  const nextAppointment = jobs.filter(j => ['confirmada', 'solicitada'].includes(j.stage)).sort((a, b) => a.date.localeCompare(b.date))[0];
  const completed = jobs.filter(j => j.stage === 'cerrada');
  const selectedCarCompleted = completed.filter(j => j.vehicleId === vehicle?.id).sort((a, b) => b.date.localeCompare(a.date));
  const preventiveModelSelected = vehicle ? (
    (vehicle.make.trim().toLowerCase() === 'toyota' && vehicle.model.trim().toLowerCase() === 'corolla' && Number(vehicle.year) === 2022) ||
    (vehicle.make.trim().toLowerCase() === 'mitsubishi' && vehicle.model.trim().toLowerCase() === 'mirage' && Number(vehicle.year) === 2014)
  ) : false;
  const carFor = (j: Job) => store.vehicles.find(v => v.id === j.vehicleId);
  const navigate = (p: Page) => {  if (p === page) { setMobileOpen(false); return; } setPage(p); setSearch(''); setMobileOpen(false); setAgent(null); };
  const notify = (text: string) => setToast(text);
  const apply = (id: string, next: Stage, patch?: Parameters<typeof changeStage>[4]) => {
    try { setStore(changeStage(store, id, next, role, patch)); notify(`Estado actualizado: ${labels[next].toLowerCase()}.`); } catch (error) { notify((error as Error).message); }
  };
  const updateJob = (id: string, patch: Partial<Pick<Job, 'checks' | 'notes'>>) => {
    setStore(prev => ({ ...prev, jobs: prev.jobs.map(j => j.id === id && role === 'mecanico' && j.mechanicId === MECHANIC && ['asignada', 'en_proceso'].includes(j.stage) ? { ...j, ...patch } : j) }));
  };
  const nav: { page: Page; label: string; icon: LucideIcon; count?: number }[] = role === 'propietario' ? [
    { page: 'inicio', label: 'Mi resumen', icon: LayoutDashboard }, { page: 'vehiculos', label: 'Mis vehículos', icon: CarFront }, { page: 'citas', label: 'Citas y solicitudes', icon: CalendarDays }, { page: 'presupuestos', label: 'Presupuestos', icon: FileText, count: pending.length }, { page: 'ordenes', label: 'Mis servicios', icon: Wrench }, { page: 'historial', label: 'Historial', icon: History },
  ] : role === 'mecanico' ? [
    { page: 'inicio', label: 'Mi jornada', icon: LayoutDashboard }, { page: 'ordenes', label: 'Mis órdenes', icon: Wrench }, { page: 'historial', label: 'Servicios finalizados', icon: History }, { page: 'obd', label: 'OBD-II', icon: Gauge },
  ] : [
    { page: 'inicio', label: 'Vista general', icon: LayoutDashboard }, { page: 'citas', label: 'Solicitudes y agenda', icon: CalendarDays }, { page: 'presupuestos', label: 'Presupuestos', icon: FileText }, { page: 'ordenes', label: 'Órdenes de trabajo', icon: Wrench }, { page: 'catalogo', label: 'Catálogo de servicios', icon: BookOpen }, { page: 'equipo', label: 'Equipo', icon: Users }, { page: 'crm', label: 'CRM · Clientes', icon: Users }, { page: 'reportes', label: 'Reportes', icon: Activity }, { page: 'integraciones', label: 'Integraciones', icon: Layers3 },
  ];
  const navbarGroups=[
    {id:'taller',title:'Mi taller',content:<div className="rail-links">{nav.map(item=><button key={item.page} aria-label={item.label} onClick={()=>navigate(item.page)} aria-current={page===item.page?'page':undefined}><item.icon size={18}/><span>{item.label}</span>{!!item.count&&<span className="rail-count">{item.count}</span>}</button>)}</div>},
    {id:'asistencia',title:'Asistencia',content:<div className="rail-links"><button onClick={()=>{setChatOpen(true);setMobileOpen(false);}}><MessageSquare size={18}/><span>Chat MyCar AI</span></button><button onClick={()=>navigate('ia')}><Sparkles size={18}/><span>Centro de asistencia IA</span></button><button onClick={()=>{setModal({kind:'help'});setMobileOpen(false);}}><CircleHelp size={18}/><span>Centro de ayuda</span></button><button onClick={()=>{navigate('fallos');setMobileOpen(false);}}><CircleAlert size={18}/><span>Reportar un problema</span></button></div>},
    {id:'cuenta',title:'Mi cuenta',content:<div className="rail-links"><button onClick={()=>navigate('cuenta')}><Settings2 size={18}/><span>Mi cuenta</span></button><button onClick={()=>{setAuth('login');setMobileOpen(false);}}><LogOut size={18}/><span>Pantalla de acceso</span></button><button onClick={()=>{setModal({kind:'privacy'});setMobileOpen(false);}}><ShieldCheck size={18}/><span>Privacidad y condiciones</span></button></div>}
  ];
  const activeJob = modal?.id ? jobs.find(j => j.id === modal.id) : undefined;

  function jobList(list: Job[], title?: string) {
    const filtered = list.filter(j => `${j.id} ${j.service} ${carFor(j)?.plate}`.toLowerCase().includes(search.toLowerCase()));
    return <div className="panel job-panel">{title && <div className="panel-title"><h3>{title}</h3><span className="muted">{list.length} registros</span></div>}
      <div className="list-toolbar"><div className="search-field"><Search size={18}/><input aria-label="Buscar servicios" placeholder="Buscar por servicio, placa o número…" value={search} onChange={e => setSearch(e.target.value)}/></div><span className="subtle">{filtered.length} resultados</span></div>
      {filtered.length ? <div className="table-wrap"><table><thead><tr><th>Servicio / orden</th><th>Vehículo</th><th>Fecha</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead><tbody>{filtered.map(j => <tr key={j.id}><td><strong>{j.service}</strong><small>{j.id}</small></td><td>{carFor(j)?.make} {carFor(j)?.model}<small>{carFor(j)?.plate}</small></td><td>{dateText(j.date, true)}<small>{j.time}</small></td><td><Badge stage={j.stage}/></td><td><button className="text-button" onClick={() => setModal({ kind: 'job', id: j.id })}>Ver detalle <ChevronRight size={16}/></button></td></tr>)}</tbody></table></div> : <Empty title="No hay servicios aquí" description={search ? 'Prueba con otro término de búsqueda.' : 'Los servicios aparecerán en esta sección cuando estén disponibles.'}/>}
    </div>;
  }

  function ownerDashboard() {
    return <>
      <div className="welcome"><div><span className="eyebrow">TU TRANQUILIDAD, EN UN SOLO LUGAR</span><h1>Hola, {store.profile.name.split(' ')[0]} <span className="wave">✦</span></h1><p>Un vistazo a tu vehículo. Nosotros te acompañamos en el camino.</p></div><button className="primary" onClick={() => setModal({ kind: vehicle ? 'appointment' : 'vehicle' })}><Plus size={18}/>{vehicle ? 'Solicitar una cita' : 'Registrar vehículo'}</button></div>
      <div className="owner-main-grid">
        <section className="panel vehicle-hero">
          {vehicle ? <VehicleCarousel vehicles={store.vehicles.filter(car=>car.ownerId===OWNER)} selectedId={vehicle.id} onSelect={setSelectedCar} onPhoto={id=>setModal({kind:'photo',id})} onEditKm={id=>setModal({kind:'km',id})} onAdd={()=>setModal({kind:'vehicle'})}/> : <Empty title="Tu próximo viaje empieza aquí" description="Registra tu vehículo para organizar sus cuidados." action={<button className="primary" onClick={() => setModal({ kind: 'vehicle' })}>Agregar vehículo</button>}/>}
        </section>
        <div className="right-stack"><section className="panel appointment-card"><div className="panel-title"><span className="card-label"><CalendarDays size={17}/> PRÓXIMA CITA</span><div className="icon-tile"><CalendarDays size={20}/></div></div>{nextAppointment ? <><span className="appointment-day">{dateText(nextAppointment.date)}</span><h3>{nextAppointment.service}</h3><p className="inline-meta"><Clock3 size={15}/>{nextAppointment.time} h <i/> Taller MyCar</p><Badge stage={nextAppointment.stage}/><button className="card-link" onClick={() => setModal({ kind: 'job', id: nextAppointment.id })}>Consultar cita <ChevronRight size={17}/></button></> : <><h3>Todo listo para tu próxima visita</h3><p>Aún no tienes una cita programada.</p><button className="card-link" onClick={() => setModal({ kind: vehicle ? 'appointment' : 'vehicle' })}>Solicitar cita <Plus size={17}/></button></>}</section>
        <section className="panel reminder-card"><div className="icon-tile amber"><Bell size={20}/></div><div><span className="eyebrow">PARA TENER EN CUENTA</span><h3>{pending.length ? 'Hay un presupuesto para ti' : 'Mantén tus datos al día'}</h3><p>{pending.length ? 'Revisa el detalle y decide con tranquilidad antes de comenzar el trabajo.' : 'Actualiza el kilometraje para que el taller pueda orientar tu mantenimiento.'}</p><button className="text-button" onClick={() => pending.length ? navigate('presupuestos') : vehicle && setModal({ kind: 'km', id: vehicle.id })}>{pending.length ? 'Revisar presupuesto' : 'Actualizar kilometraje'}<ChevronRight size={16}/></button></div></section></div>
      </div>
      <section className="quick-actions"><button onClick={() => setModal({ kind: vehicle ? 'appointment' : 'vehicle' })}><span className="icon-tile"><CalendarDays size={21}/></span><span><strong>Agendar una visita</strong><small>Encuentra un momento para tu auto</small></span><Plus size={18}/></button><button onClick={() => navigate('historial')}><span className="icon-tile"><History size={21}/></span><span><strong>Consultar mi historial</strong><small>Cada cuidado, en un mismo lugar</small></span><ChevronRight size={18}/></button><button onClick={() => { navigate('ia'); setAgent('AG-05'); }}><span className="icon-tile cyan"><Sparkles size={21}/></span><span><strong>Hablar con mi asistente</strong><small>Una orientación, cuando la necesites</small></span><MessageSquare size={18}/></button></section>
      <div className="owner-bottom-grid"><section className="panel recent-panel"><div className="panel-title"><h3>Los últimos cuidados</h3><button className="text-button" onClick={() => navigate('historial')}>Ver historial <ChevronRight size={15}/></button></div>{completed.length ? completed.slice(0, 3).map(j => <button className="history-row" key={j.id} onClick={() => setModal({ kind: 'job', id: j.id })}><span className="history-icon"><Wrench size={20}/></span><span><strong>{j.service}</strong><small>{carFor(j)?.make} {carFor(j)?.model} · {dateText(j.date, true)}</small></span><span className="history-done"><Check size={14}/> Completado</span><ChevronRight size={17}/></button>) : <p className="muted">Tu historial aparecerá después del primer servicio finalizado.</p>}<div className="quiet-note"><ShieldCheck size={16}/> El historial ayuda a cuidar el valor de tu vehículo.</div></section><section className="panel tip-card"><div className="panel-title"><span className="card-label"><Sparkles size={17}/> UN BUEN HÁBITO</span><span className="pill">Consejo general</span></div><h3>Pequeños cuidados.<br/><span>Muchos kilómetros por delante.</span></h3><p>{vehicle ? `Para tu ${vehicle.make} ${vehicle.model} (${vehicle.year}), el kilometraje declarado es ${vehicle.km.toLocaleString("es-CR")} km. ${selectedCarCompleted[0] ? `Último servicio registrado: ${selectedCarCompleted[0].service}, ${dateText(selectedCarCompleted[0].date)}.` : "Aún no hay servicios finalizados registrados."} ${preventiveModelSelected ? "Este modelo está en la cobertura inicial; falta verificar el manual y la versión antes de sugerir intervalos." : "Este modelo aún no tiene ficha preventiva; puedes registrar sus datos y solicitar orientación al taller."} Consulta el manual y solicita al taller una revisión del plan preventivo.` : "Registra un vehículo para consultar sus cuidados y conservar el historial."}</p><button className="text-button" onClick={() => navigate('ia')}>Explorar mi asistencia <ChevronRight size={16}/></button><div className="tip-decoration"><Wrench size={85} strokeWidth={.7}/></div></section></div>
    </>;
  }

  function operationalDashboard() {
    const cards = role === 'administrador' ? [
      { title: 'Solicitudes pendientes', value: jobs.filter(j => j.stage === 'solicitada').length, icon: CalendarDays, detail: 'Por revisar y confirmar', target: 'citas' as Page },
      { title: 'Presupuestos por aprobar', value: pending.length, icon: FileText, detail: 'Esperando al propietario', target: 'presupuestos' as Page },
      { title: 'Órdenes activas', value: jobs.filter(j => ['asignada', 'en_proceso', 'lista'].includes(j.stage)).length, icon: Wrench, detail: 'Trabajo en el taller', target: 'ordenes' as Page },
      { title: 'Servicios finalizados', value: completed.length, icon: CircleCheck, detail: 'En el historial', target: 'historial' as Page },
    ] : [
      { title: 'Mis órdenes asignadas', value: jobs.filter(j => j.stage === 'asignada').length, icon: ClipboardCheck, detail: 'Listas para comenzar', target: 'ordenes' as Page },
      { title: 'En servicio', value: jobs.filter(j => j.stage === 'en_proceso').length, icon: Wrench, detail: 'Trabajos en ejecución', target: 'ordenes' as Page },
      { title: 'Listas para cierre', value: jobs.filter(j => j.stage === 'lista').length, icon: CheckCheck, detail: 'Pendientes del administrador', target: 'ordenes' as Page },
      { title: 'Servicios finalizados', value: completed.length, icon: History, detail: 'Historial asignado', target: 'historial' as Page },
    ];
    return <><div className="welcome"><div><span className="eyebrow">{role === 'administrador' ? 'CADA DETALLE BAJO CONTROL' : 'EL CUIDADO ESTÁ EN TUS MANOS'}</span><h1>{role === 'administrador' ? 'Tu taller, en perspectiva' : 'Una buena jornada empieza aquí'}</h1><p>{role === 'administrador' ? 'Organiza solicitudes, coordina tu equipo y acompaña cada servicio.' : 'Revisa tus órdenes y documenta cada paso del trabajo.'}</p></div><span className="pill"><Wrench size={14}/> Un solo taller · MyCar</span></div><div className="stats-grid">{cards.map(c => <button className="panel stat-card" key={c.title} onClick={() => navigate(c.target)}><div className="panel-title"><span>{c.title}</span><c.icon size={20}/></div><strong>{c.value.toString().padStart(2, '0')}</strong><small>{c.detail}</small></button>)}</div><div className="operational-grid"><section className="panel"><div className="panel-title"><h3>Flujo del taller</h3></div><div className="pipeline">{(['solicitada', 'presupuestada', 'asignada', 'en_proceso', 'cerrada'] as Stage[]).map(stage => <div key={stage}><div className="bar-track"><span style={{ height: `${Math.max(5, jobs.filter(j => j.stage === stage).length / Math.max(1, jobs.length) * 180)}px` }}/></div><strong>{jobs.filter(j => j.stage === stage).length}</strong><small>{labels[stage]}</small></div>)}</div></section><section className="panel assist-summary"><div className="icon-tile cyan"><Sparkles size={23}/></div><span className="eyebrow">TU APOYO EN CADA DECISIÓN</span><h3>Más claridad para{' '}<br/>cada servicio.</h3><p>Explora las herramientas de asistencia especializadas para tu rol.</p><span className="pill">Agentes conectados al asistente MyCar AI</span><button className="secondary" onClick={() => navigate('ia')}>Abrir centro de IA <Sparkles size={16}/></button></section></div>{jobList(jobs.filter(j => !['cerrada', 'cancelada', 'rechazada'].includes(j.stage)), role === 'administrador' ? 'Actividad del taller' : 'Mis trabajos pendientes')}</>;
  }

  function agentView() {
    const available = agents.filter(a => a.roles.includes(role));
    return <><SectionTitle eyebrow="ASISTENCIA CON PROPÓSITO" title="Un copiloto para cada cuidado" description="MyCar AI deriva cada consulta al agente especializado y puede usar los datos del vehículo autorizado."/><div className="info-banner"><Sparkles size={19}/><span>Los agentes usan el mismo asistente principal. Selecciona uno para abrir la conversación; el servidor limita las respuestas a temas automotrices y protege los datos de cada cuenta.</span></div><div className="agent-grid">{available.map(a => <button className={`panel agent-card ${agent === a.id ? 'selected' : ''}`} key={a.id} onClick={() => { setAgent(a.id); setChatAgentId(a.id); setChatOpen(true); }}><div className="panel-title"><span className="icon-tile cyan"><a.icon size={23}/></span><span className="subtle">{a.id}</span></div><h3>{a.name}</h3><p>{a.description}</p><span className="text-button">Hablar con este agente <ChevronRight size={16}/></span></button>)}</div></>;
  }

  function accountView() {
    if(account)return <><SectionTitle title="Tu cuenta, a tu manera" description="Identidad verificada por el servidor MyCar."/><div className="two-column"><section className="panel"><h3>Mi información</h3><p><strong>Nombre:</strong> {account.fullName}</p><p><strong>Correo:</strong> {account.email}</p><p><strong>Rol:</strong> {account.roles.map(item=>roleNames[item]).join(', ')}</p><p className="muted">La edición del perfil todavía requiere conexión con el backend. Las solicitudes de privacidad se envían desde el formulario inferior. Vehículos, citas, presupuestos, órdenes e historial ya consultan el servidor desde sus secciones.</p><button className="secondary" onClick={async()=>{try{await signOut();setAccount(null);setRole('propietario');navigate('inicio');notify('Sesión cerrada.');}catch(error){notify(error instanceof Error?error.message:'No se pudo cerrar sesión.');}}}>Cerrar sesión</button></section><ChangePassword onChanged={()=>{setAccount(null);setAuth('login');notify('Contraseña actualizada. Accede nuevamente.');}}/></div><PrivacyRequests admin={account.roles.includes('administrador')} userId={account.id}/></>;
    return <><SectionTitle title="Tu cuenta, a tu manera" description="Información personal y control de privacidad."/><div className="two-column"><section className="panel"><h3>Mi información</h3><form className="stack-form" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); setStore({ ...store, profile: { name: String(data.get('name')).trim(), email: String(data.get('email')).trim(), phone: String(data.get('phone')).trim() } }); notify('Perfil actualizado en este navegador.'); }}><label>Nombre<input name="name" required maxLength={80} defaultValue={store.profile.name}/></label><label>Correo electrónico<input name="email" required type="email" defaultValue={store.profile.email}/></label><label>Teléfono<input name="phone" type="tel" maxLength={25} defaultValue={store.profile.phone}/></label><button className="primary" type="submit">Guardar cambios</button></form></section><section className="panel privacy-panel"><ShieldCheck size={30}/><h3>Tus datos, bajo tu control</h3><p>Los cambios se guardan en este navegador. La sincronización con el taller aún no está conectada.</p><button className="secondary" onClick={() => setModal({ kind: 'privacy' })}>Privacidad y condiciones</button><button className="secondary" onClick={() => { setStore({ ...store, privacyRequests: [...store.privacyRequests, { type: 'Rectificación', date: new Date().toISOString() }] }); notify('Solicitud de rectificación registrada localmente; aún no se envía al taller.'); }}>Solicitar rectificación</button><button className="danger-text" onClick={() => { setStore({ ...store, privacyRequests: [...store.privacyRequests, { type: 'Supresión', date: new Date().toISOString() }] }); notify('Solicitud de baja registrada localmente; no se ha eliminado una cuenta real.'); }}>Registrar solicitud de baja</button>{store.privacyRequests.length > 0 && <p className="small-note">{store.privacyRequests.length} solicitud(es) local(es) registrada(s). Pendientes de envío al backend.</p>}</section></div></>;
  }

  function pageContent() {
    if (page === 'marketplace') return <Marketplace owner={Boolean(account?.roles.includes('propietario'))} signedIn={Boolean(account)} onSignIn={()=>setAuth('login')}/>;
    if (page === 'inicio' && account && role === 'propietario') return <ServerGarage role={role}/>;
    if (page === 'inicio') return role === 'propietario' ? ownerDashboard() : operationalDashboard();
    if (page === 'ia' && account) return <>{agentView()}<RagLibrary admin={account.roles.includes('administrador')}/></>;
    if (page === 'ia') return agentView();
    if (page === 'cuenta') return accountView();
    if (page === 'vehiculos' && account) return <ServerGarage role={role}/>;
    if (page === 'catalogo' && account && account.roles.includes('administrador')) return <ServerCatalog/>;
    if ((page === 'citas'||page === 'presupuestos') && account) return <ServerRequests role={role} mode={page}/>;
    if ((page === 'ordenes'||page === 'historial') && account) return <ServerWorkOrders role={role} history={page==='historial'}/>;
    if (page === 'fallos') return account ? <BugReports admin={account.roles.includes('administrador')}/> : <section className="panel"><h2>Reportar un problema</h2><p>Inicia sesión para enviar un reporte y consultar su estado de forma privada.</p><button className="primary" onClick={()=>setAuth('login')}>Acceder para reportar</button></section>;
    if (page === 'crm') return account?.roles.includes('administrador') ? <ServerCrm/> : <section className="panel"><h2>CRM del taller</h2><p>Inicia sesión con una cuenta de administrador para gestionar clientes y seguimientos.</p><button className="primary" onClick={()=>setAuth('login')}>Acceder al taller</button></section>;
    if (page === 'equipo' && account && account.roles.includes('administrador')) return <ServerTeam/>;
    if (page === 'vehiculos') return <><SectionTitle title="Tu garaje" description="Los datos que ayudan a cuidar cada kilómetro." action={<button className="primary" onClick={() => setModal({ kind: 'vehicle' })}><Plus size={18}/> Agregar vehículo</button>}/><div className="vehicle-grid">{store.vehicles.filter(v => v.ownerId === OWNER).map(v => <section className="panel garage-card" key={v.id}><div className="panel-title"><span className="license">{v.plate}</span><button className="icon-button" aria-label={`Editar ${v.make} ${v.model}`} onClick={() => setModal({ kind: 'vehicle', id: v.id })}><Pencil size={18}/></button></div><VehiclePhoto vehicle={v} compact/><h3>{v.make} {v.model}</h3><p>{v.year} · {v.km.toLocaleString('es')} km declarados</p><div className="garage-actions"><button className="secondary" onClick={() => setModal({ kind: 'km', id: v.id })}>Registrar kilometraje</button><button className="text-button" onClick={() => setModal({ kind: 'photo', id: v.id })}>Elegir fotografía</button><button className="text-button" onClick={() => { setSelectedCar(v.id); setModal({ kind: 'appointment', id: v.id }); }}>Solicitar cita</button></div><small className="subtle">VIN: {v.vin || 'No registrado · opcional'}</small></section>)}</div></>;
    if (page === 'citas') return <><SectionTitle title={role === 'administrador' ? 'Una agenda bien organizada' : 'Tu próxima visita empieza aquí'} description="Las solicitudes requieren confirmación del taller." action={role === 'propietario' && <button className="primary" onClick={() => setModal({ kind: vehicle ? 'appointment' : 'vehicle' })}><Plus size={18}/> Solicitar cita</button>}/>{jobList(jobs.filter(j => ['solicitada', 'confirmada', 'cancelada'].includes(j.stage)))}</>;
    if (page === 'presupuestos') return <><SectionTitle title="Cada servicio, con claridad" description="Revisa los trabajos propuestos antes de autorizar su ejecución."/><div className="info-banner"><CircleAlert size={18}/><span>Moneda e impuestos pendientes de configuración.</span></div>{jobList(jobs.filter(j => ['confirmada', 'presupuestada', 'aprobada', 'rechazada'].includes(j.stage)))}</>;
    if (page === 'historial') return <><SectionTitle title="Una historia de buenos cuidados" description="Consulta los servicios finalizados y su documentación."/>{jobList(completed)}</>;
    if (page === 'ordenes') return <><SectionTitle title={role === 'mecanico' ? 'Tus manos, cada detalle' : 'Cada trabajo en su lugar'} description="Del presupuesto aprobado al cierre del servicio."/>{role === 'mecanico' && <div className="kanban-grid">{(['asignada', 'en_proceso', 'lista'] as Stage[]).map(stage => <section className="kanban-column" key={stage}><div className="panel-title"><h3>{labels[stage]}</h3><span className="pill">{jobs.filter(j => j.stage === stage).length}</span></div>{jobs.filter(j => j.stage === stage).map(j => <button className="panel kanban-card" key={j.id} onClick={() => setModal({ kind: 'job', id: j.id })}><small>{j.id}</small><h3>{j.service}</h3><p>{carFor(j)?.make} {carFor(j)?.model} · {carFor(j)?.plate}</p><span className="inline-meta"><ClipboardCheck size={16}/>{j.checks.filter(Boolean).length}/{checklist.length} comprobaciones</span></button>)}{!jobs.some(j => j.stage === stage) && <p className="column-empty">Sin órdenes en este estado</p>}</section>)}</div>}{jobList(jobs.filter(j => ['aprobada', 'asignada', 'en_proceso', 'lista'].includes(j.stage)))}</>;
    if (page === 'catalogo') return <><SectionTitle title="Servicios que cuidan el camino" description="Servicios disponibles para preparar presupuestos."/><div className="info-banner"><CircleAlert size={18}/><span>La moneda está pendiente de configuración. La edición del catálogo requiere conectar la API administrativa.</span></div><div className="agent-grid">{catalog.map(s => <section className="panel service-card" key={s.id}><div className="icon-tile"><Wrench size={23}/></div><span className="eyebrow">{s.category}</span><h3>{s.name}</h3><p>{s.duration} · duración orientativa</p><strong>{amount(s.price)}</strong></section>)}</div></>;
    if (page === 'equipo') return <><SectionTitle title="Personas detrás de cada servicio" description="Roles previstos para el equipo de un único taller."/><div className="info-banner"><LockKeyhole size={18}/><span>Las cuentas de empleados y sus permisos reales se administrarán desde el backend. </span></div><div className="two-column">{[{ name: 'Administrador', role: 'Administrador', initials: 'AD', description: 'Coordina agenda, presupuestos, asignaciones y cierre.' }, { name: 'Mecánico', role: 'Mecánico', initials: 'ME', description: 'Consulta y documenta únicamente sus órdenes asignadas.' }].map(person => <section className="panel team-card" key={person.role}><span className="avatar">{person.initials}</span><h3>{person.name}</h3><span className="pill">{person.role}</span><p>{person.description}</p></section>)}</div></>;
    if (page === 'reportes') return <><SectionTitle title="Lo que cuentan tus servicios" description="Indicadores derivados de los registros locales; la sincronización está pendiente de conexión."/><div className="stats-grid"><section className="panel stat-card"><span>Servicios registrados</span><strong>{jobs.length}</strong></section><section className="panel stat-card"><span>Finalizados</span><strong>{completed.length}</strong></section><section className="panel stat-card"><span>Presupuestos pendientes</span><strong>{pending.length}</strong></section><section className="panel stat-card"><span>Valor de servicios cerrados</span><strong className="small-number">{amount(completed.reduce((sum, j) => sum + total(j.items), 0))}</strong><small>No equivale a ingresos cobrados</small></section></div><section className="panel"><h3>Distribución por estado · todos los registros locales</h3><div className="report-bars">{Object.entries(labels).map(([key, label]) => <div key={key}><span>{label}</span><div><i style={{ width: `${jobs.filter(j => j.stage === key).length / Math.max(jobs.length, 1) * 100}%` }}/></div><strong>{jobs.filter(j => j.stage === key).length}</strong></div>)}</div></section></>;
    if (page === 'integraciones') return <><SectionTitle title="Conexiones con una función clara" description="Integraciones externas protegidas y acciones locales."/><div className="integration-grid">{[{ name: 'NHTSA vPIC', desc: 'Sugerencias de marca, modelo y año mediante VIN.', status: 'Integrada en el garaje', icon: CarFront }, { name: 'Ministerio de Hacienda', desc: 'Contribuyentes y tipo de cambio oficial USD/CRC.', status: 'Disponible para administrador', icon: Landmark }, { name: 'OpenAI Responses API', desc: 'MyCar AI enruta a 9 agentes especializados, limita el tema a vehículos y puede buscar fuentes web para fallas por kilometraje.', status: 'Configura OPENAI_API_KEY', icon: Sparkles }, { name: 'WF-01 · Recordatorios', desc: 'Ejecución diaria y notificaciones sin duplicados.', status: 'n8n pendiente', icon: Bell }, { name: 'WF-02 · Nueva solicitud', desc: 'Webhook protegido para avisar al taller.', status: 'n8n pendiente', icon: CalendarDays }, { name: 'WF-03 · Servicio finalizado', desc: 'Webhook de cierre para notificar al propietario.', status: 'n8n pendiente', icon: CheckCheck }].map(x => <section className="panel integration-card" key={x.name}><x.icon size={23}/><div><h3>{x.name}</h3><p>{x.desc}</p></div><span className="pill">{x.status}</span></section>)}</div><HaciendaTools isAdmin={account?.roles.includes('administrador')===true}/><section className="panel"><div className="panel-title"><h3>Bitácora de acciones locales</h3><span className="pill">Movimientos locales</span></div>{store.logs.length ? store.logs.slice(0, 20).map((log, i) => <div className="log-row" key={i}><Clock3 size={16}/><span>{log.text}</span><small>{new Date(log.date).toLocaleTimeString('es-CR', { timeZone: 'America/Costa_Rica' })}</small></div>) : <p className="muted">Las transiciones de servicios aparecerán aquí al probar el flujo.</p>}</section></>;
    if (page === 'obd') return <ObdBeta/>;
  }

  function renderModal() {
    if (!modal) return null;
    const close = () => setModal(null);
    if (modal.kind === 'job' && activeJob) return <Modal title={`Servicio ${activeJob.id}`} onClose={close}><JobDetail job={activeJob} vehicle={carFor(activeJob)} role={role} onStage={apply} onUpdate={updateJob}/></Modal>;
    if (modal.kind === 'photo') {
      const car = store.vehicles.find(v => v.id === modal.id && v.ownerId === OWNER);
      if (!car) return null;
      return <Modal title={`Fotografías · ${car.make} ${car.model}`} onClose={close}><PhotoPicker vehicle={car} onSelect={photo => { setStore(prev => ({ ...prev, vehicles: prev.vehicles.map(v => v.id === car.id ? { ...v, photo } : v) })); close(); notify('Fotografía de referencia guardada con sus créditos.'); }}/></Modal>;
    }
    if (modal.kind === 'vehicle') {
      const existing = store.vehicles.find(v => v.id === modal.id && v.ownerId === OWNER);
      return <Modal title={existing ? 'Editar vehículo' : 'Agregar a mi garaje'} onClose={close}><p className="muted">Ingresa los datos manualmente. La consulta de VIN se conectará desde el backend.</p><form className="stack-form" onSubmit={e => {
        e.preventDefault(); const data = new FormData(e.currentTarget); const plate = String(data.get('plate')).trim().toUpperCase();
        if (store.vehicles.some(v => v.plate.toUpperCase() === plate && v.id !== existing?.id)) return notify('Esta placa ya está registrada en MyCar.');
        const km = Number(data.get('km')); const year = Number(data.get('year')); const make = String(data.get('make')).trim(); const model = String(data.get('model')).trim();
        if (!make || !model || !plate || !Number.isFinite(km) || km < 0 || year < 1900 || year > new Date().getFullYear() + 1) return notify('Revisa los datos del vehículo.');
        if (existing && km < existing.km) return notify('El kilometraje no puede ser inferior al último declarado.');
        const id = existing?.id || uid(); const v: Vehicle = { id, ownerId: OWNER, make, model, plate, km, year, vin: String(data.get('vin')).trim().toUpperCase(), photo: existing?.make === make && existing?.model === model && existing?.year === year ? existing.photo : undefined, readings: [...(existing?.readings || []), ...(existing && km === existing.km ? [] : [{ value: km, date: new Date().toISOString() }])] };
        setStore({ ...store, vehicles: existing ? store.vehicles.map(car => car.id === id ? v : car) : [...store.vehicles, v] }); setSelectedCar(id); close(); notify('Vehículo guardado en este navegador.');
      }}><div className="form-grid"><label>Marca<input name="make" required maxLength={40} defaultValue={existing?.make} placeholder="Ej. Toyota"/></label><label>Modelo<input name="model" required maxLength={40} defaultValue={existing?.model} placeholder="Ej. Corolla"/></label><label>Año<input name="year" type="number" required min={1900} max={new Date().getFullYear() + 1} defaultValue={existing?.year || 2022}/></label><label>Placa<input name="plate" required maxLength={15} defaultValue={existing?.plate} placeholder="Ej. ABC123"/></label></div><label>Kilometraje declarado<input name="km" type="number" required min={existing?.km || 0} max={9999999} step={1} defaultValue={existing?.km || 0}/></label><label>VIN opcional<input name="vin" pattern="[A-HJ-NPR-Za-hj-npr-z0-9]{17}" title="17 caracteres alfanuméricos, sin I, O ni Q" maxLength={17} defaultValue={existing?.vin} placeholder="17 caracteres"/></label><button className="primary" type="submit">Guardar vehículo</button></form></Modal>;
    }
    if (modal.kind === 'km') {
      const car = store.vehicles.find(v => v.id === modal.id && v.ownerId === OWNER);
      if (!car) return null;
      return <Modal title="Actualizar kilometraje" onClose={close}><p className="muted">{car.make} {car.model} · último registro: {car.km.toLocaleString('es')} km. Este dato es declarado, no una lectura OBD-II.</p><form className="stack-form" onSubmit={e => { e.preventDefault(); const km = Number(new FormData(e.currentTarget).get('km')); if (!Number.isInteger(km) || km < car.km) return notify('Ingresa un kilometraje igual o superior al último registro.'); setStore({ ...store, vehicles: store.vehicles.map(v => v.id === car.id ? { ...v, km, readings: [...v.readings, { value: km, date: new Date().toISOString() }] } : v) }); close(); notify('Kilometraje declarado actualizado.'); }}><label>Kilometraje actual<input name="km" type="number" min={car.km} max={9999999} step={1} defaultValue={car.km} required/></label><button className="primary" type="submit">Guardar registro</button></form><h3 className="spaced-heading">Registros declarados</h3>{car.readings.slice(-5).reverse().map((reading, i) => <div className="log-row" key={i}><Gauge size={17}/><span>{reading.value.toLocaleString('es')} km</span><small>{new Date(reading.date).toLocaleDateString('es-CR', { timeZone: 'America/Costa_Rica' })}</small></div>)}</Modal>;
    }
    if (modal.kind === 'appointment') return <Modal title="Planeemos tu próxima visita" onClose={close}><p className="muted">El taller revisará tu solicitud. La fecha y la hora todavía no están confirmadas.</p><form className="stack-form" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); const id = String(data.get('vehicle')); if (!store.vehicles.some(v => v.id === id && v.ownerId === OWNER)) return notify('Selecciona un vehículo de tu garaje.'); const date = String(data.get('date')); const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date()); if (date < today) return notify('Selecciona una fecha actual o futura.'); const service = String(data.get('service')); const job: Job = { id: `MC-${Date.now().toString().slice(-7)}`, ownerId: OWNER, vehicleId: id, service, description: String(data.get('description')).trim(), date, time: String(data.get('time')), stage: 'solicitada', items: [], mechanicId: null, checks: [false, false, false], notes: '', events: [{ date: new Date().toISOString(), text: 'Solicitud recibida' }] }; setStore({ ...store, jobs: [...store.jobs, job], logs: [{ date: new Date().toISOString(), text: `${job.id}: solicitud local creada; WF-02 no conectado` }, ...store.logs] }); close(); navigate('citas'); notify('Solicitud registrada localmente. Pendiente de confirmación del taller.'); }}><label>Tu vehículo<select name="vehicle" defaultValue={modal.id || vehicle?.id} required>{store.vehicles.filter(v => v.ownerId === OWNER).map(v => <option key={v.id} value={v.id}>{v.make} {v.model} · {v.plate}</option>)}</select></label><label>Servicio solicitado<select name="service" required>{catalog.map(s => <option key={s.id}>{s.name}</option>)}<option>Otra revisión</option></select></label><div className="form-grid"><label>Fecha preferida<input name="date" type="date" min={new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Costa_Rica' }).format(new Date())} required/></label><label>Hora preferida<input name="time" type="time" required defaultValue="09:00"/></label></div><label>¿Qué necesita tu vehículo?<textarea name="description" required minLength={5} maxLength={1500} placeholder="Cuéntanos el motivo de tu visita…"/></label><button className="primary" type="submit">Enviar solicitud</button></form></Modal>;
    if (modal.kind === 'privacy') return <Modal title="Privacidad y condiciones" onClose={close}><p className="muted">Versión {PRIVACY_VERSION}</p><div className="prose">{POLICY_CONTENT.privacy.paragraphs.map((paragraph,index)=><p key={index}>{paragraph}</p>)}</div></Modal>;
    return <Modal title="Explora MyCar" onClose={close}><div className="prose"><h3>Un mismo flujo, tres perspectivas</h3><p>Usa el selector de vista del menú superior para recorrer propietario, administrador y mecánico. Es un modo de revisión visual; no representa un inicio de sesión real.</p><h3>Prueba el recorrido completo</h3><p>Crea una cita como propietario. Confírmala y prepara el presupuesto como administrador. Apruébalo como propietario. Asígnalo como administrador y completa el trabajo como mecánico. El administrador realiza el cierre y el propietario puede consultar el historial.</p><p>Los datos se conservan en este navegador. IA, NHTSA, autenticación, SQL y n8n todavía requieren integración con el backend.</p></div></Modal>;
  }

  if (auth === 'recover') return <PasswordRecovery key={resetToken||'request'} token={resetToken} onLogin={()=>{setResetToken('');setAccount(null);setAuth('login');}} onRequestNew={()=>setResetToken('')}/>;
  if (auth === 'login') return <Login3 onEnter={async(email,password)=>{const user=await signIn(email,password);setAccount(user);setAccountLoaded(true);setRole(user.roles.includes('administrador')?'administrador':user.roles.includes('mecanico')?'mecanico':'propietario');setAuth(null);navigate(user.roles.includes('administrador')?'catalogo':user.roles.includes('propietario')?'vehiculos':'ordenes');notify(`Sesión iniciada como ${user.fullName}.`);}} onRegister={()=>setAuth('register')} onRecover={()=>setAuth('recover')} onClose={()=>setAuth(null)}/>;
  if (auth === 'register') return <OwnerRegistration onBack={()=>setAuth('login')} onCreated={()=>{setAuth('login');notify('Cuenta creada. Inicia sesión para continuar.');}}/>;
  if (!accountLoaded) return <div className="app-shell public-app"><MeshBackground/><div className="public-loading" role="status" aria-live="polite">Cargando MyCar…</div></div>;
  if (page === 'error') return <div className="app-shell public-app"><MeshBackground/><main id="main-content"><Glitchy404 onHome={()=>{history.pushState({},'', '/');setPage('inicio')}}/></main></div>;
  if (!account) return <div className="app-shell public-app"><MeshBackground/><PublicWelcome theme={theme} onThemeChange={setTheme} onLogin={()=>setAuth('login')} onRegister={()=>setAuth('register')}/></div>;

  return <div className="app-shell"><MeshBackground/>
    <div className="main-shell"><Navbar2 groups={navbarGroups} onMarketplace={()=>navigate('marketplace')} open={mobileOpen} onOpenChange={setMobileOpen} onHome={()=>navigate('inicio')} panelRef={sidebarRef} menuRef={menuButtonRef} preview={account?undefined:<VehiclePhoto vehicle={vehicle} compact/>} ctaLabel={role==='propietario'?'Solicitar cita':role==='mecanico'?'Mis órdenes':'Ver agenda'} onAction={()=>role==='propietario'?(account?navigate('vehiculos'):setModal({kind:vehicle?'appointment':'vehicle'})):navigate(role==='mecanico'?'ordenes':'citas')} actions={<div className="topbar-right"><ThemeToggle theme={theme} onChange={setTheme}/><NotificationInboxPopover notices={notices} onRead={id=>setStore(prev=>({...prev,notices:prev.notices.map(notice=>notice.id===id?{...notice,read:true}:notice)}))} onReadAll={()=>setStore(prev=>({...prev,notices:prev.notices.map(notice=>notice.ownerId===OWNER?{...notice,read:true}:notice)}))}/><button className="navbar2-access" onClick={async()=>{if(account){try{await signOut();setAccount(null);setRole('propietario');navigate('inicio');notify('Sesión cerrada.');}catch(error){notify(error instanceof Error?error.message:'No se pudo cerrar sesión.');}}else setAuth('login');}}>{account?'Salir':'Acceder'}</button></div>}/>
    <main id="main-content">{account&&<div className="info-banner"><ShieldCheck size={18}/><span>Sesión de {account.fullName} activa. {['vehiculos','citas','presupuestos','ordenes','historial','catalogo','equipo','cuenta','crm','fallos','ia','marketplace'].includes(page)||(page==='inicio'&&role==='propietario')?'Esta sección consulta los datos de tu cuenta en el servidor.':'Esta sección conserva información local; consulta las secciones del taller para ver tus registros del servidor.'}</span></div>}{pageContent()}</main><PrismSilkFooter className="mycar-silk-footer" showContent={false} name="MyCar" socials={[]} columns={[]} credit={null} preset="nocturne" height="300px" stageMinHeight="300px" grain={.35} fontFamily="var(--font-sans)"
      palette={{paperTop:'#09090b',paperLow:'#101013',glow:'#3a2100',ink:'#fafafa',muted:'#a1a1aa',line:'rgba(255,255,255,.14)',chip:'#1c1c21',heart:'#e3af35',silk:['#e3af35','#ffffff','#ffd400','#7a4e05','#d92d20'],dark:true}} /></div><CarChat open={chatOpen} onClose={() => setChatOpen(false)} triggerId="mycar-ai-trigger" preferredAgentId={chatAgentId}/><div className="ai-dock"><LiquidCollar radius={16} ringWidth={6} strength={0.95}><button type="button" id="mycar-ai-trigger" className="ai-dock-button" aria-label="Abrir chat MyCar AI" aria-expanded={chatOpen} aria-controls="mycar-chat" onClick={() => { setChatAgentId(null); setChatOpen(!chatOpen); }}><Sparkles size={20} aria-hidden="true"/><span>MyCar AI</span></button></LiquidCollar></div>{renderModal()}{toast && <div className="toast" role="status"><CircleAlert size={19}/><span>{toast}</span><button className="icon-button" aria-label="Cerrar aviso" onClick={() => setToast('')}><X size={17}/></button></div>}
  </div>;
}

function Brand() { return <div className="brand"><span><MyCarMark width={40} height={40}/></span><strong>mycar<span>.</span></strong></div>; }

function JobDetail({ job, vehicle, role, onStage, onUpdate }: { job: Job; vehicle?: Vehicle; role: Role; onStage: (id: string, next: Stage, patch?: Parameters<typeof changeStage>[4]) => void; onUpdate: (id: string, patch: Partial<Pick<Job, 'checks' | 'notes'>>) => void }) {
  const [serviceId, setServiceId] = useState(catalog.find(s => s.name === job.service)?.id || catalog[0].id);
  const [quantity, setQuantity] = useState(1);
  const [items, setItems] = useState(job.items);
  return <div className="job-detail"><div className="panel-title"><h3>{job.service}</h3><Badge stage={job.stage}/></div><div className="detail-meta"><span><CarFront size={17}/>{vehicle?.make} {vehicle?.model} · {vehicle?.plate}</span><span><CalendarDays size={17}/>{dateText(job.date)} · {job.time}</span></div><p className="detail-description">{job.description}</p>
    {job.items.length > 0 && <section className="detail-section"><h3>Presupuesto</h3>{job.items.map((i, index) => <div className="budget-line" key={index}><span>{i.name} <small>× {i.quantity}</small></span><strong>{amount(i.quantity * i.price)}</strong></div>)}<div className="budget-total"><span>Total ilustrativo</span><strong>{amount(total(job.items))}</strong></div><small className="subtle">Sin moneda ni impuestos definidos. No es una cotización comercial.</small></section>}
    {role === 'administrador' && job.stage === 'solicitada' && <div className="dialog-actions"><button className="secondary" onClick={() => onStage(job.id, 'cancelada')}>Rechazar solicitud</button><button className="primary" onClick={() => onStage(job.id, 'confirmada')}>Confirmar cita solicitada</button></div>}
    {role === 'administrador' && job.stage === 'confirmada' && <section className="detail-section"><h3>Preparar presupuesto</h3><div className="budget-editor"><label>Servicio<select value={serviceId} onChange={e => setServiceId(e.target.value)}>{catalog.map(s => <option value={s.id} key={s.id}>{s.name} · {amount(s.price)}</option>)}</select></label><label>Cantidad<input type="number" min={1} max={99} step={1} value={quantity} onChange={e => setQuantity(Number(e.target.value))}/></label><button className="secondary" disabled={!Number.isInteger(quantity) || quantity < 1 || quantity > 99} onClick={() => { const s = catalog.find(s => s.id === serviceId)!; setItems([...items, { serviceId: s.id, name: s.name, quantity, price: s.price }]); }}>Agregar partida</button></div>{items.map((i, index) => <div className="budget-line" key={index}><span>{i.name} × {i.quantity}</span><strong>{amount(i.quantity * i.price)}</strong><button className="icon-button" aria-label={`Quitar ${i.name}`} onClick={() => setItems(items.filter((_, n) => n !== index))}><X size={17}/></button></div>)}<div className="budget-total"><span>Total ilustrativo</span><strong>{amount(total(items))}</strong></div><button className="primary" disabled={!items.length} onClick={() => onStage(job.id, 'presupuestada', { items })}>Enviar presupuesto al propietario</button></section>}
    {role === 'propietario' && job.stage === 'presupuestada' && <div className="dialog-actions"><button className="secondary" onClick={() => onStage(job.id, 'rechazada')}>Rechazar presupuesto</button><button className="primary" onClick={() => onStage(job.id, 'aprobada')}><Check size={17}/> Aprobar presupuesto</button></div>}
    {role === 'administrador' && job.stage === 'aprobada' && <section className="detail-section"><h3>Asignación de trabajo</h3><p className="muted">Mecánico disponible en MyCar: Mecánico.</p><button className="primary" onClick={() => onStage(job.id, 'asignada', { mechanicId: MECHANIC })}><Wrench size={17}/> Asignar a mecánico</button></section>}
    {role === 'mecanico' && job.mechanicId === MECHANIC && job.stage === 'asignada' && <button className="primary" onClick={() => onStage(job.id, 'en_proceso')}>Comenzar servicio</button>}
    {((role === 'mecanico' && job.mechanicId === MECHANIC && job.stage === 'en_proceso') || ['lista', 'cerrada'].includes(job.stage)) && <section className="detail-section"><h3>Checklist del servicio</h3>{checklist.map((text, i) => <label className="check-label" key={text}><input type="checkbox" checked={job.checks[i]} disabled={role !== 'mecanico' || job.stage !== 'en_proceso'} onChange={e => onUpdate(job.id, { checks: job.checks.map((checked, n) => n === i ? e.target.checked : checked) })}/>{text}</label>)}<label className="spaced-heading">Observaciones del trabajo<textarea value={job.notes} readOnly={role !== 'mecanico' || job.stage !== 'en_proceso'} placeholder="Documenta los trabajos realizados y los resultados…" maxLength={2500} onChange={e => onUpdate(job.id, { notes: e.target.value })}/></label>{role === 'mecanico' && job.stage === 'en_proceso' && <button className="primary spaced-heading" onClick={() => onStage(job.id, 'lista')}>Solicitar cierre del servicio</button>}</section>}
    {role === 'administrador' && job.stage === 'lista' && <div className="detail-section"><p className="muted">Al cerrar, el servicio aparecerá en el historial y se generará una notificación local. n8n todavía no está conectado.</p><button className="primary" onClick={() => onStage(job.id, 'cerrada')}><CheckCheck size={18}/> Autorizar cierre</button></div>}
    <section className="detail-section"><h3>Seguimiento del servicio</h3><div className="timeline">{job.events.map((event, index) => <div key={index}><span/><div><strong>{event.text}</strong><small>{new Date(event.date).toLocaleString('es-CR', { timeZone: 'America/Costa_Rica' })}</small></div></div>)}</div></section>
  </div>;
}

class MyCarErrorBoundary extends React.Component<React.PropsWithChildren, {failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<div className="app-shell public-app"><MeshBackground/><main id="main-content"><Glitchy404 onHome={()=>window.location.reload()}/></main></div>:this.props.children;}
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><MyCarErrorBoundary><AnimatedCards/><App/></MyCarErrorBoundary></React.StrictMode>);
