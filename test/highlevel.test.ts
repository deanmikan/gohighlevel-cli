import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  createCalendarsReaderFromClient,
  createContactsReaderFromClient,
  createConversationsReaderFromClient,
  createMetadataReaderFromClient,
  createOpportunitiesReaderFromClient,
} from "../src/highlevel.js"

interface ContactsCalls {
  searchContactsAdvanced: unknown[]
  getContact: unknown[]
  getAllTasks: unknown[]
  getTask: unknown[]
  getAppointmentsForContact: unknown[]
  getAllNotes: unknown[]
  getNote: unknown[]
}

function fakeContactsClient(calls: ContactsCalls) {
  return {
    contacts: {
      async searchContactsAdvanced(input: unknown) {
        calls.searchContactsAdvanced.push(input)
        return { contacts: [{ id: "contact-1" }] }
      },
      async getContact(input: unknown) {
        calls.getContact.push(input)
        return { contact: { id: "contact-1" } }
      },
      async getAllTasks(input: unknown) {
        calls.getAllTasks.push(input)
        return { tasks: [] }
      },
      async getTask(input: unknown) {
        calls.getTask.push(input)
        return { task: { id: "task-1" } }
      },
      async getAppointmentsForContact(input: unknown) {
        calls.getAppointmentsForContact.push(input)
        return { appointments: [] }
      },
      async getAllNotes(input: unknown) {
        calls.getAllNotes.push(input)
        return { notes: [] }
      },
      async getNote(input: unknown) {
        calls.getNote.push(input)
        return { note: { id: "note-1" } }
      },
    },
  }
}

describe("contacts adapter", () => {
  it("adapts every contacts read to the official SDK method", async () => {
    const calls: ContactsCalls = {
      searchContactsAdvanced: [],
      getContact: [],
      getAllTasks: [],
      getTask: [],
      getAppointmentsForContact: [],
      getAllNotes: [],
      getNote: [],
    }
    const reader = createContactsReaderFromClient(fakeContactsClient(calls) as never)

    await reader.list({ locationId: "location-123", limit: 1 })
    await reader.get({ contactId: "c-1" })
    await reader.listTasks({ contactId: "c-1" })
    await reader.getTask({ contactId: "c-1", taskId: "t-1" })
    await reader.listAppointments({ contactId: "c-1" })
    await reader.listNotes({ contactId: "c-1" })
    await reader.getNote({ contactId: "c-1", noteId: "n-1" })

    assert.deepEqual(calls.searchContactsAdvanced, [{ locationId: "location-123", pageLimit: 1 }])
    assert.deepEqual(calls.getContact, [{ contactId: "c-1" }])
    assert.deepEqual(calls.getAllTasks, [{ contactId: "c-1" }])
    assert.deepEqual(calls.getTask, [{ contactId: "c-1", taskId: "t-1" }])
    assert.deepEqual(calls.getAppointmentsForContact, [{ contactId: "c-1" }])
    assert.deepEqual(calls.getAllNotes, [{ contactId: "c-1" }])
    assert.deepEqual(calls.getNote, [{ contactId: "c-1", id: "n-1" }])
  })
})

interface OpportunitiesCalls {
  searchOpportunity: unknown[]
  getOpportunity: unknown[]
  getPipelines: unknown[]
  getLostReason: unknown[]
}

describe("opportunities adapter", () => {
  it("adapts every opportunities read to the official SDK method", async () => {
    const calls: OpportunitiesCalls = {
      searchOpportunity: [],
      getOpportunity: [],
      getPipelines: [],
      getLostReason: [],
    }
    const client = {
      opportunities: {
        async searchOpportunity(input: unknown) {
          calls.searchOpportunity.push(input)
          return { opportunities: [] }
        },
        async getOpportunity(input: unknown) {
          calls.getOpportunity.push(input)
          return { opportunity: { id: "o-1" } }
        },
        async getPipelines(input: unknown) {
          calls.getPipelines.push(input)
          return { pipelines: [] }
        },
        async getLostReason(input: unknown) {
          calls.getLostReason.push(input)
          return { lostReason: [] }
        },
      },
    }
    const reader = createOpportunitiesReaderFromClient(client as never)

    await reader.search({
      locationId: "location-123",
      q: "ada",
      page: 1,
      limit: 20,
    })
    await reader.get({ id: "o-1" })
    await reader.listPipelines({ locationId: "location-123" })
    await reader.listLostReasons({ locationId: "location-123", limit: 10 })

    assert.deepEqual(calls.searchOpportunity, [
      { locationId: "location-123", q: "ada", page: 1, limit: 20 },
    ])
    assert.deepEqual(calls.getOpportunity, [{ id: "o-1" }])
    assert.deepEqual(calls.getPipelines, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getLostReason, [{ locationId: "location-123", limit: 10 }])
  })
})

