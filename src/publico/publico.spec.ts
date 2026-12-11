import { IntentosService } from './intentos.service';

const intentoGuardado = {
  token: 'abc',
  prueba_titulo: 'Backend Semi Senior',
  prueba_area: 'desarrollo',
  prueba_seniority: 'semi_senior',
  duracion_minutos: 20,
  candidato: { nombre: 'Camila Rojas', email: 'c.rojas@ejemplo.cl' },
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
