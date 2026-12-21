#**Context:** This chunk details APIs used in the ServiceNow Automated Test Framework (ATF) for testing form and modal interactions in a non-Service Portal environment. It includes methods for opening new or existing records, submitting forms, setting and validating field values, clicking UI action buttons, and interacting with modals. Suitable for comprehensive UI testing within the standard ServiceNow user interfaces.
```typescript
// Opens a new form for the selected table and FormUI.
atf.form.openNewForm({ // all props are mandatory
  $id: Now.ID['open_new_form_step'], // string | guid, mandatory
  table: '', // table name
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace',
  view: '', // string
}): void;

// Opens an existing record for the selected table and FormUI
// follow this step after a submitForm step to open the record that was just created
atf.form.openExistingRecord({ // all props are mandatory
  $id: Now.ID['open_existing_record_step'], // string | guid, mandatory
  table: '', // table name
  recordId: '', // sys_id of the record
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace' 
  view: '', // string
  selectedTabIndex: 1
}): void;

// Submits the current form.
atf.form.submitForm({ // all props are mandatory
  $id: Now.ID['submit_form_step'], // string | guid, mandatory
  assert: '', // '' | 'form_submitted_to_server' | 'form_submission_canceled_in_browser'
    // 'form_submission_canceled_in_browser' proves only that the submit was BLOCKED, not why or which message showed.
    // To assert the message, follow this step directly with an atf.uiTestScript.runTest step that does not navigate
    // (see the atf-ui-test-script spec, "Checking the message after a blocked submit").
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace'
}): { table: string; record_id: string }; // snake_case OUTPUT: submitted.record_id

// Clicks a button within a modal in the specified Form UI
atf.form.clickModalButton({ // all props are mandatory
  $id: Now.ID['click_modal_button_step'], // string | guid, mandatory
  uiPage: Now.ref('sys_ui_page', '<sys_id>'), // sys_id of Record&lt;'sys_ui_page'&gt;
  button: '', // button name
  assert: '', // '' | 'page_not_reloaded' | 'modal_not_closed' | 'page_reloaded'
  assertTimeout: 10, // seconds to wait for pass or fail after the button clickable
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace'
  action: 'confirm', //'confirm' | 'cancel'
  values: '', // string, optional — field values for workspace UI
}): void;

// Sets field values on the current form after a call to atf.form.openNewForm or atf.form.openExistingRecord
atf.form.setFieldValue({ // all props are mandatory
  $id: Now.ID['set_field_value_step'], // string | guid, mandatory
  table: '', // table name
  fieldValues: {}, // a valid JSON object, field must be snake_case and double-quoted and values must be double-quoted with properly escaped JSON values: { "field_one": "value1", "field_two": "value2" }
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace'
}): void;

// Validates field values on the current form after a call to atf.form.openNewForm or atf.form.openExistingRecord
atf.form.fieldValueValidation({ // all props are mandatory
  $id: Now.ID['field_value_validation_step'], // string | guid, mandatory
  table: '', // table name
  conditions: '', // servicenow encoded query
  formUI: 'standard_ui' // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace' 
}): void

// Clicks a UI Action button on the current form and asserts the form submission results
atf.form.clickUIAction({ // all props are mandatory
  $id: Now.ID['click_ui_action_step'], // string | guid, mandatory
  table: '', // table name
  formUI: 'standard_ui', // 'standard_ui' | 'service_operations_workspace' | 'asset_workspace' | 'cmdb_workspace'
  actionType: '', // 'ui_action' | 'declarative_action'
  uiAction: Now.ref('sys_ui_action', '<sys_id>'), // sys_id | Record&lt;'sys_ui_action'&gt;
  declarativeAction: Now.ref('sys_declarative_action_assignment', '<sys_id>'), // sys_id | Record&lt;'sys_declarative_action_assignment'&gt;
  assert: 'form_submitted_to_server', // 'form_submitted_to_server' | 'form_submission_canceled_in_browser' | 'page_reloaded_or_redirected'
}): { record_id: string; table: string } // snake_case OUTPUT: clicked.record_id

```