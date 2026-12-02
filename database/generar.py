"""MEDIPLANT - genera js/datos-plantas.js y database/datos.sql a partir de database/plantas.json.

Uso (desde la carpeta MEDIPLANT):   python database/generar.py

Valida antes de generar: cada dato debe tener una fuente existente, ámbito válido y lugar si es regional.
Si algo no cumple, se detiene y no escribe nada."""
import json, os, sys

BASE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
datos = json.load(open(os.path.join(BASE, 'database', 'plantas.json'), encoding='utf-8'))
fuentes = {f['id']: f for f in datos['fuentes']}
SECCIONES = ['otrosNombres', 'caracteristicas', 'distribucion', 'usos', 'preparaciones', 'precauciones']
CON_AMBITO = ['otrosNombres', 'distribucion', 'usos', 'preparaciones', 'precauciones']
ESTADOS_B = {'no_verificada', 'propuesta', 'confirmada'}
ESTADOS_L = {'sin_registro', 'regional', 'en_revision', 'verificada'}
# Relación documentada con Misantla: misantla (una fuente menciona el municipio o una de sus localidades),
# sierra (estudio de la Sierra de Misantla con lugar especificado) o regional (otra localidad de Veracruz).
EVIDENCIAS = {'misantla', 'sierra', 'regional'}
# Apartados de «¿Dónde se encuentra y cómo se consigue?»
TIPOS_DIST = {'presencia', 'habitat', 'obtencion'}

errores = []
def ids(v):
    return v if isinstance(v, list) else [v]

slugs = set()
for p in datos['plantas']:
    pid = p['id']
    if pid in slugs: errores.append(f'{pid}: id repetido')
    slugs.add(pid)
    if p.get('estadoBotanico') not in ESTADOS_B: errores.append(f'{pid}: estadoBotanico inválido')
    if p.get('estadoLocal') not in ESTADOS_L: errores.append(f'{pid}: estadoLocal inválido')
    if p.get('evidencia') not in EVIDENCIAS: errores.append(f'{pid}: evidencia inválida (misantla, sierra o regional)')
    if not p.get('descripcion'): errores.append(f'{pid}: falta la descripción («¿Qué es esta planta?»)')
    if p.get('evidencia') == 'misantla' and not any(
            it.get('ambito') == 'misantla' for sec in ('distribucion', 'usos') for it in p.get(sec) or []):
        errores.append(f'{pid}: evidencia «misantla» sin ningún dato con ámbito misantla')
    nombres = [x['nombreComun'].lower() for x in datos['plantas']]
    if nombres.count(p['nombreComun'].lower()) > 1: errores.append(f'{pid}: nombre común repetido')
    if p.get('nombreCientifico'):
        cient = [(x.get('nombreCientifico') or '').split(' ')[:2] for x in datos['plantas']]
        if cient.count(p['nombreCientifico'].split(' ')[:2]) > 1: errores.append(f'{pid}: especie repetida ({p["nombreCientifico"]})')
    if p.get('estadoBotanico') == 'confirmada' and not p.get('nombreCientifico'):
        errores.append(f'{pid}: confirmada sin nombre científico')
    for sec in SECCIONES + ['descripcion']:
        items = p.get(sec) or []
        items = [items] if isinstance(items, dict) else items
        for it in items:
            for f in ids(it.get('fuente')):
                if f not in fuentes: errores.append(f'{pid}.{sec}: fuente {f} no existe')
            if sec == 'distribucion' and it.get('tipo', 'presencia') not in TIPOS_DIST:
                errores.append(f'{pid}.distribucion: tipo inválido (presencia, habitat u obtencion)')
            if sec in CON_AMBITO:
                if it.get('ambito') not in ('misantla', 'regional'): errores.append(f'{pid}.{sec}: ámbito inválido')
                if it.get('ambito') == 'regional' and not it.get('lugar'): errores.append(f'{pid}.{sec}: regional sin lugar')
if errores:
    print('No se generó nada. Errores:\n  ' + '\n  '.join(errores))
    sys.exit(1)

