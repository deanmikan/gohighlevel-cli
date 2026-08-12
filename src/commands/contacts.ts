import type { PaginationMetadata } from "../crm/output.js"
import type { OptionSpec } from "../crm/parse.js"

export interface ContactsListInput {
  locationId: string
  limit: number
}

export interface ContactsReader {
  list(input: ContactsListInput): Promise<unknown>
}

export const CONTACTS_LIST_SPECS: readonly OptionSpec[] = [
  { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
]

/**
 * Derive pagination facts from the provider-native advanced-search response
 * (`{ contacts, total?, page?, pageLimit? }`) without inventing fields. When
 * the provider does not echo page facts, no pagination metadata is emitted.
 */
export function extractContactsListPagination(data: unknown): PaginationMetadata | undefined {
  if (typeof data !== "object" || data === null) return undefined
  const record = data as Record<string, unknown>
  const total = record.total
  const page = record.page
  const pageLimit = record.pageLimit
  if (typeof total !== "number" || typeof page !== "number" || typeof pageLimit !== "number") {
    return undefined
  }
  const hasMore = page * pageLimit < total
  return {
    hasMore,
    ...(hasMore ? { next: { page: page + 1 } } : {}),
    limit: pageLimit,
  }
}