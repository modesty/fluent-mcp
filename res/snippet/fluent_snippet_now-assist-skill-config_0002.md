# NowAssist Skill Config API example: record-based skill on the incident form (glide_record input read with {{input.field}}, no fetch tool)
```typescript
import { NowAssistSkillConfig } from '@servicenow/sdk/core'

// The caller supplies the record (UI Action on the incident form, or the Now Assist Panel on an
// incident page), so the skill takes ONE glide_record input and reads its fields in the prompt as
// {{incident.<field>}}. No tool re-fetches the incident; add tools only for data the record does
// not hold (journal fields such as work_notes need a tool).
export const incidentAnalyzerSkill = NowAssistSkillConfig(
	{
		$id: Now.ID['skill_incident_analyzer'],
		// Skill, prompt and attribute names: letters, numbers and spaces only (build error otherwise)
		name: 'Incident Analyzer',
		shortDescription: 'Analyzes the incident on the form and recommends next steps',
		inputs: [
			{
				$id: Now.ID['skill_incident_analyzer_incident_input'],
				name: 'incident',
				description: 'The incident to analyze',
				dataType: 'glide_record',
				tableName: 'incident',
				mandatory: true,
				// testValues would also require tableSysId: the sys_id of a real test record
			},
		],
		securityControls: {
			// userAccess.roles take role names
			userAccess: { $id: Now.ID['skill_incident_analyzer_user_access'], type: 'roles', roles: ['itil'] },
			// roleMap (role names) when the instance has sys_agent_access_role_mapping; else roleRestrictions (sys_ids)
			roleMap: ['itil'],
		},
		deploymentSettings: {
			// The UI Action passes the current record to the glide_record input
			uiAction: { $id: Now.ID['skill_incident_analyzer_ui_action'], table: 'incident' },
			// On an incident page the record is pre-filled because the page table equals tableName
			nowAssistPanel: {
				enabled: true,
				roles: ['now_assist_panel_user'],
			},
		},
	},
	{
		providers: [
			{
				// Use the approved provider and model the user picked from the instance query
				// (nowassist-skills-advanced-guide, "Provider and Model Configuration"); these values are examples.
				// A provider name the SDK does not map needs providerAPI: { type: 'sys_hub_flow', id: '<provider_implementation>' }.
				provider: 'Now LLM Service',
				prompts: [
					{
						name: 'Analyze Incident',
						versions: [
							{
								$id: Now.ID['skill_incident_analyzer_prompt_v1'],
								// SDK v4.15.0+: a plain string - the model id the instance offers for the chosen provider
								model: 'llm_generic_small_v2',
								temperature: 0.2,
								promptState: 'draft',
								// A plain string: a builder (p) => `...` that never reads p fails the build (TS6133)
								prompt: `## Role
You are an incident analysis specialist.

## Context
Number: {{incident.number}}
Short description: {{incident.short_description}}
Description: {{incident.description}}
Priority: {{incident.priority}}
State: {{incident.state}}
Assignment group: {{incident.assignment_group.name}}

## Instructions
1. Review the incident description and priority.
2. Identify the most likely cause based on the available information.
3. Recommend actionable next steps.

## Output
**Summary:** [Brief overview]
**Likely cause:** [Identified cause or 'Requires investigation']
**Recommendations:** [Numbered action items]`,
							},
						],
					},
				],
			},
		],
	}
)
```
