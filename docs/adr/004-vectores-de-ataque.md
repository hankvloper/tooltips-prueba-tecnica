# ADR-004 Vectores de ataque más allá de la pauta

**Status:** Identificado: pendiente de resolver — 2026-12-11

---

## Contexto

Los ADRs anteriores taparon la filtración de datos. Este documento analiza qué puede hacer un atacante que ya tiene un token válido propio (obtenido legítimamente al postular), independientemente de si la pauta está o no en la respuesta.

---

## Vector 1: Los códigos de respuesta revelan más de lo necesario

El endpoint retorna tres códigos distintos:

| Código | Cuándo | Qué revela |
|---|---|---|
| `200` | Token válido | El candidato existe y puede rendir |
| `404` | Token nunca existió | El token no es válido |
| `410 Gone` | `vence_at` expiró | El token existió pero el plazo venció |

La diferencia entre `404` y `410` permite confirmar si un token alguna vez fue real, sin ver ningún dato. Con un token propio como referencia de formato, se pueden probar variantes y distinguir "nunca existió" de "expiró". No hay rate limiting visible en el código.

**Cómo resolverlo:** unificar `404` y `410` en una sola respuesta genérica para tokens inválidos o vencidos. Agregar rate limiting por IP en el gateway.

---

## Vector 2: Sabotaje del temporizador vía `POST /iniciar`

```ts
async iniciar(token: string) {
  if (!intento.iniciado_at) {
    intento.iniciado_at = new Date();
    intento.limite_at = new Date(...);
    await intento.save();
  }
  return { limite_at: intento.limite_at };
}
```

El check `if (!intento.iniciado_at)` previene reiniciar el cronómetro, pero no previene ejecutarlo antes de que el candidato abra el enlace. Cualquier persona que tenga el token puede llamar `POST /iniciar` y consumir tiempo del candidato sin que este lo sepa. El candidato abre su enlace y encuentra el tiempo ya corriendo.

**Cómo resolverlo:** registrar la IP del primer `iniciar` y validar, o exigir una confirmación explícita desde la UI antes de arrancar el cronómetro, una vez confirmado no se podrá iniciar de nuevo.


## Lo que se deduce teniendo un token válido propio

Un atacante que postuló a cualquier vacante tiene un token real. Con él puede:

1. **Confirmar el formato del token**  sabe si es UUID, ObjectId, o cadena aleatoria. Eso define si la enumeración es factible.
2. **Verificar qué campos viajan en la respuesta** antes del fix, confirmaba que `rut`, `telefono` y `postulante_id` están presentes en todos los intentos. Con eso sabe qué obtiene de cada token válido que encuentre.


