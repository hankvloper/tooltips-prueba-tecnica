# ADR-001 Filtración de pauta en endpoint público de pruebas

**Status:** Aceptado — 2026-12-10

---

## Contexto

El módulo de pruebas técnicas permite a candidatos rendir una evaluación desde un enlace público. El token del correo es la única credencial; el endpoint no requiere sesión por diseño (hay enlaces ya enviados que deben seguir funcionando).

Al inspeccionar el tráfico de red se detectó que la respuesta de `GET /public/pruebas/:token` incluye campos que no deben llegar al cliente.

---

## El problema

Analizando, se encontró el error en `src/publico/intentos.service.ts`, método `paraRendir`. El `map()` devolvía data explícita y sensible:

| Campo | Ubicación | Por qué no debe salir |
|---|---|---|
| `preguntas[*].explicacion` | cada pregunta | menciona la opcion correcta: *"La correcta es la tal"* |
| `candidato.rut` | objeto candidato | RUT completo  |
| `candidato.telefono` | objeto candidato | no se usa en ninguna vista del candidato |
| `candidato.postulante_id` | objeto candidato | se considera interno, sin uso en el cliente |

El campo `correcta` en las alternativas sí está excluido correctamente. El problema es que `explicacion` lo expone de todas formas. Los tests existentes solo buscaban la palabra `"correcta"` como nombre de campo y por esa razon los test pasaban.

### Respuesta antes del fix

```json
{
  "candidato": {
    "nombre": "Henry Vallenlla",
    "email": "henryvallenilla@gmail.com",
    "rut": "11.222.333-K",         
    "telefono": "+56911112222",     
    "postulante_id": "6a88ad55…"   
  },
  "preguntas": [
    {
      "id": "p1",
      "enunciado": "¿Qué devuelve findByIdAndUpdate sin { new: true }?",
      "explicacion": "La correcta es la B: devuelve el documento anterior.",
      "puntaje": 1,
      "alternativas": [
        { "id": "a", "texto": "El documento actualizado" },
        { "id": "b", "texto": "El documento anterior" },
        { "id": "c", "texto": "null" }
      ]
    }
  ]
}
```

### Respuesta después del fix

```json
{
  "candidato": {
    "nombre": "Henry Vallenlla",
    "email": "henryvallenilla@gmail.com",
  },
  "preguntas": [
    {
      "id": "p1",
      "enunciado": "¿Qué devuelve findByIdAndUpdate sin { new: true }?",
      "puntaje": 1,
      "alternativas": [
        { "id": "a", "texto": "El documento actualizado" },
        { "id": "b", "texto": "El documento anterior" },
        { "id": "c", "texto": "null" }
      ]
    }
  ]
}
```

---

## La decisión: en qué capa se recorta

**Capa elegida: servicio (`paraRendir` en `intentos.service.ts`).**

Dos capas son defendibles:

- **Proyección en la consulta** (`Model.findOne().select(...)`): descartada `explicacion` y `correcta` son necesarios en rutas autenticadas (corrección, resultados). Removerlos aquí rompe esas vistas.
- **Service layer, el `map()` explícito** ✓: el codebase ya usaba este patrón para excluir `correcta`. Un `map()` es un allowlist legible en un solo lugar; cualquier campo nuevo en el schema no aparece en la respuesta pública hasta que alguien lo agrega explícitamente. No depende de configuración de framework.

---

## El código del arreglo

```diff
-     candidato: intento.candidato,
+     candidato: {
+       nombre: intento.candidato.nombre,
+       email: intento.candidato.email,
+     },
      preguntas: intento.preguntas.map((p) => ({
        id: p.id,
        enunciado: p.enunciado,
-       explicacion: p.explicacion,
        puntaje: p.puntaje,
        alternativas: p.alternativas.map((a) => ({
```

---

## Los tests que fijan la regla

Los tests originales pasaban en verde aunque la pauta viajaba, porque solo verificaban el nombre del campo `correcta`. Los tests nuevos son estructurales: fallan aunque el campo se renombre o llegue anidado.

test agregado en `src/publico/publico.spec.ts`:

```
PASS src/publico/publico.spec.ts
  paraRendir
    ✓ devuelve el título y la duración (1 ms)
    ✓ devuelve las preguntas con sus alternativas
    ✓ NO entrega el campo `correcta` (1 ms)
    ✓ el JSON serializado no contiene la palabra «correcta» (1 ms)
    ✓ conserva el enunciado tal cual
  paraRendir  ->  nuevas reglas de allowlist de campos
    ✓ cada alternativa expone exactamente id y texto (1 ms)
    ✓ cada pregunta no tiene campos de pauta
    ✓ ninguna alternativa contiene un booleano (correcta aunque se renombre) (1 ms)
    ✓ el JSON completo no contiene patrones que revelen la respuesta correcta
    ✓ candidato solo expone nombre y email
    ✓ candidato no filtra rut ni telefono ni id interno

Tests: 11 passed, 11 total
```

El test de booleanos es el más robusto: si alguien agrega `esCorrecta: true` o `isRight: true` a una alternativa, falla automáticamente sin importar el nombre del campo.


## Consecuencias

- El candidato sigue rindiendo la prueba sin cambios en la URL ni en el flujo.
- `explicacion` y `correcta` siguen disponibles para los métodos de corrección en rutas autenticadas, el fix no tocó la consulta al DB.
- Los 6 tests nuevos se ponen rojos automáticamente si alguien vuelve a agregar `explicacion`, renombra `correcta` a otro campo booleano, o expone la identificación del candidato
