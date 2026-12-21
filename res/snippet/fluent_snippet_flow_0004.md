# Catalog fulfillment flow (SDK v4.15.0+): createCatalogTask copies selected catalog variables, including one from a variable set attached by sys_id (OOB / other scope), which is referenced by its sys_id
```typescript
import { Flow, wfa, trigger, action } from '@servicenow/sdk/automation'
import { CatalogItem, SingleLineTextVariable, SelectBoxVariable } from '@servicenow/sdk/core'

// Existing platform records (look sys_ids up on the instance, e.g.
//   now-sdk query item_option_new -q 'variable_set.title=Delivery Information' -f sys_id,name)
const serviceCatalog = 'e0d08b13c3330100c8b837659bba8fb4' // Service Catalog
const deliveryVariableSet = '0e8a4a6fc3a31010b1a9d9b1a3d3ae2f' // variable set owned by another scope (attached by sys_id)

export const monitorRequest = CatalogItem({
    $id: Now.ID['monitor_request_item'],
    name: 'Monitor Request',
    shortDescription: 'Request an external monitor',
    catalogs: [serviceCatalog],
    // Fulfillment: the Service Catalog trigger alone does not attach the flow to the item. Reference it by its
    // $id key with Now.ref (the flow below also references this item, so a direct reference would be circular).
    flow: Now.ref('sys_hub_flow', 'monitor_fulfillment_flow'),
    // A set attached by sys_id adds NO entries to monitorRequest.variables
    variableSets: [{ variableSet: deliveryVariableSet, order: 200 }],
    variables: {
        monitor_size: SelectBoxVariable({
            question: 'Monitor size',
            order: 100,
            choices: {
                size_24: { label: '24 inch' },
                size_27: { label: '27 inch' },
            },
        }),
        justification: SingleLineTextVariable({ question: 'Business justification', order: 110 }),
    },
})

Flow(
    { $id: Now.ID['monitor_fulfillment_flow'], name: 'Monitor Request Fulfillment' },
    wfa.trigger(trigger.application.serviceCatalog, { $id: Now.ID['monitor_fulfillment_trigger'] }, {}),
    (params) => {
        // Fulfiller task that shows only the variables the fulfiller needs
        wfa.action(
            action.core.createCatalogTask,
            { $id: Now.ID['monitor_fulfillment_task'] },
            {
                ah_requested_item: wfa.dataPill(params.trigger.request_item, 'reference'),
                ah_short_description: 'Deliver the requested monitor',
                template_catalog_item: `${monitorRequest}`,
                // Own variables by property reference; a variable of the external set by its sys_id as an
                // INLINE string literal ('<sys_id>' or '<sys_id>:item_option_new') - a const holding the
                // sys_id is skipped with a warning. An unknown string is a build warning and is skipped; a
                // list in which NOTHING resolves is a build error (omit the input to copy all variables).
                catalog_variables: [
                    monitorRequest.variables.monitor_size,
                    '4a8a4a6fc3a31010b1a9d9b1a3d3ae31', // delivery address variable (item_option_new) of the external set
                ],
                ah_wait: false,
            }
        )
    }
)
```
