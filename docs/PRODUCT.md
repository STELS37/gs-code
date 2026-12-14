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

## Incremental adoption of existing projects

The migration frontend is an implementation of the interoperability path, not
a separate compiler or repository system. It uses a captured semantic graph
and the exact hashed source of a declaration, lowers eligible TypeScript
functions to the canonical GS program DAG, and uses the existing native
interpreter and compiler. The source project need not be rewritten to enter
the semantic system.

The first supported fragment is closed top-level TypeScript functions with
explicit primitive `bigint` and `boolean` arguments and results, arithmetic
addition/subtraction/multiplication, strict equality, comparisons, Boolean
operators, conditional expressions and returning branches. Source names are
mapped positionally, allowing separately named equivalent structural
computations to share a semantic identity. Unsupported expressions,
dependencies and observable effects remain in the host, with source-located
reasons in the inventory. Other language adapters continue to provide
analysis; migration of their executable declarations remains future work.

```sh
node src/cli.mjs migration-plan examples/wallet/gs-code.json
node src/cli.mjs migration-file path/to/source.ts functionName
node src/cli.mjs migration-verify path/to/source.ts functionName cases.json
```

A cases file is an array of positional argument arrays. Encode exact
integers as decimal strings and Boolean arguments as JSON booleans. The
verification runner executes the original isolated TypeScript declaration,
the GS interpreter and the generated JavaScript and compares their results.

Agents connected to a project manifest use `gs_migration_plan` with the pinned
snapshot from `gs_status`, then `gs_migration_preview` with the returned
declaration ID. `gs_migration_verify` compares independently supplied cases;
its default response is compact, and `includeObservations: true` returns the
complete receipt. Source hashes, canonical semantic identities and receipt
hashes bind evidence to the observed version. A changed working file does
not change the already pinned preview.

The candidate status denotes structural translation within the supported
typed fragment; passing differential cases are empirical evidence, not a
universal source-language equivalence proof or full-module integration test.
Migration preview and comparison are read-only. The next implementation
steps are compositional translation, exact integer division/remainder and
their definedness, independent translation validation, and verified
host-language binding replacement through the existing change-assessment
protocol.
