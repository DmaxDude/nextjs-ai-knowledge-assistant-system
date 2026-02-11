type OpenAIErrorLike = {
  status?: number
  code?: string
  type?: string
  message?: string
}

export type OpenAIErrorDetails = {
  status?: number
  code?: string
  type?: string
  message: string
}

export function getOpenAIErrorDetails(
  error: unknown
): OpenAIErrorDetails | null {
  if (typeof error !== "object" || error === null) return null

  const candidate = error as OpenAIErrorLike
  const hasOpenAISignature =
    typeof candidate.status === "number" ||
    typeof candidate.code === "string" ||
    typeof candidate.type === "string"

  if (!hasOpenAISignature) return null

  return {
    status: candidate.status,
    code: candidate.code,
    type: candidate.type,
    message:
      typeof candidate.message === "string" && candidate.message.trim()
        ? candidate.message
        : "OpenAI request failed",
  }
}

export function isQuotaOrRateLimitError(error: unknown): boolean {
  const details = getOpenAIErrorDetails(error)
  if (!details) return false

  return (
    details.status === 429 ||
    details.code === "insufficient_quota" ||
    details.type === "insufficient_quota"
  )
}

export function isAuthError(error: unknown): boolean {
  const details = getOpenAIErrorDetails(error)
  return details?.status === 401
}
