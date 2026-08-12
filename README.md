# GoHighLevel CLI

A small, first-party read-only CLI for OB1. It wraps HighLevel's official
[`@gohighlevel/api-client`](https://github.com/GoHighLevel/highlevel-api-sdk)
and intentionally exposes no raw request or write surface. The full reviewed
surface is documented in [`docs/crm-read-catalog.md`](docs/crm-read-catalog.md).

## Command surface

All commands output the versioned JSON envelope; `--json` is accepted for
explicit agent calls. Run `gohighlevel --help` for the full list.

```bash
# Contacts
gohighlevel contacts list [--limit 1-100] --json
gohighlevel contacts get --contact-id CONTACT_ID --json
gohighlevel contacts tasks list --contact-id CONTACT_ID --json
gohighlevel contacts tasks get --contact-id CONTACT_ID --task-id TASK_ID --json
gohighlevel contacts appointments list --contact-id CONTACT_ID --json
gohighlevel contacts notes list --contact-id CONTACT_ID --json
gohighlevel contacts notes get --contact-id CONTACT_ID --note-id NOTE_ID --json

# Opportunities
gohighlevel opportunities search [named filters] [--page N] [--limit 1-100] --json
gohighlevel opportunities get --opportunity-id OPPORTUNITY_ID --json
gohighlevel opportunities pipelines list --json
gohighlevel opportunities lost-reasons list [--limit 1-100] --json

# Conversations (read-only; message content is sensitive)
gohighlevel conversations search [--query QUERY] [--contact-id CONTACT_ID] [--limit 1-100] --json
gohighlevel conversations get --conversation-id CONVERSATION_ID --json
gohighlevel conversations messages list --conversation-id CONVERSATION_ID [--last-message-id MESSAGE_ID] [--limit 1-100] --json
gohighlevel conversations custom-subtypes list --json
gohighlevel conversations unsubscription get --contact-id CONTACT_ID [--email EMAIL] --json

# Calendars (bounded time ranges only)
gohighlevel calendars list --json
gohighlevel calendars get --calendar-id CALENDAR_ID --json
gohighlevel calendars groups list --json
gohighlevel calendars events list --start YYYY-MM-DD --end YYYY-MM-DD --json
gohighlevel calendars appointments get --event-id EVENT_ID --json
gohighlevel calendars appointments notes list --appointment-id EVENT_ID [--limit 1-100] [--offset N] --json
gohighlevel calendars free-slots list --calendar-id CALENDAR_ID --start EPOCH_MS --end EPOCH_MS [--timezone IANA] --json
gohighlevel calendars blocked-slots list --start YYYY-MM-DD --end YYYY-MM-DD --json
gohighlevel calendars notifications list --calendar-id CALENDAR_ID [--limit 1-100] --json
gohighlevel calendars notifications get --calendar-id CALENDAR_ID --notification-id NOTIFICATION_ID --json
gohighlevel calendars schedules list --user-id USER_ID [--limit 1-100] --json
gohighlevel calendars schedules get --schedule-id SCHEDULE_ID --json

# Metadata and relationships
gohighlevel metadata users get-by-location --json
gohighlevel metadata users get --user-id USER_ID --json
gohighlevel metadata location get --json
gohighlevel metadata tags list --json
gohighlevel metadata tags get --tag-id TAG_ID --json
gohighlevel metadata custom-fields list --json
gohighlevel metadata custom-fields get --custom-field-id FIELD_ID --json
gohighlevel metadata custom-values list --json
gohighlevel metadata custom-values get --custom-value-id VALUE_ID --json
gohighlevel metadata tasks search [--query QUERY] [--contact-id CONTACT_ID] [--assigned-to USER_ID] [--completed] [--limit 1-100] --json
gohighlevel metadata associations by-record list --record-id RECORD_ID [--limit 1-100] [--offset N] --json
gohighlevel metadata associations keys get --key-name KEY_NAME --json
gohighlevel metadata associations objects get [--object-key OBJECT_KEY] --json
gohighlevel metadata associations get --association-id ASSOCIATION_ID --json
```

Contact listing uses HighLevel's supported `POST /contacts/search` read
operation, not the deprecated `GET /contacts/` endpoint. Command results and
errors are always JSON; `--help` is plain text.

Successful output uses a versioned envelope containing the operation, the
effective request (including the fixed location where the SDK method takes
one), provider-native `data`, and an optional `pagination` section. A
`pagination` section with `hasMore: true` or a `next` cursor/page means the
result is partial; the agent should continue with the documented cursor/page
option when completeness is required.

## Authentication

Create a sub-account Private Integration Token with read scopes for the CRM
domains you use (start with `contacts.readonly`), then configure the token and
its single location:

```bash
export GHL_PRIVATE_INTEGRATION_TOKEN="..."
export GHL_LOCATION_ID="..."
gohighlevel contacts list --limit 1 --json
```

Store credentials in OB1 Settings once the extension wiring exists. Do not put
real tokens in source files, shell history, logs, issues, or chat.

## Read-only boundary

- Only catalogued, reviewed SDK read methods are reachable; see
  `docs/crm-read-catalog.md` for the complete ledger including deferrals.
- The location always comes from `GHL_LOCATION_ID`; callers cannot override it.
- Limits are bounded from 1 to 100 and default to 20; time ranges must be
  explicit and ordered.
- Provider error bodies and request details are never serialized.
- Official SDK logging is disabled so provider diagnostics cannot expose the
  configured token.
- Create, update, delete, send, reply, upload, export, raw request, and
  arbitrary URL operations are absent.

## Development

Requires Node.js 22 or newer.

```bash
npm install
npm test
npm run typecheck
npm pack --dry-run
```

## Distribution

The source is public at
[`deanmikan/gohighlevel-cli`](https://github.com/deanmikan/gohighlevel-cli),
and releases publish `@deanmikan/gohighlevel-cli` to GitHub Packages through a
repository-scoped GitHub Actions token.

OB1 pins the package for its agent and workspace runtimes. A real authenticated
read with a view-only PIT and its fixed Location ID remains the provider
acceptance gate for each implemented CRM domain.