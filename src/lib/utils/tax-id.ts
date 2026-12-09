/**
 * CPF e CNPJ conferidos pelos dígitos verificadores (2026-12-09, com o cadastro fiscal do cliente para a nota). Só
 * dígitos entram; sequência repetida ("111.111.111-11") passa na conta mas não existe, e é recusada.
 */

const repeated = (digits: string) => /^(\d)\1+$/.test(digits);

function checkDigit(digits: string, weights: number[]) {
  const sum = weights.reduce((total, weight, index) => total + Number(digits[index]) * weight, 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function isValidCpf(digits: string) {
  if (!/^\d{11}$/.test(digits) || repeated(digits)) return false;
  const first = checkDigit(digits, [10, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(digits, [11, 10, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(digits[9]) && second === Number(digits[10]);
}

export function isValidCnpj(digits: string) {
  if (!/^\d{14}$/.test(digits) || repeated(digits)) return false;
  const first = checkDigit(digits, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const second = checkDigit(digits, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return first === Number(digits[12]) && second === Number(digits[13]);
}

/** CPF (11 dígitos) ou CNPJ (14), válido pelos verificadores. */
export const isValidTaxId = (digits: string) => (digits.length === 11 ? isValidCpf(digits) : isValidCnpj(digits));

/** Como se escreve: 123.456.789-09 ou 12.345.678/0001-90. */
export function formatTaxId(digits: string) {
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return digits;
}
