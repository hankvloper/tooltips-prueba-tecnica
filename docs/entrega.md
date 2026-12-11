El presente documento consolida las decisiones tomadas durante la revisión de seguridad del módulo público. Se usó el formato ADR (Architecture Decision Record) para documentar cada hallazgo, decisión y consecuencia de forma independiente. Los ADRs originales están en `docs/adr/`.

**Primer análisis:** 

- El material no trae package.json, tsconfig ni módulo raíz. Armé un entorno mínimo (Jest con ts-jest) para correr los tests del service.
- ofertas.service.ts importa schemas que no están en el material (oferta.schema, vacante.schema). Para testear esas rutas tuve que escribir schemas mínimos.

---

# ADR-001 — Filtración de pauta en endpoint público de pruebas

**Status:** Aceptado

## Contexto

El módulo de pruebas técnicas permite a candidatos rendir una evaluación desde un enlace público. El token del correo es la única credencial; el endpoint no requiere sesión por diseño (hay enlaces ya enviados que deben seguir funcionando).

Al inspeccionar el tráfico de red se detectó que la respuesta de `GET /public/pruebas/:token` incluye campos que no deben llegar al cliente.

## El problema

Analizando, se encontró el error en `src/publico/intentos.service.ts`, método `paraRendir`. El `map()` devolvía data explícita y sensible:

| Campo | Ubicación | Por qué no debe salir |
|---|---|---|
| `preguntas[*].explicacion` | cada pregunta | menciona la opción correcta: *"La correcta es la tal"* |
| `candidato.rut` | objeto candidato | RUT completo |
| `candidato.telefono` | objeto candidato | no se usa en ninguna vista del candidato |
| `candidato.postulante_id` | objeto candidato | identificador interno, sin uso en el cliente |

El campo `correcta` en las alternativas sí estaba excluido correctamente. El problema es que `explicacion` lo expone de todas formas. Los tests existentes solo buscaban la palabra `"correcta"` como nombre de campo y por esa razón los tests pasaban.

### Respuesta antes del fix

```json
{
  "candidato": {
    "nombre": "Camila Rojas",
    "email": "c.rojas@ejemplo.cl",
    "rut": "19.882.114-K",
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
    "nombre": "Camila Rojas",
    "email": "c.rojas@ejemplo.cl"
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

## La decisión: en qué capa se recorta

**Capa elegida: servicio (`paraRendir` en `intentos.service.ts`).**

Dos capas son defendibles:

- **Proyección en la consulta** (`Model.findOne().select(...)`): descartada — `explicacion` y `correcta` son necesarios en rutas autenticadas (corrección, resultados). Removerlos aquí rompe esas vistas.
- **Service layer, el `map()` explícito** ✓: el codebase ya usaba este patrón para excluir `correcta`. Un `map()` es un allowlist legible en un solo lugar; cualquier campo nuevo en el schema no aparece en la respuesta pública hasta que alguien lo agrega explícitamente. No depende de configuración de framework.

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

## Los tests que fijan la regla

Los tests originales pasaban en verde aunque la pauta viajaba, porque solo verificaban el nombre del campo `correcta`. Los tests nuevos son estructurales: fallan aunque el campo se renombre o llegue anidado.

```
PASS src/publico/publico.spec.ts
  paraRendir
    ✓ devuelve el título y la duración (1 ms)
    ✓ devuelve las preguntas con sus alternativas
    ✓ NO entrega el campo `correcta` (1 ms)
    ✓ el JSON serializado no contiene la palabra «correcta» (1 ms)
    ✓ conserva el enunciado tal cual
  paraRendir ->  nuevas reglas de allowlist de campos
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
- Los 6 tests nuevos se ponen rojos automáticamente si alguien vuelve a agregar `explicacion`, renombra `correcta` a otro campo booleano, o expone la identificación del candidato.

---

# ADR-002 — Filtración de datos en rutas públicas de ofertas y vacantes

**Status:** Aceptado

## Contexto

