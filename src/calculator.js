export function calculate(input) {
  if (typeof input !== "string" || input.length === 0 || input.length > 100) {
    throw new Error("Masukkan ekspresi matematika (maksimal 100 karakter).");
  }

  const tokens = [];
  const tokenPattern = /\s*(\*\*|[()+\-*\/%]|(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)/giy;
  let match;
  while (tokenPattern.lastIndex < input.length) {
    if (!input.slice(tokenPattern.lastIndex).trim()) break;
    match = tokenPattern.exec(input);
    if (!match) {
      throw new Error("Ekspresi hanya boleh berisi angka dan operator + - * / % ** ( ).");
    }
    tokens.push(match[1]);
  }

  let position = 0;
  const peek = () => tokens[position];
  const take = () => tokens[position++];
  const ensureFinite = (value) => {
    if (!Number.isFinite(value)) throw new Error("Hasilnya bukan angka yang valid.");
    return value;
  };

  function primary() {
    if (peek() === "(") {
      take();
      const value = expression();
      if (take() !== ")") throw new Error("Kurung tidak seimbang.");
      return value;
    }

    const token = take();
    if (!token || !/^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(token)) {
      throw new Error("Ekspresi matematika tidak valid.");
    }
    return Number(token);
  }

  function power() {
    const left = primary();
    if (peek() === "**") {
      take();
      return ensureFinite(left ** unary());
    }
    return left;
  }

  function unary() {
    if (peek() === "+") {
      take();
      return unary();
    }
    if (peek() === "-") {
      take();
      return -unary();
    }
    return power();
  }

  function term() {
    let value = unary();
    while (["*", "/", "%"].includes(peek())) {
      const operator = take();
      const right = unary();
      if ((operator === "/" || operator === "%") && right === 0) {
        throw new Error("Tidak bisa membagi dengan nol.");
      }
      value = ensureFinite(
        operator === "*" ? value * right :
          operator === "/" ? value / right : value % right,
      );
    }
    return value;
  }

  function expression() {
    let value = term();
    while (peek() === "+" || peek() === "-") {
      const operator = take();
      const right = term();
      value = ensureFinite(operator === "+" ? value + right : value - right);
    }
    return value;
  }

  const result = expression();
  if (position !== tokens.length) throw new Error("Ekspresi matematika tidak valid.");
  return ensureFinite(result);
}
