# **Context:** EmailNotification API spec: Used to create an Email Notification (`sysevent_email_action`) in ServiceNow — automated emails sent to users when specific conditions are met on a table record, system event, or on demand.

```typescript
import { EmailNotification, Record } from '@servicenow/sdk/core'

// Creates a new Email Notification (`sysevent_email_action`)
EmailNotification({
    $id: Now.ID['my_notification'], // string | Now.ID key, mandatory — unique identifier

    // ─── Core fields ───
    table: 'incident',      // string (TableName), mandatory — the table this notification applies to
    name: '',               // string, optional — display name of the notification
    description: '',        // string, optional — description
    active: true,           // boolean, optional — whether the notification is active, default: true
    mandatory: false,       // boolean, optional — if true, users cannot unsubscribe, default: false
    notificationType: 'email', // 'email' | 'vcalendar', optional — default: 'email'
    category: '',           // string | Record<'sys_notification_category'>, optional — notification category sys_id
    enableDynamicTranslation: false, // boolean, optional — translate content dynamically, default: false

    // ─── Trigger conditions ───
    triggerConditions: {
        generationType: 'engine', // 'engine' | 'event' | 'triggered', optional — default: 'engine'
        // For 'engine' (record-based):
        onRecordInsert: true,  // boolean, optional — send on record insert
        onRecordUpdate: true,  // boolean, optional — send on record update
        condition: '',         // string, optional — encoded query condition for when to send
        advancedCondition: '', // string, optional — server script for logic an encoded query cannot express (related records, computed values); runs with `current` and must set `answer = true` to send / `false` to skip.
            // Prefer this over an event + business rule when the only reason for the event is a complex condition (email-notification-guide, SDK v4.15.0). Engine notifications evaluate it only on insert/update, so it cannot drive time-based alerts.
        weight: 0,             // number, optional — execution order, default: 0
        order: 0,              // number, optional — execution order
        // For 'event' (event-based):
        eventName: '',         // string, optional — system event name (e.g. 'incident.assigned')
        affectedFieldOnEvent: 'parm1', // 'parm1' | 'parm2', optional — which event parm contains the affected field
        item: 'event.parm1',   // string, optional — item context, default: 'event.parm1'
        itemTable: 'incident', // TableName, optional — table the item belongs to
    },

    // ─── Recipients ───
    recipientDetails: {
        recipientUsers: [],    // (string | Record<'sys_user'>)[], optional — specific user sys_ids or User records
        recipientFields: [],   // string[], optional — field names on the record containing user references (e.g. ['assigned_to', 'opened_by'])
        recipientGroups: [],   // (string | Record<'sys_user_group'>)[], optional — group sys_ids
        sendToCreator: false,  // boolean, optional — send to the record creator (`send_self`), default: true
            // WARNING (rebuild change, SDK v4.15.0): the build now writes `send_self=true` when this is omitted; SDK v4.14.3 and earlier wrote `false`
            // despite the documented default. Set `sendToCreator: false` explicitly to keep excluding the creator.
        excludeDelegates: false, // boolean, optional — exclude delegate users, default: false
        isSubscribableByAllUsers: false, // boolean, optional — all users can subscribe, default: false
        eventParm1WithRecipient: false,  // boolean, optional — event parm1 contains a recipient
        eventParm2WithRecipient: false,  // boolean, optional — event parm2 contains a recipient
    },

    // ─── Email content ───
    emailContent: {
        contentType: 'text/html', // 'text/html' | 'multipart/mixed' | 'text/plain', optional — default: 'text/html'
        subject: '',           // string, optional — email subject line (supports ${field_name} substitution)
        messageHtml: '',       // string, optional — HTML body (supports ${field_name} substitution)
        messageText: '',       // string, optional — plain text body
        message: '',           // string, optional — legacy message field
        smsAlternate: '',      // string, optional — SMS version of the message
        importance: 'high',    // 'low' | 'high', optional — email importance/priority
        template: '',          // string | Record<'sysevent_email_template'>, optional — email template sys_id. Templates (and the
            // `sys_email_layout` a template wraps itself in) are plain Record() calls — see "Templates and layouts" below.
            // When a template supplies the subject and body, omit `subject` and `messageHtml` here.
        style: '',             // string | Record<'sysevent_email_style'>, optional — email style sys_id
        from: '',              // string, optional — sender email address override
        replyTo: '',           // string, optional — reply-to email address
        includeAttachments: false, // boolean, optional — include record attachments
        omitWatermark: false,  // boolean, optional — remove ServiceNow watermark, default: false
        pushMessageOnly: false, // boolean, optional — only send as push notification, default: false
        pushMessageList: [],   // (string | Record<'sys_push_notif_msg'>)[], optional
        forceDelivery: false,  // boolean, optional — send even if user prefs block it, default: false
    },

    // ─── Digest (optional — batch multiple notifications) ───
    digest: {
        allow: false,          // boolean, optional — allow digest mode, default: false. Only lets recipients opt in to the digest.
        default: false,        // boolean, optional — digest on by default, default: false. Set true with allow whenever the digest should
            // REPLACE individual emails ("send a daily digest"); leave unset only for an opt-in digest. Also set defaultInterval.
        defaultInterval: '',   // string | Record<'sys_email_digest_interval'>, optional
        type: 'single',        // 'single' | 'multiple', optional — default: 'single'
        template: '',          // string | Record<'sysevent_email_template'>, optional
        subject: '',           // string, optional — digest email subject
        html: '',              // string, optional — digest HTML content
        text: '',              // string, optional — digest plain text content
        separatorHtml: '<br><hr><br>', // string, optional — HTML separator between notifications (default '<br><hr><br>')
        separatorText: '\\n----\\n',  // string, optional — text separator. Default: a literal backslash-n, 80 dashes, a literal backslash-n
            // (two characters `\` `n` each side, not a newline), exactly as the platform stores it.
            // Rebuild change (SDK v4.15.0): when omitted, both separators are written with these platform dictionary defaults on every
            // notification (digest or not); SDK v4.14.3 wrote its own '<p>&nbsp;</p>\n<hr>\n<p>&nbsp;</p>' and 80 dashes + a real newline.
        from: '',              // string, optional — digest sender address
        replyTo: '',           // string, optional — digest reply-to address
    },

    // ─── Install-time loading (SDK v4.13.0+) ───
    $meta: { installMethod: 'once' }, // optional: { installMethod?: 'first install' | 'demo' | 'once', useEsLatest?: boolean }
        // installMethod: 'first install' → unload, 'once' → apply_once; not 'demo' here: demo data is only for rows of tables that do not extend sys_metadata (demo-data-guide, SDK v4.14.2).
        // useEsLatest: run this record's server-side script fields (e.g. advancedCondition) on the latest ECMAScript version.
}): EmailNotification<TableName> // returns an EmailNotification object
```

