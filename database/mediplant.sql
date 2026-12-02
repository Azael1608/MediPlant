-- =====================================================================
-- MEDIPLANT - esquema de base de datos (MySQL 8 / MariaDB 10.4 o superior)
-- Crea la base y las tablas. Los datos se cargan después con database/datos.sql.
--
-- REGLA CENTRAL: cada dato de una planta tiene fuente_id NOT NULL con
-- clave foránea a `fuentes`. La base de datos impide guardar un dato sin
-- fuente. Si un dato tiene varias fuentes, se registran en `dato_fuentes`
-- (tabla puente) además de la fuente principal.
--
-- Uso: en phpMyAdmin > Importar, o en consola:
--   mysql -u root -p < database/mediplant.sql
--   mysql -u root -p < database/datos.sql
-- ATENCIÓN: borra y vuelve a crear la base `mediplant`.
-- =====================================================================

DROP DATABASE IF EXISTS mediplant;
CREATE DATABASE mediplant CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mediplant;

-- ---------------------------------------------------------------------
-- Fuentes: académicas, periodísticas o conocimiento tradicional recopilado
-- ---------------------------------------------------------------------
CREATE TABLE fuentes (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tipo           ENUM('academica','periodistica','conocimiento','otra') NOT NULL,
  alcance        ENUM('misantla','regional') NOT NULL,
  lugar          VARCHAR(160) NULL,          -- obligatorio si alcance = 'regional'
  cita           TEXT NOT NULL,              -- referencia completa, copiada del original
  url            VARCHAR(500) NULL,
  -- Solo para conocimiento recopilado. Nunca datos personales sin autorización:
  informante     VARCHAR(160) NULL,          -- 'Anónimo' o nombre autorizado
  consentimiento VARCHAR(255) NULL,          -- cómo y cuándo se obtuvo
  demo           TINYINT(1) NOT NULL DEFAULT 0,
  creado         TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_fuente_lugar CHECK (alcance = 'misantla' OR lugar IS NOT NULL),
  CONSTRAINT chk_fuente_consent CHECK (tipo <> 'conocimiento' OR (informante IS NOT NULL AND consentimiento IS NOT NULL))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Plantas
-- ---------------------------------------------------------------------
CREATE TABLE plantas (
  id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug              VARCHAR(80) NOT NULL UNIQUE,     -- se usa en la URL: ?planta=slug
  nombre_comun      VARCHAR(120) NOT NULL,
  nombre_cientifico VARCHAR(160) NULL,
  forma_vida        VARCHAR(60) NULL,                -- Hierba, Arbusto, Árbol...
  -- Relación documentada con Misantla: 'misantla' = una fuente menciona el municipio o una de sus localidades;
  -- 'sierra' = estudio de la Sierra de Misantla con lugar especificado; 'regional' = solo otras localidades de Veracruz
  evidencia         ENUM('misantla','sierra','regional') NOT NULL DEFAULT 'regional',
  estado_botanico   ENUM('no_verificada','propuesta','confirmada') NOT NULL DEFAULT 'no_verificada',
  estado_local      ENUM('sin_registro','regional','en_revision','verificada') NOT NULL DEFAULT 'sin_registro',
  demo              TINYINT(1) NOT NULL DEFAULT 0,
  publicada         TINYINT(1) NOT NULL DEFAULT 1,   -- 0 = no aparece en el sitio
  orden             SMALLINT NOT NULL DEFAULT 0,
  creado            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_slug CHECK (slug REGEXP '^[a-z0-9-]+$')
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Imágenes (una principal por planta; se registra autoría y permiso)
-- ---------------------------------------------------------------------
CREATE TABLE imagenes (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id   INT UNSIGNED NOT NULL,
  ruta        VARCHAR(255) NOT NULL,
  alt         VARCHAR(255) NOT NULL,
  procedencia VARCHAR(255) NULL,
  autor       VARCHAR(160) NULL,
  licencia    VARCHAR(160) NULL,
  permiso     VARCHAR(255) NULL,
  provisional TINYINT(1) NOT NULL DEFAULT 1,
  principal   TINYINT(1) NOT NULL DEFAULT 1,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Tablas de datos: todas con fuente_id NOT NULL y ámbito
-- ---------------------------------------------------------------------
CREATE TABLE nombres_locales (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  nombre    VARCHAR(120) NOT NULL,
  ambito    ENUM('misantla','regional') NOT NULL,
  lugar     VARCHAR(160) NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id),
  CONSTRAINT chk_nl_lugar CHECK (ambito = 'misantla' OR lugar IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE descripciones (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL UNIQUE,     -- una descripción por planta
  texto     TEXT NOT NULL,
  fuente_id INT UNSIGNED NOT NULL,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id)
) ENGINE=InnoDB;

CREATE TABLE caracteristicas (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  rasgo     VARCHAR(120) NOT NULL,
  valor     TEXT NOT NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id)
) ENGINE=InnoDB;

CREATE TABLE distribuciones (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  -- presencia = localidades donde se registró; habitat = dónde crece (silvestre, cultivada, huertos...);
  -- obtencion = cómo se consigue (cultivo, recolección, mercado). La ficha los muestra en apartados distintos.
  tipo      ENUM('presencia','habitat','obtencion') NOT NULL DEFAULT 'presencia',
  ambito    ENUM('misantla','regional') NOT NULL,
  lugar     VARCHAR(160) NULL,
  texto     TEXT NOT NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id),
  CONSTRAINT chk_dis_lugar CHECK (ambito = 'misantla' OR lugar IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE usos (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  texto     TEXT NOT NULL,                     -- "La fuente X reporta el uso tradicional de..."
  parte     VARCHAR(120) NULL,
  ambito    ENUM('misantla','regional') NOT NULL,
  lugar     VARCHAR(160) NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id),
  CONSTRAINT chk_uso_lugar CHECK (ambito = 'misantla' OR lugar IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE preparaciones (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  texto     TEXT NOT NULL,                     -- sin dosis ni cantidades
  contexto  VARCHAR(255) NULL,
  parte     VARCHAR(120) NULL,
  ambito    ENUM('misantla','regional') NOT NULL,
  lugar     VARCHAR(160) NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id),
  CONSTRAINT chk_prep_lugar CHECK (ambito = 'misantla' OR lugar IS NOT NULL)
) ENGINE=InnoDB;

CREATE TABLE precauciones (
  id        INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  planta_id INT UNSIGNED NOT NULL,
  texto     TEXT NOT NULL,
  ambito    ENUM('misantla','regional') NOT NULL,
  lugar     VARCHAR(160) NULL,
  fuente_id INT UNSIGNED NOT NULL,
  orden     SMALLINT NOT NULL DEFAULT 0,
  FOREIGN KEY (planta_id) REFERENCES plantas(id) ON DELETE CASCADE,
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id),
  CONSTRAINT chk_prec_lugar CHECK (ambito = 'misantla' OR lugar IS NOT NULL)
) ENGINE=InnoDB;

-- Fuentes adicionales de un dato (además de su fuente_id principal)
CREATE TABLE dato_fuentes (
  tabla     ENUM('nombres_locales','descripciones','caracteristicas','distribuciones','usos','preparaciones','precauciones') NOT NULL,
  dato_id   INT UNSIGNED NOT NULL,
  fuente_id INT UNSIGNED NOT NULL,
  PRIMARY KEY (tabla, dato_id, fuente_id),
  FOREIGN KEY (fuente_id) REFERENCES fuentes(id)
) ENGINE=InnoDB;

-- =====================================================================
-- DATOS: se cargan desde database/datos.sql (generado con database/generar.py
-- a partir de database/plantas.json). Importa ese archivo después de este.
-- =====================================================================
