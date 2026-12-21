```typescript
// App scope: x_acme_hd
import { ChoiceSet, ConditionsColumn, Record, ReferenceColumn, Table, TableNameColumn } from '@servicenow/sdk/core'

// SDK v4.15.0+: a dynamic default fills a field's initial value from a sys_filter_option_dynamic record.
// `available_for_default: true` lists the record in the dictionary form's dynamic-default picker.
export const currentUserDefault = Record({
    $id: Now.ID['x_acme_hd_current_user_default'],
    table: 'sys_filter_option_dynamic',
    data: {
        label: 'Current user (Help Desk)',
        script: 'gs.getUserID()',
        table: 'sys_user',
        active: true,
        available_for_default: true,
    },
})

export const x_acme_hd_ticket = Table({
    name: 'x_acme_hd_ticket',
    label: 'Help Desk Ticket',
    extends: 'task',
    schema: {
        // Both properties are needed. With a Record and no `default`, the build writes
        // default_value 'javascript:gs.getUserID()' and dynamic_default_value = the record's sys_id.
        requested_for: ReferenceColumn({
            label: 'Requested for',
            referenceTable: 'sys_user',
            useDynamicDefault: true,
            dynamicDefault: currentUserDefault,
        }),
        // Read-only reference that keeps its (i) icon, so users can still open the user record
        approved_by: ReferenceColumn({
            label: 'Approved by',
            referenceTable: 'sys_user',
            readOnly: true,
            attributes: { readonly_clickthrough: true },
        }),
        // A conditions field takes its table from a table-name field. Since SDK v4.15.0 `dependent` also writes
        // dependent_on_field and use_dependent_field=true.
        filter_table: TableNameColumn({ label: 'Filter table' }),
        match_filter: ConditionsColumn({ label: 'Match filter', dependent: 'filter_table' }),
    },
})

// `priority` is inherited from task, not defined in this project, so its choices go through ChoiceSet on the
// app's own table (a scoped app cannot target `task` itself). Do not write Record({ table: 'sys_choice' })
// rows for it: without a matching ChoiceSet that is a build error as of SDK v4.15.0.
ChoiceSet({
    table: 'x_acme_hd_ticket',
    field: 'priority',
    choices: {
        1: { label: '1 - Critical', sequence: 1 },
        2: { label: '2 - High', sequence: 2 },
        3: { label: '3 - Moderate', sequence: 3 },
        4: { label: '4 - Low', sequence: 4 },
    },
})
```
