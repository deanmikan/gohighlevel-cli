import type { PaginationMetadata } from "../crm/output.js"
import type { OptionSpec, ParsedValue } from "../crm/parse.js"
import type { Connection } from "../crm/env.js"

export interface MetadataLocationInput {
  locationId: string
}

export interface MetadataIdInput {
  locationId: string
  id: string
}

export interface MetadataUserIdInput {
  userId: string
}

export interface MetadataTagIdInput {
  locationId: string
  tagId: string
}

export interface MetadataTasksSearchInput {
  locationId: string
  query?: string
  contactId?: string
  assignedTo?: string
  completed?: boolean
  limit: number
}

export interface MetadataRelationsInput {
  recordId: string
  locationId: string
  skip: number
  limit: number
}

export interface MetadataKeyInput {
  keyName: string
  locationId: string
}

export interface MetadataObjectKeysInput {
  objectKey?: string
  locationId: string
}

export interface MetadataAssociationInput {
  associationId: string
}

export interface MetadataReader {
  getUserByLocation(input: MetadataLocationInput): Promise<unknown>
  getUser(input: MetadataUserIdInput): Promise<unknown>
  getLocation(input: MetadataLocationInput): Promise<unknown>
  listTags(input: MetadataLocationInput): Promise<unknown>
  getTag(input: MetadataTagIdInput): Promise<unknown>
  listCustomFields(input: MetadataLocationInput): Promise<unknown>
  getCustomField(input: MetadataIdInput): Promise<unknown>
  listCustomValues(input: MetadataLocationInput): Promise<unknown>
  getCustomValue(input: MetadataIdInput): Promise<unknown>
  searchTasks(input: MetadataTasksSearchInput): Promise<unknown>
  listRelationsByRecord(input: MetadataRelationsInput): Promise<unknown>
  getAssociationKey(input: MetadataKeyInput): Promise<unknown>
  getAssociationByObjectKeys(input: MetadataObjectKeysInput): Promise<unknown>
  getAssociation(input: MetadataAssociationInput): Promise<unknown>
}

export interface MetadataOperation {
  specs: readonly OptionSpec[]
  /** Semantic validation run before any client is created. */
  validate?(values: Record<string, ParsedValue>): void
  run(
    values: Record<string, ParsedValue>,
    connection: Connection,
    reader: MetadataReader,
  ): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }>
}

function stringValue(values: Record<string, ParsedValue>, flag: string): string | undefined {
  const value = values[flag]
  return typeof value === "string" ? value : undefined
}

function numberValue(values: Record<string, ParsedValue>, flag: string, fallback: number): number {
  const value = values[flag]
  return typeof value === "number" ? value : fallback
}

function booleanValue(values: Record<string, ParsedValue>, flag: string): boolean | undefined {
  const value = values[flag]
  return typeof value === "boolean" ? value : undefined
}

export const METADATA_OPERATIONS: Readonly<Record<string, MetadataOperation>> = {
  "users/get-by-location": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.getUserByLocation(input) }
    },
  },
  "users/get": {
    specs: [{ flag: "--user-id", kind: "id", label: "user id", required: true }],
    async run(values, _connection, reader) {
      const input = { userId: stringValue(values, "--user-id") ?? "" }
      return { request: input, data: await reader.getUser(input) }
    },
  },
  "location/get": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.getLocation(input) }
    },
  },
  "tags/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listTags(input) }
    },
  },
  "tags/get": {
    specs: [{ flag: "--tag-id", kind: "id", label: "tag id", required: true }],
    async run(values, connection, reader) {
      const input = {
        locationId: connection.locationId,
        tagId: stringValue(values, "--tag-id") ?? "",
      }
      return { request: input, data: await reader.getTag(input) }
    },
  },
  "custom-fields/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listCustomFields(input) }
    },
  },
  "custom-fields/get": {
    specs: [{ flag: "--custom-field-id", kind: "id", label: "custom field id", required: true }],
    async run(values, connection, reader) {
      const input = {
        locationId: connection.locationId,
        id: stringValue(values, "--custom-field-id") ?? "",
      }
      return { request: input, data: await reader.getCustomField(input) }
    },
  },
  "custom-values/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listCustomValues(input) }
    },
  },
  "custom-values/get": {
    specs: [{ flag: "--custom-value-id", kind: "id", label: "custom value id", required: true }],
    async run(values, connection, reader) {
      const input = {
        locationId: connection.locationId,
        id: stringValue(values, "--custom-value-id") ?? "",
      }
      return { request: input, data: await reader.getCustomValue(input) }
    },
  },
  "tasks/search": {
    specs: [
      { flag: "--query", kind: "string", label: "search query" },
      { flag: "--contact-id", kind: "id", label: "contact id" },
      { flag: "--assigned-to", kind: "id", label: "user id" },
      { flag: "--completed", kind: "boolean", label: "completed filter" },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
    ],
    async run(values, connection, reader) {
      const input: MetadataTasksSearchInput = {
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
      const completed = booleanValue(values, "--completed")
      if (completed !== undefined) input.completed = completed
      return { request: { ...input }, data: await reader.searchTasks(input) }
    },
  },
  "associations/by-record/list": {
    specs: [
      { flag: "--record-id", kind: "id", label: "record id", required: true },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
      { flag: "--offset", kind: "int", min: 0, max: 100_000, default: 0 },
    ],
    async run(values, connection, reader) {
      const input: MetadataRelationsInput = {
        recordId: stringValue(values, "--record-id") ?? "",
        locationId: connection.locationId,
        skip: numberValue(values, "--offset", 0),
        limit: numberValue(values, "--limit", 20),
      }
      return { request: { ...input }, data: await reader.listRelationsByRecord(input) }
    },
  },
  "associations/keys/get": {
    specs: [{ flag: "--key-name", kind: "string", label: "association key name", required: true }],
    async run(values, connection, reader) {
      const input = {
        keyName: stringValue(values, "--key-name") ?? "",
        locationId: connection.locationId,
      }
      return { request: input, data: await reader.getAssociationKey(input) }
    },
  },
  "associations/objects/get": {
    specs: [{ flag: "--object-key", kind: "string", label: "object key" }],
    async run(values, connection, reader) {
      const input: MetadataObjectKeysInput = { locationId: connection.locationId }
      const objectKey = stringValue(values, "--object-key")
      if (objectKey !== undefined) input.objectKey = objectKey
      return { request: { ...input }, data: await reader.getAssociationByObjectKeys(input) }
    },
  },
  "associations/get": {
    specs: [{ flag: "--association-id", kind: "id", label: "association id", required: true }],
    async run(values, _connection, reader) {
      const input = { associationId: stringValue(values, "--association-id") ?? "" }
      return { request: input, data: await reader.getAssociation(input) }
    },
  },
}