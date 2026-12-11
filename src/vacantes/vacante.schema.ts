import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type VacanteDocument = Vacante & Document;

@Schema({ collection: 'vacantes', timestamps: true })
export class Vacante {
  @Prop() titulo: string;
  @Prop() area: string;
  @Prop() seniority: string;
  @Prop() modalidad: string;
  @Prop() ciudad: string;
  @Prop() descripcion: string;
  @Prop() requisitos: string;
  @Prop() publicada_at: Date;
  @Prop() estado: string;
  @Prop() postulantes_count: number;
  @Prop() renta_min: number;
  @Prop() renta_max: number;
}
export const VacanteSchema = SchemaFactory.createForClass(Vacante);
