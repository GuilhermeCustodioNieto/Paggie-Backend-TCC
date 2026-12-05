import { Controller, Post, Body } from '@nestjs/common';
import { FreightService } from './freight.service';
import { CalculateFreightDto } from './dto/calculate-freight.dto';
import {
  ApiBadRequestResponse,
  ApiBody,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from 'src/config/security/public.decorator';

@ApiTags('Frete')
@Controller('freight')
export class FreightController {
  constructor(private readonly freightService: FreightService) {}

  // Endpoint: POST /freight/calculate
  @Public()
  @Post('calculate')
  @ApiOperation({
    summary: 'Calcular frete para itens do carrinho',
    description:
      'Recebe CEP e lista de produtos e retorna preço estimado, prazo e breakdown por item.',
  })
  @ApiBody({
    description: 'Dados para cálculo de frete',
    type: CalculateFreightDto,
    examples: {
      produto_unico: {
        summary: 'Um único produto',
        value: {
          cep: '01001000',
          productIds: ['f2ecf1f3-4c87-4d93-a91f-86b3c4d9f8c1'],
        },
      },
      multiplos_produtos: {
        summary: 'Múltiplos produtos',
        value: {
          cep: '30140071',
          productIds: [
            'f2ecf1f3-4c87-4d93-a91f-86b3c4d9f8c1',
            'a0b1c2d3-e4f5-6789-abcd-ef0123456789',
          ],
          quantities: [1, 2],
        },
      },
    },
  })
  @ApiOkResponse({
    description: 'Cálculo realizado com sucesso',
    schema: {
      type: 'object',
      properties: {
        cep: { type: 'string', example: '01001000' },
        totalWeightKg: { type: 'number', example: 2.5 },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: {
                type: 'string',
                example: 'f2ecf1f3-4c87-4d93-a91f-86b3c4d9f8c1',
              },
              quantity: { type: 'number', example: 1 },
              height: { type: 'number', example: 20 },
              width: { type: 'number', example: 15 },
              weight: { type: 'number', example: 1.2 },
            },
          },
        },
        price: { type: 'number', example: 24.1 },
        currency: { type: 'string', example: 'BRL' },
        estimatedDeliveryDays: { type: 'number', example: 3 },
      },
    },
  })
  @ApiBadRequestResponse({
    description: 'Dados inválidos (ex.: CEP inválido ou corpo malformado)',
  })
  @ApiNotFoundResponse({
    description: 'Um ou mais produtos não foram encontrados',
  })
  calculate(@Body() dto: CalculateFreightDto) {
    return this.freightService.calculate(dto);
  }
}
