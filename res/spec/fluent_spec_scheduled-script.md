# **Context**: Scheduled Script spec: creates a Scheduled Script Execution (`sysauto_script`; earlier repo text naming `sys_script_execution` was wrong) in ServiceNow using the dedicated `ScheduledScript` Fluent API.

```typescript
// Creates a new Scheduled Script Execution using the Fluent API
import { ScheduledScript } from '@servicenow/sdk/core'

ScheduledScript({
  $id: '', // string | guid, mandatory
  name: '', // string, optional - display name of the scheduled script
  script: '', // string, optional - script to execute (supports Now.include() for external files)
  active: true, // boolean, optional - whether the scheduled job is active (default: true)
  conditional: false, // boolean, optional - if true, job only runs when condition evaluates to true (default: false)
  condition: '', // string, optional - script-based condition, evaluated only when conditional is true
  frequency: '', // RunType, optional - frequency at which the job runs
    // Valid values: 'daily' | 'weekly' | 'monthly' | 'periodically' | 'once' | 'on_demand' | 'day_and_month_in_year' | 'day_week_month_year' | 'week_in_month' | 'business_calendar_start' | 'business_calendar_end'
  timeZone: '', // 'floating' | TimeZone, optional - time zone in which the job runs (default: 'floating')
  dayOfWeek: '', // 'monday'|'tuesday'|'wednesday'|'thursday'|'friday'|'saturday'|'sunday', optional - specific day for weekly jobs
  daysOfWeek: [], // DayOfWeek[], optional - multiple days of the week (array, at least one element)
  dayOfMonth: 1, // number (1-31), optional - day of month for monthly jobs
  weekInMonth: 1, // number (1-6), optional - week within the month (1=First through 6=Sixth)
  month: 1, // number (1-12), optional - month for yearly jobs
  executionTime: { hours: 0, minutes: 0, seconds: 0 }, // TimeOfDay, optional - time of day when the job runs ({ hours?, minutes?, seconds? })
  executionInterval: { days: 0, hours: 0, minutes: 0, seconds: 0 }, // Duration, optional - interval between runs for periodic jobs ({ days?, hours?, minutes?, seconds? })
    // Required (build error) only for an ACTIVE 'periodically' job (`active` true or omitted); since SDK v4.15.0 an inactive one may omit it.
    // SDK v4.15.0+: a zero interval on an active 'periodically' job is a build warning (no effective repeat) — use a non-zero Duration.
  executionStart: '', // string, optional - date/time when the job should start running ('YYYY-MM-DD HH:MM:SS')
    // SDK v4.15.0+: a BUILD ERROR for a recurring job (any frequency except 'once'/'on_demand') when it falls within 24 hours of the Unix epoch
    // (1970-01-01 00:00:00 UTC, after converting from timeZone): the scheduler can then run it on every tick. Omit it or use a current/future date.
    // Omitted, it is written empty (no auto-filled current date).
  executionEnd: '', // string, optional - date/time when the job should stop running
  offset: { days: 0, hours: 0, minutes: 0, seconds: 0 }, // Duration, optional - offset duration from the scheduled time
  offsetType: '', // 'future' | 'past', optional - direction of offset: 'future' runs AFTER the scheduled time, 'past' BEFORE it
    // WARNING — changed meaning (rebuild change, SDK v4.15.0): 'future' now writes offset_type=1 and 'past' offset_type=2, matching the platform
    // choices (1 = Future, 2 = Past). SDK v4.14.3 and earlier wrote the REVERSE ('past' -> 1, 'future' -> 2), and transform mapped them back the
    // same reversed way. Source transformed with an earlier SDK therefore now builds the opposite direction: re-run transform, or swap
    // 'past' and 'future', to keep what the instance currently does. Hand-written source now gets the documented direction.
  runAs: '', // string | Record<'sys_user'>, optional - user whose credentials are used to execute the job
  userTimeZone: '', // TimeZone, optional - time zone context for GlideDateTime calculations inside the script
  maxDrift: { days: 0, hours: 0, minutes: 0, seconds: 0 }, // Duration, optional - maximum time the job can drift before being cancelled
  repeatEvery: 1, // number, optional - for recurring types, repeat only every Nth occurrence
  upgradeSafe: false, // boolean, optional - preserve during upgrades (default: false)
  advanced: false, // boolean, optional - whether the job can run in advanced mode (default: false)
  businessCalendar: '', // string | Record<'business_calendar'>, optional - reference to business calendar for calendar-based scheduling
  protectionPolicy: '', // 'read' | 'protected', optional - protection level for this scheduled job
  $meta: { installMethod: 'once' }, // optional: { installMethod?: 'first install' | 'demo' | 'once', useEsLatest?: boolean } — 'first install' -> unload, 'demo' -> unload.demo, 'once' -> apply_once; useEsLatest runs the script with the latest ECMAScript version instead of the app default
})
```
