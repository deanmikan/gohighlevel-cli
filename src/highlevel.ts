import { HighLevel } from "@gohighlevel/api-client"
import type {
  ContactsGetInput,
  ContactsListInput,
  ContactsNoteGetInput,
  ContactsReader,
  ContactsTaskGetInput,
} from "./commands/contacts.js"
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