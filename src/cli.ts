import { CALENDARS_OPERATIONS, type CalendarsReader } from "./commands/calendars.js"
import { CONTACTS_OPERATIONS, type ContactsReader } from "./commands/contacts.js"
import { CONVERSATIONS_OPERATIONS, type ConversationsReader } from "./commands/conversations.js"
import { METADATA_OPERATIONS, type MetadataReader } from "./commands/metadata.js"
import {
  OPPORTUNITIES_OPERATIONS,
  type OpportunitiesReader,
} from "./commands/opportunities.js"
import { readConnection, type Connection } from "./crm/env.js"
import { CliError, writeProviderError } from "./crm/errors.js"
import { buildEnvelope, writeJson, type PaginationMetadata } from "./crm/output.js"
import { isFlagToken, parseArgs, type ParsedValue } from "./crm/parse.js"
import { DOMAINS, findOperation, OPERATIONS, type Domain } from "./crm/registry.js"
import type { Environment, Io } from "./crm/types.js"

interface Dependencies {
  createContactsReader?(privateIntegrationToken: string): ContactsReader
  createOpportunitiesReader?(privateIntegrationToken: string): OpportunitiesReader
  createConversationsReader?(privateIntegrationToken: string): ConversationsReader
  createCalendarsReader?(privateIntegrationToken: string): CalendarsReader
  createMetadataReader?(privateIntegrationToken: string): MetadataReader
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
    const { request, data, pagination } = await dispatch(
      domain as Domain,
      command,
      flagTokens,
      environment,
      dependencies,
    )
    writeJson(io.stdout, buildEnvelope(operationName(domain as Domain, command), request, data, pagination))
    return 0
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
): Promise<{ request: Record<string, unknown>; data: unknown; pagination?: PaginationMetadata }> {
  const key = command.join("/")
  const connection = readConnection(environment)

  switch (domain) {
    case "contacts": {
      const handler = CONTACTS_OPERATIONS[key]
      if (!handler) throw unknownCommand(domain, command)
      const values = parseArgs(flagTokens, handler.specs)
      handler.validate?.(values)
      const reader = (dependencies.createContactsReader ??
        (await import("./highlevel.js")).createHighLevelContactsReader)(
        connection.privateIntegrationToken,
      )
      return handler.run(values, connection, reader)
    }
    case "opportunities": {
      const handler = OPPORTUNITIES_OPERATIONS[key]
      if (!handler) throw unknownCommand(domain, command)
      const values = parseArgs(flagTokens, handler.specs)
      handler.validate?.(values)
      const reader = (dependencies.createOpportunitiesReader ??
        (await import("./highlevel.js")).createHighLevelOpportunitiesReader)(
        connection.privateIntegrationToken,
      )
      return handler.run(values, connection, reader)
    }
    case "conversations": {
      const handler = CONVERSATIONS_OPERATIONS[key]
      if (!handler) throw unknownCommand(domain, command)
      const values = parseArgs(flagTokens, handler.specs)
      handler.validate?.(values)
      const reader = (dependencies.createConversationsReader ??
        (await import("./highlevel.js")).createHighLevelConversationsReader)(
        connection.privateIntegrationToken,
      )
      return handler.run(values, connection, reader)
    }
    case "calendars": {
      const handler = CALENDARS_OPERATIONS[key]
      if (!handler) throw unknownCommand(domain, command)
      const values = parseArgs(flagTokens, handler.specs)
      handler.validate?.(values)
      const reader = (dependencies.createCalendarsReader ??
        (await import("./highlevel.js")).createHighLevelCalendarsReader)(
        connection.privateIntegrationToken,
      )
      return handler.run(values, connection, reader)
    }
    case "metadata": {
      const handler = METADATA_OPERATIONS[key]
      if (!handler) throw unknownCommand(domain, command)
      const values = parseArgs(flagTokens, handler.specs)
      handler.validate?.(values)
      const reader = (dependencies.createMetadataReader ??
        (await import("./highlevel.js")).createHighLevelMetadataReader)(
        connection.privateIntegrationToken,
      )
      return handler.run(values, connection, reader)
    }
    default:
      throw unknownCommand(domain, command)
  }
}

function operationName(domain: Domain, command: string[]): string {
  return `${domain}.${command.join(".")}`
}

function unknownCommand(domain: Domain, command: string[]): CliError {
  return new CliError(
    "invalid_arguments",
    `Unknown command: ${domain} ${command.join(" ")}. Run "gohighlevel --help" for supported commands.`,
    2,
  )
}