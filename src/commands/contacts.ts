import type { PaginationMetadata } from "../crm/output.js"
import type { OptionSpec, ParsedValue } from "../crm/parse.js"
import type { Connection } from "../crm/env.js"

export interface ContactsListInput {
  locationId: string
  limit: number
}

export interface ContactsGetInput {
  contactId: string
}

export interface ContactsTaskGetInput {
  contactId: string
  taskId: string
}

export interface ContactsNoteGetInput {
  contactId: string
  noteId: string
}

export interface ContactsReader {
  list(input: ContactsListInput): Promise<unknown>
  get(input: ContactsGetInput): Promise<unknown>
  listTasks(input: ContactsGetInput): Promise<unknown>
  getTask(input: ContactsTaskGetInput): Promise<unknown>
  listAppointments(input: ContactsGetInput): Promise<unknown>
  listNotes(input: ContactsGetInput): Promise<unknown>
  getNote(input: ContactsNoteGetInput): Promise<unknown>
}

export interface ContactsOperation {
  specs: readonly OptionSpec[]
  /** Semantic validation run before any client is created. */
  validate?(values: Record<string, ParsedValue>): void
  run(
    values: Record<string, ParsedValue>,
    connection: Connection,
    reader: ContactsReader,
  ): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }>
}

const CONTACT_ID: OptionSpec = { flag: "--contact-id", kind: "id", label: "contact id", required: true }
const TASK_ID: OptionSpec = { flag: "--task-id", kind: "id", label: "task id", required: true }
const NOTE_ID: OptionSpec = { flag: "--note-id", kind: "id", label: "note id", required: true }

function id(values: Record<string, ParsedValue>, flag: string): string {
  const value = values[flag]
  return typeof value === "string" ? value : ""
}

function numberValue(values: Record<string, ParsedValue>, flag: string): number {
  const value = values[flag]
  return typeof value === "number" ? value : 20
}

export const CONTACTS_OPERATIONS: Readonly<Record<string, ContactsOperation>> = {
  list: {
    specs: [{ flag: "--limit", kind: "int", min: 1, max: 100, default: 20 }],
    async run(values, connection, reader) {
      const limit = numberValue(values, "--limit")
      const input = { locationId: connection.locationId, limit }
      const data = await reader.list(input)
      const pagination = extractContactsListPagination(data)
      return {
        request: input,
        data,
        ...(pagination === undefined ? {} : { pagination }),
      }
    },
  },
  get: {
    specs: [CONTACT_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id") }
      return { request: input, data: await reader.get(input) }
    },
  },
  "tasks/list": {
    specs: [CONTACT_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id") }
      return { request: input, data: await reader.listTasks(input) }
    },
  },
  "tasks/get": {
    specs: [CONTACT_ID, TASK_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id"), taskId: id(values, "--task-id") }
      return { request: input, data: await reader.getTask(input) }
    },
  },
  "appointments/list": {
    specs: [CONTACT_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id") }
      return { request: input, data: await reader.listAppointments(input) }
    },
  },
  "notes/list": {
    specs: [CONTACT_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id") }
      return { request: input, data: await reader.listNotes(input) }
    },
  },
  "notes/get": {
    specs: [CONTACT_ID, NOTE_ID],
    async run(values, _connection, reader) {
      const input = { contactId: id(values, "--contact-id"), noteId: id(values, "--note-id") }
      return { request: input, data: await reader.getNote(input) }
    },
  },
}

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