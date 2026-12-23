/** A switch on a union fell through. The value is not included: it may be personal data. */
export function assertNever(value: never): never {
  void value;
  throw new Error('Unexpected value');
}
