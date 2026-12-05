import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync, ValidationError } from 'class-validator';
import { CreateComponentDto } from './create-component.dto';

const MAX_COMPONENTS = 1000;

function messages(errors: ValidationError[], prefix = ''): string[] {
  return errors.flatMap((error) => [
    ...Object.values(error.constraints ?? {}).map((m) => `${prefix}${m}`),
    ...messages(error.children ?? [], `${prefix}${error.property}.`),
  ]);
}

/**
 * Valida a lista de componentes vinda de multipart (string JSON) ou JSON
 * com as regras do DTO [S08].
 */
export function parseComponents(
  raw: unknown,
  pageId: string,
): CreateComponentDto[] {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      throw new BadRequestException('components deve ser um JSON válido');
    }
  }
  if (!Array.isArray(value)) {
    throw new BadRequestException('components deve ser uma lista');
  }
  if (value.length > MAX_COMPONENTS) {
    throw new BadRequestException(
      `No máximo ${MAX_COMPONENTS} componentes por página`,
    );
  }
  // A página é sempre a da rota; o `pageId` do item é ignorado.
  return value.map((item: unknown, index) =>
    parseComponent(
      item && typeof item === 'object' ? { ...item, pageId } : item,
      `components[${index}].`,
    ),
  );
}

/** `version` do multipart (string) ou JSON; ausente = sem checagem. */
export function parseVersion(raw: unknown): number | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  const value = typeof raw === 'string' ? Number(raw) : raw;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new BadRequestException('version deve ser um inteiro >= 0');
  }
  return value;
}

export function parseComponent(raw: unknown, prefix = ''): CreateComponentDto {
  let value: unknown = raw;
  if (typeof raw === 'string') {
    try {
      value = JSON.parse(raw);
    } catch {
      throw new BadRequestException('component deve ser um JSON válido');
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new BadRequestException('Componente inválido');
  }
  const dto = plainToInstance(CreateComponentDto, value);
  // Campos desconhecidos são descartados (o editor reenvia o que recebeu do
  // GET, com relações e imagens); os conhecidos são validados.
  const errors = validateSync(dto, { whitelist: true });
  if (errors.length > 0) {
    throw new BadRequestException(messages(errors, prefix));
  }
  return dto;
}
