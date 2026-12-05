import { InitialSchema1796503098162 } from './1796503098162-InitialSchema';
import { CheckoutAndPayments1796503970152 } from './1796503970152-CheckoutAndPayments';
import { ImageStorageAndSiteSlug1796505177477 } from './1796505177477-ImageStorageAndSiteSlug';
import { OrderShipping1796511459431 } from './1796511459431-OrderShipping';
import { ModerationAndFavorites1796512086672 } from './1796512086672-ModerationAndFavorites';
import { Chat1796513068616 } from './1796513068616-Chat';

/**
 * Lista explícita (e ordenada) das migrations. Ao gerar uma nova, adicione-a
 * aqui — a API e a CLI leem desta lista, sem glob.
 */
// eslint-disable-next-line @typescript-eslint/no-unsafe-function-type
export const MIGRATIONS: Function[] = [
  InitialSchema1796503098162,
  CheckoutAndPayments1796503970152,
  ImageStorageAndSiteSlug1796505177477,
  OrderShipping1796511459431,
  ModerationAndFavorites1796512086672,
  Chat1796513068616,
];
