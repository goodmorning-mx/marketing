# Marketing Meta analytics

Analytics uses the existing workspace Meta connections, encrypted token lifecycle and published delivery records. It collects only confirmed published provider IDs. Account totals are separate by destination and reporting window. Neither unique-viewer counts nor rolling totals are added across days or platforms.

## Collection

Once the API has applied the startup migrations, run analytics in a supervised process from the same backend image with access to private PostgreSQL and outbound HTTPS to Meta.

```sh
python -m app.publish_worker --analytics
```

Set `MARKETING_META_ANALYTICS_ENABLED=true` on both API and collector and use the existing `DATABASE_URL` and backend-only `META_TOKEN_ENCRYPTION_KEY`. Analytics has its own disabled-by-default gate. The analytics worker mode does not start publishing or need the publish-media origin. The publishing mode and its existing gate are documented separately. [Publishing worker guide](meta-publishing.md)

The collector discovers up to 30 account windows and 30 content targets per pass. It normally collects once every 24 hours, records a lease before each bounded provider read, and upserts at most one snapshot per target per UTC collection day. Rate-limit responses pause the same destination across targets and retry with bounded backoff. Restarted collectors reclaim expired work. A failed refresh leaves the last successful metrics and their timestamp available. Disconnect prevents future collection. A collection already reading from Meta may finish before disconnect commits.

## Provider contract and live prerequisites

- The collector creates new Facebook account targets for `1d` (`day`) and `7d` (`week`). The Insights client also supports `28d` (`days_28`). Collection requires `read_insights` and `pages_read_engagement` on the Page token and the Page’s `ANALYZE` task. Channels OAuth omits `read_insights` even when analytics is enabled, and its callback rejects that scope as an unapproved extra. Collection needs a separately approved way to obtain the grant. Meta documents an account eligibility threshold of 100 Page likes. [Page Insights v27.0](https://developers.facebook.com/docs/graph-api/reference/insights/)
- Instagram account insights use the native `total_value` for the requested 7- or 28-day window. Business Login for Instagram uses `graph.instagram.com` and needs the existing `instagram_business_basic` and `instagram_business_manage_insights` permissions. Provider updates can lag by up to 48 hours. The dashboard keeps numeric zero and unavailable data distinct. [Account Insights v27.0](https://developers.facebook.com/documentation/instagram-platform/api-reference/instagram-user/insights)
- Confirmed Facebook posts and Instagram photos and Reels use lifetime content metrics within provider retention. Facebook media displays can include paid distribution. Instagram content metrics here cover organic activity. Account metrics can include paid activity. [Page Insights v27.0](https://developers.facebook.com/docs/graph-api/reference/insights/) · [Instagram Media Insights v27.0](https://developers.facebook.com/documentation/instagram-platform/reference/instagram-media/insights)

Before Step 10, verify app scopes, Page task and eligible pilot assets, deploy the supervised analytics worker through the approved DEV release process, and validate real provider periods, totals, missing values and freshness. The checked-in provider fixtures and browser checks cover candidate behavior.
