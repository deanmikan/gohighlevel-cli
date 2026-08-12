import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  createContactsReaderFromClient,
  createConversationsReaderFromClient,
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