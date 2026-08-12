export type Domain = "contacts" | "opportunities" | "conversations" | "calendars" | "metadata"

export type Sensitivity = "general" | "personal" | "sensitive"

/**
 * Pagination contract per operation. The CLI never auto-fetches pages: it
 * returns bounded results plus provider next-page metadata when present.
 */
export type PaginationContract =
  | { kind: "none" }
  | { kind: "bounded-limit"; default: number; max: number }
  | { kind: "cursor" }
  | { kind: "bounded-range"; unit: "epoch-ms" | "iso" }
  | { kind: "limit-offset"; max: number }

/**
 * One dispatchable read operation. This registry is the allowlist: the parser
 * can only reach operations listed here, and every row must be classified.
 * Anything not listed (writes, raw requests, agency methods, unreviewed SDK
 * methods) is unreachable by construction.
 */
export interface CatalogOperation {
  domain: Domain
  /** Command path after the domain, e.g. ["tasks", "get"]. */
  command: string[]
  /** Official SDK method invoked through the narrow adapter. */
  sdkMethod: string
  /** True when the adapter injects the configured GHL_LOCATION_ID. */
  locationRequired: boolean
  pagination: PaginationContract
  sensitivity: Sensitivity
  summary: string
}

export const OPERATIONS: readonly CatalogOperation[] = [
  // Contacts
  {
    domain: "contacts",
    command: ["list"],
    sdkMethod: "searchContactsAdvanced",
    locationRequired: true,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "personal",
    summary: "List contacts using the reviewed advanced search",
  },
  {
    domain: "contacts",
    command: ["get"],
    sdkMethod: "getContact",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one contact by id",
  },
  {
    domain: "contacts",
    command: ["tasks", "list"],
    sdkMethod: "getAllTasks",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "List tasks for a contact",
  },
  {
    domain: "contacts",
    command: ["tasks", "get"],
    sdkMethod: "getTask",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one task for a contact",
  },
  {
    domain: "contacts",
    command: ["appointments", "list"],
    sdkMethod: "getAppointmentsForContact",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "List appointments for a contact",
  },
  {
    domain: "contacts",
    command: ["notes", "list"],
    sdkMethod: "getAllNotes",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "sensitive",
    summary: "List notes for a contact",
  },
  {
    domain: "contacts",
    command: ["notes", "get"],
    sdkMethod: "getNote",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "sensitive",
    summary: "Get one note for a contact",
  },
  // Opportunities
  {
    domain: "opportunities",
    command: ["search"],
    sdkMethod: "searchOpportunity",
    locationRequired: true,
    pagination: { kind: "cursor" },
    sensitivity: "personal",
    summary: "Search opportunities with named filters",
  },
  {
    domain: "opportunities",
    command: ["get"],
    sdkMethod: "getOpportunity",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one opportunity by id",
  },
  {
    domain: "opportunities",
    command: ["pipelines", "list"],
    sdkMethod: "getPipelines",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "List opportunity pipelines",
  },
  {
    domain: "opportunities",
    command: ["lost-reasons", "list"],
    sdkMethod: "getLostReason",
    locationRequired: true,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "general",
    summary: "List opportunity lost reasons",
  },
  // Conversations
  {
    domain: "conversations",
    command: ["search"],
    sdkMethod: "searchConversation",
    locationRequired: true,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "sensitive",
    summary: "Search conversations with named filters",
  },
  {
    domain: "conversations",
    command: ["get"],
    sdkMethod: "getConversation",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "sensitive",
    summary: "Get one conversation by id",
  },
  {
    domain: "conversations",
    command: ["messages", "list"],
    sdkMethod: "getMessages",
    locationRequired: false,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "sensitive",
    summary: "List messages in a conversation",
  },
  {
    domain: "conversations",
    command: ["custom-subtypes", "list"],
    sdkMethod: "getAllCustomSubtypes",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "List conversation custom subtypes",
  },
  {
    domain: "conversations",
    command: ["unsubscription", "get"],
    sdkMethod: "getContactUnsubscriptionStatus",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "sensitive",
    summary: "Get a contact's unsubscription status",
  },
  // Calendars
  {
    domain: "calendars",
    command: ["list"],
    sdkMethod: "getCalendars",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "List calendars",
  },
  {
    domain: "calendars",
    command: ["get"],
    sdkMethod: "getCalendar",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one calendar by id",
  },
  {
    domain: "calendars",
    command: ["groups", "list"],
    sdkMethod: "getGroups",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "List calendar groups",
  },
  {
    domain: "calendars",
    command: ["events", "list"],
    sdkMethod: "getCalendarEvents",
    locationRequired: true,
    pagination: { kind: "bounded-range", unit: "iso" },
    sensitivity: "personal",
    summary: "List calendar events in a bounded time range",
  },
  {
    domain: "calendars",
    command: ["appointments", "get"],
    sdkMethod: "getAppointment",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one appointment by event id",
  },
  {
    domain: "calendars",
    command: ["appointments", "notes", "list"],
    sdkMethod: "getAppointmentNotes",
    locationRequired: false,
    pagination: { kind: "limit-offset", max: 100 },
    sensitivity: "sensitive",
    summary: "List notes for an appointment",
  },
  {
    domain: "calendars",
    command: ["free-slots", "list"],
    sdkMethod: "getSlots",
    locationRequired: false,
    pagination: { kind: "bounded-range", unit: "epoch-ms" },
    sensitivity: "general",
    summary: "List free appointment slots in a bounded range",
  },
  {
    domain: "calendars",
    command: ["blocked-slots", "list"],
    sdkMethod: "getBlockedSlots",
    locationRequired: true,
    pagination: { kind: "bounded-range", unit: "iso" },
    sensitivity: "general",
    summary: "List blocked slots in a bounded range",
  },
  {
    domain: "calendars",
    command: ["resources", "list"],
    sdkMethod: "fetchCalendarResources",
    locationRequired: true,
    pagination: { kind: "limit-offset", max: 100 },
    sensitivity: "general",
    summary: "List calendar resources of a verified type",
  },
  {
    domain: "calendars",
    command: ["resources", "get"],
    sdkMethod: "getCalendarResource",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one calendar resource",
  },
  {
    domain: "calendars",
    command: ["notifications", "list"],
    sdkMethod: "getEventNotification",
    locationRequired: false,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "general",
    summary: "List event notifications for a calendar",
  },
  {
    domain: "calendars",
    command: ["notifications", "get"],
    sdkMethod: "findEventNotification",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one event notification",
  },
  {
    domain: "calendars",
    command: ["schedules", "list"],
    sdkMethod: "getAllSchedules",
    locationRequired: true,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "general",
    summary: "List schedules for a user",
  },
  {
    domain: "calendars",
    command: ["schedules", "get"],
    sdkMethod: "getScheduleById",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one schedule by id",
  },
  // Metadata and relationships
  {
    domain: "metadata",
    command: ["users", "get-by-location"],
    sdkMethod: "getUserByLocation",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get users for the configured location",
  },
  {
    domain: "metadata",
    command: ["users", "get"],
    sdkMethod: "getUser",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one user by id",
  },
  {
    domain: "metadata",
    command: ["location", "get"],
    sdkMethod: "getLocation",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get the configured location",
  },
  {
    domain: "metadata",
    command: ["tags", "list"],
    sdkMethod: "getLocationTags",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "List location tags",
  },
  {
    domain: "metadata",
    command: ["tags", "get"],
    sdkMethod: "getTagById",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one tag by id",
  },
  {
    domain: "metadata",
    command: ["custom-fields", "list"],
    sdkMethod: "getCustomFields",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "List custom fields",
  },
  {
    domain: "metadata",
    command: ["custom-fields", "get"],
    sdkMethod: "getCustomField",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one custom field",
  },
  {
    domain: "metadata",
    command: ["custom-values", "list"],
    sdkMethod: "getCustomValues",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "List custom field values",
  },
  {
    domain: "metadata",
    command: ["custom-values", "get"],
    sdkMethod: "getCustomValue",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "personal",
    summary: "Get one custom field value",
  },
  {
    domain: "metadata",
    command: ["tasks", "search"],
    sdkMethod: "taskSearch",
    locationRequired: true,
    pagination: { kind: "bounded-limit", default: 20, max: 100 },
    sensitivity: "personal",
    summary: "Search tasks with named filters",
  },
  {
    domain: "metadata",
    command: ["associations", "by-record", "list"],
    sdkMethod: "getRelationsByRecordId",
    locationRequired: true,
    pagination: { kind: "limit-offset", max: 100 },
    sensitivity: "general",
    summary: "List relations for a record",
  },
  {
    domain: "metadata",
    command: ["associations", "keys", "get"],
    sdkMethod: "getAssociationKeyByKeyName",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get an association key by name",
  },
  {
    domain: "metadata",
    command: ["associations", "objects", "get"],
    sdkMethod: "getAssociationByObjectKeys",
    locationRequired: true,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get associations between object keys",
  },
  {
    domain: "metadata",
    command: ["associations", "get"],
    sdkMethod: "getAssociationByID",
    locationRequired: false,
    pagination: { kind: "none" },
    sensitivity: "general",
    summary: "Get one association by id",
  },
]

export function findOperation(domain: string, command: string[]): CatalogOperation | undefined {
  return OPERATIONS.find(
    (operation) => operation.domain === domain && sameCommand(operation.command, command),
  )
}

function sameCommand(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((part, index) => part === b[index])
}

export function operationsForDomain(domain: Domain): readonly CatalogOperation[] {
  return OPERATIONS.filter((operation) => operation.domain === domain)
}

export const DOMAINS: readonly Domain[] = [
  "contacts",
  "opportunities",
  "conversations",
  "calendars",
  "metadata",
]