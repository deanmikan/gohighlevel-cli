import { CliError } from "./errors.js"

export type OptionSpec =
  | { flag: string; kind: "int"; min: number; max: number; default?: number }
  | { flag: string; kind: "id"; label: string; required?: boolean }
  | { flag: string; kind: "string"; label: string; required?: boolean }
  | { flag: string; kind: "date-iso"; label: string; required?: boolean }
  | { flag: string; kind: "epoch-ms"; label: string; required?: boolean }
  | { flag: string; kind: "boolean"; label: string }

export type ParsedValue = string | number | boolean

/**
 * Flags that would let a caller override the configured sub-account. These
 * are rejected with a targeted message even though no operation declares them;
 * the location is fixed by the connected extension.
 */
export const LOCATION_OVERRIDE_FLAGS = [
  "--location",
  "--location-id",
  "--locationId",
  "--locationid",
  "--ghl-location-id",
  "--locationId2",
] as const

/**
 * Parse the flag tokens of one operation. `--json` is accepted everywhere
 * (JSON is the only output format; the flag makes agent intent explicit).
 * Unknown flags, malformed values, and location overrides fail before any
 * API call. Values are keyed by their flag name.
 */
export function parseArgs(args: readonly string[], specs: readonly OptionSpec[]): Record<string, ParsedValue> {
  const values: Record<string, ParsedValue> = {}

  for (const spec of specs) {
    if ("default" in spec && spec.default !== undefined) {
      values[spec.flag] = spec.default
    }
  }

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index]
    if (argument === undefined) break
    if (argument === "--json") continue

    if ((LOCATION_OVERRIDE_FLAGS as readonly string[]).includes(argument)) {
      throw new CliError(
        "invalid_arguments",
        `${argument} is not supported: the GoHighLevel location is fixed by the configured extension`,
        2,
      )
    }

    const spec = specs.find((candidate) => candidate.flag === argument)
    if (spec === undefined) {
      throw new CliError("invalid_arguments", `Unknown argument: ${argument}`, 2)
    }

    if (spec.kind === "boolean") {
      values[spec.flag] = true
      continue
    }

    const raw = args[index + 1]
    index += 1
    values[spec.flag] = parseValue(spec, raw)
  }

  for (const spec of specs) {
    if (values[spec.flag] === undefined && isRequired(spec)) {
      throw new CliError("invalid_arguments", `Missing required option: ${spec.flag}`, 2)
    }
  }

  return values
}

function isRequired(spec: OptionSpec): boolean {
  return "required" in spec && spec.required === true
}

function parseValue(spec: Exclude<OptionSpec, { kind: "boolean" }>, raw: string | undefined): ParsedValue {
  switch (spec.kind) {
    case "int": {
      const parsed = raw === undefined ? Number.NaN : Number(raw)
      if (!Number.isInteger(parsed) || parsed < spec.min || parsed > spec.max) {
        throw new CliError(
          "invalid_arguments",
          `${spec.flag} must be an integer between ${spec.min} and ${spec.max}`,
          2,
        )
      }
      return parsed
    }
    case "id": {
      const value = raw?.trim() ?? ""
      if (value === "" || /\s/.test(value)) {
        throw new CliError("invalid_arguments", `${spec.flag} must be a non-empty identifier`, 2)
      }
      return value
    }
    case "string": {
      const value = raw?.trim() ?? ""
      if (value === "") {
        throw new CliError("invalid_arguments", `${spec.flag} must be a non-empty value`, 2)
      }
      return value
    }
    case "date-iso": {
      const value = raw?.trim() ?? ""
      if (!/^\d{4}-\d{2}-\d{2}/.test(value) || Number.isNaN(Date.parse(value))) {
        throw new CliError(
          "invalid_arguments",
          `${spec.flag} must be an ISO date (YYYY-MM-DD or full ISO timestamp)`,
          2,
        )
      }
      return value
    }
    case "epoch-ms": {
      const parsed = raw === undefined ? Number.NaN : Number(raw)
      if (!Number.isInteger(parsed)) {
        throw new CliError("invalid_arguments", `${spec.flag} must be an epoch millisecond integer`, 2)
      }
      return parsed
    }
  }
}

export function isFlagToken(argument: string): boolean {
  return argument.startsWith("-")
}