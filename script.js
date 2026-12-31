const { jsPDF } = window.jspdf;
let pdfDoc = null;

// Array para almacenar pagos extraordinarios
let pagosExtraordinarios = [];
let pagoExtraordinarioIdCounter = 0;

// ============================================
// SISTEMA DE NOTIFICACIONES (TOAST)
// ============================================
function mostrarNotificacion(mensaje, tipo = 'info', duracion = 4000) {
    const contenedor = document.getElementById('contenedor-notificaciones') || crearContenedorNotificaciones();
    
    const toast = document.createElement('div');
    toast.className = `notificacion notificacion-${tipo}`;
    toast.innerHTML = `
        <div class="notificacion-icono">
            ${getIconoNotificacion(tipo)}
        </div>
        <div class="notificacion-mensaje">${mensaje}</div>
        <button class="notificacion-cerrar" onclick="this.parentElement.remove()">
            <svg width="18" height="18" fill="currentColor" viewBox="0 0 24 24"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
        </button>
    `;
    
    contenedor.appendChild(toast);
    
    // Animación de entrada
    requestAnimationFrame(() => {
        toast.classList.add('mostrar');
    });
    
    // Auto-cerrar
    const timeout = setTimeout(() => {
        cerrarNotificacion(toast);
    }, duracion);
    
    // Guardar timeout para poder cancelarlo si se cierra manualmente
    toast.dataset.timeout = timeout;
    
    return toast;
}

function cerrarNotificacion(toast) {
    toast.classList.add('salir');
    setTimeout(() => toast.remove(), 350);
}

function crearContenedorNotificaciones() {
    const contenedor = document.createElement('div');
    contenedor.id = 'contenedor-notificaciones';
    contenedor.className = 'contenedor-notificaciones';
    document.body.appendChild(contenedor);
    return contenedor;
}

function getIconoNotificacion(tipo) {
    const iconos = {
        exito: '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41L9 16.17z"/></svg>',
        error: '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>',
        advertencia: '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M1 21h22L12 2 1 21zm12-3h-2v-2h2v2zm0-4h-2v-4h2v4z"/></svg>',
        info: '<svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v6z"/></svg>'
    };
    return iconos[tipo] || iconos.info;
}

// ============================================
// NAVEGACIÓN ENTRE PANTALLAS
// ============================================

// Mostrar formulario específico y ocultar pantalla de inicio
function mostrarFormulario(tipo) {
    // Ocultar pantalla de inicio
    document.getElementById('pantalla-inicio').style.display = 'none';
    
    // Ocultar todos los formularios
    document.querySelectorAll('.pantalla-formulario').forEach(p => {
        p.style.display = 'none';
    });
    
    // Mostrar el formulario seleccionado
    const pantallaId = 'pantalla-' + tipo;
    const pantalla = document.getElementById(pantallaId);
    if (pantalla) {
        pantalla.style.display = 'block';
    }
    
    // Scroll al top
    window.scrollTo({ top: 0, behavior: 'smooth' });
    
    // Si es el formulario de préstamo, reinicializar cálculos
    if (tipo === 'prestamo-santorini') {
        setTimeout(() => {
            actualizarCalculos();
        }, 100);
    }
}

