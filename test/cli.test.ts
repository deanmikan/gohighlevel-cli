import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { runCli } from "../src/cli.js"
import type { ContactsReader } from "../src/commands/contacts.js"

function createIo() {
  const stdout: string[] = []
  const stderr: string[] = []
  return {
    io: {
      stdout: (value: string) => stdout.push(value),
      stderr: (value: string) => stderr.push(value),
    },
    stdout,
    stderr,
  }
}

const validEnv = {
  GHL_PRIVATE_INTEGRATION_TOKEN: "pit-secret",
  GHL_LOCATION_ID: "location-123",
}

describe("contacts list", () => {
  it("calls the reviewed advanced-search read and prints JSON", async () => {
    const calls: Array<{ locationId: string; limit: number }> = []
    const reader: ContactsReader = {
      async list(input) {
        calls.push(input)
        return { contacts: [{ id: "contact-1", firstName: "Ada" }], total: 1 }
      },
    }
    const { io, stdout, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--limit", "1", "--json"],
      validEnv,
      { createContactsReader: () => reader },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ locationId: "location-123", limit: 1 }])
    assert.deepEqual(JSON.parse(stdout.join("")), {
      schemaVersion: 1,
      operation: "contacts.list",
      request: { locationId: "location-123", limit: 1 },
      data: { contacts: [{ id: "contact-1", firstName: "Ada" }], total: 1 },
    })
    assert.deepEqual(stderr, [])
  })

  it("defaults to a bounded page of 20 contacts", async () => {
    const calls: Array<{ locationId: string; limit: number }> = []
    const { io } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      validEnv,
      {
        createContactsReader: () => ({
          async list(input) {
            calls.push(input)
            return { contacts: [] }
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ locationId: "location-123", limit: 20 }])
  })

  it("rejects limits outside 1 to 100 before creating a client", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--limit", "101"],
      validEnv,
      {
        createContactsReader: () => {
          clientCreated = true
          throw new Error("must not be called")
        },
      },
      io,
    )

    assert.equal(exitCode, 2)
    assert.equal(clientCreated, false)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "invalid_arguments",
        message: "--limit must be an integer between 1 and 100",
      },
    })
  })
})

describe("credential boundary", () => {
  it("fails without a private integration token", async () => {
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      { GHL_LOCATION_ID: "location-123" },
      { createContactsReader: () => assert.fail("client must not be created") },
      io,
    )

    assert.equal(exitCode, 1)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "missing_credentials",
        message: "GHL_PRIVATE_INTEGRATION_TOKEN is not set",
      },
    })
  })

  it("fails without a configured location", async () => {
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      { GHL_PRIVATE_INTEGRATION_TOKEN: "pit-secret" },
      { createContactsReader: () => assert.fail("client must not be created") },
      io,
    )

    assert.equal(exitCode, 1)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "missing_credentials",
        message: "GHL_LOCATION_ID is not set",
      },
    })
  })
})

describe("error handling", () => {
  it("reports provider status without serializing the provider response", async () => {
    const providerError = Object.assign(new Error("request included pit-secret"), {
      statusCode: 401,
      response: { authorization: "Bearer pit-secret" },
    })
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      validEnv,
      {
        createContactsReader: () => ({
          async list() {
            throw providerError
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 1)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "unauthorized",
        message: "HighLevel rejected the configured credentials",
        status: 401,
        retryable: false,
      },
    })
    assert.equal(stderr.join("").includes("pit-secret"), false)
  })

  for (const scenario of [
    {
      name: "rate limits",
      statusCode: 429,
      expected: {
        code: "rate_limited",
        message: "HighLevel rate limited the request",
        status: 429,
        retryable: true,
      },
    },
    {
      name: "invalid provider requests",
      statusCode: 400,
      expected: {
        code: "provider_error",
        message: "HighLevel request failed",
        status: 400,
        retryable: false,
      },
    },
    {
      name: "provider outages",
      statusCode: 500,
      expected: {
        code: "provider_error",
        message: "HighLevel request failed",
        status: 500,
        retryable: true,
      },
    },
    {
      name: "network failures without a status",
      statusCode: undefined,
      expected: {
        code: "provider_error",
        message: "HighLevel request failed",
        retryable: true,
      },
    },
  ] as const) {
    it(`sanitizes ${scenario.name} and reports retryability`, async () => {
      const providerError = Object.assign(new Error("pit-secret"), {
        statusCode: scenario.statusCode,
        response: { authorization: "Bearer pit-secret" },
      })
      const { io, stderr } = createIo()

      const exitCode = await runCli(
        ["contacts", "list"],
        validEnv,
        {
          createContactsReader: () => ({
            async list() {
              throw providerError
            },
          }),
        },
        io,
      )

      assert.equal(exitCode, 1)
      assert.deepEqual(JSON.parse(stderr.join("")), { error: scenario.expected })
      assert.equal(stderr.join("").includes("pit-secret"), false)
    })
  }
})