describe("conversations adapter", () => {
  it("adapts every conversations read to the official SDK method", async () => {
    interface ConversationsCalls {
      searchConversation: unknown[]
      getConversation: unknown[]
      getMessages: unknown[]
      getAllCustomSubtypes: unknown[]
      getContactUnsubscriptionStatus: unknown[]
    }
    const calls: ConversationsCalls = {
      searchConversation: [],
      getConversation: [],
      getMessages: [],
      getAllCustomSubtypes: [],
      getContactUnsubscriptionStatus: [],
    }
    const client = {
      conversations: {
        async searchConversation(input: unknown) {
          calls.searchConversation.push(input)
          return { conversations: [] }
        },
        async getConversation(input: unknown) {
          calls.getConversation.push(input)
          return { conversation: { id: "conv-1" } }
        },
        async getMessages(input: unknown) {
          calls.getMessages.push(input)
          return { messages: [] }
        },
        async getAllCustomSubtypes(input: unknown) {
          calls.getAllCustomSubtypes.push(input)
          return { customSubtypes: [] }
        },
        async getContactUnsubscriptionStatus(input: unknown) {
          calls.getContactUnsubscriptionStatus.push(input)
          return { unsubscribed: false }
        },
      },
    }
    const reader = createConversationsReaderFromClient(client as never)

    await reader.search({ locationId: "location-123", query: "hi", limit: 10 })
    await reader.get({ conversationId: "conv-1" })
    await reader.listMessages({ conversationId: "conv-1", limit: 5 })
    await reader.listCustomSubtypes({ locationId: "location-123" })
    await reader.getUnsubscriptionStatus({ locationId: "location-123", contactId: "c-1" })

    assert.deepEqual(calls.searchConversation, [
      { locationId: "location-123", query: "hi", limit: 10 },
    ])
    assert.deepEqual(calls.getConversation, [{ conversationId: "conv-1" }])
    assert.deepEqual(calls.getMessages, [{ conversationId: "conv-1", limit: 5 }])
assert.deepEqual(calls.getAllCustomSubtypes, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getContactUnsubscriptionStatus, [
      { locationId: "location-123", contactId: "c-1" },
    ])
  })
})