// Volver a la pantalla de inicio
function volverInicio() {
    // Ocultar todos los formularios
    document.querySelectorAll('.pantalla-formulario').forEach(p => {
        p.style.display = 'none';
    });
    
    // Mostrar pantalla de inicio
    document.getElementById('pantalla-inicio').style.display = 'flex';
    
    // Scroll al top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Inicializar: mostrar pantalla de login al cargar
document.addEventListener('DOMContentLoaded', function() {
    // Verificar si hay sesión guardada
    const sesionGuardada = localStorage.getItem('sesionUsuario');
    if (sesionGuardada) {
        try {
            const usuario = JSON.parse(sesionGuardada);
            // Verificar que la sesión no sea muy antigua (24 horas)
            const ahora = Date.now();
            if (ahora - usuario.timestamp < 24 * 60 * 60 * 1000) {
                iniciarSesion(usuario);
                return;
            }
        } catch (e) {
            localStorage.removeItem('sesionUsuario');
        }
    }
    
    // Mostrar pantalla de login
    document.getElementById('pantalla-login').style.display = 'flex';
    document.getElementById('topbar').style.display = 'none';
    document.getElementById('pantalla-inicio').style.display = 'none';
    document.querySelectorAll('.pantalla-formulario').forEach(p => p.style.display = 'none');
    
    // Focus en el input
    setTimeout(() => {
        document.getElementById('login-cedula').focus();
    }, 100);
});

// ============================================
// LOGIN SIMPLE - VALIDACIÓN POR DOCUMENTO
// ============================================

// Validar login: buscar documento en Firebase
async function validarLogin() {
    const cedulaInput = document.getElementById('login-cedula');
    let cedula = cedulaInput.value.trim();
    const errorDiv = document.getElementById('login-error');
    const btnLogin = document.getElementById('btn-login');
    const btnTexto = btnLogin.querySelector('.btn-login-texto');
    const btnCargando = btnLogin.querySelector('.btn-login-cargando');
    
    // Limpiar error previo
    errorDiv.style.display = 'none';
    errorDiv.textContent = '';
    
    if (!cedula) {
        mostrarErrorLogin('Por favor ingrese su número de documento');
        cedulaInput.focus();
        return;
    }
    
    // Solo números
    if (!/^\d+$/.test(cedula)) {
        mostrarErrorLogin('El documento debe contener solo números');
        cedulaInput.focus();
        return;
    }
    
    // Formatear cédula con puntos de miles para buscar en Firebase
    // (ya que en la BD están guardados con formato: 1.067.958.612)
    const cedulaFormateada = formatNumber(cedula);
    
    // Mostrar estado de carga
    btnLogin.disabled = true;
    btnTexto.style.display = 'none';
    btnCargando.style.display = 'inline-flex';
    
    try {
        // Buscar en Firebase colección 'usuarios' con cédula formateada
        const docRef = db.collection('usuarios').doc(cedulaFormateada);
        const docSnap = await docRef.get();
        
        if (docSnap.exists) {
            const usuarioData = docSnap.data();
            const usuario = {
                cedula: cedulaFormateada,
                nombre: usuarioData.nombre || 'Usuario',
                email: usuarioData.email || '',
                timestamp: Date.now()
            };
            
            // Guardar sesión e iniciar
            localStorage.setItem('sesionUsuario', JSON.stringify(usuario));
            iniciarSesion(usuario);
        } else {
            // Intentar también sin formato por si acaso
            const docRef2 = db.collection('usuarios').doc(cedula);
            const docSnap2 = await docRef2.get();
            
            if (docSnap2.exists) {
                const usuarioData = docSnap2.data();
                const usuario = {
                    cedula: cedula,
                    nombre: usuarioData.nombre || 'Usuario',
                    email: usuarioData.email || '',
                    timestamp: Date.now()
                };
                localStorage.setItem('sesionUsuario', JSON.stringify(usuario));
                iniciarSesion(usuario);
            } else {
                mostrarErrorLogin('El documento no está registrado. Contacte al administrador.');
                btnLogin.disabled = false;
                btnTexto.style.display = 'inline';
                btnCargando.style.display = 'none';
                cedulaInput.focus();
            }
        }
    } catch (error) {
        console.error('Error al validar login:', error);
        mostrarErrorLogin('Error de conexión. Intente nuevamente.');
        btnLogin.disabled = false;
        btnTexto.style.display = 'inline';
        btnCargando.style.display = 'none';
    }
}

// Mostrar error en login
function mostrarErrorLogin(mensaje) {
    const errorDiv = document.getElementById('login-error');
    errorDiv.textContent = mensaje;
    errorDiv.style.display = 'block';
}

// Iniciar sesión: ocultar login, mostrar topbar e inicio
function iniciarSesion(usuario) {
    // Ocultar login
    document.getElementById('pantalla-login').style.display = 'none';
    
    // Mostrar topbar
    document.getElementById('topbar').style.display = 'flex';
    
    // Mostrar menú de usuario
    document.getElementById('usuario-menu').style.display = 'flex';
    
    // Mostrar info de usuario en topbar
    const usuarioInfo = document.getElementById('usuario-logueado');
    usuarioInfo.textContent = `${usuario.nombre}`;
    
    // Mostrar pantalla de inicio
    document.getElementById('pantalla-inicio').style.display = 'flex';
    
    // Scroll al top
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Toggle menú desplegable de usuario
function toggleUsuarioMenu() {
    const dropdown = document.getElementById('usuario-dropdown');
    dropdown.classList.toggle('show');
}

// Cerrar dropdown al hacer click fuera
document.addEventListener('click', function(e) {
    const menu = document.getElementById('usuario-menu');
    const dropdown = document.getElementById('usuario-dropdown');
    const trigger = document.getElementById('usuario-trigger');
    
    if (menu && dropdown && !menu.contains(e.target)) {
        dropdown.classList.remove('show');
    }
});

// Cerrar sesión
function cerrarSesion() {
    // Limpiar localStorage
    localStorage.removeItem('sesionUsuario');
    
    // Cerrar dropdown si está abierto
    document.getElementById('usuario-dropdown').classList.remove('show');
    
    // Ocultar menú de usuario y topbar
    document.getElementById('usuario-menu').style.display = 'none';
    document.getElementById('topbar').style.display = 'none';
    document.getElementById('pantalla-inicio').style.display = 'none';
    document.querySelectorAll('.pantalla-formulario').forEach(p => p.style.display = 'none');
    
    // Limpiar formulario login
    document.getElementById('login-cedula').value = '';
    document.getElementById('login-error').style.display = 'none';
    
    // Restaurar botón de login (por si quedó en estado "Validando...")
    const btnLogin = document.getElementById('btn-login');
    const btnTexto = btnLogin.querySelector('.btn-login-texto');
    const btnCargando = btnLogin.querySelector('.btn-login-cargando');
    btnLogin.disabled = false;
    btnTexto.style.display = 'inline';
    btnCargando.style.display = 'none';
    
    // Mostrar login
    document.getElementById('pantalla-login').style.display = 'flex';
    
    // Focus en input
    setTimeout(() => {
        document.getElementById('login-cedula').focus();
    }, 100);
}

// Configuración de Firebase
const firebaseConfig = {
    apiKey: "AIzaSyBYvhtqP59OzgUFapATW8juXDCpT1QdN8Q",
    authDomain: "generadorsolicitudprestamo.firebaseapp.com",
    projectId: "generadorsolicitudprestamo",
    storageBucket: "generadorsolicitudprestamo.firebasestorage.app",
    messagingSenderId: "19478179592",
    appId: "1:19478179592:web:3aae0706ca26a2ce2c46bd",
    measurementId: "G-B4NH3TWBPP"
};

// Inicializa Firebase
if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
}
const db = firebase.firestore();

// Función para calcular el valor de la cuota (PAGO)
function calcularCuota(valorPrestamo, tasaInteres, numeroCuotas) {
    const tasaDecimal = tasaInteres / 100;
    const cuota = (valorPrestamo * tasaDecimal) / (1 - Math.pow(1 + tasaDecimal, -numeroCuotas));
    return cuota;
}

// Función para calcular el total a pagar
function calcularTotalPagar(valorPrestamo, tasaInteres, numeroCuotas) {
    const tasaDecimal = tasaInteres / 100;
    const cuota = (valorPrestamo * tasaDecimal) / (1 - Math.pow(1 + tasaDecimal, -numeroCuotas));
    
    if (isNaN(cuota)) {
        return valorPrestamo;
    }
    return cuota * numeroCuotas;
}

// Función para generar la tabla de amortización (para verificación en consola) - NUEVA LÓGICA
function generarTablaAmortizacionNueva(amortizacion) {
    console.log("=== TABLA DE AMORTIZACIÓN CON PAGOS EXTRAORDINARIOS (CUOTA ÚNICA REDUCIDA) ===");
    console.log("Cuota | Fecha | Vlr Cuota | Interés | Capital | Pago Extra | Saldo");
    
    amortizacion.resultados.forEach(r => {
        const extraTexto = r.pagoExtraordinario > 0 ? formatNumber(r.pagoExtraordinario) : '-';
        console.log(`${r.numero} | ${r.fechaTexto} | ${formatNumber(Math.round(r.valorCuota))} | ${formatNumber(r.interes)} | ${formatNumber(r.capital)} | ${extraTexto} | ${formatNumber(r.saldo)}`);
    });
    
    console.log(`---`);
    console.log(`Cuota original (referencia): ${formatNumber(Math.round(amortizacion.cuotaInicial))}`);
    console.log(`Cuota CON extraordinarios: ${formatNumber(Math.round(amortizacion.cuotaConExtraordinarios))}`);
    console.log(`Total intereses: ${formatNumber(Math.round(amortizacion.totalIntereses))}`);
    console.log(`Total pagado en cuotas: ${formatNumber(Math.round(amortizacion.totalPagadoCuotas))}`);
    console.log(`Total pagos extraordinarios: ${formatNumber(Math.round(amortizacion.totalExtraordinarios))}`);
    console.log(`Total real pagado: ${formatNumber(Math.round(amortizacion.totalGeneral))}`);
    console.log(`Total original referencia: ${formatNumber(Math.round(amortizacion.totalOriginal))}`);
}

// Función para actualizar los cálculos automáticamente
function actualizarCalculos() {
    const valorPrestamo = parseFormattedNumber(document.getElementById('valorPrestamo').value) || 0;
    let cuotas = parseInt(document.getElementById('cuotas').value) || 1;
    const tasaInteres = parseFloat(document.getElementById('tasaInteres').value) || 0;
    const tipoCuota = document.getElementById('tipoCuota').value;
    const primerVencimiento = document.getElementById('primerVencimiento').value;
    
    if (valorPrestamo > 0 && cuotas > 0 && tasaInteres >= 0 && primerVencimiento) {
        // Calcular con la lógica estándar: extraordinarios abonan a capital y recalculan cuotas restantes
        const amortizacion = calcularAmortizacionConExtraordinarios(valorPrestamo, tasaInteres, cuotas, tipoCuota, primerVencimiento);
        
        // Mostrar la primera cuota real (puede ser igual a la inicial si no hay extraordinario en fecha 1)
        document.getElementById('valorCuota').value = formatNumber(Math.round(amortizacion.cuotaConExtraordinarios));
        
        // Total a pagar = Total REAL que se pagará (cuotas recalculadas + extraordinarios)
        // Este es MENOR que el original porque se ahorran intereses
        document.getElementById('totalPagar').value = formatNumber(Math.round(amortizacion.totalGeneral));
        
        // Generar tabla en consola
        generarTablaAmortizacionNueva(amortizacion);
    } else {
        document.getElementById('valorCuota').value = '';
        document.getElementById('totalPagar').value = '';
    }
}

// Agregar event listeners para cálculo automático
document.addEventListener('DOMContentLoaded', function() {
    document.getElementById('valorPrestamo').addEventListener('input', actualizarCalculos);
    document.getElementById('cuotas').addEventListener('input', actualizarCalculos);
    document.getElementById('tasaInteres').addEventListener('input', actualizarCalculos);
    document.getElementById('tipoCuota').addEventListener('change', actualizarCalculos);
    document.getElementById('primerVencimiento').addEventListener('change', actualizarCalculos);
    
    // Enter key en campo cédula para buscar
    const cedulaInput = document.getElementById('cedula');
    if (cedulaInput) {
        cedulaInput.addEventListener('keydown', function(e) {
            if (e.key === 'Enter') {
                e.preventDefault();
                buscarPorCedula();
            }
        });
    }
    
    actualizarCalculos();
});

// Función para guardar los datos del usuario en Firestore
async function guardarUsuario() {
    const nombre = document.getElementById('nombre').value;
    const cedula = document.getElementById('cedula').value;
    const ciudadCedula = document.getElementById('ciudadCedula').value;
    const direccion = document.getElementById('direccion').value;
    const telefono = document.getElementById('telefono').value;
    const empresa = document.getElementById('empresa').value;
    const direccionOficina = document.getElementById('direccionOficina').value;
    
    if (!nombre || !cedula) {
        console.error('Nombre y cédula son campos obligatorios');
        return;
    }

    try {
        await db.collection('usuarios').doc(cedula).set({
            nombre,
            cedula,
            ciudadCedula,
            direccion,
            telefono,
            empresa,
            direccionOficina,
            fechaActualizacion: firebase.firestore.FieldValue.serverTimestamp()
        });
        console.log('Usuario guardado/actualizado correctamente');
    } catch (error) {
        console.error('Error al guardar el usuario:', error);
    }
}

// Función para buscar usuario por cédula
async function buscarPorCedula() {
    const cedulaInput = document.getElementById('cedula');
    const cedula = cedulaInput.value.trim();
    
    if (!cedula) {
        mostrarNotificacion('Por favor ingrese un número de cédula', 'advertencia');
        cedulaInput.focus();
        return;
    }

    try {
        const doc = await db.collection('usuarios').doc(cedula).get();
        
        if (doc.exists) {
            const usuario = doc.data();
            document.getElementById('nombre').value = usuario.nombre || '';
            document.getElementById('ciudadCedula').value = usuario.ciudadCedula || '';
            document.getElementById('direccion').value = usuario.direccion || '';
            document.getElementById('telefono').value = usuario.telefono || '';
            document.getElementById('empresa').value = usuario.empresa || '';
            document.getElementById('direccionOficina').value = usuario.direccionOficina || '';
            
            console.log('Usuario encontrado:', usuario);
            mostrarNotificacion(`Usuario encontrado: ${usuario.nombre}`, 'exito');
        } else {
            mostrarNotificacion('No se encontró usuario con esta cédula. Complete los datos para crear un nuevo registro.', 'info');
        }
    } catch (error) {
        console.error('Error al buscar usuario:', error);
        mostrarNotificacion('Ocurrió un error al buscar el usuario', 'error');
    }
}

// Función para formatear números con separadores de miles
function formatNumber(num) {
    return num.toString().replace(/\D/g, "").replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// Función para convertir el valor formateado a número
function parseFormattedNumber(str) {
    return parseFloat(str.replace(/\./g, ''));
}

// Función para formatear fecha a "día de mes de año"
function formatFecha(fechaStr) {
    if (!fechaStr) return '';
    
    const meses = [
        'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
        'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
    ];
    
    const fecha = new Date(fechaStr + 'T00:00:00');
    const dia = fecha.getDate();
    const mes = meses[fecha.getMonth()];
    const año = fecha.getFullYear();
    
    return `${dia} de ${mes} de ${año}`;
}

// ============================================
// FUNCIONES PARA PAGOS EXTRAORDINARIOS
// ============================================

// Agregar fila de pago extraordinario en el DOM
function agregarPagoExtraordinario(fecha = '', valor = '') {
    pagoExtraordinarioIdCounter++;
    const id = pagoExtraordinarioIdCounter;
    
    const container = document.getElementById('lista-pagos-extraordinarios');
    const div = document.createElement('div');
    div.className = 'fila-pago-extraordinario';
    div.dataset.id = id;
    div.innerHTML = `
        <div class="form-group flex-1">
            <label for="pagoExtraFecha-${id}">Fecha del Pago</label>
            <input type="date" id="pagoExtraFecha-${id}" class="pago-extra-fecha" value="${fecha}" onchange="actualizarPagosExtraordinarios()">
        </div>
        <div class="form-group flex-1">
            <label for="pagoExtraValor-${id}">Valor del Pago</label>
            <input type="text" id="pagoExtraValor-${id}" class="numeric-input pago-extra-valor" placeholder="Ej: 500.000" value="${valor}" oninput="actualizarPagosExtraordinarios()">
        </div>
        <button type="button" class="btn-eliminar-pago" onclick="eliminarPagoExtraordinario(${id})" title="Eliminar">
            <svg width="20" height="20" fill="currentColor" viewBox="0 0 24 24"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>
        </button>
    `;
    container.appendChild(div);
    
    // Aplicar formato numérico al input
    const inputValor = div.querySelector('.pago-extra-valor');
    inputValor.addEventListener('input', function(e) {
        const cursorPosition = e.target.selectionStart;
        const originalLength = e.target.value.length;
        let value = e.target.value.replace(/\./g, '');
        
        if (/^\d*$/.test(value)) {
            const numValue = parseFloat(value);
            if (!isNaN(numValue)) {
                const formattedValue = formatNumber(numValue);
                e.target.value = formattedValue;
                const newLength = formattedValue.length;
                const lengthDiff = newLength - originalLength;
                e.target.setSelectionRange(cursorPosition + lengthDiff, cursorPosition + lengthDiff);
            }
        } else {
            e.target.value = value.replace(/\D/g, '');
        }
    });
    
    actualizarPagosExtraordinarios();
}

// Eliminar pago extraordinario
function eliminarPagoExtraordinario(id) {
    const fila = document.querySelector(`.fila-pago-extraordinario[data-id="${id}"]`);
    if (fila) {
        fila.remove();
        actualizarPagosExtraordinarios();
    }
}

// Actualizar array de pagos extraordinarios desde el DOM
function actualizarPagosExtraordinarios() {
    const filas = document.querySelectorAll('.fila-pago-extraordinario');
    pagosExtraordinarios = [];
    
    filas.forEach(fila => {
        const fechaInput = fila.querySelector('.pago-extra-fecha');
        const valorInput = fila.querySelector('.pago-extra-valor');
        
        const fecha = fechaInput.value;
        const valor = parseFormattedNumber(valorInput.value) || 0;
        
        if (fecha && valor > 0) {
            pagosExtraordinarios.push({ fecha, valor });
        }
    });
    
    // Ordenar por fecha
    pagosExtraordinarios.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
    
    // Actualizar cálculos
    actualizarCalculos();
}

// Obtener pagos extraordinarios para una fecha específica
function obtenerPagosExtraordinariosParaFecha(fechaCuota) {
    const fechaStr = `${fechaCuota.getFullYear()}-${String(fechaCuota.getMonth() + 1).padStart(2, '0')}-${String(fechaCuota.getDate()).padStart(2, '0')}`;
    return pagosExtraordinarios.filter(p => p.fecha === fechaStr);
}

// ============================================
// CÁLCULO DE CUOTA CON PAGOS EXTRAORDINARIOS
// ============================================

// Calcula el valor de la cuota (fórmula francesa)
function calcularCuota(valorPrestamo, tasaInteres, numeroCuotas) {
    const tasaDecimal = tasaInteres / 100;
    if (tasaDecimal === 0) return valorPrestamo / numeroCuotas;
    const cuota = (valorPrestamo * tasaDecimal) / (1 - Math.pow(1 + tasaDecimal, -numeroCuotas));
    return cuota;
}

// Calcula la tabla de amortización CON extraordinarios
// LÓGICA CORRECTA:
// - Los extraordinarios son abonos a capital en su fecha específica
// - Se calcula UNA cuota reducida para TODAS las cuotas basada en: (Préstamo - Total Extraordinarios)
// - El saldo VISIBLE en la tabla empieza en el préstamo completo
// - Cada cuota reduce el saldo por su capital
// - En la fecha del extraordinario, el saldo baja adicionalmente por ese monto
// - Intereses se calculan sobre el saldo ECONÓMICO (préstamo - extraordinarios totales - capital pagado)
function calcularAmortizacionConExtraordinarios(valorPrestamo, tasaInteres, numeroCuotas, tipoCuota, primerVencimiento) {
    const tasaDecimal = tasaInteres / 100;
    const esQuincenal = tipoCuota === 'QUINCENALES';
    
    // 1. Sumar TODOS los extraordinarios
    const totalExtraordinarios = pagosExtraordinarios.reduce((sum, p) => sum + p.valor, 0);
    
    // 2. Principal base para calcular la cuota = Préstamo - Extraordinarios totales
    const principalParaCuota = Math.max(0, valorPrestamo - totalExtraordinarios);
    
    // DEBUG LOG
    console.log(`=== CÁLCULO CON EXTRAORDINARIOS ===`);
    console.log(`Préstamo: ${valorPrestamo}`);
    console.log(`Total extraordinarios: ${totalExtraordinarios}`);
    console.log(`Principal para cuota: ${principalParaCuota}`);
    console.log(`Tasa: ${tasaInteres}%`);
    console.log(`Cuotas: ${numeroCuotas} (${tipoCuota})`);
    
    // 3. Calcular cuota inicial (sin extraordinarios) para referencia
    let cuotasCalculo = numeroCuotas;
    if (esQuincenal) {
        cuotasCalculo = Math.ceil(numeroCuotas / 2);
    }
    
    const cuotaInicial = calcularCuota(valorPrestamo, tasaInteres, cuotasCalculo);
    const valorCuotaInicialReal = esQuincenal ? cuotaInicial / 2 : cuotaInicial;
    
    console.log(`Cuota original: ${valorCuotaInicialReal}`);
    
    // 4. Calcular cuota REDUCIDA única (sobre principal ya descontado extraordinarios)
    const cuotaReducida = calcularCuota(principalParaCuota, tasaInteres, cuotasCalculo);
    const valorCuotaReducidaReal = esQuincenal ? cuotaReducida / 2 : cuotaReducida;
    
    console.log(`Cuota REDUCIDA (sobre ${principalParaCuota}): ${valorCuotaReducidaReal}`);
    
    // 5. Generar fechas de todas las cuotas
    const fechaInicial = new Date(primerVencimiento + 'T00:00:00');
    const diaInicial = fechaInicial.getDate();
    const mesInicial = fechaInicial.getMonth();
    const anioInicial = fechaInicial.getFullYear();
    
    const getUltimoDiaMes = (anio, mes) => new Date(anio, mes + 1, 0).getDate();
    
    const fechasCuotas = [];
    for (let i = 1; i <= numeroCuotas; i++) {
        let fechaCuota = new Date(fechaInicial);
        
        if (esQuincenal) {
            fechaCuota.setDate(diaInicial + (15 * (i - 1)));
            let diaActual = fechaCuota.getDate();
            let mesActual = fechaCuota.getMonth();
            let anioActual = fechaCuota.getFullYear();
            
            if (diaActual <= 15) {
                fechaCuota.setDate(15);
            } else {
                const ultimoDia = getUltimoDiaMes(anioActual, mesActual);
                fechaCuota.setDate(ultimoDia);
            }
        } else {
            let mesCalculado = mesInicial + (i - 1);
            let anioCalculado = anioInicial + Math.floor(mesCalculado / 12);
            let mesFinal = mesCalculado % 12;
            
            fechaCuota = new Date(anioCalculado, mesFinal, 1);
            const ultimoDia = getUltimoDiaMes(anioCalculado, mesFinal);
            let diaDeseado = diaInicial;
            
            if (diaDeseado > ultimoDia) {
                diaDeseado = ultimoDia;
            }
            fechaCuota.setDate(diaDeseado);
        }
        
        fechasCuotas.push(new Date(fechaCuota));
    }
    
    // 6. Mapa de extraordinarios por fecha
    const extraordinariosPorFecha = {};
    pagosExtraordinarios.forEach(p => {
        if (!extraordinariosPorFecha[p.fecha]) {
            extraordinariosPorFecha[p.fecha] = 0;
        }
        extraordinariosPorFecha[p.fecha] += p.valor;
    });
    
    // 7. Generar amortización
    // Saldo VISIBLE: lo que ve el usuario (empieza en préstamo completo)
    let saldoVisible = valorPrestamo;
    // Saldo ECONÓMICO: base para calcular intereses (ya tiene descontados TODOS los extraordinarios)
    let saldoEconomico = principalParaCuota;
    
    const resultados = [];
    let totalIntereses = 0;
    let totalPagadoCuotas = 0;
    
    // Para quincenal: tracking de interés mensual
    let interesMensual = 0;
    let capitalMensual = 0;
    
    for (let i = 0; i < numeroCuotas; i++) {
        const numCuota = i + 1;
        const fechaCuota = fechasCuotas[i];
        const fechaStr = `${fechaCuota.getFullYear()}-${String(fechaCuota.getMonth() + 1).padStart(2, '0')}-${String(fechaCuota.getDate()).padStart(2, '0')}`;
        
        // Extraordinario en esta fecha
        const totalExtraEnFecha = extraordinariosPorFecha[fechaStr] || 0;
        
        // Calcular interés sobre saldo ECONÓMICO (ya reducido por extraordinarios totales)
        let interes, capital;
        
        if (esQuincenal) {
            const quincena = numCuota % 2 === 1 ? 1 : 2;
            
            if (quincena === 1) {
                interesMensual = saldoEconomico * tasaDecimal;
                capitalMensual = (valorCuotaReducidaReal * 2) - interesMensual;
                interes = Math.round(interesMensual / 2);
                capital = Math.round(capitalMensual / 2);
            } else {
                interes = Math.round(interesMensual / 2);
                capital = Math.round(capitalMensual / 2);
            }
        } else {
            interes = Math.round(saldoEconomico * tasaDecimal);
            capital = Math.round(valorCuotaReducidaReal - interes);
        }
        
        // Ajustar última cuota
        if (capital > saldoEconomico) {
            capital = saldoEconomico;
            interes = Math.round(valorCuotaReducidaReal - capital);
        }
        
        // Reducir saldo ECONÓMICO (base para intereses futuros)
        saldoEconomico -= capital;
        
        // Reducir saldo VISIBLE por la cuota regular
        saldoVisible -= capital;
        
        // Si hay extraordinario en esta fecha, reducir saldo VISIBLE adicionalmente
        if (totalExtraEnFecha > 0) {
            saldoVisible -= totalExtraEnFecha;
        }
        
        // No dejar saldos negativos
        if (saldoEconomico < 0) saldoEconomico = 0;
        if (saldoVisible < 0) saldoVisible = 0;
        
        totalIntereses += interes;
        totalPagadoCuotas += valorCuotaReducidaReal;
        
        if (numCuota === numeroCuotas) {
            saldoEconomico = 0;
            saldoVisible = 0;
        }
        
        const fechaTexto = `${fechaCuota.getDate().toString().padStart(2, '0')}/${(fechaCuota.getMonth() + 1).toString().padStart(2, '0')}/${fechaCuota.getFullYear()}`;
        
        resultados.push({
            numero: numCuota,
            fecha: fechaCuota,
            fechaTexto,
            valorCuota: Math.round(valorCuotaReducidaReal), // MISMA cuota reducida para TODAS
            interes,
            capital,
            pagoExtraordinario: totalExtraEnFecha,
            saldo: Math.round(saldoVisible) // Saldo VISIBLE para la tabla
        });
        
        // DEBUG: log cada fila
        console.log(`Cuota ${numCuota}: Fecha=${fechaTexto}, VlrCuota=${Math.round(valorCuotaReducidaReal)}, Interes=${interes}, Capital=${capital}, Extra=${totalExtraEnFecha}, SaldoVisible=${Math.round(saldoVisible)}, SaldoEconomico=${Math.round(saldoEconomico)}`);
    }
    
    // Total original de referencia (sin extraordinarios)
    const totalOriginal = valorCuotaInicialReal * numeroCuotas;
    // Total real = cuotas reducidas + extraordinarios
    const totalGeneral = totalPagadoCuotas + totalExtraordinarios;
    
    console.log(`Total intereses: ${totalIntereses}`);
    console.log(`Total cuotas: ${totalPagadoCuotas}`);
    console.log(`Total extraordinarios: ${totalExtraordinarios}`);
    console.log(`Total general: ${totalGeneral}`);
    console.log(`Total original: ${totalOriginal}`);
    console.log(`Ahorro intereses: ${totalOriginal - totalGeneral}`);
    
    return {
        resultados,
        cuotaInicial: valorCuotaInicialReal,           // Cuota original (referencia)
        cuotaConExtraordinarios: Math.round(valorCuotaReducidaReal), // Cuota reducida única (desde la 1)
        totalIntereses,
        totalPagadoCuotas,
        totalExtraordinarios,
        totalGeneral,                                   // Lo que realmente se paga
        totalOriginal                                   // Referencia original
    };
}

// Aplicar formato al cargar la página
document.addEventListener('DOMContentLoaded', function() {
    const numericInputs = document.querySelectorAll('.numeric-input');
    
    numericInputs.forEach(input => {
        if (input.value) {
            const numValue = parseFloat(input.value.replace(/\./g, ''));
            if (!isNaN(numValue)) {
                input.value = formatNumber(numValue);
            }
        }
    });

    numericInputs.forEach(input => {
        input.addEventListener('input', function(e) {
            const cursorPosition = e.target.selectionStart;
            const originalLength = e.target.value.length;
            let value = e.target.value.replace(/\./g, '');
            
            if (/^\d*$/.test(value)) {
                const numValue = parseFloat(value);
                if (!isNaN(numValue)) {
                    const formattedValue = formatNumber(numValue);
                    e.target.value = formattedValue;
                    const newLength = formattedValue.length;
                    const lengthDiff = newLength - originalLength;
                    e.target.setSelectionRange(cursorPosition + lengthDiff, cursorPosition + lengthDiff);
                }
            } else {
                e.target.value = value.replace(/\D/g, '');
            }
        });
    });
});

// Función para convertir números a letras
function numeroALetras(numero) {
    const unidades = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE'];
    const decenas = ['', 'DIEZ', 'VEINTE', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
    const especiales = ['', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE', 'DIECISEIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE'];
    
    let entero = Math.floor(numero);
    let decimal = Math.round((numero - entero) * 100);
    
    if (entero === 0) return 'CERO';
    if (entero < 10) return unidades[entero];
    if (entero < 20) return especiales[entero - 10];
    if (entero < 100) {
        let decena = Math.floor(entero / 10);
        let unidad = entero % 10;
        return decenas[decena] + (unidad !== 0 ? ' Y ' + unidades[unidad] : '');
    }
    if (entero === 100) return 'CIEN';
    if (entero < 1000) {
        let centena = Math.floor(entero / 100);
        let resto = entero % 100;
        
        if (centena === 5) {
            return 'QUINIENTOS' + (resto !== 0 ? ' ' + numeroALetras(resto) : '');
        } else if (centena === 7) {
            return 'SETECIENTOS' + (resto !== 0 ? ' ' + numeroALetras(resto) : '');
        } else if (centena === 9) {
            return 'NOVECIENTOS' + (resto !== 0 ? ' ' + numeroALetras(resto) : '');
        } else {
            return (centena === 1 ? 'CIENTO' : unidades[centena] + 'CIENTOS') + 
                   (resto !== 0 ? ' ' + numeroALetras(resto) : '');
        }
    }
    if (entero === 1000) return 'MIL';
    if (entero < 1000000) {
        let millar = Math.floor(entero / 1000);
        let resto = entero % 1000;
        return (millar === 1 ? 'MIL' : numeroALetras(millar) + ' MIL') + 
               (resto !== 0 ? ' ' + numeroALetras(resto) : '');
    }
    if (entero === 1000000) return 'UN MILLÓN';
    if (entero < 1000000000) {
        let millon = Math.floor(entero / 1000000);
        let resto = entero % 1000000;
        return (millon === 1 ? 'UN MILLÓN' : numeroALetras(millon) + ' MILLONES') + 
               (resto !== 0 ? ' ' + numeroALetras(resto) : '');
    }
    return 'NUMERO DEMASIADO GRANDE';
}

async function mostrarVistaPrevia() {
    // Actualizar pagos extraordinarios desde el DOM antes de generar PDF
    actualizarPagosExtraordinarios();
    
    await guardarUsuario();
    
    const nombre = document.getElementById('nombre').value;
    const cedula = document.getElementById('cedula').value;
    const ciudadCedula = document.getElementById('ciudadCedula').value;
    const direccion = document.getElementById('direccion').value;
    const telefono = document.getElementById('telefono').value;
    const empresa = document.getElementById('empresa').value;
    const direccionOficina = document.getElementById('direccionOficina').value;
    const ingresos = parseFormattedNumber(document.getElementById('ingresos').value);
    const valorPrestamo = parseFormattedNumber(document.getElementById('valorPrestamo').value);
    const cuotas = parseInt(document.getElementById('cuotas').value);
    const tipoCuota = document.getElementById('tipoCuota').value;
    const valorCuota = parseFormattedNumber(document.getElementById('valorCuota').value);
    const totalPagar = parseFormattedNumber(document.getElementById('totalPagar').value);
    const primerVencimiento = document.getElementById('primerVencimiento').value;
    const tasaInteres = parseFloat(document.getElementById('tasaInteres').value) || 0;
    
    const fechaFormateada = formatFecha(primerVencimiento);

    if (!nombre || !cedula || !direccion || !telefono || !empresa || !valorPrestamo) {
        mostrarNotificacion('Por favor complete todos los campos son obligatorios', 'advertencia');
        return;
    }

    function formatCurrency(num) {
        return '$' + num.toFixed(2).replace(/\d(?=(\d{3})+\.)/g, '$&.');
    }

    function formatearMoneda(numero, texto) {
        const entero = Math.floor(numero);
        return texto + (entero % 1000000 === 0 && entero >= 1000000 ? ' DE PESOS' : ' PESOS');
    }

    const valorTotalPagarTexto = formatearMoneda(totalPagar, numeroALetras(totalPagar));
    const valorCuotaTexto = formatearMoneda(valorCuota, numeroALetras(valorCuota));

    pdfDoc = new jsPDF('p', 'mm', 'a4');

    // PRIMERA PÁGINA - SOLICITUD DE PRÉSTAMO
    pdfDoc.setFont('helvetica', 'normal');
    pdfDoc.setFontSize(11);

    pdfDoc.setFontSize(12);
    pdfDoc.line(20, 30, 190, 30);

    // Primera fila
    pdfDoc.setFontSize(8);
    pdfDoc.text('NOMBRE DEL DEUDOR: ', 20, 40);
    pdfDoc.setFontSize(11);
    pdfDoc.text(nombre, 70, 40);
    pdfDoc.setFontSize(8);
    pdfDoc.text('C.C. N°: ', 150, 40);
    pdfDoc.setFontSize(11);
    pdfDoc.text(cedula, 165, 40);

    // Segunda fila
    pdfDoc.setFontSize(8);
    pdfDoc.text('DIRECCIÓN RESIDENCIA: ', 20, 50);
    pdfDoc.setFontSize(11);
    pdfDoc.text(direccion, 70, 50);
    pdfDoc.setFontSize(8);
    pdfDoc.text('TEL:', 150, 50);
    pdfDoc.setFontSize(11);
    pdfDoc.text(telefono, 165, 50);

    // Tercera fila
    pdfDoc.setFontSize(8);
    pdfDoc.text('EMPRESA LABORAL: ', 20, 60);
    pdfDoc.setFontSize(11);
    pdfDoc.text(empresa, 70, 60);
    pdfDoc.setFontSize(8);
    pdfDoc.text('TEL:', 150, 60);

    // Cuarta fila
    pdfDoc.setFontSize(8);
    pdfDoc.text('DIRECCIÓN OFICINA: ', 20, 70);
    pdfDoc.setFontSize(11);
    pdfDoc.text(direccionOficina, 70, 70);
    pdfDoc.setFontSize(8);
    pdfDoc.text('TEL:', 150, 70);

    // Quinta fila
    pdfDoc.setFontSize(8);
    pdfDoc.text('INGRESOS: ', 20, 80);
    pdfDoc.setFontSize(11);
    pdfDoc.text('$ ' + document.getElementById('ingresos').value, 70, 80);
    pdfDoc.setFontSize(8);
    pdfDoc.text('V.P: ', 150, 80);
    pdfDoc.setFontSize(11);
    pdfDoc.text('$ ' + document.getElementById('valorPrestamo').value, 165, 80);

    pdfDoc.line(20, 85, 190, 85);

    // Autorización de descuento
    pdfDoc.setFontSize(10);
    pdfDoc.text('AUTORIZACIÓN PARA DESCUENTO POR NÓMINA', 60, 95);
    pdfDoc.setFontSize(11);

    const textoAutorizacion =
        `Yo, ${nombre}, mayor de edad, identificado con la cédula de ciudadanía N° ${cedula} de ${ciudadCedula}, AUTORIZO EXPRESA e IRREVOCABLEMENTE a ${empresa}, para que de mi salario me sean descontados en (${cuotas}) cuotas ${tipoCuota} con un VALOR INICIAL de ${valorCuotaTexto} MCTE ($ ${document.getElementById('valorCuota').value}), el cual PODRÁ SER RECALCULADO en caso de pagos extraordinarios (abonos a capital), hasta completar la suma de ${valorTotalPagarTexto} MCTE ($ ${document.getElementById('totalPagar').value}) como pago total a lo acordado, teniendo como primer vencimiento el día ${fechaFormateada}.

Igualmente autorizo a ${empresa} en condición de empleador para que, en el evento de terminación de contrato por cualquier causa, descuente de mi salario, sueldo, ahorro personal, bonificaciones, prestaciones sociales, indemnizaciones a que tenga derecho las cuotas que estén adeudando hasta llegar al saldo final acordado.`;

    pdfDoc.text(textoAutorizacion, 20, 105, {
        maxWidth: 170,
        align: 'justify'
    });
    pdfDoc.text('___________________________', 20, 170);
    pdfDoc.text('FIRMA EMPLEADO', 20, 175);

    // Autorización empleador
    pdfDoc.setFontSize(10);
    pdfDoc.text('_________________________________________________', 90, 170);
    pdfDoc.text('AUTORIZACIÓN DESCUENTO POR NÓMINA EMPLEADOR', 90, 175);
    pdfDoc.line(20, 182, 190, 182);
    pdfDoc.setFontSize(10);
    pdfDoc.text('Letra de cambio N°__________', 20, 190);
    pdfDoc.text(`Valor del préstamo: $ ______________________`, 20, 200);

    const textoLetra =
        `Lugar y fecha de creación: _________________________________________________________________
Señor ___________________________________________________ (Girado) pagará incondicionalmente a __________________________________________________________________ (Beneficiario), la suma de _______________________________________________________ M/C ($ ___________________), el día ______________________________________, en ________________________________.

El girado reconocerá a favor del beneficiario, intereses durante el plazo de __________ por ciento (_____%) mensuales, pagaderos durante los primeros _________ (_______) de cada mes, e intereses durante la mora de ________ por ciento (_____%) mensuales.`;

    pdfDoc.text(textoLetra, 20, 210, {
        maxWidth: 170
    });
    pdfDoc.text('ACEPTO: ___________________________________________', 20, 260);
    pdfDoc.text('Nombre GIRADO: ____________________________________', 20, 270);
    pdfDoc.text('S.s: __________________________', 130, 270);
    pdfDoc.text('C.C: ______________________________________________', 20, 280);
    pdfDoc.text('C.C N°: _______________________', 130, 280);

    // SEGUNDA PÁGINA - TABLA DE AMORTIZACIÓN
    pdfDoc.addPage();
    pdfDoc.setFontSize(14);
    pdfDoc.text(`TABLA DE AMORTIZACIÓN`, 70, 20);

    function formatTableCurrency(num) {
        return '$' + Math.round(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    }

    // Calcular amortización con la nueva lógica (cuota única reducida por extraordinarios)
    const amortizacion = calcularAmortizacionConExtraordinarios(valorPrestamo, tasaInteres, cuotas, tipoCuota, primerVencimiento);

    pdfDoc.setFontSize(10);
    pdfDoc.text(`Préstamo: ${formatCurrency(valorPrestamo)}`, 20, 30);
    pdfDoc.text(`Tasa interés: ${tasaInteres}%`, 65, 30);
    pdfDoc.text(`Plazo: ${cuotas} cuotas ${tipoCuota.toLowerCase()}`, 97, 30);
    pdfDoc.text(`Cuota original: ${formatCurrency(amortizacion.cuotaInicial)}`, 150, 30);
    pdfDoc.setFontSize(9);
    pdfDoc.text(`Cuota con extraordinarios: ${formatCurrency(amortizacion.cuotaConExtraordinarios)}`, 150, 36);

    // Encabezados de tabla
    pdfDoc.setFontSize(8);
    pdfDoc.text('CUOTA', 10, 45);
    pdfDoc.text('FECHA', 22, 45);
    pdfDoc.text('VLR. CUOTA', 47, 45);
    pdfDoc.text('INTERÉS', 72, 45);
    pdfDoc.text('CAPITAL', 97, 45);
    pdfDoc.text('PAGO EXTRA', 122, 45);
    pdfDoc.text('SALDO', 152, 45);
    pdfDoc.line(10, 47, 195, 47);

    let yPosition = 55;

    amortizacion.resultados.forEach((r, idx) => {
        const i = idx + 1;
        const fechaTexto = r.fechaTexto;
        const extraTexto = r.pagoExtraordinario > 0 ? formatTableCurrency(r.pagoExtraordinario) : '-';

        // Dibujar fila
        pdfDoc.setFontSize(7.5);
        pdfDoc.text(i.toString(), 10, yPosition);
        pdfDoc.text(fechaTexto, 22, yPosition);
        pdfDoc.text(formatTableCurrency(r.valorCuota), 47, yPosition);
        pdfDoc.text(formatTableCurrency(r.interes), 72, yPosition);
        pdfDoc.text(formatTableCurrency(r.capital), 97, yPosition);
        pdfDoc.text(extraTexto, 122, yPosition);
        pdfDoc.text(formatTableCurrency(r.saldo), 152, yPosition);

        yPosition += 5.5;

        // Paginación
        if (yPosition > 270 && i < cuotas) {
            pdfDoc.addPage();
            yPosition = 20;

            pdfDoc.setFontSize(8);
            pdfDoc.text('CUOTA', 10, yPosition);
            pdfDoc.text('FECHA', 22, yPosition);
            pdfDoc.text('VLR. CUOTA', 47, yPosition);
            pdfDoc.text('INTERÉS', 72, yPosition);
            pdfDoc.text('CAPITAL', 97, yPosition);
            pdfDoc.text('PAGO EXTRA', 122, yPosition);
            pdfDoc.text('SALDO', 152, yPosition);
            pdfDoc.line(10, yPosition + 2, 195, yPosition + 2);
            yPosition += 10;
        }
    });

    // Totales al final - con espaciado correcto
    let yTotals = yPosition + 10;
    
    pdfDoc.setFontSize(9);
    pdfDoc.setFont('helvetica', 'bold');
    pdfDoc.text('RESUMEN DE TOTALES:', 10, yTotals);
    pdfDoc.setFont('helvetica', 'normal');
    yTotals += 7;
    
    pdfDoc.setFontSize(8);
    pdfDoc.text('Total cuotas '+ cuotas + ':', 10, yTotals);
    pdfDoc.text(formatTableCurrency(amortizacion.totalPagadoCuotas), 110, yTotals);
    yTotals += 6;
    
    pdfDoc.text('Total pagos extraordinarios:', 10, yTotals);
    pdfDoc.text(formatTableCurrency(amortizacion.totalExtraordinarios), 110, yTotals);
    yTotals += 6;
    
    pdfDoc.setFont('helvetica', 'bold');
    pdfDoc.text('TOTAL REAL PAGADO (cuotas + extraordinarios):', 10, yTotals);
    pdfDoc.text(formatTableCurrency(amortizacion.totalGeneral), 110, yTotals);
    pdfDoc.setFont('helvetica', 'normal');
    yTotals += 8;
    
    pdfDoc.setFontSize(8);
    pdfDoc.setTextColor(100, 100, 100);
    pdfDoc.text('Total referencia original (sin extraordinarios):', 10, yTotals);
    pdfDoc.text(formatTableCurrency(amortizacion.totalOriginal), 110, yTotals);
    yTotals += 5;
    
    const ahorroIntereses = amortizacion.totalOriginal - amortizacion.totalGeneral;
    if (ahorroIntereses > 0) {
        pdfDoc.text('Ahorro en intereses por extraordinarios:', 10, yTotals);
        pdfDoc.text(formatTableCurrency(ahorroIntereses), 110, yTotals);
        yTotals += 5;
    }
    
    pdfDoc.text('Total intereses pagados:', 10, yTotals);
    pdfDoc.text(formatTableCurrency(amortizacion.totalIntereses), 110, yTotals);
    yTotals += 10;
    
    pdfDoc.setTextColor(0, 0, 0);
    pdfDoc.setFontSize(9);
    pdfDoc.text(`NOMBRE DEL EMPLEADO: ${nombre}`, 10, yTotals);

    // Mostrar vista previa
    const pdfPreview = document.getElementById('pdf-preview');
    pdfPreview.src = pdfDoc.output('datauristring');
    
    document.getElementById('preview-container').style.display = 'flex';
    document.getElementById('preview-container').scrollIntoView({ behavior: 'smooth' });
}

function descargarPDF() {
    if (pdfDoc) {
        const nombre = document.getElementById('nombre').value;
        pdfDoc.save('Solicitud_Prestamo_' + nombre.split(' ')[0] + '_' + nombre.split(' ')[2] + '.pdf');
    }
}

function cerrarVistaPrevia() {
    document.getElementById('preview-container').style.display = 'none';
}

// --- LÓGICA DEL MODO OSCURO ---
document.addEventListener('DOMContentLoaded', () => {
    const themeToggleBtn = document.getElementById('theme-toggle');
    const iconMoon = document.getElementById('icon-moon');
    const iconSun = document.getElementById('icon-sun');
    
    // Comprobar si el usuario ya había elegido el modo oscuro antes
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'dark') {
        document.body.classList.add('dark-mode');
        iconMoon.style.display = 'none';
        iconSun.style.display = 'block';
    }

    // Evento al hacer clic en el botón
    themeToggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        
        // Cambiar el ícono y guardar la preferencia
        if (document.body.classList.contains('dark-mode')) {
            iconMoon.style.display = 'none';
            iconSun.style.display = 'block';
            localStorage.setItem('theme', 'dark');
        } else {
            iconMoon.style.display = 'block';
            iconSun.style.display = 'none';
            localStorage.setItem('theme', 'light');
        }
    });
});