# **Context:** Form API spec: Used to create a Form (`sys_ui_form`) for a ServiceNow table, defining which sections, layout blocks, and fields to display. As of SDK v4.6.0, the declarative `Form()` API is the **primary, publicly supported** approach. The `Record`-based approach remains available as a fallback.

## `Form()` API (primary — publicly exported in SDK v4.6.0)

The `Form()` function creates all necessary ServiceNow records (`sys_ui_form`, `sys_ui_form_section`, `sys_ui_section`, `sys_ui_element`, `sys_ui_annotation`) from a single declarative configuration. Imported from `@servicenow/sdk/core`.

```typescript
import { Form, default_view } from '@servicenow/sdk/core'

// ─── Predefined Constants ───

// AnnotationType — predefined annotation styling type keys (resolve to sys_ui_annotation_type sys_ids)
// Use as annotationType value in AnnotationElement. Values shown as '' here are placeholder
// sys_ids; the SDK resolves the keys to the actual sys_id at build time.
const AnnotationType = {
    Info_Box_Blue: '',         // string — sys_ui_annotation_type sys_id
    Info_Box_Red: '',          // string — sys_ui_annotation_type sys_id
    Line_Separator: '',        // string — sys_ui_annotation_type sys_id
    Plain_Text: '',            // string — sys_ui_annotation_type sys_id
    Section_Details: '',       // string — sys_ui_annotation_type sys_id
    Section_Plain_Text: '',    // string — sys_ui_annotation_type sys_id
    Section_Separator: '',     // string — sys_ui_annotation_type sys_id
    Text: '',                  // string — sys_ui_annotation_type sys_id
}

// Formatter — predefined formatter reference keys (resolve to sys_ui_formatter sys_ids)
// Use as formatterRef value in FormatterElement.
const Formatter = {
    Activities_Filtered: '',   // string — sys_ui_formatter sys_id
    Attached_Knowledge: '',    // string — sys_ui_formatter sys_id
}

// ─── Form Element Types ───

// TableFieldElement — a standard table column field
type TableFieldElement = {
    field: string,      // mandatory — column name from the table schema (e.g., 'number', 'short_description', 'assigned_to')
    type: 'table_field' // mandatory — must be 'table_field'
}

// AnnotationElement — displays informational text on the form
type AnnotationElement = {
    type: 'annotation',          // mandatory — must be 'annotation'
    annotationId: Now.ID['key'], // mandatory — reference to a sys_ui_annotation record ID
    text: string,                // mandatory — annotation text content
    isPlainText?: boolean,       // optional — true for plain text (default), false for HTML
    annotationType?: string,     // optional — AnnotationType key (e.g., 'Info_Box_Blue'), sys_ui_annotation_type sys_id, or Record<'sys_ui_annotation_type'>
}

// FormatterElement — displays special UI components (e.g., activity streams)
type FormatterElement = {
    type: 'formatter',           // mandatory — must be 'formatter'
    formatterRef: string,        // mandatory — Formatter key (e.g., 'Activities_Filtered'), sys_id, or Record<'sys_ui_formatter'>
    formatterName?: string,      // optional — the macro FILE NAME (e.g. 'activity.xml'). Derived when omitted: from a predefined
                                 // Formatter.* key, or from a project Record<'sys_ui_formatter'>'s `formatter` field. REQUIRED only when
                                 // formatterRef is the sys_id of a formatter not predefined in Formatter. If set it OVERRIDES the record's
                                 // `formatter` field with no diagnostic, so keep the two identical. Neither value is ever scope-prefixed
}

// CUSTOM FORMATTER MACRO (UiMacro, SDK v4.14.0+) — when no built-in formatter fits:
//   1. UiMacro({ $id, name: 'status_badge', xml }) — see the ui-macro spec. Formatter output is inserted inside a platform
//      <table>, so the macro must emit <tr><td colspan="2">...</td></tr>, never a top-level <div>.
//   2. Record({ table: 'sys_ui_formatter', data: { name: 'Status Badge', type: 'formatter', formatter: '<file name>', table: 'incident', active: true } })
//   3. { type: 'formatter', formatterRef: <that record> } in the Form (formatterName is derived from the record's `formatter`).
// The platform resolves the macro by EXACT match on its invocation key: in an app scope use the SCOPED file name
// 'x_myapp_status_badge.xml' (the macro's scoped_name + '.xml'); in global, and for every OOB macro, the unprefixed
// 'status_badge.xml'. The Form plugin copies the value as given with no prefixing, and an unprefixed name in a scoped
// app builds cleanly but silently renders nothing.

// ListElement — related list element (one-to-many, many-to-many, or custom relationship)
// Implicit list (12M or M2M):
type ImplicitListElement = {
    type: 'list',                // mandatory — must be 'list'
    listType: '12M' | 'M2M',    // mandatory — '12M' for one-to-many, 'M2M' for many-to-many
    listRef: string,             // mandatory — dot-notation: '<table_name>.<column_name>' (e.g., 'task_sla.task' for 12M, 'm2m_task_project.task_ref' for M2M)
}
// Custom relationship list:
type CustomListElement = {
    type: 'list',                // mandatory — must be 'list'
    listType: 'custom',          // mandatory — must be 'custom'
    listRef: string,             // mandatory — sys_relationship sys_id or Record<'sys_relationship'>
}

// FormElement — union of all element types
type FormElement = TableFieldElement | AnnotationElement | FormatterElement | ImplicitListElement | CustomListElement

// ─── Layout Blocks ───

// OneColumnLayout — all elements stacked vertically in a single column
type OneColumnLayout = {
    layout: 'one-column',        // mandatory — must be 'one-column'
    elements: FormElement[],     // mandatory — array of elements in the column
}

// TwoColumnLayout — elements split into left and right columns
// Maps to .begin_split / .split / .end_split element records in ServiceNow
type TwoColumnLayout = {
    layout: 'two-column',        // mandatory — must be 'two-column'
    leftElements: FormElement[], // mandatory — elements in the left column
    rightElements: FormElement[], // mandatory — elements in the right column
}

type LayoutBlock = OneColumnLayout | TwoColumnLayout

// ─── FormSection ───

type FormSection = {
    caption: string,             // mandatory — section header text (must be non-empty)
    header?: boolean,            // optional — whether to render as a header section
    title?: boolean,             // optional — display title for the section (maps to sys_ui_section title, max 40 chars)
    content: LayoutBlock[],      // mandatory — array of layout blocks defining column structure and elements
}

// ─── Form Configuration ───

Form({
    table: '',                   // string (TableName), mandatory — the ServiceNow table (e.g., 'incident', 'sn_my_app_my_table')
    view: '',                    // string | Record<'sys_ui_view'>, mandatory — view name or reference. Use `default_view` for the default view
    user: '',                    // string | Record<'sys_user'>, optional — personalize the form for a specific user
    roles: [],                   // (string | Role)[], optional — role names or Role objects that can access this form
    sections: [                  // FormSection[], mandatory — at least one section required
        {
            caption: '',
            content: [
                {
                    layout: 'two-column',
                    leftElements: [
                        { field: 'number', type: 'table_field' },
                    ],
                    rightElements: [
                        { field: 'state', type: 'table_field' },
                    ],
                },
                {
                    layout: 'one-column',
                    elements: [
                        { field: 'short_description', type: 'table_field' },
                    ],
                },
            ],
        },
    ],
    $meta: {                     // object, optional — FUNCTIONAL AS OF SDK v4.10.1. `Form` gained the metadata
                                 // mixin in 4.10.1; on earlier releases writing `$meta` compiled but did nothing.
        installMethod: 'once',   // 'first install' | 'demo' | 'once', optional — maps the generated form records to an
                                 // output folder that loads only in specific circumstances:
                                 //   'first install' → 'unload'      (loaded only when the plugin is first registered)
                                 //   'demo'          → 'unload.demo' (loaded only when demo data is loaded) — not for a form:
                                 //                     demo data is only for rows of tables that do not extend
                                 //                     sys_metadata (demo-data-guide, SDK v4.14.2)
                                 //   'once'          → 'apply_once'  (applied only once)
        // `useEsLatest` is also part of the shared $meta shape, but it only affects server-side script fields.
        // A Form has no script field, so it is not meaningful here — set `installMethod` only.
    },
}): Form
```

