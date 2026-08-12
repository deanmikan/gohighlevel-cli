import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { CliError } from "../src/crm/errors.js"
import { LOCATION_OVERRIDE_FLAGS, parseArgs, type OptionSpec } from "../src/crm/parse.js"

const CONTACT_GET_SPECS: readonly OptionSpec[] = [
  { flag: "--contact-id", kind: "id", label: "contact id", required: true },
  { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
  { flag: "--query", kind: "string", label: "search query" },
  { flag: "--date", kind: "date-iso", label: "start date" },
  { flag: "--epoch", kind: "epoch-ms", label: "start time" },
]

const LIMIT_AND_ID_SPECS: readonly OptionSpec[] = [
  { flag: "--contact-id", kind: "id", label: "contact id", required: true },
  { flag: "--limit", kind: "int", min: 1, max: 100, default: 20 },
]

const DATE_AND_ID_SPECS: readonly OptionSpec[] = [
  { flag: "--contact-id", kind: "id", label: "contact id", required: true },
  { flag: "--date", kind: "date-iso", label: "start date" },
]

function rejection(args: string[], specs: readonly OptionSpec[]): { code: string; message: string } {
  try {
    parseArgs(args, specs)
  } catch (error) {
    if (error instanceof CliError) return { code: error.code, message: error.message }
    throw error
  }
  assert.fail("expected CliError")
}

describe("parseArgs", () => {
  it("applies defaults and skips --json", () => {
    const values = parseArgs(["--contact-id", "c-1", "--json"], LIMIT_AND_ID_SPECS)
    assert.deepEqual(values, { "--contact-id": "c-1", "--limit": 20 })
  })

  it("parses int, id, string, date, and epoch values", () => {
    const values = parseArgs(
      ["--contact-id", "c-123", "--limit", "5", "--query", "ada", "--date", "2026-08-01", "--epoch", "1780000000000"],
      CONTACT_GET_SPECS,
    )
    assert.deepEqual(values, {
      "--contact-id": "c-123",
      "--limit": 5,
      "--query": "ada",
      "--date": "2026-08-01",
      "--epoch": 1780000000000,
    })
  })

  it("rejects ints below and above the bounds", () => {
    for (const value of ["0", "101"]) {
      const result = rejection(["--limit", value], CONTACT_GET_SPECS)
      assert.equal(result.code, "invalid_arguments")
      assert.equal(result.message, "--limit must be an integer between 1 and 100")
    }
  })

  it("rejects non-integer limits", () => {
    for (const value of ["1.5", "ten", ""]) {
      const result = rejection(["--limit", value], CONTACT_GET_SPECS)
      assert.equal(result.code, "invalid_arguments")
    }
  })

  it("rejects malformed identifiers", () => {
    for (const value of ["", "two words", "  "]) {
      const result = rejection(["--contact-id", value], CONTACT_GET_SPECS)
      assert.equal(result.code, "invalid_arguments")
      assert.equal(result.message, "--contact-id must be a non-empty identifier")
    }
  })

  it("rejects malformed ISO dates", () => {
    for (const value of ["not-a-date", "2026/08/01", "2026-13-99"]) {
      const result = rejection(["--date", value], CONTACT_GET_SPECS)
      assert.equal(result.code, "invalid_arguments")
      assert.equal(result.message, "--date must be an ISO date (YYYY-MM-DD or full ISO timestamp)")
    }
  })

  it("accepts a full ISO timestamp as a date", () => {
    const values = parseArgs(["--contact-id", "c-1", "--date", "2026-08-01T10:00:00.000Z"], DATE_AND_ID_SPECS)
    assert.equal(values["--date"], "2026-08-01T10:00:00.000Z")
  })

  it("rejects non-integer epoch values", () => {
    const result = rejection(["--epoch", "1.5"], CONTACT_GET_SPECS)
    assert.equal(result.code, "invalid_arguments")
    assert.equal(result.message, "--epoch must be an epoch millisecond integer")
  })

  it("reports a missing required option", () => {
    const result = rejection([], CONTACT_GET_SPECS)
    assert.equal(result.code, "invalid_arguments")
    assert.equal(result.message, "Missing required option: --contact-id")
  })

  it("rejects every location override spelling", () => {
    for (const flag of LOCATION_OVERRIDE_FLAGS) {
      const result = rejection([flag, "other-9"], CONTACT_GET_SPECS)
      assert.equal(result.code, "invalid_arguments")
      assert.match(result.message, /location is fixed by the configured extension/)
    }
  })

  it("rejects unknown flags", () => {
    const result = rejection(["--endpoint", "/contacts/search"], CONTACT_GET_SPECS)
    assert.equal(result.code, "invalid_arguments")
    assert.equal(result.message, "Unknown argument: --endpoint")
  })

  it("rejects a method-selector shaped flag", () => {
    const result = rejection(["--method", "DELETE"], CONTACT_GET_SPECS)
    assert.equal(result.code, "invalid_arguments")
    assert.equal(result.message, "Unknown argument: --method")
  })
})