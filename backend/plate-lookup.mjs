const clean = value => {
  if (typeof value === 'string') return value.trim().slice(0, 160) || null;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
};

export const normalizePlate = value => typeof value === 'string'
  ? value.toUpperCase().replace(/[ -]/g, '')
  : '';

const SANDBOX_PLATES = new Set(['DEMO001', 'DEMO002', 'DEMO003', 'DEMO004']);

function parsePlate(value, requestedClass) {
  const normalized = normalizePlate(value);
  const classValue = typeof requestedClass === 'string' ? requestedClass.trim().toUpperCase() : '';
  const selectedClass = classValue ? (classValue === 'PARTICULAR' ? 'PARTICULAR' : classValue) : null;
  if (selectedClass && !['PARTICULAR', 'CL', 'MOT'].includes(selectedClass)) {
    throw Object.assign(new Error('Selecciona un tipo de placa compatible: particular, carga liviana o motocicleta.'), { status: 400 });
  }
  if (SANDBOX_PLATES.has(normalized)) {
    return { normalized, lookupPlate: normalized, vehicleClass: null, sandbox: true };
  }

  let detectedClass = null;
  let lookupPlate = normalized;
  let match = normalized.match(/^CL(\d{1,6})$/);
  if (match) {
    detectedClass = 'CL';
    lookupPlate = match[1];
  }

  if (!detectedClass) {
    match = normalized.match(/^(?:MOT|M)(\d{1,6}|\d{3}[A-Z]{3})$/);
    if (match) {
      detectedClass = 'MOT';
      lookupPlate = match[1];
    }
  }

  if (!detectedClass && /^\d{3}[A-Z]{3}$/.test(normalized)) {
    detectedClass = 'MOT';
  }

  if (!detectedClass && /^[A-Z]{3}\d{3}$/.test(normalized)) {
    detectedClass = 'PARTICULAR';
  }

  if (!detectedClass && !/^\d{1,6}$/.test(normalized)) {
    throw Object.assign(new Error('Escribe una placa válida para el tipo seleccionado. Para motocicleta o carga liviana, elige su clase aunque la placa solo tenga números.'), { status: 400 });
  }

  if (detectedClass && selectedClass && detectedClass !== selectedClass) {
    const detectedLabel = detectedClass === 'MOT' ? 'motocicleta' : detectedClass === 'CL' ? 'carga liviana' : 'particular';
    throw Object.assign(new Error(`Esta placa parece ser de tipo ${detectedLabel}. Cambia el tipo seleccionado y vuelve a consultar.`), { status: 400 });
  }

  const effectiveClass = detectedClass || selectedClass || 'PARTICULAR';
  if (effectiveClass === 'CL' && !/^\d{1,6}$/.test(lookupPlate)) {
    throw Object.assign(new Error('Para carga liviana, escribe el número de placa sin el prefijo CL.'), { status: 400 });
  }
  if (effectiveClass === 'MOT' && !/^(?:\d{1,6}|\d{3}[A-Z]{3})$/.test(lookupPlate)) {
    throw Object.assign(new Error('La placa de motocicleta debe contener solo números o el formato de tres números y tres letras.'), { status: 400 });
  }
  if (effectiveClass === 'PARTICULAR' && !/^(?:[A-Z]{3}\d{3}|\d{1,6})$/.test(lookupPlate)) {
    throw Object.assign(new Error('La placa particular debe tener tres letras y tres números, o solo números.'), { status: 400 });
  }

  return {
    normalized,
    lookupPlate,
    vehicleClass: effectiveClass === 'PARTICULAR' ? null : effectiveClass,
    sandbox: false,
  };
}

const safeText = value => clean(value);
const safeAmount = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const safeWikimediaUrl = value => {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 'wikimedia.org' || url.hostname.endsWith('.wikimedia.org'))
      ? url.href.slice(0, 1000)
      : null;
  } catch {
    return null;
  }
};

