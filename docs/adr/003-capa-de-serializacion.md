# ADR-003: Dónde se recortan los datos en rutas públicas

**Status:** Aceptado — 2026-12-11

## Contexto

Los fixes de ADR-001 y ADR-002 eliminaron campos sensibles de tres rutas públicas. En todos los casos se eligió la misma capa: el `map()` explícito en el service. Esta decisión merece un argumento propio

---

## Las tres opciones

### Opción A — Proyección en la consulta (Mongoose `.select()`)

Eliminar los campos directamente en la query al DB:

```ts
this.modelo.findOne({ token }).select('-preguntas.correcta -preguntas.explicacion').lean()
```

**A favor:** los campos nunca suben de la BD, es imposible que escapen por otro camino.

**En contra:** `explicacion` y `correcta` son necesarios en rutas autenticadas (corrección de pruebas, resultados). Eliminarlos en la query rompe esas vistas. Esta opción solo funciona si hay queries separadas para la vista pública y la vista interna, lo cual rompe SRP

**Conclusión:** descartada.

### Opción B — Service layer: `map()` explícito ✓

Expresar los campos permitidos en el método que construye la vista pública:

```ts
preguntas: intento.preguntas.map((p) => ({
  id: p.id,
  enunciado: p.enunciado,
  puntaje: p.puntaje,
  alternativas: p.alternativas.map((a) => ({
    id: a.id,
    texto: a.texto,
  })),
})),
```

**A favor:**
- Ya se usaba este patrón para excluir `correcta` (se mantiene consistencia)
- Cualquier campo nuevo en el schema no aparece en la respuesta pública hasta que alguien lo agrega explícitamente.
- `explicacion` y `correcta` siguen disponibles para los métodos de corrección sin tocar la query.
- La intención es legible en un solo lugar

**En contra:**
- Si el schema crece, hay que actualizar el `map()` manualmente

**Conclusión:** elegida.