describe("help", () => {
  it("documents only the read-only walking-skeleton command", async () => {
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["--help"],
      {},
      { createContactsReader: () => assert.fail("client must not be created") },
      io,
    )

    assert.equal(exitCode, 0)
    assert.match(stdout.join(""), /gohighlevel contacts list/)
  })

  it("supports help from the contacts list command path", async () => {
    const { io, stdout, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--help"],
      {},
      { createContactsReader: () => assert.fail("client must not be created") },
      io,
    )

    assert.equal(exitCode, 0)
    assert.match(stdout.join(""), /gohighlevel contacts list/)
    assert.deepEqual(stderr, [])
  })

  it("rejects write commands without creating a provider client", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "create"],
      validEnv,
      {
        createContactsReader: () => {
          clientCreated = true
          throw new Error("must not be called")
        },
      },
      io,
    )

    assert.equal(exitCode, 2)
    assert.equal(clientCreated, false)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "invalid_arguments",
        message: 'Unknown command: contacts create. Run "gohighlevel --help" for supported commands.',
      },
    })
  })
})

describe("plumbing", () => {
  it("rejects a caller-supplied location override before creating a client", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--location", "other-9"],
      validEnv,
      {
        createContactsReader: () => {
          clientCreated = true
          throw new Error("must not be called")
        },
      },
      io,
    )

    assert.equal(exitCode, 2)
    assert.equal(clientCreated, false)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "invalid_arguments",
        message: "--location is not supported: the GoHighLevel location is fixed by the configured extension",
      },
    })
  })

  it("rejects an unknown flag before creating a client", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--query", "ada"],
      validEnv,
      {
        createContactsReader: () => {
          clientCreated = true
          throw new Error("must not be called")
        },
      },
      io,
    )

    assert.equal(exitCode, 2)
    assert.equal(clientCreated, false)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "invalid_arguments",
        message: "Unknown argument: --query",
      },
    })
  })

  it("emits pagination metadata when the provider echoes page facts", async () => {
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["contacts", "list", "--limit", "20", "--json"],
      validEnv,
      {
        createContactsReader: () => ({
          async list() {
            return {
              contacts: [{ id: "contact-1" }],
              total: 42,
              page: 1,
              pageLimit: 20,
            }
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(JSON.parse(stdout.join("")), {
      schemaVersion: 1,
      operation: "contacts.list",
      request: { locationId: "location-123", limit: 20 },
      data: { contacts: [{ id: "contact-1" }], total: 42, page: 1, pageLimit: 20 },
      pagination: { hasMore: true, next: { page: 2 }, limit: 20 },
    })
  })

  it("marks the final page as complete when the provider says so", async () => {
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      validEnv,
      {
        createContactsReader: () => ({
          async list() {
            return { contacts: [], total: 20, page: 1, pageLimit: 20 }
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(JSON.parse(stdout.join("")).pagination, { hasMore: false, limit: 20 })
  })

  it("omits pagination when the provider response has no page facts", async () => {
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      validEnv,
      {
        createContactsReader: () => ({
          async list() {
            return { contacts: [] }
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.equal("pagination" in JSON.parse(stdout.join("")), false)
  })

  it("sanitizes a provider 404 without leaking the response body", async () => {
    const providerError = Object.assign(new Error("Bearer pit-secret rejected"), {
      statusCode: 404,
      response: { authorization: "Bearer pit-secret" },
    })
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "list"],
      validEnv,
      {
        createContactsReader: () => ({
          async list() {
            throw providerError
          },
        }),
      },
      io,
    )

    assert.equal(exitCode, 1)
    assert.deepEqual(JSON.parse(stderr.join("")), {
      error: {
        code: "provider_error",
        message: "HighLevel request failed",
        status: 404,
        retryable: false,
      },
    })
    assert.equal(stderr.join("").includes("pit-secret"), false)
  })

  it("resolves help for any registered command path", async () => {
    const { io, stdout, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "get", "--help"],
      {},
      { createContactsReader: () => assert.fail("client must not be created") },
      io,
    )

    assert.equal(exitCode, 0)
    assert.match(stdout.join(""), /gohighlevel contacts get/)
    assert.deepEqual(stderr, [])
  })
})
