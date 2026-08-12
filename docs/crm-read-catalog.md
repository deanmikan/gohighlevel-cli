# GoHighLevel CRM read catalog

Single source of truth for which CRM reads this CLI may expose and why every adjacent
API method is excluded. Method names and signatures were verified against the pinned
official SDK `@gohighlevel/api-client@3.0.0` on 2026-08-12. Re-verify any row if the
dependency version changes.

## Classification rules

Every candidate row has exactly one status:

- `implemented` — official SDK method, PIT/location behavior, response shape,
  pagination, and tests verified.
- `verified-deferred` — official method exists but is intentionally excluded for
  payload, authorization, size, deprecation, or scope reasons.
- `sdk-gap` — official docs describe the capability but the pinned SDK has no suitable
  typed method; deferred until the SDK catches up or the dependency is upgraded.
- `auth-gap` — the method requires OAuth, agency access, or another authorization
  channel this extension does not provide.
- `write-excluded` — the method mutates state or causes an outbound action, even if
  technically callable with the credential.

Writes, raw requests, agency/multi-location methods, and unreviewed SDK methods must
never be dispatchable through normal command parsing.

## Auth channel

The SDK's `getTokenForSecurity` resolves `privateIntegrationToken` as Priority 1 for
every security requirement, including methods that declare `Location-Access`. One PIT
therefore drives every domain in this catalog. Server-side acceptance per endpoint is
still provider-dependent: a 401/403 on a new domain means the token's scope (created
with `contacts.readonly`) may need an additional read scope. Record that as
per-operation authorization evidence; never weaken the read-only boundary.

## Contacts — `contacts` service

Location scope for contact reads comes from the bearer PIT; only `searchContactsAdvanced`
takes a location in its body.

| CLI read surface | SDK method | Request | Status | Notes |
|---|---|---|---|---|
| `contacts list`/`contacts search` | `searchContactsAdvanced` | POST body `{ locationId, pageLimit, ... }` | `implemented` | Existing path. Typed `SearchBodyV2DTO` is empty `{}` in 3.0.0 — the adapter interface is the enforced type boundary. |
| `contacts get` | `getContact` | `{ contactId }` | `implemented` | |
| `contacts tasks list` | `getAllTasks` | `{ contactId }` | `implemented` | |
| `contacts tasks get` | `getTask` | `{ contactId, taskId }` | `implemented` | |
| `contacts appointments list` | `getAppointmentsForContact` | `{ contactId }` | `implemented` | |
| `contacts notes list` | `getAllNotes` | `{ contactId }` | `implemented` | |
| `contacts notes get` | `getNote` | `{ contactId, id }` | `implemented` | |
| — duplicate lookup | `getDuplicateContact` | `{ duplicateOf, locationId }` | `verified-deferred` | Requires an authorization/deprecation check before inclusion; not part of this increment. |
| — legacy list | `getContacts` | `{ locationId, ... }` | `verified-deferred` | Deprecated `GET /contacts/`; superseded by advanced search. |

Write-excluded (never reachable): `createContact`, `updateContact`, `deleteContact`,
`upsertContact`, `createTask`, `updateTask`, `deleteTask`, `updateTaskCompleted`,
`createNote`, `updateNote`, `deleteNote`, `addTags`, `removeTags`,
`addFollowersContact`, `removeFollowersContact`, `addContactToCampaign`,
`removeContactFromCampaign`, `removeContactFromEveryCampaign`,
`addContactToWorkflow`, `deleteContactFromWorkflow`, `createAssociation`,
`getContactsByBusinessId` (business context).

## Opportunities — `opportunities` service

| CLI read surface | SDK method | Request | Status | Notes |
|---|---|---|---|---|
| `opportunities search` | `searchOpportunity` | GET `{ locationId, query?, pipelineId?, pipelineStageId?, contactId?, status?, assignedTo?, ... }` | `implemented` | Named filters only; pagination via `startAfter`/`startAfterDate` cursors. |
| `opportunities advanced-search` | `searchOpportunitiesAdvanced` | POST body `{ locationId, query, limit, page, searchAfter, additionalDetails }` | `implemented` | All body fields required; pagination is `page` + `searchAfter`. Choose either as the single `search` path in U3; do not expose both under one name. |
| `opportunities get` | `getOpportunity` | `{ id }` | `implemented` | |
| `opportunities pipelines list` | `getPipelines` | `{ locationId }` | `implemented` | |
| `opportunities lost-reasons list` | `getLostReason` | `{ locationId, skip?, limit?, query?, name?, getCount? }` | `implemented` | List endpoint despite the singular method name. |

Write-excluded: `createOpportunity`, `updateOpportunity`, `updateOpportunityStatus`,
`deleteOpportunity`, `upsertOpportunity`, `addFollowersOpportunity`,
`removeFollowersOpportunity`. SDK quirk: generated `deleted` helper is a query filter
and `getCount` is a count read — neither is a mutation.