## Fallback: `Record`-based approach

The `Record` plugin can still be used as a lower-level fallback when `Form()` does not cover a specific case. This approach requires manually creating individual records for `sys_ui_form`, `sys_ui_section`, `sys_ui_form_section`, `sys_ui_element`, and `sys_ui_view`. Prefer `Form()` for new development.

```typescript
import { Record } from '@servicenow/sdk/core'

// Create a View
const example_view = Record({
    $id: Now.ID['my_view'],
    table: 'sys_ui_view',
    data: {
        name: '',      // string — system name of the view
        title: '',     // string — display label of the view
        user: '',      // string, optional — user to apply the view to
        roles: ''      // string, optional — comma-separated role names
    }
})

// Create a Form
const example_form = Record({
    $id: Now.ID['my_form'],
    table: 'sys_ui_form',
    data: {
        name: '',      // string — table name the form is for
        view: example_view, // Record<'sys_ui_view'> | default_view | sys_id string (a raw sys_id builds with warning TS11 since SDK v4.15.0: view sys_ids differ between instances)
        sysUser: ''    // string, optional — user to apply the form to
    }
})

// Create a Section
const example_section = Record({
    $id: Now.ID['my_section'],
    table: 'sys_ui_section',
    data: {
        name: '',      // string — table name the section is for (sys_ui_section has no separate `table` column)
        view: example_view, // Record<'sys_ui_view'> | default_view | sys_id string (a raw sys_id builds with warning TS11 since SDK v4.15.0: view sys_ids differ between instances)
        caption: ''    // string, optional — section title
    }
})

// Link Section to Form (required for each section)
Record({
    $id: Now.ID['my_form_section'],
    table: 'sys_ui_form_section',
    data: {
        sysUiForm: example_form,     // Record<'sys_ui_form'>
        sysUiSection: example_section, // Record<'sys_ui_section'>
        position: 0                  // number — order of section on the form
    }
})

// Create Form Elements (fields within a section)
Record({
    $id: Now.ID['my_element'],
    table: 'sys_ui_element',
    data: {
        element: '',   // string — field name (e.g., 'number') or special name ('.split', '.end_split')
        position: 0,   // number — order within the section
        type: 'element', // string, optional — 'element'|'list'|'annotation'|'formatter'|'.split'|'.begin_split'|'.end_split'
        sysUiSection: example_section, // Record<'sys_ui_section'>
        sysUiFormatter: ''  // optional — sys_id | Record<'sys_ui_formatter'>
    }
})
```
