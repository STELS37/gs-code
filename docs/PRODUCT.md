# Product and ecosystem architecture

GS Code is a public engineering platform whose value is reducing unintended
software regressions. The source-available core is designed to be useful
locally, including in noncompeting commercial development, under the repository
license. The commercial services below are product directions, not existing
paid services.

| Product direction | Value provided |
| --- | --- |
| GS Code Core | Free local semantic analysis, change assessment, contracts and extensible provider APIs |
| GS Code Cloud | Managed repository integration, recurring verification and collaborative evidence reports |
| GS Code Enterprise | Self-hosted and managed deployments, organization-wide coordination, support and integration |
| OEM and commercial licensing | Separate agreements for uses beyond the public license, including competing integrations |
| Extension ecosystem | A distribution and discovery platform for language adapters and verification modules, with optional paid extensions |
| Managed compute | On-demand execution capacity for browser tests, simulations and verification workloads |

The common graph, contract, assessment and evidence interfaces should support
local, self-hosted and managed execution. Billing, account management, managed
runners and organization administration belong to service layers, rather than
the language analysis kernel. Paid offerings should deliver measurable value:
fewer escaped regressions, less manual rework and faster verified releases.

Validate the core on reproducible public benchmarks and authorized real-world
pilot projects before pricing or expanding commercial services. Prices and
revenue estimates are hypotheses to test with customers, not implementation
requirements. The applicable license governs use of the code.
