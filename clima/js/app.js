const API_KEY = '982d1ac94a6d1e30f505e46b08d9cdff';
const BASE_URL = 'https://api.openweathermap.org/data/2.5';
const GEO_URL = 'https://api.openweathermap.org/geo/1.0/direct';
const CLAVE_HISTORIAL = 'climaHistorialV2';
const CLAVE_UNIDAD = 'climaUnidad';
const MAX_HISTORIAL = 6;

let consultaActual = null;
let controladorAbort = null;
let unidadActual = localStorage.getItem(CLAVE_UNIDAD) || 'metric';

const $ = (id) => document.getElementById(id);
const modalClima = () => bootstrap.Modal.getOrCreateInstance($('getClima'));

/* ---------- Utilidades ---------- */

const esc = (txt) =>
    String(txt ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const horaLocal = (ts, offset) => new Date((ts + offset) * 1000).toISOString().slice(11, 16);
const fechaLocal = (ts, offset) =>
    new Date((ts + offset) * 1000).toLocaleDateString('es-MX', {
        weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC'
    });

const DIRECCIONES = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const direccionViento = (grados) => `${DIRECCIONES[Math.round(grados / 45) % 8]} (${grados}°)`;
const duracion = (segundos) => `${Math.floor(segundos / 3600)} h ${Math.round((segundos % 3600) / 60)} min`;
const redondear = (n) => Math.round(n);

const simboloTemp = () => (unidadActual === 'metric' ? '°C' : '°F');
const formatearViento = (velocidad) =>
    unidadActual === 'metric'
        ? `${velocidad} m/s (${(velocidad * 3.6).toFixed(1)} km/h)`
        : `${velocidad} mph`;

const tarjeta = (icono, etiqueta, valor, cols = 'col-6 col-md-4') => `
    <div class="${cols}">
        <div class="bg-light rounded-3 p-3 h-100">
            <div class="small text-muted"><i class="bi bi-${icono} me-1"></i>${etiqueta}</div>
            <div class="fw-semibold">${valor}</div>
        </div>
    </div>`;

/* ---------- Unidades (°C / °F) ---------- */

function actualizarBotonesUnidad() {
    document.querySelectorAll('[data-unidad]').forEach((btn) => {
        const activo = btn.dataset.unidad === unidadActual;
        btn.classList.toggle('btn-primary', activo);
        btn.classList.toggle('btn-outline-primary', !activo);
    });
}

/* ---------- Historial (localStorage) ---------- */

function leerHistorial() {
    try {
        return JSON.parse(localStorage.getItem(CLAVE_HISTORIAL)) || [];
    } catch {
        return [];
    }
}

function guardarEnHistorial(etiqueta, params) {
    try {
        const lista = leerHistorial().filter((item) => item.etiqueta.toLowerCase() !== etiqueta.toLowerCase());
        lista.unshift({ etiqueta, params });
        localStorage.setItem(CLAVE_HISTORIAL, JSON.stringify(lista.slice(0, MAX_HISTORIAL)));
    } catch { /* sin almacenamiento disponible */ }
    pintarHistorial();
}

function pintarHistorial() {
    const lista = leerHistorial();
    $('bloqueRecientes').classList.toggle('d-none', lista.length === 0);
    $('recientes').innerHTML = lista
        .map((item, idx) => `<button type="button" class="btn btn-sm btn-light border rounded-pill" data-historial-idx="${idx}">${esc(item.etiqueta)}</button>`)
        .join('');
}

/* ---------- Llamadas a la API ---------- */

async function pedir(ruta, params, signal) {
    const qs = new URLSearchParams({ ...params, appid: API_KEY, units: unidadActual, lang: 'es' });
    const response = await fetch(`${BASE_URL}/${ruta}?${qs}`, { signal });
    if (!response.ok) {
        if (response.status === 401) throw new Error('API key inválida o aún no activada (puede tardar hasta 2 horas).');
        if (response.status === 404) throw new Error('Ciudad no encontrada. Selecciona una opción de la lista de sugerencias.');
        if (response.status === 429) throw new Error('Demasiadas consultas. Espera un minuto e inténtalo de nuevo.');
        throw new Error(`Error HTTP ${response.status}`);
    }
    return response.json();
}

/* ---------- Autocompletado de ciudades ---------- */

let timerBusqueda = null;
$('buscador').addEventListener('input', (e) => {
    clearTimeout(timerBusqueda);
    const q = e.target.value.trim();
    if (q.length < 3) {
        $('sugerencias').classList.add('d-none');
        return;
    }
    timerBusqueda = setTimeout(async () => {
        try {
            const qs = new URLSearchParams({ q, limit: 5, appid: API_KEY });
            const res = await fetch(`${GEO_URL}?${qs}`);
            if (!res.ok) return;
            const lugares = await res.json();
            if (!lugares.length) {
                $('sugerencias').classList.add('d-none');
                return;
            }
            $('sugerencias').innerHTML = lugares.map((l) => {
                const nombreLocal = l.local_names?.es || l.name;
                const detalle = [l.state, l.country].filter(Boolean).join(', ');
                return `
                    <button type="button" class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                        data-lat="${l.lat}" data-lon="${l.lon}" data-etiqueta="${esc(`${nombreLocal}, ${l.country}`)}">
                        <span><strong>${esc(nombreLocal)}</strong> <small class="text-muted">${esc(detalle)}</small></span>
                        <i class="bi bi-arrow-return-left text-muted small"></i>
                    </button>`;
            }).join('');
            $('sugerencias').classList.remove('d-none');
        } catch { /* ignorar fallos silenciosos de sugerencias */ }
    }, 300);
});

document.addEventListener('click', (e) => {
    if (!e.target.closest('#formBuscar')) {
        $('sugerencias').classList.add('d-none');
    }
});

/* ---------- Pintar resultados ---------- */

function pintarActual(c) {
    const off = c.timezone;
    const w = c.weather[0];
    const uTemp = simboloTemp();

    $('modalClimaLabel').textContent = `Clima en ${c.name}`;
    $('icono').src = `https://openweathermap.org/img/wn/${w.icon}@2x.png`;
    $('icono').alt = w.description;
    $('tempGrande').textContent = `${redondear(c.main.temp)}${uTemp}`;
    $('descripcionGrande').textContent = w.description;
    $('subtitulo').textContent = `${c.name}, ${c.sys.country ?? ''} · ${fechaLocal(c.dt, off)} · ${horaLocal(c.dt, off)} hora local`;

    $('gridActual').innerHTML = [
        tarjeta('thermometer-half', 'Temperatura', `${c.main.temp} ${uTemp}`),
        tarjeta('person', 'Sensación térmica', `${c.main.feels_like} ${uTemp}`),
        tarjeta('droplet-half', 'Humedad', `${c.main.humidity} %`),
        tarjeta('thermometer-low', 'Mínima', `${c.main.temp_min} ${uTemp}`),
        tarjeta('thermometer-high', 'Máxima', `${c.main.temp_max} ${uTemp}`),
        tarjeta('cloud', 'Nubosidad', `${c.clouds.all} %`),
        tarjeta('geo-alt', 'Ciudad', esc(c.name)),
        tarjeta('flag', 'País', esc(c.sys.country ?? '—')),
        tarjeta('clock', 'Zona horaria', `UTC${off >= 0 ? '+' : '-'}${Math.abs(off / 3600)}`),
        tarjeta('pin-map', 'Latitud', c.coord.lat),
        tarjeta('pin-map-fill', 'Longitud', c.coord.lon),
        tarjeta('tag', 'Condición', esc(w.main))
    ].join('');

    const lluvia = c.rain?.['1h'] ?? 0;
    const nieve = c.snow?.['1h'] ?? 0;

    $('gridDetalles').innerHTML = [
        tarjeta('speedometer2', 'Presión', `${c.main.pressure} hPa`),
        tarjeta('water', 'Presión nivel del mar', `${c.main.sea_level ?? c.main.pressure} hPa`),
        tarjeta('globe', 'Presión a nivel del suelo', `${c.main.grnd_level ?? '—'} hPa`),
        tarjeta('wind', 'Viento', formatearViento(c.wind.speed)),
        tarjeta('compass', 'Dirección del viento', c.wind.deg != null ? direccionViento(c.wind.deg) : '—'),
        tarjeta('tornado', 'Ráfagas', c.wind.gust != null ? formatearViento(c.wind.gust) : '—'),
        tarjeta('eye', 'Visibilidad', `${(c.visibility / 1000).toFixed(1)} km`),
        tarjeta('cloud-rain', 'Lluvia (última hora)', `${lluvia} mm`),
        tarjeta('snow', 'Nieve (última hora)', `${nieve} mm`),
        tarjeta('sunrise', 'Amanecer', horaLocal(c.sys.sunrise, off)),
        tarjeta('sunset', 'Atardecer', horaLocal(c.sys.sunset, off)),
        tarjeta('hourglass-split', 'Duración del día', duracion(c.sys.sunset - c.sys.sunrise))
    ].join('');
}

const AQI = [
    null,
    { texto: 'Buena', clase: 'bg-success' },
    { texto: 'Aceptable', clase: 'bg-info text-dark' },
    { texto: 'Moderada', clase: 'bg-warning text-dark' },
    { texto: 'Mala', clase: 'bg-danger' },
    { texto: 'Muy mala', clase: 'bg-dark' }
];

function pintarAire(aire) {
    if (!aire) {
        $('aireResumen').innerHTML = '<div class="alert alert-secondary mb-0">No hay datos de calidad del aire para esta ubicación.</div>';
        $('gridAire').innerHTML = '';
        return;
    }
    const nivel = AQI[aire.main.aqi];
    $('aireResumen').innerHTML = `
        <div class="d-flex align-items-center gap-3">
            <span class="badge ${nivel.clase} fs-5 px-3 py-2">${aire.main.aqi} / 5</span>
            <div>
                <div class="fw-bold">Calidad del aire: ${nivel.texto}</div>
                <div class="small text-muted">Índice AQI de OpenWeather (1 = buena, 5 = muy mala)</div>
            </div>
        </div>`;

    const c = aire.components;
    $('gridAire').innerHTML = [
        tarjeta('dot', 'PM2.5', `${c.pm2_5} µg/m³`),
        tarjeta('dot', 'PM10', `${c.pm10} µg/m³`),
        tarjeta('dot', 'Ozono (O₃)', `${c.o3} µg/m³`),
        tarjeta('dot', 'Dióxido de nitrógeno (NO₂)', `${c.no2} µg/m³`),
        tarjeta('dot', 'Dióxido de azufre (SO₂)', `${c.so2} µg/m³`),
        tarjeta('dot', 'Monóxido de carbono (CO)', `${c.co} µg/m³`)
    ].join('');
}

function pintarPronostico(pron) {
    if (!pron) {
        $('listaHoras').innerHTML = '';
        $('listaPronostico').innerHTML = '<li class="list-group-item text-muted">No se pudo cargar el pronóstico.</li>';
        return;
    }
    const off = pron.city.timezone;

    // 1. Próximas 24 horas (8 bloques de 3h)
    $('listaHoras').innerHTML = pron.list.slice(0, 8).map((p) => `
        <div class="bg-light rounded-3 p-2 text-center flex-shrink-0" style="min-width: 82px;">
            <div class="small text-muted">${horaLocal(p.dt, off)}</div>
            <img src="https://openweathermap.org/img/wn/${p.weather[0].icon}.png" alt="" width="40" height="40">
            <div class="fw-bold">${redondear(p.main.temp)}°</div>
            <div class="small text-primary"><i class="bi bi-droplet"></i>${Math.round((p.pop ?? 0) * 100)}%</div>
        </div>
    `).join('');

    // 2. Resumen diario (5 días)
    const dias = new Map();
    pron.list.forEach((p) => {
        const local = new Date((p.dt + off) * 1000);
        const clave = local.toISOString().slice(0, 10);
        const hora = local.getUTCHours();
        if (!dias.has(clave)) dias.set(clave, { min: Infinity, max: -Infinity, pop: 0, icono: p.weather[0].icon, desc: p.weather[0].description, distancia: 99 });
        const d = dias.get(clave);
        d.min = Math.min(d.min, p.main.temp_min);
        d.max = Math.max(d.max, p.main.temp_max);
        d.pop = Math.max(d.pop, p.pop ?? 0);
        if (Math.abs(hora - 12) < d.distancia) {
            d.distancia = Math.abs(hora - 12);
            d.icono = p.weather[0].icon.replace('n', 'd');
            d.desc = p.weather[0].description;
        }
    });

    $('listaPronostico').innerHTML = [...dias.entries()].slice(0, 5).map(([fecha, d]) => {
        const nombre = new Date(`${fecha}T12:00:00Z`).toLocaleDateString('es-MX', {
            weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC'
        });
        return `
        <li class="list-group-item d-flex align-items-center justify-content-between px-0">
            <div class="d-flex align-items-center">
                <img src="https://openweathermap.org/img/wn/${d.icono}.png" alt="${esc(d.desc)}" width="50" height="50">
                <div>
                    <div class="fw-semibold text-capitalize">${nombre}</div>
                    <div class="small text-muted text-capitalize">${esc(d.desc)}</div>
                </div>
            </div>
            <div class="text-end">
                <div class="fw-semibold">${redondear(d.max)}° <span class="text-muted fw-normal">/ ${redondear(d.min)}°</span></div>
                <div class="small text-primary"><i class="bi bi-droplet me-1"></i>${Math.round(d.pop * 100)} %</div>
            </div>
        </li>`;
    }).join('');
}

/* ---------- Flujo principal ---------- */

async function cargarClima(params, etiquetaOpcional = null) {
    // Cancela cualquier petición anterior si el usuario hace clic rápido
    if (controladorAbort) controladorAbort.abort();
    controladorAbort = new AbortController();
    const { signal } = controladorAbort;

    consultaActual = params;
    $('sugerencias').classList.add('d-none');
    modalClima().show();

    $('cargando').classList.remove('d-none');
    $('contenido').classList.add('d-none');
    $('error').classList.add('d-none');
    $('modalClimaLabel').textContent = 'Clima';

    try {
        const clima = await pedir('weather', params, signal);
        const coords = { lat: clima.coord.lat, lon: clima.coord.lon };

        const [aire, pron] = await Promise.allSettled([
            pedir('air_pollution', coords, signal),
            pedir('forecast', coords, signal)
        ]);

        pintarActual(clima);
        pintarAire(aire.status === 'fulfilled' ? aire.value.list[0] : null);
        pintarPronostico(pron.status === 'fulfilled' ? pron.value : null);

        bootstrap.Tab.getOrCreateInstance(document.querySelector('#tabsClima button')).show();
        $('contenido').classList.remove('d-none');

        const etiqueta = etiquetaOpcional || `${clima.name}${clima.sys.country ? `, ${clima.sys.country}` : ''}`;
        guardarEnHistorial(etiqueta, coords);
    } catch (error) {
        if (error.name === 'AbortError') return;
        console.error('Error al obtener clima:', error);
        $('error').textContent = error.message;
        $('error').classList.remove('d-none');
    } finally {
        $('cargando').classList.add('d-none');
    }
}

/* ---------- Eventos ---------- */

$('formBuscar').addEventListener('submit', (e) => {
    e.preventDefault();
    const texto = $('buscador').value.trim();
    if (!texto) {
        $('buscador').focus();
        return;
    }
    cargarClima({ q: texto });
});

$('sugerencias').addEventListener('click', (e) => {
    const item = e.target.closest('[data-lat]');
    if (!item) return;
    $('buscador').value = item.dataset.etiqueta;
    cargarClima({ lat: item.dataset.lat, lon: item.dataset.lon }, item.dataset.etiqueta);
});

document.addEventListener('click', (e) => {
    const botonCiudad = e.target.closest('button[data-ciudad]');
    if (botonCiudad) cargarClima({ q: botonCiudad.dataset.ciudad });

    const botonHist = e.target.closest('button[data-historial-idx]');
    if (botonHist) {
        const item = leerHistorial()[Number(botonHist.dataset.historialIdx)];
        if (item) cargarClima(item.params, item.etiqueta);
    }

    const botonUnidad = e.target.closest('button[data-unidad]');
    if (botonUnidad && botonUnidad.dataset.unidad !== unidadActual) {
        unidadActual = botonUnidad.dataset.unidad;
        localStorage.setItem(CLAVE_UNIDAD, unidadActual);
        actualizarBotonesUnidad();
        if (consultaActual && $('getClima').classList.contains('show')) {
            cargarClima(consultaActual);
        }
    }
});

$('btnLimpiarHistorial').addEventListener('click', () => {
    localStorage.removeItem(CLAVE_HISTORIAL);
    pintarHistorial();
});

$('btnUbicacion').addEventListener('click', () => {
    if (!navigator.geolocation) {
        alert('Tu navegador no permite obtener la ubicación.');
        return;
    }
    const btn = $('btnUbicacion');
    btn.disabled = true;
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            btn.disabled = false;
            cargarClima({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        },
        () => {
            btn.disabled = false;
            alert('No se pudo obtener tu ubicación. Revisa los permisos del navegador.');
        }
    );
});

$('btnActualizar').addEventListener('click', () => {
    if (consultaActual) cargarClima(consultaActual);
});

actualizarBotonesUnidad();
pintarHistorial();