# AI Agent API example: agent that references its existing execute ACL, with a script tool and a OneExtend capability tool (SDK v4.15.0+)
```typescript
// App scope: x_snc_facilities
import { Acl, AiAgent } from '@servicenow/sdk/core'

// The agent's execute ACL already exists as its own Acl() (for example after `now-sdk transform`).
// Its name must equal the agent internal_name (<sysDomain>.<scope>.<name>), its type must be the
// AI agent ACL type and its operation 'execute'.
Acl({
	$id: Now.ID['office_lookup_agent_acl'],
	type: 'fc55e9f79f8222109570e67e8a0a1c34',
	name: 'global.x_snc_facilities.Office Lookup Agent',
	operation: 'execute',
	roles: ['itil'],
})

AiAgent({
	$id: Now.ID['office_lookup_agent'],
	name: 'Office Lookup Agent',
	description: 'Finds an office location record and summarizes its open facilities requests',
	agentRole: 'Facilities assistant',
	recordType: 'custom',
	// Reference form: no ACL records are generated. Now.ref() takes the Acl's Now.ID key (or a sys_id);
	// passing the Acl() result itself is a type error (TS2322) in SDK 4.15.0
	securityAcl: Now.ref('sys_security_acl', 'office_lookup_agent_acl'),
	// SDK v4.15.0+: written to sn_aia_agent.proficiency only when set (strategy defaults to ReAct)
	proficiency: 'Finding office locations by name and summarizing their open facilities requests',
	dataAccess: {
		roleMap: ['itil'],
	},
	tools: [
		{
			name: 'Lookup Office',
			type: 'crud',
			description: 'Looks up an office location by its exact name',
			executionMode: 'autopilot',
			preMessage: 'Looking up the office...',
			postMessage: 'Office lookup complete.',
			recordType: 'custom',
			inputs: {
				operationName: 'lookup',
				table: 'cmn_location',
				inputFields: [{ name: 'office_name', description: 'Exact office name', mandatory: true }],
				queryCondition: 'name={{office_name}}',
				returnFields: [{ name: 'sys_id' }, { name: 'name' }, { name: 'street' }, { name: 'city' }],
				limit: 1,
			},
		},
		{
			name: 'Count Open Requests',
			type: 'script',
			description: 'Counts open facilities requests for an office',
			// SDK v4.15.0+: sn_aia_tool.description when it must differ from description (also on the m2m record)
			toolDescription: 'Returns the number of active tasks whose location is the given office',
			executionMode: 'autopilot',
			preMessage: 'Counting open requests...',
			postMessage: 'Count complete.',
			recordType: 'custom',
			inputs: [{ name: 'location_sys_id', description: 'sys_id of the office from Lookup Office', mandatory: true }],
			// A string script must end with })(inputs); - })(); or })({}); builds but never receives the inputs.
			// An inline arrow function here is a build error (TS219) since SDK 4.15.0.
			script: `(function(inputs) {
	var count = new GlideAggregate('task');
	count.addQuery('location', inputs.location_sys_id);
	count.addActiveQuery();
	count.addAggregate('COUNT');
	count.query();
	var total = count.next() ? parseInt(count.getAggregate('COUNT'), 10) : 0;
	return { status: 'success', open_requests: total };
})(inputs);`,
		},
		{
			name: 'Summarize Office Notes',
			type: 'capability',
			description: 'Summarizes the office notes with a OneExtend capability',
			executionMode: 'autopilot',
			preMessage: 'Summarizing...',
			postMessage: 'Summary ready.',
			// sys_id of the existing sys_one_extend_capability record (query the instance; do not invent it)
			capabilityId: '6f1c2a3b4d5e6f708192a3b4c5d6e7f8',
			// SDK v4.15.0+: without it the tool targets sn_nowassist_skill_config and fails at run time
			capabilityTable: 'sys_one_extend_capability',
		},
	],
	versionDetails: [
		{
			name: 'v1',
			number: 1,
			instructions: `Step 1: Ask the user for the office name if it is missing. Use the Lookup Office tool with the office name. If no office is found, tell the user and ask for the correct name.
Step 2: Use the Count Open Requests tool with the sys_id of the office from Step 1.
Step 3: Use the Summarize Office Notes tool, then present the office name, address, open request count and summary as bullet points.`,
			state: 'published',
		},
	],
	processingMessage: 'Looking into the office...',
	postProcessingMessage: 'Here is the office summary.',
})
```
