# Email notification with a reusable template wrapped in a branded email layout: Record() for sys_email_layout (with the required ${notification:body} token) and sysevent_email_template, referenced from emailContent.template

```typescript
import { EmailNotification, Record } from '@servicenow/sdk/core'

// 1. Layout: the shared outer shell. ${notification:body} marks where the template's content is injected.
const brandedLayout = Record({
    $id: Now.ID['branded_email_layout'],
    table: 'sys_email_layout',
    data: {
        name: 'Branded Support Layout',
        layout: `<div style="font-family: Arial, sans-serif;">
  <div style="background: #0066cc; padding: 16px; color: #fff;">Acme Support</div>
  <div style="padding: 24px;">\${notification:body}</div>
  <div style="padding: 16px; color: #888;">\${NOTIF_UNSUB}</div>
</div>`,
    },
})

// 2. Template: subject and body, attached to the layout through email_layout (snake_case fields on the template record)
const acknowledgementTemplate = Record({
    $id: Now.ID['case_acknowledgement_template'],
    table: 'sysevent_email_template',
    data: {
        name: 'Case Acknowledgement',
        subject: 'Your case ${number} has been received',
        email_layout: brandedLayout,
        message_html: `<p>Hello \${caller_id.name},</p>
<p>We have received your case <strong>\${number}</strong>.</p>`,
        collection: 'incident',
    },
})

// 3. Notification: the template supplies subject and body, so emailContent carries only the template
EmailNotification({
    $id: Now.ID['case_acknowledgement_notification'],
    table: 'incident',
    name: 'Case Acknowledgement',
    active: true,
    triggerConditions: {
        generationType: 'engine',
        onRecordInsert: true,
    },
    recipientDetails: {
        recipientFields: ['caller_id'],
        sendToCreator: false,
    },
    emailContent: {
        template: acknowledgementTemplate,
    },
})
```