## Conversations — `conversations` service

Message content is sensitive. Never log message bodies, recording URLs, transcription
text, or raw provider errors.

| CLI read surface | SDK method | Request | Status | Notes |
|---|---|---|---|---|
| `conversations search` | `searchConversation` | `{ locationId, query?, contactId?, assignedTo?, limit?, sort?, ... }` | `implemented` | Keep filters named; do not surface the `startAfterDate?: any` field. |
| `conversations get` | `getConversation` | `{ conversationId }` | `implemented` | |
| `conversations messages list` | `getMessages` | `{ conversationId, lastMessageId?, limit?, type? }` | `implemented` | Bounded per page; never auto-fan-out. |
| `conversations custom-subtypes list` | `getAllCustomSubtypes` | `{ locationId }` | `implemented` | |
| `conversations unsubscription get` | `getContactUnsubscriptionStatus` | `{ locationId, contactId, email? }` | `implemented` | |
| — message get | `getMessage` | — | `sdk-gap` | Builds `/conversations/messages/{id}` with no wired path parameter; only reachable via a raw URL override. |
| — email get | `getEmailById` | — | `sdk-gap` | Same generation gap on `/conversations/messages/email/{id}`. |

Write-excluded: `sendANewMessage`, `addAnInboundMessage`, `addAnOutboundMessage`,
`createConversation`, `updateConversation`, `deleteConversation`, `createCustomSubtype`,
`updateCustomSubtype`, `userSubscriptionChange`, `cancelScheduledMessage`,
`cancelScheduledEmailMessage`, `uploadFileAttachments`, `initiateFileUpload`,
`completeFileUpload`, `updateMessageStatus`, `addMessageAttachments`,
`liveChatAgentTyping`, `sendReviewReply`.

Deferred (payload/PII decision required, not part of this increment):
`exportMessagesByLocation` (export), `getMessageRecording`,
`getMessageTranscription`, `downloadMessageTranscription`.

## Calendars — `calendars` service

All event/slot reads require explicit bounded time ranges; never query an unbounded
range. Preserve provider timezone/availability fields; never infer appointment
mutation from a read.

| CLI read surface | SDK method | Request | Status | Notes |
|---|---|---|---|---|
| `calendars list` | `getCalendars` | `{ locationId, groupId? }` | `implemented` | |
| `calendars get` | `getCalendar` | `{ calendarId }` | `implemented` | |
| `calendars groups list` | `getGroups` | `{ locationId }` | `implemented` | |
| `calendars events list` | `getCalendarEvents` | `{ locationId, startTime, endTime, userId?, calendarId?, groupId? }` | `implemented` | `startTime`/`endTime` required (ISO strings). |
| `calendars appointments get` | `getAppointment` | `{ eventId }` | `implemented` | |
| `calendars appointments notes list` | `getAppointmentNotes` | `{ appointmentId, limit, offset }` | `implemented` | `limit`/`offset` required. |
| `calendars free-slots list` | `getSlots` | `{ calendarId, startDate, endDate, timezone?, userId?, userIds? }` | `implemented` | `startDate`/`endDate` are epoch numbers — validate integer ms plus optional `timezone`. |
| `calendars blocked-slots list` | `getBlockedSlots` | `{ locationId, startTime, endTime, userId?, calendarId?, groupId? }` | `implemented` | |
| `calendars resources list` | `fetchCalendarResources` | `{ resourceType, locationId, limit, skip }` | `verified-deferred` | Official docs mark this endpoint deprecated and do not enumerate `resourceType` values; without a verified allowlist the free-string path param is not acceptable CLI input. Defer to a later increment. |
| `calendars resources get` | `getCalendarResource` | `{ resourceType, id }` | `verified-deferred` | Same deprecation/allowlist reason as the list command. |
| `calendars notifications list` | `getEventNotification` | `{ calendarId, isActive?, limit?, skip? }` | `implemented` | |
| `calendars notifications get` | `findEventNotification` | `{ calendarId, notificationId }` | `implemented` | |
| `calendars schedules list` | `getAllSchedules` | `{ locationId, userId, calendarId?, skip?, limit? }` | `implemented` | `userId` required — document the user-read dependency. |
| `calendars schedules get` | `getScheduleById` | `{ id }` | `implemented` | |

Write-excluded: `createCalendar`, `updateCalendar`, `deleteCalendar`,
`createCalendarGroup`, `editGroup`, `deleteGroup`, `disableGroup`,
`validateGroupsSlug`, `createAppointment`, `editAppointment`, `deleteEvent`,
`createAppointmentNote`, `updateAppointmentNote`, `deleteAppointmentNote`,
`createBlockSlot`, `editBlockSlot`, `createCalendarResource`,
`updateCalendarResource`, `deleteCalendarResource`, `createEventNotification`,
`updateEventNotification`, `deleteEventNotification`, `createSchedule`,
`updateSchedule`, `deleteSchedule`, `addCalendarToSchedule`,
`removeCalendarFromSchedule`. SDK quirk: generated `deleted` helper is a query filter.

