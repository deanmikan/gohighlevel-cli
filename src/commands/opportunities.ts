import type { PaginationMetadata } from "../crm/output.js"
import type { OptionSpec, ParsedValue } from "../crm/parse.js"
import type { Connection } from "../crm/env.js"

export interface OpportunitiesSearchInput {
  locationId: string
  q?: string
  pipelineId?: string
  pipelineStageId?: string
  contactId?: string
  status?: string
  assignedTo?: string
  page: number
  limit: number
}

export interface OpportunitiesGetInput {
  id: string
}

export interface OpportunitiesListInput {
  locationId: string
  limit: number
}

export interface OpportunitiesReader {
  search(input: OpportunitiesSearchInput): Promise<unknown>
  get(input: OpportunitiesGetInput): Promise<unknown>
  listPipelines(input: { locationId: string }): Promise<unknown>
  listLostReasons(input: OpportunitiesListInput): Promise<unknown>
}

export interface OpportunitiesOperation {
  specs: readonly OptionSpec[]
  /** Semantic validation run before any client is created. */
  validate?(values: Record<string, ParsedValue>): void
  run(
    values: Record<string, ParsedValue>,
    connection: Connection,
    reader: OpportunitiesReader,
  ): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }>
}

const OPPORTUNITY_ID: OptionSpec = {
  flag: "--opportunity-id",
  kind: "id",
  label: "opportunity id",
  required: true,
}

function stringValue(values: Record<string, ParsedValue>, flag: string): string | undefined {
  const value = values[flag]
  return typeof value === "string" ? value : undefined
}

function numberValue(values: Record<string, ParsedValue>, flag: string, fallback: number): number {
  const value = values[flag]
  return typeof value === "number" ? value : fallback
}

export const OPPORTUNITIES_OPERATIONS: Readonly<Record<string, OpportunitiesOperation>> = {
  search: {
    specs: [
      { flag: "--query", kind: "string", label: "search query" },
      { flag: "--pipeline-id", kind: "id", label: "pipeline id" },
      { flag: "--pipeline-stage-id", kind: "id", label: "pipeline stage id" },
      { flag: "--contact-id", kind: "id", label: "contact id" },
      { flag: "--status", kind: "string", label: "opportunity status" },
      { flag: "--assigned-to", kind: "id", label: "user id" },
      { flag: "--page", kind: "int", min: 1, max: 10_000, default: 1 },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
    ],
    async run(values, connection, reader) {
      const input: OpportunitiesSearchInput = {
        locationId: connection.locationId,
        page: numberValue(values, "--page", 1),
        limit: numberValue(values, "--limit", 20),
      }
      for (const [flag, key] of [
        ["--query", "q"],
        ["--pipeline-id", "pipelineId"],
        ["--pipeline-stage-id", "pipelineStageId"],
        ["--contact-id", "contactId"],
        ["--status", "status"],
        ["--assigned-to", "assignedTo"],
      ] as const) {
        const value = stringValue(values, flag)
        if (value !== undefined) input[key] = value
      }
      const data = await reader.search(input)
      const pagination = extractOpportunitiesSearchPagination(data, input.limit)
      return {
        request: { ...input },
        data,
        ...(pagination === undefined ? {} : { pagination }),
      }
    },
  },
  get: {
    specs: [OPPORTUNITY_ID],
    async run(values, _connection, reader) {
      const input = { id: stringValue(values, "--opportunity-id") ?? "" }
      return { request: input, data: await reader.get(input) }
    },
  },
  "pipelines/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listPipelines(input) }
    },
  },
  "lost-reasons/list": {
    specs: [{ flag: "--limit", kind: "int", min: 1, max: 100, default: 20 }],
    async run(values, connection, reader) {
      const input = { locationId: connection.locationId, limit: numberValue(values, "--limit", 20) }
      return { request: input, data: await reader.listLostReasons(input) }
    },
  },
}

/**
 * GET search returns `{ opportunities, meta: { total?, nextPageUrl?,
 * startAfterId?, startAfter?, nextPage?, currentPage? } }`. Surface provider
 * page facts only when the provider sent them; never invent completeness.
 */
export function extractOpportunitiesSearchPagination(
  data: unknown,
  limit: number,
): PaginationMetadata | undefined {
  if (typeof data !== "object" || data === null) return undefined
  const meta = (data as Record<string, unknown>).meta
  if (typeof meta !== "object" || meta === null) return undefined
  const metaRecord = meta as Record<string, unknown>
  const hasMore =
    typeof metaRecord.nextPageUrl === "string" ||
    typeof metaRecord.nextPage === "number" ||
    typeof metaRecord.startAfterId === "string" ||
    typeof metaRecord.startAfter === "number"
  if (!hasMore) return undefined
  const next: NonNullable<PaginationMetadata["next"]> = {}
  if (typeof metaRecord.page === "number") next.page = metaRecord.page
  if (typeof metaRecord.nextPage === "number") next.page = metaRecord.nextPage
  if (typeof metaRecord.startAfterId === "string") next.fromId = metaRecord.startAfterId
  if (typeof metaRecord.startAfter === "number") next.cursor = String(metaRecord.startAfter)
  return { hasMore, next, limit }
}