function registrySection(section) {
  const sourceItems = Array.isArray(section?.items) ? section.items.slice(0, 12) : [];
  const items = sourceItems.map(item => {
    if (typeof item === 'string') return { summary: clean(item), date: null };
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const summary = [item.tipo, item.descripcion, item.observacion, item.autoridad_judicial]
      .map(clean).filter(Boolean).join(' · ').slice(0, 320) || 'Registro disponible';
    const date = clean(item.fecha || item.fecha_inclusion || item.fecha_presentacion);
    return { summary, date };
  }).filter(Boolean);

  const hasRecords = typeof section?.posee === 'boolean'
    ? section.posee
    : items.length ? true : null;
  return { hasRecords, items };
}

function providerError(status, payload) {
  const retryAfterSeconds = Number(payload?.error?.reintentar_en);
  const messages = {
    401: 'El proveedor rechazó la credencial de placas guardada en el servidor.',
    402: 'La cuenta del proveedor no tiene consultas disponibles. Revisa el saldo de la API.',
    404: 'El Registro Nacional no encontró esa placa. El proveedor puede contabilizar la consulta.',
    422: 'La placa tiene un formato no consultable por el Registro Nacional.',
    429: Number.isInteger(retryAfterSeconds) && retryAfterSeconds > 0
      ? 'El proveedor alcanzó el límite de consultas por minuto. Espera ' + retryAfterSeconds + ' segundos y vuelve a consultar; no se descontó saldo.'
      : 'El proveedor alcanzó el límite de consultas por minuto. Espera un momento y vuelve a consultar; no se descontó saldo.',
  };
  return Object.assign(new Error(messages[status] || 'El servicio registral no respondió correctamente. Intenta más tarde.'), {
    status,
    ...(status === 429 && Number.isInteger(retryAfterSeconds) && retryAfterSeconds > 0 ? { retryAfterSeconds } : {}),
  });
}

