# **Context:** AI Agent API spec: creates AI Agent definitions (sn_aia_agent) for ServiceNow's AI Agent Studio. AI Agents are autonomous entities that can perform tasks, make decisions, and interact with users and systems.

```typescript
// Creates a new AI Agent definition
AiAgent({
  $id: '', // string | guid, mandatory - unique identifier for the AI agent
  name: '', // string, mandatory - human-readable name shown in the UI, must be unique within scope
  description: '', // string, mandatory - brief explanation of what the agent does and when to use it
  agentRole: '', // string, mandatory - describes the agent's role or purpose (e.g., 'IT Support Assistant', 'HR Onboarding Guide')
  securityAcl: {}, // SecurityAclUserAccessConfig | Record<'sys_security_acl'>, MANDATORY - who can invoke the agent (the `execute` ACL; it grants NO table data access)
    // Inline form (generates `sys_security_acl` + `sys_security_acl_role`; ACL name = internal_name `<sysDomain>.<scope>.<name>`):
    //   { $id: Now.ID['…'], type: 'Specific role', roles: [...] }             // roles REQUIRED (names or sys_ids)
    //   { $id: Now.ID['…'], type: 'Any authenticated user', roles?: [...] }   // optional roles (SDK v4.15.0+): authenticated AND one of the roles
    //   { $id: Now.ID['…'], type: 'Public' }                                  // anyone, no auth; decisionType 'deny' is a build error
    //   { $id: Now.ID['…'], type: 'Security attribute', securityAttribute: '<32-hex sys_security_attribute sys_id>', roles?: [...] } // (SDK v4.15.0+)
    //   Optional on every type (SDK v4.15.0+) - leave them out for a new ACL: decisionType ('allow' default | 'deny'), localOrExisting ('Existing' default | 'Local'),
    //   active (true), adminOverrides (true), advanced (false), condition (encoded query), script (advanced ACL script)
    // Reference form (SDK v4.15.0+) - an execute ACL that already exists; NO ACL records are generated:
    //   Now.ref('sys_security_acl', '<sys_id>') or Now.ref('sys_security_acl', '<Now.ID key of a standalone Acl() in this project>')
    //   The ACL must be this agent's execute ACL: name = internal_name, type = the AI agent ACL type ('fc55e9f79f8222109570e67e8a0a1c34'), operation 'execute'.
    //   A sys_id or key the project does not define only WARNS (TS213) and is written as-is: a key that is not defined writes the literal key (dead reference).
    //   WARNING: passing the Acl() variable itself (securityAcl: myAcl) is TS2322 in 4.15.0 despite the release note (the build checks name/type/operation only when it gets one) - use Now.ref() with the Acl's Now.ID key. A Record({ table: 'sys_security_acl', ... }) variable also type-checks.
  active: true, // boolean, optional - controls whether the agent is available for use (default: true)
  protectionPolicy: '', // 'read' | 'protected', optional (SDK v4.9.0+) - post-install access control for other developers: 'read' = others can view but not change the configuration; 'protected' = others cannot change the record; omit to allow customization
  agentDescriptor: '', // AiAgentDescriptorType | '', optional (SDK v4.7.0+) - classifies how the agent was created / its access requirement; set on `sn_aia_agent_config`
    // Values: 'require_caller_id' | 'created_by_ai_agent_advisor' | 'created_by_build_agent'. Defaults to ''
  agentType: '', // 'internal' | 'external' | 'voice' | 'aia_internal', optional - specifies agent type (default: 'internal')
  channel: '', // 'nap' | 'nap_and_va', optional - where the agent is ELIGIBLE to run: Now Assist Panel only or Panel + Virtual Agent (default: 'nap_and_va'). Eligibility only: it does not link the agent to a Virtual Agent assistant/deployment (enable it for the assistant in AI Agent Studio)
  advancedMode: false, // boolean, optional - enables advanced configuration options (default: false)
  agentLearning: false, // boolean, optional - allows the agent to learn from interactions and improve over time (default: false)
  agentConfigSysOverrides: '', // string | Record<'sn_aia_agent_config'>, optional - reference to overrides for agent config
  compiledHandbook: '', // string, optional - compiled handbook for the agent
  condition: '', // string, optional - condition table reference
  contextProcessingScript: '', // function | string, optional - server-side script that transforms or enriches context before agent executes (supports Now.include())
  dataAccess: {}, // DataAccessConfigType, optional (MANDATORY when runAsUser is NOT set) - which roles the agent inherits from the invoking user
    // Provide at least one of (SDK v4.7.0+):
    //   roleMap: [],  // string[] of role NAMES (e.g. ['itil','admin']) - preferred; resolved at build time via `sys_agent_access_role_mapping`
    //   roleList: [], // string[] of role SYS_IDS (e.g. ['282bf1fac6112285017366cb5f867469']) - legacy path
    //   description: '' // string, optional
  docUrl: '', // string, optional - link to external documentation or help content
  external: false, // boolean, optional - whether the agent is external
  externalAgentConfiguration: '', // string | Record<'sn_aia_external_agent_configuration'>, optional - reference to external agent configuration
  iconUrl: '', // string, optional - URL to custom icon image representing this agent in the UI
  parent: '', // string | Record<'sn_aia_agent'>, optional - reference to parent AI Agent
  postProcessingMessage: '', // string, optional - message shown to users after the agent finishes execution
  processingMessage: '', // string, optional - message shown to users while the agent is working
  public: false, // boolean, optional - controls whether the agent appears in public catalogs (default: false)
  recordType: '', // 'template' | 'aia_internal' | 'custom' | 'promoted', optional - classifies the agent's lifecycle stage (default: 'template')
  runAsUser: '', // string | Record<'sys_user'>, optional - specifies which user's permissions the agent uses when accessing data
  sourceId: '', // string | Record<'sn_aia_agent'>, optional - reference to the source agent (for cloned agents)
  sysDomain: '', // string, optional - domain ID
  strategy: '', // string | Record<'sn_aia_strategy'>, optional (SDK v4.15.0+) - reasoning strategy sys_id; default ReAct 'f0bff21f9f13c6108f431597d90a1c74' (before 4.15.0 always written as ReAct)
  proficiency: '', // string, optional (SDK v4.15.0+) - what the agent is good at (sn_aia_agent.proficiency); not written when omitted
  research: false, // boolean, optional (SDK v4.15.0+) - marks a research agent (sn_aia_agent.research); not written when omitted
  memoryCategories: [], // ('device_and_software' | 'meetings_and_events' | 'projects' | 'workplace')[], optional - categories of long-term memory the agent can access
  tools: [], // AiAgentToolDetailsType[], optional - array of tools and capabilities available to the agent (see tool types below)
  triggerConfig: [], // AiAgentTriggerConfigType[], optional - automatic execution; add one ONLY when the user chose a trigger, otherwise omit it or use []. New triggers deploy inactive (see below)
  versionDetails: [], // AiAgentVersionDetailsType[], optional - manages multiple versions of agent instructions for A/B testing and gradual rollouts
}): AiAgent

// Tool types (discriminated union based on 'type' field):
// - type: 'crud' — CRUD database operations, requires 'inputs' (ToolInputType with operationName, table, inputFields)
// - type: 'script' — custom script logic, requires 'script', optional 'inputs' (ToolInputField[])
//     script: a string (inline or Now.include()) that is `(function(inputs) { ... })(inputs);` and ENDS with `})(inputs);` - `})();` or `})({});`
//     builds without error but the function never receives the inputs at run time; or a named function imported from a server module
//     (called with `inputs` automatically, SDK v4.15.0+). An inline arrow function / function expression is a build error (TS219, SDK v4.15.0+)
// - type: 'capability' — requires 'capabilityId' (sys_id | Record<'sn_nowassist_skill_config'> | Record<'sys_one_extend_capability'>)
//     capabilityTable?: 'sn_nowassist_skill_config' (default) | 'sys_one_extend_capability' (SDK v4.15.0+) - written to sn_aia_tool.target_document_table;
//     set it for a OneExtend capability given by plain sys_id (else the tool points at sn_nowassist_skill_config and fails at run time);
//     not needed for a Record/Now.ref capabilityId (its table is used; a different capabilityTable is a build error)
//     script?: optional (SDK v4.15.0+) - stored on sn_aia_tool.script, same rules as a 'script' tool
// - type: 'subflow' — references a Flow Designer subflow, requires 'subflowId'
// - type: 'action' — references a Flow Designer action, requires 'flowActionId'
// - type: 'catalog' — references a Service Catalog item, requires 'catalogItemId'
// - type: 'topic' — references a Virtual Agent topic, requires 'virtualAgentId'
// - type: 'topic_block' — references a Virtual Agent topic block, requires 'virtualAgentId'
// - type: 'web_automation' — OOB web search tool (only for public information the instance does not store)
// - type: 'knowledge_graph' — OOB knowledge graph tool; optional inputs: { name, description?, value? }[] stored as-is on sn_aia_agent_tool_m2m.inputs (SDK v4.15.0+, default [])
// - type: 'file_upload' — OOB file uploader tool
// - type: 'search_retrieval' — OOB RAG search retrieval tool, optional inputs: RagInputType (searchType, searchProfile, sources?, fields?, searchResultsLimit?)
//     NOTE: `type: 'rag'` is TS2322 (not in the tool union, 4.14.3 and 4.15.0) even though the tools guide's RAG example uses it - write 'search_retrieval'.
//     Every semanticIndexes value must be a semantic_field_name from the instance's ais_semantic_index_configuration (an invented name deploys and returns nothing)
// - type: 'deep_research' | 'desktop_automation' | 'mcp' — other OOB tools, no extra fields
// Common tool fields: name (mandatory), description, toolDescription, active, displayOutput, executionMode ('autopilot'|'copilot'), maxAutoExecutions, outputTransformationStrategy, postMessage, preMessage, preRun, postProcessingScript, recordType, timeout, toolAttributes, widgets
//   description is written to BOTH sn_aia_tool and sn_aia_agent_tool_m2m; toolDescription (SDK v4.15.0+) overrides sn_aia_tool.description only (ignored for OOB tools)

// AiAgentTriggerConfigType (sn_aia_trigger_configuration + sn_aia_trigger_agent_usecase_m2m link):
// - name: string, mandatory - unique in the application scope across EVERY project installing into it (internal name `<domain>.<scope>.<name>`);
//     an existing name is silently not created on install. Start it with the agent name (e.g. 'Incident Agent - P1 Created'): the build WARNS otherwise.
//     Empty or duplicate names within one agent are build errors (TS11, SDK v4.15.0+). Renaming an installed trigger installs a new record.
// - channel: string, mandatory - 'nap' / 'nap_and_va' for agents
// - objectiveTemplate: string, mandatory; targetTable: TableName, mandatory
// - triggerFlowDefinitionType?: 'record_create' | 'record_create_or_update' | 'record_update' | 'email' | 'scheduled' | 'daily' | 'weekly' | 'monthly'
//     optional in the type since 4.15.0; omit it only for triggers that have none on the platform (written as '')
// - triggerCondition?: string (encoded query) - optional since 4.15.0 and not checked for agents, but strongly recommended for record_* types
// - schedule?: { runDayOfMonth?, runDayOfWeek? (1=Sunday), repeatInterval?, starting?, time?, triggerStrategy? } - SDK v4.15.0+ validates agent triggers:
//     'daily' needs schedule.time, 'weekly' time + runDayOfWeek, 'monthly' time + runDayOfMonth, 'email' needs targetTable
// - active?: boolean (default false) - also drives the link record. Leave it out on a NEW trigger: it fires only once activated in AI Agent Studio,
//     which generates its trigger flow; keep `active: true` + `triggerFlow` that `now-sdk transform` read from the instance when editing a live trigger
// - triggerFlow?: string | Record<'sys_hub_flow'> - the platform-generated trigger flow; when omitted, trigger_flow is NOT written (SDK v4.15.0+;
//     before, an empty <trigger_flow/> on reinstall cleared the generated flow)
// - portal?: string | Record<'sys_now_assist_deployment_channel'>; profile?: string | Record<'sys_now_assist_deployment'> - reference EXISTING records
//     (the Record<'now_assist_deployment_channel'> / Record<'now_assist_deployment'> forms are @deprecated: no such tables)
// - runAs?, runAsScript?, runAsUser?, businessRule?, notificationScript?, description?, domain?, enableDiscovery?, showNotifications?, sysOverrides?,
//   m2mSysOverrides?, usecase?, usecaseDiscovery?

// AiAgentVersionDetailsType:
// - name: string — version name
// - number?: number — version number
// - instructions?: string — version-specific instructions
// - state?: 'draft' | 'committed' | 'published' | 'withdrawn' (default: 'draft')
// - condition?: string — condition for version activation
```
