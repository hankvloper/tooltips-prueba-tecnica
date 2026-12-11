import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type IntentoDocument = Intento & Document;

@Schema({ _id: false })
export class Alternativa {
  @Prop({ required: true }) id: string;
  @Prop({ required: true }) texto: string;
  /** ⚠️ La pauta. */
  @Prop({ default: false }) correcta: boolean;
}
export const AlternativaSchema = SchemaFactory.createForClass(Alternativa);

@Schema({ _id: false })
export class Pregunta {
  @Prop({ required: true }) id: string;
  @Prop({ required: true }) enunciado: string;
  /** Por qué la correcta es la correcta. Se le muestra a quien corrige. */
  @Prop() explicacion?: string;
  @Prop({ default: 1 }) puntaje: number;
  @Prop({ type: [AlternativaSchema], default: [] }) alternativas: Alternativa[];
}
export const PreguntaSchema = SchemaFactory.createForClass(Pregunta);

@Schema({ _id: false })
export class CandidatoIntento {
  @Prop() nombre: string;
  @Prop() email: string;
  @Prop() rut: string;
  @Prop() telefono: string;
  @Prop() postulante_id: string;
}
export const CandidatoIntentoSchema =
  SchemaFactory.createForClass(CandidatoIntento);

@Schema({ collection: 'intentos_prueba', timestamps: true })
export class Intento {
  @Prop({ required: true, unique: true }) token: string;
  @Prop() prueba_titulo: string;
  @Prop() prueba_area: string;
  @Prop() prueba_seniority: string;
  @Prop() duracion_minutos: number;
  @Prop() vence_at?: Date;
  @Prop() iniciado_at?: Date;
  @Prop() limite_at?: Date;
  @Prop({ type: CandidatoIntentoSchema }) candidato: CandidatoIntento;
  @Prop({ type: [PreguntaSchema], default: [] }) preguntas: Pregunta[];
}
export const IntentoSchema = SchemaFactory.createForClass(Intento);