Una vez realizada la revisión de seguridad iniciada en ADR-001 se identificaron dos rutas adicionales en el módulo público que entregan más información de la necesaria. La lógica vive en `src/ofertas/ofertas.service.ts` y se expone a internet a través del gateway BFF en `material/gateway-publico.controller.ts`, que delega sin modificar la respuesta al microservicio `people`.

## Las dos filtraciones

### Ruta 1 — `GET /public/ofertas/:token/resumen`

El método `resumenPublico` devuelve:

```ts
return {
  numero: o.numero,
  cargo: o.cargo,
  candidato_nombre: o.candidato_nombre,
  vigencia_hasta: o.vigencia_hasta,
  renta_bruta: o.renta_bruta,
  estado: o.estado,          // estado interno de la oferta
  respondida_at: o.respondida_at,
};
```

El campo que está de más es **`estado`**: representa el estado de la oferta, ejemplo (`"pendiente"`, `"aceptada"`, `"rechazada"`). Cualquiera con el token (incluyendo alguien que recibió el correo reenviado) puede ver la decisión interna antes de ser notificado.
Llamó la atención `renta_bruta` pero se entendió que el candidato necesita ver el monto para aceptar o rechazar.

### Ruta 2 — `GET /public/vacantes` (no obvia)

```ts
.select('titulo area seniority modalidad ciudad descripcion requisitos publicada_at postulantes_count renta_min renta_max')
```

Durante el análisis se consideró también **`renta_min`** y **`renta_max`** como posibles filtraciones: combinados con `area` y `seniority` en una sola llamada, entregan el mapa salarial completo de la empresa, lo cual podría ser información confidencial. Sin embargo, se descartaron porque la ruta alimenta la página pública de carreras (`/carreras`) y la intención es que los candidatos vean los rangos antes de postular, se asume que es una decisión de negocio.

El campo problemático es **`postulantes_count`**. Se entiende como la cantidad de postulantes a la vacante. Se presume que un competidor que inspeccione la página de carreras puede ver el volumen del proceso de selección de la empresa o detectar la velocidad de contratación de la empresa.

## La decisión

Misma capa que ADR-001: **proyección explícita en el service**.

**Para `resumenPublico`:** eliminar `estado` del objeto retornado. Si la UI necesita mostrar "ya respondiste esta oferta", ese estado se puede derivar de `respondida_at !== null` sin exponer la etiqueta interna.

**Para `vacantesPublicadas`:** eliminar `postulantes_count`. Si el diseño necesita mostrarlo en algún momento, debe ser una decisión explícita de negocio y tratar en el endpoint específico de la vacante, no de la lista.

## Consecuencias

- Las URLs públicas no cambian.
- Los candidatos y visitantes de la página de carreras no perciben diferencia.
- `estado` sigue disponible en rutas autenticadas del CRM donde es necesario.
- `respondida_at` se mantiene: la UI lo necesita para derivar si el candidato ya respondió (`respondida_at !== null`) y mostrarlo en pantalla. El riesgo de exposición es bajo comparado con `estado`.

---

# ADR-003 — Dónde se recortan los datos en rutas públicas

**Status:** Aceptado

## Contexto

Los fixes de ADR-001 y ADR-002 eliminaron campos sensibles de tres rutas públicas. En todos los casos se eligió la misma capa: el `map()` explícito en el service. Esta decisión merece un argumento propio porque hay más de una capa defendible y la elección tiene consecuencias para el futuro del módulo.

## Las tres opciones

### Opción A — Proyección en la consulta (Mongoose `.select()`)

**A favor:** los campos nunca suben de la BD, es imposible que escapen por otro camino.

**En contra:** `explicacion` y `correcta` son necesarios en rutas autenticadas (corrección de pruebas, resultados). Eliminarlos en la query rompe esas vistas. Esta opción solo funciona si hay queries separadas para la vista pública y la vista interna, lo cual rompe el principio de responsabilidad única.

**Conclusión:** descartada.

