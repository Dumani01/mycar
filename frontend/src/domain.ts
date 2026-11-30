import type {VehiclePhoto} from './photos';
export type Role = 'propietario' | 'mecanico' | 'administrador';
export type Stage = 'solicitada' | 'confirmada' | 'presupuestada' | 'aprobada' | 'rechazada' | 'asignada' | 'en_proceso' | 'lista' | 'cerrada' | 'cancelada';
export type Vehicle = { id: string; ownerId: string; make: string; model: string; year: number; plate: string; km: number; vin: string; photo?: VehiclePhoto; readings: { value: number; date: string }[] };
export type Item = { serviceId: string; name: string; quantity: number; price: number };
export type Job = { id: string; ownerId: string; vehicleId: string; service: string; description: string; date: string; time: string; stage: Stage; items: Item[]; mechanicId: string | null; checks: boolean[]; notes: string; events: { date: string; text: string }[] };
export type Notice = { id: string; ownerId: string; text: string; read: boolean };
export type Store = { version: 1; vehicles: Vehicle[]; jobs: Job[]; notices: Notice[]; profile: { name: string; email: string; phone: string }; privacyRequests: { type: string; date: string }[]; logs: { date: string; text: string }[] };
export const OWNER = 'demo-owner';
export const MECHANIC = 'demo-mechanic';
export const labels: Record<Stage, string> = { solicitada: 'Por confirmar', confirmada: 'Cita confirmada', presupuestada: 'Por aprobar', aprobada: 'Aprobada', rechazada: 'Presupuesto rechazado', asignada: 'Asignada', en_proceso: 'En servicio', lista: 'Lista para cierre', cerrada: 'Finalizada', cancelada: 'Cancelada' };
export const checklist = ['Inspección inicial documentada', 'Trabajo presupuestado realizado', 'Revisión final completada'];
export const catalog = [
  { id: 'oil', name: 'Cambio de aceite y filtro', price: 50, duration: '60 min', category: 'Mantenimiento' },
  { id: 'review', name: 'Revisión preventiva', price: 35, duration: '45 min', category: 'Inspección' },
  { id: 'brakes', name: 'Inspección de frenos', price: 30, duration: '45 min', category: 'Seguridad' },
  { id: 'tires', name: 'Rotación de llantas', price: 25, duration: '30 min', category: 'Mantenimiento' },
];
// Valores de catálogo exclusivamente ilustrativos, sin moneda ni impuestos definidos.
export const amount = (n: number) => `${new Intl.NumberFormat('es', { maximumFractionDigits: 2 }).format(n)} u.`;
export const total = (items: Item[]) => Math.round(items.reduce((sum, item) => sum + item.quantity * item.price, 0) * 100) / 100;
export function visibleJobs(store: Store, role: Role) {
  return store.jobs.filter(j => role === 'administrador' || (role === 'propietario' ? j.ownerId === OWNER : j.mechanicId === MECHANIC));
}
export function seed(): Store {
  return {
    version: 1,
    profile: { name: 'Dumani', email: 'dumani@example.com', phone: '' }, privacyRequests: [], logs: [],
    vehicles: [{ id: 'car-1', ownerId: OWNER, make: 'Toyota', model: 'Corolla', year: 2022, plate: 'MYCAR-01', km: 42850, vin: '', readings: [{ value: 42850, date: '2026-11-26T12:00:00Z' }] }],
    jobs: [
      { id: 'MC-1003', ownerId: OWNER, vehicleId: 'car-1', service: 'Cambio de aceite y filtro', description: 'Mantenimiento preventivo solicitado.', date: '2026-12-03', time: '09:00', stage: 'confirmada', items: [], mechanicId: null, checks: [false, false, false], notes: '', events: [{ date: '2026-11-26T12:00:00Z', text: 'Cita confirmada por el taller' }] },
      { id: 'MC-1002', ownerId: OWNER, vehicleId: 'car-1', service: 'Inspección de frenos', description: 'Revisar ruido al frenar.', date: '2026-11-25', time: '10:30', stage: 'presupuestada', items: [{ serviceId: 'brakes', name: 'Inspección de frenos', quantity: 1, price: 30 }], mechanicId: null, checks: [false, false, false], notes: '', events: [{ date: '2026-11-25T12:00:00Z', text: 'Presupuesto enviado' }] },
      { id: 'MC-1001', ownerId: OWNER, vehicleId: 'car-1', service: 'Revisión preventiva', description: 'Revisión general.', date: '2026-10-12', time: '08:00', stage: 'cerrada', items: [{ serviceId: 'review', name: 'Revisión preventiva', quantity: 1, price: 35 }], mechanicId: MECHANIC, checks: [true, true, true], notes: 'Revisión general documentada.', events: [{ date: '2026-10-12T12:00:00Z', text: 'Servicio finalizado' }] },
      { id: 'MC-1004', ownerId: OWNER, vehicleId: 'car-1', service: 'Rotación de llantas', description: 'Servicio asignado.', date: '2026-11-26', time: '14:00', stage: 'asignada', items: [{ serviceId: 'tires', name: 'Rotación de llantas', quantity: 1, price: 25 }], mechanicId: MECHANIC, checks: [false, false, false], notes: '', events: [{ date: '2026-11-26T12:00:00Z', text: 'Orden asignada' }] },
    ],
    notices: [{ id: 'notice-1', ownerId: OWNER, text: 'Tienes un presupuesto pendiente de revisar.', read: false }],
  };
}
export function load(): Store {
  try { const saved = JSON.parse(localStorage.getItem('mycar-demo-v1') || 'null'); if (saved?.version === 1 && Array.isArray(saved.jobs) && Array.isArray(saved.vehicles) && Array.isArray(saved.notices) && Array.isArray(saved.logs) && Array.isArray(saved.privacyRequests) && saved.profile) { if (saved.profile.name === 'Alex' && saved.profile.email === 'alex@example.com') saved.profile = { ...saved.profile, name: 'Dumani', email: 'dumani@example.com' }; saved.vehicles=saved.vehicles.map((vehicle:Vehicle)=>({...vehicle,plate:vehicle.plate==='DEMO-01'?'MYCAR-01':vehicle.plate})); saved.jobs=saved.jobs.map((job:Job)=>({...job,events:job.events.map(event=>({...event,text:event.text.replace(/ · ejemplo| · demostración local/g,'')}))})); return saved; } } catch { /* almacenamiento no disponible o corrupto */ }
  return seed();
}
export const uid = () => crypto.randomUUID();
const allowed: Partial<Record<Stage, { next: Stage; role: Role }[]>> = {
  solicitada: [{ next: 'confirmada', role: 'administrador' }, { next: 'cancelada', role: 'administrador' }],
  confirmada: [{ next: 'presupuestada', role: 'administrador' }, { next: 'cancelada', role: 'administrador' }],
  presupuestada: [{ next: 'aprobada', role: 'propietario' }, { next: 'rechazada', role: 'propietario' }],
  aprobada: [{ next: 'asignada', role: 'administrador' }],
  asignada: [{ next: 'en_proceso', role: 'mecanico' }],
  en_proceso: [{ next: 'lista', role: 'mecanico' }],
  lista: [{ next: 'cerrada', role: 'administrador' }],
};
// Guardas del prototipo. Deben reproducirse y comprobarse en la futura API.
export function transition(job: Job, next: Stage, role: Role, now = new Date().toISOString()): Job {
  if (!allowed[job.stage]?.some(rule => rule.next === next && rule.role === role)) throw new Error('Esta transición no está permitida para tu rol.');
  if (role === 'propietario' && job.ownerId !== OWNER) throw new Error('Este presupuesto no te pertenece.');
  if (role === 'mecanico' && job.mechanicId !== MECHANIC) throw new Error('Esta orden no está asignada a tu cuenta.');
  if (next === 'presupuestada' && (!job.items.length || job.items.some(i => !Number.isFinite(i.price) || i.price < 0 || !Number.isFinite(i.quantity) || i.quantity <= 0))) throw new Error('Agrega al menos una partida válida.');
  if (next === 'asignada' && !job.mechanicId) throw new Error('Selecciona un mecánico.');
  if (next === 'lista' && (job.checks.length !== checklist.length || !job.checks.every(Boolean) || !job.notes.trim())) throw new Error('Completa el checklist y las observaciones antes de finalizar.');
  return { ...job, stage: next, events: [...job.events, { date: now, text: labels[next] }] };
}
export function changeStage(store: Store, id: string, next: Stage, role: Role, patch: Partial<Pick<Job, 'items' | 'mechanicId'>> = {}): Store {
  const job = store.jobs.find(j => j.id === id);
  if (!job) throw new Error('No se encontró la orden.');
  const updated = transition({ ...job, ...patch }, next, role);
  const notices = [...store.notices];
  if (next === 'cerrada') notices.unshift({ id: `closed-${id}`, ownerId: job.ownerId, text: `Tu servicio ${job.service} ha finalizado. Consulta el historial.`, read: false });
  return { ...store, jobs: store.jobs.map(j => j.id === id ? updated : j), notices, logs: [{ date: new Date().toISOString(), text: `${id}: ${labels[next]} · ${role} · acción local` }, ...store.logs] };
}
