/* MEDIPLANT - capa de datos compartida por el catálogo (plantas.js) y la ficha (ficha.js).
   Decide de dónde salen los datos:
     'api'  -> siempre de la API PHP/MySQL (api/plantas.php y api/planta.php)
     'demo' -> siempre de js/datos-plantas.js (window.PLANTAS_DEMO)
     'auto' -> API si hay servidor con PHP; si la página se abre con file:// o la API no
               responde con JSON (por ejemplo, un servidor sin PHP), usa los datos de demostración.
   'auto' sirve tanto para abrir los archivos directamente como para XAMPP. Usa 'api' solo si quieres
   que un fallo de PHP se muestre como error en lugar de usar el respaldo. */
(function () {
  'use strict';
  var MODO = 'auto';
  var API = 'api/';

  function demo() { return window.PLANTAS_DEMO || []; }

  // Error de "API no disponible" (red caída, sin PHP, respuesta no JSON): permite usar la demo en modo auto
  function NoDisponible(msg) { this.message = msg; this.noDisponible = true; }
  NoDisponible.prototype = Object.create(Error.prototype);

  function pedir(ruta) {
    return fetch(API + ruta, { headers: { Accept: 'application/json' } }).catch(function () {
      throw new NoDisponible('No se pudo contactar la API.');
    }).then(function (r) {
      var tipo = r.headers.get('Content-Type') || '';
      if (tipo.indexOf('application/json') < 0) throw new NoDisponible('La API no devolvió JSON.');
      return r.json().then(function (cuerpo) { return { estado: r.status, cuerpo: cuerpo }; });
    });
  }

  function usarApi() { return MODO === 'api' || (MODO === 'auto' && location.protocol !== 'file:'); }

  function conRespaldo(promesa, respaldo) {
    return promesa.catch(function (e) {
      if (MODO === 'auto' && e && e.noDisponible && window.PLANTAS_DEMO) {
        if (window.console) console.info('MEDIPLANT: API no disponible; se usan los datos locales (js/datos-plantas.js).');
        return respaldo();
      }
      throw e;
    });
  }

  // Fotografías reales de assets/images/creditos.js (js/fotos.js), si están completas
  function conFoto(p) { return window.MediplantFotos ? window.MediplantFotos.aplicar(p) : p; }

  // Error del servidor (5xx: falta la configuración o MySQL está apagado). En modo auto se usan los datos
  // locales para que la página siga funcionando, y se avisa en la consola (F12) para poder corregirlo.
  function errorServidor(r) {
    var msg = (r.cuerpo && r.cuerpo.error) || 'Error ' + r.estado;
    if (r.estado >= 500) {
      if (window.console) console.warn('MEDIPLANT: la API respondió "' + msg + '" (' + r.estado + '). Revisa MySQL y mediplant-config.php.');
      return new NoDisponible(msg);
    }
    return new Error(msg);
  }

  function lista() {
    if (!usarApi()) return Promise.resolve(demo());
    return conRespaldo(pedir('plantas.php').then(function (r) {
      if (r.estado !== 200 || !Array.isArray(r.cuerpo)) throw errorServidor(r);
      return r.cuerpo;
    }), function () { return demo(); });
  }
  function planta(slug) {
    function local() { return demo().filter(function (x) { return (x.slug || x.id) === slug; })[0] || null; }
    if (!usarApi()) return Promise.resolve(local());
    return conRespaldo(pedir('planta.php?slug=' + encodeURIComponent(slug)).then(function (r) {
      if (r.estado === 404 || r.estado === 400) return null;
      if (r.estado !== 200) throw errorServidor(r);
      return r.cuerpo;
    }), local);
  }

  window.MediplantDatos = {
    // Lista para el catálogo. Rechaza la promesa si hay un error que debe mostrarse.
    lista: function () { return lista().then(function (l) { return l.map(conFoto); }); },
    // Una planta por slug. Resuelve null si no existe.
    planta: function (slug) { return planta(slug).then(conFoto); }
  };
})();
