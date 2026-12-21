# create a system-wide default preference and a per-user override of it (SDK v4.15.0+ `user`)
```typescript
import { UserPreference } from '@servicenow/sdk/core'

// System-wide default: no `user`, `system: true` (an omitted `system` is not written; the platform default is false)
UserPreference({
    $id: Now.ID['list_density_default'],
    name: 'x_list.density',
    type: 'string',
    value: 'comfortable',
    description: 'Default list row density',
    system: true,
})

// Per-user value of the same preference. `user` takes a sys_user sys_id (or a Record<'sys_user'> reference).
// Replace the sys_id with the target user's sys_id, looked up on the instance: user sys_ids differ between instances.
UserPreference({
    $id: Now.ID['list_density_jdoe'],
    name: 'x_list.density',
    type: 'string',
    value: 'compact',
    user: '5b88970895f04dc291ff784aafb38400',
})
```
