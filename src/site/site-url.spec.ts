import { configureSiteUrls, siteUrl } from './site-url';

describe('siteUrl', () => {
  afterEach(() => configureSiteUrls({ baseUrl: 'http://localhost:3000' }));

  it('sem domínio raiz: caminho no front', () => {
    configureSiteUrls({ baseUrl: 'https://paggie.app/' });
    expect(siteUrl('cafe')).toBe('https://paggie.app/cafe');
    expect(siteUrl('cafe', 'contato')).toBe('https://paggie.app/cafe/contato');
  });

  it('com domínio raiz: subdomínio (E2.3)', () => {
    configureSiteUrls({
      baseUrl: 'https://paggie.app',
      rootDomain: 'paggie.app',
    });
    expect(siteUrl('cafe')).toBe('https://cafe.paggie.app');
    expect(siteUrl('cafe', 'contato')).toBe('https://cafe.paggie.app/contato');
  });
});
