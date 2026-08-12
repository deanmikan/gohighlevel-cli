import { CliError } from "../crm/errors.js"
import type { OptionSpec, ParsedValue } from "../crm/parse.js"
import type { Connection } from "../crm/env.js"
import type { PaginationMetadata } from "../crm/output.js"

export interface CalendarGetInput {
  calendarId: string
}

export interface CalendarEventsInput {
  locationId: string
  startTime: string
  endTime: string
  userId?: string
  calendarId?: string
  groupId?: string
}

export interface AppointmentGetInput {
  eventId: string
}

export interface AppointmentNotesInput {
  appointmentId: string
  limit: number
  offset: number
}

export interface FreeSlotsInput {
  calendarId: string
  startDate: number
  endDate: number
  timezone?: string
  userId?: string
}

export interface BlockedSlotsInput {
  locationId: string
  startTime: string
  endTime: string
  userId?: string
  calendarId?: string
  groupId?: string
}

export interface EventNotificationsInput {
  calendarId: string
  limit: number
  skip: number
}

export interface FindEventNotificationInput {
  calendarId: string
  notificationId: string
}

export interface SchedulesListInput {
  locationId: string
  userId: string
  calendarId?: string
  limit: number
  skip: number
}

export interface ScheduleGetInput {
  id: string
}

export interface CalendarsReader {
  list(input: { locationId: string }): Promise<unknown>
  get(input: CalendarGetInput): Promise<unknown>
  listGroups(input: { locationId: string }): Promise<unknown>
  listEvents(input: CalendarEventsInput): Promise<unknown>
  getAppointment(input: AppointmentGetInput): Promise<unknown>
  listAppointmentNotes(input: AppointmentNotesInput): Promise<unknown>
  listFreeSlots(input: FreeSlotsInput): Promise<unknown>
  listBlockedSlots(input: BlockedSlotsInput): Promise<unknown>
  listEventNotifications(input: EventNotificationsInput): Promise<unknown>
  getEventNotification(input: FindEventNotificationInput): Promise<unknown>
  listSchedules(input: SchedulesListInput): Promise<unknown>
  getSchedule(input: ScheduleGetInput): Promise<unknown>
}

export interface CalendarsOperation {
  specs: readonly OptionSpec[]
  /** Semantic validation run before any client is created. */
  validate?(values: Record<string, ParsedValue>): void
  run(
    values: Record<string, ParsedValue>,
    connection: Connection,
    reader: CalendarsReader,
  ): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }>
}

const CALENDAR_ID: OptionSpec = {
  flag: "--calendar-id",
  kind: "id",
  label: "calendar id",
  required: true,
}
const START_DATE: OptionSpec = { flag: "--start", kind: "date-iso", label: "start", required: true }
const END_DATE: OptionSpec = { flag: "--end", kind: "date-iso", label: "end", required: true }
const START_EPOCH: OptionSpec = {
  flag: "--start",
  kind: "epoch-ms",
  label: "start",
  required: true,
}
const END_EPOCH: OptionSpec = { flag: "--end", kind: "epoch-ms", label: "end", required: true }

function stringValue(values: Record<string, ParsedValue>, flag: string): string | undefined {
  const value = values[flag]
  return typeof value === "string" ? value : undefined
}

function numberValue(values: Record<string, ParsedValue>, flag: string, fallback: number): number {
  const value = values[flag]
  return typeof value === "number" ? value : fallback
}

function requireOrderedIsoRange(start: string, end: string): void {
  if (Date.parse(start) >= Date.parse(end)) {
    throw new CliError("invalid_arguments", "--start must be before --end (ISO dates)", 2)
  }
}

function requireOrderedEpochRange(start: number, end: number): void {
  if (start >= end) {
    throw new CliError(
      "invalid_arguments",
      "--start must be before --end (epoch milliseconds)",
      2,
    )
  }
}

