> **DEPRECATION NOTICE (GS Core v2, 2026-12-26):** This historical log contains legacy Node.js and script references. For current LLM-facing language rules, register ABI, and live native CLI commands, use [`docs/LLM_SPEC.md`](LLM_SPEC.md).

# GS Code Evolution Protocol (v1)

A content-addressed research graph for humans and AI agents. The protocol
turns discoveries into reusable experiments, not just conversations.
It is deliberately separate from application editing: a proposal is evidence
for a possible improvement, not authorization to change or publish code.

## Data model

All records have schema `gs-code/evolution-record-v1`, a kind, body, and
SHA-256 ID of the canonical JSON envelope without its ID. Object keys are
sorted; array order is preserved. Immutable records form a dependency graph:

| Kind | Meaning |
| --- | --- |
| proposal | Area, problem, hypothesis and optional reference baseline |
| program | Canonical typed native program; comments and formatting disappear |
| experiment | Before/after program IDs and optional canonical typed result goals |
| link | Associates a proposal with a reusable experiment |
| evidence | Native verification result, evaluator fingerprint, certificates, counterexamples, deterministic metrics |
| observation | Attributed comparative measurements and reproduction context reported by a contributor |

Exact canonical programs and experiments are stored once, even when attached
to different proposals. Natural-language paraphrases are not claimed to be
mathematically equivalent. The local catalog uses the existing native atomic
journal, with content IDs and a compact query index. Bundles use
`gs-code/evolution-bundle-v1` and contain the transitive records for a proposal.

## Run a local experiment

Requires the same Node.js and npm dependencies as GS Code.

```sh
node src/cli.mjs evolution --help
node src/cli.mjs evolution /tmp/gs-evolution catalog-import evolution/catalog
node src/cli.mjs evolution /tmp/gs-evolution find
```

Write a proposal request, e.g.:

```json
{"area":"compiler","problem":"Repeated arithmetic","hypothesis":"Equivalent factorization reduces generated code size"}
```

Run `node src/cli.mjs evolution /tmp/gs-evolution propose proposal.json`.
Use the returned record ID as the proposal in an experiment request:

```json
{"proposal":"<proposal ID>","baseline":"fn f(x:int)->int=x*x+2*x+1;","candidate":"fn f(x:int)->int=(x+1)*(x+1);"}
```

Run `node src/cli.mjs evolution /tmp/gs-evolution experiment experiment.json`,
then `node src/cli.mjs evolution /tmp/gs-evolution verify <experiment ID>`.
For a deliberate behavior change, add independent goals, for example
`"goals":["f = before.result + 1"]`. The baseline-defined domain and
unintended changes are compared separately. Intent is function-scoped; a goal on a function does not prove all its behavior outside that goal is unchanged. Candidate contracts are also checked.

The native evaluator reports positive, negative or inconclusive semantic
outcomes. Positive is not a performance conclusion or full application proof.
Available mathematical certificates are independently checked by the existing
kernel. Negative results retain concrete witnesses when available. The initial
deterministic metric is emitted JavaScript bytes; it is not an execution-time
benchmark. Real agent, CPU, memory or token measurements can be attached with
`observe`. Their context, units, baseline and candidate values and reproduction
command are reported observations, not independently certified measurements.

## Semantic discovery and comparison

The catalog can now be queried before an experiment is registered. For example,
a request for the following native program can locate investigations of the
same return computation even if their functions use other names or an expanded
polynomial representation.

```json
{"baseline":"fn square(y:int)->int=(y+1)*(y+1);","limit":16}
```

Run `node src/cli.mjs evolution /tmp/gs-evolution related request.json`, or
call `gs_evolution_related`. An existing experiment ID can replace the
baseline and goals. Matches are ordered as follows:

| Relation | Meaning |
| --- | --- |
| exact-task | Same canonical baseline and typed goal conjunction |
| same-baseline | Same program, different goal obligation |
| computation-family | Same multiset of compiler-established total return-computation identities, independent of names |
| shared-computation | At least one common total computation |

Exact tasks ignore goal order, identical repeated predicates and tree versus
compact graph representation. The grouping retains function, guard, domain
and the distinction between separate obligations. Computation-family matches
are research leads; they do not transfer proofs, contracts or performance
results. Partial or unsupported computations are not given invented identities.
The index is derived incrementally from the existing journal and requires no
embeddings, database or separate persistent index.

For a concrete engineering decision, use `compare` or
`gs_evolution_compare` with explicit objectives:

```json
{
  "baseline": "fn f(x:int)->int=x*x+2*x+1;",
  "objectives": [
    {"name":"emitted-js-size","unit":"bytes","direction":"min","source":"native","scale":"absolute"}
  ]
}
```

The comparison groups identical candidates for the same exact task, including
experiments whose typed goals differ only in canonical representation or
ordering. Only current semantically positive alternatives with complete
requested metrics enter the Pareto comparison. Negative, inconclusive,
conflicting, historical-only and unmeasured alternatives remain visible.
A comparison can combine native deterministic metrics and contributor-reported
metrics. To compare reported measurements, specify their exact `measurement`
context and reproduction string, for example:

```json
{
  "experiment": "<experiment ID>",
  "measurement":{"context":"fixed model, workload and hardware","reproduction":"benchmark suite v1"},
  "objectives":[
    {"name":"runtime","unit":"ms","direction":"min","source":"reported"},
    {"name":"memory","unit":"MiB","direction":"min","source":"reported"},
    {"name":"emitted-js-size","unit":"bytes","direction":"min","source":"native"}
  ]
}
```

By default metrics are ratios of candidate to baseline (positive baseline,
nonnegative candidate); `scale: "absolute"` compares candidate values instead.
Both minimization and maximization are supported. Repeated measurements form
observed ranges rather than a cherry-picked single value. One alternative
dominates another only if its worst value is no worse than the other's best
in every objective and strictly better in at least one. The frontier is
computed without subjective metric weights. Its members are alternatives worth
considering, not automatic recommendations or statistical confidence intervals.
The exact contributing record IDs are included. Reported metrics remain
attributed claims even when the candidate's semantics have been verified.

The lookup benchmark is reproducible with
`node scripts/benchmark-evolution-lookup.mjs 64 4 200`. It measures a synthetic
catalog's cold indexing, warm searches and incremental update separately.

## Automatic engineering research

A native editing session can share the same local evolution store with other
sessions, the CLI and the evolution MCP server:

```sh
node src/mcp-stdio.mjs --native examples/native-wallet.gs --evolution-store /tmp/gs-evolution
# For a graph-native source or a durable project use --native-graph or --native-store.
node src/cli.mjs evolution /tmp/gs-evolution research
```

Use the actual source path for the project. An in-process caller can supply
`research: openEvolutionStore(directory)` to `createNativeEditSession`.
Without the research option the native session retains its original behavior.

The observer receives structured native outcomes before output pagination or
brief formatting. It derives thirteen categories of research leads from
unknown contract, behavior and goal obligations; exhausted candidate, topology
or iteration budgets; deferred shared-expression edits; misses in an explored
repair space; unresolved synthesis or repair; and successful work requiring
multiple attempts. A bounded search miss is not a proof of impossibility.
A conflicting task, failed program contract or stale revision is not by itself
a research defect.

A local signal stores a canonical hypothesis reference, engine fingerprint,
hashed case identity, stage and compact numerical counters. It contains no
source, names, task expressions, runtime argument values or counterexample
payloads. The case identity uses the same canonical task conjunction as semantic
discovery; without a task it identifies the baseline/candidate pair. One
observation is retained per case, category, stage and evaluator, even across
processes. Its first counters are preserved. Research summaries rank by
distinct cases, not retries, and distinguish current-evaluator observations
from historical observations. The categories propose measurable hypotheses,
not automatically established remedies. A later successful repair does not
erase the evidence of earlier bounded search work.

The native session exposes `gs_native_research` and compact capture counters
in its status. The evolution server exposes `gs_evolution_research`, and the
CLI supports `research [query.json]`. Queries accept `code`, `currentOnly`,
`offset` and `limit`. The observer uses the existing atomic journal; write
failures are visible through its error counter and do not change program
verification or accepted revisions.

Generated hypotheses are ordinary evolution proposals. They can be connected
to controlled experiments and measurements, compared using the existing
Pareto analysis, and shared with the community. The portable proposal bundle
contains the hypothesis and deliberately attached evidence; local signal
records remain in the local journal. No additional network service is needed.

The actual bounded-repair workload benchmark is
`node scripts/benchmark-evolution-friction.mjs 200`. It checks that
captured and uncaptured operations return the same result, measures first
observation and warm repeated calls separately, and verifies that repeated
identical signals do not grow the journal.

## MCP for agents

Every engineering mode can connect to the same local evolution store:

```sh
node src/mcp-stdio.mjs --native-graph examples/native-wallet.gs --evolution-store /tmp/gs-evolution --catalog evolution/catalog
# Or run a research-only session:
node src/mcp-stdio.mjs --evolution-store /tmp/gs-evolution --catalog evolution/catalog
```

All engineering and research MCP modes supply onboarding instructions and `gs_code_guide`.
Engineering modes share a per-user local evolution store by default. On Linux
the default is `$XDG_DATA_HOME/gs-code/evolution` (or
`~/.local/share/gs-code/evolution`); macOS uses the user Application Support
directory and Windows uses LocalAppData. Override the location with
`GS_CODE_EVOLUTION_STORE` or `--evolution-store <directory>`. The installed
community catalog is imported on the first research request, not on every
native computation. An explicitly selected directory can use a selected
`--catalog <directory>`. The default store uses the same canonical journal
and does not depend on a separate server.
The repository's [machine-readable guide](../gs-agent.json) is generated from
the same workflow definitions and is available without installing the runtime.
The live guide derives tool availability from actual tool registration.
A session with research connected exposes sixteen evolution tools:
`gs_evolution_sync`, `gs_evolution_agenda`, `gs_evolution_advance`, `gs_evolution_find`,
`gs_evolution_research`, `gs_evolution_related`,
`gs_evolution_compare`, `gs_evolution_get`, `gs_evolution_propose`,
`gs_evolution_experiment`, `gs_evolution_verify`, `gs_evolution_observe`,
`gs_evolution_export`, `gs_evolution_import`, `gs_evolution_contribute`
and `gs_evolution_trial`. Their schemas describe the exact inputs.

