# **Context**: Custom Action spec: Used to create a reusable custom action that encapsulates a sequence of OOB steps with typed inputs and outputs (`sys_hub_action_type_definition`). Custom actions are invoked from inside a Flow or Subflow via `wfa.action()`.

```typescript
// Creates a new reusable Custom Action (`sys_hub_action_type_definition`)
// Imports differ from most Fluent APIs — Action lives in `@servicenow/sdk/automation`.
import { Action, wfa, actionStep } from '@servicenow/sdk/automation'
import { StringColumn, BooleanColumn, IntegerColumn, ReferenceColumn, DecimalColumn, FloatColumn, DateTimeColumn } from '@servicenow/sdk/core'
// For complex input/output types (FlowObject, FlowArray):
// import { FlowObject, FlowArray } from '@servicenow/sdk/automation'

Action(
  {
    $id: '',                  // string | number | ExplicitKey<string>, mandatory
    name: '',                 // string, mandatory — display name of the action
    internalName: '',         // string, optional — snake_case internal_name; derived from `name` if omitted
    annotation: '',           // string, optional — default annotation when the action is used in a flow
    description: '',          // string, optional — human-readable description
    category: '',             // string, optional — category for grouping in flow designer
    access: 'public',         // 'public' | 'package_private', optional (default 'public') — cross-scope visibility.
      // CORRECTION: the scope-private value is 'package_private'; 'private' (shown here before) is a TS2322 error
    protectionPolicy: '',     // 'read' | '', optional (SDK v4.7.0+) — if 'read', the action body is read-protected in the runtime (default: '')
    inputs: {                 // Record<string, Column>, MANDATORY — typed input definitions; pass {} for none.
      // CORRECTION: omitting `inputs` or `outputs` is a TS2345 error (this spec said optional before)
      // e.g. incidentRef: ReferenceColumn({ label: 'Incident', referenceTable: 'incident', mandatory: true }),
      // e.g. reason: StringColumn({ label: 'Reason', mandatory: true }),
      // (SDK v4.15.0 build fix) a ListColumn input/output now writes its referenceTable (reference=<table>)
    },
    outputs: {                // Record<string, Column>, MANDATORY — typed output definitions; pass {} for none
      // e.g. success: BooleanColumn({ label: 'Success' }),
    },
    // ── PUBLISH STATE — TRANSFORM-GENERATED (SDK v4.15.0+). NEVER hand-write these on an action you author. ──
    //   status?: 'draft' | 'published'  — stored in the record's `state` field (the DSL calls it `status`)
    //   masterSnapshot?: string          — snapshot sys_id. Declared before 4.15.0 but IGNORED by those builds
    //                                      (and never emitted by their transform); 4.15.0 builds it
    // Build-verified result on sys_hub_action_type_definition:
    //   no masterSnapshot                       → active=false, state=draft; `status` is IGNORED
    //   masterSnapshot + status: 'published'    → active=true, state=published
    //   masterSnapshot, status omitted/'draft'  → active=true, state=draft
    //   With a masterSnapshot the build also writes the snapshot record (sys_id = masterSnapshot) from the current
    //   source (master=true, active=false, state=draft) and points master_snapshot/latest_snapshot at it.
    // To edit a transformed published action: remove `status` (or set 'draft'), keep `masterSnapshot` as emitted,
    // then re-publish it on the instance. There is NO `active` property on Action() (TS2353; Flow() only).
  },
  (params) => {
    // Action body — sequential `wfa.actionStep()` calls. No flow logic and no nested custom actions.
    // wfa.actionStep()'s first argument must be a built-in step: actionStep.<key>, or the step's DISPLAY name as a
    // string ('Log' builds; the key string 'log' is "Unknown built-in step type").
    // Passing another Action() is a build error (TS213 + TS2769), and so is a step sys_id or a non-built-in name
    // ("Unknown built-in step type"). CORRECTION (docs, SDK v4.15.0): the "sys_id fallback" the 4.14.x docs
    // described never built — the same error existed in 4.14.3; the docs now say there is no fallback.
    // Each step's return value can be passed to downstream steps via `wfa.dataPill()`.
    // params.inputs is typed from the inputs config above.

    // Example: invoke an OOB step
    // wfa.actionStep(
    //   actionStep.updateRecord,
    //   { $id: Now.ID['step1'], label: 'Update priority' },
    //   { table: 'incident', record: wfa.dataPill(params.inputs.incidentRef, 'reference'), values: TemplateValue({ priority: '1' }) }
    // )
  }
): Action // returns an Action object that can be invoked via wfa.action() inside Flow/Subflow bodies
```

## Available OOB steps (via `actionStep.*`)

| Key | Purpose |
|-----|---------|
| `askForApproval` | Pause until approved/rejected/cancelled |
| `createRecord` | Create a record on any table (use `TemplateValue()` for fields) |
| `createTask` | Create a task on any task table |
| `createOrUpdateRecord` | Upsert a record |
| `createRecordForRemoteTable` | Create record on an IntegrationHub virtual table |
| `deleteRecord` / `deleteMultipleRecords` | Delete one or many records |
| `email` / `notification` / `sms` | Send communications |
| `fireEvent` | Fire a system event with parameters |
| `log` | Log info/warn/error |
| `lookUpRecord` / `lookUpRecords` | Look up records |
| `script` | Execute a server-side script |
| `updateRecord` / `updateMultipleRecords` | Update records |
| `waitForCondition` / `waitForEmailReply` / `waitForMessage` | Pause |
| `collectActivityContext` / `createAppFromPayload` / `getLatestResponseTextFromEmail` | Specialized |

## Column types for `inputs`/`outputs`

From `@servicenow/sdk/core`: `StringColumn`, `IntegerColumn`, `BooleanColumn`, `ReferenceColumn`, `DecimalColumn`, `FloatColumn`, `DateTimeColumn`.

From `@servicenow/sdk/automation`: `FlowObject` (nested typed object), `FlowArray` (array of typed elements).

## Dependent-field resolution (SDK v4.11.0+)

The object returned by `Action()` now carries a `rawInputs` member alongside the existing
`rawOutputs` — `Action<I, O, RawI, RawO>` where it used to be `Action<I, O, RawO>`. Both are
**inference machinery, not authored properties**: never write `rawInputs` in an `Action()` config.

What it changes for authors is that `wfa.action(...)` call sites can now type-check an input against
the table chosen by a *sibling* input, the same way outputs already resolved. Concretely, a
`table_name`-dependent `record` input rejects a data pill from the wrong table — passing an
`incident` record pill to an action whose `table_name` is `sys_user` is now a compile error instead
of a runtime surprise.

The release note's related item — "Allowed `Decimal` values inside `FlowObject`/`FlowArray`
structures" — is **not** an authoring-surface change: `FlowTypes.d.ts` (which defines
`FlowValueType`, `FlowObjectType` and `FlowArrayType`) and `db/types/Decimal.d.ts` are both
byte-identical to v4.10.1. `Decimal` already reached these structures through the `Column` arm of
`FlowValueType`; the fix is in the build/transform pipeline, so nothing changes in how you declare
them.
