/**
 * Componentes que o editor e o renderer público conhecem
 * (`componentMap` do front). Qualquer outro nome é recusado [S08].
 */
export const COMPONENT_NAMES = [
  'div',
  'span',
  'button',
  'CustomButton',
  'CustomBox',
  'TextBuilder',
  'Sections',
  'Section',
  'CustomLink',
  'CustomImage',
  'Teste',
] as const;

export type ComponentName = (typeof COMPONENT_NAMES)[number];
