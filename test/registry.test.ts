import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  DOMAINS,
  OPERATIONS,
  findOperation,
  type CatalogOperation,
  type PaginationContract,
} from "../src/crm/registry.js"

const LOCATION_TAKING_METHODS = new Set([
  "searchContactsAdvanced",
  "searchOpportunity",
  "getPipelines",
  "getLostReason",
  "searchConversation",
  "getAllCustomSubtypes",
  "getContactUnsubscriptionStatus",
  "getCalendars",
  "getGroups",
  "getCalendarEvents",
  "getBlockedSlots",
  "fetchCalendarResources",
  "getAllSchedules",
  "getUserByLocation",
  "getLocation",
  "getLocationTags",
  "getTagById",
  "getCustomFields",
  "getCustomField",
  "getCustomValues",
  "getCustomValue",
  "taskSearch",
  "getRelationsByRecordId",
  "getAssociationKeyByKeyName",
  "getAssociationByObjectKeys",
])

const WRITE_SHAPED_NAMES = [
  "contacts create",
  "contacts update",
  "contacts delete",
  "contacts upsert",
  "contacts add-tags",
  "contacts remove-tags",
  "contacts add-followers",
  "contacts remove-followers",
  "contacts add-to-campaign",
  "contacts add-to-workflow",
  "opportunities create",
  "opportunities update",
  "opportunities update-status",
  "opportunities delete",
  "opportunities add-followers",
  "opportunities remove-followers",
  "conversations send",
  "conversations reply",
  "conversations create",
  "conversations update",
  "conversations delete",
  "conversations unsubscribe",
  "conversations upload",
  "conversations export",
  "calendars create",
  "calendars update",
  "calendars delete",
  "calendars edit-appointment",
  "calendars block-slot",
  "metadata create-tag",
  "metadata update-tag",
  "metadata delete-tag",
  "metadata create-custom-field",
  "metadata create-relation",
  "metadata delete-relation",
]

const RAW_REQUEST_SHAPES = [
  ["raw", "get"],
  ["contacts", "raw"],
  ["contacts", "list", "--url", "https://example.com"],
  ["opportunities", "request"],
  ["metadata", "http"],
]

describe("operation registry", () => {
  it("resolves every registered operation by its own command path", () => {
    for (const operation of OPERATIONS) {
      const resolved = findOperation(operation.domain, operation.command)
      assert.ok(resolved, `unresolvable operation ${operation.domain} ${operation.command.join(" ")}`)
      assert.equal(resolved, operation)
    }
  })

  it("keeps command paths unique within each domain", () => {
    for (const domain of DOMAINS) {
      const keys = OPERATIONS.filter((operation) => operation.domain === domain).map((operation) =>
        operation.command.join("/"),
      )
      assert.equal(new Set(keys).size, keys.length, `duplicate command path in domain ${domain}`)
    }
  })

  it("classifies every row completely", () => {
    for (const operation of OPERATIONS) {
      assert.ok(operation.sdkMethod.length > 0, "sdkMethod must be present")
      assert.ok(operation.summary.length > 0, "summary must be present")
      assert.ok(operation.command.length > 0, "command path must be non-empty")
      assert.ok(["general", "personal", "sensitive"].includes(operation.sensitivity))
      assert.ok(
        ["none", "bounded-limit", "cursor", "bounded-range", "limit-offset"].includes(
          operation.pagination.kind,
        ),
      )
    }
  })

  it("marks location-required rows only for SDK methods that accept the location", () => {
    const wrong = OPERATIONS.filter(
      (operation) =>
        operation.locationRequired && !LOCATION_TAKING_METHODS.has(operation.sdkMethod),
    )
    assert.deepEqual(
      wrong.map((operation) => operation.sdkMethod),
      [],
      "location-required row whose SDK method cannot take a location",
    )
    const missing = OPERATIONS.filter(
      (operation) =>
        !operation.locationRequired && LOCATION_TAKING_METHODS.has(operation.sdkMethod),
    )
    assert.deepEqual(
      missing.map((operation) => operation.sdkMethod),
      [],
      "location-taking SDK method registered without the location requirement",
    )
  })

  it("keeps bounded limits within 1..100", () => {
    for (const operation of OPERATIONS) {
      const pagination = operation.pagination
      const bound = boundedLimit(pagination)
      if (bound) {
        assert.ok(bound.default >= 1, "default below 1")
        assert.ok(bound.max <= 100, "max above 100")
        assert.ok(bound.default <= bound.max, "default above max")
      }
      if (pagination.kind === "limit-offset") {
        assert.ok(pagination.max <= 100, "limit-offset max above 100")
      }
    }
  })

  it("rejects write-shaped and raw-request command paths", () => {
    for (const name of WRITE_SHAPED_NAMES) {
      const [domain, ...command] = name.split(" ")
      assert.equal(findOperation(domain ?? "", command), undefined, `write-shaped command resolved: ${name}`)
    }
    for (const [domain, ...command] of RAW_REQUEST_SHAPES) {
      assert.equal(findOperation(domain ?? "", command), undefined, `raw request shape resolved`)
    }
  })

  it("rejects unknown domains and unknown subcommands", () => {
    assert.equal(findOperation("agency", ["list"]), undefined)
    assert.equal(findOperation("contacts", ["explode"]), undefined)
    assert.equal(findOperation("metadata", ["users", "search"]), undefined)
  })

  it("keeps sdk-gap message reads out of the dispatch surface", () => {
    // getMessage/getEmailById cannot carry their id through the typed SDK.
    assert.equal(findOperation("conversations", ["messages", "get"]), undefined)
    assert.equal(findOperation("conversations", ["messages", "email", "get"]), undefined)
    assert.equal(findOperation("conversations", ["messages", "email-by-id"]), undefined)
  })

  it("keeps auth-gap agency user search out of the dispatch surface", () => {
    // searchUsers/filterUsersByEmail require companyId (agency scope).
    assert.equal(findOperation("metadata", ["users", "search"]), undefined)
    assert.equal(findOperation("metadata", ["users", "filter-by-email"]), undefined)
    assert.equal(findOperation("metadata", ["locations", "search"]), undefined)
  })
})

function boundedLimit(pagination: PaginationContract): { default: number; max: number } | null {
  return pagination.kind === "bounded-limit" ? pagination : null
}