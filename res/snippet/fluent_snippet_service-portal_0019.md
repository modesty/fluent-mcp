# Service Portal SPPage API example: dynamic tab title from the record being viewed (dynamicTitleVariables, SDK v4.15.0+)
```typescript
// App scope: x_myco_myapp
import { SPPage } from '@servicenow/sdk/core'

// For /sp?id=x_myco_myapp_item&sys_id=<item sys_id> the tab shows "<item name> - <portal name>".
// Only %name placeholders are replaced, each from a dynamicTitleVariables entry; '${...}' is NOT replaced (build warning).
// The portal appends its own name, so it is never part of the structure.
export const itemPage = SPPage({
    pageId: 'x_myco_myapp_item', // unique across the instance; a new pageId in a scoped app starts with the app scope
    title: 'Catalog Item',
    dynamicTitleStructure: '%item_name - %kb',
    dynamicTitleVariables: [
        {
            $id: Now.ID['x_myco_myapp_item_name_var'],
            variable: '%item_name', // 1-12 characters, else a build error
            sourceTable: 'sc_cat_item',
            idParameter: 'sys_id', // the URL parameter that carries the record
            sourceField: 'name',
        },
        {
            $id: Now.ID['x_myco_myapp_kb_number_var'],
            variable: '%kb',
            sourceTable: 'kb_knowledge',
            idParameter: 'article', // ?article=KB0010001
            columnName: 'number', // the URL value is an article number, not a sys_id (default 'sys_id')
            sourceField: 'short_description',
            filterCondition: 'workflow_state=published',
            order: 200,
        },
    ],
})
```
