/* MEDIPLANT - página de inicio: plantas destacadas y cifras, a partir de los mismos datos del catálogo
   (API PHP/MySQL o js/datos-plantas.js, mediante js/datos.js). */
(function () {
  'use strict';
  var DESTACADAS = ['cachichin', 'capulin-de-mayo', 'albahaca', 'ruda', 'sauco', 'huichin', 'mozote-blanco', 'hierba-del-negro'];
  var lista = document.getElementById('destacadas');

  function el(tag, clase, texto) {
    var e = document.createElement(tag);
    if (clase) e.className = clase;
    if (texto) e.textContent = texto;
    return e;
  }
  function tarjeta(p) {
    var li = el('li'), art = el('article', 'planta'), slot = el('div', 'foto-slot');
    slot.setAttribute('data-planta', p.id);
    if (p.imagen) {
      var img = el('img'); img.alt = p.alt || ''; img.loading = 'lazy'; img.width = 400; img.height = 500;
      img.addEventListener('error', function () { img.remove(); }, { once: true });
      img.src = p.imagen; slot.appendChild(img);
    }
    var c = el('div', 'planta-cuerpo');
    c.appendChild(el('h3', '', p.nombreComun));
    if (p.nombreCientifico) c.appendChild(el('p', 'cientifico', p.nombreCientifico));
    var a = el('a', 'enlace', 'Ver ficha'); a.href = 'detalle-planta.html?planta=' + encodeURIComponent(p.id);
    a.appendChild(el('span', 'visually-hidden', ': ' + p.nombreComun));
    c.appendChild(a);
    art.appendChild(slot); art.appendChild(c); li.appendChild(art);
    return li;
  }

  window.MediplantDatos.lista().then(function (datos) {
    datos = datos || [];
    var porId = {};
    datos.forEach(function (p) { porId[p.id] = p; });
    DESTACADAS.forEach(function (id) { if (porId[id]) lista.appendChild(tarjeta(porId[id])); });
    var cifras = {
      total: datos.length,
      misantla: datos.filter(function (p) { return p.evidencia === 'misantla' || p.evidencia === 'sierra'; }).length
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-cifra]'), function (n) {
      var v = cifras[n.getAttribute('data-cifra')];
      if (v) n.textContent = v;
    });
  }).catch(function (e) {
    if (window.console) console.error('MEDIPLANT:', e);
    lista.hidden = true;
  });
})();
