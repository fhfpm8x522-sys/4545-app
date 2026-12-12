export function retryRead(count, error) {
  const status = Number(error?.status ?? error?.statusCode);
  if (error?.name === "AbortError" || (status >= 400 && status < 500 && status !== 408))
    return false;
  return count < 2;
}
