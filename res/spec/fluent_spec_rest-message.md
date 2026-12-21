# **Context:** RestMessage API spec (SDK v4.8.0+): Creates outbound HTTP integrations (`sys_rest_message`) with a base URL, shared authentication, shared headers, and one or more callable HTTP-method functions (`sys_rest_message_fn`) invokable from server-side scripts via `sn_ws.RESTMessageV2('<name>', '<function>')`. Functions support `${varName}` substitution in endpoint, body, headers, and query params.

```typescript
// Creates a new outbound REST Message (`sys_rest_message`). Import from '@servicenow/sdk/core'.
RestMessage({
 $id: '', // Now.ID, mandatory - unique stable identifier (Now.ID['key']); hashed to sys_id at build time
 name: '', // string, mandatory - display name; first arg to RESTMessageV2('name','fn'). Case-sensitive. Max 40 chars
 endpoint: '', // string, mandatory - base URL; supports ${varName}. Max 200 chars
 description: '', // string, optional (default '') - human-readable purpose. Max 1000 chars
 authenticationType: 'noAuthentication', // 'noAuthentication' | 'basic' | 'oauth2', optional (default 'noAuthentication')
 basicAuthProfile: '', // string | Record<'sys_auth_profile_basic'>, optional - the Basic auth profile: its sys_id or (SDK v4.15.0+) a Record. REQUIRED when authenticationType is 'basic'
 oauthProfile: '', // string | Record<'oauth_entity_profile'>, optional - the OAuth profile: its sys_id or (SDK v4.15.0+) a Record. REQUIRED when authenticationType is 'oauth2'
   // WARNING (rebuild change, SDK v4.15.0): both profile columns are now written EXACTLY as the source says, whatever authenticationType is
   // (the UI hides a non-matching profile but keeps it). Through SDK v4.14.3 the build blanked a profile that did not match the type.
   // A profile that does not match the type is not used for authentication (build hint): remove it, or set the matching type.
 useMutualAuth: false, // boolean, optional (SDK v4.15.0+) - send requests with mutual authentication (mTLS) using `mutualAuthProfile`; independent of authenticationType.
   // Omitted from the XML when unset, so leaving it out KEEPS the instance value (a new record starts at false): set false to turn it off.
 mutualAuthProfile: '', // string | Record<'sys_protocol_profile'>, optional (SDK v4.15.0+) - the mutual authentication profile (`protocol_name` column) used when
   // useMutualAuth is true; kept as written even when it is not. Omitted from the XML when unset (keeps the instance value); '' clears it.
 access: 'packagePrivate', // 'packagePrivate' | 'public', optional (default 'packagePrivate')
 headers: [ // RestMessageHeader[], optional - message-level headers sent with EVERY function
   { $id: '', name: 'Content-Type', value: 'application/json' }, // $id (Now.ID) + name (≤80) + value (≤1000, supports ${var}) all required
 ],
 functions: [ // RestMessageFn[], optional - HTTP operations; include at least one for a useful definition
   {
     name: '', // string, mandatory - operation name; 2nd arg to RESTMessageV2. Case-sensitive. Max 100. Unique within the message
     httpMethod: 'GET', // 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' (uppercase), mandatory
     endpoint: '', // string, optional - full URL override for this function (supports ${var}). Max 200. Inherits base when omitted
     content: '', // string, optional (default '') - request body template with ${varName}. Use for POST/PUT/PATCH. Max 4000
     authenticationType: 'inheritFromParent', // 'inheritFromParent' | 'noAuthentication' | 'basic' | 'oauth2', optional (default inheritFromParent)
     basicAuthProfile: '', // string | Record<'sys_auth_profile_basic'>, optional - overrides parent Basic profile for this function only (written as given, see above)
     oauthProfile: '', // string | Record<'oauth_entity_profile'>, optional - overrides parent OAuth profile for this function only (written as given, see above)
     oauthMidServer: '', // string | Record<'ecc_agent'>, optional (SDK v4.15.0+) - the MID Server that FETCHES THE OAUTH TOKEN ("Use OAuth via MID Server",
       // `use_auth_mid_server`). Applies when the function uses OAuth 2.0 (its own or inherited). Function-level only. NOT compatible with
       // useMutualAuth (build warning). Distinct from midServer, which routes the request itself. Omitted from the XML when unset.
     useMutualAuth: false, // boolean, optional (SDK v4.15.0+) - as on the message, per function
     mutualAuthProfile: '', // string | Record<'sys_protocol_profile'>, optional (SDK v4.15.0+) - as on the message, per function
     midServer: '', // string | Record<'ecc_agent'>, optional - the `ecc_agent` that ROUTES this function's requests (its sys_id or, SDK v4.15.0+, a Record)
     lock: false, // boolean, optional (default false) - prevents editing this function on the instance
     headers: [ // RestMessageFnHeader[], optional - function-specific headers, ADDED to (not replacing) message-level headers
       { $id: '', name: '', value: '' }, // $id + name (≤80) + value (≤1000) all required
     ],
     variables: [ // RestMessageParamSubstitution[], optional - declares the ${varName} placeholders used by this function
       { $id: '', name: 'city', escapeType: 'noEscaping' }, // $id + name (≤80) required; escapeType 'noEscaping' (default, JSON) | 'escapeXml' (XML)
     ],
     queryParams: [ // RestMessageQueryParam[], optional - URL query params appended as ?key=value
       { $id: '', name: 'name', value: '${city}', order: 1 }, // $id + name (≤80) required; value (≤1000, static or ${var}) + order (default 0) optional
     ],
   },
 ],
}): RestMessage // returns a RestMessage object

// Runtime note: setStringParameter(name, value) XML-escapes regardless of escapeType. For JSON payloads always use
// setStringParameterNoEscape(name, value). mTLS (useMutualAuth + mutualAuthProfile) and OAuth-via-MID (oauthMidServer) are exposed
// since SDK v4.15.0 (earlier versions did not expose them).
// Record references: a sys_id string, Now.ref('<table>', '<sys_id>'), or a Record() variable all write that record's sys_id.
// Profiles and MID Servers normally already exist on the instance: reference them, do not recreate them (a profile Record would
// put credentials in source).
```