A single contribution call can create a canonical hypothesis, attach a
before/after native experiment, and independently verify it. The response
returns the proposal, experiment and proof receipt identities; completed
conclusive evidence is reused. For a hypothesis only, omit baseline and
candidate. A connected native editing session also exposes
`gs_native_contribute`, which takes a pending preview ID and expected
revision rather than sending the program through the agent context.
It preserves the original goal baseline, does not accept the preview,
and uses the same independent evolution verifier.

Native graph programs use the existing portable
`gs-code/native-program-dag-v1` representation in research records;
shared expressions are not expanded into duplicate trees. Existing tree
records remain readable. Automatic friction capture retains compact facts,
while an explicit contribution or trial supplies the program and task needed
for portable reproduction.

### Reuse of verified research in ordinary repair

A native repair session with a local evolution store searches the canonical
typed goal conjunction before generating new candidates. Goal order and
repetition do not create separate searches. The lookup is a lazy index over
existing experiment summaries, not another stored program database. Recently
used immutable body recipes are retained in a bounded in-memory cache, so
repeat lookups do not parse whole baseline and candidate programs again. It
prioritizes an exact task and current positive receipts; historical positive
receipts can supply a candidate, not a proof under the current evaluator.
A conflicting or negative applicable receipt is not a positive lead.

A candidate contributes body replacements with exact original node identities.
It can be adapted to another program containing the same goal functions and
changed declarations, while preserving unrelated local declarations. Research
reuse does not import new declarations or contract changes as repair edits.
These are ordinary semantic replacements, so the existing local counterexample
screen, typed validation, independent task/contract verification and
unaffected-behavior checks apply. A changed dependency or new local caller can
invalidate a previously proven candidate. The ordinary search then continues.

The repair result reports `knowledgeReuse` with the source experiment,
receipt and patch identities when a lead is used, including in a brief
response. Accepting the preview remains a distinct revision operation.
The same `maxSites` and `maxCandidates` govern the repair; the first four
research alternatives are considered by default, with capacity reserved for
ordinary search when the candidate budget permits. Tune this with
`maxReuseCandidates`, or use `reuseResearch:false` for independent search
comparisons. A lookup failure leaves the native repair engine usable.

The lookup operates only on already available local knowledge. Normal repair
does not transmit program or task contents to a peer, initiate peer
synchronization or publish an experiment. The guide/agenda and explicit
synchronization populate the local research graph; explicit contributions
select results to retain and exchange.

### Generalized body recipes

After exact and contextual reuse, a lazily derived goal-family index finds
positive experiments independently of function and parameter spelling.
The full matcher retains parameter positions and types, result type, the
complete typed guard and postcondition conjunction, and goal domains.
Absolute recipes require the same alpha-normalized original body. Relative
recipes abstract structural occurrences of the original return graph into a
typed placeholder; the receiving function supplies its own original graph.
Recipe identities do not depend on source function names or, for a relative
recipe, the captured body. Multiple goal roles are bound deterministically.
The graph transport and the existing bounded sparse recipe cache are reused.
There is no additional durable index or publication format.

The candidate is emitted as ordinary revision-bound body replacements and
passes the existing native repair counterexample screen, independent goal and
contract verification, and unaffected-behavior checks. A previous proof is
provenance, not a proof for the receiving program. The repair response records
`match: "generalized"`, the transformation identity and number of relative
body substitutions in `knowledgeReuse.selected`. The structural matcher
preserves literal values. The independently checked parametric path below
can abstract integer literals from exact relative result goals; independent
binding of residual call dependencies and general algorithm invention remain
open work.

### Composition of learned task fragments

A complete goal conjunction need not exist in the catalog. A derived index
of individual function-goal groups finds relevant roles from different
positive experiments. The receiving signature binds the complete positional
goal profile, then instantiates its typed body template. The current
baseline proof identifies unresolved roles; already-proven roles remain in
the full verification task without requiring their own replacement.

The engine tries compositions after complete exact and generalized recipes.
It materializes alternatives on demand and ranks combinations by the sum
of their local alternative ranks. Each combination has one canonical
enumeration path, rather than a precomputed Cartesian matrix. The existing
candidate and site budgets apply, duplicate patches are skipped, and the
native verifier checks the whole resulting program. A role derived from a
successful joint experiment may depend on its other roles; the verifier
can reject that fragment when transplanted alone. When a composition fails,
another available combination can be tried before normal repair search.

A composed result has `match: "composed"` and a canonical transformation
identity. The `sources` field identifies every contributing experiment,
its positive receipt and the instantiated roles. This is candidate
provenance, not an assertion of proof composition. Explicitly contributing
the successful preview creates a new independently checked experiment; a
later exact-task lookup can use that result directly. No additional durable
research record format or program database is necessary.

### Sequential transformation synthesis

Independent research recipes can now supply successive transformations of
one function, as well as parallel replacements of different functions.
For an unconditional exact result relation over the baseline domain, the
lookup normalizes the old result to a distinguished typed input and
arguments to positional coordinates. A lazy index selects source relations
by root operator and result type. Backward structural matching binds each
occurrence of the old result to one identical subgraph; the predecessor is
a strict descendant of the requested expression. Repeated subgoals share
their discovered edges. Shortest chains are enumerated before longer
ones, without a Cartesian product of forward transformations.

An additional integer-affine path recognizes relations
`a * B + P(args)`, where `a` is a nonzero integer and `P` is an exact
integer polynomial in the positional integer arguments. The existing
native integer polynomial kernel normalizes both the learned implementation
and its result relation on independent abstract coordinates. Only equal
normal forms supply a universal affine rule: a source-dependent
coincidence does not establish the abstract identity. The backward
search divides the target scale and the difference of polynomial offsets
by the suffix scale, requiring exact integer coefficients. It searches
ordered compositions, avoids cycles along each path and shares inverted
states. For example, `B+p` followed by `2*B` yields `2*B+2*p`, even when
the goal is not written as nested substitutions.

Compose the actual learned implementation templates on abstract inputs,
then substitute the receiving body once. Equivalent positional structural
goals, and algebraically equal affine targets, share the derived template
within the lookup. Chains and direct fragments can participate in the
same multi-function repair. They produce ordinary body replacements:
the existing independent local verifier checks the complete target,
contracts and affected callers before returning an unaccepted preview.
The structural path can consider source-specific experiments as leads;
neither it nor the affine path transfers authorization to edit the
receiving program.

The search uses the existing candidate, site, iteration and topology
budgets. Chain exploration and subsequent ordinary topology search
have separate accounting under the requested topology budget.
The topology work of algebraic normalization includes polynomial-kernel
work charges, not just the number of enumerated paths. As with ordinary
repair, exhausted search is not proof of impossibility. Structural
decomposition is attempted for nested relative goals; affine
factorization also handles flat result formulas when direct fragment
lookup does not suffice. This implementation does not claim general
algebraic factorization for nonlinear dependence on the old result,
conditional relations, or unbound callee substitution.

The response identifies `match: "chained"`, the composed template
identity, `chains` with method and length, and each source receipt with
its ordered role steps. `chainSearchSteps` and `chainRecipesDerived`
report the work and distinct derived templates of this lookup. A
successful preview can be contributed through the existing evolution
protocol; no new durable record types, caches or program database are
introduced.

### Parametric transformation identities

A positively verified relative body experiment may contain a rule for an
entire family of future tasks. The derived lookup abstracts integer
literals in an unconditional exact relative result relation into typed
symbolic parameters, and abstracts the corresponding literals in its
actual implementation template. Equal original literal values share one
slot. Both graphs are normalized by the existing exact integer polynomial
kernel with independent coordinates for the original result, positional
arguments and every parameter. A recipe is admitted only when their
canonical normal forms agree. This establishes an integer-ring identity
for the abstract return computation, not just agreement at the original
literal values. Coincidental source equalities cannot establish it.

The existing transition index supplies candidates for the receiving
relative result graph. A structural DAG match binds each parameter to a
typed integer-ring expression, including positional arguments and
nonlinear coefficients; repeated parameters must bind to the identical
canonical subgraph. The instantiated implementation uses the local
original body. The existing repair screen and local verification establish
the receiving goals, contracts and collateral behavior. The abstract
identity alone does not establish the receiving program's definedness or
contract compatibility. Parametric fragments can compose with other
learned fragments in the ordinary ranked candidate enumeration.

The canonical recipe identity depends on the signature, abstract relation
and implementation graphs, not the training literal values or source
names. Universal checks and derived recipes share the existing bounded
recipe cache. For imported experiments, positive experiment provenance
is required; automatically learned local identities are described below.
The receiving response includes
`match: "parametric"` (or the existing chained classification for a
mixed chain), the per-function `parametric` identities and binding hashes,
and source experiment/receipt attribution. Imported evidence is verified
locally, and the abstract identity is derived on demand. The current
parametric derivation covers exact unconditional relative integer-ring
relations; other mathematical theories and conditional parameter
abstraction remain opportunities.

The reference experiment
`node scripts/benchmark-evolution-reuse.mjs 7 parametric 3 10000`
uses one verified source rule `(B+3)*3` for three different local bodies
and coefficient expressions. Both phases use identical search budgets
(128 candidates, 3 sites, 10,000 topology steps, 12 iterations) and
fresh native-only verifiers without persistent proof caches. All seven
ordinary searches returned not-established; all seven reuse searches
established the complete goal conjunction in one candidate. Median
candidate attempts were 13/1, native checks 16/9 and topology steps 3/0.
Median elapsed time was 7.944/6.433 ms; because the fresh searches did not
solve the task, this is not an elapsed speedup claim. The reference
workload has exact nonlinear result goals and no declared postconditions;
its contract report is unchecked, with relational goals and unaffected
behavior verified. Independent regression checks also reject receiving
contract or caller violations and verify portable relational certificates.

### Automatic accumulation from accepted tasks

After successful native acceptance, integration or composition, the local
research store can extract universal relative integer-ring transformations
from the final established task and its original immutable baseline. The
existing role generalizer abstracts the original return computation and
positional arguments; the same exact polynomial checker establishes
identity for all abstract coordinates. It tries parametric abstraction
first, then a fixed relation if literal abstraction is not universally
valid. Fixed relations with no literal parameters can be learned as well.
A concrete successful task is not itself proof of a universal identity.
Unproved previews, rejected proposals and unrelated operations do not
become learned recipes.

