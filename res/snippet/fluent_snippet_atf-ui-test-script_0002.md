# Assert the mandatory-field message after a blocked form submit: a UI Test Script step directly after submitForm, without navigating (SDK v4.15.0 guides)

```typescript
import { Role, Test } from '@servicenow/sdk/core'
import '@servicenow/sdk-core/global'

// The app's role for the dedicated test user (pass the Role() record, not its name).
const incidentAgentRole = Role({
  name: 'atf_ui_0002.incident_agent',
  containsRoles: ['itil'],
})

Test({
  $id: Now.ID['atf-ui-test-script_0002'],
  name: 'Incident: submit without Short description shows the mandatory message',
  description: 'Submits a new incident without Short description, asserts the submit is blocked in the browser, then asserts the mandatory-field message names Short description',
  active: true,
  failOnServerError: true,
}, (atf) => {
  atf.server.createUser({
    $id: Now.ID['atf-ui-test-script_0002_user'],
    roles: [incidentAgentRole],
    impersonate: true,
  })
  atf.form.openNewForm({
    $id: Now.ID['atf-ui-test-script_0002_open'],
    table: 'incident',
    formUI: 'standard_ui',
    view: '',
  })
  // Proves only that the submit was blocked, not why: keep it, and check the message in the next step.
  atf.form.submitForm({
    $id: Now.ID['atf-ui-test-script_0002_submit'],
    assert: 'form_submission_canceled_in_browser',
    formUI: 'standard_ui',
  })
  // Directly after the blocked submit, on the page it left open: NO sn_atf.navigate (it would reload and clear the message).
  // Other messages also have role 'alert', so pick the mandatory-field one by its text; assert the field LABEL as shown
  // (confirm which fields are mandatory, and their labels, on the instance). Not findByRole('alert') / findByText.
  atf.uiTestScript.runTest({
    $id: Now.ID['atf-ui-test-script_0002_message'],
    timeout: Duration({ seconds: 60 }),
    script: `let msg
await waitFor(() => {
  msg = screen.getAllByRole('alert').find((el) => /mandatory fields are not filled in/i.test(el.textContent))
  expect(msg).toBeTruthy()
}, { timeout: 5000 })
expect(msg).toHaveTextContent('Short description')`,
  })
})
```
