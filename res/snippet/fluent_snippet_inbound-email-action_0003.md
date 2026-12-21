# Inbound Email Action API example: one action for new, reply and forwarded emails (type: '', SDK v4.15.0+) that creates or updates an incident

```typescript
import { InboundEmailAction } from '@servicenow/sdk/core'

InboundEmailAction({
    $id: Now.ID['process_all_incident_emails'],
    name: 'Process All Incident Emails', // max 40 characters
    description: 'Creates an incident for a new or forwarded email and adds a comment for a reply, in one action',
    action: 'record_action',
    table: 'incident',
    // '' handles all three email types ("-- None --" on the instance). Omitting type would write 'new' only.
    type: '',
    active: true,
    // In a real project, prefer script: Now.include('./process-all-emails.js') for IDE support.
    script: `(function runAction(current, event, email, logger, classifier) {
    if (current.isNewRecord()) {
        // New or forwarded email: current is a new, not yet inserted record
        current.short_description = email.subject;
        current.description = email.body_text;
        current.caller_id = email.from_sys_id;
        current.contact_type = 'email';
        if (current.canCreate()) {
            current.insert();
            logger.log('Created incident from email: ' + email.subject);
        } else {
            // canCreate() evaluates create ACLs for the user the action runs as; without one the email is
            // still marked Processed, so log the reason instead of failing silently.
            logger.logError('Incident not created: canCreate() returned false. Check create ACLs on incident.');
        }
    } else {
        // Reply: current is the existing incident the email matched. update() does not evaluate ACLs, so check
        // canWrite() first, as canCreate() guards insert() above; without the check any sender could write.
        current.comments = email.body_text;
        if (current.canWrite()) {
            current.update();
            logger.log('Updated incident from reply: ' + current.number);
        } else {
            logger.logError('Incident ' + current.number + ' not updated: canWrite() returned false. Check write ACLs on incident.');
        }
    }
})(current, event, email, logger, classifier)`,
})
```
