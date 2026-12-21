# Instructions for Fluent Assessment API
Always reference the Assessment API specifications for more details.
1. Import `Assessment` from `@servicenow/sdk/core` (SDK v4.12.0+). One `Assessment()` call writes the definition row (`asmt_metric_type`) plus every category (`asmt_metric_category`), metric (`asmt_metric`) and answer option (`asmt_metric_definition`), wiring the `metric_type`, `category` and `metric` foreign keys from the nesting. Never author those tables separately with `Record()`, and never set the foreign keys by hand.
2. **When to use it.** Use `Assessment` to **evaluate and score records** on a target `table` — vendors, CIs, services, projects — with weighted, normalized results. Use it with `evaluationMethod: 'survey'` to **collect unscored feedback** such as CSAT, NPS or onboarding questions.
3. **When NOT to use it.**
   - For **change-request risk**, use `RiskAssessment` instead (see the `risk-assessment` instructions, `get_fluent_knowledge` kind `instruct`).
   - Quizzes, attestations, test plans and vendor-risk assessments are not authorable: `evaluationMethod` accepts **only** `'assessment'` or `'survey'`.
   - It is not a delivery mechanism (see rule 17).
4. **Set `evaluationMethod` explicitly, every time.** Omitting it means `'assessment'`, which makes `table` and `scaleFactor` mandatory. A survey **must** say `evaluationMethod: 'survey'`.
   - Do not copy the SDK's own "Scored Onboarding Survey" and "Minimal Survey" API-doc examples, or the JSDoc example on the `Assessment` type. All three omit `scaleFactor` without being surveys, so they **fail `now-sdk build`**.
   - A survey gets no business rules. The build forces the definition row's table to `asmt_metric_type` and its `condition` to the survey's own sys_id, so do not set `table` or `condition` on a survey.
5. **A scored assessment needs `table` and an integer `scaleFactor`.** This is enforced by **build diagnostics, not by the type**: both are optional in TypeScript. The messages are "'table' is required when 'evaluationMethod' is 'assessment' (the default).", "'scaleFactor' is required when 'evaluationMethod' is 'assessment' (the default)." and "'scaleFactor' must be an integer.". Use 1, 10 or 100.
6. **Know what the build checks.** As verified against SDK v4.14.0, `now-sdk build` reports TypeScript errors in `.now.ts` files, and it does not print hints — only errors and warnings.
   - The build catches the diagnostics in rules 5, 9, 13 and 15.
   - It also fails on the `dataType` discriminated-union errors: a branch field on the wrong `dataType` (e.g. `min` on `'yesNo'`, TS2353), a `'reference'` metric without `referenceTable` (TS2322), or a missing `dataType`.
   - The type marks `table` and `scaleFactor` optional, so only the build diagnostics in rule 5 catch a missing one — an IDE shows no error for it.
7. **"Conditions" are encoded-query strings, nothing more.** The SDK 4.12.0 release note says the API includes "post-deployment steps and conditions". There is no "post-deployment steps" API, no condition object, and no "asmt_condition" table. There are three levels of scoping:
   - The assessment `condition` decides which `table` records get assessed at all; the generated trigger rule evaluates it.
   - A category `filter` scopes one section.
   - A metric `condition` decides whether one question applies.

   The build appends `^EQ` to the assessment `condition` and category `filter`, but writes a metric `condition` verbatim.
8. **Always set `condition` and every category `filter` explicitly, even for broad scope** (e.g. `'active=true'`). Empty means every record on `table`. Keep each `filter` a **subset** of `condition`: a disjoint filter leaves that category with zero assessable records, which blocks assignment to assessors with no error.
9. **Answer options.**
   - `definitions` keys are the stored numeric `value`, so they must be **integer strings** (`'1'`, `'-2'`). `'abc'` or `'1.5'` is a build error.
   - Definitions coalesce on (metric, value), so never give them an `$id`.
   - A `numericScale` metric with no `definitions` auto-generates one option per integer from `min` to `max` (default 0..10, which is 11 rows). A reversed range silently generates none.
   - `definitions` is only meaningful for choice, likertScale, numericScale, imageScale, multipleSelection and ranking metrics. The type does not stop you putting it elsewhere.
10. **Silent data-loss trap: always use the ARRAY form for `displayedWhen`, `correctAnswerChoice` and `displayedWhenTemplate`.** The type also accepts a bare string, but **the string form is silently written empty** by the build, so the reveal condition or correct answer just disappears.
    - Write `displayedWhen: ['3']`, not `displayedWhen: '3'`. The SDK assessment guide's own example uses the broken string form.
    - Values are the parent metric's definition keys.
