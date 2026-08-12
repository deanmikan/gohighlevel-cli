import { HighLevel } from "@gohighlevel/api-client"
import type {
  AppointmentGetInput,
  AppointmentNotesInput,
  BlockedSlotsInput,
  CalendarEventsInput,
  CalendarGetInput,
  CalendarsReader,
  EventNotificationsInput,
  FindEventNotificationInput,
  FreeSlotsInput,
  ScheduleGetInput,
  SchedulesListInput,
} from "./commands/calendars.js"
import type {
  ContactsGetInput,
  ContactsListInput,
  ContactsNoteGetInput,
  ContactsReader,
  ContactsTaskGetInput,
} from "./commands/contacts.js"
import type {
  ConversationsSearchInput,
  ConversationGetInput,
  ConversationsReader,
  MessagesListInput,
  UnsubscriptionGetInput,
} from "./commands/conversations.js"
import type {
  OpportunitiesGetInput,
  OpportunitiesListInput,
  OpportunitiesReader,
  OpportunitiesSearchInput,
} from "./commands/opportunities.js"

interface HighLevelContactsClient {
  contacts: {
    searchContactsAdvanced(input: { locationId: string; pageLimit: number }): Promise<unknown>
    getContact(input: ContactsGetInput): Promise<unknown>
    getAllTasks(input: ContactsGetInput): Promise<unknown>
    getTask(input: ContactsTaskGetInput): Promise<unknown>
    getAppointmentsForContact(input: ContactsGetInput): Promise<unknown>
    getAllNotes(input: ContactsGetInput): Promise<unknown>
    getNote(input: { contactId: string; id: string }): Promise<unknown>
  }
}

interface HighLevelOpportunitiesClient {
  opportunities: {
    searchOpportunity(input: OpportunitiesSearchInput): Promise<unknown>
    getOpportunity(input: OpportunitiesGetInput): Promise<unknown>
    getPipelines(input: { locationId: string }): Promise<unknown>
    getLostReason(input: OpportunitiesListInput): Promise<unknown>
  }
}

interface HighLevelConversationsClient {
  conversations: {
    searchConversation(input: ConversationsSearchInput): Promise<unknown>
    getConversation(input: ConversationGetInput): Promise<unknown>
    getMessages(input: MessagesListInput): Promise<unknown>
    getAllCustomSubtypes(input: { locationId: string }): Promise<unknown>
    getContactUnsubscriptionStatus(input: UnsubscriptionGetInput): Promise<unknown>
  }
}

interface HighLevelCalendarsClient {
  calendars: {
    getCalendars(input: { locationId: string }): Promise<unknown>
    getCalendar(input: CalendarGetInput): Promise<unknown>
    getGroups(input: { locationId: string }): Promise<unknown>
    getCalendarEvents(input: CalendarEventsInput): Promise<unknown>
    getAppointment(input: AppointmentGetInput): Promise<unknown>
    getAppointmentNotes(input: AppointmentNotesInput): Promise<unknown>
    getSlots(input: FreeSlotsInput): Promise<unknown>
    getBlockedSlots(input: BlockedSlotsInput): Promise<unknown>
    getEventNotification(input: EventNotificationsInput): Promise<unknown>
    findEventNotification(input: FindEventNotificationInput): Promise<unknown>
    getAllSchedules(input: SchedulesListInput): Promise<unknown>
    getScheduleById(input: ScheduleGetInput): Promise<unknown>
  }
}

export function createContactsReaderFromClient(client: HighLevelContactsClient): ContactsReader {
  return {
    list(input: ContactsListInput) {
      return client.contacts.searchContactsAdvanced({
        locationId: input.locationId,
        pageLimit: input.limit,
      })
    },
    get(input: ContactsGetInput) {
      return client.contacts.getContact(input)
    },
    listTasks(input: ContactsGetInput) {
      return client.contacts.getAllTasks(input)
    },
    getTask(input: ContactsTaskGetInput) {
      return client.contacts.getTask(input)
    },
    listAppointments(input: ContactsGetInput) {
      return client.contacts.getAppointmentsForContact(input)
    },
    listNotes(input: ContactsGetInput) {
      return client.contacts.getAllNotes(input)
    },
    getNote(input: ContactsNoteGetInput) {
      return client.contacts.getNote({ contactId: input.contactId, id: input.noteId })
    },
  }
}