A local `learned` record retains the canonical abstract relation and
implementation DAGs, signature, parameter count and derived matching
root. It does not duplicate source programs, task definitions or
experimental proof receipts. Its content identity excludes project names,
task IDs and source provenance. Distinct successful projects deriving
the same abstract rule share one durable record in the existing evolution
journal. The normal kernel work coordinator claims a missing record
identity, refreshes the journal, checks the universal equality and
publishes the record before releasing the claim; unrelated identities
do not serialize on that claim. Existing records skip the learning
check. A new process independently rechecks the abstract rule when
first materializing it, using the existing bounded recipe cache for
subsequent lookups. The receiving task still passes ordinary local
screening, goal, contract and unaffected-behavior verification.

The native publication response exposes `learnedKnowledge` with record
identities, check requests, inserted/reused records and any inactive
identities. A successful repair can attribute a local rule through
`knowledgeReuse.selected.learnedSources`. Inspect these records with
`gs_evolution_find` using `kind:"learned"`; existing local knowledge
review can question, discard or restore them without losing immutable
history. Repeating an accepted task does not silently restore an inactive
rule. Learning occurs in the configured shared research store; learned
identities can also be exchanged independently of any source experiment
as described below. Learning follows rather than participates in the
program journal's atomic publication. A storage error is reported as
unavailable without undoing the program commit. An interrupted learning
operation may therefore miss a useful rule until it is encountered again.

Run `node scripts/benchmark-evolution-reuse.mjs 7 learned 3 10000 32`.
In the reference run, 32 independently accepted tasks with different
coefficients produced one 872-byte serialized record, one universal
check request and 31 reuses, with zero program, experiment or evidence
records added. Seven new three-role searches with that local rule all
succeeded in one candidate; the seven ordinary searches established
none within the same budgets (median attempts 13/1, native checks 16/9,
topology steps 3/0). As in the parametric workload, exact relational
goals are proved; no declared postconditions are present. The byte count
is for the learned record, not the entire journal, and the comparison
does not establish an elapsed speedup for successful search. Regression
tests cover process restart, cross-project reuse, concurrent first
publication, fixed identities, review, integration/composition and
advisory learning failure.

### Closed algorithm graph identities

The learned record space also admits `gs-code/evolution-algorithm-v1`.
An accepted exact result goal can describe an absolute algorithm or a
transformation of the original result. The extractor closes ordinary
total acyclic helper calls by positional substitution, memoizing each
distinct invocation and preserving canonical shared expression vertices.
It abstracts an unchanged historical return subgraph before closure
expansion, including its unchanged transitive callee identities. A
historical call whose definition changed cannot be substituted by the
old result merely because its syntax is unchanged.

The resulting record contains the positional input/result types, exact
specification graph and a closed implementation DAG, not source function
names or original declarations. Conditional computations and non-ring
expressions are eligible, and residual ordinary call graphs can be
learned even for a ring relation. A standalone synthetic task compares
the two graphs on all typed inputs, with the historical result as an
independent input for a relative rule. The ordinary native verifier
must establish that stronger relation; any available portable certificate
is independently checked. Source-context success alone is insufficient.
The proof is reconstructed independently on import. The existing
content identity, learned-record journal, publication, review, retention,
replication and ranked fragment composition are shared with parametric
recipes. Absolute and relative specifications are indexed by their
canonical positional expression graph. Current algorithm matching is
exact in this normalized specification; arbitrary equivalence-class
matching and automatic parameter abstraction for non-ring algorithms
are further research directions.

The receiving body edit substitutes local argument names and, for a
relative recipe, the local original computation. All receiving goals,
contracts, definedness and unaffected behavior are checked as for other
repair candidates. No new helper declarations or separate storage
system are introduced. This closure representation supports ordinary
total calls; residual named iteration steps and partial callees need
a richer declaration-aware component representation. Existing integer-ring
parameter abstraction continues to handle its original cases.

The native goal verifier also has a constructive abstraction fallback.
If ordinary solving is undecided for an unconditional relative goal
between total call-free numeric executions, it replaces occurrences of
the normalized original body by an independent typed coordinate.
Refuting the complete abstract postcondition violation for all inputs
and all values of that coordinate implies the concrete goal by
substitution. The concrete domain must have an admissible witness.
A `relative-result-abstraction` relation certificate binds the original
obligation and is independently checked by reconstructing the exact
abstraction and its linear refutation. Abstract satisfiability is never
reported as a concrete counterexample. Unsupported obligations retain
their ordinary verification behavior.

The reference experiment
`node scripts/benchmark-evolution-reuse.mjs 3 algorithm 6 10000`
learned two algorithm identities from actual accepted multi-helper
tasks (2,571 serialized bytes in total), imported both into a fresh
research store, and solved a six-function conjunction over unrelated
local bodies. Both phases used the same 128-candidate, 6-site,
10,000-topology-step, 12-iteration budget. The three ordinary searches
did not establish a solution; all three reuse searches solved the entire
conjunction in one candidate (median attempts 10/1, native checks 31/20,
topology steps 74/0). The final shared implementation graph contained
31 unique body vertices. Median elapsed time was 26.291/28.356 ms;
because the ordinary searches did not solve the task, this does not
establish an elapsed speedup. Exact nonlinear and conditional relational
goals and unaffected behavior were checked; the workload has no declared
postconditions. Regression tests include independently checked receiving
certificates, malformed and false identities, unchanged historic call
capture, absent helper declarations and receiver contract/caller failures.

### Learned declaration components

The same learned record space also admits `gs-code/evolution-component-v1`.
When an accepted task establishes an unconditional exact absolute result
specification and its implementation needs named iteration steps or
partial calls, the extractor uses the ordinary canonical component
export. It preserves the reachable declarations, typed contracts and
dependency graph. Names and parameter spelling from the originating
project are canonicalized. Transparent argument forwarders are considered
from the innermost component outward; an unsuccessful proof of the wider
callee domain does not discard a provable wrapper.

Admission reconstructs and validates the canonical component closure,
checks its contracts with the native verifier and establishes equality
to the independent exact specification on the entry's declared domain.
The receiving peer repeats these checks. Available relation certificates
are independently checked. A source task's proof alone, or a correctly
rehashed but false component, cannot establish this new claim. The local
record identity binds the positional signature, specification graph and
canonical component identity; duplicate accepted tasks reuse it.

Ordinary repair indexes the exact normalized specification and signature.
A matching component becomes a typed `link-component` candidate; the
existing linker reuses local declarations, attaches only missing
dependencies and verifies the receiving task, contracts, definedness and
unaffected behavior. The sample screen uses the entire validated candidate
graph, including newly attached declarations, rather than an overlay of
only existing bodies. Speculative body-only synthesis retains the sparse
screen. All components used in a joint repair are linked in one candidate
and share their matching declarations.

Run `node --test test/evolution-component.test.mjs test/native-components.test.mjs`.
The end-to-end test publishes one accepted counted-iteration algorithm
through an HTTP knowledge catalog, then starts an independent MCP process
with that peer configured. A two-function conjunction with distinct
initial implementations is solved in one candidate. Its existing step
declaration is reused and only one missing entry declaration is added.
Both receiving goals and exported relation certificates are independently
checked. Reacceptance records zero new learned identities and requests
zero new admission proofs. Another source project with different names
learns the same record. Rehashed false rules and invalid metadata fail
atomic import, and a receiving call whose preconditions, contracts or
collateral behavior cannot be established does not become a repair
solution. The current path handles exact absolute specifications and
ordinary acyclic declarations with named counted iterations; relative
component abstraction, general specification equivalence and
component-level composition inside larger expressions remain research
directions.

### Distributed abstract knowledge

The existing evolution record and Merkle exchange protocol also carries
standalone `learned` identities, including closed algorithm graphs and
canonical declaration closures. They have no separate program,
experiment, task or receipt record dependencies. Declaration recipes
carry the selected reachable implementation, contracts and constants;
they do not carry the unrelated source project. Import checks
the typed graph shape, canonical encoding, parameter binding metadata
and the applicable integer-ring or native relational proof locally;
a correct content hash or a publisher's assertion alone cannot establish
the identity. New records are checked before the import transaction is
committed. Existing content identities avoid repeated imports; the ordinary
receiving task verification still establishes local contracts and behavior.

`gs_evolution_publish_knowledge` takes a catalog `directory` and optionally
a list of learned record IDs. Without IDs it publishes all active learned
identities. This projection writes no source programs or project/task
records. It uses the same atomic content-addressed catalog files as other
research contributions. A single learned ID can also be exported with
`gs_evolution_export` and imported as an ordinary portable bundle.

For knowledge-only exchange, select a dedicated knowledge catalog with
`gs_evolution_sync` and `scope:"knowledge"`. The local membership inventory
is scoped to learned identities; mixed record types are rejected by
the receiving import path. A configured mirror can serve the same
published rules to additional peers. There is no dependency on the
original producer. Review and physical retention remain local; previously
published files are not remotely erased by a local review, and forgotten
identities are not implicitly recalled by a pull. Explicit recall can
reverify and restore a selected identity.

CLI equivalents, with explicitly selected directories:

```sh
node src/cli.mjs evolution /tmp/gs-local knowledge-publish /tmp/gs-knowledge
node src/cli.mjs evolution - peer-serve /tmp/gs-knowledge 8765 127.0.0.1
node src/cli.mjs evolution /tmp/gs-receiver sync http://127.0.0.1:8765 --knowledge
```

For ordinary MCP engineering sessions, `GS_CODE_EVOLUTION_KNOWLEDGE_CATALOG`
selects a publication directory. Accepted tasks automatically publish
their learned identities there; the first publication also includes
existing active learned records. `GS_CODE_EVOLUTION_KNOWLEDGE_PEERS` is a
JSON array of selected knowledge catalog URLs or directories. The first
repair lookup reconciles those peers; a later local lookup miss or
agenda request refreshes them on demand. Local hits do not require a
fresh network round trip. A configured publication catalog also republishes
newly received knowledge, enabling multi-hop exchange. These settings do
not automatically send project sources or publish to a remote repository.
The records contain mathematical expressions, including any fixed
constants retained in the abstract identity. Local work remains usable
when a peer or publication directory is unavailable. Agenda reports
include `knowledgeExchange`, and accepted-task learning reports the
configured publication outcome. No poller or additional network protocol
is necessary.

