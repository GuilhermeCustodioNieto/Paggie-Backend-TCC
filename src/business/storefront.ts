import type { Business } from './entities/business.entity';
import type { DeliveryMethod } from './entities/delivery-method';

/**
 * O que a vitrine e as páginas públicas mostram de um negócio. Sem
 * documento (CPF/CNPJ), vendedor, endereço completo, denúncias ou pedidos —
 * antes as rotas públicas devolviam a entidade inteira.
 */
export interface PublicBusiness {
  id: string;
  name: string;
  description: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  categories: { id: string; name: string }[];
  city: string | null;
  state: string | null;
  deliveryMethods: DeliveryMethod[];
  site: { slug: string; url: string } | null;
  rating: { average: number | null; count: number };
}

export function toPublicBusiness(
  business: Business,
  rating: { average: number | null; count: number } = {
    average: null,
    count: 0,
  },
): PublicBusiness {
  return {
    id: business.id,
    name: business.name,
    description: business.description ?? null,
    logoUrl: business.logoUrl ?? null,
    bannerUrl: business.bannerUrl ?? null,
    categories: (business.categories ?? []).map((c) => ({
      id: c.id,
      name: c.name,
    })),
    city: business.address?.city ?? null,
    state: business.address?.state ?? null,
    deliveryMethods: business.deliveryMethods ?? [],
    site: business.site
      ? { slug: business.site.slug, url: business.site.url }
      : null,
    rating,
  };
}
