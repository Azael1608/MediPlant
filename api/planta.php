<?php
/* MEDIPLANT - GET api/planta.php?slug=sabila
 * Ficha completa de una planta con el contrato de datos que espera js/ficha.js (ver CLAUDE.md).
 * Cada dato conserva su fuente_id; la bibliografía completa se muestra solo en fuentes.html.
 * Códigos: 200 ficha | 400 slug inválido | 404 no existe | 405 método | 5xx error del servidor. */

declare(strict_types=1);
require __DIR__ . '/conexion.php';

solo_get();

$slug = isset($_GET['slug']) ? (string)$_GET['slug'] : '';
if (!preg_match('/^[a-z0-9-]{1,80}$/', $slug)) {
    error_api(400, 'Identificador de planta no válido.');
}

ejecutar(function () use ($slug): void {
    $db = conexion();

    $st = $db->prepare(
        'SELECT id, slug, nombre_comun, nombre_cientifico, forma_vida, evidencia, estado_botanico, estado_local, demo
           FROM plantas WHERE slug = :slug AND publicada = 1'
    );
    $st->execute([':slug' => $slug]);
    $p = $st->fetch();
    if (!$p) {
        error_api(404, 'Planta no encontrada.');
    }
    $pid = (int)$p['id'];

    /* Lee una tabla de datos de la planta (nombre de tabla fijo en el código, nunca del usuario). */
    $leer = function (string $tabla, string $campos) use ($db, $pid): array {
        $st = $db->prepare("SELECT id, $campos, fuente_id FROM $tabla WHERE planta_id = :pid ORDER BY orden, id");
        $st->execute([':pid' => $pid]);
        return $st->fetchAll();
    };

    // Fuentes adicionales de un dato (tabla puente dato_fuentes)
    $stExtra = $db->prepare('SELECT fuente_id FROM dato_fuentes WHERE tabla = :t AND dato_id = :d ORDER BY fuente_id');

    // Fuentes usadas por la planta (id global)
    $mapa = [];
    $fuentesDe = function (string $tabla, array $fila) use (&$mapa, $stExtra): array {
        $stExtra->execute([':t' => $tabla, ':d' => (int)$fila['id']]);
        $ids = array_merge([(int)$fila['fuente_id']], array_map('intval', $stExtra->fetchAll(PDO::FETCH_COLUMN)));
        $locales = [];
        foreach (array_unique($ids) as $g) {
            if (!isset($mapa[$g])) {
                $mapa[$g] = $g; // se conserva el id global: coincide con la numeración de fuentes.html
            }
            $locales[] = $mapa[$g];
        }
        return $locales;
    };
    $lugar = fn(array $f) => $f['lugar'] !== null && $f['lugar'] !== '' ? $f['lugar'] : null;

    $otros = array_map(fn($f) => [
        'nombre' => $f['nombre'], 'ambito' => $f['ambito'], 'lugar' => $lugar($f),
        'fuente' => $fuentesDe('nombres_locales', $f),
    ], $leer('nombres_locales', 'nombre, ambito, lugar'));

    $desc = $leer('descripciones', 'texto');
    $descripcion = $desc ? ['texto' => $desc[0]['texto'], 'fuente' => $fuentesDe('descripciones', $desc[0])] : null;

    $caracteristicas = array_map(fn($f) => [
        'rasgo' => $f['rasgo'], 'valor' => $f['valor'], 'fuente' => $fuentesDe('caracteristicas', $f),
    ], $leer('caracteristicas', 'rasgo, valor'));

    $distribucion = array_map(fn($f) => [
        'tipo' => $f['tipo'], 'ambito' => $f['ambito'], 'lugar' => $lugar($f), 'texto' => $f['texto'], 'fuente' => $fuentesDe('distribuciones', $f),
    ], $leer('distribuciones', 'tipo, ambito, lugar, texto'));

    $usos = array_map(fn($f) => [
        'texto' => $f['texto'], 'parte' => $f['parte'], 'ambito' => $f['ambito'], 'lugar' => $lugar($f),
        'fuente' => $fuentesDe('usos', $f),
    ], $leer('usos', 'texto, parte, ambito, lugar'));

    $preparaciones = array_map(fn($f) => [
        'texto' => $f['texto'], 'contexto' => $f['contexto'], 'parte' => $f['parte'], 'ambito' => $f['ambito'],
        'lugar' => $lugar($f), 'fuente' => $fuentesDe('preparaciones', $f),
    ], $leer('preparaciones', 'texto, contexto, parte, ambito, lugar'));

    $precauciones = array_map(fn($f) => [
        'texto' => $f['texto'], 'ambito' => $f['ambito'], 'lugar' => $lugar($f), 'fuente' => $fuentesDe('precauciones', $f),
    ], $leer('precauciones', 'texto, ambito, lugar'));

    // Fuentes usadas por esta planta
    $fuentes = [];
    if ($mapa) {
        $marcas = implode(',', array_fill(0, count($mapa), '?'));
        $st = $db->prepare("SELECT id, tipo, alcance, lugar, cita, url, informante, consentimiento, demo
                              FROM fuentes WHERE id IN ($marcas)");
        $st->execute(array_keys($mapa));
        foreach ($st as $f) {
            $esConocimiento = $f['tipo'] === 'conocimiento';
            $fuentes[] = [
                'id' => $mapa[(int)$f['id']], 'tipo' => $f['tipo'], 'alcance' => $f['alcance'], 'lugar' => $lugar($f),
                'cita' => $f['cita'], 'url' => $f['url'],
                // Solo se envían informante/consentimiento en conocimiento recopilado
                'informante' => $esConocimiento ? $f['informante'] : null,
                'consentimiento' => $esConocimiento ? $f['consentimiento'] : null,
                'demo' => bool_db($f['demo']),
            ];
        }
        usort($fuentes, fn($a, $b) => $a['id'] <=> $b['id']);
    }

    // Imagen principal
    $st = $db->prepare('SELECT ruta, alt, procedencia, autor, licencia, permiso, provisional
                          FROM imagenes WHERE planta_id = :pid AND principal = 1 AND provisional = 0 ORDER BY id LIMIT 1');
    $st->execute([':pid' => $pid]);
    $img = $st->fetch();
    $foto = $img ? [
        'src' => $img['ruta'], 'alt' => $img['alt'], 'provisional' => bool_db($img['provisional']),
        'procedencia' => $img['procedencia'], 'autor' => $img['autor'], 'licencia' => $img['licencia'], 'permiso' => $img['permiso'],
    ] : null; // sin fotografía real: la ficha muestra un espacio limpio

    responder(200, [
        'slug' => $p['slug'], 'demo' => bool_db($p['demo']),
        'nombreComun' => $p['nombre_comun'], 'nombreCientifico' => $p['nombre_cientifico'], 'formaVida' => $p['forma_vida'], 'evidencia' => $p['evidencia'],
        'estadoBotanico' => $p['estado_botanico'], 'estadoLocal' => $p['estado_local'],
        'foto' => $foto,
        'otrosNombres' => $otros, 'descripcion' => $descripcion, 'caracteristicas' => $caracteristicas,
        'distribucion' => $distribucion, 'usos' => $usos, 'preparaciones' => $preparaciones,
        'precauciones' => $precauciones, 'fuentes' => $fuentes,
    ]);
});
