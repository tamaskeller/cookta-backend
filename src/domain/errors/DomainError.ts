/** A business rule was broken. The API answers 400 VALIDATION_ERROR. */
export class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainError";
  }
}
