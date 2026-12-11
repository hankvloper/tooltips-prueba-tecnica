import { GoneException, NotFoundException } from '@nestjs/common';
import { OfertasService } from './ofertas.service';

const ofertaGuardada = {
  token: 'tok',
  numero: 42,
  cargo: 'Backend Senior',
  candidato_nombre: 'Juan Pérez',
  vigencia_hasta: new Date('2027-01-01'),
  renta_bruta: 2_500_000,
  estado: 'pendiente',   // en DB, no debe salir
  respondida_at: null,
  anulada_at: null,
};

const vacanteGuardada = {
  titulo: 'Backend Senior',
  area: 'desarrollo',
  seniority: 'senior',
  modalidad: 'remoto',
  ciudad: 'Santiago',
  descripcion: 'Descripción del cargo',
  requisitos: 'Node.js, TypeScript',
  publicada_at: new Date('2026-12-01'),
  postulantes_count: 15,  // en DB, no debe salir
  renta_min: 2_000_000,
  renta_max: 3_000_000,
};

function servicio() {
  const ofertas = {
    findOne: () => ({ lean: async () => ofertaGuardada }),
  };
  const vacantes = {
    find: () => ({
      sort: () => ({ lean: async () => [vacanteGuardada] }),
    }),
  };
  return new OfertasService(ofertas as never, vacantes as never);
}

// ------------------------------------------------------------
// resumenPublico
// ------------------------------------------------------------

describe('resumenPublico', () => {
  it('devuelve cargo y renta_bruta', async () => {
    const r = await servicio().resumenPublico('tok');
    expect(r.cargo).toBe('Backend Senior');
    expect(r.renta_bruta).toBe(2_500_000);
  });

  it('no expone el estado interno del pipeline', async () => {
    const r = await servicio().resumenPublico('tok');
    expect(r).not.toHaveProperty('estado');
  });

  it('el allowlist de campos no incluye estado aunque se renombre', async () => {
    const r = await servicio().resumenPublico('tok');
    const permitidos = new Set(['numero', 'cargo', 'candidato_nombre', 'vigencia_hasta', 'renta_bruta', 'respondida_at']);
    for (const k of Object.keys(r)) {
      expect(permitidos.has(k)).toBe(true);
    }
  });

  it('el JSON no contiene valores de estado del pipeline', async () => {
    const r = await servicio().resumenPublico('tok');
    const json = JSON.stringify(r);
    expect(json).not.toContain('pendiente');
    expect(json).not.toContain('aceptada');
    expect(json).not.toContain('rechazada');
    expect(json).not.toContain('vencida');
  });

  it('lanza NotFoundException si el token no existe', async () => {
    const s = new OfertasService(
      { findOne: () => ({ lean: async () => null }) } as never,
      {} as never,
    );
    await expect(s.resumenPublico('invalido')).rejects.toThrow(NotFoundException);
  });

  it('lanza GoneException si la oferta fue anulada', async () => {
    const s = new OfertasService(
      { findOne: () => ({ lean: async () => ({ ...ofertaGuardada, anulada_at: new Date() }) }) } as never,
      {} as never,
    );
    await expect(s.resumenPublico('tok')).rejects.toThrow(GoneException);
  });
});

// ------------------------------------------------------------
// vacantesPublicadas
// ------------------------------------------------------------

describe('vacantesPublicadas', () => {
  it('devuelve titulo y renta_min', async () => {
    const r = await servicio().vacantesPublicadas();
    expect(r[0]?.titulo).toBe('Backend Senior');
    expect(r[0]?.renta_min).toBe(2_000_000);
  });

  it('no expone postulantes_count', async () => {
    const r = await servicio().vacantesPublicadas();
    expect(r[0]).not.toHaveProperty('postulantes_count');
  });

  it('el allowlist de campos no incluye postulantes_count aunque se renombre', async () => {
    const r = await servicio().vacantesPublicadas();
    const permitidos = new Set(['titulo', 'area', 'seniority', 'modalidad', 'ciudad', 'descripcion', 'requisitos', 'publicada_at', 'renta_min', 'renta_max']);
    for (const v of r) {
      for (const k of Object.keys(v)) {
        expect(permitidos.has(k)).toBe(true);
      }
    }
  });

  it('ninguna vacante contiene un número que sea postulantes_count aunque se renombre', async () => {
    const r = await servicio().vacantesPublicadas();
    // 15 es el valor en el fixture — si viaja en cualquier campo numérico, lo detectamos
    const json = JSON.stringify(r);
    expect(json).not.toContain(':15');
    expect(json).not.toContain(': 15');
  });
});