# ---------- js/datos-plantas.js ----------
salida = []
for n, p in enumerate(datos['plantas']):
    usadas = set()
    for sec in SECCIONES + ['descripcion']:
        items = p.get(sec) or []
        items = [items] if isinstance(items, dict) else items
        for it in items:
            usadas.update(ids(it['fuente']))
    q = {k: v for k, v in p.items() if v not in (None, [], '')}
    q.update({
        'demo': False,
        'fuentes': [fuentes[i] for i in sorted(usadas)],
    })
    salida.append(q)

js = ('/* MEDIPLANT - datos de plantas usados cuando no hay servidor PHP/MySQL (ver js/datos.js).\n'
      '   ARCHIVO GENERADO: no lo edites a mano. Edita database/plantas.json y ejecuta  python database/generar.py\n'
      '   Todos los datos provienen de las fuentes listadas en fuentes.html.\n'
      '   Las fotografías reales se leen de assets/images/creditos.js (js/fotos.js). */\n'
      'window.PLANTAS_DEMO = ' + json.dumps(salida, ensure_ascii=False, indent=1) + ';\n')
open(os.path.join(BASE, 'js', 'datos-plantas.js'), 'w', encoding='utf-8').write(js)

# ---------- fotografías reales (assets/images/creditos.js) ----------
def leer_creditos():
    ruta = os.path.join(BASE, 'assets', 'images', 'creditos.js')
    if not os.path.exists(ruta):
        return {}
    t = open(ruta, encoding='utf-8').read()
    inicio, fin = t.index('{', t.index('MEDIPLANT_FOTOS')), t.rindex('}')
    try:
        return json.loads(t[inicio:fin + 1]).get('plantas', {})
    except json.JSONDecodeError as e:
        print(f'AVISO: assets/images/creditos.js tiene un error de formato ({e}); se ignoran las fotos.')
        return {}
CREDITOS = leer_creditos()

def foto_real(slug):
    f = {k: (v or '').strip() for k, v in (CREDITOS.get(slug) or {}).items()}
    if not f.get('archivo'):
        return None
    faltan = [c for c in ('alt', 'autor') if not f.get(c)] + ([] if f.get('licencia') or f.get('permiso') else ['licencia o permiso'])
    archivo = os.path.join(BASE, 'assets', 'images', 'plantas', f['archivo'])
    if not os.path.isfile(archivo):
        faltan.append(f'archivo {f["archivo"]} (no existe en assets/images/plantas/)')
    if faltan:
        print(f'AVISO: foto de {slug} no incluida; falta: {", ".join(faltan)}')
        return None
    f['ruta'] = 'assets/images/plantas/' + f['archivo']
    return f

# ---------- database/datos.sql ----------
def s(v):
    if v is None: return 'NULL'
    if isinstance(v, bool): return '1' if v else '0'
    if isinstance(v, int): return str(v)
    return "'" + str(v).replace('\\', '\\\\').replace("'", "''") + "'"

sql = ['-- MEDIPLANT - datos de plantas. ARCHIVO GENERADO por database/generar.py desde plantas.json.',
       '-- Ejecutar después de mediplant.sql. Borra y vuelve a cargar todos los datos de plantas y fuentes.',
       'USE mediplant;', 'SET FOREIGN_KEY_CHECKS = 0;']
for t in ['dato_fuentes', 'precauciones', 'preparaciones', 'usos', 'distribuciones', 'caracteristicas',
          'descripciones', 'nombres_locales', 'imagenes', 'plantas', 'fuentes']:
    sql.append(f'TRUNCATE TABLE {t};')
sql.append('SET FOREIGN_KEY_CHECKS = 1;\n')
for f in datos['fuentes']:
    sql.append('INSERT INTO fuentes (id, tipo, alcance, lugar, cita, url, informante, consentimiento, demo) VALUES '
               f"({f['id']}, {s(f['tipo'])}, {s(f['alcance'])}, {s(f.get('lugar'))}, {s(f['cita'])}, {s(f.get('url'))}, "
               f"{s(f.get('informante'))}, {s(f.get('consentimiento'))}, 0);")
