import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { runCli } from "../src/cli.js"
import type { ContactsReader } from "../src/commands/contacts.js"
import type { ConversationsReader } from "../src/commands/conversations.js"
import type { OpportunitiesReader } from "../src/commands/opportunities.js"

function fakeContactsReader(overrides: Partial<ContactsReader>): ContactsReader {
  const unexpected = (method: string) => () =>
    assert.fail(`unexpected reader method call: ${method}`)
  return {
    list: overrides.list ?? unexpected("list"),
    get: overrides.get ?? unexpected("get"),
    listTasks: overrides.listTasks ?? unexpected("listTasks"),
    getTask: overrides.getTask ?? unexpected("getTask"),
    listAppointments: overrides.listAppointments ?? unexpected("listAppointments"),
    listNotes: overrides.listNotes ?? unexpected("listNotes"),
    getNote: overrides.getNote ?? unexpected("getNote"),
  }
}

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
    const reader = fakeContactsReader({
      async list(input) {
        calls.push(input)
        return { contacts: [{ id: "contact-1", firstName: "Ada" }], total: 1 }
      },
    })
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
        createContactsReader: () => fakeContactsReader({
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
        createContactsReader: () => fakeContactsReader({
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
          createContactsReader: () =>
            fakeContactsReader({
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
        createContactsReader: () => fakeContactsReader({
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
        createContactsReader: () => fakeContactsReader({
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
        createContactsReader: () => fakeContactsReader({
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
        createContactsReader: () => fakeContactsReader({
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

describe("contacts reads", () => {
  const calls: string[] = []

  function reader(): ContactsReader {
    return fakeContactsReader({
      async get() {
        calls.push("get")
        return { contact: { id: "c-1" } }
      },
      async listTasks() {
        calls.push("listTasks")
        return { tasks: [] }
      },
      async getTask() {
        calls.push("getTask")
        return { task: { id: "t-1" } }
      },
      async listAppointments() {
        calls.push("listAppointments")
        return { appointments: [] }
      },
      async listNotes() {
        calls.push("listNotes")
        return { notes: [] }
      },
      async getNote() {
        calls.push("getNote")
        return { note: { id: "n-1" } }
      },
    })
  }

  it("dispatches get, tasks, appointments, and notes reads with the expected requests", async () => {
    const { io, stdout } = createIo()

    const scenarios = [
      { args: ["contacts", "get", "--contact-id", "c-1"], operation: "contacts.get" },
      { args: ["contacts", "tasks", "list", "--contact-id", "c-1"], operation: "contacts.tasks.list" },
      {
        args: ["contacts", "tasks", "get", "--contact-id", "c-1", "--task-id", "t-1"],
        operation: "contacts.tasks.get",
      },
      {
        args: ["contacts", "appointments", "list", "--contact-id", "c-1"],
        operation: "contacts.appointments.list",
      },
      { args: ["contacts", "notes", "list", "--contact-id", "c-1"], operation: "contacts.notes.list" },
      {
        args: ["contacts", "notes", "get", "--contact-id", "c-1", "--note-id", "n-1"],
        operation: "contacts.notes.get",
      },
    ] as const

    for (const scenario of scenarios) {
      calls.length = 0
      const exitCode = await runCli(
        [...scenario.args, "--json"],
        validEnv,
        { createContactsReader: () => reader() },
        io,
      )
      assert.equal(exitCode, 0, scenario.operation)
      assert.equal(calls.length, 1, scenario.operation)
      assert.equal(JSON.parse(stdout.pop() ?? "").operation, scenario.operation)
    }
  })

  it("rejects a missing contact id before creating a client", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "get"],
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
        message: "Missing required option: --contact-id",
      },
    })
  })

  it("rejects contact write-shaped commands", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["contacts", "update", "--contact-id", "c-1"],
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
    assert.match(stderr.join(""), /Unknown command: contacts update/)
  })
})

describe("opportunities", () => {
  function reader(overrides: Partial<OpportunitiesReader> = {}): OpportunitiesReader {
    const unexpected = (method: string) => () =>
      assert.fail(`unexpected opportunities reader call: ${method}`)
    return {
      search: overrides.search ?? unexpected("search"),
      get: overrides.get ?? unexpected("get"),
      listPipelines: overrides.listPipelines ?? unexpected("listPipelines"),
      listLostReasons: overrides.listLostReasons ?? unexpected("listLostReasons"),
    }
  }

  it("searches opportunities with named filters and the fixed location", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      [
        "opportunities",
        "search",
        "--query",
        "ada",
        "--pipeline-id",
        "p-1",
        "--status",
        "open",
        "--page",
        "2",
        "--limit",
        "25",
      ],
      validEnv,
      {
        createOpportunitiesReader: () =>
          reader({
            async search(input) {
              calls.push(input)
              return {
                opportunities: [{ id: "o-1" }],
                meta: { total: 60, nextPage: 3, nextPageUrl: "/next" },
              }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [
      {
        locationId: "location-123",
        q: "ada",
        pipelineId: "p-1",
        status: "open",
        page: 2,
        limit: 25,
      },
    ])
    const envelope = JSON.parse(stdout.join(""))
    assert.equal(envelope.operation, "opportunities.search")
    assert.deepEqual(envelope.request, {
      locationId: "location-123",
      q: "ada",
      pipelineId: "p-1",
      status: "open",
      page: 2,
      limit: 25,
    })
    assert.deepEqual(envelope.pagination, {
      hasMore: true,
      next: { page: 3 },
      limit: 25,
    })
  })

  it("gets one opportunity by id", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["opportunities", "get", "--opportunity-id", "o-9"],
      validEnv,
      {
        createOpportunitiesReader: () =>
          reader({
            async get(input) {
              calls.push(input)
              return { opportunity: { id: "o-9" } }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ id: "o-9" }])
    assert.equal(JSON.parse(stdout.join("")).operation, "opportunities.get")
  })

  it("lists pipelines with the fixed location", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["opportunities", "pipelines", "list"],
      validEnv,
      {
        createOpportunitiesReader: () =>
          reader({
            async listPipelines(input) {
              calls.push(input)
              return { pipelines: [{ id: "pipe-1" }] }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ locationId: "location-123" }])
    assert.equal(JSON.parse(stdout.join("")).operation, "opportunities.pipelines.list")
  })

  it("lists lost reasons with a bounded limit", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["opportunities", "lost-reasons", "list", "--limit", "10"],
      validEnv,
      {
        createOpportunitiesReader: () =>
          reader({
            async listLostReasons(input) {
              calls.push(input)
              return { lostReason: [{ id: "lr-1" }] }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ locationId: "location-123", limit: 10 }])
    assert.equal(JSON.parse(stdout.join("")).operation, "opportunities.lost-reasons.list")
  })

  it("rejects opportunity write-shaped commands", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["opportunities", "update-status", "--opportunity-id", "o-1"],
      validEnv,
      {
        createOpportunitiesReader: () => {
          clientCreated = true
          throw new Error("must not be called")
        },
      },
      io,
    )

    assert.equal(exitCode, 2)
    assert.equal(clientCreated, false)
    assert.match(stderr.join(""), /Unknown command: opportunities update-status/)
  })

  it("rejects an unsupported opportunity command", async () => {
    const { io, stderr } = createIo()

    const exitCode = await runCli(
      ["opportunities", "advanced-search"],
      validEnv,
      { createOpportunitiesReader: () => reader() },
      io,
    )

    assert.equal(exitCode, 2)
    assert.match(stderr.join(""), /Unknown command: opportunities advanced-search/)
  })
})

describe("conversations", () => {
  function reader(overrides: Partial<ConversationsReader> = {}): ConversationsReader {
    const unexpected = (method: string) => () =>
      assert.fail(`unexpected conversations reader call: ${method}`)
    return {
      search: overrides.search ?? unexpected("search"),
      get: overrides.get ?? unexpected("get"),
      listMessages: overrides.listMessages ?? unexpected("listMessages"),
      listCustomSubtypes: overrides.listCustomSubtypes ?? unexpected("listCustomSubtypes"),
      getUnsubscriptionStatus: overrides.getUnsubscriptionStatus ?? unexpected("getUnsubscriptionStatus"),
    }
  }

  it("searches conversations with named filters and the fixed location", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["conversations", "search", "--query", "invoice", "--contact-id", "c-1", "--limit", "10"],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async search(input) {
              calls.push(input)
              return { conversations: [{ id: "conv-1" }], total: 1 }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [
      { locationId: "location-123", limit: 10, query: "invoice", contactId: "c-1" },
    ])
    assert.equal(JSON.parse(stdout.join("")).operation, "conversations.search")
  })

  it("gets one conversation by id", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["conversations", "get", "--conversation-id", "conv-9"],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async get(input) {
              calls.push(input)
              return { conversation: { id: "conv-9" } }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ conversationId: "conv-9" }])
    assert.equal(JSON.parse(stdout.join("")).operation, "conversations.get")
  })

  it("lists messages with bounded limit and surfaces the provider cursor", async () => {
    const calls: unknown[] = []
    const { io, stdout } = createIo()

    const exitCode = await runCli(
      ["conversations", "messages", "list", "--conversation-id", "conv-1", "--limit", "5"],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async listMessages(input) {
              calls.push(input)
              return {
                messages: [{ id: "m-1" }],
                lastMessageId: "m-1",
                nextPage: true,
              }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ conversationId: "conv-1", limit: 5 }])
    const envelope = JSON.parse(stdout.join(""))
    assert.equal(envelope.operation, "conversations.messages.list")
    assert.deepEqual(envelope.pagination, {
      hasMore: true,
      next: { fromId: "m-1" },
      limit: 5,
    })
  })

  it("continues message pagination from a last-message cursor", async () => {
    const calls: unknown[] = []
    const { io } = createIo()

    const exitCode = await runCli(
      [
        "conversations",
        "messages",
        "list",
        "--conversation-id",
        "conv-1",
        "--last-message-id",
        "m-20",
      ],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async listMessages(input) {
              calls.push(input)
              return { messages: [], lastMessageId: "m-20", nextPage: false }
            },
          }),
      },
      io,
    )

    assert.equal(exitCode, 0)
    assert.deepEqual(calls, [{ conversationId: "conv-1", limit: 20, lastMessageId: "m-20" }])
  })

  it("lists custom subtypes and reads unsubscription status", async () => {
    const { io, stdout } = createIo()
    const calls: unknown[] = []

    let exitCode = await runCli(
      ["conversations", "custom-subtypes", "list"],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async listCustomSubtypes(input) {
              calls.push(input)
              return { customSubtypes: [{ id: "cm-1" }] }
            },
          }),
      },
      io,
    )
    assert.equal(exitCode, 0)
    assert.equal(JSON.parse(stdout.pop() ?? "").operation, "conversations.custom-subtypes.list")
    assert.deepEqual(calls, [{ locationId: "location-123" }])

    exitCode = await runCli(
      ["conversations", "unsubscription", "get", "--contact-id", "c-1", "--email", "a@example.test"],
      validEnv,
      {
        createConversationsReader: () =>
          reader({
            async getUnsubscriptionStatus(input) {
              calls.push(input)
              return { email: "a@example.test", unsubscribed: false }
            },
          }),
      },
      io,
    )
    assert.equal(exitCode, 0)
    assert.equal(JSON.parse(stdout.pop() ?? "").operation, "conversations.unsubscription.get")
    assert.deepEqual(calls[1], {
      locationId: "location-123",
      contactId: "c-1",
      email: "a@example.test",
    })
  })

  it("rejects conversation write-shaped commands", async () => {
    let clientCreated = false
    const { io, stderr } = createIo()

    for (const command of [
      ["conversations", "send"],
      ["conversations", "reply"],
      ["conversations", "messages", "upload"],
      ["conversations", "export"],
      ["conversations", "unsubscribe"],
    ]) {
      const exitCode = await runCli(
        command,
        validEnv,
        {
          createConversationsReader: () => {
            clientCreated = true
            throw new Error("must not be called")
          },
        },
        io,
      )
      assert.equal(exitCode, 2, command.join(" "))
      assert.equal(clientCreated, false)
      assert.match(stderr.join(""), /Unknown command/)
    }
  })
})
