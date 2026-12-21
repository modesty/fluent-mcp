# List API example: list columns with aggregate flags (sum / maxValue / averageValue); unset flags are written as false since SDK v4.15.0
```typescript
import { List, default_view } from '@servicenow/sdk/core'

// Bare strings and column objects can be mixed. Since SDK v4.15.0 every column is written with all four aggregate flags
// (sum, maxValue, minValue, averageValue), as false when unset - so set true on every aggregate the list must show.
List({
    table: 'incident',
    view: default_view,
    columns: [
        'number', // position = array index (0)
        { element: 'short_description', position: 1 },
        { element: 'reassignment_count', position: 2, sum: true, maxValue: true, averageValue: true },
        { element: 'reopen_count', position: 3, sum: true },
    ],
})
```
