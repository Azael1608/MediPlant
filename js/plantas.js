/* MEDIPLANT - catálogo: carga, render, búsqueda y filtros.
   Los datos llegan de forma asíncrona desde js/datos.js (API PHP/MySQL o js/datos-plantas.js). */
(function () {
  'use strict';
  var datos = [];
  var lista = document.getElementById('catalogo');
  var filtros = document.getElementById('filtros');
  var filtrosEv = document.getElementById('filtrosEvidencia');
  var buscador = document.getElementById('buscar');
  var contador = document.getElementById('contador');
  var vacio = document.getElementById('vacio');
  var estado = { texto: '', categoria: '', evidencia: '' };
  var EVIDENCIA = { misantla: 'Documentada en Misantla', sierra: 'Sierra de Misantla', regional: 'Otras localidades de Veracruz' };

  // Quita acentos y mayúsculas para que "arbol" encuentre "Árbol"
  function normalizar(t) {
    return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }
  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto) e.textContent = texto;
    return e;
  }

  // Tarjeta del catálogo. Sin fotografía queda un espacio limpio con el identificador de la planta.
  function crearTarjeta(p) {
    var li = el('li');
    var art = el('article', 'planta');
    var slot = el('div', 'foto-slot');
    slot.setAttribute('data-planta', p.id);
    if (p.imagen) {
      var img = el('img'); img.alt = p.alt || ''; img.loading = 'lazy'; img.width = 400; img.height = 500;
      img.addEventListener('error', function () { img.remove(); }, { once: true }); // archivo ausente: espacio limpio
      img.src = p.imagen;
      slot.appendChild(img);
    }
    var ev = p.evidencia || 'regional';
    slot.appendChild(el('span', 'chip-foto chip-' + ev, ev === 'regional' ? 'Otra localidad' : 'Misantla'));
    var cuerpo = el('div', 'planta-cuerpo');
    cuerpo.appendChild(el('h3', '', p.nombreComun));
    cuerpo.appendChild(el('p', 'cientifico', p.nombreCientifico || 'Nombre científico no registrado'));
    var meta = [p.formaVida, EVIDENCIA[ev]].filter(Boolean).join(' · ');
    cuerpo.appendChild(el('p', 'meta', meta));
    var a = el('a', 'btn btn-sec btn-sm', 'Ver ficha');
    a.href = 'detalle-planta.html?planta=' + encodeURIComponent(p.id);
    a.appendChild(el('span', 'visually-hidden', ': ' + p.nombreComun));
    cuerpo.appendChild(a);
    art.appendChild(slot); art.appendChild(cuerpo); li.appendChild(art);
    return li;
  }

  // Texto de usos para buscar por padecimiento: viene listo de la API (usosTexto) o se arma con los datos locales
  function textoUsos(p) {
    if (p.usosTexto) return p.usosTexto;
    return (p.usos || []).map(function (u) { return u.texto; }).join(' ');
  }

  // Filtra por texto (nombres, nombre científico o uso tradicional), forma de vida y relación con Misantla
  function filtrar() {
    var q = normalizar(estado.texto);
    return datos.filter(function (p) {
      var coincideCat = !estado.categoria || p.formaVida === estado.categoria;
      var coincideEv = !estado.evidencia || (p.evidencia || 'regional') === estado.evidencia;
      // otrosNombres puede venir como textos (API) u objetos { nombre, ambito, ... } (datos locales)
      var locales = (p.otrosNombres || []).map(function (n) { return typeof n === 'string' ? n : n && n.nombre; });
      var campos = [p.nombreComun, p.nombreCientifico].concat(locales);
      var coincideTexto = !q || campos.some(function (c) { return normalizar(c).indexOf(q) > -1; }) ||
        (q.length > 2 && normalizar(textoUsos(p)).indexOf(q) > -1);
      return coincideCat && coincideEv && coincideTexto;
    });
  }

  function pintar() {
    var res = filtrar();
    lista.textContent = '';
    res.forEach(function (p) { lista.appendChild(crearTarjeta(p)); });
    vacio.hidden = res.length > 0;
    lista.hidden = res.length === 0;
    contador.textContent = res.length === 0 ? 'Sin resultados.' :
      'Mostrando ' + res.length + ' de ' + datos.length + (datos.length === 1 ? ' planta.' : ' plantas.');
  }

  // Grupo de botones de filtro (uno activo a la vez)
  function grupoFiltros(contenedor, opciones, clave) {
    opciones.forEach(function (o) {
      var b = el('button', 'filtro', o[1]);
      b.type = 'button'; b.dataset.valor = o[0];
      b.setAttribute('aria-pressed', o[0] === estado[clave]);
      contenedor.appendChild(b);
    });
    contenedor.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      estado[clave] = b.dataset.valor;
      Array.prototype.forEach.call(contenedor.children, function (x) { x.setAttribute('aria-pressed', x === b); });
      pintar();
    });
  }
  function pintarFiltros() {
    var cats = [];
    datos.forEach(function (p) { if (p.formaVida && cats.indexOf(p.formaVida) < 0) cats.push(p.formaVida); });
    cats.sort(function (a, b) { return a.localeCompare(b, 'es'); });
    grupoFiltros(filtros, [['', 'Todas']].concat(cats.map(function (c) { return [c, c]; })), 'categoria');
    var evs = [];
    datos.forEach(function (p) { var e = p.evidencia || 'regional'; if (evs.indexOf(e) < 0) evs.push(e); });
    grupoFiltros(filtrosEv, [['', 'Todas']].concat(['misantla', 'sierra', 'regional'].filter(function (e) { return evs.indexOf(e) > -1; })
      .map(function (e) { return [e, EVIDENCIA[e]]; })), 'evidencia');
  }
  function reiniciarBotones() {
    [filtros, filtrosEv].forEach(function (g) {
      Array.prototype.forEach.call(g.children, function (x) { x.setAttribute('aria-pressed', x.dataset.valor === ''); });
    });
  }

  buscador.addEventListener('input', function () { estado.texto = buscador.value; if (datos.length) pintar(); });
  document.getElementById('formBuscador').addEventListener('submit', function (e) { e.preventDefault(); });
  document.getElementById('limpiar').addEventListener('click', function () {
    estado = { texto: '', categoria: '', evidencia: '' };
    buscador.value = '';
    reiniciarBotones();
    pintar(); buscador.focus();
  });

  // Permite enlazar una búsqueda: plantas.html?buscar=espanto
  var inicial = new URLSearchParams(location.search).get('buscar');
  if (inicial) buscador.value = inicial;

  // Carga asíncrona con estados de carga, vacío y error
  contador.textContent = 'Cargando plantas…';
  contador.className = 'contador estado-carga';
  window.MediplantDatos.lista().then(function (res) {
    datos = (res || []).slice().sort(function (a, b) { return a.nombreComun.localeCompare(b.nombreComun, 'es'); });
    contador.className = 'contador';
    if (!datos.length) {
      document.getElementById('herramientas').hidden = true;
      contador.textContent = 'Todavía no hay plantas registradas en el catálogo.';
      return;
    }
    estado.texto = buscador.value; // por si se escribió durante la carga
    pintarFiltros();
    pintar();
  }).catch(function (e) {
    if (window.console) console.error('MEDIPLANT:', e);
    document.getElementById('herramientas').hidden = true;
    contador.className = 'contador estado-error';
    contador.textContent = 'No se pudo cargar el catálogo. Intenta de nuevo en unos minutos.';
  });
})();
