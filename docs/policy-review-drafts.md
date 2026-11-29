# GoodMarketing policy review drafts

These drafts are for review. They have no effective date and are not approved for customer acceptance or submission to Meta. Review the decisions below together before converting them into public, versioned documents.

## Privacy Policy draft

GoodMarketing provides a workspace for planning marketing campaigns, reviewing uploaded content, connecting supported social accounts, scheduling approved posts, and viewing performance reported by Meta.

When you register, GoodMarketing uses your name, email address and workspace name to set up and protect your account. It stores a password hash and maintains session and security records. Registration and password recovery normally use transactional email. Temporary development enrollment uses an invitation and leaves your email address unverified.

GoodMarketing stores the brand information, campaigns, drafts and files you add to your workspace. Workspace access is based on membership and permissions. If you connect a social account, GoodMarketing stores the selected account's identifiers, granted permissions and encrypted provider credentials. It uses that access to publish content you approve and to collect available account and published-content metrics. Meta receives the content necessary to publish your approved posts. Once published, the post is subject to Meta's settings and policies.

GoodMarketing keeps delivery status and provider identifiers so you can see what happened. Disconnecting an account stops future collection and prevents unsent deliveries for that destination from being sent. To remove a post that already exists on a social platform, manage it on that platform.

GoodMarketing uses your information to provide and secure the service and to respond to account and privacy requests. The signup agreement does not subscribe you to marketing messages. Use the data deletion instructions for assistance removing your account or your GoodMarketing-held Meta data.

## Terms of Service draft

GoodMarketing provides tools for planning, approving, scheduling and publishing marketing content. You must be authorized to manage the workspaces and social accounts you connect. Keep your sign-in information secure and contact GoodMarketing if you suspect unauthorized access.

You retain the rights you have in your content. You authorize GoodMarketing to store and process the content you provide to operate your workspace and to deliver the content you approve to your selected destinations. Only upload or publish material you are authorized to use. Follow the rules of the social platforms you connect and respect the rights of other people.

Meta controls its accounts, delivery systems and reporting. A schedule is a request to send approved content at the specified time. Availability, permission changes and platform limits can affect publication or metrics. Check the delivery record and destination when a publication outcome is uncertain. Disconnecting a destination cannot undo a post already sent to the provider.

Follow the data deletion instructions to request closure or removal of stored information. Deleting a GoodMarketing workspace does not delete posts already published on a social platform.

## Data deletion instructions draft

If you can sign in, use the data deletion request flow from your own workspace and confirm your identity. Choose whether you are requesting removal of the GoodMarketing account and owned workspace data or removal of GoodMarketing-held data for a connected Meta destination. If you cannot sign in, use the published privacy contact once available. Do not send a password or social platform token with a request.

GoodMarketing verifies the requester and workspace ownership before account or workspace removal. A verified request stops new sends for the affected destination as part of fulfillment. The fulfillment process checks for sends already handed to a provider, cancels unsent work, and removes local credentials, grants and affected data. A request status records when the review or deletion has finished. Published posts remain on the social platform unless removed there.

## Decisions for the business and privacy owners

- Confirm the operating legal entity, service address and designated privacy/support contact. Confirm who owns and monitors the request queue and how an out-of-session requester can prove account or portfolio control without supplying unnecessary personal information.
- Approve scope and cadence for primary data, provider-derived data, backups, security records and a minimal deletion/consent record. Specify any retention exceptions and how backup expiration and restoration avoid returning erased data.
- Confirm applicable jurisdiction, governing law and dispute terms, intended territories and any market-specific privacy disclosures. Confirm processors, hosting locations, transfers, cookies/telemetry and customer-facing response times before making promises.
- Approve the request verification, suspension of pending work, completion and denial process, and a method for handling accounts with shared memberships or open provider sends. Verify the published deletion instructions and request handling before registering the instructions URL with Meta. The signed callback is an alternative if Meta requires it for this app.

## Release review

When the policy and terms text are approved, assign immutable document version identifiers. In the same reviewed release, bind those identifiers in the account API, the public documents and the signup forms. Keep the approved versions available at stable versioned links so customers can inspect the text they accepted. Verify current and stale forms against the API and verify both published documents from a signed-out browser before enabling signup. The current candidate contains review drafts and leaves the approval record empty.

Record the approved privacy contact and deletion fulfillment procedure before submitting the Privacy Policy and User Data Deletion Instructions URLs to Meta. Meta permits an instructions URL or the signed callback option. See [Meta's deletion settings](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback#FAQs).
