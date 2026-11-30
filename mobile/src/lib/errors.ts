/** A user-fixable problem with input. `fieldErrors` maps form fields to messages. */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

/** The action breaks an app rule (e.g. archiving your only wallet). Message is shown to the user. */
export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RuleError';
  }
}

export class NotFoundError extends Error {
  constructor(what: string) {
    super(`${what} not found`);
    this.name = 'NotFoundError';
  }
}

/** Turn a Zod error into our ValidationError, keeping the first message per field. */
export function fromZodIssues(
  issues: readonly { path: readonly PropertyKey[]; message: string }[],
): ValidationError {
  const fieldErrors: Record<string, string> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? 'form');
    fieldErrors[key] ??= issue.message;
  }
  const messages = Object.values(fieldErrors);
  return new ValidationError(
    messages.length === 1 ? messages[0] : 'Check the highlighted fields',
    fieldErrors,
  );
}
