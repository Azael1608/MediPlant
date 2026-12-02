<?php
/* MEDIPLANT - PLANTILLA de configuración de la base de datos.
 *
 * NO pongas contraseñas reales en este archivo ni lo subas con ellas.
 * 1. Copia este archivo FUERA de la carpeta pública del servidor con el nombre
 *    mediplant-config.php. Con XAMPP y el proyecto en C:\xampp\htdocs\mediplant,
 *    la ubicación por defecto es:  C:\xampp\mediplant-config.php
 *    (la carpeta que contiene a htdocs; ver cargar_config() en api/conexion.php).
 * 2. O bien define la variable de entorno MEDIPLANT_CONFIG con la ruta completa del archivo.
 * 3. Cambia los valores de abajo por los de tu servidor.
 */
return [
    'host'     => '127.0.0.1',
    'puerto'   => 3306,
    'base'     => 'mediplant',
    'usuario'  => 'mediplant_lectura',   // usuario con permiso SOLO de SELECT (ver README)
    'clave'    => 'CAMBIA_ESTA_CLAVE',
];
