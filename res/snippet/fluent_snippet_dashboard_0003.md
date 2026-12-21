# Dashboard with a flat 'list-simple' table and an aggregating 'list' side by side ('list-simple' resolves to its component sys_id as of SDK v4.15.0)

```typescript
import { Dashboard } from '@servicenow/sdk/core'

// SDK v4.15.0 resolves 'list-simple' to '2b1c080881e05dc63b917044290b233f' (earlier SDKs wrote the name through as a
// literal string and the widget installed broken). The two list components take different props - never copy between them:
//   'list-simple': listTitle (headerTitle is ignored), table/query/fixedQuery/columns, inverted hide* toggles, wordWrap
//   'list':        headerTitle, dataSources/metrics/groupByField, show* toggles, wrapCellContent
// In both, columns is ONE comma-separated string, and sorting goes in the query (^ORDERBYDESC<field>), never a bare ^ORDERBY.
export const incidentListsDashboard = Dashboard({
    $id: Now.ID['incident_lists_dashboard'],
    name: 'Incident Lists',
    tabs: [
        {
            $id: Now.ID['incident_lists_tab'],
            name: 'Lists',
            widgets: [
                {
                    $id: Now.ID['newest_incidents_list'],
                    component: 'list-simple',
                    name: 'Newest active incidents',
                    componentProps: {
                        listTitle: 'Newest active incidents',
                        table: 'incident',
                        query: 'active=true^ORDERBYDESCsys_created_on',
                        fixedQuery: '',
                        columns: 'number,short_description,state,priority',
                        limit: 10,
                        maxColumns: 4,
                        hideRefreshButton: true, // hide* toggles default to false: set one only to turn something off
                        wordWrap: false,
                        followFilters: true,
                    },
                    height: 12,
                    width: 24,
                    position: { x: 0, y: 0 },
                },
                {
                    $id: Now.ID['incidents_by_priority_list'],
                    component: 'list',
                    name: 'Active incidents by priority',
                    componentProps: {
                        headerTitle: 'Active incidents by priority',
                        table: 'incident',
                        dataSources: [{ sourceType: 'table', tableOrViewName: 'incident', filterQuery: 'active=true', id: 'ds_1' }],
                        metrics: [{ dataSource: 'ds_1', aggregateFunction: 'COUNT', axisId: 'primary' }],
                        groupByField: 'priority',
                        columns: 'number,short_description,priority,state',
                        limit: 20,
                        showViewAll: true,
                        followFilters: true,
                        filterConfigurations: '@state.parFilters',
                    },
                    height: 12,
                    width: 24,
                    position: { x: 24, y: 0 },
                },
            ],
        },
    ],
})
```
