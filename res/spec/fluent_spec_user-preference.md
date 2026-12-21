#**Context:** User Preference API spec: User Preferences are used to manage user's preferences for applications and their features.
```typescript
// spec to create UserPreference in Fluent
UserPreference({
    $id: '', // string | guid, mandatory
    name: '', // string, name of the feature or functionality
    type: 'boolean', // string, the data type of entry accepted for the `value`: `string`|`integer`|`boolean`|`choicelist`|`color`|`date_format`|`image`|`password`|`password2`|`short_string`|`time_format`|`timezone`|`uploaded_image`
    value: false, // current setting for this record, type is based on `type` field 
    description: '', // optional, string, short description of the feature or functionality
    system: true, // optional, boolean, whether this record indicates the system-wide default. NO SDK default: omitted = not
        // written, so the platform default applies (sys_user_preference.system defaults to false)
    user: '', // optional (SDK v4.15.0+), string | Record<'sys_user'> - the user (sys_user sys_id) this preference is customized
        // for, written to sys_user_preference.user. Omit for a system-wide default. A user sys_id is instance-specific runtime
        // data: look it up on the target instance; do not declare the user with Record() just to reference it
    $override: {}, // optional (SDK 4.8.0+): Record<string, string | boolean | number> — escape hatch to set unmodeled columns by DB column name (no type checking)
    $meta: { installMethod: 'once' }, // optional (SDK 4.8.0+): { installMethod: 'first install' | 'demo' | 'once' } — load the record only in specific circumstances
})
```
