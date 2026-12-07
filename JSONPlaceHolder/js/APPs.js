let listaUsuarios = [];
let usuarioActualId = null;

// Caché para no volver a pedir lo mismo si abres el mismo usuario
const cachePosts = {};
const cacheAlbums = {};

const setValor = (id, valor) => {
    const el = document.getElementById(id);
    if (!el) {
        console.warn(`No se encontró el elemento con id: "${id}"`);
        return;
    }
    el.value = valor ?? '';
};


// ---------- Utilidades ----------
const spinnerHTML = `
    <div class="text-center py-4">
        <div class="spinner-border text-dark" role="status">
            <span class="visually-hidden">Cargando...</span>
        </div>
    </div>`;

// Evita inyectar HTML desde los datos de la API
const escapar = (texto) => {
    const div = document.createElement('div');
    div.textContent = texto ?? '';
    return div.innerHTML;
};

async function pedirJSON(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
}

// ---------- 1. Usuarios ----------
async function obtenerUsuarios() {
    const botones = document.querySelectorAll('#botones-usuarios button');
    botones.forEach(b => b.disabled = true);
    try {
        listaUsuarios = await pedirJSON('https://jsonplaceholder.typicode.com/users');
        botones.forEach(b => b.disabled = false);
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
    }
}

// ---------- 2. Posts ----------
async function cargarPosts(userId) {
    const contenedor = document.getElementById('lista-posts');
    const contador = document.getElementById('count-posts');
    contenedor.innerHTML = spinnerHTML;
    contador.textContent = '…';

    try {
        if (!cachePosts[userId]) {
            cachePosts[userId] = await pedirJSON(`https://jsonplaceholder.typicode.com/users/${userId}/posts`);
        }
        const posts = cachePosts[userId];
        contador.textContent = posts.length;

        contenedor.innerHTML = posts.map(p => `
            <div class="card mb-3 border-0 shadow-sm">
                <div class="card-body">
                    <h6 class="card-title fw-bold text-capitalize">${escapar(p.title)}</h6>
                    <p class="card-text text-secondary mb-0">${escapar(p.body)}</p>
                </div>
                <div class="card-footer bg-transparent border-0 small text-muted">
                    <i class="bi bi-hash"></i>Post ${p.id}
                </div>
            </div>
        `).join('') || '<p class="text-muted text-center">Sin posts.</p>';
    } catch (error) {
        console.error('Error al obtener posts:', error);
        contador.textContent = '!';
        contenedor.innerHTML = '<div class="alert alert-danger">No se pudieron cargar los posts.</div>';
    }
}

// ---------- 3. Albums ----------
async function cargarAlbums(userId) {
    const contenedor = document.getElementById('lista-albums');
    const contador = document.getElementById('count-albums');
    contenedor.innerHTML = spinnerHTML;
    contador.textContent = '…';

    try {
        if (!cacheAlbums[userId]) {
            cacheAlbums[userId] = await pedirJSON(`https://jsonplaceholder.typicode.com/users/${userId}/albums`);
        }
        const albums = cacheAlbums[userId];
        contador.textContent = albums.length;

        contenedor.innerHTML = `
            <ul class="list-group list-group-flush">
                ${albums.map(a => `
                    <li class="list-group-item d-flex align-items-center gap-2">
                        <i class="bi bi-image text-black"></i>
                        <span class="text-capitalize">${escapar(a.title)}</span>
                        <span class="badge text-bg-light ms-auto">#${a.id}</span>
                    </li>
                `).join('')}
            </ul>` || '';

        if (!albums.length) {
            contenedor.innerHTML = '<p class="text-muted text-center">Sin albums.</p>';
        }
    } catch (error) {
        console.error('Error al obtener albums:', error);
        contador.textContent = '!';
        contenedor.innerHTML = '<div class="alert alert-danger">No se pudieron cargar los albums.</div>';
    }
}

// ---------- 4. Mostrar usuario en el modal ----------
function mostrarUsuarioEnModal(id) {
    const usuario = listaUsuarios.find(u => u.id === Number(id));
    if (!usuario) return;

    usuarioActualId = usuario.id;
    document.getElementById('modalUsuarioLabel').textContent = `Usuario #${usuario.id}`;

    // Siempre arrancar en la pestaña "Datos"
    bootstrap.Tab.getOrCreateInstance(document.getElementById('tab-datos-btn')).show();

    // Datos personales
    setValor('id', usuario.id);
    setValor('nombre', usuario.name);
    setValor('usuario', usuario.username);
    setValor('correo', usuario.email);
    setValor('telefono', usuario.phone);
    setValor('website', usuario.website);

    // Dirección
    setValor('calle', usuario.address.street);
    setValor('suite', usuario.address.suite);
    setValor('ciudad', usuario.address.city);
    setValor('zipcode', usuario.address.zipcode);
    setValor('lat', usuario.address.geo.lat);
    setValor('lng', usuario.address.geo.lng);

    // Empresa
    setValor('empresa', usuario.company.name);
    setValor('catchPhrase', usuario.company.catchPhrase);
    setValor('bs', usuario.company.bs);

    // Posts y albums (en paralelo)
    cargarPosts(usuario.id);
    cargarAlbums(usuario.id);
}

// ---------- 5. Eventos ----------
document.getElementById('botones-usuarios').addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-user-id]');
    if (boton) {
        mostrarUsuarioEnModal(boton.dataset.userId);
    }
});

document.getElementById('btnSave').addEventListener('click', () => {
    const usuario = listaUsuarios.find(u => u.id === usuarioActualId);
    if (!usuario) return;

    usuario.name = document.getElementById('nombre').value;
    usuario.username = document.getElementById('usuario').value;
    usuario.email = document.getElementById('correo').value;
    usuario.phone = document.getElementById('telefono').value;
    usuario.website = document.getElementById('website').value;

    usuario.address.street = document.getElementById('calle').value;
    usuario.address.suite = document.getElementById('suite').value;
    usuario.address.city = document.getElementById('ciudad').value;
    usuario.address.zipcode = document.getElementById('zipcode').value;
    usuario.address.geo.lat = document.getElementById('lat').value;
    usuario.address.geo.lng = document.getElementById('lng').value;

    usuario.company.name = document.getElementById('empresa').value;
    usuario.company.catchPhrase = document.getElementById('catchPhrase').value;
    usuario.company.bs = document.getElementById('bs').value;

    bootstrap.Modal.getInstance(document.getElementById('getUsuario')).hide();
    alert(`Cambios guardados para: ${usuario.name}`);
});

obtenerUsuarios();