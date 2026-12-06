let listaUsuarios = [];
let usuarioActualId = null;

// Atajo para asignar valor a un input por su id
const setValor = (id, valor) => {
    document.getElementById(id).value = valor ?? '';
};

// 1. Obtener todos los usuarios al cargar la página
async function obtenerUsuarios() {
    try {
        const response = await fetch('https://jsonplaceholder.typicode.com/users');
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        listaUsuarios = await response.json();
    } catch (error) {
        console.error('Error al obtener usuarios:', error);
    }
}

// 2. Cargar TODOS los datos del usuario en el modal
function mostrarUsuarioEnModal(id) {
    const usuario = listaUsuarios.find(u => u.id === Number(id));
    if (!usuario) return;

    usuarioActualId = usuario.id;

    document.getElementById('modalUsuarioLabel').textContent = `Usuario #${usuario.id}`;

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
}

// 3. Escuchar clics en los botones del 1 al 10
document.getElementById('botones-usuarios').addEventListener('click', (e) => {
    const boton = e.target.closest('button[data-user-id]');
    if (boton) {
        mostrarUsuarioEnModal(boton.dataset.userId);
    }
});

// 4. Guardar cambios (actualización local, no se envía a la API)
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

    // Cerrar el modal con la API de Bootstrap
    bootstrap.Modal.getInstance(document.getElementById('getUsuario')).hide();
    alert(`Cambios guardados para: ${usuario.name}`);
});

obtenerUsuarios();