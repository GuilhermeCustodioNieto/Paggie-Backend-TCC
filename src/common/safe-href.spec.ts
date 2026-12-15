import { isSafeHref } from './safe-href';

describe('isSafeHref', () => {
  it.each([
    'https://paggie.com',
    'http://x.test/a?b=1',
    'mailto:ana@x.test',
    'tel:+5511999999999',
    '/produtos',
    '#contato',
    '',
    undefined,
  ])('aceita %p', (href) => expect(isSafeHref(href)).toBe(true));

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'java\tscript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox',
    '//evil.test',
    'evil.test',
    42,
    'https://x.test/' + 'a'.repeat(3000),
  ])('recusa %p', (href) => expect(isSafeHref(href)).toBe(false));
});
