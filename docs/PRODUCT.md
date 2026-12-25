# Product and ecosystem architecture

GS Code is an AI-native language and engineering platform designed to reduce total software creation, verification, execution and evolution cost, including unintended regressions. The [project vision](VISION.md) defines the self-hosting and dependency-independent core as a target; the existing hosted implementation and optional integrations are adoption paths, not permanent requirements. The source-available core is designed to be useful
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

The TypeScript migration adapter lowers closed top-level functions and their
pinned lexical dependency closure directly into the canonical typed GS
program DAG. It uses the TypeScript compiler's source-only binding analysis,
without importing or executing the surrounding project. Explicit scalar
parameters may be `bigint`, `boolean`, `string`, or source-resolved aliases
whose members share one supported primitive representation. Exact scalar
results may be inferred from all returning paths. The supported operations
include integer addition/subtraction/multiplication, strict equality,
comparisons, Boolean operators, string concatenation, text-only template
interpolation, conditional expressions and returning branches.

Immutable local bindings share expression nodes; statically resolved total
helper functions retain canonical callable identities. Pure module
constants are evaluated in their dependency order. Source declaration and
closure hashes include relevant type aliases and runtime dependencies.
Parameter and callable identities are independent of source spelling, and the
existing computation index identifies additional equivalent computations.

The structural projection ABI admits captured record types, interfaces
and intersections of structural record types. It follows statically resolved
own data properties, including nested paths, immutable local aliases, object
destructuring and projected arguments to captured helpers. Only the
statically observed scalar or collection leaves enter the native program,
ordered by source argument and field path. Nested record presence requirements
are also retained when a helper reads a record without consuming its leaves.
The published `inputParameters` maps each original argument to its flat
`fields` and required nested `records`. Its independent `inputLayoutHash`
binds the host layout to the computation; changing unused fields can alter
source evidence without invalidating the canonical computation identity.

Dense bigint collections use the existing native `ints` value type. Explicit
array types (including readonly forms and resolved local aliases), integer
array literals, and array spreads lower into native collection constructors
and concatenation. Equality of JavaScript object references is not value
equality and is not translated as such. Collection results are compared by
exact element values. The independent source reference interprets record
lookup and destructuring through lexical symbolic records and constructs
collection expressions from the extracted source, separately from the
migration graph.
Unsupported types, expressions, effects, mutable bindings, and unresolved
dependencies remain represented in the host inventory with source-located
reasons. Other language adapters continue to provide analysis; executable
migration of those languages remains future work.

```sh
node src/cli.mjs migration-plan examples/wallet/gs-code.json
node src/cli.mjs migration-file path/to/source.ts functionName
node src/cli.mjs migration-verify path/to/source.ts functionName cases.json
```

A cases file is an array of positional argument arrays. Encode exact
integers as decimal strings, Boolean arguments as JSON booleans, text
arguments as JSON strings and bigint collections as arrays of decimal
strings. Record cases retain the original positional argument structure and
supply the required own fields from `inputParameters`; unobserved fields
need not be supplied. The runner reconstructs the demanded data snapshot
without reading irrelevant fields. For structured and collection inputs,
the case fingerprint binds the actual normalized observations. The verification runner executes the original
isolated lexical closure, the GS interpreter and the generated JavaScript.
The source reference independently reparses the closure and symbolically
executes forward guarded return paths with lexical name environments,
instead of consuming the migration adapter's backwards return graph.
The existing native relational verifier compares the independently derived
reference with the actual candidate.

Project migration reuses the pinned graph's compiler-observed import and
export edges and captured source text. A single virtual TypeScript compiler
workspace per retained snapshot resolves local named imports, type aliases,
interfaces, exported primitive constants, named re-exports and export-star
barrels, including paths resolved by the original compiler configuration.
It has no live-filesystem fallback for missing modules. The closure includes
source-file fingerprints and source locations for cross-module declarations
and observed binding statements. The isolated reference alpha-renames the
selected runtime declarations by their compiler-resolved lexical identity,
orders constant initializers by dependency, and never executes surrounding
module initializers. Repeated names in different modules do not collide.
Standalone file commands still analyze only their supplied source; project
planning and the pinned agent tools use the captured multi-file workspace.
Module aggregates need separate immutability evidence because a constant
binding does not itself make a JavaScript array immutable. Constructive substitution of total
acyclic native calls provides a second comparison route when the symbolic
theory cannot compare the composed graph directly.

Agents connected to a project manifest use `gs_migration_plan` with the pinned
snapshot from `gs_status`, then `gs_migration_preview` with the returned
declaration ID. `gs_migration_verify` compares independently supplied cases;
its default response is compact, and `includeObservations: true` returns the
complete receipt. Source hashes, closure hashes, canonical semantic and
computation identities, and receipt hashes bind evidence to the observed
version. A changed working file does not change an already pinned preview.
The inventory aggregates capability gaps, source dependency counts,
record-input, collection and cross-module coverage, and unique/shared computations to
prioritize development using actual projects.

The candidate status denotes structural translation within the supported
typed fragment. Verification records `sourceProof.status` independently
from `differentialStatus`: a proven result establishes equivalence of the
independent source model and GS candidate over the mapped typed domain;
unknown symbolic cases retain their empirical evidence and counterexamples
fail verification. The model assumes initialized lexical bindings and standard ECMAScript
primitive behavior. Structured values represent immutable plain own-data
records and dense bigint arrays, not arbitrary object identities, getters,
proxies or custom iterators. The evidence does not establish surrounding
module initialization, runtime resource exhaustion, or host integration.
Migration preview and comparison are read-only. Next development targets
include record results and variant/optional values, richer collection
operations, exact integer division/remainder and definedness, broader module
forms, and verified host-language binding replacement through
the existing change-assessment protocol.
