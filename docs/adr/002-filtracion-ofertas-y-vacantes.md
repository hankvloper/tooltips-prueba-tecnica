# ADR-002: Filtración de datos en rutas públicas de ofertas y vacantes

**Status:** Aceptado: 2026-12-10

---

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
  estado: o.estado,          //estado interno de la oferta
  respondida_at: o.respondida_at,
};
```

El campo que está de más es **`estado`**: representa el estado de la oferta, ejemplo  (`"pendiente"`, `"aceptada"`, `"rechazada"`). Cualquiera con el token (incluyendo alguien que recibió el correo reenviado) puede ver la decisión interna antes de ser notificado.
LLamó la atención `renta_bruta` pero se entendió que el candidato necesita ver el monto para aceptar o rechazar.

### Ruta 2 — `GET /public/vacantes` (no obvia)

```ts
.select('titulo area seniority modalidad ciudad descripcion requisitos publicada_at postulantes_count renta_min renta_max')
```

Durante el análisis se consideró también **`renta_min`** y **`renta_max`** como posibles filtraciones: combinados con `area` y `seniority` en una sola llamada, entregan el mapa salarial completo de la empresa, lo cual podría ser información confidencial. Sin embargo, se descartaron porque la ruta alimenta la página pública de carreras (`/carreras`) y la intención es que los candidatos vean los rangos antes de postular, se asume que es una decisión de negocio.

El campo problemático es `postulantes_count`. Se entiende como la cantidad de postulantes a la vacante. Se presume que un competidor que inspeccione la página de carreras puede ver el volumen del proceso de selección de la empresa ó detectar la velocidad de contratación de la empresa.

## La decisión

Misma capa que ADR-001: **proyección explícita en el service**.

**Para `resumenPublico`:** eliminar `estado` del objeto retornado. Si la UI necesita mostrar "ya respondiste esta oferta", ese estado se puede derivar de `respondida_at !== null` sin exponer la etiqueta interna.

**Para `vacantesPublicadas`:** eliminar `postulantes_count` del `.select()`. Si el diseño necesita mostrarlo en algún momento, debe ser una decisión explícita de negocio y tratar en el endpoint especifico de la vacante, no de la lista.

## Consecuencias

- Las URLs públicas no cambian.
- Los candidatos y visitantes de la página de carreras no perciben diferencia.
- `estado` sigue disponible en rutas autenticadas del CRM donde es necesario.
- `respondida_at` se mantiene: la UI lo necesita para derivar si el candidato ya respondió (`respondida_at !== null`) y mostrarlo en pantalla. El riesgo de exposición es bajo comparado con `estado`.
