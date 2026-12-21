# AI Agent API example: IT support agent with tools and versioned instructions
```typescript
import { AiAgent } from '@servicenow/sdk/core'

AiAgent({
	$id: Now.ID['agent_it_support'],
	name: 'IT Support Agent',
	description: 'Handles common IT support requests including password resets, software installations, and access provisioning',
	agentRole: 'IT Support Assistant',
	active: true,
	agentType: 'internal',
	channel: 'nap_and_va',
	recordType: 'custom',
	securityAcl: {
		$id: Now.ID['agent_it_support_acl'],
		type: 'Specific role',
		roles: ['itil'],
	},
	// Dynamic User: the agent runs as the caller, limited to these roles (required when runAsUser is not set)
	dataAccess: {
		roleMap: ['itil'],
	},
	tools: [
		{
			name: 'Reset Password',
			type: 'subflow',
			// sys_id of the existing subflow found by Tool Discovery (query sys_hub_flow, including OOB/global).
			// A Now.ID key that names no record in the project writes an empty target_document.
			subflowId: '4f2a1c9b0e3d4a5b8c7d6e5f4a3b2c1d',
			description: 'Resets user password via identity management subflow',
			executionMode: 'copilot',
		},
		{
			name: 'Lookup User Devices',
			type: 'crud',
			inputs: {
				operationName: 'lookup',
				table: 'cmdb_ci_computer',
				inputFields: [
					{ name: 'assigned_to', description: 'User to look up devices for', mandatory: true },
				],
				returnFields: [
					{ name: 'name' },
					{ name: 'model_id' },
					{ name: 'install_status' },
				],
				limit: 10,
			},
		},
		{
			name: 'Create Access Request',
			type: 'catalog',
			// sys_id of the existing catalog item (query sc_cat_item)
			catalogItemId: '9b8a7c6d5e4f40312a1b0c9d8e7f6a5b',
			description: 'Creates an access provisioning request via service catalog',
		},
	],
	versionDetails: [
		{
			name: 'v1',
			number: 1,
			instructions: 'You are an IT support agent. Help users resolve common IT issues. Always verify user identity before making changes. Escalate complex issues to human agents.',
			state: 'published',
		},
	],
	processingMessage: 'Looking into your IT request...',
	postProcessingMessage: 'Your IT request has been processed. Is there anything else I can help with?',
})
```
