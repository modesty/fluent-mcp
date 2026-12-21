# AI Agentic Workflow API example: workflow that references its existing execute ACL and sets its own base plan (SDK v4.15.0+)
```typescript
// App scope: x_snc_triage
import { Acl, AiAgent, AiAgenticWorkflow } from '@servicenow/sdk/core'

// The workflow's execute ACL already exists as its own Acl() (for example after `now-sdk transform`).
// Its name must equal the workflow internal_name (<sysDomain>.<scope>.<name>), its type must be the
// AI agentic workflow ACL type and its operation 'execute'.
Acl({
	$id: Now.ID['change_review_workflow_acl'],
	type: 'd9eb25b39fc222109570e67e8a0a1c6a',
	name: 'global.x_snc_triage.Change Review Workflow',
	operation: 'execute',
	roles: ['itil'],
})

AiAgent({
	$id: Now.ID['agent_change_reviewer'],
	name: 'Change Review Agent',
	description: 'Reviews a change request and summarizes its risk and implementation plan',
	agentRole: 'Change review specialist',
	recordType: 'custom',
	securityAcl: {
		$id: Now.ID['agent_change_reviewer_acl'],
		type: 'Any authenticated user',
		// SDK v4.15.0+: optional roles - the ACL then requires authentication and one of these roles
		roles: ['itil'],
	},
	dataAccess: {
		roleMap: ['itil'],
	},
	versionDetails: [
		{
			name: 'v1',
			number: 1,
			instructions: 'Read the change request from the task. Summarize its risk, impact and implementation plan as bullet points.',
			state: 'published',
		},
	],
	processingMessage: 'Reviewing the change...',
	postProcessingMessage: 'Change review complete.',
})

AiAgenticWorkflow({
	$id: Now.ID['workflow_change_review'],
	name: 'Change Review Workflow',
	description: 'Reviews change requests and summarizes risk for the change manager',
	recordType: 'custom',
	executionMode: 'copilot',
	// Reference form: no ACL records are generated. Now.ref() takes the Acl's Now.ID key (or a sys_id);
	// passing the Acl() result itself is a type error (TS2322) in SDK 4.15.0
	securityAcl: Now.ref('sys_security_acl', 'change_review_workflow_acl'),
	// Without basePlan, base_plan is the published version's instructions; set it only when it differs
	basePlan: 'Review the change request, then summarize risk, impact and the implementation plan.',
	team: {
		$id: Now.ID['team_change_review'],
		name: 'Change Review Team',
		members: [Now.ref('sn_aia_agent', 'agent_change_reviewer')],
	},
	versions: [
		{
			name: 'v1',
			number: 1,
			instructions: 'Use the Change Review Agent to review the change request in the task and present its summary.',
			state: 'published',
		},
	],
	dataAccess: {
		roleMap: ['itil'],
	},
})
```
