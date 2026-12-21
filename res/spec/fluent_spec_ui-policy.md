# **Context:** UiPolicy API spec: Used to create a UI Policy that defines dynamic form behaviors to change field properties based on conditions. UI Policies can make fields mandatory, read-only, visible, hidden, or cleared when certain conditions are met (`sys_ui_policy`).

```typescript
// Creates a new UI Policy (`sys_ui_policy`)
UiPolicy({
 $id: '', // string | guid, mandatory - but NOT the record identity: sys_ui_policy coalesces on table + shortDescription
   // (keys.ts stores { table, short_description }). Changing `table` or `shortDescription` on an existing policy builds a NEW
   // record (new sys_id) and the old one stays on the instance and keeps running; two UiPolicy() calls with the same table +
   // shortDescription are a build error ("defined 2 times"). Verified SDK v4.14.3 and v4.15.0 (ui-policy-guide, SDK v4.15.0)
 table: '', // string, optional - the table to which the UI Policy applies
 shortDescription: '', // string, mandatory - brief description of what the UI Policy does (must not be empty)
 active: true, // boolean, optional - whether the UI Policy is active
 global: true, // boolean, optional, default true - whether the UI Policy applies to ALL form views (not 'all applications');
   // set global: false together with `view` to make the policy view-specific
 onLoad: true, // boolean, optional, default true - whether the UI Policy runs when the form loads (true) or only on field changes (false)
 reverseIfFalse: true, // boolean, optional, default true - whether to automatically reverse actions when the condition is false
 inherit: false, // boolean, optional - whether the UI Policy is inherited by tables that extend this table
 conditions: '', // string, optional - a condition script or encoded query that determines when the UI Policy applies
 order: 100, // number, optional - execution order/priority; lower values execute first
 description: '', // string, optional - detailed description of the UI Policy
 uiType: 'desktop', // 'desktop' | 'mobile-or-service-portal' | 'all', optional - user interface to which the UI Policy applies
 isolateScript: false, // boolean, optional - whether to run scripts in an isolated scope
 view: '', // string | Record<'sys_ui_view'>, optional - the view's NAME (e.g. 'it_view', not its title or sys_id), or a sys_ui_view
   // Record. SDK v4.15.0+: a Record is written as its `name` (sys_ui_policy.view is matched against g_form.getViewName(), so the
   // sys_id earlier SDKs wrote for a Record never matched - REBUILD CHANGE for such policies); a 32-hex sys_id string is a build
   // WARNING (the policy would never run). Only applies with global: false; default_view writes an empty view
 runScripts: false, // boolean, optional - whether to run the scripts defined in scriptTrue/scriptFalse
 scriptTrue: '', // string, optional - JavaScript code that runs when the condition evaluates to true (requires runScripts: true)
 scriptFalse: '', // string, optional - JavaScript code that runs when the condition evaluates to false (requires runScripts: true)
 actions: [], // UiPolicyAction[], optional - list of field actions to perform when the condition is met
   // Each action object:
   //   field: '', // string, mandatory - the field to which the action applies (supports dot-walk notation)
   //   visible: true, // boolean | 'ignore', optional - whether the field should be visible; 'ignore' leaves unchanged
   //   readOnly: false, // boolean | 'ignore', optional - whether the field should be read-only (disabled); 'ignore' leaves unchanged
   //   mandatory: false, // boolean | 'ignore', optional - whether the field should be mandatory; 'ignore' leaves unchanged
   //   cleared: false, // boolean, optional - whether the field should be cleared when the condition is met
   //   value: '', // string, optional - value to set for the field
   //   fieldMessage: '', // string, optional - message to display for the field
   //   fieldMessageType: 'info', // 'error' | 'info' | 'warning' | 'none', optional - type of field message
   //   table: '', // TableName, optional - table of the action (defaults to the policy's table)
   //   valueAction: 'ignore', // string, optional (default 'ignore') - action to perform on the field value
 relatedListActions: [], // UiPolicyRelatedListAction[], optional - list of related list visibility controls
   // Each related list action object:
   //   list: '', // string | Record<'sys_relationship'>, optional - the related list identifier
   //     // Supports: '<child_table>.<reference_field>' for a reference-based list (e.g. 'incident_task.incident'), or the
   //     // sys_id / Record<'sys_relationship'> of a relationship. Do not add the 'REL:' prefix: the plugin writes it.
   //   visible: true, // boolean | 'ignore', optional - whether the related list should be visible
 setValues: '', // string, optional - written verbatim to sys_ui_policy.set_values (CORRECTION: a string, not an array of { field, value };
   // to set a field value use an action's `value`)
 modelId: '', // string, optional - model ID for scoped UI policies
 modelTable: '', // string, optional - model table for scoped UI policies
 $meta: { installMethod: 'once' }, // optional (SDK v4.13.0+): { installMethod?: 'first install' | 'demo' | 'once', useEsLatest?: boolean } — 'once' applies the policy once, 'first install' loads it only on first install; not 'demo' here: demo data is only for rows of tables that do not extend sys_metadata (demo-data-guide, SDK v4.14.2)
}): UiPolicy // returns a UiPolicy object
```