export function createOpportunitiesReaderFromClient(
  client: HighLevelOpportunitiesClient,
): OpportunitiesReader {
  return {
    search(input: OpportunitiesSearchInput) {
      return client.opportunities.searchOpportunity(input)
    },
    get(input: OpportunitiesGetInput) {
      return client.opportunities.getOpportunity(input)
    },
    listPipelines(input: { locationId: string }) {
      return client.opportunities.getPipelines(input)
    },
    listLostReasons(input: OpportunitiesListInput) {
      return client.opportunities.getLostReason(input)
    },
  }
}

function createSdkClient(privateIntegrationToken: string): HighLevel {
  return new HighLevel({ privateIntegrationToken, logLevel: "none" })
}

export function createHighLevelContactsReader(privateIntegrationToken: string): ContactsReader {
  return createContactsReaderFromClient(createSdkClient(privateIntegrationToken))
}

export function createHighLevelOpportunitiesReader(
  privateIntegrationToken: string,
): OpportunitiesReader {
  return createOpportunitiesReaderFromClient(createSdkClient(privateIntegrationToken))
}

export function createConversationsReaderFromClient(
  client: HighLevelConversationsClient,
): ConversationsReader {
  return {
    search(input: ConversationsSearchInput) {
      return client.conversations.searchConversation(input)
    },
    get(input: ConversationGetInput) {
      return client.conversations.getConversation(input)
    },
    listMessages(input: MessagesListInput) {
      return client.conversations.getMessages(input)
    },
    listCustomSubtypes(input: { locationId: string }) {
      return client.conversations.getAllCustomSubtypes(input)
    },
    getUnsubscriptionStatus(input: UnsubscriptionGetInput) {
      return client.conversations.getContactUnsubscriptionStatus(input)
    },
  }
}

export function createHighLevelConversationsReader(
  privateIntegrationToken: string,
): ConversationsReader {
  return createConversationsReaderFromClient(createSdkClient(privateIntegrationToken))
}

export function createCalendarsReaderFromClient(client: HighLevelCalendarsClient): CalendarsReader {
  return {
    list(input: { locationId: string }) {
      return client.calendars.getCalendars(input)
    },
    get(input: CalendarGetInput) {
      return client.calendars.getCalendar(input)
    },
    listGroups(input: { locationId: string }) {
      return client.calendars.getGroups(input)
    },
    listEvents(input: CalendarEventsInput) {
      return client.calendars.getCalendarEvents(input)
    },
    getAppointment(input: AppointmentGetInput) {
      return client.calendars.getAppointment(input)
    },
    listAppointmentNotes(input: AppointmentNotesInput) {
      return client.calendars.getAppointmentNotes(input)
    },
    listFreeSlots(input: FreeSlotsInput) {
      return client.calendars.getSlots(input)
    },
    listBlockedSlots(input: BlockedSlotsInput) {
      return client.calendars.getBlockedSlots(input)
    },
    listEventNotifications(input: EventNotificationsInput) {
      return client.calendars.getEventNotification(input)
    },
    getEventNotification(input: FindEventNotificationInput) {
      return client.calendars.findEventNotification(input)
    },
    listSchedules(input: SchedulesListInput) {
      return client.calendars.getAllSchedules(input)
    },
    getSchedule(input: ScheduleGetInput) {
      return client.calendars.getScheduleById(input)
    },
  }
}

export function createHighLevelCalendarsReader(
  privateIntegrationToken: string,
): CalendarsReader {
  return createCalendarsReaderFromClient(createSdkClient(privateIntegrationToken))
}