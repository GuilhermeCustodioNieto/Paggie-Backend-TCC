import { BadRequestException } from '@nestjs/common';
import { parseComponent, parseComponents } from './parse-components';

const pageId = '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0001';
const valid = {
  id: '0b6f3c43-4a0f-4f4b-9a0e-8b1d1b1f0002',
  parentId: null,
  componentName: 'TextBuilder',
  x: 1,
  y: 2,
  width: 100,
  height: '50%',
  props: { text: 'oi' },
};

describe('parseComponents', () => {
  it('aceita string JSON, força o pageId da rota e converte medidas numéricas', () => {
    const [dto] = parseComponents(
      JSON.stringify([{ ...valid, pageId: 'outro' }]),
      pageId,
    );
    expect(dto.pageId).toBe(pageId);
    expect(dto.width).toBe('100');
    expect(dto.height).toBe('50%');
  });

  it('descarta campos desconhecidos', () => {
    const [dto] = parseComponents(
      [{ ...valid, createdAt: 'x', data: { imageField: 'f', type: 't' } }],
      pageId,
    );
    expect(dto).not.toHaveProperty('createdAt');
    expect(dto.data).not.toHaveProperty('imageField');
    expect(dto.data?.type).toBe('t');
  });

  it.each([
    ['JSON inválido', 'não é json'],
    ['não é lista', { a: 1 }],
    ['componentName fora da lista', [{ ...valid, componentName: 'script' }]],
    ['medida com ;', [{ ...valid, width: '1px;color:red' }]],
    ['parentId não UUID', [{ ...valid, parentId: "1' OR 1=1" }]],
    ['x não numérico', [{ ...valid, x: 'a' }]],
    ['productIds não UUID', [{ ...valid, data: { productIds: ['x'] } }]],
    ['item não objeto', ['texto']],
  ])('recusa %s', (_case, raw) => {
    expect(() => parseComponents(raw, pageId)).toThrow(BadRequestException);
  });

  it('limita a quantidade de componentes', () => {
    const many = Array.from({ length: 1001 }, () => valid);
    expect(() => parseComponents(many, pageId)).toThrow(BadRequestException);
  });
});

describe('parseComponent', () => {
  it('exige pageId UUID no componente avulso', () => {
    expect(() => parseComponent(valid)).toThrow(BadRequestException);
    expect(parseComponent({ ...valid, pageId }).pageId).toBe(pageId);
  });
});