### Opción B — Interceptor de serialización (`ClassSerializerInterceptor` + `@Exclude()`)

**A favor:** la exclusión queda declarada en el tipo, visible para cualquier desarrollador que lea el DTO.

**En contra:** requiere configurar el interceptor globalmente. Si alguien devuelve el documento crudo desde un nuevo endpoint, el interceptor no aplica y los campos salen igual. Es fácil de romper sin advertencia.

**Conclusión:** válida pero frágil en este codebase.

### Opción C — Service layer: `map()` explícito ✓

**A favor:**
- Ya se usaba este patrón para excluir `correcta` (se mantiene consistencia).
- Cualquier campo nuevo en el schema no aparece en la respuesta pública hasta que alguien lo agrega explícitamente.
- `explicacion` y `correcta` siguen disponibles para los métodos de corrección sin tocar la query.
- La intención es legible en un solo lugar.

**En contra:** si el schema crece, hay que actualizar el `map()` manualmente.

**Conclusión:** elegida.

## La regla que queda

> En toda ruta pública, el service que responde debe proyectar un allowlist explícito de campos mediante un `map()` — nunca devolver el documento completo ni delegar la exclusión a un interceptor. El revisor no aprueba un cambio en una ruta pública si el `map()` del service no es un allowlist explícito.

---

# ADR-004 — Vectores de ataque más allá de la pauta

**Status:** Identificado — pendiente de resolver

## Contexto

Los ADRs anteriores taparon la filtración de datos. Este documento analiza qué puede hacer un atacante que ya tiene un token válido propio (obtenido legítimamente al postular), independientemente de si la pauta está o no en la respuesta.

## Vector 1 — Los códigos de respuesta revelan más de lo necesario

| Código | Cuándo | Qué revela |
|---|---|---|
| `200` | Token válido | El candidato existe y puede rendir |
| `404` | Token nunca existió | El token no es válido |
| `410 Gone` | `vence_at` expiró | El token existió pero el plazo venció |

La diferencia entre `404` y `410` permite confirmar si un token alguna vez fue real, sin ver ningún dato. Con un token propio como referencia de formato, se pueden probar variantes y distinguir "nunca existió" de "expiró". No hay límite de intentos visible en el código.

**Cómo resolverlo:** unificar `404` y `410` en una sola respuesta genérica. Agregar límite de intentos por IP en el gateway.

## Vector 2 — Sabotaje del temporizador vía `POST /iniciar`

El check `if (!intento.iniciado_at)` previene reiniciar el cronómetro, pero no previene ejecutarlo antes de que el candidato abra el enlace. Cualquier persona que tenga el token puede llamar `POST /iniciar` y consumir tiempo del candidato sin que este lo sepa. El candidato abre su enlace y encuentra el tiempo ya corriendo.

Este es el vector más urgente: es una acción irreversible que puede ejecutar cualquier tercero con el token.

**Cómo resolverlo:** exigir una confirmación explícita desde la UI antes de arrancar el cronómetro, o registrar la IP del primer `iniciar` y validar que coincida con la del `GET` previo.

## Lo que se deduce teniendo un token válido propio

1. **Confirmar el formato del token** — sabe si es UUID, ObjectId, o cadena aleatoria. Eso define si la enumeración es factible.
2. **Verificar qué campos viajan en la respuesta** — antes del fix, confirmaba que `rut`, `telefono` y `postulante_id` están presentes en todos los intentos.

---

# ADR-005 — Reemplazar `.select()` por `map()` en `vacantesPublicadas`

**Status:** Aceptado

## Contexto

El fix original de ADR-002 eliminó `postulantes_count` del string de `.select()` de Mongoose. Esto funciona en producción, pero genera un problema al escribir los tests del punto 5.

## El problema con `.select()` en tests unitarios

El mock no ejecuta Mongoose, así que `.select()` es una llamada ignorada. El fixture llega completo al return del service y el test no puede distinguir un fix real de uno roto. El único test posible sin `map()` sería verificar que el string del `.select()` no contiene `"postulantes_count"` — ese test se rompe si alguien renombra el campo, exactamente el caso que pide cubrir el enunciado.

