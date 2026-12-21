# Scheduled Script API example: daily job shifted 30 minutes after its scheduled time with offset + offsetType 'future' (offset_type=1 since SDK v4.15.0)
```typescript
import { ScheduledScript } from '@servicenow/sdk/core'

// Scheduled for 08:00, runs at 08:30. 'future' runs AFTER the scheduled time and 'past' BEFORE it.
// SDK v4.15.0 changed what these build to ('future' -> offset_type 1, 'past' -> 2, as the platform defines them);
// source transformed with an earlier SDK had them reversed, so re-transform it or swap the two values.
ScheduledScript({
	$id: Now.ID['scheduledscript9'],
	name: 'delayed daily scheduled script execution',
	active: true,
	frequency: 'daily',
	timeZone: 'US/Eastern',
	executionTime: { hours: 8, minutes: 0, seconds: 0 },
	offset: { minutes: 30 },
	offsetType: 'future',
	script: `gs.info("Delayed daily job ran at: " + new GlideDateTime().getDisplayValue());`
})
```