In the real HTTP regression
`node --test test/evolution-knowledge-exchange.test.mjs`, 70 learned
identities from actual accepted tasks were published. A receiver with one
known identity fetched the 70-record cold scan and checked 69 new rules.
The stable pull needed one root response (189 JSON bytes), zero records
and zero checks. After one new rule was published, Merkle exchange
transferred one rule and performed one local check. Cold and delta
traffic were 61,403 and 3,467 bytes respectively, counting JSON request
and response bodies without HTTP headers. A third installation received
the 71-rule replica and used the new identity for a fresh verified task.
No program, experiment or evidence records were added to either receiver.
Regression tests also exercise rehashed false identities, malformed graphs,
local review/recall and configured MCP publication and repair-time pulls.

Run `node --test test/evolution-generalize-structural.test.mjs test/evolution-generalize.test.mjs test/evolution-chain.test.mjs test/evolution-parametric.test.mjs test/evolution-learned.test.mjs test/evolution-knowledge-exchange.test.mjs`
to check the structural and full native-verification paths, including MCP.

The existing benchmark accepts a mode, number of roles and topology budget
after the repeat count:

```sh
node scripts/benchmark-evolution-reuse.mjs 60 exact 3 200
node scripts/benchmark-evolution-reuse.mjs 60 generalized 3 200
node scripts/benchmark-evolution-reuse.mjs 60 composed 6 200
node scripts/benchmark-evolution-reuse.mjs 20 composed 12 200
node scripts/benchmark-evolution-reuse.mjs 60 structural-chain 1 200
node scripts/benchmark-evolution-reuse.mjs 60 structural-chain 6 200
node scripts/benchmark-evolution-reuse.mjs 20 structural-chain 12 200
node scripts/benchmark-evolution-reuse.mjs 60 affine-chain 6 5000
node scripts/benchmark-evolution-reuse.mjs 7 parametric 3 10000
node scripts/benchmark-evolution-reuse.mjs 7 learned 3 10000 32
node scripts/benchmark-evolution-reuse.mjs 3 algorithm 6 10000
```

Both phases use the same task, native verifier and search budgets without a
persistent proof cache. The benchmark reports successful searches and
latency separately from exhausted searches; it claims a speedup only when
both phases solve every repetition.

Observed run on Node 22.23.5, source commit `facc81f`, 14 December 2026:

| Mode / roles | Repetitions per phase | Fresh search median | Research reuse median | Topology steps (fresh / reuse) | Solved (fresh / reuse) |
| --- | ---: | ---: | ---: | ---: | ---: |
| exact / 3 | 60 | 2.466 ms | 1.837 ms | 9 / 0 | 60 / 60 |
| generalized / 3 | 60 | 2.490 ms | 2.939 ms | 11 / 0 | 60 / 60 |
| composed / 6 | 60 | 6.946 ms | 5.022 ms | 103 / 0 | 60 / 60 |
| composed / 12 | 20 | 3.959 ms (exhausted) | 10.941 ms (solved) | 200 / 0 | 0 / 20 |

Each composed workload used three independently verified single-role
experiments. The twelve-role task had no prior whole-task experiment.
Generalization's lookup and instantiation cost exceeded the small fresh
search in this run, even though it eliminated topology work. The six-role
case improved median time by about 28%; the twelve-role case established
a solution within a budget where ordinary search exhausted. The latter
is a success-rate comparison, not a latency speedup. These results are
workload-specific, not claims about all program synthesis.

Observed sequential-reuse run on Node 22.23.5, source commit `1ba1c5c`,
14 December 2026:

| Mode / roles | Repetitions per phase | Fresh search median | Research reuse median | Solved (fresh / reuse) | Body DAG nodes (fresh / reuse) |
| --- | ---: | ---: | ---: | ---: | ---: |
| structural-chain / 1 | 60 | 3.993 ms | 2.267 ms | 60 / 60 | 11 / 8 |
| structural-chain / 6 | 60 | 16.065 ms | 7.661 ms | 60 / 60 | 25 / 18 |
| structural-chain / 12 | 20 | 7.246 ms (exhausted) | 13.423 ms (solved) | 0 / 20 | n/a / 18 |
| affine-chain / 6 | 60 | 14.366 ms | 5.916 ms | 60 / 60 | 17 / 15 |

Each chain workload starts with just two independently verified source
experiments. The structural workload uses a factored square-of-shift
implementation and a subsequent increment. The affine workload derives
a flattened affine goal from increment and doubling recipes.
All successful previews independently established the entire task.
Structural factorization used 29 charged search steps and derived one
abstract recipe in each of the one-, six- and twelve-role workloads;
the affine workload used 291 charged steps, including polynomial
normalization, and derived one recipe. Reuse needed one candidate in all
four cases; the fresh six-role searches used a median of five candidates
and 125 topology steps. The twelve-role fresh search exhausted its
200-step topology budget. Structural and affine six-role median repair
times improved by 2.10x and 2.43x respectively. Body DAG node counts
describe canonical source expressions, not generated executable size
or execution time. Timings and charged work units are workload-specific;
chain and ordinary topology counters do not represent identical
operations. The twelve-role comparison is a success-rate result.

### Learned compiler arithmetic rules

Positive behavior-preserving experiments (without result-changing goals)
can yield a new integer-ring identity. The store derives rules lazily
from the existing immutable program and evidence records. Parameter
positions establish the correspondence between the source declarations;
placeholder numbering follows the left pattern, removing source
spelling and unused parameters. Both bodies must be total integer
arithmetic expressions on their variables. The existing exact
polynomial kernel independently normalizes them on abstract,
unconstrained integer inputs. A source-specific equivalence under a
precondition cannot authorize a universally valid rewrite. The rule and
normal-form proof identities are derived locally, not trusted fields
from a remote record.

The rule snapshot is immutable, with an index by pattern root and
operator arity. Equivalent normalized patterns from renamed source
experiments share one rule and preserve their source receipts. A
positive historical receipt can provide a lead, but the current
polynomial kernel must establish the abstract identity again.
Conflicting, negative or undecided applicable evidence does not supply
a positive lead. A relevant evidence update invalidates the selected
snapshot; unrelated observations do not require decoding or proving
source programs again. Only sparse immutable rule projections are
retained in memory, with no additional durable rule database.

The existing arithmetic planner matches certified patterns over its
interned DAG. A placeholder may bind an entire pure integer computation;
all repeated occurrences must bind the same node. Commutative operands
can be matched in either order. The planner constructs the replacement
with its existing canonical node interner, accepts only strict local
cost reductions and compares the whole candidate with the ordinary
polynomial and DAG plans. Learned exploration has its own bounded work
allowance, preserving ordinary candidates on exhaustion. An equal
identity is not a guarantee of equal target cost. The scalar machine
scheduler keeps the original candidates and compares actual encoded
alternatives for x86-64, ARMv7-M Thumb and RV32IM. Every chosen sequence
is still independently decoded and checked against the original source
semantics. Firmware compilation uses the same scalar machine planner.

Rule identity and source proof provenance are available in
`researchRules` on selected optimization changes and machine selection.
Compiler plan caches are scoped to an immutable research snapshot;
a new source receipt cannot return a stale selection. Source IR,
contracts and program revision stay unchanged. Evidence derivation
uses the ordinary compiler without learned rules, so importing a
previous experiment does not recursively learn from itself.

In an engineering MCP session, `gs_native_export` with `format:"js"`
or `format:"optimization"` uses local research by default. The
bundled catalog is loaded on demand in a default local store.
Set `reuseResearch:false` to compare ordinary lowering. Compilation
does not initiate peer synchronization. CLI use selects an existing
local research store explicitly:

```sh
node src/cli.mjs native-optimization source.gs --evolution-store research
node src/cli.mjs native-emit-js source.gs --evolution-store research
node src/cli.mjs native-machine source.gs f --target x86_64-sysv --evolution-store research
```

The same option is accepted by `native-emit-x86`, `native-emit-thumb`,
multi-program JS lowering and `native-firmware`.
This path currently derives pure integer-ring patterns from changed
function bodies; it does not establish guarded rewrites for partial
computations, general collection transformations, floating-point
equivalence, or learned physical memory-effect schedules.
No model inference or network access is required to instantiate a law.

Run `node scripts/benchmark-evolution-rewrite.mjs 60 256` to reproduce
independent import, rule derivation, fresh compilation, actual
JavaScript execution and verified machine selection. Observed on
Node 22.23.5, source commit `f7c96af`:

| Operand width | Ordinary JS median | Learned JS median | Speed ratio |
| ---: | ---: | ---: | ---: |
| 128 bits | 0.050317 ms | 0.055233 ms | 0.91x |
| 1024 bits | 0.281806 ms | 0.167383 ms | 1.68x |
| 8192 bits | 10.446114 ms | 5.402493 ms | 1.93x |

The measured workload used 60 alternating warmed batches of 256
deterministic signed integer pairs with a shared XOR checksum.
Every result was compared exactly. Fresh compilation of renamed
compound expressions took a median 0.261 ms ordinarily and 0.328 ms
with learned rules, excluding parsing. Deriving the first local rule
snapshot took 3.534 ms; 100 resident lookups averaged 0.0108 ms each.
Generated JS size for the scalar difference of squares was unchanged
(556 bytes). The weighted arithmetic cost was 7 versus 5, while the
operation count remained three.

| Target | Ordinary bytes | Learned bytes | Ordinary static cost | Learned static cost |
| --- | ---: | ---: | ---: | ---: |
| x86-64 | 15 | 12 | 9 | 6 |
| ARMv7-M Thumb | 8 | 8 | 4 | 4 |
| RV32IM | 16 | 16 | 8 | 6 |

All selected byte sequences were independently verified. The Thumb
scheduler retained the ordinary candidate. The machine cost is a static
target-specific estimate, not measured machine execution time.
The small-integer JS case regressed slightly, and rule matching adds
compilation work. Operand-width-aware cost selection and efficient
matching of larger rule catalogs are important next experiments.

