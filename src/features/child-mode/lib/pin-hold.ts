/** Grown-up exit from Pip screens: a child tap does nothing; a 3s hold returns to parent mode. */
export const HOLD_TO_EXIT_MS = 3000;

let resetCode = '';

export function holdPinReset(code: string) {
  resetCode = code;
}

export function readPinReset() {
  return resetCode;
}

export function clearPinReset() {
  resetCode = '';
}