export const CALENDARS_OPERATIONS: Readonly<Record<string, CalendarsOperation>> = {
  list: {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.list(input) }
    },
  },
  get: {
    specs: [CALENDAR_ID],
    async run(values, _connection, reader) {
      const input = { calendarId: stringValue(values, "--calendar-id") ?? "" }
      return { request: input, data: await reader.get(input) }
    },
  },
  "groups/list": {
    specs: [],
    async run(_values, connection, reader) {
      const input = { locationId: connection.locationId }
      return { request: input, data: await reader.listGroups(input) }
    },
  },
  "events/list": {
    specs: [
      START_DATE,
      END_DATE,
      { flag: "--user-id", kind: "id", label: "user id" },
      { flag: "--calendar-id", kind: "id", label: "calendar id" },
      { flag: "--group-id", kind: "id", label: "group id" },
    ],
    validate(values) {
      requireOrderedIsoRange(
        stringValue(values, "--start") ?? "",
        stringValue(values, "--end") ?? "",
      )
    },
    async run(values, connection, reader) {
      const startTime = stringValue(values, "--start") ?? ""
      const endTime = stringValue(values, "--end") ?? ""
      const input: CalendarEventsInput = {
        locationId: connection.locationId,
        startTime,
        endTime,
      }
      for (const [flag, key] of [
        ["--user-id", "userId"],
        ["--calendar-id", "calendarId"],
        ["--group-id", "groupId"],
      ] as const) {
        const value = stringValue(values, flag)
        if (value !== undefined) input[key] = value
      }
      return { request: { ...input }, data: await reader.listEvents(input) }
    },
  },
  "appointments/get": {
    specs: [{ flag: "--event-id", kind: "id", label: "event id", required: true }],
    async run(values, _connection, reader) {
      const input = { eventId: stringValue(values, "--event-id") ?? "" }
      return { request: input, data: await reader.getAppointment(input) }
    },
  },
  "appointments/notes/list": {
    specs: [
      { flag: "--appointment-id", kind: "id", label: "appointment id", required: true },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
      { flag: "--offset", kind: "int", min: 0, max: 100_000, default: 0 },
    ],
    async run(values, _connection, reader) {
      const input: AppointmentNotesInput = {
        appointmentId: stringValue(values, "--appointment-id") ?? "",
        limit: numberValue(values, "--limit", 20),
        offset: numberValue(values, "--offset", 0),
      }
      return { request: { ...input }, data: await reader.listAppointmentNotes(input) }
    },
  },
  "free-slots/list": {
    specs: [
      CALENDAR_ID,
      START_EPOCH,
      END_EPOCH,
      { flag: "--timezone", kind: "string", label: "IANA timezone" },
      { flag: "--user-id", kind: "id", label: "user id" },
    ],
    validate(values) {
      requireOrderedEpochRange(
        numberValue(values, "--start", 0),
        numberValue(values, "--end", 0),
      )
    },
    async run(values, _connection, reader) {
      const startDate = numberValue(values, "--start", 0)
      const endDate = numberValue(values, "--end", 0)
      const input: FreeSlotsInput = { calendarId: stringValue(values, "--calendar-id") ?? "", startDate, endDate }
      const timezone = stringValue(values, "--timezone")
      const userId = stringValue(values, "--user-id")
      if (timezone !== undefined) input.timezone = timezone
      if (userId !== undefined) input.userId = userId
      return { request: { ...input }, data: await reader.listFreeSlots(input) }
    },
  },
  "blocked-slots/list": {
    specs: [
      START_DATE,
      END_DATE,
      { flag: "--user-id", kind: "id", label: "user id" },
      { flag: "--calendar-id", kind: "id", label: "calendar id" },
      { flag: "--group-id", kind: "id", label: "group id" },
    ],
    validate(values) {
      requireOrderedIsoRange(
        stringValue(values, "--start") ?? "",
        stringValue(values, "--end") ?? "",
      )
    },
    async run(values, connection, reader) {
      const startTime = stringValue(values, "--start") ?? ""
      const endTime = stringValue(values, "--end") ?? ""
      const input: BlockedSlotsInput = {
        locationId: connection.locationId,
        startTime,
        endTime,
      }
      for (const [flag, key] of [
        ["--user-id", "userId"],
        ["--calendar-id", "calendarId"],
        ["--group-id", "groupId"],
      ] as const) {
        const value = stringValue(values, flag)
        if (value !== undefined) input[key] = value
      }
      return { request: { ...input }, data: await reader.listBlockedSlots(input) }
    },
  },
  "notifications/list": {
    specs: [CALENDAR_ID, { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 }],
    async run(values, _connection, reader) {
      const input: EventNotificationsInput = {
        calendarId: stringValue(values, "--calendar-id") ?? "",
        limit: numberValue(values, "--limit", 20),
        skip: 0,
      }
      return { request: { ...input }, data: await reader.listEventNotifications(input) }
    },
  },
  "notifications/get": {
    specs: [
      CALENDAR_ID,
      { flag: "--notification-id", kind: "id", label: "notification id", required: true },
    ],
    async run(values, _connection, reader) {
      const input = {
        calendarId: stringValue(values, "--calendar-id") ?? "",
        notificationId: stringValue(values, "--notification-id") ?? "",
      }
      return { request: input, data: await reader.getEventNotification(input) }
    },
  },
  "schedules/list": {
    specs: [
      { flag: "--user-id", kind: "id", label: "user id", required: true },
      { flag: "--calendar-id", kind: "id", label: "calendar id" },
      { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
    ],
    async run(values, connection, reader) {
      const input: SchedulesListInput = {
        locationId: connection.locationId,
        userId: stringValue(values, "--user-id") ?? "",
        limit: numberValue(values, "--limit", 20),
        skip: 0,
      }
      const calendarId = stringValue(values, "--calendar-id")
      if (calendarId !== undefined) input.calendarId = calendarId
      return { request: { ...input }, data: await reader.listSchedules(input) }
    },
  },
  "schedules/get": {
    specs: [{ flag: "--schedule-id", kind: "id", label: "schedule id", required: true }],
    async run(values, _connection, reader) {
      const input = { id: stringValue(values, "--schedule-id") ?? "" }
      return { request: input, data: await reader.getSchedule(input) }
    },
  },
}