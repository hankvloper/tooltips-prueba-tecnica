# ADR-005 Reemplazar `.select()` por `map()` en `vacantesPublicadas`

**Status:** Aceptado — 2026-12-11

---

## Contexto

El fix original de ADR-002 para `vacantesPublicadas` eliminó `postulantes_count` del string de `.select()` de Mongoose:

```ts
.select('titulo area seniority modalidad ciudad descripcion requisitos publicada_at renta_min renta_max')
```

## El problema con `.select()` en tests unitarios

El punto 5 del enunciado exige un test que se ponga rojo incluso si el campo se renombra o llega anidado. Para eso el test necesita:

1. Inyectar un fixture con `postulantes_count: 15` en el mock
2. Verificar que el output no lo contiene

Con solo el `.select()`, esto es imposible: el mock no ejecuta Mongoose, así que `.select()` es una llamada ignorada. El fixture llega completo al return del service y el test no puede distinguir un fix real de uno roto.

El único test posible sin `map()` sería verificar que el string del `.select()` no contiene `"postulantes_count"`:

```ts
expect(selectArg).not.toContain('postulantes_count');
```

Ese test se rompe si alguien renombra el campo a `aplicantes_count`, exactamente el caso que pide cubrir el enunciado.

## La decisión

Reemplazar el `.select()` por un `map()`, consistente con ADR-003:

```ts
async vacantesPublicadas() {
  const vacantes = await this.vacantes
    .find({ estado: 'publicada' })
    .sort({ publicada_at: -1 })
    .lean();

  return vacantes.map((v) => ({
    titulo: v.titulo,
    area: v.area,
    seniority: v.seniority,
    modalidad: v.modalidad,
    ciudad: v.ciudad,
    descripcion: v.descripcion,
    requisitos: v.requisitos,
    publicada_at: v.publicada_at,
    renta_min: v.renta_min,
    renta_max: v.renta_max,
  }));
}
```

---

## Consecuencias

- El test puede inyectar `postulantes_count: 15` en el fixture y verificar que no aparece en el output.
- El allowlist es visible en el código sin necesidad de leer el string del `.select()`.
- Consistente con la regla de ADR-003: todas las rutas públicas usan `map()` como allowlist en el service.
