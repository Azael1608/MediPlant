-- MEDIPLANT - usuario de solo lectura para la API (ejecutar como root DESPUÉS de mediplant.sql).
-- Cambia 'CAMBIA_ESTA_CLAVE' por una contraseña propia y usa la misma en mediplant-config.php.
CREATE USER IF NOT EXISTS 'mediplant_lectura'@'localhost' IDENTIFIED BY 'CAMBIA_ESTA_CLAVE';
GRANT SELECT ON mediplant.* TO 'mediplant_lectura'@'localhost';
FLUSH PRIVILEGES;