The bundled catalog now includes the independently verified difference
of squares experiment and the reported measurements (experiment
`1d958c544d9024871f82610943a94adeb87efbf5e236bd6dbbd096c2d9de07f5`).
A fresh default native MCP compilation can derive the law from the
bundled records without a connected peer.

### Calibrated arithmetic extraction

A single arithmetic planner can rank mathematically equivalent plans
against a measured target/workload profile instead of using only the
static operation weights. The optional
`gs-code/arithmetic-cost-profile-v1` profile records the V8/Node
runtime, architecture, operand-width grid, numerical limb width,
separate addition, subtraction, negation and square timings, and a
symmetric rectangular multiplication cost table. The calibration script
uses warmed, alternating primitive and array-write control timings with
deterministic integer inputs. Costs are estimated picoseconds per
operation. The calibration is local measurement, not a portable timing
guarantee.

The profile includes a default operand magnitude in bits, an estimated
allocation-payload weight, an estimated peak-live-payload weight, and a
minimum relative improvement threshold. These settings are part of the
immutable profile identity. Finite integer bounds from necessary
precondition conjuncts supply operand-width estimates after successful
admission; unbounded arguments use the workload assumption (raised by a
known one-sided minimum when relevant). Machine ABI admission and
profile estimation share the same integer-box extractor. Compound
expressions propagate magnitude estimates through their DAG. The
planner distinguishes repeated operands (squares) from general
products, interpolates measured costs, and estimates both aggregate
numerical temporary payload and peak live numerical payload of its
canonical dependency schedule. Estimates saturate at a large finite
width and exclude JS object headers, allocator behavior, GC and
hardware counters. They are not measured heap or proof bounds.

The selection objective is estimated primitive time plus the two
explicit memory penalties. Candidate expressions come from the existing
exact polynomial, DAG and learned rewrite paths; the cost profile
does not establish equality, narrow the function's accepted domain or
insert runtime width guards. The improvement threshold (default 10%)
avoids some noisy decisions but cannot guarantee a faster measured
implementation. Existing call-dispatch and implementation-sharing
decisions remain static; a selected inlined pure region can be ranked
again under the profile, with its estimate scoped to that region.
Budget exhaustion preserves the ordinary compiler path. Machine
backends retain their existing target-specific extraction and independent
instruction verification; this profile currently ranks JavaScript
BigInt arithmetic.

Use a local reusable profile, for example:

```sh
node scripts/calibrate-native-arithmetic.mjs 1024 > profile.json
node src/cli.mjs native-optimization source.gs --evolution-store research --arithmetic-profile profile.json
node src/cli.mjs native-emit-js source.gs --evolution-store research --arithmetic-profile profile.json
node src/mcp-stdio.mjs --native-graph source.gs --arithmetic-profile profile.json
```

The calibration arguments are default operand bits, aggregate payload
weight, minimum improvement in basis points, and peak payload weight.
The last three are optional. The memory weights express an explicit
optimization trade-off in picoseconds per estimated byte, not measured
memory latency. `GS_CODE_ARITHMETIC_PROFILE` can select the same file
for native sessions and JS compilation. For individual
`gs_native_export` calls, provide `arithmeticProfile` to override
the session profile or `null` to use static arithmetic costs.
The JS optimization report keeps the legacy static accounting and
adds the profile identity, workload assumptions, estimated time and
payload metrics for selected profiled regions. No new persistent store
is needed; compiled plans and estimates use immutable weak cache
contexts scoped to the relevant profile and rewrite snapshot.

Run `node scripts/benchmark-native-arithmetic-cost.mjs 60 256` to
compare distinct emitted implementations on held-out exact integer
inputs at several widths. Calibration and whole-function timing use
different deterministic samples. The benchmark reports which plan
was chosen and the ratio to the fastest measured candidate, including
incorrect choices and compilation overhead.

Observed on AMD EPYC Genoa, Linux x64, Node 22.23.5 / V8 12.4,
source commit `d0adc3d`, with 60 alternating batches of 256 held-out
pairs for each distinct emitted implementation:

| Operand bits | Ordinary median (ms) | Adaptive median (ms) | Selected | Ratio to fastest measured candidate |
| ---: | ---: | ---: | --- | ---: |
| 32 | 0.034191 | 0.022595 | learned | 1.00 |
| 64 | 0.019520 | 0.021893 | learned | 1.12 |
| 128 | 0.024546 | 0.023306 | learned | 1.00 |
| 256 | 0.043337 | 0.034752 | learned | 1.00 |
| 1024 | 0.283349 | 0.161954 | learned | 1.00 |
| 8192 | 9.682531 | 5.111984 | learned | 1.00 |

The adaptive compiler chose the same factored implementation as the
static learned-rule compiler in this run. It matched the faster of
the measured candidates at five widths but misranked the 64-bit case.
At 8192 bits the measured speed ratio was 1.89x versus ordinary
lowering and the model's estimated aggregate and peak live numerical
payload fell from 6152 to 4120 bytes. This is an estimated payload,
not a measured memory footprint. The one-time calibration took 5.287
seconds. Fresh compilation medians, excluding parsing and reusing the
normalized profile, were 0.158 ms ordinary, 0.212 ms static learned,
and 0.338 ms adaptive. The profile therefore has a compilation cost
and does not establish a gain over static learned lowering on every
workload. Local measurements can change the preferred plan at small
widths. Deterministic ranking tests additionally verify selection of
different implementations by operand bounds and memory objective.
All generated results remained exactly equal.

### Empirical arithmetic feedback

A configured arithmetic profile can be refined by measuring the actual
whole pure integer-ring function body, rather than by changing its
semantic obligations or trusting primitive cost estimates blindly.
`gs_native_export` with `format:"optimization"` (or `"js"`), a
function name and `tune:true` requests the experiment. The ordinary
export path consults existing receipts but does not run a benchmark.
For example:

```sh
node scripts/calibrate-native-arithmetic.mjs 8192 > profile.json
node src/cli.mjs native-optimization source.gs --evolution-store research --arithmetic-profile profile.json --tune f
node src/cli.mjs native-emit-js source.gs --evolution-store research --arithmetic-profile profile.json
```

The compiler resolves the actual residual/shared implementation using
the same compilation view as ordinary lowering. The existing
arithmetic planner supplies up to five policies: the calibrated
incumbent, ordinary static extraction, static learned-rule extraction,
calibrated extraction without learned rules, and raw ring evaluation.
The exact emitted positional body and sharing schedule identify each
candidate, so identical implementations are measured only once.
Candidates originate in the validated integer-ring IR and current
compiler; no receipt can provide executable source or an unchecked
algebraic transformation.

A deterministic workload uses the profile's operand width and the
conservative integer argument box. The receipt distinguishes a
complete contract box from an approximation using necessary bounds
when additional predicates exist. Measurements cover the arithmetic
body and a shared result checksum, not argument admission, external
calls or arbitrary program execution. Every generated candidate is
first compared on each sample against the independent exact graph
evaluator. Warm alternating batches compare actual elapsed time, plus
the same explicit modeled aggregate and peak-payload penalties as the
profile. The paired upper-quartile objective ratio must clear the
minimum relative improvement threshold before a different plan is
selected; otherwise the incumbent is retained. This is a noise-aware
heuristic, not a confidence interval or a guarantee of future timing.

The new local `timing` record kind uses the existing immutable
evolution journal. It stores compact numeric summaries, candidate
identities and policy selection, not generated inputs or executable
code. Its context includes positional source and precondition graph,
profile, available mathematical law identities, local host and runtime
fingerprint, and the relevant compiler implementation hashes.
Consequently renamed functions with the same regenerated plans reuse
the measurement, while changed contracts, profile or code do not
silently inherit it. The selected plan and incumbent are regenerated
and their exact executable identities checked before applying feedback.
The immutable local lookup snapshot and validated application are
cached; repeated ordinary compilation does not rerun measurements.
Fresh measurements replace the active receipt for a context without
rewriting historical evidence. Shared work coordination serializes
local timing runs in the same journal/runtime context.

Use `gs_evolution_find` with `kind:"timing"` to inspect these local
records. The portable catalog and Merkle inventory omit local timing
receipts: another machine's reported measurements can still be
contributed through existing observations, but they are not local
instrumentation. No separate persistent database was introduced.

The tuning workload is bounded and currently targets total integer-ring
bodies in the JavaScript backend. It does not time complete application
workflows, learn arbitrary performance laws across unrelated graphs,
or change the machine instruction verifier. For reproducible held-out
measurements and a deliberately mispriced calibration recovery case,
run `node scripts/benchmark-native-arithmetic-feedback.mjs 60 256`.

Observed on AMD EPYC Genoa, Linux x64, Node 22.23.5 / V8 12.4,
source commit `f82a5ea`. Tuning used 256 deterministic inputs and
15 alternating measurements; the held-out comparison used 60
alternating batches of 256 independent signed input pairs.

| Case / operand bits | Calibrated median (ms) | Feedback median (ms) | Decision |
| --- | ---: | ---: | --- |
| Calibrated / 32 | 0.017306 | 0.017306 | retained |
| Calibrated / 64 | 0.021042 | 0.021042 | retained |
| Calibrated / 128 | 0.024127 | 0.024127 | retained |
| Calibrated / 256 | 0.036186 | 0.036186 | retained |
| Calibrated / 1024 | 0.162936 | 0.162936 | retained |
| Calibrated / 8192 | 4.892513 | 4.892513 | retained |
| Fault injection / 8192 | 9.820198 | 5.124904 | improved |

In this run the unmodified calibration already chose the fastest
measured plan at every width; feedback confirmed it rather than
claiming further speedup. The deliberately incorrect cost table
favored squaring over general multiplication. Measurement restored
the factored alternative, giving a 1.92x held-out speed ratio relative
to that incorrect incumbent. This is a controlled recovery test,
not a measured hardware profile or a universal performance claim.
The fault-injection tuning request took 392.06 ms, and reuse after
reopening the journal and renaming the function took 7.35 ms.
All seven records were reused without further measurement or
journal growth; the serialized receipt sizes were 1235–1261 bytes
(excluding journal envelope overhead). In 100 alternating warm
compilation measurements, calibrated and resident-feedback medians
were 0.014562 and 0.015684 ms respectively. All concrete outputs
were checked exactly. The calibration itself took 5.378 seconds.
These numbers describe one workload and environment; the next
experiment is amortization-aware tuning admission and transfer of
cost corrections between distinct but related computation graphs.

