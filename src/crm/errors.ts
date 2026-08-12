import { writeJson } from "./output.js"
import type { Io } from "./types.js"

export class CliError extends Error {
  constructor(
    readonly code: "invalid_arguments" | "missing_credentials",
    message: string,
    readonly exitCode: 1 | 2,
  ) {
    super(message)
  }
}

function providerStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return undefined
  const value = (error as { statusCode?: unknown }).statusCode
  return typeof value === "number" ? value : undefined
}

/**
 * Map a provider failure to a sanitized error. Never serialize the raw error:
 * provider bodies and request details can contain the PIT or customer data.
 */
export function writeProviderError(io: Io, error: unknown): number {
  const status = providerStatus(error)
  if (status === 401 || status === 403) {
    writeJson(io.stderr, {
      error: {
        code: "unauthorized",
        message: "HighLevel rejected the configured credentials",
        status,
        retryable: false,
      },
    })
    return 1
  }

  if (status === 429) {
    writeJson(io.stderr, {
      error: {
        code: "rate_limited",
        message: "HighLevel rate limited the request",
        status,
        retryable: true,
      },
    })
    return 1
  }

  writeJson(io.stderr, {
    error: {
      code: "provider_error",
      message: "HighLevel request failed",
      ...(status === undefined ? {} : { status }),
      retryable: status === undefined || status >= 500,
    },
  })
  return 1
}