# **Context:** NowAssist Skill Config API spec: creates NowAssist Skill configurations. This is a two-argument function: the first defines the skill (metadata, inputs, outputs, tools, security), the second configures LLM providers and prompts.

```typescript
// Creates a new NowAssist Skill Configuration (two-argument function)
NowAssistSkillConfig(
  // First argument: Skill Definition
  {
    $id: '', // string | guid, mandatory - unique identifier for the skill
    name: '', // string, mandatory - display name shown in skill picker and admin views. Letters, numbers and spaces ONLY: any other character (hyphen, underscore, ':', '&') is a build error ('contains invalid character(s)'); the same rule applies to prompt names and input/output attribute names
    shortDescription: '', // string, optional - brief one-line summary for listings and search
    description: '', // string, optional - detailed explanation shown on skill detail page
    state: '', // 'published', optional - omit for draft state. 'published' is a build error unless at least one prompt version has promptState 'published', which the guides forbid in code - so omit it and publish in Skill Builder
    inputs: [], // InputAttribute[], optional - input attributes for the skill
      // Each input: { $id: Now.ID['...'] (mandatory), name: string (mandatory), dataType: 'string'|'numeric'|'boolean'|'glide_record'|'simple_array'|'json_object'|'json_array' (mandatory, default: 'string'), description?: string, mandatory?: boolean, testValues?: string, truncate?: boolean, tableName?: string (REQUIRED for glide_record), tableSysId?: string | Record (REQUIRED for glide_record only when testValues is set - a test record's sys_id) }
      // glide_record vs string: when the caller supplies the record (UI Action on a form, a flow passing a record, Now Assist Panel on a record page) use ONE glide_record input
      //   (tableName = that table) and read its fields in the prompt as {{input_name.field}} (input name lowercased, spaces -> underscores: 'Incident Record' -> {{incident_record.number}}; dot-walk references: {{incident.assignment_group.name}}; choice fields give the stored value; journal fields need a tool) - never a string number/sys_id input plus a tool that re-fetches it.
      //   A UI Action passes the current record only to the glide_record input; every other input is read from the same-named form field (empty if there is none).
      //   Use a string input plus a lookup tool only when the user types an identifier or criteria (e.g. Now Assist Panel chat).
    outputs: [], // OutputAttribute[], optional - output attributes produced by the skill
      // Each output: { $id: Now.ID['...'] (mandatory), name: string (mandatory), dataType: 'string'|'numeric'|'boolean'|'glide_record'|'simple_array'|'json_object'|'json_array' (mandatory), description?: string, tableName?: string (REQUIRED for glide_record), tableSysId?: string (REQUIRED for glide_record) }
    tools: (t) => ({}), // function, optional - tool graph builder callback. Returns tool handles for type-safe prompt access.
      // Tool types: t.Script(name, config), t.InlineScript(name, config), t.FlowAction(name, config), t.Subflow(name, config), t.Skill(name, config), t.WebSearch(name, config), t.Decision(name, config)
      // Access skill inputs via t.input.fieldName; chain tool dependencies via depends array
      // A tool input value is t.input.<name>, a literal string (including a glide_record field as a mustache literal: '{{incident.caller_id}}'), or previousTool.output
    securityControls: {}, // SecurityControls, MANDATORY - defines user access and role restrictions
      // securityControls: {
      //   userAccess: { $id: Now.ID['...'], type: 'authenticated' } | { $id: Now.ID['...'], type: 'roles', roles: (string | Role | Record<'sys_user_role'>)[] }, // $id mandatory (it identifies the generated sys_security_acl); roles are role NAMES, never sys_ids
      //   // Provide at least one of the following role lists (SDK v4.7.0+):
      //   roleMap?: (string | Role | Record<'sys_user_role'>)[],         // role NAMES - preferred (ZP10/AP3+); maps to `sys_agent_access_role_mapping`
      //   roleRestrictions?: (string | Role | Record<'sys_user_role'>)[] // role SYS_IDS - legacy path; maps to the `role_list` glide_list column
      // }
    skillSettings: {}, // SkillSettings, optional - provider configurations for pre/postprocessing
      // skillSettings: { providers: [{ $id, name, order?, preprocessor | postprocessor (exactly one) }] }
    deploymentSettings: {}, // DeploymentSettings, optional - UI Action, NAP, Flow Action deployment
      // deploymentSettings: { uiAction?: { $id: Now.ID['...'] (mandatory), table: string (mandatory), name?, condition?, active?, script? }, nowAssistPanel?: { enabled: true, roles: string[] }, flowAction?: true, skillFamily?: string }
  },
  // Second argument: Prompt Configuration
  {
    providers: [], // ProviderPromptConfig[], mandatory - at least one provider with prompts
      // Each provider: { provider: string, providerAPI?: { type: 'sys_hub_flow', id: string }, prompts: PromptSettings[], defaultPrompt?: string, defaultPromptVersion?: number }
      // `provider`: the display name (sys_gen_ai_provider.gen_ai_provider) of a provider the instance APPROVES and the user picked (query per nowassist-skills-advanced-guide,
      //   "Provider and Model Configuration"); never pre-select or hardcode one. Any string type-checks (KnownProvider only autocompletes), but the BUILD fails with
      //   'Unknown provider' (TS210) unless the name is in the SDK's built-in provider mapping or providerAPI is set to the provider mapping's provider_implementation flow.
      //   Built-in mapping names (unchanged 4.14.3 -> 4.15.0): 'Now LLM Service', 'Now LLM LTS Generic', 'Azure OpenAI', 'Open AI', 'Google Gemini', 'Google Cloud Vertex AI',
      //   'AWS Claude', 'Amazon Bedrock', 'IBM Watson', 'Perplexity', 'Custom LLM Provider', 'Aleph Alpha'. 'Now LLM Generic' autocompletes but is NOT mapped (build error without providerAPI).
      // Each prompt: { name, versions: [{ $id, model: string, temperature?: number, maxTokens?: number, promptState: 'draft'|'finalized'|'published'|'archived', prompt: string | ((p) => string) }] } — the prompt itself has no $id (TS2353); each version does
      //   prompt `name`: unique across the skill, letters/numbers/spaces only (e.g. 'Service Recommendation LLM Generic', not 'Service Recommendation - LLM Generic')
      //   `model`: plain string (SDK v4.15.0: the per-provider autocomplete list was removed; any string was already accepted) - the sys_generative_ai_model_config.model id
      //     the instance offers for the chosen provider (query it; never hardcode)
      //   promptState: always 'draft' in code - other values cause validation errors before publishing; to change a published prompt, add a new version
      //   The ProviderPromptConfig / PromptSettings third type parameter (TProvider) is @deprecated since SDK v4.15.0 (renamed _TProvider, ignored) - do not pass a third type argument
      // In prompt builder callbacks, access inputs via p.input['name'] and tool outputs via p.tool.ToolName.output; glide_record fields go in as {{input_name.field}}.
      //   A builder (p) => `...` that never reads p fails the build (TS6133 unused parameter) - use a plain string prompt then
    defaultProvider: '', // string, optional - name of default provider (must match a provider's name)
  }
): NowAssistSkillConfig
```