describe("calendars adapter", () => {
  it("adapts every calendars read to the official SDK method", async () => {
    interface CalendarsCalls {
      getCalendars: unknown[]
      getCalendar: unknown[]
      getGroups: unknown[]
      getCalendarEvents: unknown[]
      getAppointment: unknown[]
      getAppointmentNotes: unknown[]
      getSlots: unknown[]
      getBlockedSlots: unknown[]
      getEventNotification: unknown[]
      findEventNotification: unknown[]
      getAllSchedules: unknown[]
      getScheduleById: unknown[]
    }
    const calls: CalendarsCalls = {
      getCalendars: [],
      getCalendar: [],
      getGroups: [],
      getCalendarEvents: [],
      getAppointment: [],
      getAppointmentNotes: [],
      getSlots: [],
      getBlockedSlots: [],
      getEventNotification: [],
      findEventNotification: [],
      getAllSchedules: [],
      getScheduleById: [],
    }
    const client = {
      calendars: {
        async getCalendars(input: unknown) {
          calls.getCalendars.push(input)
          return { calendars: [] }
        },
        async getCalendar(input: unknown) {
          calls.getCalendar.push(input)
          return { calendar: { id: "cal-1" } }
        },
        async getGroups(input: unknown) {
          calls.getGroups.push(input)
          return { groups: [] }
        },
        async getCalendarEvents(input: unknown) {
          calls.getCalendarEvents.push(input)
          return { events: [] }
        },
        async getAppointment(input: unknown) {
          calls.getAppointment.push(input)
          return { appointment: { id: "evt-1" } }
        },
        async getAppointmentNotes(input: unknown) {
          calls.getAppointmentNotes.push(input)
          return { notes: [] }
        },
        async getSlots(input: unknown) {
          calls.getSlots.push(input)
          return { slots: [] }
        },
        async getBlockedSlots(input: unknown) {
          calls.getBlockedSlots.push(input)
          return { blockedSlots: [] }
        },
        async getEventNotification(input: unknown) {
          calls.getEventNotification.push(input)
          return { eventNotifications: [] }
        },
        async findEventNotification(input: unknown) {
          calls.findEventNotification.push(input)
          return { eventNotification: { id: "n-1" } }
        },
        async getAllSchedules(input: unknown) {
          calls.getAllSchedules.push(input)
          return { schedules: [] }
        },
        async getScheduleById(input: unknown) {
          calls.getScheduleById.push(input)
          return { schedule: { id: "s-1" } }
        },
      },
    }
    const reader = createCalendarsReaderFromClient(client as never)

    await reader.list({ locationId: "location-123" })
    await reader.get({ calendarId: "cal-1" })
    await reader.listGroups({ locationId: "location-123" })
    await reader.listEvents({
      locationId: "location-123",
      startTime: "2026-08-01",
      endTime: "2026-08-31",
    })
    await reader.getAppointment({ eventId: "evt-1" })
    await reader.listAppointmentNotes({ appointmentId: "evt-1", limit: 10, offset: 0 })
    await reader.listFreeSlots({ calendarId: "cal-1", startDate: 1, endDate: 2 })
    await reader.listBlockedSlots({
      locationId: "location-123",
      startTime: "2026-08-01",
      endTime: "2026-08-02",
    })
    await reader.listEventNotifications({ calendarId: "cal-1", limit: 20, skip: 0 })
    await reader.getEventNotification({ calendarId: "cal-1", notificationId: "n-1" })
    await reader.listSchedules({ locationId: "location-123", userId: "u-1", limit: 10, skip: 0 })
    await reader.getSchedule({ id: "s-1" })

    assert.deepEqual(calls.getCalendars, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getCalendar, [{ calendarId: "cal-1" }])
    assert.deepEqual(calls.getGroups, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getCalendarEvents, [
      { locationId: "location-123", startTime: "2026-08-01", endTime: "2026-08-31" },
    ])
    assert.deepEqual(calls.getAppointment, [{ eventId: "evt-1" }])
    assert.deepEqual(calls.getAppointmentNotes, [{ appointmentId: "evt-1", limit: 10, offset: 0 }])
    assert.deepEqual(calls.getSlots, [{ calendarId: "cal-1", startDate: 1, endDate: 2 }])
    assert.deepEqual(calls.getBlockedSlots, [
      { locationId: "location-123", startTime: "2026-08-01", endTime: "2026-08-02" },
    ])
    assert.deepEqual(calls.getEventNotification, [{ calendarId: "cal-1", limit: 20, skip: 0 }])
    assert.deepEqual(calls.findEventNotification, [{ calendarId: "cal-1", notificationId: "n-1" }])
    assert.deepEqual(calls.getAllSchedules, [
      { locationId: "location-123", userId: "u-1", limit: 10, skip: 0 },
    ])
    assert.deepEqual(calls.getScheduleById, [{ id: "s-1" }])
  })
})

