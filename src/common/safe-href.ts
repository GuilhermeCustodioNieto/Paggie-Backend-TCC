import { registerDecorator, ValidationOptions } from 'class-validator';

/** Esquemas aceitos em links dos sites; caminho relativo e âncora também. */
const ALLOWED = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#|\?)/i;
const MAX_HREF = 2048;

/** `javascript:`, `data:`, `vbscript:`... nunca chegam ao HTML público. */
export function isSafeHref(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  if (typeof value !== 'string' || value.length > MAX_HREF) return false;
  // Navegadores ignoram espaços e controles no início do esquema.
  // eslint-disable-next-line no-control-regex
  const normalized = value.replace(/[\u0000- ]/g, '');
  return ALLOWED.test(normalized);
}

/** Valida `props.href` (e `props.link`) de um componente do web builder. */
export function HasSafeLinks(options?: ValidationOptions) {
  return (target: object, propertyName: string) =>
    registerDecorator({
      name: 'hasSafeLinks',
      target: target.constructor,
      propertyName,
      options: {
        message:
          'Link inválido: use http(s)://, mailto:, tel:, um caminho (/...) ou uma âncora (#...)',
        ...options,
      },
      validator: {
        validate(props: unknown) {
          if (!props || typeof props !== 'object') return true;
          const p = props as Record<string, unknown>;
          return isSafeHref(p.href) && isSafeHref(p.link);
        },
      },
    });
}
