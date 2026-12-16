# Product and Service shared package design

The original [Product](product/definition.md) and [Service](service/definition.md) directory trees both include a manifest and version history. The recovered shared manifest and readable relationship rows are below. The source excerpt ends during the Campaign relationship row, so only complete rows are included. [Original discussion](https://chatgpt.com/c/6b10744d-34f0-83e8-a39f-c398173fa06e) · [Bible source index](../../docs/bibles.md)

## Master manifest

| Field | Requirement |
|--------|--------|
| Entity ID | Unique GoodMarketing identifier |
| Entity type | Product or Service |
| Company Bible ID | Associated company |
| Brand Bible ID | Associated brand |
| Name | Official entity name |
| Version | Current package version |
| Status | Draft, verified, approved, archived |
| Owner | Responsible party |
| Last updated | Timestamp |
| Last verified | Timestamp |
| Dependencies | Associated Bible IDs |
| Asset registry | Available reference assets |
| Approved models | Validated AI models |
| Approved workflows | Validated generation workflows |
| Missing information | Outstanding requirements |
| Restrictions | Applicable generation restrictions |
| Approval status | Production readiness |

## Cross-Bible relationships

| Bible | Product Bible | Service Bible |
|--------|--------|--------|
| Company Bible | Ownership and business information | Service provider information |
| Brand Bible | Product branding and presentation | Service branding and presentation |
| Character Bible | Product users and representatives | Service personnel and customers |
| Product Bible | Related products and accessories | Equipment, tools and materials |
| Service Bible | Installation, usage and support | Related and complementary services |
| Location Bible | Product environments | Service environments |
| Audience Bible | Target product customers | Target service customers |
| Marketing Bible | Product marketing strategy | Service marketing strategy |
