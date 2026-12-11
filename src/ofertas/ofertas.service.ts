import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Oferta, OfertaDocument } from './oferta.schema';
import { Vacante, VacanteDocument } from '../vacantes/vacante.schema';

@Injectable()
export class OfertasService {
  constructor(
    @InjectModel(Oferta.name) private readonly ofertas: Model<OfertaDocument>,
    @InjectModel(Vacante.name) private readonly vacantes: Model<VacanteDocument>,
  ) {}

  /**
   * Lo mínimo para escribir la pregunta «¿aceptas la oferta?» sin generar el
   * PDF entero.
   */
  async resumenPublico(token: string) {
    const o = await this.ofertas.findOne({ token }).lean();
    if (!o) throw new NotFoundException('Ese enlace no existe');
    if (o.anulada_at) throw new GoneException('Esta oferta fue anulada');

    return {
      numero: o.numero,
      cargo: o.cargo,
      candidato_nombre: o.candidato_nombre,
      vigencia_hasta: o.vigencia_hasta,
      renta_bruta: o.renta_bruta,
      respondida_at: o.respondida_at,
    };
  }

  /** El listado que consume el sitio público en /carreras. */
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
}
