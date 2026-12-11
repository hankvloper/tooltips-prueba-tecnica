# Prueba técnica: Seguridad en rutas públicas

Solución a la prueba técnica de Tooltips. El ejercicio consiste en identificar y corregir filtraciones de datos en un módulo público de un CRM de reclutamiento, donde el token del correo es la única credencial.

## Documento de entrega

El informe completo está en [`docs/entrega.md`](docs/entrega.md). Cubre:

- Qué se filtra, dónde y por qué
- La respuesta cruda del endpoint antes y después del fix, con los campos marcados
- El código del arreglo
- Los tests que fijan la regla, con la salida
- La lista de otros endpoints expuestos, priorizada por consecuencia

Las decisiones de arquitectura están documentadas individualmente en [`docs/adr/`](docs/adr/).

## Correr los tests

```bash
npm install
npm test
```

## Estructura del repo

```
src/
  publico/          # módulo entregado para trabajar
    intentos.service.ts
    publico.controller.ts
    intento.schema.ts
    publico.spec.ts
  ofertas/          # module movido desde material de referencia
    ofertas.service.ts
    oferta.schema.ts
    ofertas.spec.ts
  vacantes/
    vacante.schema.ts
material/           # material de referencia entregado con la prueba
  gateway-publico.controller.ts
  respuesta-cruda.json
docs/
  entrega.md        # documento de entrega consolidado
  adr/              # decisiones de arquitectura (ADR-001 al ADR-006)
```
