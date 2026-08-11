# GoHighLevel CLI

A small, first-party read-only CLI for OB1. It wraps HighLevel's official
[`@gohighlevel/api-client`](https://github.com/GoHighLevel/highlevel-api-sdk)
and intentionally exposes no raw request or write surface.

## Current command

```bash
gohighlevel contacts list [--limit 1-100] [--json]
```

The command uses HighLevel's supported `POST /contacts/search` read operation,
not the deprecated `GET /contacts/` endpoint. Command results and errors are
always JSON; `--help` is plain text. The `--json` flag is accepted so agent
calls can state the expected format explicitly.

Successful output uses a versioned CLI envelope containing the effective
location and requested limit. The nested `data` value is the official SDK
response and is not yet a normalized contact schema.

## Authentication

Create a sub-account Private Integration Token with the `contacts.readonly`
scope, then configure the token and its single location:

```bash
export GHL_PRIVATE_INTEGRATION_TOKEN="..."
export GHL_LOCATION_ID="..."
gohighlevel contacts list --limit 1 --json
```

Store credentials in OB1 Settings once the extension wiring exists. Do not put
real tokens in source files, shell history, logs, issues, or chat.

## Read-only boundary

- Only the reviewed `contacts.searchContactsAdvanced` SDK method is reachable.
- The location always comes from `GHL_LOCATION_ID`; callers cannot override it.
- Limits are bounded from 1 to 100 and default to 20.
- Provider error bodies and request details are never serialized.
- Official SDK logging is disabled so provider diagnostics cannot expose the
  configured token.
- Create, update, delete, raw request, and arbitrary URL operations are absent.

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
read with a view-only PIT and its fixed Location ID is the remaining provider
acceptance gate for this walking skeleton.
