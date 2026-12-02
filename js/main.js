/* MEDIPLANT - comportamiento de la página de inicio */
(function () {
  'use strict';
  var cabecera = document.getElementById('cabecera');
  var boton = document.getElementById('menuBtn');
  var menu = document.getElementById('menu');

  // Menú móvil: abre/cierra, actualiza aria-expanded; Escape lo cierra y devuelve el foco al botón
  function alternar(abrir) {
    boton.setAttribute('aria-expanded', abrir);
    boton.querySelector('.visually-hidden').textContent = abrir ? 'Cerrar menú' : 'Abrir menú';
    menu.classList.toggle('abierto', abrir);
  }
  boton.addEventListener('click', function () {
    alternar(boton.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && boton.getAttribute('aria-expanded') === 'true') {
      alternar(false); boton.focus();
    }
  });
  menu.addEventListener('click', function (e) {
    if (e.target.closest('a')) alternar(false);
  });
  window.matchMedia('(min-width: 821px)').addEventListener('change', function () { alternar(false); });

  // Cabecera: borde y sombra sutil al desplazarse
  function alScroll() { cabecera.classList.toggle('scrolled', window.scrollY > 10); }
  window.addEventListener('scroll', alScroll, { passive: true });
  alScroll();
})();
