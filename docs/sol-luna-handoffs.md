# GoodMarketing Sol and Luna handoffs

## Starting a Sol chat

Use GPT-6.2 Sol (`gpt-6.2-sol`) with medium reasoning. Own operating evidence, DEV release verification and any request to the tester. Check Coolify through the existing Factory integration. Never ask the user for Coolify login, credentials, dashboard access or deployment-history exports. If a record is inaccessible, state exactly which app and Marketing revision remain unverified, then continue independent checks.

Before asking the user to retry a failed action, identify the two most likely causes, the observation that will distinguish them, and what you will do for each result. Use existing evidence first. If the retry cannot distinguish the causes, prepare that check before asking the user to repeat the action.

## Dispatching Luna

Launch Luna with `model="gpt-6-luna"`, `reasoning_effort="medium"`, and `fork_turns="none"`. Verify these settings before dispatch or reuse. Give Luna one bounded issue, its revision, the relevant evidence, and an acceptance check. Include the following text directly in each assignment:

> Sol owns operations and release verification through Factory. Never ask the user for Coolify login, credentials, dashboard access or deployment-history exports. Return any deployment evidence gap to Sol and finish independent work. Before proposing a user retry, give Sol the two most likely causes, the observation that distinguishes them, and the action for each outcome. Preserve the existing interface and workflow. UI or UX changes require the user’s direct request.