export async function lookupPlate(plate, { apiKey, vehicleClass, fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  const parsed = parsePlate(plate, vehicleClass);
  if (!apiKey) {
    throw Object.assign(new Error('La consulta de placas no está configurada. Completa la ficha manualmente.'), { status: 503 });
  }

  const query = parsed.vehicleClass ? `?clase=${encodeURIComponent(parsed.vehicleClass)}` : '';
  const url = `https://rnp.egobytes.com/api/v1/vehiculos/placa/${encodeURIComponent(parsed.lookupPlate)}${query}`;
  let response;
  let payload;
  try {
    response = await fetchImpl(url, {
      headers: { 'X-API-Key': apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
    payload = await response.json().catch(() => null);
  } catch {
    throw Object.assign(new Error('No se pudo conectar con el Registro Nacional. Reintenta o completa los datos manualmente.'), { status: 502 });
  }
  if (!response.ok) throw providerError(response.status, payload);

  const data = payload?.datos;
  const vehicle = data?.vehiculo;
  if (!data || typeof data !== 'object' || !vehicle || typeof vehicle !== 'object' || Array.isArray(vehicle)) {
    throw Object.assign(new Error('El proveedor no entregó una ficha válida. Completa los datos manualmente.'), { status: 502 });
  }

  const responsePlate = normalizePlate(vehicle.placa);
  const acceptedPlates = [parsed.normalized, parsed.lookupPlate];
  if (parsed.vehicleClass) acceptedPlates.push(`${parsed.vehicleClass}${parsed.lookupPlate}`, `${parsed.vehicleClass === 'MOT' ? 'M' : parsed.vehicleClass}${parsed.lookupPlate}`);
  // Sandbox fixtures may include the class in the returned plate (for
  // example, "MOT DEMO004") even when the demo query has no class parameter.
  // Real plate lookups keep the strict identity check below.
  const sandboxClassPrefixMatches = parsed.sandbox
    && /^(?:MOT|CL|M)/.test(responsePlate)
    && responsePlate.replace(/^(?:MOT|CL|M)/, '') === parsed.normalized;
  if (responsePlate && !acceptedPlates.includes(responsePlate) && !sandboxClassPrefixMatches) {
    throw Object.assign(new Error('La ficha recibida no coincide con la placa consultada.'), { status: 502 });
  }

  const year = Number(vehicle.ano_fabricacion);
  const dekra = data.vencimiento_dekra;
  const origin = data.origen;
  const image = data.imagen;
  const estimates = data.estimaciones;
  const ownerRecords = Array.isArray(data.propietarios)
    ? data.propietarios
    : data.propietarios && typeof data.propietarios === 'object'
      ? [data.propietarios]
      : typeof data.propietarios === 'string'
        ? [data.propietarios]
        : [];
  const currentOwnerNames = ownerRecords.slice(0, 10).map(owner =>
    typeof owner === 'string' ? clean(owner) : clean(owner?.nombre ?? owner?.nombre_completo ?? owner?.name),
  ).filter(Boolean);
  const ownerDataStatus = currentOwnerNames.length
    ? 'available'
    : ownerRecords.some(owner => owner && typeof owner === 'object' && !Array.isArray(owner)
      && (Object.hasOwn(owner, 'nombre') || Object.hasOwn(owner, 'nombre_completo') || Object.hasOwn(owner, 'name')))
      ? 'withheld'
      : payload.completitud !== 'completa'
        ? 'partial'
        : 'unavailable';

  // Fetch the Register's ownership transfers only after the vehicle lookup
  // succeeded. History is a separate billable endpoint for real plates.
  let historyPayload = null;
  let historyError = null;
  try {
    const historyResponse = await fetchImpl(`${url.replace(/\?.*$/, '')}/historial${query}`, {
      headers: { 'X-API-Key': apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
    historyPayload = await historyResponse.json().catch(() => null);
    if (!historyResponse.ok) historyError = providerError(historyResponse.status, historyPayload).message;
  } catch {
    historyError = 'No se pudo conectar con el historial del Registro. Puedes volver a consultarlo más tarde.';
  }
  const historyData = historyPayload?.datos;
  const transferRecords = Array.isArray(historyData?.traspasos) ? historyData.traspasos : [];
  const ownerHistory = transferRecords.slice(-20).reverse().map(record => {
    const owner = record?.propietario;
    const name = typeof owner === 'string' ? clean(owner) : clean(owner?.nombre ?? owner?.nombre_completo ?? owner?.name);
    if (!name) return null;
    return {
      name,
      identificationType: clean(owner?.tipo_identificacion),
      date: clean(owner?.fecha_constitucion || owner?.adquisicion?.fecha || record?.fecha),
      category: clean(record?.categoria),
      movement: clean(record?.tipo || record?.descripcion),
    };
  }).filter(Boolean);
  const historyPartial = historyPayload?.completitud === 'parcial'
    || historyPayload?.estado === 'parcial'
    || (Array.isArray(historyPayload?.secciones_ausentes) && historyPayload.secciones_ausentes.length > 0);
  const historyOwnerRedacted = transferRecords.some(record => {
    const owner = record?.propietario;
    return owner && typeof owner === 'object' && !Array.isArray(owner)
      && (Object.hasOwn(owner, 'nombre') || Object.hasOwn(owner, 'nombre_completo') || Object.hasOwn(owner, 'name'));
  }) && ownerHistory.length === 0;
  const historyDataStatus = ownerHistory.length
    ? 'available'
    : historyOwnerRedacted
      ? 'withheld'
      : historyPartial
        ? 'partial'
        : historyError
          ? 'error'
          : 'unavailable';
  const historyCharged = typeof historyPayload?.cobrada === 'boolean' ? historyPayload.cobrada : null;

  return {
    plate: parsed.normalized,
    owners: currentOwnerNames,
    ownerDataStatus,
    ownerHistory,
    historyDataStatus,
    historyError,
    historyPartial,
    historyCharged,
    historyTotalRecords: Number.isInteger(historyData?.total_traspasos) ? historyData.total_traspasos : transferRecords.length,
    historyOwnerChanges: Number.isInteger(historyData?.total_cambios_de_dueno) ? historyData.total_cambios_de_dueno : null,
    chargedQueries: Number(payload.cobrada === true) + Number(historyPayload?.cobrada === true),
    chargeStatusUnknown: typeof payload.cobrada !== 'boolean' || typeof historyCharged !== 'boolean',
    partial: payload.completitud !== 'completa',
    sandbox: parsed.sandbox || payload.sandbox === true,
    charged: typeof payload.cobrada === 'boolean' ? payload.cobrada : null,
    suggestions: {
      make: clean(vehicle.marca),
      model: clean(vehicle.estilo),
      modelYear: Number.isInteger(year) && year >= 1886 && year <= 2100 ? year : null,
    },
    vehicle: {
      plate: parsed.sandbox ? parsed.normalized : clean(vehicle.placa) || parsed.normalized,
      category: clean(vehicle.categoria),
      capacity: clean(vehicle.capacidad),
      color: clean(vehicle.color),
      currentState: clean(vehicle.estado_actual),
      fiscalValue: clean(vehicle.valor_hacienda),
      currency: clean(vehicle.moneda),
      vin: clean(vehicle.vin),
      body: clean(vehicle.carroceria),
      traction: clean(vehicle.traccion),
      usage: clean(vehicle.uso),
    },
    engine: {
      displacement: clean(data.motor?.cilindrada),
      cylinders: clean(data.motor?.cilindros),
      fuel: clean(data.motor?.combustible),
      power: clean(data.motor?.potencia),
    },
    registry: {
      liens: registrySection(data.gravamenes),
      annotations: registrySection(data.anotaciones),
      infractions: registrySection(data.infracciones),
      liftings: registrySection(data.levantamientos),
    },
    inspection: {
      month: clean(data.inspeccion_tecnica?.mes_nombre),
      note: clean(data.inspeccion_tecnica?.nota),
      dueDate: clean(dekra?.fecha),
      dueStatus: clean(dekra?.estado),
      dueNote: clean(dekra?.nota),
    },
    estimates: {
      marchamo: safeAmount(estimates?.marchamo?.total),
      transfer: safeAmount(estimates?.traspaso?.total),
      currency: clean(estimates?.marchamo?.moneda || estimates?.traspaso?.moneda) || 'CRC',
      referential: estimates?.marchamo?.referencial === true || estimates?.traspaso?.referencial === true,
    },
    image: image && safeWikimediaUrl(image.url) ? {
      url: safeWikimediaUrl(image.url),
      attribution: clean(image.atribucion),
      page: safeWikimediaUrl(image.pagina),
      license: clean(image.licencia),
    } : null,
    source: {
      name: 'Registro Nacional CR API · Egobytes',
      url: 'https://rnp.egobytes.com/docs',
      retrievedAt: new Date().toISOString(),
    },
    manualEntry: true,
  };
}

export function installPlateRoutes(app, { authenticate, apiKey, fetchImpl = fetch }) {
  const limits = new Map();
  app.post('/api/plates/lookup', authenticate, async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!req.user.roles.includes('propietario')) return res.status(403).json({ error: 'Esta consulta requiere una cuenta de propietario.' });
    if (req.get('x-mycar-request') !== 'same-origin') return res.status(403).json({ error: 'Solicitud no permitida.' });
    const now = Date.now();
    for (const [key, bucket] of limits) if (now - bucket.start >= 3600000) limits.delete(key);
    const key = req.user.id;
    const bucket = limits.get(key) || { start: now, count: 0 };
    if (bucket.count >= 10 || (!limits.has(key) && limits.size >= 1000)) {
      const retryAfterSeconds = Math.max(1, Math.ceil((3600000 - (now - bucket.start)) / 1000));
      res.set('Retry-After', String(retryAfterSeconds));
      return res.status(429).json({ error: 'MyCar permite 10 intentos de consulta por hora por cuenta. Vuelve a intentar en ' + Math.ceil(retryAfterSeconds / 60) + ' min.', retryAfterSeconds });
    }
    bucket.count++;
    limits.set(key, bucket);
    try {
      return res.json(await lookupPlate(req.body?.plate, { apiKey, vehicleClass: req.body?.vehicleClass, fetchImpl }));
    } catch (error) {
      if (error.status === 429 && Number.isInteger(error.retryAfterSeconds)) {
        res.set('Retry-After', String(error.retryAfterSeconds));
      }
      return res.status(error.status || 502).json({
        error: error.message,
        manualEntry: true,
        ...(Number.isInteger(error.retryAfterSeconds) ? { retryAfterSeconds: error.retryAfterSeconds } : {}),
      });
    }
  });
}
