# Service Portal SPPage API example: Icon Link style widget instances written to sp_instance_link (SPInstance dataTable, SDK v4.15.0+)
```typescript
// App scope: x_myco_myapp
import { SPPage, SPWidget } from '@servicenow/sdk/core'

// A widget whose per-instance settings live in sp_instance_link (like the OOTB Icon Link widget).
// Its instances MUST be written to that table, or the widget receives none of its settings and renders empty.
export const linkTile = SPWidget({
    $id: Now.ID['x_myco_myapp_link_tile'],
    id: 'x_myco_myapp_link_tile',
    name: 'Link Tile',
    dataTable: 'sp_instance_link', // its server script reads the link columns of the instance (template and scripts omitted here)
})

export const linksPage = SPPage({
    pageId: 'x_myco_myapp_links',
    title: 'Useful Links',
    containers: [
        {
            $id: Now.ID['x_myco_myapp_links_container'],
            rows: [
                {
                    $id: Now.ID['x_myco_myapp_links_row'],
                    columns: [
                        {
                            $id: Now.ID['x_myco_myapp_links_col'],
                            size: 6,
                            instances: [
                                // In-project widget: the table (sp_instance_link) is taken from linkTile.dataTable
                                {
                                    $id: Now.ID['x_myco_myapp_docs_link'],
                                    widget: linkTile,
                                    title: 'Docs',
                                    type: 'url', // a 'url' link uses the common url property
                                    url: 'https://example.com/docs',
                                },
                                {
                                    $id: Now.ID['x_myco_myapp_home_link'],
                                    widget: linkTile,
                                    title: 'Home',
                                    type: 'page',
                                    page: '<sys_id of an sp_page>', // or an SPPage object
                                },
                            ],
                        },
                        {
                            $id: Now.ID['x_myco_myapp_links_col2'],
                            size: 6,
                            instances: [
                                // Widget given by sys_id: the build cannot see its table, so name it (query the widget's
                                // data_table on the target instance first). The build writes type 'catalogItem' as sc_cat_item.
                                {
                                    $id: Now.ID['x_myco_myapp_item_link'],
                                    dataTable: 'sp_instance_link',
                                    widget: '<sys_id of an existing Icon Link widget>',
                                    title: 'Order a laptop',
                                    type: 'catalogItem',
                                    catalogItem: '<sys_id of an sc_cat_item>',
                                },
                            ],
                        },
                    ],
                },
            ],
        },
    ],
})
```
