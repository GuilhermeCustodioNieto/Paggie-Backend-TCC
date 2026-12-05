import { escapeLike } from './escape-like';

describe('escapeLike', () => {
  it('escapa curingas do LIKE', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
    expect(escapeLike('café')).toBe('café');
  });
});
