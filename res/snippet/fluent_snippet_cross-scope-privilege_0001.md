# create a cross-scope privilege to allow access to a specific table in another scope
```typescript
import { CrossScopePrivilege } from '@servicenow/sdk/core'

// Create a cross-scope privilege to allow this application to read records from the `x_snc_example_request` table
// owned by the `x_snc_example` application.
// `targetScope` is the sys_id of that application's sys_scope record (look it up on the instance), never the scope name:
// a name is written verbatim, never resolves, and makes the build warn (SDK v4.15.0+). Use 'global' for the Global scope.
CrossScopePrivilege({
    $id: Now.ID['cross_1'],
    targetName: 'x_snc_example_request',
    targetScope: 'c940bab76efa4a6da128a572a4fcfe6f', // sys_id of the x_snc_example sys_scope record
    status: 'allowed',
    targetType: 'sys_db_object',
    operation: 'read',
})
```
