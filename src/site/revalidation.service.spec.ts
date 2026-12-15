import { RevalidationService } from './revalidation.service';

describe('RevalidationService', () => {
  const fetchMock = jest.fn<Promise<unknown>, [string, RequestInit]>();
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as never;
  });

  function make(env: Record<string, string | undefined>) {
    const config = { get: (k: string) => env[k] };
    const invalidator = { onSiteChange: jest.fn() };
    const sites = {
      find: jest.fn().mockResolvedValue([{ id: 's1', slug: 'doceria' }]),
    };
    const service = new RevalidationService(
      config as never,
      invalidator as never,
      sites as never,
    );
    return { service, invalidator, sites };
  }

  const env = {
    FRONT_REVALIDATE_URL: 'https://front/api/revalidate',
    REVALIDATE_SECRET: 's3cret',
  };

  it('avisa o front com as tags do site e da vitrine, com o segredo', async () => {
    const { service } = make(env);
    await service.revalidateSites(['s1']);

    expect(fetchMock).toHaveBeenCalledWith(
      'https://front/api/revalidate',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          'x-revalidate-secret': 's3cret',
        }) as unknown,
        body: JSON.stringify({ tags: ['site:doceria', 'storefront'] }),
      }),
    );
  });

  it('slug antigo também é revalidado', async () => {
    const { service } = make(env);
    await service.revalidateSlug('antigo');
    expect(fetchMock.mock.calls[0][1].body).toBe(
      JSON.stringify({ tags: ['site:antigo', 'storefront'] }),
    );
  });

  it('sem configuração não chama o front nem se inscreve nas mudanças', async () => {
    const { service, invalidator } = make({});
    service.onModuleInit();
    await service.revalidateSlug('x');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(invalidator.onSiteChange).not.toHaveBeenCalled();

    const configured = make(env);
    configured.service.onModuleInit();
    expect(configured.invalidator.onSiteChange).toHaveBeenCalled();
  });

  it('front fora do ar ou recusando não derruba a escrita', async () => {
    const { service } = make(env);
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    await expect(service.revalidateSlug('x')).resolves.toBeUndefined();
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });
    await expect(service.revalidateSlug('x')).resolves.toBeUndefined();
  });
});
