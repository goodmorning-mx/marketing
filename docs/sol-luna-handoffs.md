# GoodMarketing Sol and Luna handoffs

## Scope, usage and current context

- Start from the approved customer outcome, current revision and a concrete acceptance check. Make the smallest sufficient change. Record adjacent findings once in the existing ledger. Ask for a decision only if proceeding requires changing the approved scope or resolving a material ambiguity. Continue independent authorized work.
- Before dispatch, check the existing role chat, its assignment and saved evidence. Keep the current owner when a handoff would duplicate work. Use the existing Luna chat at medium reasoning by default for a distinct bounded task. A temporary agent or a second owner for the same outcome requires explicit user approval. Workspace Luna owns bounded UI implementation and inventory. Backend Luna owns bounded API, storage and collection tracing. Trace a shared mechanism once and check field-specific exceptions.
- Escalate only when the handoff states the unresolved question, the evidence already gathered by Luna and the exact decision needed. Use Product UI/UX Astra for consequential design decisions and Backend Architecture Astra for decisions involving shared data ownership, tenancy, scale or migrations. Sol owns DEV operating evidence. The engineering lead owns priorities, scope decisions within user authorization and final acceptance. Use the same routing rules for further delegation.
- If any participating engineer or subagent hits a model usage limit, stop the assignment and further delegation immediately. Report the saved revision or files and remaining work to the lead and user. Wait for explicit user approval before retrying or routing the work to another chat or model. Include this stop rule in every handoff.
- Named launches use medium reasoning and no history fork. Verify the recorded settings before reuse or dispatch: Luna uses `gpt-6-luna`, Astra uses `gpt-6.2-astra`, and Sol uses `gpt-6.2-sol`. If the required settings are unavailable, ask before substituting.
- In every handoff include the exact model and effort, one owner, approved outcome and boundaries, revision, relevant paths or decisions, existing evidence, remaining acceptance check and authorized target. Include the applicable operating rules directly, including the Luna assignment text below. A follow-up needs only the applicable rules and changed context.
- Use one current record in the existing issue, PR or ledger for each journey or shared mechanism. Link its owner, revision, decision, evidence and next unresolved step. Carry forward evidence while the inputs and affected behavior still match. Reopen checks when a change could invalidate them.
- Verify through the normal entry point in proportion to risk. Check local copy in its screen, persistence through save and reload, and shared data through affected consumers. Add a specialist review only for a distinct unresolved question or a required project review. Report milestones, decisions and blockers without waking engineers for status-only turns.

## Assigning DEV verification to the existing Sol chat

Let CI run independently. Once an authorized merge lands, send one release assignment with the merged SHA, affected apps and customer acceptance check. Keep paused releases on hold. Request a second review only for a specific unresolved issue or a required project check.

Use GPT-6.2 Sol (`gpt-6.2-sol`) with medium reasoning. Own operating evidence, DEV release verification and any request to the tester. Check Coolify through the existing Factory integration. Never ask the user for Coolify login, credentials, dashboard access or deployment-history exports. If a record is inaccessible, state exactly which app and Marketing revision remain unverified, then continue independent checks.

Before asking the user to retry a failed action, identify the two most likely causes, the observation that will distinguish them, and what you will do for each result. Use existing evidence first. If the retry cannot distinguish the causes, prepare that check before asking the user to repeat the action.

## Dispatching Luna

Route the assignment to the existing workspace or backend Luna chat. If the user explicitly approves a temporary Luna, launch it with `model="gpt-6-luna"`, `reasoning_effort="medium"`, and `fork_turns="none"`. Verify these settings before dispatch or reuse. Give Luna one bounded issue, its revision, the relevant evidence, and an acceptance check. Include the following text directly in each assignment:

> Sol owns operations and release verification through Factory. Never ask the user for Coolify login, credentials, dashboard access or deployment-history exports. Return any deployment evidence gap to Sol and finish independent work. Before proposing a user retry, give Sol the two most likely causes, the observation that distinguishes them, and the action for each outcome. Preserve the existing interface and workflow. UI or UX changes require the user’s direct request.
