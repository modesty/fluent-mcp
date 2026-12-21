# AI Agentic Workflow API example: incident triage workflow with team and triggers
```typescript
import { AiAgent, AiAgenticWorkflow } from '@servicenow/sdk/core'

// Member agent defined in the same project: reference it with Now.ref('sn_aia_agent', '<its Now.ID key>').
// A bare Now.ID['key'] in members builds once, then fails with TS2322 when keys.ts types the key on the next build.
// For an agent that is already deployed, use its sys_id from a query on sn_aia_agent instead.
AiAgent({
	$id: Now.ID['agent_incident_categorizer'],
	name: 'Incident Categorization Agent',
	description: 'Categorizes incidents and suggests the assignment group',
	agentRole: 'Incident categorization specialist',
	recordType: 'custom',
	securityAcl: {
		$id: Now.ID['agent_incident_categorizer_acl'],
		type: 'Specific role',
		roles: ['itil'],
	},
	dataAccess: {
		roleMap: ['itil'],
	},
	versionDetails: [
		{
			name: 'v1',
			number: 1,
			instructions: 'Read the incident from the task, set its category, and suggest an assignment group based on the short description.',
			state: 'published',
		},
	],
	processingMessage: 'Categorizing the incident...',
	postProcessingMessage: 'Categorization complete.',
})

AiAgenticWorkflow({
	$id: Now.ID['workflow_incident_triage'],
	name: 'Incident Triage Workflow',
	description: 'Automated workflow for triaging incoming incidents by analyzing symptoms, categorizing, and routing to appropriate teams',
	active: true,
	executionMode: 'copilot',
	recordType: 'custom',
	securityAcl: {
		$id: Now.ID['workflow_incident_triage_acl'],
		type: 'Specific role',
		roles: ['itil'],
	},
	team: {
		$id: Now.ID['team_incident_triage'],
		name: 'Incident Triage Team',
		// description defaults to the workflow description; set it only when it differs (written since SDK 4.15.0)
		description: 'Team of agents that collaborate on incident triage',
		members: [Now.ref('sn_aia_agent', 'agent_incident_categorizer')],
	},
	versions: [
		{
			name: 'v1',
			number: 1,
			instructions: 'Analyze incoming incidents, categorize by type, set priority based on impact and urgency, then route to the appropriate support team.',
			state: 'published',
		},
	],
	// Present only because the user chose a record-create trigger; otherwise use triggerConfig: []
	triggerConfig: [
		{
			// Unique in the scope and prefixed with the workflow name (the build warns otherwise)
			name: 'Incident Triage Workflow - New P1 or P2 Incident',
			description: 'Triggers workflow when a new P1 or P2 incident is created',
			channel: 'Now Assist Panel',
			// active is omitted: new triggers deploy inactive and are activated in AI Agent Studio,
			// which generates their trigger flow
			targetTable: 'incident',
			triggerFlowDefinitionType: 'record_create',
			triggerCondition: 'priority=1^ORpriority=2',
			objectiveTemplate: 'Triage incident ${number}',
			runAs: 'caller_id',
		},
	],
	dataAccess: {
		description: 'Access for incident triage roles',
		roleMap: ['itil', 'incident_manager'],
	},
})
```
