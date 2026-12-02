<?php
/* MEDIPLANT - GET api/plantas.php
 * Lista de plantas publicadas para el catálogo (js/plantas.js).
 * Respuesta: [{ id, nombreComun, nombreCientifico, formaVida, evidencia, imagen, alt,
 *               estadoBotanico, estadoLocal, demo, otrosNombres: ["..."] }] */

declare(strict_types=1);
require __DIR__ . '/conexion.php';

solo_get();
ejecutar(function (): void {
    $db = conexion();

    $plantas = $db->query(
        'SELECT p.id, p.slug, p.nombre_comun, p.nombre_cientifico, p.forma_vida, p.evidencia,
                p.estado_botanico, p.estado_local, p.demo, i.ruta, i.alt
           FROM plantas p
           LEFT JOIN imagenes i ON i.planta_id = p.id AND i.principal = 1 AND i.provisional = 0
          WHERE p.publicada = 1
          ORDER BY p.orden, p.nombre_comun'
    )->fetchAll();

    // Nombres locales (solo para la búsqueda). La FK de fuente garantiza que todos tienen fuente.
    $nombres = [];
    foreach ($db->query('SELECT planta_id, nombre FROM nombres_locales ORDER BY orden, id') as $n) {
        $nombres[(int)$n['planta_id']][] = $n['nombre'];
    }

    // Textos de usos tradicionales (solo para buscar por padecimiento, p. ej. "espanto" o "diarrea")
    $usos = [];
    foreach ($db->query('SELECT planta_id, texto FROM usos ORDER BY orden, id') as $u) {
        $usos[(int)$u['planta_id']][] = $u['texto'];
    }

    $salida = [];
    foreach ($plantas as $p) {
        $salida[] = [
            'id'               => $p['slug'],
            'nombreComun'      => $p['nombre_comun'],
            'nombreCientifico' => $p['nombre_cientifico'],
            'formaVida'        => $p['forma_vida'],
            'evidencia'        => $p['evidencia'],
            'imagen'           => $p['ruta'],
            'alt'              => $p['alt'] ?? '',
            'estadoBotanico'   => $p['estado_botanico'],
            'estadoLocal'      => $p['estado_local'],
            'demo'             => bool_db($p['demo']),
            'otrosNombres'     => $nombres[(int)$p['id']] ?? [],
            'usosTexto'        => implode(' ', $usos[(int)$p['id']] ?? []),
        ];
    }
    responder(200, $salida);
});
