# RestMessage API example: mutual authentication (mTLS) on one function and OAuth 2.0 token retrieval through a MID Server on another (SDK v4.15.0+)
```typescript
import { RestMessage } from '@servicenow/sdk/core'

// Profiles and MID Servers already exist on the instance: look up their sys_ids and reference them
// (a sys_id string, or Now.ref('<table>', '<sys_id>')); do not recreate them in source.
RestMessage({
	$id: Now.ID['reports-api'],
	name: 'Reports API',
	endpoint: 'https://reports.example.com/api',
	description: 'Partner reports API: reports over mTLS, tokens fetched through a MID Server',
	functions: [
		{
			name: 'getReport',
			httpMethod: 'GET',
			endpoint: 'https://reports.example.com/api/reports/${reportId}',
			variables: [{ $id: Now.ID['reports-get-var-report-id'], name: 'reportId' }],
			// mTLS is independent of authenticationType. Leaving useMutualAuth out would keep the instance value;
			// set false to turn it off.
			useMutualAuth: true,
			mutualAuthProfile: Now.ref('sys_protocol_profile', '3f6dc01abe1e480b822f908cf342cf50'), // mutual authentication profile
		},
		{
			name: 'getToken',
			httpMethod: 'POST',
			endpoint: 'https://auth.example.com/oauth/token',
			authenticationType: 'oauth2',
			oauthProfile: '56c2b66d48684f48b38a9e2c59a9d9ed', // sys_id of an oauth_entity_profile
			// The MID Server that fetches the OAuth token ("Use OAuth via MID Server"). Not compatible with useMutualAuth.
			// midServer (not set here) would route the request itself through a MID Server.
			oauthMidServer: '94e1754cc5304dc7ae5495b28270695f', // sys_id of an ecc_agent
		},
	],
})
```