describe("metadata adapter", () => {
  it("adapts every metadata read to the official SDK method", async () => {
    interface MetadataCalls {
      getUserByLocation: unknown[]
      getUser: unknown[]
      getLocation: unknown[]
      getLocationTags: unknown[]
      getTagById: unknown[]
      getCustomFields: unknown[]
      getCustomField: unknown[]
      getCustomValues: unknown[]
      getCustomValue: unknown[]
      taskSearch: unknown[]
      getRelationsByRecordId: unknown[]
      getAssociationKeyByKeyName: unknown[]
      getAssociationByObjectKeys: unknown[]
      getAssociationByID: unknown[]
    }
    const calls: MetadataCalls = {
      getUserByLocation: [],
      getUser: [],
      getLocation: [],
      getLocationTags: [],
      getTagById: [],
      getCustomFields: [],
      getCustomField: [],
      getCustomValues: [],
      getCustomValue: [],
      taskSearch: [],
      getRelationsByRecordId: [],
      getAssociationKeyByKeyName: [],
      getAssociationByObjectKeys: [],
      getAssociationByID: [],
    }
    const client = {
      users: {
        async getUserByLocation(input: unknown) {
          calls.getUserByLocation.push(input)
          return { users: [] }
        },
        async getUser(input: unknown) {
          calls.getUser.push(input)
          return { user: {} }
        },
      },
      locations: {
        async getLocation(input: unknown) {
          calls.getLocation.push(input)
          return { location: {} }
        },
        async getLocationTags(input: unknown) {
          calls.getLocationTags.push(input)
          return { tags: [] }
        },
        async getTagById(input: unknown) {
          calls.getTagById.push(input)
          return { tag: {} }
        },
        async getCustomFields(input: unknown) {
          calls.getCustomFields.push(input)
          return { customFields: [] }
        },
        async getCustomField(input: unknown) {
          calls.getCustomField.push(input)
          return { customField: {} }
        },
        async getCustomValues(input: unknown) {
          calls.getCustomValues.push(input)
          return { customFieldValues: [] }
        },
        async getCustomValue(input: unknown) {
          calls.getCustomValue.push(input)
          return { customFieldValue: {} }
        },
        async taskSearch(input: unknown, body: unknown) {
          calls.taskSearch.push([input, body])
          return { tasks: [] }
        },
      },
      associations: {
        async getRelationsByRecordId(input: unknown) {
          calls.getRelationsByRecordId.push(input)
          return { relationships: [] }
        },
        async getAssociationKeyByKeyName(input: unknown) {
          calls.getAssociationKeyByKeyName.push(input)
          return { associationKey: {} }
        },
        async getAssociationByObjectKeys(input: unknown) {
          calls.getAssociationByObjectKeys.push(input)
          return { associationByObjectKeys: [] }
        },
        async getAssociationByID(input: unknown) {
          calls.getAssociationByID.push(input)
          return { association: {} }
        },
      },
    }
    const reader = createMetadataReaderFromClient(client as never)

    await reader.getUserByLocation({ locationId: "location-123" })
    await reader.getUser({ userId: "u-1" })
    await reader.getLocation({ locationId: "location-123" })
    await reader.listTags({ locationId: "location-123" })
    await reader.getTag({ locationId: "location-123", tagId: "tag-1" })
    await reader.listCustomFields({ locationId: "location-123" })
    await reader.getCustomField({ locationId: "location-123", id: "cf-1" })
    await reader.listCustomValues({ locationId: "location-123" })
    await reader.getCustomValue({ locationId: "location-123", id: "cv-1" })
    await reader.searchTasks({
      locationId: "location-123",
      query: "call",
      contactId: "c-1",
      completed: true,
      limit: 10,
    })
    await reader.listRelationsByRecord({
      recordId: "rec-1",
      locationId: "location-123",
      skip: 0,
      limit: 20,
    })
    await reader.getAssociationKey({ keyName: "contact-opportunity", locationId: "location-123" })
    await reader.getAssociationByObjectKeys({ objectKey: "contact:c-1", locationId: "location-123" })
    await reader.getAssociation({ associationId: "a-1" })

    assert.deepEqual(calls.getUserByLocation, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getUser, [{ userId: "u-1" }])
    assert.deepEqual(calls.getLocation, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getLocationTags, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getTagById, [{ locationId: "location-123", tagId: "tag-1" }])
    assert.deepEqual(calls.getCustomFields, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getCustomField, [{ locationId: "location-123", id: "cf-1" }])
    assert.deepEqual(calls.getCustomValues, [{ locationId: "location-123" }])
    assert.deepEqual(calls.getCustomValue, [{ locationId: "location-123", id: "cv-1" }])
    assert.deepEqual(calls.taskSearch, [
      [
        { locationId: "location-123" },
        { limit: 10, query: "call", contactId: ["c-1"], completed: true },
      ],
    ])
    assert.deepEqual(calls.getRelationsByRecordId, [
      { recordId: "rec-1", locationId: "location-123", skip: 0, limit: 20 },
    ])
    assert.deepEqual(calls.getAssociationKeyByKeyName, [
      { keyName: "contact-opportunity", locationId: "location-123" },
    ])
    assert.deepEqual(calls.getAssociationByObjectKeys, [
      { objectKey: "contact:c-1", locationId: "location-123" },
    ])
    assert.deepEqual(calls.getAssociationByID, [{ associationId: "a-1" }])
  })
})