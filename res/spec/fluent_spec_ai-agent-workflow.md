# **Context:** AI Agentic Workflow API spec: creates dynamic agentic workflow definitions (sn_aia_usecase) for AI Agent Studio. Workflows define team-based execution logic with trigger-driven automation, versioned instructions, and configurable execution modes.

```typescript
// Creates a new AI Agentic Workflow definition
AiAgenticWorkflow({
  $id: '', // string | guid, mandatory - unique identifier for the workflow
  name: '', // string, mandatory - display name of the AI Agentic Workflow
  description: '', // string, mandatory - description of the AI Agentic Workflow; also the default for team.description
  securityAcl: {}, // SecurityAclUserAccessConfig | Record<'sys_security_acl'>, MANDATORY - who can invoke the workflow (the `execute` ACL; it grants NO table data access)
    // Inline form (generates `sys_security_acl` + `sys_security_acl_role`; ACL name = internal_name `<sysDomain>.<scope>.<name>`):
    //   { $id: Now.ID['…'], type: 'Specific role', roles: [...] } | { $id, type: 'Any authenticated user', roles?: [...] } | { $id, type: 'Public' }
    //   | { $id, type: 'Security attribute', securityAttribute: '<32-hex sys_security_attribute sys_id>', roles?: [...] } (SDK v4.15.0+)
    //   Optional on every type (SDK v4.15.0+) - leave them out for a new ACL: decisionType ('allow' | 'deny'; 'deny' + 'Public' is a build error),
    //   localOrExisting ('Existing' | 'Local'), active (true), adminOverrides (true), advanced (false), condition, script
    // Reference form (SDK v4.15.0+) - an execute ACL that already exists; NO ACL records are generated:
    //   Now.ref('sys_security_acl', '<sys_id>') or Now.ref('sys_security_acl', '<Now.ID key of a standalone Acl() in this project>')
    //   The ACL must be this workflow's execute ACL: name = internal_name, type = the AI agentic workflow ACL type ('d9eb25b39fc222109570e67e8a0a1c6a'), operation 'execute'.
    //   A sys_id or key the project does not define only WARNS (TS213) and is written as-is (an undefined Now.ID key is written as the literal key: dead reference).
    //   WARNING: passing the Acl() variable itself is TS2322 in 4.15.0 despite the release note (the build checks name/type/operation only when it gets one) - use Now.ref() with the Acl's Now.ID key. A Record({ table: 'sys_security_acl', ... }) variable also type-checks.
  active: true, // boolean, optional - whether the workflow is active (default: true)
  protectionPolicy: '', // 'read' | 'protected', optional (SDK v4.9.0+) - post-install access control for other developers: 'read' = others can view but not change the configuration; 'protected' = others cannot change the record; omit to allow customization
  executionMode: '', // 'copilot' | 'autopilot', optional - execution mode (default: 'copilot')
  recordType: '', // 'custom' | 'template' | 'aia_internal', optional - record type classification (default: 'template'; set 'custom' for user-created workflows)
  contextProcessingScript: '', // function | string, optional - script that processes context for the workflow (supports Now.include())
  sysDomain: '', // string, optional - domain ID (default: 'global')
  strategy: '', // string | Record<'sn_aia_strategy'>, optional (SDK v4.15.0+) - reasoning strategy sys_id; default 'b264c470ff1022106c36ffffffffff67' (before 4.15.0 always written)
  basePlan: '', // string, optional (SDK v4.15.0+) - sn_aia_usecase.base_plan; when omitted, base_plan = the published version's instructions (empty with none). Set it only when it differs
  memoryScope: '', // string, optional - memory scope for team members
  runAs: '', // string, optional - sys_id of the AI User (sys_user, identity_type=ai_agent) to run the workflow as
  dataAccess: {}, // DataAccessConfigWorkflowType, optional (MANDATORY when runAs is not set) - at least one non-empty role list
    // dataAccess: { description?: string, roleMap?: (string | Role | Record<'sys_user_role'>)[] /* role NAMES - preferred */, roleList?: (string | Role | Record<'sys_user_role'>)[] /* role SYS_IDS - legacy */ }
  team: {}, // TeamType, optional - team configuration with members
    // team: { $id (mandatory), name? (default: from workflow name), description? (default: workflow description; SDK v4.15.0+ a set value is written, before it was always overwritten), sysDomain?, members?: (string | Record<'sn_aia_agent'>)[] }
    // members: sys_ids of DEPLOYED agents (query sn_aia_agent), or Now.ref('sn_aia_agent', '<Now.ID key>') for an AiAgent defined in the same project.
    //   A bare Now.ID['key'] of a project agent builds once, then is TS2322 on the next build (keys.ts types it as an sn_aia_agent entry); never agent names
  versions: [], // AIAVersion[], optional - array of version configurations
    // Each version: { name: string, number?: number, instructions?: string, state?: 'draft'|'committed'|'published'|'withdrawn' (default: 'draft'), condition?: string }
  triggerConfig: [], // TriggerConfigType[], optional - add one ONLY when the user chose a trigger, otherwise omit it or use []. New triggers deploy inactive
    // Each trigger:
    //   name: string (mandatory) - unique in the application scope across EVERY project installing into it; an existing name is silently not created.
    //     Start it with the workflow name (e.g. 'Triage Workflow - P1 Created'): the build WARNS otherwise; empty or duplicate names in one workflow are build errors (TS11, SDK v4.15.0+)
    //   channel: string (mandatory) - 'Now Assist Panel' (plain string, resolved to a messaging_channel sys_id); never 'nap' or a Record
    //   objectiveTemplate: string (mandatory) - e.g. 'Triage incident ${number}'
    //   targetTable: TableName (mandatory)
    //   triggerFlowDefinitionType?: 'record_create'|'record_create_or_update'|'record_update'|'email'|'scheduled'|'daily'|'weekly'|'monthly'|'ui_action'
    //     optional in the type since 4.15.0; omit it only for triggers with none on the platform (e.g. on-demand channel triggers), written as ''
    //   triggerCondition?: string (encoded query) - optional in the type since 4.15.0, but the build REQUIRES it for record_create / record_create_or_update / record_update
    //   schedule?: ScheduleConfigWorkflowType - 'daily' needs time, 'weekly' time + runDayOfWeek, 'monthly' time + runDayOfMonth; starting must be 'YYYY-MM-DD HH:MM:SS'
    //   active?: boolean (default false) - since SDK v4.15.0 also drives the trigger-workflow link (sn_aia_trigger_agent_usecase_m2m); before, the link always deployed inactive.
    //     Leave it out on a NEW trigger: a trigger fires only once activated in AI Agent Studio (which generates its trigger flow)
    //   triggerFlow?: string | Record<'sys_hub_flow'> (SDK v4.15.0+) - the platform-generated trigger flow; when omitted, trigger_flow is NOT written.
    //     Keep the active: true + triggerFlow that `now-sdk transform` read from the instance when editing a live trigger
    //   mappingActive?: boolean (SDK v4.15.0+) - active of the link record when it differs from active (transform round-trip; default: active)
    //   mappingObjectiveTemplate?: string (SDK v4.15.0+) - objective_template of the link record when it differs from objectiveTemplate (default: objectiveTemplate)
    //   portal?: string | Record<'sys_now_assist_deployment_channel'>, profile?: string | Record<'sys_now_assist_deployment'> - 32-hex sys_ids of EXISTING records
    //     (the Record<'now_assist_deployment_channel'> / Record<'now_assist_deployment'> forms are @deprecated: no such tables)
    //   description?, enableDiscovery?, notificationScript?, runAs? (user-reference column), runAsScript?, runAsUser?, businessRule?, showNotifications?, domain?, sysOverrides?
    // ScheduleConfigWorkflowType: { runDayOfMonth? (1-31), runDayOfWeek? (1-7, 1=Sunday), repeatInterval? (Duration string), starting? (datetime string), time? (datetime string), triggerStrategy? ('every'|'immediate'|'manual'|'once'|'repeat_every'|'unique_changes'|'') }
}): AiAgenticWorkflow
```
