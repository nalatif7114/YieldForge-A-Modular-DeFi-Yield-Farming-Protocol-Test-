export function getErrorMessage(
  error: unknown,
  fallback = "Request failed"
): string {
  if (!error) return fallback;

  if (typeof error === "string") return error;

  const candidate = error as {
    shortMessage?: string;
    message?: string;
    cause?: { shortMessage?: string; message?: string };
  };

  const message =
    candidate.shortMessage ||
    candidate.cause?.shortMessage ||
    candidate.message ||
    candidate.cause?.message ||
    fallback;

  if (/user rejected|user denied|rejected the request/i.test(message)) {
    return "Transaction rejected in wallet.";
  }

  if (/insufficient funds/i.test(message)) {
    return "Insufficient funds for gas.";
  }

  return message.length > 240 ? `${message.slice(0, 237)}...` : message;
}
