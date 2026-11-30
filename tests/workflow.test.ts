import test from 'node:test';
import assert from 'node:assert/strict';
import { changeStage, MECHANIC, seed, total, transition, visibleJobs } from '../frontend/src/domain.ts';

test('un servicio requiere aprobación antes de asignarse', () => {
  const job = seed().jobs.find(j => j.stage === 'confirmada')!;
  assert.throws(() => transition({ ...job, mechanicId: MECHANIC }, 'asignada', 'administrador'), /no está permitida/);
});

test('el propietario no puede aprobar presupuestos ajenos', () => {
  const job = seed().jobs.find(j => j.stage === 'presupuestada')!;
  assert.throws(() => transition({ ...job, ownerId: 'another-owner' }, 'aprobada', 'propietario'), /no te pertenece/);
});

test('el administrador no puede aprobar por el propietario', () => {
  const job = seed().jobs.find(j => j.stage === 'presupuestada')!;
  assert.throws(() => transition(job, 'aprobada', 'administrador'), /no está permitida/);
});

test('se rechazan presupuestos vacíos y cantidades inválidas', () => {
  const job = seed().jobs.find(j => j.stage === 'confirmada')!;
  assert.throws(() => transition(job, 'presupuestada', 'administrador'), /partida válida/);
  assert.throws(() => transition({ ...job, items: [{ serviceId: 'x', name: 'Prueba', quantity: -1, price: 10 }] }, 'presupuestada', 'administrador'), /partida válida/);
});

test('un mecánico no puede iniciar una orden ajena', () => {
  const job = seed().jobs.find(j => j.stage === 'asignada')!;
  assert.throws(() => transition({ ...job, mechanicId: 'another-mechanic' }, 'en_proceso', 'mecanico'), /no está asignada/);
});

test('la finalización requiere checklist y observaciones', () => {
  let job = transition(seed().jobs.find(j => j.stage === 'asignada')!, 'en_proceso', 'mecanico');
  assert.throws(() => transition(job, 'lista', 'mecanico'), /checklist/);
  job = { ...job, checks: [true, true, true] };
  assert.throws(() => transition(job, 'lista', 'mecanico'), /observaciones/);
  assert.equal(transition({ ...job, notes: 'Trabajo realizado y revisión final registrada.' }, 'lista', 'mecanico').stage, 'lista');
});

test('el flujo completo conserva el historial y evita un cierre duplicado', () => {
  let state = seed();
  const id = state.jobs.find(j => j.stage === 'confirmada')!.id;
  state = changeStage(state, id, 'presupuestada', 'administrador', { items: [{ serviceId: 'oil', name: 'Aceite', quantity: 1, price: 50 }] });
  state = changeStage(state, id, 'aprobada', 'propietario');
  state = changeStage(state, id, 'asignada', 'administrador', { mechanicId: MECHANIC });
  state = changeStage(state, id, 'en_proceso', 'mecanico');
  state = { ...state, jobs: state.jobs.map(j => j.id === id ? { ...j, checks: [true, true, true], notes: 'Trabajo finalizado.' } : j) };
  state = changeStage(state, id, 'lista', 'mecanico');
  state = changeStage(state, id, 'cerrada', 'administrador');
  assert.equal(state.jobs.filter(j => j.id === id && j.stage === 'cerrada').length, 1);
  assert.equal(state.notices.filter(n => n.id === `closed-${id}`).length, 1);
  assert.equal(state.jobs.find(j => j.id === id)!.events.length, 7);
  assert.throws(() => changeStage(state, id, 'cerrada', 'administrador'), /no está permitida/);
  assert.equal(state.notices.filter(n => n.id === `closed-${id}`).length, 1);
});

test('cada rol recibe solamente los servicios previstos por el filtro local', () => {
  const state = seed();
  state.jobs.push({ ...state.jobs[0], id: 'private', ownerId: 'another-owner', mechanicId: 'another-mechanic' });
  assert.equal(visibleJobs(state, 'propietario').some(j => j.id === 'private'), false);
  assert.equal(visibleJobs(state, 'mecanico').some(j => j.id === 'private'), false);
  assert.equal(visibleJobs(state, 'administrador').some(j => j.id === 'private'), true);
});

test('un presupuesto rechazado no habilita una asignación', () => {
  const rejected = transition(seed().jobs.find(j => j.stage === 'presupuestada')!, 'rechazada', 'propietario');
  assert.throws(() => transition({ ...rejected, mechanicId: MECHANIC }, 'asignada', 'administrador'), /no está permitida/);
});

test('el total suma las cantidades y redondea a dos decimales', () => {
  assert.equal(total([{ serviceId: 'a', name: 'A', quantity: 3, price: 0.1 }, { serviceId: 'b', name: 'B', quantity: 1, price: 0.2 }]), 0.5);
});
