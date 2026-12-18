# Data deletion candidate operations

The public instructions live at `/data-deletion/`. A signed-in workspace owner selects account and owned workspace, Facebook, or Instagram, then proves control with their current GoodMarketing password. Requests are rate-limited. The service returns a private receipt once and keeps only its digest. The status form accepts the receipt in a POST body and returns the status and timing without identifiers. The receipt works after the account is deleted.

An authorized privacy reviewer uses the existing Marketing backend release and its application database binding. Confirm the documented retention and backup rules and inspect the affected provider state before authorizing fulfillment. Review shared workspaces and accounts with multiple memberships manually. Use the `decline` operation with a reviewed request ID, explicit approval and a reason to close a withdrawn, ownership-changed or shared-workspace request. The receipt explains the result without exposing identity details. Verify caller control using the approved recovery procedure before accepting requests from anyone who cannot sign in.

```sh
python -m app.data_deletion list
python -m app.data_deletion review --request-id <reviewed-request-uuid>
python -m app.data_deletion fulfill --request-id <reviewed-request-uuid> --primary-data-approved
```

Verified requests remain pending until fulfillment. Fulfillment waits on the affected queue rows and refuses an actively sending, submitting, confirming or reconciling job. A terminal ambiguous outcome requires provider read-back before the reviewer uses `--provider-outcomes-reviewed`. Fulfillment deletes unsent work and local history, OAuth state, credentials, media grants and destination analytics for the requested scope. Provider posts remain in place. Account deletion also removes the identity, passwords/sessions, audit events, verification records, the single owned workspace and its product content. A consumed temporary DEV invitation slot remains closed with its email removed. The retained receipt row holds the opaque digest, scope and timing, with user/workspace IDs removed on completion.

Meta documents an instructions URL or a signed callback. This candidate selects the instructions URL option. After the privacy contact, non-sign-in verification, retention, reviewer ownership, response targets and the public text have been approved, the Meta app owner can enter the approved public HTTPS instructions URL in Basic Settings and verify it from a signed-out browser. A dashboard-level requirement for a signed callback would need a distinct, verified implementation and an ASID-to-connection data model. No live Meta dashboard action is part of this candidate.

Exercise fulfillment only against a disposable isolated database during candidate tests. Before any live use, establish the operator’s access and the procedure for in-flight sessions, backups, protected retention exceptions and denied or escalated requests.
