# UiPolicy API example: view-specific UI policy (global: false + view as a sys_ui_view Record, written as the view name since SDK v4.15.0)
```typescript
import { Record, UiPolicy } from '@servicenow/sdk/core'

// The view the policy is limited to. sys_ui_policy.view is matched against the form's view NAME, so the build writes
// this Record as 'incident_triage' (SDK v4.15.0+). A plain name string works the same; a sys_id string is a build warning.
export const triageView = Record({
    $id: Now.ID['incident_triage_view'],
    table: 'sys_ui_view',
    data: {
        name: 'incident_triage',
        title: 'Incident Triage',
    },
})

// table + shortDescription identify the policy: keep both stable once installed (changing either creates a new record).
export const triageCriticalPolicy = UiPolicy({
    $id: Now.ID['incident_triage_critical_policy'],
    table: 'incident',
    shortDescription: 'Triage view: require assignment group for critical incidents',
    global: false, // default true = every view; false + view = only this view
    view: triageView,
    conditions: 'priority=1',
    // onLoad and reverseIfFalse default to true
    actions: [
        { field: 'assignment_group', mandatory: true },
        { field: 'urgency', readOnly: true },
    ],
})
```
