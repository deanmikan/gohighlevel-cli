import { HighLevel } from "@gohighlevel/api-client"
import type { ContactsListInput, ContactsReader } from "./commands/contacts.js"

interface HighLevelContactsClient {
  contacts: {
    searchContactsAdvanced(input: {
      locationId: string
      pageLimit: number
    }): Promise<unknown>
  }
}

export function createContactsReaderFromClient(client: HighLevelContactsClient): ContactsReader {
  return {
    list(input: ContactsListInput): Promise<unknown> {
      return client.contacts.searchContactsAdvanced({
        locationId: input.locationId,
        pageLimit: input.limit,
      })
    },
  }
}

export function createHighLevelContactsReader(privateIntegrationToken: string): ContactsReader {
  const client = new HighLevel({
    privateIntegrationToken,
    logLevel: "none",
  })
  return createContactsReaderFromClient(client)
}