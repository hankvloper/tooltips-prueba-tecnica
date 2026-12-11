// Gateway. Estas rutas se publican SIN JwtAuthGuard: el token del enlace es
// la credencial. Caddy las expone en /crm/bff/public/*.

import { Controller, Get, Param, Post } from '@nestjs/common';
import { ProxyService } from '../common/proxy.service';

@Controller('public')
export class PublicoController {
  constructor(private readonly proxy: ProxyService) {}

  @Get('pruebas/:token')
  prueba(@Param('token') token: string) {
    return this.proxy.get('people', `/public/pruebas/${token}`);
  }

  @Post('pruebas/:token/iniciar')
  iniciar(@Param('token') token: string) {
    return this.proxy.post('people', `/public/pruebas/${token}/iniciar`, {});
  }

  @Get('ofertas/:token/resumen')
  resumen(@Param('token') token: string) {
    return this.proxy.get('people', `/public/ofertas/${token}/resumen`);
  }

  @Get('vacantes')
  vacantes() {
    return this.proxy.get('people', '/public/vacantes');
  }
}
