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
