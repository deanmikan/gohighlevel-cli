export interface ContactsListInput {
  locationId: string
  limit: number
}

export interface ContactsReader {
  list(input: ContactsListInput): Promise<unknown>
}

interface Dependencies {
  createContactsReader?(privateIntegrationToken: string): ContactsReader
}

interface Io {
  stdout(value: string): void
  stderr(value: string): void
}

type Environment = Readonly<Record<string, string | undefined>>

const HELP = `Usage:
  gohighlevel contacts list [--limit 1-100] [--json]

Reads contacts from the configured HighLevel sub-account.
JSON is the only output format; --json is accepted for explicit agent usage.
`

class CliError extends Error {
  constructor(
    readonly code: "invalid_arguments" | "missing_credentials",
    message: string,
    readonly exitCode: 1 | 2,
  ) {
    super(message)
  }
}

function parseLimit(args: string[]): number {
  let limit = 20

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]
    if (argument === "--json") continue

    if (argument === "--limit") {
      const value = args[index + 1]
      const parsed = value === undefined ? Number.NaN : Number(value)
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100) {
        throw new CliError(
          "invalid_arguments",
          "--limit must be an integer between 1 and 100",
          2,
        )
      }
      limit = parsed
      index += 1
      continue
    }

    throw new CliError("invalid_arguments", `Unknown argument: ${argument}`, 2)
  }

  return limit
}

function requiredEnvironmentValue(environment: Environment, name: string): string {
  const value = environment[name]?.trim()
  if (!value) {
    throw new CliError("missing_credentials", `${name} is not set`, 1)
  }
  return value
}

function providerStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("statusCode" in error)) return undefined
  const value = error.statusCode
  return typeof value === "number" ? value : undefined
}

function writeJson(io: (value: string) => void, value: unknown): void {
  io(`${JSON.stringify(value)}\n`)
}

function writeProviderError(io: Io, error: unknown): number {
  const status = providerStatus(error)
  if (status === 401 || status === 403) {
    writeJson(io.stderr, {
      error: {
        code: "unauthorized",
        message: "HighLevel rejected the configured credentials",
        status,
        retryable: false,
      },
    })
    return 1
  }

  if (status === 429) {
    writeJson(io.stderr, {
      error: {
        code: "rate_limited",
        message: "HighLevel rate limited the request",
        status,
        retryable: true,
      },
    })
    return 1
  }

  writeJson(io.stderr, {
    error: {
      code: "provider_error",
      message: "HighLevel request failed",
      ...(status === undefined ? {} : { status }),
      retryable: status === undefined || status >= 500,
    },
  })
  return 1
}

export async function runCli(
  args: string[],
  environment: Environment,
  dependencies: Dependencies = {},
  io: Io = {
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  },
): Promise<number> {
  const helpRequested = args.some((argument) => argument === "--help" || argument === "-h")
  const validHelpPath =
    args.length === 1 || (args[0] === "contacts" && args[1] === "list" && args.length === 3)
  if (helpRequested && validHelpPath) {
    io.stdout(HELP)
    return 0
  }

  if (args[0] !== "contacts" || args[1] !== "list") {
    writeJson(io.stderr, {
      error: {
        code: "invalid_arguments",
        message: "Expected: gohighlevel contacts list [--limit 1-100] [--json]",
      },
    })
    return 2
  }

  try {
    const limit = parseLimit(args.slice(2))
    const privateIntegrationToken = requiredEnvironmentValue(
      environment,
      "GHL_PRIVATE_INTEGRATION_TOKEN",
    )
    const locationId = requiredEnvironmentValue(environment, "GHL_LOCATION_ID")
    const createContactsReader =
      dependencies.createContactsReader ??
      (await import("./highlevel.js")).createHighLevelContactsReader
    const reader = createContactsReader(privateIntegrationToken)
    const data = await reader.list({ locationId, limit })

    writeJson(io.stdout, {
      schemaVersion: 1,
      operation: "contacts.list",
      request: { locationId, limit },
      data,
    })
    return 0
  } catch (error) {
    if (error instanceof CliError) {
      writeJson(io.stderr, { error: { code: error.code, message: error.message } })
      return error.exitCode
    }
    return writeProviderError(io, error)
  }
}
