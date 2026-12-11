import { GoneException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { Intento, IntentoDocument } from './intento.schema';

@Injectable()
export class IntentosService {
  constructor(
    @InjectModel(Intento.name)
    private readonly modelo: Model<IntentoDocument>,
  ) {}

  /**
   * Lo que ve el candidato al abrir su enlace.
   *
   * La pauta no puede salir por acá: se proyectan las preguntas sin el campo
   * `correcta`.
   */
  async paraRendir(token: string) {
    const intento = await this.modelo.findOne({ token }).lean();
    if (!intento) throw new NotFoundException('Ese enlace no existe');

    if (intento.vence_at && intento.vence_at < new Date()) {
      throw new GoneException('El plazo para rendir esta prueba ya venció');
    }

    return {
      titulo: intento.prueba_titulo,
      area: intento.prueba_area,
      seniority: intento.prueba_seniority,
      duracion_minutos: intento.duracion_minutos,
      iniciado_at: intento.iniciado_at,
      limite_at: intento.limite_at,
      candidato: {
        nombre: intento.candidato.nombre,
        email: intento.candidato.email,
      },
      preguntas: intento.preguntas.map((p) => ({
        id: p.id,
        enunciado: p.enunciado,
        puntaje: p.puntaje,
        alternativas: p.alternativas.map((a) => ({
          id: a.id,
          texto: a.texto,
        })),
      })),
    };
  }

  async iniciar(token: string) {
    const intento = await this.modelo.findOne({ token });
    if (!intento) throw new NotFoundException('Ese enlace no existe');

    if (!intento.iniciado_at) {
      intento.iniciado_at = new Date();
      intento.limite_at = new Date(
        intento.iniciado_at.getTime() + intento.duracion_minutos * 60_000,
      );
      await intento.save();
    }

    return { limite_at: intento.limite_at };
  }
}
