# ADR-006  Anticipación: endpoints públicos con consecuencias peores

**Status:** Referencia — 2026-12-11

## Contexto

En los ADRs anteriores se taparon filtraciones en rutas del módulo de pruebas y ofertas. Este documento anticipa dos rutas que podrian existir en un CRM de reclutamiento donde el mismo error puede dar consecuencias más graves.

## Endpoint 1  `GET /public/candidatos/:token/feedback`

Este endpoint permite al candidato ver el feedback de su proceso después de ser descartado. Si el service devuelve el documento completo en lugar de proyectar un allowlist, el candidato o cualquiera con el token podría ver:

- `descartado_motivo`: razón interna del rechazo, ej: solicitó un monto mayor al manejado internamente
- `puntaje_entrevista`: score asignado por el entrevistador
- `notas_reclutador`: observaciones internas del equipo sobre el candidato

**Consecuencia concreta:** un candidato que ve `notas_reclutador: "mensaje que no le agrade..."` tiene base para iniciar una denuncia por protección de datos personales.


## Endpoint 2  `GET /public/referencias/:token/completar`

Link enviado a un tercero para que complete una referencia laboral del candidato. Si el service devuelve el documento completo, quien está completando la referencia puede ver lo que dijeron las otras referencias del mismo candidato antes de escribir la suya. Campos que no deberían salir:

- `referencias_anteriores`: array con lo que dijeron los otros referentes
- `preguntas_respondidas`: respuestas de otras referencias a preguntas estructuradas sobre el candidato

**Consecuencia concreta:** quien dio una referencia negativa queda expuesto a una demanda si el candidato ve lo que escribió. Además, si un referente leyó las respuestas de los otros antes de escribir la suya, el proceso pierde credibilidad como evidencia en un eventual conflicto legal.

---

## La regla para rutas sin sesión

Toda ruta pública requiere que quien la crea liste explícitamente, en la descripción del cambio que envía a revisión, cada campo que devuelve y por qué ese campo es necesario en el cliente. El revisor no aprueba si esa lista no está. El service que responde usa `map()` como allowlist, nunca `return document`. Los campos sensibles por defecto en un CRM son: motivos de descarte, scoring interno, notas de reclutador, cláusulas contractuales, estados del proceso, e IDs de sistema interno. Si un campo no tiene un caso de uso concreto en la UI pública, no pasa.

## Patrón común a los dos casos

En los dos endpoints el error es idéntico: alguien construyó el service pensando en la vista interna del CRM y luego expuso el mismo método en una ruta pública sin revisar qué campos viajaban. El token como única credencial da una falsa sensación de seguridad, "solo quien tiene el link puede verlo" pero no reemplaza la responsabilidad de proyectar solo lo necesario.
