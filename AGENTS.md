# GoodMarketing engineering guide

Read [project status](docs/STATUS.md) and [decisions](docs/DECISIONS.md) before coding. Use the [architecture guide](docs/ARCHITECTURE.md) to trace product behavior, the [Bible source index](docs/bibles.md) for shared templates and customer Bible records, and the [README guide index](README.md#project-guides) for runbooks. Follow [Factory instructions](instructions.md) for the feature PR path to `dev` and production promotion.

The frontend uses static HTML, CSS and vanilla JavaScript served by Nginx. The Factory frontend profile named `react` is platform metadata. Use the [account flow workflow](.github/workflows/account-flow.yml) for supported build and test commands.

For onboarding design reviews, start at [Active onboarding design](docs/STATUS.md#active-onboarding-design). Check the recorded working copy against the expected screen and preserve the separate status and release hold of the implementation PR.

## Changes and troubleshooting

- Before changes spanning more than two files, share a five-bullet plan.
- Before debugging, list five hypotheses ranked by likelihood. After two attempts fail on the same issue, record the evidence and blocker, and continue independent work that can still advance the authorized outcome.
- Preserve the existing customer interface and workflow unless the user directly requests a UI or UX change. A control repair restores intended behavior in the existing flow.
- Trace GoodMorning shared behavior from the product code and dependency pins through Factory registry and manifest entries, shared implementation, and working consumers. Before proposing a shared change, explain the observed failure, what existing integrations cover, the minimum shared change, impact on other consumers, and the acceptance check.

## Retries and delegated work

For GoodMarketing work, keep one accountable owner per outcome. Apply the scope, routing and evidence rules in [the engineering handoff guide](docs/sol-luna-handoffs.md) at every level, including subagent assignments. A finding enters the existing ledger as a candidate. Implement it only when it falls within a user-approved outcome. Every changed behavior and file must support that outcome.

Before delegating, identify the existing engineer chat and its current assignment. Default bounded inventory, implementation and evidence tracing to the appropriate Luna chat at medium reasoning. Keep small tasks with their current owner when a handoff costs more than it saves. Get explicit user approval before starting a temporary agent or assigning a second owner to the same outcome. Escalate to Astra only with a written unresolved question, the evidence Luna already gathered and the decision required.

After handing work to its owner, yield. Resume on a completion notification, a concrete blocker, or the user's explicit status request. Avoid timed polling, repeated reads of an unfinished diff, and duplicate tests. Give the owner authority to finish through the approved PR path and hand the merged revision to Sol. Review the completed change once and reuse passing evidence unless a relevant input or behavior changes.

If any participating chat or agent hits a model usage limit, stop work and further dispatch on that assignment. Report what is saved and what remains, and wait for explicit user approval before retrying, switching chats or changing models. Apply this stop rule at every delegation level.

Let CI run independently. After an authorized merge, give the existing Sol release chat one verification assignment with the merged SHA and affected apps. Respect release holds. Reopen review only for a specific unresolved issue or a required project check.

Before asking the user to retry a failed action, identify the two most likely causes, the observation that will distinguish them, and what you will do for each result. Use existing evidence first. If the retry cannot distinguish the causes, prepare that check before asking the user to repeat the action.

Use the [Sol and Luna handoff instructions](docs/sol-luna-handoffs.md). Include the applicable instructions directly in every delegated prompt, including follow-ups.

# Social platform logo changes

Before changing third-party social platform logo assets or their rendering, read and follow [the social platform logo usage guide](frontend/assets/brand/social/USAGE.md).

Apply that guide only to social platform marks. Do not apply its platform-specific rules to GoodMarketing's own logo or customer-uploaded company logos. Preserve the approved LinkedIn reference identified in the guide unless the user explicitly requests a replacement.

LinkedIn must have no added backing, white or otherwise. Preserve the blue mark and white “in” lettering as artwork, with transparency outside its silhouette. Do not restore the earlier white CSS backing treatment.

## CI/CD and deployment

Sol owns Marketing DEV deployment verification. Use the existing GoodMorning Factory integration for Coolify. Never ask the user for a Coolify login, token, dashboard access, or deployment-history export. Luna reports missing evidence to Sol and continues independent implementation and tests.

Check Marketing GitHub CI and Factory records. For each affected app, match deployment history to the Marketing SHA and check for later rollbacks. If history is unavailable, record the gap once and continue independent work. Contact a Factory operator only with explicit authorization. [Factory DEV deployment standard](https://github.com/goodmorning-mx/goodmorning-factory/blob/dev/docs/native-coolify-dev.md) · [Factory operator runbook](https://github.com/goodmorning-mx/goodmorning-factory/blob/dev/docs/product-development-runbook.md)

## DEV Instagram connection repairs

Start with the [per-method Channels checks and Page-linked callback runbook](docs/meta-publishing.md#check-first-when-a-dev-connect-button-fails). Verify the intended handle after reloading Channels.