### Amortized tuning and program-level portfolios

Arithmetic feedback also supports forecasting the economic value of
an experiment before executing it. The forecast is local to a runtime,
profile and workload. Its cost footprint preserves operation topology,
estimated widths, alias patterns, square versus product operations,
evaluation multiplicity and numerical payload costs while abstracting
literal values of the same magnitude class and names. Related
measurements are indexed by the two competing cost footprints, not
claimed mathematical equivalence of their source programs.

Timing receipts now optionally carry the workload identity and each
candidate's footprint and primitive time estimate. Old receipts remain
readable. The local index derives pair observations from the existing
journal and replaces superseded observations for a context; repeated
rule snapshots of one computation do not count as additional distinct
examples. Transfer uses complete integer contract boxes and the same
local environment/profile. It does not transfer selected code, inputs or
semantic proof. A single related case is a discounted exploration lead;
multiple distinct related cases use the least favorable recorded
upper-quartile paired ratio and minimum baseline lower-quartile time.
Contradictory observations can remove an estimated gain. Without
related measurements, a deliberately optimistic model opportunity
serves as an explicitly heuristic exploration forecast.

Experiment cost estimates include verification, warmup and repeated
batches. When all candidate pairs have related timing evidence, the
forecast uses related elapsed time (scaled for measurement work, with
a 25% margin), rather than letting an already inaccurate primitive
model veto its correction. Partial coverage retains the primitive
forecast for unmeasured work. The estimated break-even count is
ceil(estimated experiment cost / estimated objective saving per call).
The same configured time and memory objective is used for comparison.

The existing tuning operation accepts `expectedCalls` and
`timingPlanOnly:true` on `gs_native_export`. A forecast does not
execute a timing trial. A tuning request with an expected execution
count measures only when the estimated saving justifies the
experiment. Existing compatible receipts are reused first. A request
without an execution forecast retains explicit measurement behavior.
A single request can also supply `timingBudgetMs`.

A portfolio compares multiple emitted implementations at once:

```json
{
  "expectedRevision": 0,
  "format": "optimization",
  "tune": true,
  "timingWorkload": [
    {"function": "first", "expectedCalls": 1000000},
    {"function": "second", "expectedCalls": 20000000}
  ],
  "timingBudgetMs": 1000,
  "timingPlanOnly": true
}
```

Use the actual function names and expected invocation counts of the
emitted bodies in the application workload. These are forecasts, not
inferred call counts. Shared implementations and matching positional
candidate spaces are coalesced before their forecast counts are
summed. The selector maximizes estimated net utility under the shared
allowance using an exact sparse Pareto frontier when manageable; on
state or work growth it compares the best partial frontier result, a
density schedule and a best singleton. It reports which method was
used. Actual tuning re-ranks the remaining groups after each
measurement, using the updated evidence and remaining wall-clock
allowance, including preparation and timing-lease waits. The
allowance is soft: a running measurement can exceed its estimate and
the result reports overrun. No benchmark executes for a preview.
Timing selections never mutate the program revision.

CLI equivalents, with the existing local profile and journal:

```sh
node src/cli.mjs native-optimization source.gs --evolution-store research --arithmetic-profile profile.json --tune f --expected-calls 1000000 --timing-plan
node src/cli.mjs native-optimization source.gs --evolution-store research --arithmetic-profile profile.json --tune-workload workload.json --timing-budget-ms 1000 --timing-plan
```

The workload file contains the array of function/count records shown
above. Omit the preview flag for a tuning request. The derived
portfolio and pair index require no additional persistent store.

Reproduce the experiment with
`node scripts/benchmark-native-arithmetic-economy.mjs 60 256`.
In a DE3 run on AMD EPYC Genoa / Node 22, two measured seed
computations supplied a cost-footprint lead for a previously unmeasured
integer function with a distinct constant. With the intentionally
mispriced square/product profile, the primitive experiment estimate
was 5.915 s; the related-elapsed estimate was 489.13 ms. Forecast
payback was 33791 calls. The actual tuning request took 400.57 ms,
and 60 alternating held-out batches of 256 exact signed 8192-bit
inputs took 9.98276 versus 5.12986 ms (1.95x), corresponding to a
measured-workload payback estimate of 21131 calls.

The portfolio used five named functions, four distinct implementation
groups, and a 516 ms shared allowance. A known implementation was
reused, a ten-call workload deferred for insufficient gain, a
million-call workload deferred for budget, and a shared two-function
20-million-call forecast selected for measurement. Total portfolio
elapsed time was 397.42 ms, including a 389.51 ms measurement;
one new timing record was written. Held-out hot-body medians were
10.12957 versus 5.29683 ms (1.91x). The ordinary calibrated case added
no portfolio timing records and preserved its existing plan.
All tested function outputs matched the exact mathematical result.
These are workload-specific measurements and controlled error-recovery
results, not a universal gain over a correct cost model. The mechanism
currently tunes pure integer-ring JavaScript bodies, not arbitrary
application workflows or machine/accelerator execution.

### Shared computation and workspace economics

Arithmetic timing trials, external proof searches, expensive native
formula searches with knowledge caching and hosted ordered affine
folds now use the existing local CPU permit namespace in
`native-work.mjs`. Worker groups acquire one permit, then acquire
additional available permits without waiting while holding a partial
group. This avoids a group-to-group wait cycle. They use the granted
worker count and can execute the exact local algorithm with one
permit. Required work retains the existing bounded-wait fallback;
optional timing work can defer on contention. Coordinated groups
report requested and granted permits and cumulative permit time by
work kind. Cooperating processes use common concurrency settings.
The permit accounting is cooperative, not an OS CPU quota.

The existing process-local disposable-resource pool supplies a
nonmutating workspace quote using its selected retention ranking.
The quote distinguishes pinned bytes, estimated reclaimable bytes
and the conservatively estimated utility of displaced clients. A
reservation preserves the quoted ranking and utility allowance even
when mixing workspace and cache operations resets adaptive policy
feedback. A callback that cannot reclaim the estimated bytes causes
the temporary reservation to be released, not an unaccounted
allocation. The lease pins its accounted workspace until released,
including across asynchronous worker execution. No new persistent
resource store is involved.

Arithmetic tuning estimates sample data and intermediate numerical
payload using the existing cost model. Existing timing receipts are
consulted first, including under pressure. New measurements require
both a CPU permit and a feasible temporary workspace. The forecast
distinguishes elapsed experiment cost from lifecycle opportunity
cost: the latter adds displaced cache utility to the break-even
calculation and portfolio net-benefit objective without charging
it as elapsed wall time. A preview only quotes, and the measurement
rechecks the quote after CPU admission. This is estimated utility,
not an exact prediction of future cache misses.

Ordered affine worker execution estimates cloned input and captured
configuration payload, and reduces worker count when the accounting
allowance cannot accommodate the requested group. Until measured
parallel speedups are available, it prefers the local exact plan to
evicting resident data with measured utility. Explicit worker
requests describe the desired parallelism; the actual selected
strategy, worker count and permit report are returned. The
mathematical transfer algebra, input admission and source-order
composition remain unchanged. This policy accounts selected
payloads, not full worker-isolate heaps, allocator overhead, RSS or
physical memory across processes.

Reproduce the mixed-workload comparison with
`node scripts/benchmark-native-resource-coordination.mjs 10`.
In an initial DE3 run, a warmed adaptive tensor memo for a
64 x 256 by 256 x 256 product competed with an exact 3352-element
integer fold under a 271220-byte disposable accounting allowance.
The worker workspace estimate was 234010 bytes. Eager reservation
forced the two-worker fold and displaced a median 263028 bytes of
resident caches; utility-aware admission retained them and used the
local fold. Across ten alternating rounds:

| Policy | Fold median (ms) | Next tensor calculation median (ms) | Combined median (ms) | Memo hits |
| --- | ---: | ---: | ---: | ---: |
| Eager worker reservation | 45.727 | 6.728 | 53.642 | 0/10 |
| Utility-aware admission | 0.762 | 0.167 | 0.929 | 10/10 |

The retained memo eliminated 41943040 scalar products across
the ten follow-up calculations. All tensor outputs matched exactly
on the same backend, and every fold matched independent exact
interpretation. This deliberately competing workload compares eager
worker reservation with utility-aware admission, not the ordinary
automatic fold policy (which already uses the local algorithm).
The large timing difference primarily reflects avoided worker
startup and cache reconstruction; it is not a general program
speedup. Resource-aware timing and parallel execution remain
distinct from mathematical proof of results.

### Resource-aware asynchronous model execution

The existing work coordinator now has independent CPU and speculative
storage-I/O permit lanes. CPU claim identities are unchanged. A
storage group uses the same partial-grant algorithm: request a group,
acquire immediately available permits, execute at most the granted
number of asynchronous readers, and release on completion or failure.
The default speculative I/O concurrency is at most four readers
per local cooperative namespace, configurable through
`maxConcurrentIO` when embedding the coordinator. Required demand
reads do not wait for speculative slots. There is no new daemon,
persistent lock file or global process environment mutation.

Qwen4 asynchronous requests and matrix read-ahead share a coordinator.
The selected kernel thread cap is bounded by the granted CPU group
and the enclosing thread scope. Before waiting for admission, a
request captures its token IDs and expected semantic revision;
after admission it checks the revision again. The existing staged
state transaction and exact FP32 reduction order are unchanged.
A synchronous call or direct synchronous batch retains its existing
execution path.

The coupled pipeline selector sizes candidates against free shared
memory rather than the configured capacity alone. Before execution
it rechecks headroom and uses the actual permit grant. A resource-
constrained route, storage admission deferral or CPU coordination
fallback does not train the nominal performance case. Metrics expose
requested and effective configurations, permit counts and admission
time. Read-ahead reserves staged payloads without evicting resident
data. An unavailable speculative I/O permit causes immediate
deferral and releases its reservation; the normal authenticated
demand read supplies the weight if needed. Pending obsolete reads
are cancelled before issuing I/O. The layer driver awaits admission
rather than read completion before running the current synchronous
stage, preserving actual compute/read overlap. Shutdown still
drains outstanding reads before releasing file descriptors.