## Templates and layouts (`Record()`, no dedicated constructor)

A reusable **template** (`sysevent_email_template`) holds the subject and body; a **layout** (`sys_email_layout`) is the shared outer shell (header, footer, branding) a template wraps itself in. Both are `Record()` calls; the notification references the template through `emailContent.template`, and the template references the layout through its `email_layout` field. Query the instance for existing templates and layouts first and reference their sys_ids; create new ones only when asked (email-template-guide and email-layout-guide, split out of email-notification-guide in SDK v4.15.0).

```typescript
// (EmailNotification and Record are imported from '@servicenow/sdk/core', as in the block above)
const layout = Record({
    $id: Now.ID['branded_layout'],
    table: 'sys_email_layout',
    data: {
        name: 'Branded Layout', // mandatory, max 100
        // `layout` HTML MUST contain the literal token ${notification:body}: the platform replaces it with the body the
        // template/notification renders. Without it the email body never appears. Escape it as \${...} in a template literal.
        // Other layout tokens: ${NOTIF_UNSUB}, ${NOTIF_PREFS} (optionally +link_text="..."), ${mail_script:<sys_script_email name>}.
        layout: `<div>\${notification:body}</div><div>\${NOTIF_UNSUB}</div>`,
        // advanced: true + advanced_layout (XML column) only when plain `layout` HTML cannot express the structure;
        // copy an existing advanced layout from the instance rather than hand-writing it.
    },
})

const template = Record({
    $id: Now.ID['incident_update_template'],
    table: 'sysevent_email_template',
    data: {
        name: 'Incident Update Template', // mandatory
        subject: 'Incident ${number} has been updated', // max 100
        // snake_case fields on the template record (message_html / message_text), NOT emailContent's messageHtml / messageText.
        // HTML, links and styling go in message_html; the legacy `message` field is plain text and strips tags and links.
        message_html: `<p>Incident \${number}: \${short_description}</p>`,
        message_text: 'Incident ${number} has been updated',
        email_layout: layout, // Record<'sys_email_layout'> or an existing layout's sys_id
        collection: 'incident', // the table the template is for
    },
})

EmailNotification({
    $id: Now.ID['incident_update_with_template'],
    table: 'incident',
    triggerConditions: { generationType: 'engine', onRecordUpdate: true },
    recipientDetails: { recipientFields: ['assigned_to'] },
    emailContent: { template }, // subject + body come from the template
})
```
