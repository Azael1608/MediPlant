/* MEDIPLANT - ficha individual reutilizable. Una sola plantilla (detalle-planta.html) para todas las plantas.
   Flujo: ?planta=slug -> obtenerPlanta(slug) -> normalizarPlanta() -> pintar().
   Los datos llegan de js/datos.js (API PHP/MySQL o js/datos-plantas.js).
   Orden de la ficha: 1 fotografía, 2 nombre común y científico, 3 ¿Qué es esta planta?, 4 ¿Dónde se encuentra?,
   5 Usos tradicionales, 6 Preparaciones tradicionales, 7 Precauciones.
   Reglas: un dato sin fuente válida no se muestra (la relación dato-fuente se conserva en la base de datos);
   cada dato indica si se documentó en Misantla o en otra localidad; la bibliografía vive solo en fuentes.html. */
(function () {
  'use strict';
  var raiz = document.getElementById('ficha');
  var NS = 'http://www.w3.org/2000/svg';

  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto) e.textContent = texto;
    return e;
  }
  function add(padre) { for (var i = 1; i < arguments.length; i++) if (arguments[i]) padre.appendChild(arguments[i]); return padre; }
  function icono(id, tam) { // símbolos definidos en detalle-planta.html
    var s = document.createElementNS(NS, 'svg'); s.setAttribute('width', tam || 22); s.setAttribute('height', tam || 22); s.setAttribute('aria-hidden', 'true');
    var u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#' + id); s.appendChild(u); return s;
  }

  /* ===== CAPA DE DATOS ===== */
  function obtenerPlanta(slug) {
    return window.MediplantDatos.planta(slug).then(function (p) { return p ? normalizarPlanta(p) : null; });
  }

  // Garantiza la forma de los datos y descarta todo dato sin fuente válida
  function normalizarPlanta(p) {
    var ids = (p.fuentes || []).map(function (f) { return f.id; });
    function conFuente(lista) {
      return (lista || []).filter(function (it) {
        return [].concat(it.fuente == null ? [] : it.fuente).some(function (id) { return ids.indexOf(id) > -1; });
      });
    }
    var usos = conFuente(p.usos), preps = conFuente(p.preparaciones), partes = [];
    // Partes mencionadas, sin repetir: "Hojas y corteza" + "Hojas" -> Hojas, Corteza
    var vistas = {};
    usos.concat(preps).forEach(function (it) {
      String(it.parte || '').split(/,| y | o /).forEach(function (x) {
        x = x.trim(); if (!x) return;
        var k = x.toLowerCase().replace(/s$/, ''); // "Rama" y "Ramas" cuentan como una sola
        if (vistas[k]) return;
        vistas[k] = true; partes.push(x.charAt(0).toUpperCase() + x.slice(1));
      });
    });
    return {
      slug: p.slug || p.id, nombreComun: p.nombreComun, nombreCientifico: p.nombreCientifico, formaVida: p.formaVida,
      evidencia: p.evidencia || 'regional',
      foto: p.foto && p.foto.src ? p.foto : null,
      otrosNombres: conFuente(p.otrosNombres),
      descripcion: p.descripcion ? conFuente([p.descripcion])[0] || null : null,
      caracteristicas: conFuente(p.caracteristicas), distribucion: conFuente(p.distribucion),
      usos: usos, preparaciones: preps, precauciones: conFuente(p.precauciones), partes: partes
    };
  }

  /* ===== PIEZAS ===== */
  var EVIDENCIA = {
    misantla: ['Documentada en Misantla', 'Su presencia o su uso tradicional está documentado en el municipio de Misantla.'],
    sierra: ['Documentada en la Sierra de Misantla', 'Su uso está documentado en localidades de la Sierra de Misantla.'],
    regional: ['Registrada en otras localidades de Veracruz', 'Las fuentes consultadas no documentan su uso en Misantla; se presenta como información regional complementaria.']
  };
  function sello(evidencia) {
    var e = EVIDENCIA[evidencia] || EVIDENCIA.regional;
    var s = el('p', 'sello sello-' + evidencia);
    add(s, icono('hoja', 18), el('strong', '', e[0]));
    return add(el('div', 'sello-caja'), s, el('p', 'sello-nota', e[1]));
  }
  // Etiqueta de lugar: «Misantla · La Capilla» o el nombre de la otra localidad
  function etiquetaLugar(it) {
    if (it.ambito === 'misantla') {
      if (/^revisi/i.test(it.lugar || '')) return el('span', 'amb amb-nd', 'Revisión bibliográfica del estudio de Misantla');
      var extra = it.lugar && !/^misantla$/i.test(it.lugar) ? ' · ' + it.lugar.replace(/, Misantla$/i, '') : '';
      return el('span', 'amb amb-misantla', 'Misantla' + extra);
    }
    return el('span', 'amb amb-regional', it.lugar || 'Otra localidad de Veracruz');
  }
  function bloque(id, titulo, intro, contenido, clase, ico) {
    var s = el('section', 'ficha-bloque' + (clase ? ' ' + clase : '')); s.id = id; s.setAttribute('aria-labelledby', id + '-t');
    var enc = el('div', 'ficha-bloque-enc');
    var h = el('h2', ''); h.id = id + '-t';
    add(h, ico ? icono(ico, 26) : null, document.createTextNode(titulo));
    add(enc, h, intro ? el('p', 'ficha-intro', intro) : null);
    return add(s, enc, add(el('div', 'ficha-bloque-cuerpo'), contenido));
  }
  function tarjeta(it, clase) {
    var c = el('article', 'uso-card ' + (clase || ''));
    var top = el('div', 'uso-top'); add(top, etiquetaLugar(it));
    add(c, top, el('p', 'uso-texto', it.texto));
    if (it.parte) c.appendChild(add(el('p', 'uso-parte'), el('span', '', 'Parte de la planta: '), el('strong', '', it.parte)));
    return c;
  }
  // Agrupa por ámbito: primero lo documentado en Misantla y después lo de otras localidades
  function grupos(items, clase, titulos) {
    var c = el('div');
    [['misantla', titulos[0], null],
     ['regional', titulos[1], 'Información complementaria de estudios realizados fuera de Misantla.']
    ].forEach(function (g) {
      var lista = items.filter(function (i) { return (i.ambito === 'misantla') === (g[0] === 'misantla'); });
      if (!lista.length) return;
      var gr = el('div', 'grupo');
      add(gr, el('h3', 'grupo-titulo', g[1]), g[2] ? el('p', 'grupo-nota', g[2]) : null);
      var rej = el('div', 'tarjetas');
      lista.forEach(function (it) { rej.appendChild(tarjeta(it, clase)); });
      c.appendChild(add(gr, rej));
    });
    return c;
  }

  /* ===== SECCIONES ===== */
  function secQueEs(p) {
    var c = el('div', 'que-es');
    if (p.descripcion) c.appendChild(el('p', 'lead-ficha', p.descripcion.texto));
    var dl = el('dl', 'carac');
    function fila(r, v, cls) { add(dl, add(el('div', cls || ''), el('dt', '', r), el('dd', '', v))); }
    fila('Nombre común', p.nombreComun);
    if (p.nombreCientifico) fila('Nombre científico', p.nombreCientifico, 'carac-cient');
    if (p.otrosNombres.length) fila('Otros nombres', p.otrosNombres.map(function (n) { return n.nombre; }).join(', '));
    p.caracteristicas.forEach(function (r) { fila(r.rasgo, r.valor); });
    c.appendChild(dl);
    return bloque('que-es', '¿Qué es esta planta?', null, c, 'ficha-tarjeta', 'hoja');
  }
  /* ¿Dónde se encuentra y cómo se consigue? Cuatro apartados (solo los que tienen información):
     A. Presencia en Misantla (tipo presencia), B. Lugares donde puede encontrarse (habitat),
     C. ¿Cómo se puede conseguir? (obtencion), D. Presencia en otras localidades de Veracruz (ámbito regional). */
  function localidades(lugar) { // "Tapapolum, La Capilla y cabecera municipal" -> etiquetas
    return String(lugar || '').split(/,\s*|\s+y\s+/).map(function (x) { return x.trim(); })
      .filter(function (x) { return x && !/^misantla$/i.test(x); })
      .map(function (x) { return x.charAt(0).toUpperCase() + x.slice(1); });
  }
  function apartado(letra, titulo, nota, contenido) {
    var gr = el('div', 'grupo apartado');
    add(gr, add(el('h3', 'grupo-titulo'), el('span', 'apartado-letra', letra), document.createTextNode(titulo)),
        nota ? el('p', 'grupo-nota', nota) : null, contenido);
    return gr;
  }
  function secDonde(p) {
    var c = el('div');
    var tipo = function (d) { return d.tipo || 'presencia'; };
    var mis = p.distribucion.filter(function (d) { return d.ambito === 'misantla'; });
    var presencia = mis.filter(function (d) { return tipo(d) === 'presencia'; });
    var habitat = mis.filter(function (d) { return tipo(d) === 'habitat'; });
    var obtencion = mis.filter(function (d) { return tipo(d) === 'obtencion'; });
    var otras = p.distribucion.filter(function (d) { return d.ambito !== 'misantla'; });

    // A. Presencia en Misantla
    var a;
    if (presencia.length) {
      a = el('div', 'tarjetas tarjetas-anchas');
      presencia.forEach(function (d) {
        var card = el('article', 'lugar');
        var locs = localidades(d.lugar);
        var top = add(el('div', 'lugar-top'), icono('pin', 18), el('strong', 'lugar-titulo', locs.length ? 'Localidades del municipio' : 'Municipio de Misantla'));
        card.appendChild(top);
        if (locs.length) {
          var ul = el('ul', 'localidades'); ul.setAttribute('aria-label', 'Localidades de Misantla');
          locs.forEach(function (x) { ul.appendChild(el('li', 'amb amb-misantla', x)); });
          card.appendChild(ul);
        }
        card.appendChild(el('p', '', d.texto));
        a.appendChild(card);
      });
    } else {
      a = add(el('div', 'uso-vacio'), el('p', '', 'Las fuentes consultadas no registran esta planta en el municipio de Misantla.'));
    }
    c.appendChild(apartado('A', 'Presencia en Misantla', null, a));

    // B y C. Dónde crece y cómo se consigue
    function lista(items, ico) {
      var ul = el('ul', 'datos-lista');
      items.forEach(function (d) {
        var li = add(el('li'), icono(ico, 20), add(el('div'), el('p', '', d.texto)));
        if (d.lugar && !/^misantla$/i.test(d.lugar)) li.lastChild.appendChild(el('span', 'amb amb-misantla', d.lugar));
        ul.appendChild(li);
      });
      return ul;
    }
    if (habitat.length) c.appendChild(apartado('B', 'Lugares donde puede encontrarse', null, lista(habitat, 'hoja')));
    if (obtencion.length) c.appendChild(apartado(habitat.length ? 'C' : 'B', '¿Cómo se puede conseguir?', null, lista(obtencion, 'canasta')));
    if (!habitat.length && !obtencion.length) {
      c.appendChild(apartado('B', 'Lugares donde puede encontrarse y cómo se consigue', null,
        add(el('div', 'uso-vacio'), el('p', '', 'No se cuenta con información local suficiente para precisar los lugares donde se encuentra o las formas de conseguirla.'))));
    }

    // D. Otras localidades de Veracruz
    if (otras.length) {
      var letra = String.fromCharCode(65 + c.children.length);
      var rej = el('div', 'tarjetas tarjetas-anchas');
      otras.forEach(function (d) {
        rej.appendChild(add(el('article', 'lugar lugar-regional'),
          add(el('div', 'lugar-top'), icono('pin', 18), etiquetaLugar(d)), el('p', '', d.texto)));
      });
      c.appendChild(apartado(letra, 'Presencia en otras localidades de Veracruz',
        'Registros de estudios realizados fuera de Misantla. Son información complementaria y no confirman la presencia de la planta en el municipio.', rej));
    }
    return bloque('donde', '¿Dónde se encuentra y cómo se consigue?', null, c, 'ficha-tarjeta', 'pin');
  }
  function secUsos(p) {
    var c = p.usos.length ? grupos(p.usos, '', ['Usos documentados en Misantla', 'Usos documentados en otras localidades de Veracruz'])
      : add(el('div', 'uso-vacio'), el('p', '', 'Las fuentes consultadas no especifican para qué se utiliza esta planta.'));
    return bloque('usos', 'Usos tradicionales',
      'Prácticas tradicionales reportadas por las fuentes consultadas. Describen cómo se ha usado la planta en la región; no son recomendaciones médicas ni prueban su eficacia.',
      c, 'ficha-destacada', 'hoja');
  }
  function secPreparaciones(p) {
    if (!p.preparaciones.length) return null;
    return bloque('preparaciones', 'Preparaciones tradicionales',
      'Formas de preparación documentadas, sin cantidades ni indicaciones para su consumo.',
      grupos(p.preparaciones, 'prep', ['En Misantla', 'En otras localidades de Veracruz']), 'ficha-tarjeta', 'olla');
  }
  function secPrecauciones(p) {
    if (!p.precauciones.length) return null;
    return bloque('precauciones', 'Precauciones',
      'Advertencias señaladas por las fuentes consultadas. Que una planta sea de uso tradicional no significa que sea inofensiva.',
      grupos(p.precauciones, 'precaucion', ['Señaladas en el estudio de Misantla', 'Señaladas en estudios de otras localidades']), 'ficha-tarjeta ficha-alerta', 'alerta');
  }

  /* ===== CABECERA: fotografía y nombres ===== */
  function cabecera(p) {
    var h = el('header', 'ficha-cab');
    var fig = el('figure', 'ficha-foto');
    var slot = el('div', 'foto-slot');
    slot.setAttribute('data-planta', p.slug); // identificador de la fotografía (assets/images/plantas/)
    fig.appendChild(slot);
    if (p.foto) {
      var img = el('img'); img.alt = p.foto.alt || ''; img.width = 400; img.height = 500; img.hidden = true;
      // Si el archivo no existe o no carga, se conserva el espacio limpio (sin imagen rota)
      img.addEventListener('load', function () { img.hidden = false; slot.classList.add('con-foto'); }, { once: true });
      img.addEventListener('error', function () { img.remove(); }, { once: true });
      slot.appendChild(img); img.src = p.foto.src;
    }

    var id = el('div', 'ficha-id');
    add(id, el('p', 'etiqueta', p.formaVida ? p.formaVida + ' medicinal' : 'Planta medicinal'), el('h1', '', p.nombreComun),
        p.nombreCientifico ? el('p', 'cientifico', p.nombreCientifico) : el('p', 'cientifico sin-nombre', 'Nombre científico no registrado en las fuentes'));
    if (p.otrosNombres.length) {
      var ul = el('ul', 'etiquetas'); ul.setAttribute('aria-label', 'Otros nombres');
      p.otrosNombres.forEach(function (n) { ul.appendChild(el('li', 'tag', n.nombre)); });
      add(id, el('p', 'rotulo', 'También conocida como'), ul);
    }
    var e = EVIDENCIA[p.evidencia] || EVIDENCIA.regional;
    add(id, el('p', 'rotulo', 'Relación con Misantla'), add(el('p', 'sello sello-' + p.evidencia), icono('hoja', 18), el('strong', '', e[0])));
    if (p.partes.length) {
      var l = el('p', 'partes'); p.partes.forEach(function (x) { l.appendChild(el('span', 'tag tag-claro', x)); });
      add(id, el('p', 'rotulo', 'Partes de la planta que se mencionan'), l);
    }
    var a = el('a', 'btn btn-primario', 'Ver usos tradicionales'); a.href = '#usos';
    var b = el('a', 'btn btn-sec', 'Volver al catálogo'); b.href = 'plantas.html';
    id.appendChild(add(el('div', 'acciones'), a, b));
    return add(h, fig, id);
  }

  /* ===== PÁGINA ===== */
  function pintar(p) {
    document.title = p.nombreComun + ' | MEDIPLANT';
    var meta = document.querySelector('meta[name="description"]');
    if (meta && p.descripcion) meta.setAttribute('content', p.descripcion.texto.slice(0, 155));
    raiz.textContent = '';
    var migas = el('nav', 'migas'); migas.setAttribute('aria-label', 'Ruta de navegación');
    var ol = el('ol');
    [['Inicio', 'index.html'], ['Plantas medicinales', 'plantas.html']].forEach(function (m) {
      var a = el('a', '', m[0]); a.href = m[1]; ol.appendChild(add(el('li'), a));
    });
    var sp = el('span', '', p.nombreComun); sp.setAttribute('aria-current', 'page');
    migas.appendChild(add(ol, add(el('li'), sp)));
    raiz.appendChild(migas);
    raiz.appendChild(cabecera(p));

    var secs = [['¿Qué es?', secQueEs(p)], ['Dónde se encuentra y cómo se consigue', secDonde(p)], ['Usos tradicionales', secUsos(p)],
                ['Preparaciones', secPreparaciones(p)], ['Precauciones', secPrecauciones(p)]].filter(function (s) { return s[1]; });
    var nav = el('nav', 'indice'); nav.setAttribute('aria-label', 'Apartados de la ficha');
    secs.forEach(function (s) { var a = el('a', '', s[0]); a.href = '#' + s[1].id; nav.appendChild(a); });
    raiz.appendChild(nav);
    secs.forEach(function (s) { raiz.appendChild(s[1]); });

    var f = el('a', '', 'Fuentes de información'); f.href = 'fuentes.html';
    raiz.appendChild(add(el('p', 'nota-fuentes'),
      document.createTextNode('Las referencias completas de los estudios y notas en que se basa esta ficha se reúnen en la sección '), f,
      document.createTextNode('.')));
    raiz.appendChild(add(el('aside', 'aviso'), el('h2', '', 'Aviso informativo'),
      el('p', '', 'MEDIPLANT es un proyecto informativo y educativo. Los usos descritos son prácticas tradicionales documentadas, no tratamientos recomendados. Esta información no sustituye la valoración ni las indicaciones de profesionales de la salud.')));
  }
  function mensaje(titulo, texto, clase) {
    document.title = titulo + ' | MEDIPLANT';
    raiz.textContent = '';
    var a = el('a', 'btn ' + clase, 'Volver al catálogo'); a.href = 'plantas.html';
    raiz.appendChild(add(el('div', 'vacio'), el('h1', 'h-vacio', titulo), el('p', '', texto), a));
  }

  var slug = new URLSearchParams(location.search).get('planta');
  (slug ? obtenerPlanta(slug) : Promise.resolve(null))
    .then(function (p) {
      if (p) {
        pintar(p);
        // Si el enlace apunta a un apartado (#usos, #donde...), se muestra al terminar de dibujar la ficha
        var destino = location.hash && document.getElementById(location.hash.slice(1));
        if (destino) destino.scrollIntoView();
        return;
      }
      mensaje('No encontramos esta planta', 'El enlace puede estar incompleto o la planta no forma parte del catálogo.', 'btn-primario'); })
    .catch(function (e) {
      if (window.console) console.error('MEDIPLANT:', e);
      mensaje('No se pudo cargar la ficha', 'Hubo un problema al consultar la información. Intenta de nuevo en unos minutos.', 'btn-sec');
    });
})();
