import {
  CONTACTS_LIST_SPECS,
  extractContactsListPagination,
  type ContactsReader,
} from "./commands/contacts.js"
import { readConnection } from "./crm/env.js"
import { CliError, writeProviderError } from "./crm/errors.js"
import { buildEnvelope, writeJson } from "./crm/output.js"
import { isFlagToken, parseArgs } from "./crm/parse.js"
import { DOMAINS, findOperation, OPERATIONS, type Domain } from "./crm/registry.js"
import type { Environment, Io } from "./crm/types.js"

interface Dependencies {
  createContactsReader?(privateIntegrationToken: string): ContactsReader
}

function defaultIo(): Io {
  return {
    stdout: (value) => process.stdout.write(value),
    stderr: (value) => process.stderr.write(value),
  }
}

function buildRootHelp(): string {
  const lines = [
    "Usage:",
    "  gohighlevel <domain> <command> [options]",
    "",
    "Read-only GoHighLevel CLI for OB1. Every command outputs the versioned JSON",
    "envelope; --json is accepted for explicit agent calls. The configured",
    "GHL_LOCATION_ID is fixed by the extension and cannot be overridden.",
    "",
    "Commands:",
  ]
  for (const domain of DOMAINS) {
    lines.push(`  ${domain}:`)
    for (const operation of OPERATIONS.filter((candidate) => candidate.domain === domain)) {
      lines.push(`    gohighlevel ${domain} ${operation.command.join(" ")}`)
      lines.push(`      ${operation.summary}`)
    }
  }
  lines.push("", "Run 'gohighlevel <domain> <command> --help' for command details.")
  return `${lines.join("\n")}\n`
}

function buildCommandHelp(domain: Domain, command: string[]): string {
  const operation = findOperation(domain, command)
  if (!operation) return buildRootHelp()
  const locationLine = operation.locationRequired
    ? "Uses the configured GHL_LOCATION_ID."
    : "Scoped by the connection's private integration token."
  return [
    `Usage: gohighlevel ${domain} ${command.join(" ")} [options]`,
    "",
    operation.summary,
    `  ${locationLine}`,
    "  Output: versioned JSON envelope; --json is accepted.",
    "",
  ].join("\n")
}

export async function runCli(
  args: string[],
  environment: Environment,
  dependencies: Dependencies = {},
  io: Io = defaultIo(),
): Promise<number> {
  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    io.stdout(buildRootHelp())
    return 0
  }

  const domain = args[0]
  if (!DOMAINS.includes(domain as Domain)) {
    writeJson(io.stderr, {
      error: {
        code: "invalid_arguments",
        message: `Unknown command: ${args.join(" ")}. Run "gohighlevel --help" for supported commands.`,
      },
    })
    return 2
  }

  const rest = args.slice(1)
  const command: string[] = []
  let index = 0
  while (index < rest.length) {
    const token = rest[index]
    if (token === undefined || isFlagToken(token)) break
    command.push(token)
    index += 1
  }
  const flagTokens = rest.slice(index)

  if (flagTokens.includes("--help") || flagTokens.includes("-h")) {
    io.stdout(buildCommandHelp(domain as Domain, command))
    return 0
  }

  const operation = findOperation(domain as Domain, command)
  if (!operation) {
    writeJson(io.stderr, {
      error: {
        code: "invalid_arguments",
        message: `Unknown command: ${args.join(" ")}. Run "gohighlevel --help" for supported commands.`,
      },
    })
    return 2
  }

  try {
    return await dispatch(operation.domain, operation.command, flagTokens, environment, dependencies, io)
  } catch (error) {
    if (error instanceof CliError) {
      writeJson(io.stderr, { error: { code: error.code, message: error.message } })
      return error.exitCode
    }
    return writeProviderError(io, error)
  }
}

async function dispatch(
  domain: Domain,
  command: string[],
  flagTokens: string[],
  environment: Environment,
  dependencies: Dependencies,
  io: Io,
): Promise<number> {
  switch (domain) {
    case "contacts":
      return dispatchContacts(command, flagTokens, environment, dependencies, io)
    default:
      throw new CliError(
        "invalid_arguments",
        `Unknown command: ${domain} ${command.join(" ")}. Run "gohighlevel --help" for supported commands.`,
        2,
      )
  }
}

async function dispatchContacts(
  command: string[],
  flagTokens: string[],
  environment: Environment,
  dependencies: Dependencies,
  io: Io,
): Promise<number> {
  if (command.length !== 1 || command[0] !== "list") {
    throw new CliError(
      "invalid_arguments",
      `Unknown command: contacts ${command.join(" ")}. Run "gohighlevel --help" for supported commands.`,
      2,
    )
  }

  const values = parseArgs(flagTokens, CONTACTS_LIST_SPECS)
  const limit = Number(values["--limit"])
  const { privateIntegrationToken, locationId } = readConnection(environment)
  const createContactsReader =
    dependencies.createContactsReader ??
    (await import("./highlevel.js")).createHighLevelContactsReader
  const data = await createContactsReader(privateIntegrationToken).list({ locationId, limit })
  const pagination = extractContactsListPagination(data)

  writeJson(io.stdout, buildEnvelope("contacts.list", { locationId, limit }, data, pagination))
  return 0
}