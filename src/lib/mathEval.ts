/**
 * Safe recursive-descent arithmetic evaluator (no eval / Function, MV3 CSP safe!).
 * Supports +, -, *, /, %, parentheses, unary +/-, and decimals.
 */
export function evaluateMathExpression(input: string): string | null {
  const cleaned = input.replace(/\s+/g, '');
  if (!cleaned || cleaned.length > 64) return null;
  if (!/^[0-9+\-*/%.()]+$/.test(cleaned)) return null;
  if (!/[+\-*/%]/.test(cleaned)) return null;

  let pos = 0;

  function peek(): string {
    return cleaned[pos] ?? '';
  }

  function parseExpression(): number {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = cleaned[pos++];
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = cleaned[pos++];
      const right = parseFactor();
      if ((op === '/' || op === '%') && right === 0) return Number.NaN;
      left = op === '*' ? left * right : op === '/' ? left / right : left % right;
    }
    return left;
  }

  function parseFactor(): number {
    if (peek() === '+') {
      pos++;
      return parseFactor();
    }
    if (peek() === '-') {
      pos++;
      return -parseFactor();
    }
    if (peek() === '(') {
      pos++;
      const value = parseExpression();
      if (peek() !== ')') return Number.NaN;
      pos++;
      return value;
    }
    const start = pos;
    let dots = 0;
    while (pos < cleaned.length && ((cleaned[pos] >= '0' && cleaned[pos] <= '9') || cleaned[pos] === '.')) {
      if (cleaned[pos] === '.') dots++;
      pos++;
    }
    if (pos === start || dots > 1) return Number.NaN;
    return Number(cleaned.slice(start, pos));
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) return null;
  if (Number.isInteger(result)) return String(result);
  return Number(result.toFixed(6)).toString();
}
