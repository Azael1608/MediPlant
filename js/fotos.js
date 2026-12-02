
/* MEDIPLANT - SISTEMA DE FOTOGRAFIAS */
(function () {
  'use strict';

  var CARPETAS = {
    plantas: 'assets/images/plantas/',
    sitio: 'assets/images/sitio/'
  };

  var fotos = window.MEDIPLANT_FOTOS || { plantas: {}, sitio: {} };

  function limpio(v) {
    return typeof v === 'string' ? v.trim() : '';
  }

  // Busca la fotografía sin exigir créditos completos
  function buscar(grupo, clave) {
    var f = (fotos[grupo] || {})[clave];

    if (!f || !limpio(f.archivo)) return null;

    if (/[\/\\]|\.\./.test(f.archivo)) return null;

    return {
      src: CARPETAS[grupo] + limpio(f.archivo),
      alt: limpio(f.alt) || 'Fotografía de MEDIPLANT',
      procedencia: limpio(f.procedencia),
      autor: limpio(f.autor),
      licencia: limpio(f.licencia),
      permiso: limpio(f.permiso)
    };
  }

  // Aplica fotografías a las plantas
  function aplicar(p) {
    if (!p) return p;

    var f = buscar('plantas', p.slug || p.id);

    if (!f) return p;

    var copia = Object.assign({}, p);
    copia.foto = f;
    copia.imagen = f.src;
    copia.alt = f.alt;

    return copia;
  }

  // Aplica fotografías estáticas del HTML
  function aplicarEstaticas() {
    var imgs = document.querySelectorAll('img[data-foto]');

    Array.prototype.forEach.call(imgs, function (img) {
      var par = img.getAttribute('data-foto').split(':');
      var f = buscar(par[0] === 'planta' ? 'plantas' : par[0], par[1]);

      if (!f) return;

      img.addEventListener('load', function () {
        img.hidden = false;
      }, { once: true });

      img.addEventListener('error', function () {
        img.hidden = true;
        console.warn('MEDIPLANT: no se pudo cargar la imagen:', f.src);
      }, { once: true });

      img.alt = f.alt;
      img.src = f.src;
    });
  }

  // Muestra créditos únicamente cuando existan
  function listarCreditos() {
    var caja = document.getElementById('creditosFotos');

    if (!caja) return;

    var ul = document.createElement('ul');
    ul.className = 'creditos-lista';

    ['plantas', 'sitio'].forEach(function (g) {
      Object.keys(fotos[g] || {}).forEach(function (clave) {
        var f = buscar(g, clave);

        if (!f) return;

        var datos = [f.autor, f.procedencia, f.licencia || f.permiso].filter(Boolean);

        if (!datos.length) return;

        var li = document.createElement('li');
        var s = document.createElement('strong');

        s.textContent = f.alt;
        li.appendChild(s);

        li.appendChild(document.createTextNode(': ' + datos.join(' · ')));
        ul.appendChild(li);
      });
    });

    if (ul.children.length) {
      caja.appendChild(ul);
      caja.hidden = false;
    }
  }

  window.MediplantFotos = { aplicar: aplicar };

  function iniciar() {
    aplicarEstaticas();
    listarCreditos();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

})();
