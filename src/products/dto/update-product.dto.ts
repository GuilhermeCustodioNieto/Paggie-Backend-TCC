import { OmitType, PartialType } from '@nestjs/mapped-types';
import { CreateProductDto } from './create-product.dto';

/** O negócio dono do produto não muda por aqui. */
export class UpdateProductDto extends PartialType(
  OmitType(CreateProductDto, ['businessId'] as const),
) {}
