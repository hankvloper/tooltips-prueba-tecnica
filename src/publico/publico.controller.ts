import { Controller, Get, Param, Post } from '@nestjs/common';

import { IntentosService } from './intentos.service';
import { OfertasService } from '../ofertas/ofertas.service';

/**
 * Las rutas que abre alguien de afuera desde un enlace del correo.
 * El token es la única credencial.
 */
@Controller('public')
export class PublicoController {
  constructor(
    private readonly intentos: IntentosService,
    private readonly ofertas: OfertasService,
  ) {}

  @Get('pruebas/:token')
  prueba(@Param('token') token: string) {
    return this.intentos.paraRendir(token);
  }

  @Post('pruebas/:token/iniciar')
  iniciar(@Param('token') token: string) {
    return this.intentos.iniciar(token);
  }

  @Get('ofertas/:token/resumen')
  resumenOferta(@Param('token') token: string) {
    return this.ofertas.resumenPublico(token);
  }

  @Get('vacantes')
  vacantes() {
    return this.ofertas.vacantesPublicadas();
  }
}
