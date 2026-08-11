import assert from "node:assert/strict"
import { it } from "node:test"
import { createContactsReaderFromClient } from "../src/highlevel.js"

it("adapts contacts list to the official advanced-search SDK method", async () => {
  const calls: unknown[] = []
  const reader = createContactsReaderFromClient({
    contacts: {
      async searchContactsAdvanced(input: unknown) {
        calls.push(input)
        return { contacts: [{ id: "contact-1" }] }
      },
    },
  })

  const result = await reader.list({ locationId: "location-123", limit: 1 })

  assert.deepEqual(calls, [{ locationId: "location-123", pageLimit: 1 }])
  assert.deepEqual(result, { contacts: [{ id: "contact-1" }] })
})
