<?php
/* MEDIPLANT - utilidades comunes de la API: configuración, conexión PDO y respuestas JSON.
 * Las credenciales se leen de un archivo FUERA de la carpeta pública (ver config/mediplant-config.ejemplo.php). */

declare(strict_types=1);

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === basename(__FILE__)) {
    http_response_code(404);
    exit;
}

/** Envía una respuesta JSON y termina. */
function responder(int $codigo, $datos): void
{
    http_response_code($codigo);
    header('Content-Type: application/json; charset=utf-8');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: no-store');
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Respuesta de error con mensaje para el usuario (sin detalles internos). */
function error_api(int $codigo, string $mensaje): void
{
    responder($codigo, ['error' => $mensaje]);
}

/** Solo se aceptan consultas GET (la API es de lectura). */
function solo_get(): void
{
    $metodo = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($metodo !== 'GET' && $metodo !== 'HEAD') {
        header('Allow: GET, HEAD');
        error_api(405, 'Método no permitido.');
    }
}

/** Carga la configuración desde la variable de entorno MEDIPLANT_CONFIG o, si no existe,
 *  desde la carpeta que contiene a la raíz web. Ejemplo con XAMPP:
 *  api/ = C:\xampp\htdocs\mediplant\api  ->  C:\xampp\mediplant-config.php (fuera de htdocs). */
function cargar_config(): array
{
    $ruta = getenv('MEDIPLANT_CONFIG') ?: dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'mediplant-config.php';
    if (!is_file($ruta)) {
        error_log('MEDIPLANT: no se encontró el archivo de configuración en ' . $ruta);
        error_api(500, 'El servidor no está configurado.');
    }
    $cfg = require $ruta;
    if (!is_array($cfg)) {
        error_api(500, 'El servidor no está configurado.');
    }
    return $cfg;
}

/** Devuelve una conexión PDO reutilizable (consultas preparadas reales, errores como excepciones). */
function conexion(): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }
    $cfg = cargar_config();
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $cfg['host'] ?? '127.0.0.1', (int)($cfg['puerto'] ?? 3306), $cfg['base'] ?? 'mediplant');
    try {
        $pdo = new PDO($dsn, (string)($cfg['usuario'] ?? ''), (string)($cfg['clave'] ?? ''), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
    } catch (PDOException $e) {
        error_log('MEDIPLANT: error de conexión: ' . $e->getMessage());
        error_api(503, 'La base de datos no está disponible en este momento.');
    }
    return $pdo;
}

/** Ejecuta la función dada y convierte cualquier excepción en un error 500 controlado. */
function ejecutar(callable $fn): void
{
    try {
        $fn();
    } catch (Throwable $e) {
        error_log('MEDIPLANT: ' . $e->getMessage());
        error_api(500, 'Ocurrió un error al consultar la información.');
    }
}

/** Convierte 0/1 de MySQL en booleano. */
function bool_db($v): bool
{
    return (int)$v === 1;
}
