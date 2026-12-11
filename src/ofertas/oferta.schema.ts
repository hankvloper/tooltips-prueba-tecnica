import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type OfertaDocument = Oferta & Document;

@Schema({ collection: 'ofertas', timestamps: true })
export class Oferta {
  @Prop({ required: true, unique: true }) token: string;
  @Prop() numero: number;
  @Prop() cargo: string;
  @Prop() candidato_nombre: string;
  @Prop() vigencia_hasta: Date;
  @Prop() renta_bruta: number;
  @Prop() estado: string;
  @Prop() respondida_at?: Date;
  @Prop() anulada_at?: Date;
}
export const OfertaSchema = SchemaFactory.createForClass(Oferta);
