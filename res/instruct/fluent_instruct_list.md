# Instructions for Fluent List API
Always reference the List API specifications for more details.
1. For the `view` field, you must either use `default_view` or create a custom view using the `Record` plugin.
    - In order to use `default_view`, you must first import it from '@servicenow/sdk/core'.
    - In order to use a custom view, you must import the `Record` plugin from '@servicenow/sdk/core' and create a record in the `sys_ui_view` table.
2. $id property is deprecated since v4.0.0.
3. **SDK v4.11.0** — `domain?: string` sets the `sys_domain` applied to the list. It defaults to `'global'` when omitted, so leave it unset unless you are targeting a specific domain on a domain-separated instance. This is the authoring half of the 4.11.0 fix for `sys_ui_list` records being lost on install; the rest of that fix is internal to the build's XML generation.
4. A column is either a bare column name (`'number'`, positioned by its array index) or an object `{ element, position?, sum?, maxValue?, minValue?, averageValue? }`. Use the camelCase aggregate flags; `max_value`, `min_value` and `average_value` are deprecated.
5. **SDK v4.15.0 rebuild change** — the four aggregate flags (`sum`, `maxValue`, `minValue`, `averageValue`) are written on every list element, as `false` when unset (earlier SDKs left them out of the XML). Set `true` explicitly on every aggregate the list must show, including one that was turned on in the List Layout editor on the instance, or the next install writes it as `false`. The `sys_ui_list` record now also carries its table in `sys_name`; there is nothing to author for that.