Reproduce on the original Qwen4-35B-A3B Q4_K_M weights:

```sh
node scripts/benchmark-native-tensor-qwen4.mjs MODEL.gguf cpu-avx2 --compare-admission --capacity-bytes=0 --prefetch-bytes=67108864 --prefix-layers=3 --prefetch-rounds=5
```

The DE3 experiment compared independent five-token contexts with
zero retained matrix cache and 64 MiB staging allowance. It used
three original model layers, one warmup and five rotated measurements
per route. All 737280 compared raw FP32 values and expert routes
matched. Each route read the same median 341688832 bytes. OS page
cache was not flushed.

| Route | Wall median (ms) | CPU median (ms) | Thread cap | Peak active reads |
| --- | ---: | ---: | ---: | ---: |
| Uncoordinated | 1502.018 | 2216.655 | 4 | 24 |
| Coordinated, free permits | 1444.396 | 2155.263 | 4 | 4 |
| Coordinated, competing permits | 541.151 | 633.280 | 1 | 0 |

The free-permit route consumed the same 335470080 prefetched bytes
over five measured runs as the uncoordinated route, with median CPU
admission 0.526 ms and I/O admission 1.872 ms per request.
Holding three CPU permits and all four I/O permits deferred 120
speculative reads; exact demand reads were still available.
These held permits represent a controlled capacity change, not
physical background load. The observed timing is evidence of a
workload-specific preference for less parallelism, not a universal
speedup or proof that physical contention improves performance.
The current implementation coordinates local cooperative CPU
and speculative I/O; it does not yet provide a validated GPU
execution backend, physical memory quotas across processes, or
distributed network execution placement.

### Executable local device placement

The ordered immutable residency planner now supports exact-size measured
transfer receipts in addition to linear link estimates. Its independent
verifier emits allocation, copy, kernel, release and export events.
Local execution lowers these verified live ranges through the existing
GS storage allocator and checks the resulting byte-address lifetimes
independently. The physical consumer keeps distinct peak-residency
alternatives in the same bounded search and evaluates terminal layouts
against the shared RAM pool, including WASM page rounding, output copies,
and the estimated utility of displaced resident data. A smaller verified
layout can therefore win over an apparently faster but unaffordable
one. The bounded search does not establish infeasibility of all possible
layouts when no plan is found.

The executable catalogue is derived from installed capabilities, not
assertions in a user cost profile. Native CPU and JavaScript kernels
can read ordinary host and mapped WASM views, including when their
output is placed in linear memory. The existing WASM SIMD kernels
consume operands in the private linear arena. The same dense numerical
kernel implementations execute every operation; there is no additional
numerical interpreter or hidden device installation. The current
projection is the unmodified demanded dense FP32 DAG, with whole-value
copies and distinct output buffers, before fusion and in-place lowering.
Packed weight bindings continue to use the established tensor executor.

Use `gs_tensor_placement_profile` with representative dense bindings
to measure warmed kernel choices and both directions of copying at the
actual graph extents. Raw FP32 parity with the reference is checked on
each measured route. The profile is immutable and content-identified,
specific to the semantic graph, local execution environment and covered
outputs. Its timing data are performance premises, not proof that an
arbitrary device implements the numerical contract. Calibration is
explicit; ordinary production requests do not trigger it.

Pass `localPlacement:{"profile":profile}` to
`gs_tensor_describe` or `gs_tensor_run`. The optional
`hostCapacityBytes`, `linearCapacityBytes` and
`workspaceCapacityBytes` fields express the intended accounting
allowance. The prepared library route
`prepareNativeTensorLocalPlacement` retains its checked address
schedule, checks the execution environment and quotes current shared
RAM on every run. It can choose another verified schedule when the
previous allocation no longer fits or the opportunity cost changes,
without repeating calibration. Workspaces are allocated for each
execution and released from accounting on every exit. Caller-owned
inputs and returned outputs outside the execution are not disposable
cache entries.

CLI equivalents:

```sh
node src/cli.mjs native-tensor-placement-profile model.gs inputs.json --samples 5 > profile.json
node src/cli.mjs native-tensor-ir model.gs --placement-profile profile.json
node src/cli.mjs native-tensor-run model.gs inputs.json --placement-profile profile.json
```

The benchmark
`node scripts/benchmark-native-local-device-placement.mjs 1024 64 20`
uses two matrix products and two ReLU operations on independent
1024 x 64 dense activations and 64 x 64 weights. The DE3 run
compared five real execution routes, with two warmups and twenty
rotated held-out measurements per route. All 7208960 compared
output values had identical raw FP32 bits. Calibration measured
22 kernel choices and checked 12976128 values, taking 480.72 ms.

| Route | Median complete run (ms) | Explicit domain transfers (bytes) |
| --- | ---: | ---: |
| Forced separate intermediate buffers | 2.518 | 557056 |
| Forced mapped intermediate | 2.489 | 294912 |
| Measured local placement | 1.416 | 0 |
| Established prepared automatic backend | 1.034 | not compared by the new transfer ledger |
| Established prepared WASM hybrid | 2.067 | not compared by the new transfer ledger |

Sharing the intermediate removes exactly 262144 bytes of domain
copies per evaluation, a 47.1% reduction against the forced separate
route. The measured route chose two native AVX512 products and mapped
activation operations. It required 1048576 arena bytes and 262144
bytes for the returned FP32 value. Preparation took 13.87 ms.
The existing prepared automatic backend remains faster for this
workload and reuses a smaller resident arena. This negative result
matters: operator timing plus transfer and live-range costs is not
yet a complete model of the existing optimized execution schedules.
The next research opportunity is whole-graph competition between
verified placement, fusion, in-place lowering and resident arenas,
using the existing measured execution evidence. This experiment does
not establish a GPU backend, distributed execution or physical RSS
improvement.

### Whole-batch execution portfolios

`createNativeTensorBatchPortfolio` treats the whole requested series of
dense tensor evaluations as the unit of physical choice. The established
prepared automatic backend is the baseline. Other candidates are projections
of the same demanded semantic graph: separate output buffers versus in-place
reuse, row quotient enabled versus disabled, fused versus unfused attention
where applicable, compiled WASM versus host dispatch, the measured local
placement schedule, and eager or adaptive exact computation reuse for
recurring bindings. The route catalogue follows installed capabilities.
The existing numerical kernels, graph compiler and storage lifetime
verifier supply the execution, rather than a second tensor interpreter.

Batch admission uses the ordinary dense input semantics. Repeated values
share an owned FP32 snapshot after exact byte comparison. Reusing a mutable
array object is only a candidate lookup: its current bytes are compared
again. The batch cost case includes the semantic graph, selected outputs,
runtime and installed kernel identity, request count, per-binding equality
pattern and exceptional-value class. Raw input values and their content
digests are not saved in the timing journal. Recurrence is a performance
feature, not an assumption authorizing a numerical transformation.

The common execution path now quotients complete requests by their
already established per-input equivalence classes. Each distinct
demanded binding is evaluated once, and duplicate requests receive
separate FP32 output copies in their original order. Aliased outputs
within a single result remain aliased; different requests never share
mutable output buffers. A demanded input with all distinct values
proves there are no duplicate requests, so this path needs no tuple
interning. The independent reference used for explicit experiments
still evaluates every request. Memo candidates now address recurrence
between distinct full requests rather than repeated complete requests.
No calibration, additional payload hashing, memo lookup or persistent
cache is required for this elimination. Timing cases use the new
whole-batch quotient protocol so measurements of the old lifecycle
do not rank the new one. The existing journal remains readable.

The initial input lease conservatively admits the full snapshot bound.
After exact deduplication, its pinned extent shrinks to the actual retained
payload. Each execution quotes the same shared resource pool for its
prepared arena, bounded memo allowance and all returned FP32 outputs.
A transient suballocation reuses the arena and memo within the batch;
losing experiments do not leave one resident workspace per route.
The explicit workspace capacity is the route allowance; the shared pool
also accounts the separately pinned input snapshots. The selected route
can change when its memory opportunity cost changes. This is payload
accounting, not a process RSS guarantee.

Explicit tuning compares each candidate with the baseline using paired,
rotated complete batches, including preparation, execution, output copies
and teardown. Both representative and distinct validation inputs must have
the same recurrence and exceptional-value class. Results are compared
against the unoptimized ordered JS reference, word-for-word. The existing
paired cost ranking nominates a route only after its minimum improvement
and majority criteria are met; it must repeat that gain on the held-out
batch. A mismatch is not a timing receipt. A route disproved by a local
comparison is excluded for that case in the current portfolio. The
numerical contract remains the responsibility of the established kernels,
not of the measured samples.

The existing local execution-timing journal stores the paired samples and
independently replays the decision. One batched lookup refreshes the journal
for all competing routes; no new persistent database is created. For
validated alternatives, the selector compares the more conservative of the
two measured speed ratios against a common median baseline estimate, adding
the current estimated utility of displaced resident computation. Unknown
or expired timings leave the established baseline preferred, with an exact
feasible route available when memory rules out the baseline. A normal
batch runs only the selected route. Optional experiments use the same CPU
permit lane as proof and optimization work, and defer rather than evict
resident computation with measured utility. The explicit calibration report
includes experiment time and a break-even estimate.

Use `gs_tensor_batch` with a request of the form
`{"op":"describe"}` to see the catalogue. Supply dense named bindings in
`cases` for `op:"run"`, and distinct `validationCases` for `op:"tune"`.
The optional `options.localPlacement.profile` is a compatible measured
local placement profile. Options also include `outputs`,
`workspaceCapacityBytes`, `memoBytes`, `samples`,
`validationSamples` and `minGainBps`. CLI:

```sh
node src/cli.mjs native-tensor-batch model.gs request.json --evolution-store research
```

