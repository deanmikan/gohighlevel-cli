import type { Io } from "./types.js"

export function writeJson(io: (value: string) => void, value: unknown): void {
  io(`${JSON.stringify(value)}\n`)
}

/**
 * Provider-reported or CLI-side pagination facts for the envelope. When this
 * section is absent, the response carries no pagination signal. When present,
 * `hasMore: true` plus `next` tells the caller how to continue; `hasMore:
 * false` means the provider indicated the dataset is exhausted.
 */
export interface PaginationMetadata {
  next?: { cursor?: string; page?: number; fromId?: string }
  hasMore?: boolean
  /** CLI-side bound applied to this request, when different from the default. */
  limit?: number
}

/**
 * Versioned envelope. `data` is always the provider-native response;
 * operation identity and request facts are explicit; pagination is additive.
 */
export function buildEnvelope(
  operation: string,
  request: Record<string, unknown>,
  data: unknown,
  pagination?: PaginationMetadata,
): Record<string, unknown> {
  return {
    schemaVersion: 1,
    operation,
    request,
    data,
    ...(pagination === undefined ? {} : { pagination }),
  }
}