## La decisión

Reemplazar el `.select()` por un `map()` explícito, consistente con ADR-003. Esto permite inyectar `postulantes_count: 15` en el fixture y verificar que no aparece en el output, independiente de Mongoose.

```
PASS src/ofertas/ofertas.spec.ts
  resumenPublico
    ✓ devuelve cargo y renta_bruta
    ✓ no expone el estado interno del proceso
    ✓ el allowlist de campos no incluye estado aunque se renombre
    ✓ el JSON no contiene valores de estado del proceso
    ✓ lanza NotFoundException si el token no existe
    ✓ lanza GoneException si la oferta fue anulada
  vacantesPublicadas
    ✓ devuelve titulo y renta_min
    ✓ no expone postulantes_count
    ✓ el allowlist de campos no incluye postulantes_count aunque se renombre
    ✓ ninguna vacante contiene un número que sea postulantes_count aunque se renombre

Tests: 10 passed, 10 total
```

## Consecuencias

- El test puede inyectar `postulantes_count: 15` en el fixture y verificar que no aparece en el output.
- El allowlist es visible en el código sin necesidad de leer el string del `.select()`.
- Consistente con ADR-003: todas las rutas públicas usan `map()` como allowlist en el service.

---

# ADR-006 — Anticipación: endpoints públicos con consecuencias peores

**Status:** Referencia

## Contexto

En los ADRs anteriores se taparon filtraciones en rutas del módulo de pruebas y ofertas. Este documento anticipa dos rutas que podrían existir en un CRM de reclutamiento donde el mismo error puede dar consecuencias más graves.

## Endpoint 1 — `GET /public/referencias/:token/completar`

Link enviado a un tercero para que complete una referencia laboral del candidato. Si el service devuelve el documento completo, quien está completando la referencia puede ver lo que dijeron las otras referencias del mismo candidato antes de escribir la suya. Campos que no deberían salir:

- `referencias_anteriores`: array con lo que dijeron los otros referentes
- `preguntas_respondidas`: respuestas de otras referencias a preguntas estructuradas sobre el candidato

**Consecuencia concreta:** quien dio una referencia negativa queda expuesto a una demanda si el candidato ve lo que escribió. Además, si un referente leyó las respuestas de los otros antes de escribir la suya, el proceso pierde credibilidad como evidencia en un eventual conflicto legal.

## Endpoint 2 — `GET /public/candidatos/:token/feedback`

Permite al candidato ver el feedback de su proceso después de ser descartado. Si el service devuelve el documento completo, el candidato o cualquiera con el token podría ver:

- `descartado_motivo`: razón interna del rechazo
- `puntaje_entrevista`: score asignado por el entrevistador
- `notas_reclutador`: observaciones internas del equipo sobre el candidato

**Consecuencia concreta:** un candidato que ve `notas_reclutador: "mensaje que no le agrade"` tiene base para iniciar una denuncia por protección de datos personales (Ley 19.628).

## La regla para rutas sin sesión

Toda ruta pública requiere que quien la crea liste explícitamente, en la descripción del cambio que envía a revisión, cada campo que devuelve y por qué ese campo es necesario en el cliente. El revisor no aprueba si esa lista no está. El service que responde usa `map()` como allowlist — nunca devuelve el documento completo. Los campos sensibles por defecto en un CRM son: motivos de descarte, scoring interno, notas de reclutador, cláusulas contractuales, estados del proceso, e identificadores internos. Si un campo no tiene un caso de uso concreto en la UI pública, no viaja.

## Patrón común a los dos casos

En los dos endpoints el error es idéntico: alguien construyó el service pensando en la vista interna del CRM y luego expuso el mismo método en una ruta pública sin revisar qué campos viajaban. El token como única credencial da una falsa sensación de seguridad — "solo quien tiene el link puede verlo" — pero no reemplaza la responsabilidad de proyectar solo lo necesario.