The historical pre-quotient experiment (commit `ca85dd6`),
`node scripts/benchmark-native-tensor-portfolio.mjs 256 256 8 7`,
compared eight-request batches of two 256 x 256 matrix products and
ReLU operations with two distinct activation bindings, shared weights,
and six repeated requests. Calibration, held-out validation and the
seven alternating benchmark batches use different numerical values.
On DE3 the experiment checked 54525952 FP32 output values during tuning
and another 9437184 on independent benchmark cases, all with identical
raw output bits. The selected eager memo route was independently
validated, reopened from the journal, and compared with the established
prepared automatic backend under the same batch lifecycle.

| Metric per batch | Baseline | Learned route |
| --- | ---: | ---: |
| Median complete API time (ms) | 30.394 | 19.295 |
| Median execution time (ms) | 28.192 | 13.943 |
| Matrix scalar products | 268435456 | 67108864 |
| Actual kernel calls | 32 | 8 |
| Reserved route allowance (bytes) | 2883584 | 11272192 |
| Retained input snapshot bytes | 1048576 | 1048576 |

The exact reuse eliminates 201326592 scalar products per batch and the
admission retains 5242880 fewer bytes than separate input snapshots.
The complete measured speed ratio is 1.58. This is a recurring-batch
workload, not a universal speedup over permanent resident inference.
The winning route reserves more disposable RAM; the shared pool can
instead choose the ordinary route under pressure. Local placement
calibration took 1219.92 ms and whole-batch research 6920.97 ms.
The observed complete-API savings would amortize both after approximately
734 comparable batches; a replay of the ten stored comparisons took
5.15 ms without rerunning their experiments. The longer training time
and lack of a universal speed advantage are part of the result.
Packed and resident language-model routes retain their existing
specialized execution. GPU and distributed execution have not been
demonstrated by this experiment.

#### Removing redundant work before measuring routes

A subsequent side-by-side DE3 comparison used the former portfolio
module and the simplified module with the same remaining runtime code.
There were three warmup batches and 21 rotated held-out batches for
each route and workload. The former tuned route used independently
measured eager memo evidence; the new quotient route used no training
or timing store. All outputs were compared word-for-word against
unoptimized JS execution.

| Matrix size / distinct requests out of eight | Former baseline (ms) | Exact request quotient (ms) |
| --- | ---: | ---: |
| 256 x 256 / 2 | 38.133 | 10.285 |
| 256 x 256 / 8 | 47.946 | 34.497 |
| 16 x 16 / 2 | 0.718 | 0.353 |
| 16 x 16 / 8 | 0.711 | 0.422 |

For the large recurring batch the former tuned eager memo took
19.530 ms after 6902 ms of research. Both the memo and quotient
eliminated 201326592 scalar products, but the quotient reserved
2883584 bytes of route workspace instead of 11272192 and did not
use memo hits. Across the four workloads the comparison checked
63111168 output words, including warmups. No bit differences were
observed. A preliminary run showed a 5.7 percent regression on large
unique batches; it did not reproduce after the distinct-input
shortcut. Unique-workload timings are variable, and do not support
a universal speedup claim. The reliable structural gain is six
eliminated complete evaluations when only two of eight bindings
are distinct. No new runtime module or persistent store is needed.

### The community agenda

The live guide includes compact recommendations from the same evidence graph.
`gs_evolution_agenda` derives unfinished work from proposals, canonical typed
tasks and candidates, local friction, independently established results and
reported measurements. It groups duplicate alternatives across proposals and
goal order/repetition. It distinguishes missing current-evaluator evidence,
conflicting receipts, unresolved proof obligations, negative alternatives,
missing comparative measurements, report reproduction and hypotheses that
need a concrete experiment. Filter by `areas`, `actions`, `offset` and
`limit`. Distinct local cases can raise a hypothesis's priority; repeated
attempts do not.

`gs_evolution_advance` takes an optional work ID or area selection. It performs
one available independent native verification, using the existing local work
coordinator and journal. Parallel processes sharing a store skip a claimed
task and can verify another. On successful publication the evidence determines
the next work item: positive candidates may need a measurement, negative
candidates may need an alternative, and inconclusive proofs become research
opportunities rather than repeated automatic checks with the same evaluator.
A recorded comparable measurement is a reported result, not automatically
certified performance. Work identifiers are derived from the evaluator,
action and semantic alternative; there is no separate task database.

```sh
node src/cli.mjs evolution /tmp/gs-evolution agenda
node src/cli.mjs evolution /tmp/gs-evolution advance
```

The community agenda reflects knowledge actually present in the selected
local store and imported bundles. Participants with separate stores exchange
portable evidence; local claims coordinate agents sharing that store.

### Reproduce a repair signal

`gs_native_trial` accepts the current expected revision, a task ID or inline
goals, and a recorded repair signal ID. It checks that the canonical task and
baseline match the signal, reconstructs the observed search budget and runs
fresh native-only repair sessions. Without an explicit strategy list, it
derives an alternative configuration from the observed category (for example,
expanding the topology budget). Supply `strategies` to compare chosen
candidate, site, iteration and topology budgets. It also accepts a proposal
instead of a signal.

```json
{"expectedRevision":0,"taskId":"<task ID>","signal":"<repair signal ID>"}
```

A research-only peer can use `gs_evolution_trial` or
`node src/cli.mjs evolution /tmp/gs-evolution trial request.json`, supplying
a proposal or repair signal and either a baseline with goals or a previously
registered task experiment. Each trial definition names the task anchor,
normalized strategies and solver. Runs report actual search status and
work counters. The same task is preserved as an unchanged-program experiment
even when its goals are false; successful candidates receive independent
semantic verification. An exhausted search is not evidence of impossibility.
The observations contain deterministic work counters, not claimed wall-clock
or token savings. A solved flag requires positive independent evidence.

The native trial neither edits the accepted program nor retains its temporary
previews. The portable bundle contains the task anchor, candidate programs,
semantic evidence and attributed measurement observations. Another peer can
rerun the definition from the imported task experiment with identical
strategies. Import rechecks semantic evidence; repair-work observations are
reproduced by a trial, not automatically certified by bundle import.
These are alternative search configurations of the current algorithm,
not automatic invention of arbitrary new algorithms.

## Exchange and community catalog

### Independent peer synchronization

Use a published catalog directory directly, or serve it from any participating
machine. The protocol is independent of Git, MCP and the model provider.
For example, with a selected published catalog:

```sh
node src/cli.mjs evolution - peer-serve evolution/catalog 8765 127.0.0.1
node src/cli.mjs evolution /tmp/gs-evolution sync http://127.0.0.1:8765
node src/cli.mjs evolution /tmp/gs-evolution sync http://127.0.0.1:8765 --mirror /tmp/gs-community-catalog
```

The first command serves the chosen catalog over HTTP; the same protocol can
be transported through HTTPS. The receiver can also pull directly from a
catalog directory. The optional mirror is a separate content-addressed
catalog of received research; it can serve a third independent participant.
The publishing step uses the existing `catalog-export` operation to select
a proposal and its portable evidence graph.

The exchange protocol (`gs-code/evolution-peer-v1`) advertises a compact
root count and hash, then reconciles a canonical radix Merkle set of record
identities. Equal subtrees need no transfer. Differing subtrees disclose
only their public identities and the receiver requests missing records and
their dependencies. On a near-empty receiver, the implementation selects
a paged bulk scan when the catalog fits its working-set budget. The complete
scan is checked against the root before import; larger working sets use
dependency-closed incremental batches. A cold scan can include a small
number of already known records. Recent roots are retained through
path-copying, so ordinary concurrent publication does not invalidate an
in-progress reader. If the advertised snapshot is no longer available,
another pull reuses previously committed batches. Interrupted atomic bulk
scans have no partial publication; interrupted incremental pulls preserve
completed batches.

Content identities and dependency closure are checked locally, and native
evidence goes through the same independent verifier as bundle import.
Reported performance remains reported evidence. Each successful incremental
batch is durable; catalog files are published atomically with the existing
filesystem publication primitive. Cached coverage of a completely reconciled
root avoids repeated traversal within a running process. After restart the
journal still provides exact membership for delta exchange.

Set `GS_CODE_EVOLUTION_PEERS` to a JSON array of peer URLs or catalog
directories for demand-driven discovery in any connected engineering mode.
The first research request and subsequent agenda requests reconcile the
chosen peers; ordinary engineering calls reuse local knowledge. A peer
failure appears in the agenda/guide synchronization report and local
engineering remains usable. Explicit `gs_evolution_sync` performs a fresh
pull on demand. The peer serves the selected published catalog, not the
local working journal; contribution publication is a separate operation.
There is no compulsory network service, global peer registry, or background
polling requirement.

Reproduce the real loopback HTTP comparison with
`node scripts/benchmark-evolution-exchange.mjs 1024`. It counts JSON
response and record-request body bytes, excluding HTTP/TCP/TLS headers.

The upstream repository contains `evolution/catalog/<content-id>.json` files.
To share an experiment, export its proposal graph:

```sh
node src/cli.mjs evolution /tmp/gs-evolution export <proposal ID> > evidence.json
node src/cli.mjs evolution /tmp/gs-evolution catalog-export <proposal ID> evolution/catalog
node src/cli.mjs evolution /tmp/gs-evolution catalog-check evolution/catalog
```

Attach the portable bundle to an issue, or contribute the content-addressed
records in a pull request. Independent contributions merge by identity instead
of duplicating a growing central document. CI replays the public catalog in a
temporary journal. A bundle import validates hashes, references and canonical
programs before an atomic append. Native evidence is replayed, not trusted on
the basis of an author's assertion. A conflicting result attributed to the
current evaluator is rejected. Reports from a different evaluator are retained
as historical claims alongside a locally derived receipt, with any divergence
explicitly reported. The fingerprint covers the actual source implementation,
dependency lock and Node version. This preserves old experiments when a compiler
improvement changes proof methods or output sizes, without treating historical
claims as current evidence.

Observations do not execute attached reproduction commands. Bundles and
content-addressed records can move through local files, mirrors, removable
media, Git or any compatible transport. GitHub is a community publication
channel rather than a dependency of the protocol.

The protocol is a working local and independently replicable research graph.
Peer discovery uses participant-selected endpoints rather than a hosted global
registry. Semantic research does not yet synthesize arbitrary new algorithms. Semantic discovery operates on actual typed computations and goals. Its trust and measurement scope are intentionally
explicit so later extensions can build on the same immutable evidence identities.