11. **Yes/No answers are `'1'` (Yes) and `'0'` (No).** This applies to `correctAnswerYesNo` and `displayedWhenYesNo`. Both are plain strings written verbatim. The JSDoc example on the type uses 'Yes' — do not copy it.
12. **Conditional questions.** Set `dependsOn` to `Now.ref('asmt_metric', '<sibling $id key>')`, then pair it with the ONE reveal field that matches the **parent's** `dataType`:
    - `displayedWhenYesNo` for a yesNo parent
    - `displayedWhen` for a choice or multipleSelection parent
    - `displayedWhenCheckbox` for a checkbox parent
    - `displayedWhenTemplate` for a template parent

    **Do not use `Now.ID` for `dependsOn`**, even though the type's own JSDoc example does. The first build passes, but once `keys.ts` registers the key its `ExplicitKey` type is not assignable to `dependsOn`, so the next `now-sdk build` (and tsc) fails with TS2322.
13. **Scripted default answers.** `method: 'defaultAnswerFromScript'` **requires** both `script` and `dependentPlugin`. The build errors say "A metric with method 'condscript' must also set ..." — `'condscript'` is the database name for `'defaultAnswerFromScript'`.
    - For this method, `script` must be an **inline string literal**. The build's check does not see `Now.include`, so `script: Now.include(...)` fails with "must also set 'script'".
    - `method: 'script'` accepts `Now.include`.
    - `dependentPlugin` takes the friendly labels only (`'CMDB'`, `'Core'`, ...), not `com.snc.*` ids.
14. **Business rules are generated for you.** A scored assessment gets a trigger rule (after insert/update, calls `AssessmentUtils.checkRecord`) and a delete rule (before delete, calls `AssessmentUtils.checkDeleteRecord`), both as `sys_script` on `table`.
    - A third rule, which keeps `userField` ownership in sync, is generated only when the assessment is scored, `scheduleType: 'scheduled'`, `userField` is set and `state: 'published'`, all together.
    - Never hand-author these rules.
    - Never set `businessRule`, `deleteBusinessRule`, `scheduleJob` or `userFieldBusinessRule`: they are auto-generated round-trip sys_ids, and a non-GUID `scheduleJob`/`userFieldBusinessRule` is a build error.
15. **Publishing.** A scored assessment with `state: 'published'` must have at least one category, and every category at least one metric. Otherwise it is a build error. Surveys are not checked.
16. **`scheduleType: 'scheduled'` ships an INACTIVE job.** The generated `sys_trigger` is written with state 0 and no `next_action`, so it never fires until someone activates it in System Scheduler > Scheduled Jobs after deploy. Tell the user. The default `'onDemand'` creates instances only via UI actions or scripts.
17. **Building never assigns or notifies anyone.**
    - Publishing, generating assessable records and assigning assessors are on-instance steps. The SDK guide links to a "Generating and Assigning Assessable Records" section that does not exist.
    - The framework only puts an instance in the recipient's assessment queue. If the user asks to send, email or notify, also build an `EmailNotification`. The survey link is `<instance>/esc?id=take_survey&type_id=<asmt_metric_type sys_id>`.
18. **`filterField` segments the scorecard comparison pool; it does not rank.** For example, `'assignment_group'` on `incident` compares a record only against its own group. For a leaderboard across groups, build a report or Performance Analytics indicator.
19. **Cross-cutting properties.**
    - `Assessment` accepts `protectionPolicy`, which is written as `sys_policy` on every generated row, including the business rules.
    - It accepts `$override`, which applies to the root row only. A `sys_domain` override is ignored with a warning; set the domain with `domain` / `domainPath` instead.
    - **SDK v4.14.0 — `domain` and `domainPath`** (defaults `'global'` and `'/'`) put the assessment and every nested category, metric and answer definition in a domain. For a non-global domain always set both: the build does not enforce `domainPath`, and `domain` alone silently writes `'/'`. The release note's "improved support for setting domain" is exactly these two new properties. The SDK v4.14.4/4.15.0 change that stops transform from emitting `sys_domain_path` applies to generic `Record()` output only. `Assessment` still writes `domainPath` as `sys_domain_path` on every row (verified on a 4.15.0 build).
    - It does **not** accept `$meta` (no `installMethod`, no `useEsLatest`).
    - Categories and metrics accept only `$id`.
    - Skip redundant defaults (`active: true`, `order: 100`, `weight: 10`).
20. **Do not script assessment scoring (assessment-guide, SDK v4.15.0 docs).** The framework normalizes each answer, applies category and metric `weight`, and scales the result by `scaleFactor` according to `scoringType` when an instance is completed. The built-in scorecard and decision matrix read those results directly.
    - Never add a `BusinessRule`, `ScriptInclude` or `ScheduledScript`, on `asmt_assessment_instance`, `asmt_metric_result` or the target `table`, that computes, totals, averages or normalizes scores.
    - Never add custom tables, columns or scripts that store or roll up scores.
    - When scores come out wrong, tune `scoringType`, `scaleFactor`, `weight`, `normalizationInput` or the `correctAnswer*` properties. Segment the scorecard with `filterField`, `filterCondition` and `defaultMatrixFilter`.
    - Compare scores across records (e.g. per assignment group) with a report or Performance Analytics indicator on the results.
    - The only supported scoring-adjacent scripts are a metric's `method: 'script'` and `'defaultAnswerFromScript'` (see 13). They compute one question's answer, not a score.
