import { CsvRow, toCsv } from '../csv';

const HEADER = 'Date,Type,Amount,Wallet,Category,Note';

const row = (over: Partial<CsvRow> = {}): CsvRow => ({
  date: new Date(2026, 10, 30, 12).getTime(),
  type: 'expense',
  amountCentavos: 12550,
  wallet: 'Cash',
  category: 'Food',
  note: 'lunch',
  ...over,
});

const body = (r: CsvRow) => toCsv([r]).split('\r\n')[1];

describe('toCsv', () => {
  it('returns only the header for no rows', () => {
    expect(toCsv([])).toBe(HEADER);
  });

  it('writes a basic row', () => {
    expect(toCsv([row()])).toBe(`${HEADER}\r\n2026-11-30,expense,125.50,Cash,Food,lunch`);
  });

  it('uses local YYYY-MM-DD with zero padding', () => {
    expect(body(row({ date: new Date(2026, 0, 5, 9).getTime() }))).toMatch(/^2026-01-05,/);
  });

  it.each([
    [0, '0.00'],
    [5, '0.05'],
    [12500, '125.00'],
    [12550, '125.50'],
    [-500, '-5.00'],
    [-5, '-0.05'],
    [1000000000, '10000000.00'],
  ])('formats %i centavos as %s', (c, expected) => {
    expect(body(row({ amountCentavos: c })).split(',')[2]).toBe(expected);
  });

  it('throws on a non-integer amount', () => {
    expect(() => toCsv([row({ amountCentavos: 1.5 })])).toThrow();
  });

  it('quotes notes containing commas', () => {
    expect(body(row({ note: 'a,b' }))).toMatch(/,"a,b"$/);
  });

  it('quotes and doubles double quotes', () => {
    expect(body(row({ note: 'say "hi"' }))).toMatch(/,"say ""hi"""$/);
  });

  it.each([['a\nb'], ['a\r\nb']])('quotes notes with newlines (%p)', (note) => {
    expect(toCsv([row({ note })]).endsWith(`,"${note}"`)).toBe(true);
  });

  it('quotes commas in wallet and category', () => {
    expect(body(row({ wallet: 'A,B', category: 'C,D' }))).toBe(
      '2026-11-30,expense,125.50,"A,B","C,D",lunch',
    );
  });

  it.each([['=SUM(A1)'], ['+1'], ['-1'], ['@x']])('guards a note starting with %s', (note) => {
    expect(body(row({ note }))).toMatch(new RegExp(`,'${note.replace(/[()+]/g, '\\$&')}$`));
  });

  it('leaves = in the middle of a note alone', () => {
    expect(body(row({ note: 'a=b' }))).toMatch(/,a=b$/);
  });

  it('guards wallet and category', () => {
    expect(body(row({ wallet: '=1', category: '@c' }))).toBe(
      "2026-11-30,expense,125.50,'=1,'@c,lunch",
    );
  });

  it('guards before quoting', () => {
    expect(body(row({ note: '=1,2' }))).toMatch(/,"'=1,2"$/);
  });

  it('does not guard a negative amount', () => {
    expect(body(row({ amountCentavos: -500 }))).toMatch(/^[^,]+,expense,-5\.00,/);
  });

  it('leaves a trailing empty field for an empty note', () => {
    expect(body(row({ note: '' }))).toBe('2026-11-30,expense,125.50,Cash,Food,');
  });

  it('joins rows with CRLF and no trailing newline', () => {
    const out = toCsv([row(), row({ type: 'income' }), row({ type: 'transfer' })]);
    expect(out.split('\r\n')).toHaveLength(4);
    expect(out.endsWith('\n')).toBe(false);
  });
});
