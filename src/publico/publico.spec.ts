import { IntentosService } from './intentos.service';

const intentoGuardado = {
  token: 'abc',
  prueba_titulo: 'Backend Semi Senior',
  prueba_area: 'desarrollo',
  prueba_seniority: 'semi_senior',
  duracion_minutos: 20,
  candidato: {
    nombre: 'Camila Rojas',
    email: 'c.rojas@ejemplo.cl',
    rut: '19.882.114-K',
    telefono: '+56911112222',
    postulante_id: '6a88ad55416202ec80d93092',
  },
  preguntas: [
    {
      id: 'p1',
      enunciado: '¿Qué devuelve findByIdAndUpdate sin { new: true }?',
      explicacion: 'La correcta es la B: devuelve el documento anterior.',
      puntaje: 1,
      alternativas: [
        { id: 'a', texto: 'El documento actualizado', correcta: false },
        { id: 'b', texto: 'El documento anterior', correcta: true },
        { id: 'c', texto: 'null', correcta: false },
      ],
    },
  ],
};

function servicio() {
  const modelo = {
    findOne: () => ({ lean: async () => intentoGuardado }),
  };
  return new IntentosService(modelo as never);
}

describe('paraRendir', () => {
  it('devuelve el título y la duración', async () => {
    const r = await servicio().paraRendir('abc');
    expect(r.titulo).toBe('Backend Semi Senior');
    expect(r.duracion_minutos).toBe(20);
  });

  it('devuelve las preguntas con sus alternativas', async () => {
    const r = await servicio().paraRendir('abc');
    expect(r.preguntas).toHaveLength(1);
    expect(r.preguntas[0].alternativas).toHaveLength(3);
  });

  it('NO entrega el campo `correcta`', async () => {
    const r = await servicio().paraRendir('abc');
    for (const a of r.preguntas[0].alternativas) {
      expect(a).not.toHaveProperty('correcta');
    }
  });

  it('el JSON serializado no contiene la palabra «correcta»', async () => {
    const r = await servicio().paraRendir('abc');
    expect(JSON.stringify(r.preguntas[0].alternativas)).not.toContain('correcta');
  });

  it('conserva el enunciado tal cual', async () => {
    const r = await servicio().paraRendir('abc');
    expect(r.preguntas[0].enunciado).toContain('findByIdAndUpdate');
  });
});

// ------------------------------------------------------------
// Tests estructurales: fijan la regla contra futuros renames
// ------------------------------------------------------------

function valoresHoja(obj: unknown): unknown[] {
  if (typeof obj !== 'object' || obj === null) return [obj];
  return Object.values(obj as Record<string, unknown>).flatMap(valoresHoja);
}

describe('paraRendir ->  nuevas reglas de allowlist de campos', () => {
  it('cada alternativa expone exactamente id y texto', async () => {
    const r = await servicio().paraRendir('abc');
    for (const p of r.preguntas) {
      for (const a of p.alternativas) {
        expect(Object.keys(a).sort()).toEqual(['id', 'texto']);
      }
    }
  });

  it('cada pregunta no tiene campos de pauta', async () => {
    const r = await servicio().paraRendir('abc');
    const permitidos = new Set(['id', 'enunciado', 'puntaje', 'alternativas']);
    for (const p of r.preguntas) {
      for (const k of Object.keys(p)) {
        expect(permitidos.has(k)).toBe(true);
      }
    }
  });

  it('ninguna alternativa contiene un booleano (correcta aunque se renombre)', async () => {
    const r = await servicio().paraRendir('abc');
    for (const p of r.preguntas) {
      for (const a of p.alternativas) {
        expect(valoresHoja(a)).not.toContain(true);
        expect(valoresHoja(a)).not.toContain(false);
      }
    }
  });

  it('el JSON completo no contiene patrones que revelen la respuesta correcta', async () => {
    const r = await servicio().paraRendir('abc');
    const json = JSON.stringify(r);
    expect(json).not.toMatch(/[Ll]a correcta/);
    expect(json).not.toMatch(/[Cc]orrect[ao]/);
  });

  it('candidato solo expone nombre y email', async () => {
    const r = await servicio().paraRendir('abc');
    expect(Object.keys(r.candidato).sort()).toEqual(['email', 'nombre']);
  });

  it('candidato no filtra rut ni telefono ni id interno', async () => {
    const r = await servicio().paraRendir('abc');
    const json = JSON.stringify(r.candidato);
    expect(json).not.toContain('rut');
    expect(json).not.toContain('telefono');
    expect(json).not.toContain('postulante_id');
  });
});
