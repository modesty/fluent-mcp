#**Context:** List API spec: Defines a list view [sys_ui_list] for a table. A list view displays a list of records from a table and can be customized to display specific columns and in a specific order.
```typescript
// spec to configure a List in Fluent
List({
    $id: '', // string | guid, optional (DEPRECATED since v4.0.0) - unique identifier
    table: '', // string, name of the table the list is for
    view: default_view, // Record<'sys_ui_view'> | string, The UI view (sys_ui_view) to apply to the list. Can import and use default_view, or can define a custom view using Record plugin; a plain view name string is resolved by name at build time.
    columns: [ // array of column names (string) or {element, position, ...} objects: the columns shown in the List and their order
        'number', // a bare string is the column name; its position is its index in the array
        { 
            element: '', // string, column name of the table (dot-walk allowed)
            position: 0, // number, optional, column order
            sum: false, // boolean, optional, show the column's sum in the list footer
            maxValue: false, // boolean, optional, show the maximum (the snake_case max_value form is @deprecated)
            minValue: false, // boolean, optional, show the minimum (min_value is @deprecated)
            averageValue: false, // boolean, optional, show the average (average_value is @deprecated)
            // REBUILD CHANGE (SDK v4.15.0): all four aggregate flags are now written on every sys_ui_list_element, as false when
            // unset (earlier SDKs left unset flags out of the XML). Set true on every aggregate the list must show - including one
            // that was enabled on the instance - because an unset flag is now written as false.
        }
    ],
    parent: '', // string, optional - parent table for related lists
    relationship: '', // string, optional - custom relationship identifier for relationship-based lists
    domain: 'global', // string, optional (SDK v4.11.0+) - the sys_domain applied to the list.
        // Defaults to 'global' when omitted, so only set it for a domain-separated instance
    // SDK v4.15.0: the sys_ui_list record now also carries the table in sys_name (as the instance export does); nothing to author
});
```
