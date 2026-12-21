#**Context:** Cross-Scope Privilege API spec: Cross-Scope Privileges are used to manage an application's runtime access to scripts and tables in other scopes.
```typescript
// spec to create CrossScopePrivilege in Fluent
CrossScopePrivilege({
    $id: '', // string | guid, mandatory
    targetName: '', // string, name of the table, script include, or script object being requested
    targetScope: '', // string, mandatory - the sys_id of the target application's `sys_scope` record, or 'global' for the Global scope (its sys_id is literally `global`).
        // Scope NAMES are not resolved: 'x_snc_example' is written verbatim and never matches a scope on the instance.
        // SDK v4.15.0+: the build warns (TS11) when the value is neither a 32-hex sys_id nor 'global'.
        // Now.ref('sys_scope', '<sys_id>') also works (writes that sys_id). Never Now.ref('sys_scope', { scope: '...' }):
        // sys_scope has no coalesce keys, so that writes a fresh random sys_id on every build (and no warning, since it is a GUID).
    targetType: 'sys_script_include', // string, type of request: `sys_script_include`|`scriptable`|`sys_db_object`
    operation: 'read', // string, operation the script performs on the target: `create`|`read`|`write`|`delete`|`execute`
    status: 'allowed', // string, authorization for this record: `allowed`|`denied`|`requested`
})
```
