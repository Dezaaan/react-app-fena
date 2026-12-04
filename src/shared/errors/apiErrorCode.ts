import { AppError } from "./AppError";

/**
 * The backend's own error code, when the server sent one: a feature's
 * specific reason, such as why a 409 happened. More specific than
 * `AppError.code`, which only reflects the HTTP status.
 */
export const apiErrorCode = (error: unknown): string | undefined => {
  if (!(error instanceof AppError)) {
    return undefined;
  }

  const { details } = error;

  return typeof details === "object" &&
    details !== null &&
    "code" in details &&
    typeof details.code === "string"
    ? details.code
    : undefined;
};