## Metadata and relationships — `users`, `locations`, `custom-fields`, `associations` services

The location ID in every request must equal the configured environment value. The
adapter compares the location parameter against the configured value before building
the request; callers can never supply a location.

| CLI read surface | SDK method | Request | Status | Notes |
|---|---|---|---|---|
| `metadata users get-by-location` | `getUserByLocation` | `{ locationId }` | `implemented` | The users read for this extension. |
| `metadata users get` | `getUser` | `{ userId }` | `implemented` | Do not pass a `preferredTokenType`; stay on the PIT channel. |
| `metadata location get` | `getLocation` | `{ locationId }` | `implemented` | Locked to configured location. |
| `metadata tags list` | `getLocationTags` | `{ locationId }` | `implemented` | |
| `metadata tags get` | `getTagById` | `{ locationId, tagId }` | `implemented` | |
| `metadata custom-fields list` | `getCustomFields` | `{ locationId, model? }` | `implemented` | |
| `metadata custom-fields get` | `getCustomField` | `{ locationId, id }` | `implemented` | |
| `metadata custom-values list` | `getCustomValues` | `{ locationId }` | `implemented` | |
| `metadata custom-values get` | `getCustomValue` | `{ locationId, id }` | `implemented` | |
| `metadata tasks search` | `taskSearch` | `{ locationId }` + POST body | `implemented` | |
| `metadata associations by-record list` | `getRelationsByRecordId` | `{ recordId, locationId, skip, limit }` | `implemented` | `skip`/`limit` required. |
| `metadata associations keys get` | `getAssociationKeyByKeyName` | `{ keyName, locationId }` | `implemented` | |
| `metadata associations objects get` | `getAssociationByObjectKeys` | `{ objectKey?, locationId? }` | `implemented` | Inject configured location. |
| `metadata associations get` | `getAssociationByID` | `{ associationId }` | `implemented` | |
| — users search | `searchUsers` | `{ companyId, ... }` | `auth-gap` | Requires `companyId` — agency scope, not available with PIT. |
| — users filter-by-email | `filterUsersByEmail` | body `{ companyId, emails, ... }` | `auth-gap` | Same agency-scope blocker. |
| — recurring task get | `getRecurringTaskById` | `{ locationId, taskId }` | `verified-deferred` | Read exists; associated recurring-task surface deferred to a later increment. |
| — template read | `gETAllOrEmailSmsTemplates` | `{ locationId }` | `verified-deferred` | Generation-variant method name (odd casing); template surface deferred. |
| — timezones | `getTimezones` | — | `verified-deferred` | Long-tail; add only if a calendar command needs it. |

Write-excluded: `putLocation`, `deleteLocation`, `deleteTwilioAccount`, `createTag`,
`updateTag`, `deleteTag`, `createRecurringTask`, `updateRecurringTask`,
`deleteRecurringTask`, `createCustomField`, `updateCustomField`, `deleteCustomField`,
`createCustomValue`, `updateCustomValue`, `deleteCustomValue`,
`uploadFileCustomFields`, `createCustomFieldFolder`, `updateCustomFieldFolder`,
`deleteCustomFieldFolder`, `createRelation`, `deleteRelation`, `updateAssociation`,
`deleteAssociation`, `createAssociation`, `createLocation`,
`dELETEAnEmailSmsTemplate`.

Additional read candidate found during verification: `findAssociations` (associations
service) — add a catalog row and command only if a call-site needs it.

## Dispatched commands (U3–U6 will implement these)

Commands listed as `implemented` above are the only command surface planned for this
increment, grouped by domain:

- `contacts list|search`, `contacts get`, `contacts tasks list|get`,
  `contacts appointments list`, `contacts notes list|get`
- `opportunities search`, `opportunities get`, `opportunities pipelines list`,
  `opportunities lost-reasons list`
- `conversations search`, `conversations get`, `conversations messages list`,
  `conversations custom-subtypes list`, `conversations unsubscription get`
- `calendars list|get`, `calendars groups list`, `calendars events list`,
  `calendars appointments get`, `calendars appointments notes list`,
  `calendars free-slots list`, `calendars blocked-slots list`,
  `calendars notifications list|get`, `calendars schedules list|get`
- `metadata users get-by-location|get`, `metadata location get`,
  `metadata tags list|get`, `metadata custom-fields list|get`,
  `metadata custom-values list|get`, `metadata tasks search`,
  `metadata associations by-record list|keys get|objects get|get`

Out of scope for every command: writes, raw HTTP, arbitrary URLs, location overrides,
exports, and large/binary reads.
