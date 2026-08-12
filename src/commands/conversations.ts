import type { PaginationMetadata } from "../crm/output.js"
import type { OptionSpec, ParsedValue } from "../crm/parse.js"
import type { Connection } from "../crm/env.js"

export interface ConversationsSearchInput {
  locationId: string
  query?: string
  contactId?: string
  assignedTo?: string
  limit: number
}

export interface ConversationGetInput {
  conversationId: string
}

export interface MessagesListInput {
  conversationId: string
  lastMessageId?: string
  limit: number
}

export interface UnsubscriptionGetInput {
  locationId: string
  contactId: string
  email?: string
}

export interface ConversationsReader {
  search(input: ConversationsSearchInput): Promise<unknown>
  get(input: ConversationGetInput): Promise<unknown>
  listMessages(input: MessagesListInput): Promise<unknown>
  listCustomSubtypes(input: { locationId: string }): Promise<unknown>
  getUnsubscriptionStatus(input: UnsubscriptionGetInput): Promise<unknown>
}

export interface ConversationsOperation {
  specs: readonly OptionSpec[]
  /** Semantic validation run before any client is created. */
  validate?(values: Record<string, ParsedValue>): void
  run(
    values: Record<string, ParsedValue>,
    connection: Connection,
    reader: ConversationsReader,
  ): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }>
}

const CONVERSATION_ID: OptionSpec = {
  flag: "--conversation-id",
  kind: "id",
  label: "conversation id",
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

export const CONVERSATIONS_OPERATIONS: Readonly<Record<string, ConversationsOperation>> = {
  search: {
    specs: [
      { flag: "--query", kind: "string", label: "search query" },
      { flag: "--contact-id", kind: "id", label: "contact id" },
      { flag: "--assigned-to", kind: "id", label: "user id" },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
    ],
    async run(values, connection, reader) {
      const input: ConversationsSearchInput = {
        locationId: connection.locationId,
        limit: numberValue(values, "--limit", 20),
      }
      for (const [flag, key] of [
        ["--query", "query"],
        ["--contact-id", "contactId"],
        ["--assigned-to", "assignedTo"],
      ] as const) {
        const value = stringValue(values, flag)
        if (value !== undefined) input[key] = value
      }
      return { request: { ...input }, data: await reader.search(input) }
    },
  },
  get: {
    specs: [CONVERSATION_ID],
    async run(values, _connection, reader) {
      const input = { conversationId: stringValue(values, "--conversation-id") ?? "" }
      return { request: input, data: await reader.get(input) }
    },
  },
  "messages/list": {
    specs: [
      CONVERSATION_ID,
      { flag: "--last-message-id", kind: "id", label: "message id" },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
    ],
    async run(values, _connection, reader) {
      const input: MessagesListInput = {
        conversationId: stringValue(values, "--conversation-id") ?? "",
        limit: numberValue(values, "--limit", 20),
      }
      const lastMessageId = stringValue(values, "--last-message-id")
      if (lastMessageId !== undefined) input.lastMessageId = lastMessageId
      const data = await reader.listMessages(input)
      const pagination = extractMessagesListPagination(data, input.limit)
      return {
        request: { ...input },
        data,
        ...(pagination === undefined ? {} : { pagination }),
      }
    },
  },
  "custom-subtypes/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listCustomSubtypes(input) }
    },
  },
  "unsubscription/get": {
    specs: [
      { flag: "--contact-id", kind: "id", label: "contact id", required: true },
      { flag: "--email", kind: "string", label: "email address" },
    ],
    async run(values, connection, reader) {
      const input: UnsubscriptionGetInput = {
        locationId: connection.locationId,
        contactId: stringValue(values, "--contact-id") ?? "",
      }
      const email = stringValue(values, "--email")
      if (email !== undefined) input.email = email
      return { request: { ...input }, data: await reader.getUnsubscriptionStatus(input) }
    },
  },
}

/**
 * Message list returns `{ messages, lastMessageId, nextPage }`. Surface the
 * provider cursor only when the provider sent the `nextPage` signal; never
 * claim completeness on a single bounded page.
 */
export function extractMessagesListPagination(
  data: unknown,
  limit: number,
): PaginationMetadata | undefined {
  if (typeof data !== "object" || data === null) return undefined
  const record = data as Record<string, unknown>
  if (typeof record.nextPage !== "boolean") return undefined
  const next: NonNullable<PaginationMetadata["next"]> = {}
  if (typeof record.lastMessageId === "string") next.fromId = record.lastMessageId
  return { hasMore: record.nextPage, ...(next.fromId === undefined ? {} : { next }), limit }
}