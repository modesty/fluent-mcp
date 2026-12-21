# Instructions for Fluent Script Action API
Always reference the Script Action API specifications for more details.
1. Use the `ScriptAction` API to define a server-side script that executes when a specific event is triggered.
2. The `eventName` property must match the name of a registered event in the Event Registry (`sysevent_registry`).
3. The `script` property should be a function that contains the JavaScript code to be executed. This script has access to the `current` (the record that triggered the event) and `event` (the event object itself) variables. You can provide an inline arrow function or import a function from another module.
4. By default, Script Actions run asynchronously. This is a best practice to avoid performance impacts on user transactions. Since SDK v4.15.0, `synchronous: true` runs the Script Action in the same transaction that processes the event instead of from the event queue; use it only when that transaction must see the result. The build now always writes `synchronous` (`false` when unset), so a rebuilt Script Action that was set to synchronous on the instance goes back to asynchronous unless the source says `synchronous: true`.
5. Use the `event.parm1` and `event.parm2` properties to pass additional information from the triggering script to the Script Action.
6. The `conditionScript` is a string containing a server-side script that must evaluate to true for the action to execute (e.g., `"gs.hasRole('admin')"`).
7. Before creating a Script Action, ensure the event it responds to is registered in the ServiceNow Event Registry.
8. `active` defaults to `false` (the build writes `active=false` when it is omitted), so set `active: true` explicitly for a Script Action that should run.