sql.append('')
contador = {}
def nuevo_id(tabla):
    contador[tabla] = contador.get(tabla, 0) + 1
    return contador[tabla]
def insertar(tabla, campos, valores, fuente):
    i = nuevo_id(tabla)
    f = ids(fuente)
    sql.append(f'INSERT INTO {tabla} (id, {", ".join(campos)}, fuente_id) VALUES ({i}, {", ".join(valores)}, {f[0]});')
    for extra in f[1:]:
        sql.append(f"INSERT INTO dato_fuentes (tabla, dato_id, fuente_id) VALUES ('{tabla}', {i}, {extra});")

for n, p in enumerate(salida, 1):
    sql.append(f"-- {p['nombreComun']}")
    sql.append('INSERT INTO plantas (id, slug, nombre_comun, nombre_cientifico, forma_vida, evidencia, estado_botanico, estado_local, demo, orden) VALUES '
               f"({n}, {s(p['id'])}, {s(p['nombreComun'])}, {s(p.get('nombreCientifico'))}, {s(p.get('formaVida'))}, "
               f"{s(p['evidencia'])}, {s(p['estadoBotanico'])}, {s(p['estadoLocal'])}, 0, {n});")
    real = foto_real(p['id'])
    if real:
        sql.append('INSERT INTO imagenes (planta_id, ruta, alt, procedencia, autor, licencia, permiso, provisional) VALUES '
                   f"({n}, {s(real['ruta'])}, {s(real['alt'])}, {s(real['procedencia'] or None)}, {s(real['autor'])}, "
                   f"{s(real['licencia'] or None)}, {s(real['permiso'] or None)}, 0);")
    for o, it in enumerate(p.get('otrosNombres', []), 1):
        insertar('nombres_locales', ['planta_id', 'nombre', 'ambito', 'lugar', 'orden'],
                 [str(n), s(it['nombre']), s(it['ambito']), s(it.get('lugar')), str(o)], it['fuente'])
    if p.get('descripcion'):
        insertar('descripciones', ['planta_id', 'texto'], [str(n), s(p['descripcion']['texto'])], p['descripcion']['fuente'])
    for o, it in enumerate(p.get('caracteristicas', []), 1):
        insertar('caracteristicas', ['planta_id', 'rasgo', 'valor', 'orden'],
                 [str(n), s(it['rasgo']), s(it['valor']), str(o)], it['fuente'])
    for o, it in enumerate(p.get('distribucion', []), 1):
        insertar('distribuciones', ['planta_id', 'tipo', 'ambito', 'lugar', 'texto', 'orden'],
                 [str(n), s(it.get('tipo', 'presencia')), s(it['ambito']), s(it.get('lugar')), s(it['texto']), str(o)], it['fuente'])
    for o, it in enumerate(p.get('usos', []), 1):
        insertar('usos', ['planta_id', 'texto', 'parte', 'ambito', 'lugar', 'orden'],
                 [str(n), s(it['texto']), s(it.get('parte')), s(it['ambito']), s(it.get('lugar')), str(o)], it['fuente'])
    for o, it in enumerate(p.get('preparaciones', []), 1):
        insertar('preparaciones', ['planta_id', 'texto', 'contexto', 'parte', 'ambito', 'lugar', 'orden'],
                 [str(n), s(it['texto']), s(it.get('contexto')), s(it.get('parte')), s(it['ambito']), s(it.get('lugar')), str(o)], it['fuente'])
    for o, it in enumerate(p.get('precauciones', []), 1):
        insertar('precauciones', ['planta_id', 'texto', 'ambito', 'lugar', 'orden'],
                 [str(n), s(it['texto']), s(it['ambito']), s(it.get('lugar')), str(o)], it['fuente'])
    sql.append('')
open(os.path.join(BASE, 'database', 'datos.sql'), 'w', encoding='utf-8').write('\n'.join(sql))
print(f"Generados js/datos-plantas.js y database/datos.sql: {len(salida)} plantas, {len(fuentes)} fuentes.")
