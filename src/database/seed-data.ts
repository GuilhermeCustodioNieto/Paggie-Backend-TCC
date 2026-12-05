import { Plan } from '../plans/entities/plan.entity';

/** Dados de referência que toda instalação precisa ter. */
export const ACCESS_LEVELS = ['COMMON', 'SELLER', 'ADMIN'] as const;

export const DEFAULT_PLAN_NAME = 'Plano Gratuito';

export const PLANS: Omit<Plan, 'id' | 'sellers'>[] = [
  {
    name: DEFAULT_PLAN_NAME,
    price: 0,
    durationInMonths: 1,
    templatesLimit: 1,
    pagesLimit: 3,
    componentsLimit: 10,
    domainIncluded: false,
    description: 'Até 1 template, Até 3 páginas, Acesso a 10 componentes',
  },
  {
    name: 'Plano Plus',
    price: 29.9,
    durationInMonths: 1,
    templatesLimit: 2,
    pagesLimit: 5,
    componentsLimit: 15,
    domainIncluded: false,
    description: 'Até 2 templates, Até 5 páginas, Acesso a 15 componentes',
  },
];

export const CATEGORIES = [
  'Alimentação',
  'Moda',
  'Beleza',
  'Artesanato',
  'Casa e Decoração',
  'Eletrônicos',
  'Saúde e Bem-estar',
  'Serviços',
  'Educação',
  'Pets',
];
