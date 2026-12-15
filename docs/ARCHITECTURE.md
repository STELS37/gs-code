# Architecture

## Problem

AI agents can make locally plausible changes that cause distant behavioral or visual regressions. A text index or a call graph is useful, but it does not by itself model state, effects, requirements or runtime interactions. Larger context windows alone do not solve this.

## Target architecture

1. **Language adapters:** derive syntax, symbols, types, control/data flow, imports and effect facts from real compiler APIs; preserve source provenance and unresolved boundaries.
2. **Semantic kernel:** versioned typed graph of declarations, data, effects, interfaces, resources, UI components, contracts and evidence. A snapshot has a source/config/toolchain fingerprint. Stable semantic identity and incremental invalidation are evaluated across edits.
3. **Behavior model:** infer observed properties from code and execution, attach explicit executable contracts for desired properties, and never confuse the two.
4. **Change engine:** calculate transitive impact on both old and new snapshots, identify removed and added edges and widened effects, then verify candidate changes atomically against a known baseline.
5. **Verification:** combine type checks, property and differential tests, SMT where supported, protocol/state-machine checks, integration tests, deterministic simulation and browser visual/interaction checks. Distinguish proven, tested, failed and unknown. Preserve assumptions and concrete counterexamples.
6. **Agent interface:** expose focused code-derived context for any source span, impact analysis and verification evidence via a structured API; MCP is an adapter, not the source of truth.
7. **Engineering memory:** preserve reproducible regression cases as tests/contracts; use code evidence, not stale prose, for current behavior.

## Implementation reference

The [generated technical reference](generated/index.md) describes the current code-derived graph, capabilities and contract bindings. The provider-neutral kernel exposes semantic snapshots, source-position context, change impact, portable contract compilation and assessment. Runtime adapters consume a deterministic input-only request; observations are compared with an independent specification and linked to the source graph. The optional value-flow extension uses producer-to-consumer links between parameters, storage, expressions, call results and exits, independent of the source language. Forward and backward traces and old/new flow deltas augment, rather than replace, declaration-level impact. Dependency paths are evidence of static relationships, not proof of runtime causation. Snapshot and plan fingerprints detect data mismatches, not forged execution attestations.

### Resident agent analysis

The resident agent session retains baseline and current graph snapshots and a private, bounded component cache. On refresh, providers that opt into observed-input reuse validate the inputs they actually consumed: source and declaration contents, inherited configuration, path resolution, directory membership and unsuccessful compiler lookups. The Python adapter captures and parses the same source bytes, preserving source encoding and newline normalization. Unchanged components reuse their graph; changed components are analyzed again, then workspace interface links and change evidence are recomputed. Other providers automatically use ordinary full analysis. Reuse statistics are available through the same in-process API and MCP status response. Cache entries are kept in memory for the lifetime of the session; no index files are required. Component-level reuse does not yet imply function-level semantic invalidation or an atomic filesystem snapshot during concurrent editing. The reproducible benchmark `node scripts/benchmark-incremental.mjs 50 3` compares incremental and cold snapshot fingerprints and captured sources across a generated multi-language workspace.

### Streamed snapshot identity and shared resident graph blocks

Canonical snapshot SHA-256 is computed over the historical canonical JSON
byte sequence in bounded chunks, without creating a canonical copy of the
whole graph or a monolithic JSON string. The representation preserves JSON
key ordering, omitted fields and Unicode boundaries. A single producer
validation seals an owned immutable snapshot; subsequent in-process graph
queries can trust that exact frozen object. Public mutable snapshots remain
independently validated. Graph output from the analysis, migration-plan and
compare CLI commands streams with backpressure.

The resident capture session interns ordered graph record blocks by SHA-256.
Stable record identities determine content-defined boundaries, so insertions
and deletions need not shift every subsequent block. A block's canonical bytes
feed both its own fingerprint and the compatible whole-snapshot SHA-256 in
the same serialization pass. Equal live blocks share their frozen records;
an exact data comparison also preserves distinctions that canonical JSON
omits. Snapshot-owned leases and weak references let unreferenced blocks
be collected. The public graph-v1 arrays are still ordinary ordered record
views, and the public capture-session API still provides defensive copies by
default. The resident agent explicitly uses the shared immutable view.
`analysis.snapshotStorage` reports admitted and reused blocks/records,
including an unchanged snapshot reuse.

The resident representation reduces retention and serialization overhead.
Changed TypeScript components reuse eligible per-file semantic fragments;
computing the legacy snapshot fingerprint still reads the entire canonical
byte sequence.

### Versioned Merkle snapshot identity

The explicit Merkle mode uses the same canonical record partitioner and
SHA-256 block objects as the legacy representation. The semantic root
commits to a versioned manifest of the canonical graph header and ordered
collection sequences. Each sequence commits to its collection name,
record count and ordered (block hash, record count) pairs. Physical
compression, routing filters and the legacy fingerprint are not semantic
inputs. The graph carries `snapshotIdentity: "gs-code/snapshot-merkle-v1"`;
its `snapshotHash` is the Merkle root. Graphs without that marker retain the
historical whole-stream SHA-256 contract.

The arena recognizes an unchanged block by its exact ordered, deeply
immutable record references before serialization. Weak references retain
all still-live variants of a block; restoring an earlier pinned version
does not require hashing its unchanged records. Newly encountered blocks
are hashed and compared to the existing content-addressed pool. Immutable
admission checks ordinary data properties recursively, rather than
trusting shallow freezing or mutable accessor/exotic object internals.
Mutable and externally reconstructed graphs are independently validated.

`analysis.snapshotStorage` distinguishes `hashedRecords` from
`identityReusedRecords` and content reuse after hashing. Building the
current directory still traverses the ordered record arrays and validates
graph structure. This is blockwise hashing, not constant-time graph
validation or a balanced tree with logarithmic directory updates.

Use `engine.createCaptureSession({immutableSnapshots:true,identity:"merkle"})`
for repeated in-process analysis and
`engine.captureManifest(manifest,{identity:"merkle"})` for a cold
comparison. The default remains legacy for compatibility with existing
snapshot receipts. `scripts/benchmark-snapshot-merkle.mjs` measures
block admission independently of compiler work and checks cold-root parity.

### Durable semantic snapshots and demand-routed access

`snapshot-store.mjs` persists the same ordered record blocks and captured
source text as canonical SHA-256-addressed objects. SQLite is the current
transactional physical adapter, not an additional graph semantics. New
objects are compressed independently; identical objects are stored once
across snapshots. The block directory binds ordered record references,
source fingerprints, graph metadata and exact-query routing filters.
Publishing the directory and its root is one transaction. Each loaded object
is decompressed and checked against its content identity. The explicit
`verify(snapshot)` API reconstructs and checks the selected snapshot
fingerprint, canonical Merkle partition and complete captured source set.
A sealed block's already verified hash allows publication to reuse its
existing physical object without serialization. Previously loaded routing
metadata is reused by collection and block hash. Existing legacy
directories remain readable, with a Merkle root derived from their block
references. A persisted Merkle directory can check its semantic root before
loading record objects; reading a record still verifies its byte object.

The resident and persistent agents share one record selection and traversal
implementation. Exact declaration name, ID, file, owner, edge endpoints and
interface endpoints use per-block Bloom routing followed by exact record
matching. Source range reads access the captured source object. The decoded
object LRU accounts for canonical uncompressed byte sizes (not JavaScript
heap size). Neither a bounded context query nor a bounded flow trace requires
whole-graph materialization. Prefix and substring searches currently scan
the node collection. Whole-graph comparison, migration and verification
still materialize graph arrays when requested.

Run the persistent mode explicitly:

```sh
node src/mcp-stdio.mjs --manifest project.json --snapshot-store project-snapshots.db
node src/mcp-stdio.mjs --manifest project.json --snapshot-store project-snapshots.db --snapshot <snapshot-sha256>
```

The first mode captures and publishes a snapshot. The second restores a
specific captured version as the current and baseline without invoking a
compiler. Refresh captures live sources into a new snapshot. Checkpoint
advances the session baseline; prior persisted roots remain available by
identity. Legacy persistent capture deliberately releases the full compiler
graph rather than retaining the resident syntax cache. The ordinary
in-memory mode continues to use incremental component and syntax reuse.

Select the incremental Merkle mode with:

```sh
node src/mcp-stdio.mjs --manifest project.json --snapshot-identity merkle --snapshot-store project-snapshots.db
```

This mode retains the resident compiler cache across refreshes while
publishing new immutable objects to the same store. Resume infers the
identity scheme from the selected root; an explicitly conflicting scheme
is rejected. Independent live sessions also use replayable capture
receipts and durable semantic fragments, as described below.

The store is local, with one immutable content-addressed directory per
published snapshot. It detects accidental data corruption, not adversarial
rewriting of the entire database and its trusted root mappings. Storage
statistics distinguish actual compressed object bytes from logical canonical
bytes. A separate process can reproduce cold snapshot access with
`node scripts/benchmark-snapshot-store.mjs <manifest> [exact-symbol]`.
The benchmark uses a temporary database and removes it after measurement.

Further work includes finer-grained semantic invalidation, durable
component-level composition, persistent routing directory sharing,
retained-root reclamation, and blockwise whole-graph comparison without
materializing both versions.

### Replayable capture receipts and cross-process semantic reuse

A Merkle-backed live capture publishes one replaceable receipt per
absolute manifest identity and snapshot scheme. It binds the immutable
root to the observed manifest contents, component manifests, workspace
path resolution and each provider's complete replayable input log. The
receipt includes an implementation fingerprint covering the relevant
analysis kernel, adapter and compiler files and the runtime identity.
Observation argument encoding distinguishes undefined, null and negative
zero and preserves ordered arguments. Replay uses the provider's known
reader functions, not serialized executable closures. A provider without
a complete portable observation log is analyzed normally.

A fresh agent validates the receipt against live observations. A hit
opens only the immutable root directory; neither compilation nor full
graph materialization is required. Negative lookups, changed directory
membership, configuration, source bytes, external declarations and
toolchain observations participate in validation. Changed implementation
identity invalidates the receipt. An unreadable acceleration receipt
causes a fresh capture and replacement, without changing prior immutable
roots. Receipt publication follows snapshot publication, so interruption
can lose a cache hit but cannot publish a receipt referencing a missing
root. The receipt is stored in the existing SQLite database, without
another copy of the semantic graph.

For a standalone TypeScript project, the receipt also carries the
previous complete compiler dependency domain: ordered source membership,
exact source text and parsing fingerprints, resolution signatures,
dependency edges and shared/global input membership. A new compiler
program constructs the current domain, closes invalidation over the
union of old and new dependency edges, and identifies eligible
unchanged files. Their prior declaration, effect, dependency and flow
records are recovered by streaming verified canonical block data from
the existing snapshot. Declaration and port layouts are rebound to
fresh AST nodes using the same lexical identity rules as extraction.
No AST or second semantic record store is serialized. Flow evidence
is partitioned by originating file and reassembled in canonical order.
An unavailable domain or inconsistent layout falls back to extraction.

`persistentCapture.hit` and `validatedObservations` expose a root replay;
`semanticMode: "persisted-dependency-fragments"` distinguishes an edited
capture that reuses facts from an earlier process. Exact replay applies
to whole workspaces as well; cross-process partial fragment recovery
currently applies to standalone TypeScript provider roots. Python
reuses an unchanged root, while edited Python components still run
their parser. Edited workspaces use ordinary composition; an existing
resident session can still reuse its in-memory component cache.

Fresh ASTs, full compiler diagnostics, HTTP extraction and final graph
assembly remain necessary after edits. Replay verifies observed inputs,
not an atomic snapshot of a concurrently edited filesystem. Like the
snapshot store, the receipt cache assumes a trusted local producer and
root mapping. Run `node scripts/benchmark-durable-capture.mjs [manifest]`
to measure independent process startup and, for the generated fixture,
edited fragment recovery and independent cold parity.

Observed DE3 experiment, implementation `78bcaad`, isolated GreenChat
server sources from commit `12dcb77dd1610753baf1010ac9bac568b0f5631f`:
445 project files and 1,697,946 semantic records. Initial capture and
publication took 177.914 s, while independent-process replay validated
8,465 observations and opened one directory object in 0.458 s. The
compressed receipt occupied 411,137 bytes. After a one-line change in
`capital_risk_gates.ts`, a third process recovered 443 file fragments
and extracted two; the result reused 10,811 of 10,817 persistent blocks.
The edited capture including publication took 129.942 s, versus
69.578 s for independent cold analysis excluding publication. Merkle
roots matched and the cold analysis reported zero compiler errors.
This demonstrates cross-process semantic reuse, not an edited-capture
latency improvement: recovering and rehashing the globally ordered
records still dominates the changed path.

### File-owned fragment roots and lazy graph assembly

The explicit `fragment` snapshot identity removes the globally sorted
physical layout from the changed-capture path. A root commits the
compiler source order, global metadata (inputs, diagnostics, interfaces),
and each file's ordered semantic block references. The immutable blocks
use the existing content-addressed object table, compression and routing
mechanism, rather than a second copy of the global graph. A full logical
graph can still be independently materialized by merging the file-owned
runs. Cross-file flow evidence is joined in the original compiler source
order; the ordinary graph-v1 observations retain their existing meaning.

For an eligible unchanged file, the dependency receipt establishes
source and compiler-domain equality. A fresh AST enumerates its
lexical declaration and port identities, without reading its old
record blocks. The directory commits a binding hash and the external
node and port identities actually referenced by each fragment. Both
fresh and retained reference boundaries are checked against current
lexical bindings before a new root is published. An unchanged
fragment is represented by a store-owned reference, not a caller-
supplied block list. Existing HTTP response ports can be recovered
from the prior committed interface facts; global HTTP observations
and compiler diagnostics are still computed freshly.

The persistent exact selection API reads candidate blocks only and
merges matching runs; prefix search, full verification, migration and
whole-graph change review may still materialize larger views. An agent
can call `gs_refresh` with `review:false` to update the pinned root
without immediately constructing a complete change report. Existing
review semantics are preserved by the default or a subsequent
`gs_review` call.

Run:

```sh
node src/mcp-stdio.mjs --manifest project.json --snapshot-identity fragment --snapshot-store project-snapshots.db
node scripts/benchmark-durable-capture.mjs --fragment
```

The current fragment identity supports standalone TypeScript provider
roots. The existing legacy and Merkle formats remain readable and keep
their identities; multi-component workspace composition continues to
use those existing modes. Fragment admission avoids rehashing old
payloads, but still parses the current compiler input domain, verifies
lexical identities, processes diagnostics and HTTP observations, and
reads source texts to establish input equality. This is not a proof
of all compiler dependency semantics.

Observed DE3 experiment, implementation `db2d502`, on the same isolated
GreenChat server revision and one-line edit described above: 445 source
files and 1,696,024 file-owned records (excluding global metadata).
Initial capture and publication took 68.668 s; replay took 0.389 s.
A new process updated the edited graph and published it in 17.221 s,
retaining 443 fragments and hashing 6,115 records; 1,689,909 records
were referenced without loading or hashing their payloads. Only two
directory objects were read on that path. The independent materialized
cold analysis took 68.089 s and produced the identical fragment root,
with zero compiler errors. An exact `holdAsset` context query matched
the cold graph, taking 61 ms and reading 79 objects after publication.
The first snapshot occupied 152,937,217 compressed object bytes versus
183,580,594 bytes for the earlier global Merkle experiment; these
measurements are separate executions and server load was not controlled.
The edited publication added six byte objects including the new directory
and source text. The remaining major costs are full compiler input
processing and the global diagnostics pass; directory metadata is still
rewritten as one object per root.

### Compiler syntax reuse and source coordinates

The resident TypeScript provider retains compiler-owned source trees from the preceding successful analysis in memory. It reuses a tree only when its complete text, parsing settings and resolution-related observed inputs match. Changed files are parsed again. A fresh compiler program, module resolution and type checker are produced on every component cache miss. Semantic diagnostics may reuse an established empty result over an unchanged compiler dependency domain; the other diagnostic phases remain live. Configuration or resolution input changes discard the syntax cache. An unsuccessful capture discards private compiler state while retaining prior graph evidence.

### Dependency-closed incremental semantic extraction

The TypeScript adapter partitions declaration, reference, effect, boundary
and value-flow observations into file-owned semantic fragments. A fragment
also retains its lexical declaration and parameter/storage/return port
layout, allowing reanalyzed callers to resolve unchanged callee ports
without walking the callee body. The dependency domain comes from the
current compiler's module and type-reference resolutions, path references
and imported module symbol declarations, including merged ambient modules.
Resolution signatures record specifier, resolution mode and target rather
than merely the set of referenced files.

On refresh, changed source trees, changed resolution signatures and changed
global-scope membership seed invalidation. The reverse transitive closure
uses both prior and current dependency edges, so cycles and re-export
chains are invalidated as a unit when necessary. External compiler files,
global/script files, JavaScript binding contexts and module augmentations
are shared semantic inputs; a change reaching their dependency domain
causes full semantic extraction. Changed input membership or an incomplete
compiler dependency domain also causes full extraction. An unchanged file
outside the affected cone can reuse its previous fragment and port layout.
These are dependency-model guarantees, not a proof of arbitrary TypeScript
checker behavior.

All fragments are merged in the original canonical record order by a
stable ordered-run merge. Flow-edge evidence is merged without modifying
earlier snapshots. The output remains graph-v1. TypeScript adapter contract version 4
canonicalizes parseable union-type display alternatives recursively,
preserving ordered intersections, overloads, tuple positions and all other
type text. Type allocation order in a lazy compiler checker otherwise makes
identical union observations depend on earlier extraction queries. Older
provider snapshots retain their own identities. Compiler diagnostics and
HTTP interface observations are now demand-routed as described below.
Metrics in `providerDetails` distinguish
reused syntax trees from reused semantic files, declarations and flow
ports, and report full-domain invalidation reasons. The existing
`scripts/benchmark-incremental.mjs` compares a root edit with a leaf edit
and checks every incremental result against a fresh full analysis.
The resident and persistent capture modes support this reuse; the durable
snapshot reader remains independent of compiler state.

### Dependency-closed diagnostic emptiness and HTTP demand routing

The compiler dependency domain also identifies unchanged inputs for which
the preceding semantic-diagnostic query returned an empty result.
The portable compiler receipt retains these file identities, not
serialized diagnostic objects or another copy of compiler messages.
The current compiler domain must agree on input membership, source
versions, parsing and configuration settings, resolution observations and
shared/global input dependencies. A changed shared domain or an
incomplete dependency domain uses full diagnostics.

TypeScript's own `getPreEmitDiagnostics` still composes configuration,
option, syntax, global, semantic and declaration diagnostics. The
semantic phase skips only eligible prior empty queries and checks the
remaining files with the public compiler API. If any checked file yields
a semantic diagnostic, the ordinary whole-program semantic query
supplies the complete positive result, preserving the compiler's
canonical message ordering and deduplication. Other diagnostic phases
remain fresh. This reuses an empty observation under the existing
compiler dependency model; it is not a proof of general TypeScript
diagnostic equivalence. No compiler options are changed and no emitted
JavaScript, declarations or build-info files are needed.

The declaration enumeration also collects HTTP syntax candidates in
compiler-file and lexical traversal order. Actual fetch and JSON
symbols are resolved with the current checker. The const binding pass
runs only when a platform fetch observation and a relevant JSON
receiver exist; identifier names select candidate declarations, and
compiler symbol identity determines the actual binding. This preserves
the prior binding semantics, including cross-file script bindings and
escaped identifiers. Unrelated const declarations no longer require
checker lookups for HTTP extraction. Resident fragments share the
syntax index with their AST; independent captures regenerate it during
the existing lexical rebinding walk. Response shape inference remains
live, with the original candidate observation contract.

`providerDetails` exposes `checkedDiagnosticFiles`,
`reusedDiagnosticFiles`, `semanticDiagnosticFallback`,
`diagnosticsMs`, `httpConstCandidates`, `httpBindingQueries` and
`httpExtractionMs`. Full graph identities are preserved, including
the existing response-shape representation.

Observed DE3 experiment, implementation `98b1871` compared with
`51dc2ec`, on the isolated GreenChat source revision and one-line
edit used above. Both variants used the same fixture location,
separate databases, and independent processes for initial and edited
captures. Initial capture plus publication took 78.289 s before and
70.625 s after. Edited capture plus publication took 16.353 s before
and 7.319 s after (2.23x). The new edited capture parsed 1,922 compiler
inputs and reused 443 of 445 project fragments, skipped 1,920 empty
semantic-diagnostic queries, checked two files, and returned zero
compiler errors. Diagnostics took 60.31 ms; HTTP extraction took
8.20 ms with no checker queries for 21,501 const candidates. Both
initial and edited root hashes and physical directory hashes matched
the earlier implementation exactly. An independent cold materialized
capture took 76.444 s and matched the edited root with zero compiler
errors. The server load was not controlled. The exact implementation
revision passed all 95 selected regression tests and the self-bootstrap
check. The full compiler input parse, dependency analysis and lexical
rebinding remain live after an edit.

### Shared resident compiler ownership

Persistent fragment capture now retains a single current compiler state
per capture owner. After successful publication, the owner retains live
source trees, lexical declaration/port layouts, HTTP candidate indexes
and store-owned fragment references, rather than a second copy of
immutable semantic records. The state is associated with the exact
published root and capture receipt hash. A different receipt, changed
observed configuration or resolution inputs, or an unsuccessful capture
invalidates the relevant resident state. The durable receipt and snapshot
remain available to independent cold processes.

A project-scoped shared MCP owner lets multiple independent clients use
one capture session and snapshot store. Every MCP connection still has
its own current root, baseline, review and verification state.
Concurrent capture requests are serialized by the synchronous capture
kernel; the next request replays the published receipt instead of
extracting the same graph. Disconnecting clients does not terminate
the compiler owner. The owner uses the existing SDK's MCP transport
over an owner-private Unix domain socket. The independent stdio relay
does not load the compiler, semantic engine or database.

For example, in an existing owner-private socket directory:

```sh
node src/mcp-stdio.mjs --capture-server project.json --snapshot-store snapshots.db --socket /path/to/private/capture.sock
node src/mcp-stdio.mjs --capture-connect /path/to/private/capture.sock
```

The first command is the resident project service; the second is the
standard stdio MCP command for each agent. The owner defaults to the
fragment identity and also accepts the existing Merkle identity.
Current local socket transport is Unix-only. The project and database
are selected when the owner starts. The independent in-process and
stdio capture paths remain available. A new owner can replay durable
snapshots without restoring the prior process's ASTs.

The existing benchmark supports the shared MCP path:
`node scripts/benchmark-durable-capture.mjs --shared [manifest]`.
An explicit manifest is read-only; the generated fixture exercises
an edit and independent cold parity.

Observed DE3 experiment on the isolated GreenChat revision and the same
one-line edit used in the earlier experiments: the initial MCP capture
and publication took 72.522 s, and a second independent MCP client
opened the unchanged root in 0.278 s. Its edited refresh with deferred
review took 2.753 s, reusing 1,921 of 1,922 syntax trees and 443 of 445
semantic fragments. Two files required semantic diagnostic queries
(44.74 ms for the diagnostic phase); HTTP observation took 1.38 ms.
The resident JS heap after garbage collection was about 550 MB, with
process RSS about 1.82 GB. These measurements include the shared owner
and its own database cache, not the independent relay processes.
The independently computed cold root matched exactly in 94.672 s
with zero compiler errors. This is a warm-owner versus cold-process
comparison; load was not controlled across experiments. The exact
implementation revision `511c406` passed all 100 selected tests and
the self-bootstrap check. The final generated 60-file benchmark
also matched its independent cold root (0.555 s edited MCP refresh).

### Multi-project capture ownership and shared resource accounting

A configured capture pool hosts independent project/identity domains in
one process. Each normalized manifest path and identity has one lazy
capture owner; additional endpoint aliases share it. All owners use one
content-addressed snapshot database, so identical semantic objects and
roots need not be stored twice even when their compiler input domains
differ. Each MCP connection retains its own pinned roots and review
state. The single-project service and independent capture paths remain
available.

The existing native resource pool arbitrates reconstructible compiler
state and the shared snapshot decode cache. The capture operation pins
its owner until publication finishes. Reclamation discards the resident
capture session and its compiler state, not committed snapshots, receipts
or agent baselines. An unchanged root can be replayed without recreating
a compiler; an edited project can reconstruct eligible fragments from
its durable receipt. The CLI uses the same process-wide resource pool
as native computation caches.

Compiler accounting is an estimate, not a hard RSS limit. TypeScript
weights include UTF-16 source bytes, 192 bytes per compiler syntax node,
256 bytes per lexical declaration and 4096 bytes per input file.
Retained materialized component graphs in other capture modes are
weighted at 320 bytes per semantic record, with observation/source
allowances. The decode cache retains its existing raw-byte weight.
These estimates support demand-based reclamation at safe operation
boundaries; active operations, pinned views and transient compiler
allocations can consume additional memory.

The snapshot store shares decoded routing structures across live views
of the same immutable root and directory hash. A weak registry does not
extend the lifetime of old roots in memory. Full materializations are
also weakly shared when requested without a separate admission arena.
The materialized graph is immutable, while each caller receives
detached summaries, relations and ordinary record results. Explicit
verification still takes the ordinary directory/block reading path
rather than accepting a cached full materialization.

A pool configuration uses paths relative to the configuration file:

```json
{
  "schema": "gs-code/capture-pool-v1",
  "snapshotStore": "snapshots.db",
  "socketDirectory": "private",
  "maxBytes": 1073741824,
  "projects": [
    {"id": "backend", "manifest": "backend.json"},
    {"id": "workspace", "manifest": "workspace.json", "identity": "merkle"}
  ]
}
```

The owner-private socket directory is created as part of the local
service setup. Start the service and connect standard MCP clients:

```sh
node src/mcp-stdio.mjs --capture-pool pool.json
node src/mcp-stdio.mjs --capture-connect private/backend.sock
```

The default compiler identity is fragment; Merkle owners also support
the existing mixed-provider workspace capture. The pool exposes
`gs_capture_resources` for compiler residency, capture/replay counts,
evictions, the shared resource account and storage/view statistics.
Endpoint aliases identify their shared owner. The API permits adjusting
the resource budget without changing project revisions. The current
transport is local Unix-domain sockets, and captures execute
synchronously in one process.

Observed DE3 experiment, implementation `3a66670`: isolated GreenChat
server and administrative client at source revision
`12dcb77dd1610753baf1010ac9bac568b0f5631f`. Two project owners and eight
independent MCP connections shared one store. Six additional backend
clients reused the already decoded view with zero new view builds.
Compiler estimates were about 393.58 MB for the server (1,710,117
syntax nodes) and 36.93 MB for the admin client. Reducing the budget
to 410,355,564 bytes evicted the least recently used server state
while the admin state and all pinned snapshots remained usable.
After an isolated one-line server edit, durable fragment recovery
took 6.366 s (443 of 445 fragments retained); a subsequent warm edit
took 2.412 s (one of 1,922 syntax trees parsed). Independent cold
materialization of the final edited source took 67.687 s, produced
the identical root, and reported zero compiler errors.

Reducing the budget to zero removed all accounted disposable compiler
and decode state. After explicit garbage collection, occupied JS heap
fell from 544,534,096 to 91,381,848 bytes; RSS remained about 1.91 GB.
Four immutable roots, two capture receipts and pinned agent access
survived. The experiment does not establish a hard process-memory
bound or controlled latency comparison. The exact implementation
revision passed 112 selected regression tests and the self-bootstrap
check, including mixed-provider workspaces and partial endpoint
startup rollback.

### Shared immutable lexical plans and dependency-index maintenance

Compiler-owned syntax trees, symbols and checker state remain local to
their capture owners. The multi-project pool now shares a separate
path-independent lexical traversal plan keyed by source content hash,
compiler version and source parsing properties. Each packed plan retains
only the branches containing declarations or HTTP syntax candidates,
with child ordinals, syntax kinds, positions and subtree lengths.
Rebinding checks the selected node identities in the current AST;
a mismatch discards the plan and uses the full traversal. Declaration
identities are computed with the current relative file name and owner,
and checker-derived semantics remain local to the current project.
Identical source under different file names and type environments can
therefore reuse the plan without reusing a previous type observation.
The plan contains no compiler-owned object or absolute file path.

The shared resource pool accounts for lexical plans independently of
compiler residency. Its compact immutable plans can survive eviction of
the larger compiler state, and pressure can reclaim them by recent
demand. The estimated weight includes packed integer storage and key
and entry allowances. Source fingerprints are also reused for an
unchanged live syntax tree instead of hashing its text repeatedly.

Dependency extraction still observes the actual current compiler
module, type-reference and symbol targets. Exactly equal dependency
rows retain their prior arrays; exactly equal sorted resolution facts
retain their prior hashes. A retained reverse-dependency index updates
only rows affected by changed imports. Dirty-cone traversal uses both
the old and new reverse edges, including removed references. A durable
recovery reconstructs the prior reverse index from the portable
dependency rows; raw resolution facts and the live reverse index are
resident accelerators, not additional persistent graph copies.
Input membership, incomplete domains and shared/global invalidation
continue to use the existing conservative semantics.

The provider reports lexical plan hits/builds/fallbacks, recursively
visited and avoided syntax nodes, lexical stage time, dependency row
reuse, resolution row hashing, and reverse-index maintenance mode.
Avoided node counts describe recursive traversal, not skipped TypeScript
parsing or all sibling enumeration. The pool reports the lexical cache
alongside compiler and snapshot residency.

Observed DE3 experiment, implementation `471d300`, isolated GreenChat
server revision `12dcb77dd1610753baf1010ac9bac568b0f5631f`. Its 445
initial lexical plans occupied an estimated 4,505,552 bytes. Four
edited captures started from the same immutable prior root and portable
receipt, with fresh compiler sessions and store connections. In order,
without plans, with plans, with plans, and without plans, total capture
times were 11.390, 9.566, 7.599 and 7.736 s. The lexical stage took
1169.26, 835.50, 420.15 and 1315.29 ms. The first shared trial retained
444 plans and avoided 887,878 recursive visits; the second retained
445 plans and avoided 889,194 of 1,068,338 recursive visits (83.2%).
All four produced exactly the same edited root as earlier experiments,
retaining 443 semantic fragments and hashing 6,115 records. The
median lexical stage was about 1.98x faster; the limited total-time
samples and concurrent server workload do not establish a controlled
end-to-end speedup.

A subsequent resident edit parsed one of 1,922 syntax trees, reused
all 1,922 resolution hashes and dependency rows, and retained the
reverse index. It took 3.465 s. An independent cold analysis took
78.341 s and produced the identical final root with zero compiler
errors. The exact implementation revision passed all 114 selected
regression tests and the self-bootstrap check. Cross-project tests
cover renamed identical source with different resolved types and
HTTP symbols, and dependency tests cover redirecting an import and
subsequent edits to both the detached and attached dependencies.

### Exact observation epochs and retained compiler structure

Standalone durable fragment captures now share a capture-scoped input
epoch across receipt validation and compiler observations. Every
distinct reader and losslessly encoded argument tuple is sampled live
on first use. Later requests during the same capture reuse that exact
value and fingerprint; mutable results are detached. No modification
time or previous capture's cached file content is used as freshness
evidence. Repeated observations are sampled again before publication.
If their values changed, a fresh ordinary analysis replaces the
attempt before publication. This is not an atomic filesystem snapshot:
inputs sampled once and edits after the final validation remain subject
to the ordinary observed-input capture contract.

The resident compiler uses TypeScript's official oldProgram construction
path when the previously observed non-source resolution domain still
matches. Skipped host queries, including negative lookup observations,
are inherited only after current validation. If complete structural
reuse fails, a fresh program resolution pass drops inherited-only
observations and reuses already parsed syntax from this capture.
The current checker, dependency facts and diagnostic admission remain
live. The exact observation epoch is cleared at capture completion.

Retaining an entire checked Program proved too expensive. The final
implementation retains a separate structural Program that is never asked
for a checker, then uses a second official Program constructed from
that structure for semantic checking. Retention requires complete
structure handoff with identical ordered source object membership.
Compiler host callbacks are separated from prior analysis closures and
closed after extraction so the retained structure does not keep a chain
of old analysis contexts alive. A later compiler exception during
resident reuse can retry through the ordinary fresh provider path.

Observed DE3 experiment on the isolated GreenChat server source revision
`12dcb77dd1610753baf1010ac9bac568b0f5631f`, with three sequential
one-line edits replacing the same literal with 1n, 2n and 3n. Both
implementation revisions `bd52bed` and `5598fd7` used archived
implementations and the same dependency installation. Initial and
each edited root matched across the two runs. The first implementation
retained a full checked Program: edited capture times were 2.285,
2.333 and 2.276 s; occupied heap reported after the third capture was
1,584,759,656 bytes (GC performed before capture). An independent cold
analysis of its final root took 65.253 s and reported zero errors.

The separated structure implementation's edited captures took 2.113,
2.181 and 2.900 s, with 59.82, 59.65 and 90.81 ms for compiler
structure construction and a further 34.44, 50.59 and 46.50 ms for
semantic Program handoff. Each parsed one of 1,922 compiler inputs
and retained 443 of 445 semantic fragments. The unchanged capture
took 0.229 s. After the third edit the observation epoch recorded
26,881 logical requests, 8,467 live first samples, 18,414 reused
requests and 8,467 verification reads. Thus it issued 16,934 reader
invocations including verification, not just the first-sample count.
These are reader invocations, not disk I/O operations or a measured
before/after physical-read comparison. Occupied heap after explicit
GC was 530,053,312 bytes initially and 565,462,520 after the third
edit. RSS at that point was 2,060,701,696 bytes. Heap figures across
the two experiments use different GC timing; they are not a controlled
peak-memory comparison. Server load was not controlled.
The final independent cold analysis took 76.421 s and produced the
identical final semantic root with zero compiler errors. The final exact
revision passed 125 selected regression tests and the self-bootstrap
check.

Independent compiler sessions still parse their own TypeScript trees.
Pinned views and transient compiler allocations remain distinct from
the disposable resource estimate.

### Shared physical fragment directories and demand-routed review

The fragment snapshot semantic identity remains unchanged. Large roots
now use physical directory v2: ordered pages of up to sixteen file
descriptors and their source-object references, addressed by immutable
object hashes. Single-page directories remain inline. The reader also
accepts the original large inline directory; subsequent changed roots
can use the paged format. Opening a paged root verifies each page's
object hash and reconstructs the same original semantic manifest for
root verification. The physical format is not a new semantic identity;
older binaries without the v2 reader do not open new paged roots.

Retained fragments preserve their descriptor identities. A page with
the same ordered descriptors and source-object identities is referenced
without encoding it again. Live shared views weakly share pages and
decoded routing tables across roots. The registry does not independently
retain their lifetime. Source strings still undergo current content-hash
validation before publication. Matching prior source references admitted
by the same store eliminate repeat encoding and object insertion even
when a source is semantically reanalyzed. No caller-supplied object hash
is accepted in place of the current source validation.

The durable fragment agent review now compares value-flow ports and
edges through differing content-addressed blocks. Common blocks need
not be decoded for the delta. Cross-file flow edges can have evidence
in multiple fragments; exclusive candidate keys are checked against
common blocks before declaring additions or removals. The ordinary
flow-change algebra computes the same port and edge changes from these
exact deltas. Batched routing finds downstream edges in the original
pinned roots, retaining only adjacency IDs for selected blocks during
the traversal. Dense frontiers can read blocks instead of probing each
key. The declaration-impact algorithm retains its full declaration
projection, but identical declaration blocks are decoded and detached
once across both versions. No complete flow graph or semantic snapshot
materialization is required for this review. Explicit full verification,
legacy and workspace comparison paths retain their existing behavior.

The generated sixty-file durable benchmark retained 59 source objects,
59 semantic fragments and three of four directory pages on an isolated
one-file edit. It encoded one source and one page, wrote 61,541
compressed bytes of directory objects, read only directory objects
during refresh, and matched the independent cold root. Tests cover
legacy inline-directory migration, damaged page detection, detached
source validation, common cross-file edge evidence, and exact review
parity across changed calls, redirected imports, diagnostics and
file membership changes.

Observed DE3 experiment on GreenChat server revision
`12dcb77dd1610753baf1010ac9bac568b0f5631f`, implementation `a1028ba`:
the 445-source initial capture wrote 28 directory pages plus root
(8,430,384 raw / 5,329,394 compressed bytes). The same one-line edit
used in earlier experiments retained 443 semantic fragments, 444 source
objects, 27 pages and 429 decoded fragment routes. One source and one
page were encoded again. Only 658,842 raw / 275,770 compressed directory
bytes were written; the two new directory objects were the only
objects read during publication. Initial capture took 149.552 s and
edited refresh 4.025 s under concurrent server load; these times are
not a controlled latency comparison. The edited semantic root matched
the earlier experiments. Demand-routed review took 18.119 s, decoded
362,979,420 raw object bytes (9,809 reads), and did not materialize
either full snapshot. It found three modified flow ports, no added
or removed flow edges, and two flow-affected files. The ordinary
verification scope remained all 445 files. The independent full-review
reference materialized both snapshots in a separate process and took
453.274 s, reading 26,618 objects and 1,183,117,000 raw object bytes.
Its complete change-report hash exactly matched the demand-routed
report (af1d338844786eca05a7dcc7c0740b3e5511459ff1a49854f0b136f49d86d920).
The observed time ratio was about 25x; this was not a controlled
server-load comparison. Decoded byte counts were 69.3% lower. A
separate full-flow-array reference also exactly matched the sparse
flow delta and closure: 32.080 s versus 2.823 s, with 873,813,554
raw object bytes read by the full-flow reference. A separate cold
capture in 78.598 s reproduced the edited root exactly with zero
compiler errors. The exact archived implementation passed all 130
selected tests and the
self-bootstrap check.

The current page partition follows compiler source order, so insertion
or removal can shift later page boundaries. This is a physical layout
choice, not semantic invalidation.

### Content-addressed declaration impact topology

New fragment directories optionally reference a compact declaration
topology object per file. Its canonical node ID sequence and integer
arc triples use the original node and edge record ordinals. The
endpoint table contains the local nodes and exact external-node
boundary; kinds and file identities preserve the original traversal
semantics. Names, types, source locations and evidence remain in the
ordinary semantic blocks. The topology is derived from admitted
records at publication, participates in the physical directory
identity, and does not change the semantic root. An existing root
never acquires unused topology objects. Older descriptors without
this reference reconstruct the projection from their original
node and edge blocks. Explicit store verification checks each
present topology against the ordinary canonical records.

Durable fragment comparisons compute declaration and effect deltas
from differing block identities. Common blocks are checked for
duplicate semantic effects and boundaries, just as shared flow-edge
evidence was handled before. A review shares local topology indexes
by content identity across both snapshots. Local adjacency is
expanded only when an affected declaration demands it. Membership
and external-node boundaries route cross-file neighbors; canonical
edge order preserves the existing declaration evidence witnesses.
An ordinal lookup reads and checks the original node or edge record
when a witness needs its source evidence. Compact topology and the
demanded record cache are transient to the comparison.

Broad file impact uses a monotone dual-version fixed point. Each new
affected file adds its declarations to the retained traversal in both
versions once. Each traversal keeps its reached nodes and inspected
call/containment/write state rather than restarting after every file
expansion. The ordinary materialized comparison retains the original
whole-graph fixed point as the reference. Declaration-scoped evidence
still uses the same ordered seed and traversal algebra. An unchanged
root comparison needs neither topology expansion nor record reads.

The 48-independent-file regression changes one literal, retains all
48 topology identities, shares their indexes across both versions
and expands adjacency for just the changed file. Tests cover exact
reports in both directions, redirected imports, writes, type and
membership changes, legacy directories, duplicate effect evidence,
and damaged topology objects.

Observed DE3 experiment, implementation `c8bb5ec`, GreenChat server
revision `12dcb77dd1610753baf1010ac9bac568b0f5631f`: initial capture
of 445 sources and 1,696,024 semantic records took 75.862 s. The
one-line literal edit took 1.744 s, retained 443 semantic fragments,
444 source objects, 27 of 28 directory pages, and all 445 topology
objects. The initial topology objects occupied 9,068,714 raw /
4,354,184 compressed bytes; the edit wrote no new topology object.
Both roots exactly matched the previous GreenChat experiments.

Independent processes reopened the same database and compared the
same two pinned roots with the new kernel and the preceding
`a1028ba` implementation. Review took 2.802 s versus 9.252 s, with
6,101 versus 9,809 decoded objects and 218,248,956 versus 362,979,420
raw object bytes. Both complete report hashes were identical to the
earlier full-materialization reference
`af1d338844786eca05a7dcc7c0740b3e5511459ff1a49854f0b136f49d86d920`.
New review loaded 445 topology objects, reused 445 local indexes,
expanded 15 adjacency indexes, and read 18 witness blocks
(798,224 raw bytes). One file changed; graph impact reached seven
files, value-flow impact two files, and each version had 60
declaration witnesses. Conservative verification still included all
445 sources. Post-GC occupied JS heap was 44,223,448 versus
217,973,744 bytes and RSS 408,240,128 versus 628,809,728 bytes.
These are end-of-review measurements, not peak allocations or
controlled repeated performance trials. The archived implementation
passed all 132 selected tests and self-bootstrap verification.

### Exact fragment-boundary routing

A changed-root comparison no longer loads every compact topology.
The immutable fragment descriptors already identify every external
declaration and lexical port referenced by each file. A new root
optionally references one compact boundary-routing object: the
canonical order of these existing external identifiers is bound by
hash, and their owner file ordinals are recorded without duplicating
the identifiers. The object also binds the compiler fragment order.
It is derived from the currently admitted lexical bindings and does
not change the semantic root. Old roots without it retain exact
owner lookup through the original semantic blocks. Explicit store
verification reconstructs and verifies the routing object from the
materialized graph.

Each query-local router resolves a node or port to its owner and
the fragments with an external reference to that identity. Changed
records and file-owned edge evidence establish local ownership.
Declaration membership and adjacency are loaded only for reached
files; their original witness ordinals remain checked. Flow closure
routes outgoing-edge blocks to the exact candidate files and port
records to their owners. Shared edge evidence is checked in common
blocks of the same routed domain. Effect and boundary duplicates
need only their owner file. These are routing accelerators over
the original semantic records, not a replacement semantic graph.

Observed DE3 experiment on GreenChat revision
`12dcb77dd1610753baf1010ac9bac568b0f5631f`, implementation `ee31c99`.
The 445-source initial capture took 85.740 s and wrote one routing
object of 36,989 raw / 14,998 compressed bytes. The one-line edit
took 1.773 s, reused that routing object and all 445 topology
objects, and wrote seven new objects (338,964 compressed bytes).
The two semantic roots matched previous experiments exactly.

Independent processes compared the same pinned roots, disabling
the disposable decoded cache in both implementations. The new
review took 184 ms versus 2,670 ms in `c8bb5ec`. It read 127
objects and 6,871,951 raw bytes, versus 6,103 objects and 218,357,598
raw bytes. Fifteen declaration topologies were loaded rather than
445. Isolated downstream flow closure took 54 ms versus 2,221 ms,
with 5,066,664 versus 207,940,284 raw bytes decoded. The complete
report hash was unchanged
(`af1d338844786eca05a7dcc7c0740b3e5511459ff1a49854f0b136f49d86d920`).
The declaration and flow impact remained seven and two files,
respectively; verification still included 445 files. The observed
ratios are single comparisons, not controlled latency guarantees.
The archived implementation passed 134 selected tests and
self-bootstrap verification.

The next refinement (`acdf953`) passes changed port records and
edge evidence directly to the internal downstream traversal.
Their already established local ownership and port facts eliminate
redundant owner lookups and repeated projection of known ports.
The public arbitrary-ID reachability query does not accept these
internal hints. Cross-file tests exercise both the internal seeded
path and ordinary external-port lookup, and verify older roots
without the sidecar. No additional physical metadata is required.

A second experiment used the same GreenChat source revision and the
`acdf953` implementation. The initial and edited semantic roots
again matched. Four independently reopened reviews with decoded
caching disabled ran in old/new/new/old order (521.07, 300.16,
206.60, 369.81 ms). The preceding routing implementation read
127 objects / 6,871,951 raw bytes in each trial; the seeded
implementation read 93 objects / 4,733,117 raw bytes. All 34
owner-search block reads were eliminated, six port facts reused,
and all complete report hashes matched. This removes 31.1% of the
previously decoded bytes without new storage metadata. Timing
samples are limited and server load was not controlled.

A narrow source delta does not guarantee a narrow affected closure.
Query-local indexes and transient allocations remain distinct from
disposable compiler resource weights. The directory itself is still
admitted against the full semantic manifest.

Agents can resolve compiler diagnostics or stack-trace source coordinates directly with `gs_find` using `file`, `line` and optional `column`, and request dependency and source context in the same call. Locations refer to a pinned snapshot and use one-based UTF-16 columns, shared by the agent and CLI context APIs.

### Declaration-level change evidence

The change kernel also returns narrow, source-linked declaration impact witnesses in each original snapshot. Modified symbols, added or removed semantic dependencies, and changes in effects seed state-aware traversal. Each reached declaration records a direct cause or a dependency/state-write witness; a write through an unchanged callee retains its call chain. Implicit file ownership does not expand every unrelated sibling into this focused view. The existing broader file-level verification and value-flow analysis remain independent of this prioritization. The agent API and MCP expose these witnesses as `declaration-impact-before` and `declaration-impact-after` pages via `gs_changes`, with optional pinned source and dependency context in the same request. `source-changed-files` provides the exact changed source inputs separately. Pages compact only the requested evidence.

### Shared ordered-pair semantic reviews

A resource-managed shared snapshot store now owns immutable change
reports keyed by the ordered baseline and candidate semantic identities.
Project aliases and independently captured identical roots can share
the result, while each agent keeps its own pinned baseline, current
root, expected-root checks and explicit checkpoints. The store admits
only pinned views opened by that store. The report includes the complete
existing comparison semantics, not a summary or a runtime verification
result. Reversed pairs remain distinct.

The synchronous comparison kernel computes and seals the report before
publishing a cache entry. Subsequent review summaries and change pages
reuse that exact immutable report; agent APIs still return detached
results. Failed computations are never retained. No source, receipt or
semantic object is written by the review cache, and explicit snapshot
verification still reads the ordinary original records. Merkle and
legacy comparisons use their existing full-graph path on cache misses.

The existing native resource pool accounts for reconstructible reports
as `snapshot-review`. The retained object graph has an estimated weight
that counts each object once and includes strings, keys and container
overhead. Measured reconstruction cost contributes to the resource
retention policy; the review cache discards least-recently-used reports
when reclaimed. An oversized report is returned without admission.
Agent sessions using this cache retain no second reference to the full
report, so eviction and a zero budget really remove the resident
result while leaving the authoritative roots available for recomputation.
Shared-view stores default to the existing native resource pool unless
explicitly unaccounted; multi-project capture pools use their configured
resource domain. Explicitly unaccounted stores retain session-local
comparison behavior. Reports are process-local and reconstructible,
not a new durable representation or cross-host protocol.

Integration tests with four MCP clients across two project manifests and
an alias obtain one report build and three initial hits; subsequent
change pages perform no additional semantic reads. They also check
reverse pair identity, detached in-process pages, Merkle roots, separate
checkpoints, zero-budget recomputation and failure/recovery after a
damaged acceleration object. The new report cache does not retain
runtime test outcomes or conflate independently supplied test catalogs.

Observed DE3 experiment with implementation `7bb3d54` and GreenChat
revision `12dcb77dd1610753baf1010ac9bac568b0f5631f`. Initial capture
(1,696,024 records) and the one-line edited capture reproduced the
previous roots. Four independent process trials reopened the same
database, created eight actual agent sessions resumed from the old
root, and refreshed each through the real persistent capture receipt.
All candidate captures were exact receipt hits. Disposable decoded
block caching was disabled in both modes. The trials ran in
isolated/shared/shared/isolated order; each agent requested the review
summary and a declaration-impact page. Isolated mode explicitly
disabled resource-managed sharing, retaining the ordinary local
session report cache. The sum of the eight summary-query times was
1066.47 / 192.29 / 201.13 / 1105.82 ms, respectively. The shared
trials each built one report, recorded fifteen hits, and retained
520,384 estimated bytes. The isolated trials each read 744 objects
(37,864,936 raw bytes) and loaded 120 topology indexes. The shared
trials read 93 objects (4,733,117 raw bytes) and loaded 15 indexes.
All sixteen summary/page pairs per mode had the same canonical hash
`5bffc7bb8e5f65bdf5c9e7a3da9b391f525a77b9886c6c7064651142e61e7142`.
No new storage object or root was written by review. Reducing the
shared budget to zero removed the report; subsequent summary and
page queries rebuilt it twice with identical output and zero retained
accounted bytes. The timing samples exclude refresh, transport and
page serialization; they are not a controlled server-load guarantee.
The exact archived implementation passed all 138 selected tests and
self-bootstrap verification.

### Evidence-based test scheduling

The same language-independent planner is available in-process, through `gs_test_plan` over standard MCP and through the CLI `test-plan`. It ranks candidate test identifiers from a `gs-code/test-catalog-v1` catalog of `{id, targets:[{file,name?,category?,ordinal?}]}` entries. It uses declaration impact in both snapshots, broader file and value-flow impact, and reports missing or ambiguous targets and added or removed test identifiers. The ordered result contains the entire candidate catalog, with the directly affected tests first and independent-looking tests later. This is a scheduling hint; the separate verification scope and unresolved evidence remain intact. The session retains only the last plan for repeated page requests.

A test runner adapter can instead provide a `gs-code/test-coverage-v1` receipt with the analyzed `snapshotHash` and `tests:[{id,files:[{file,hash,lines}]}]`. The lines are positive one-based executed line numbers, and the hash is the normalized source fingerprint in that snapshot's inputs. The coverage catalog resolves the observed source coordinates to declarations without relying on a specific runner or language. Unknown/ambiguous bindings remain visible, stale snapshot or source evidence is rejected, and tests with empty coverage remain in the catalog. MCP accepts coverage from either retained snapshot so a baseline trace can prioritize tests before the candidate is executed. The CLI `test-catalog` provides the same conversion. Receipts identify evidence; they are not execution attestation or proof of complete coverage. Runner-specific collection and automatic execution are separate integration work.

Code and execution observations answer "what happens." Explicit contracts and human intent answer "what should happen." Generated summaries cannot establish intent or automatically turn existing bugs into requirements.

### Native verification by construction

Native GS Code is designed for the time to a correct agent change, not only execution throughput. Prefer concise typed declarations, explicit dependencies and effects, compositional contracts, stable semantic identity and compact machine-readable counterexamples. Make proof and type checking the first feedback path; use empirical tests for behavior not established by the formal model, external systems and independent acceptance evidence. Maintain interoperability with conventional languages through the shared semantic vocabulary.

The experimental native v0 compiler (`src/native-language.mjs`) parses expression functions with exact mathematical integers and booleans, explicit `requires` and `ensures` clauses and deterministic typed IR. `src/native-proof.mjs` lowers these expressions through a shared symbolic algebra and asks whether any admissible input violates a declared postcondition. The default backend first uses the internal exact linear integer/Boolean kernel, then delegates unresolved obligations to the optional Z3 backend. A satisfying model is rechecked using native evaluation and returned with the input and failing clause. Unsatisfiable preconditions are reported separately from a valid proof; undecided obligations remain unknown. A resident proof session separates source-semantic identity from proof-obligation identity. The latter normalizes parameter bindings by position and retains types, operations and ordered contract clauses. Identical obligations share a definitive result even across differently named functions; counterexamples are mapped back to the current source argument names and independently checked against the current function. A small source-to-proof key index avoids normalization on unchanged functions. Dependency summaries from immutable compiler-owned functions avoid rescanning unchanged expression trees. The in-memory session retains only obligations from the current successful analysis. An optional private local persistent cache retains a bounded set of definitive verification results across sessions. This is exact structural alpha-equivalence for the pure fragment, not a general equivalence decision procedure.

Run `node src/cli.mjs native-check examples/native-wallet.gs` to check the example. `native-run` evaluates a named function with JSON arguments, returning exact integers as decimal strings. Both APIs are independently usable. The current fragment contains pure expression functions and typed acyclic interfunction calls, independent of declaration order. The verifier computes the mathematical value and definedness of each expression, including path-sensitive call preconditions in conditional and short-circuit expressions. Execution identities include transitive dependency execution identities but exclude independent postconditions; proof identities additionally include the function's own postconditions. Therefore a changed callee implementation or precondition invalidates affected callers, whereas editing only its postcondition does not invalidate their existing execution-based proofs. Source renames retain canonical proof identity and counterexamples are reconstructed in the current names. Calls inside pure contract expressions, recursion, external contracts, code generation and compositional verification using summaries are subsequent extensions. The state-transition frontend below extends the same typed expression semantics to explicit state and read/write effects. Its proof covers declared properties, not unspecified business intent or external execution. The native proof cache is used by the resident native edit session and exposed through its MCP adapter. Integration with the existing cross-language graph remains subsequent work.

Within one proof obligation, repeated calls with identical canonical execution and solver argument identities reuse the same symbolic value and definedness. Total expressions do not allocate redundant true-valued safety formulas. Within one native evaluation, repeated successful pure calls with identical concrete arguments reuse their result. Both mechanisms retain only operation-local state. A regression fixture with 24 layers of doubled calls checks exact arithmetic, proof results, and transitive counterexamples without materializing an exponential call tree.

### Independent native proof kernel

`src/native-linear.mjs` implements exact affine integer arithmetic, Boolean constraint branching, integer inequality normalization, Fourier–Motzkin projection and integer model reconstruction. The solver derives necessary integer constraints; a contradiction establishes infeasibility. Satisfiable answers require a reconstructed integer assignment satisfying the original constraints, and source-level counterexamples are independently evaluated by the interpreter. Nonlinear integer expressions use the factored polynomial kernel described below; unsupported polynomial inequalities and incomplete integer reconstruction produce unknown rather than an unsupported proof. Native and Z3 backends use the same symbolic lowering and path-sensitive call-definedness semantics. The default auto mode tries the native kernel first; CLI verification commands accept `--solver native` for operation without npm packages or `--solver z3` as an independent reference. The native-only proof cache also works without installed npm packages.

Run `node scripts/benchmark-native-linear.mjs 160 3` for seeded differential cases with valid, invalid and infeasible obligations and Boolean/conditional expressions. The experiment compares definitive statuses and semantic identities against Z3; it includes compilation and initialization, excludes persistent caching, and does not claim general superiority to a mature SMT solver.

The implementation is still bootstrapped on Node.js and uses its BigInt arithmetic and standard library. SQLite is the current durable storage adapter, MCP is a standard transport adapter, and Python/TypeScript tooling serves interoperability. These are distinct from the native language semantics. The architectural direction is a self-hosted compiler, own execution/code-generation path, independently checkable proofs and replaceable storage/transport interfaces, with each replacement evaluated against equivalent correctness and performance. The architectural objective is a single semantic source of truth and interchangeable implementation components, not a wholesale rewrite of mature infrastructure.

### Persistent verification memo and lazy startup

The optional `--proof-cache <private-directory>` parameter is supported by `native-check`, `native-check-ir` and the native MCP entry point. The cache namespace fingerprints the actual verifier/compiler and hashing implementations, installed solver JavaScript and WebAssembly, and runtime identity. Definitive results are authenticated using a locally owned key; cached counterexamples are evaluated again. A changed implementation, lost key, invalid cache entry or unavailable cache falls back to fresh verification. Unknown and unchecked results are not persisted. The cache retains up to 4096 entries and 8 MiB of result payloads, with individual entries up to 64 KiB. The native memo uses 32 independently bounded packs, not SQLite. Each proof namespace and identity deterministically selects a pack; a write merges the latest visible entries, retires older entries within that pack, and atomically replaces the file. This bounds retained payload and metadata without keeping an append-only history of disposable results. The practical hit capacity depends on the distribution of identities and result sizes. An ordinary verification read pass reads each needed pack once; later passes observe other agents' additions. Coordinated external obligations explicitly refresh the required pack after acquiring ownership. Verifier publications merge under a shared local publication claim; uncoordinated direct pack writers or coordination fallback can still lose disposable memo entries, but not change the semantics or authorize an unproved result. Pack writes do not promise power-loss durability because the entire memo is recomputable. Existing legacy SQLite memo files are neither imported nor automatically removed. Source changes invalidate their old namespace anyway.

The same authenticated storage also memoizes definitive behavior comparisons and typed task-goal relations using distinct domain-separated keys. Identities cover the normalized execution and goal semantics; concrete counterexamples are rebound and re-evaluated against the current source before reuse. Unknown relational results are not persisted. Native and optional external solver evidence remain separate. Reported persistent hit/miss/write counts are available on goal and behavior reports as well as function proof reports. It is local trusted memoization, not an independently checkable proof certificate. Complete cache hits do not import or initialize Z3. Each cache namespace fingerprints the backend that actually established the result. Native and automatic modes share the same native cache; the automatic mode resolves the external solver and its separate cache only for obligations the native kernel cannot decide. If the optional solver is absent, supported obligations still verify and unresolved obligations remain unknown. Explicit Z3 mode uses its independently fingerprinted namespace. Native entry points load cross-language adapters only when requested. The reproducible benchmark `node scripts/benchmark-native-proof-cache.mjs 100 3` measures complete new CLI processes, including startup and fingerprinting. A cache hit eliminates proof work, but it does not necessarily reduce total wall-clock latency for cheap obligations; serialization, authentication, and process startup have their own costs.

### Self-hosting bootstrap

The first production compiler and solver components are written in GS Code itself. `src/selfhost/types.gs` implements the operator type rules used by both the textual and structured frontends. `src/selfhost/linear.gs` implements exact scalar rules used by the native linear solver's coefficient arithmetic and integer model reconstruction. The source module registry connects them to deterministic generated JavaScript seeds. `npm run bootstrap` rebuilds changed modules and establishes their declared contracts using the native verifier. `npm run bootstrap:check` in a fresh process checks reproducibility with the newly generated compiler components. The local proof cache fingerprints the actual generated modules as part of its verifier identity.

The lexical transducer is defined in `src/selfhost/lexical.gs`: UTF-16 symbol classes, token modes, widths, span transitions and emission decisions are native functions. The host specializes the generated finite rules into compact lookup tables; singleton-delimiter rows admit bulk scanning without a second lexical policy. The expression grammar in `src/selfhost/syntax.gs` defines spelling and binding powers for all 14 operator forms. Both the parser and lossless source renderer derive their tables from this module, and the proof cache includes the generated kernels and their semantic adapters. The native verifier evaluates closed, call-free immutable collection contracts exactly, including false and unreachable obligations, without assuming a general symbolic collection theory. The bootstrap regenerates the lexical and syntax modules from their GS sources; differential lexical tests cover the complete UTF-16 domain, all ASCII pairs in several contexts, malformed inputs and real GS files. Host token allocation, JSON decoding, recursive parsing, and executable lowering are still bootstrap-host components.

In the DE3 warm lexical comparison against `5932baa`, all tokens and offsets matched on 28 tracked GS files (28,287 UTF-16 units). The median of nine alternating 100-pass samples was 47.561 ms before and 32.424 ms after (32% less elapsed time); a separate 100,000-character comment scan preserved the bulk-scan path. These measurements concern lexical processing, not total compile time. The exact bootstrap and focused regressions establish 24 lexical/grammar contracts and 30 passing tests.

The semantic kernel `src/selfhost/semantics.gs` owns the construction plans for prefix, infix and conditional expression nodes, the signatures of direct calls and all three iteration forms, the lazy operand selection rules, and exact scalar/equality evaluation. The compiler executes the generated construction plans over its existing typed expression storage; the textual and structured frontends share the generated invocation signature templates. Both the direct interpreter and shared DAG evaluator use the same native selection rules, so an unselected branch is never evaluated. Strict operators dispatch to GS-generated implementations, including equality on all four native value types. The host remains responsible for token consumption, recursive grammar traversal, allocation, name resolution, primitive storage operations and executable backend lowering. The native verifier establishes all 27 functions' declared contracts and the updated compiler regenerates its own semantic module byte-for-byte. The expanded regression suite checks 1,705 invocation shape cases, deep source grouping, exact program round trips, branch laziness and typed equality, with 250 focused compiler/runtime/verification tests passing.

A DE3 comparison of 20 tracked pure GS programs (30,431 UTF-16 units) preserved the complete aggregate SHA-256 of canonical program identities and emitted JavaScript in both the v0 and graph-native schemas. Seven-sample warm medians on this workload were 348.20/341.82 ms for 20 compilation passes and 78.65/81.55 ms for 40,000 interpreted calls before/after. These small timing differences are workload observations, not a demonstrated speedup; the interpreter microbenchmark was about 3.7% slower in this run. The result checksum was identical. No full self-hosted parser, memory manager or machine-code emitter is implied by this milestone.

The next expression-parser bootstrap module, `src/selfhost/parser.gs`, owns atom-production selection, binding-power admission, group and invocation plans, argument-list transitions, and continuation termination. `src/native-parser.mjs` specializes these finite native rules into tables and executes the existing construction plans with an explicit reusable continuation stack. Groups, prefix/infix/conditional operands, and call arguments no longer require recursive JavaScript expression parsing. Frame storage is owned by the current source cursor and completed semantic values are released from it. The existing typed node representation, diagnostic offsets and depth contracts are unchanged. Token cursor operations, lexical facts, binding resolution, typed node allocation, the enclosing declaration parser and executable lowering remain host operations; this is a control-machine bootstrap, not yet a completely GS-written parser.

The compiler regenerates and verifies all eight declared parser-control contracts. A differential run against `99baf01` matched canonical programs or exact diagnostics in 2,502 comparisons (33 tracked GS files in both schemas and 2,436 valid or malformed expression fixtures). Independent regression tests generate 320 typed expression trees and check their explicit and minimal source forms in both schemas, including nested calls and all four value types. The focused compiler, runtime, proof, storage and presentation suite passed 274 tests. A DE3 warm compilation experiment on 22 valid tracked programs (34,016 UTF-16 units), with seven alternating 20-pass samples, measured medians of 397.31 ms before and 427.85 ms after. This run shows a 7.7% overhead, not a speedup; timing varied under concurrent load. The result preserves semantics while moving parser control to native GS, and leaves further compile-time optimization as a measurable engineering task.

The executable-source kernel `src/selfhost/emitter.gs` now renders the existing JavaScript and Python scalar expression operators from already rendered operands. It also constructs target-specific integer literals, calls, shared-call slots, collection equality and iteration-step wrappers. Both executable backends invoke its generated functions directly; opcode selection, target literal encoding, graph optimization, dependency analysis, statement/module assembly and machine-code lowering remain host responsibilities. Function declaration discovery now retains parameter records, binding environments and body offsets rather than parsing each header twice. Duplicate-parameter diagnostics are deferred to the original semantic pass, retaining the prior error order and forward-reference semantics. This declaration optimization is still implemented in the host.

The verifier composes immutable text/collection length laws with the existing exact integer polynomial basis: total integer-valued opaque subterms are represented by distinct symbolic atoms, and only equality of exact normal forms establishes a ring identity. Invocation-containing expressions are not admitted to this constructive rule. The 35 GS emitter contracts establish exact output lengths without external solving; independent regression tests check the actual strings, execution behavior and non-provability of false contracts. A comparison with `36b46a6` matched all 68 parse outcomes across both schemas, all 92 optimized/unoptimized JavaScript outputs, all 26 supported Python outputs and 11 additional malformed-program diagnostics. On 23 valid tracked GS files (36,409 UTF-16 units), seven alternating 20-pass warm samples yielded compilation medians of 477.61/477.32 ms and unoptimized JavaScript emission medians of 42.17/45.34 ms. Compilation was effectively unchanged; emission showed a 7.5% overhead in this measurement. The focused suite passed 299 tests. Bootstrap generation reproduces the generated executable-source kernel byte-for-byte. These results establish a partial self-hosted executable emitter, not an independent compiler or universal target backend.

The GS graph kernel `src/selfhost/graph.gs` defines compressed adjacency rows, prefix offsets, reference widths and bounded row access. It is generated and verified by the bootstrap (six declared contracts). A general append-recurrence specialization recognizes an immutable integer accumulator followed by a fixed-width pure suffix. For the efficient execution path, reads of the growing prefix are indexed reads or length queries and inline expansion is cost-checked. The compiler and interpreter copy the seed once, evaluate every suffix element against the old state, append privately, and freeze the published result. Empty iterations return the original seed; captures retain eager evaluation. Partial or otherwise unsuitable steps retain ordinary semantics. The same structural recurrence recognition establishes the exact length by induction in the verifier, independent of the cost decision. The source and graph IR schemas and semantic identities are unchanged.

`prepareNativeExpressionGraph` builds a disposable CSR execution view over the canonical shared nodes, using the GS prefix-offset algorithm and the smallest applicable physical index width. It keeps private packed offsets, child references and root ordinals, with invocation-local value/demand storage. Ordered roots, duplicate edges, conditional demand and callee preconditions are preserved. Repeated immutable call-free single-root workloads can automatically prepare this view after observed reuse. Calibration compares reference and prepared timings including the resource lease; construction is speculative within the shared disposable-resource budget and observed graph work. Weak ownership and resource eviction discard only the prepared view, not canonical nodes. Multi-root and other workloads retain their normal evaluator unless explicitly prepared. These are execution-plan selection decisions, not limits on accepted GS programs.

On DE3, `node scripts/benchmark-native-graph.mjs` compared the exact same GS offset function with and without optimization. Five-sample warm medians for 1,000/5,000/20,000 input elements were 3.300/82.732/1908.938 ms before and 0.03459/0.15789/0.87907 ms after. Outputs matched; the eliminated repeated prefix copies change this workload from quadratic to amortized linear work. On a 6,145-node, 8,192-edge graph, the packed topology uses 28,678 bytes versus 114,712 bytes for the same ordinal tables at eight bytes each (not total process memory); the explicit prepared path was 1.69 times faster per repeated evaluation, excluding 4.89 ms preparation. Automatic selection was measured at 1.68 times on that workload before tightening the small-graph calibration policy. A 97-node case showed approximately 2% automatic overhead; selection was consequently adjusted to favor the measured larger workloads. The focused compiler/collection/proof/graph tests passed 58/58 and bootstrap is byte-identical. In the wider 340-test run, 338 passed. The dynamic machine stack-layout test passed on rerun after concurrent machine changes; the machine proof-cache miss reproduced independently in a clean HEAD snapshot with only the contemporary machine-backend changes, without this graph/append implementation. Temporary baseline files were removed. The graph execution buffers still use the host allocation ABI; this is a native data-structure algorithm and a compact execution representation, not a complete self-hosted heap manager.

The collection ABI now includes `ints_set(values,index,value)`: a mathematical integer index replaces one element without changing the length or the input value. Out-of-range indices return the original value. For a pure `fold` or `iterate` step that updates a single cell in its accumulator, the existing private sequence-builder recognizer derives an indexed-update plan, reads all operands against the old state, copies the seed once and freezes the result after the loop. Prefix reads and the inlining cost decision reuse the same analysis as append recurrences. The verifier establishes the length invariant by induction and rewrites indexed reads through a replacement by the exact conditional value law. This is an ordinary native primitive, not an allocator-specific language construct. The new type rule is bootstrap-generated and checked.

`src/selfhost/storage.gs` defines exact alignment, capacity and interval laws, and a GS maximum-end tree state transition and fold. The shared placement engine sorts lifetime expiration events once instead of scanning all active allocations at every start. For dense lifetime sets, its independent verifier coordinate-compresses starts, queries the maximum live end among starts strictly below the candidate's end, and expires objects before activating a new one. This covers every simultaneously live pair without enumerating the pairs. Tree updates and queries execute through the GS indexed-builder lowering in bounded batches proportional to tree size: O(n log n) total work and O(n) auxiliary space for this verification path. The sparse direct checker and dense checker establish the same certificate, layout hash and logical live-pair count. Physical memory, tensor and WASM consumers continue using the existing storage interface. The free-list selection and allocation ABI remain host implementations; neither global placement optimality nor a complete GS heap manager is established by this change.

On DE3, three-sample warm medians compared `3e337bb` with the new lifetime verifier on identical disjoint address placements with dense overlapping lifetimes. For 1,000/4,000/10,000/20,000 objects, verification took 4.24/45.82/262.56/1410.98 ms before and 4.72/21.90/78.28/350.66 ms after. At 10,000 objects, the complete placement planner took 794.25/168.81 ms. All resulting certificates and compared planner outputs were identical. The small 1,000-object case was slightly slower. For 20,000 indexed replacements on a 20,000-element integer vector, the same GS source compiled without/with optimization took 18,795.09/3.08 ms; repeated full-prefix copying was eliminated. These are workload-specific timings, not a general speedup of the compiler or runtime. Bootstrap establishes the five storage contracts (three numeric solver obligations) and reproduces the seed byte-for-byte. The focused suite passed 28/28, including dense corrupted placements across batches, 80 independent seeded schedules, extreme alignment, primitive semantics, false-contract rejection and physical target equivalence. The expanded compiler, machine, storage and tensor regression suite passed 386/386. The full project suite was not run in this cycle.

The shared storage arena now uses an adaptive free-extent index rather than a linear scan at every allocation. `src/selfhost/storage.gs` owns the ordering, feasible-subtree selection, maximum-summary selection, balance/rotation decisions and exact partition law; the native verifier also establishes local single and double rotation balance laws under the corresponding subtree height assumptions. The generated finite decision tables operate over exact comparison facts, with safe-integer host coordinates. Each strategy uses one ordered AVL index (address order for first-fit, length/address order for best-fit), augmented with the maximum available length and two boundary maps for constant-time adjacency lookup. Small indexes use an address-ordered vector and binary search for insertion; promotion builds a balanced index directly and demotion discards its maps and links. The measured crossover policy is 1,024 free extents for best-fit and 4,096 for first-fit, with demotion at one quarter of those counts. Indexed search and updates take logarithmic tree work, excluding the expected constant-time boundary-map operations and occasional representation conversion. The public allocation interface, placement order, tie behavior, tail extension, coalescing and independent lifetime certificate remain unchanged. Physical node allocation, links, maps and traversal are still host operations: this is a GS-owned decision kernel and host-backed allocator, not a standalone GS heap.

On DE3, `node scripts/benchmark-native-storage.mjs` compared the current implementation with `2e22137`, using five alternating warm samples of identical seeded fragmented-allocation workloads. For 256/2,000/10,000/20,000 free extents the first-fit medians were 0.460/7.657/158.134/1210.423 ms before and 0.380/3.784/58.231/131.360 ms after; best-fit medians were 0.347/11.420/317.408/1665.076 ms before and 0.317/6.312/55.339/178.656 ms after. The 16-extent first-fit case measured 0.0384/0.0456 ms; best-fit 0.0206/0.0199 ms. Every compared allocation trace and final high-water mark matched. These timings describe this workload, not all allocators or applications. Seven additional GS functions have established contracts (twelve in the storage kernel in total); bootstrap reproduces the generated code. The focused suite passed 16/16, including 48 seeded fragmentation traces against an independent live-interval oracle, capacity failure atomicity and a 4,608-extent promotion/rotation/coalescence workload for each strategy. The wider 390-test run passed 388 tests. The threshold-partition machine-code test passed on rerun; the cross-leaf polynomial observation test also failed in an isolated current HEAD snapshot containing the contemporary machine changes but none of the allocator changes. The full project suite was not run.

The dense free-extent index now stores numerical record handles in a contiguous physical metadata region instead of retaining a host object per AVL node. `storage.gs` defines the coordinate-width decision, record layout and bounded interleaved link address. Coordinates are exact alignment units, using uint32 where possible and binary64 exact integers otherwise; three coordinates, two uint32 links and one byte of height consume 21 or 33 bytes per record. A reserved null record and intrusive recycled-slot list preserve live handle identities. Capacity grows geometrically and is compacted when occupancy falls; demotion releases the entire packed region. Boundary maps contain numerical handles, and both first-fit and best-fit retain their original placement and tie semantics. The exposed metadata figures distinguish live record bytes, capacity and actual reserved buffer bytes; they exclude host maps and active-allocation bookkeeping.

`src/selfhost/storage-rotate.gs` is an executable physical GS program for the ordered load and two stores that rotate the interleaved links. `native-physical-buffer.mjs` projects canonical single-exclusive-region physical SSA into relocatable WebAssembly word operations and a portable typed-buffer implementation from the same source. The physical target is registered alongside scalar bootstrap targets. For an admitted board-sized link domain the actual packed allocator runs the generated WebAssembly rotation in its private linear memory. Larger host regions use the exact relative-word portable projection. The rest of traversal, record-pool allocation and tree repair orchestration still executes in the host; this is not a standalone GS heap. The scalar self-description continues to report scalar modules, while physical targets have their separate bootstrap registry. The emitted native x86-64, ARM Thumb and RISC-V physical code independently passes the existing decoded-address/effect verifier (51/86/68 bytes respectively; ARM uses a 16-byte private stack frame). The WASM projection passes engine validation and differential execution, not an independent symbolic WASM decoder proof.

On DE3, 2,048 relocated rotation cases matched the portable projection and independent expected effects, including interpreter comparisons on 48 cases, with memory guards unchanged. Another 256 cases tested modular arithmetic and 2,048 cases executed the generated x86-64 bytes natively in a mapped word region. Packed record tests cover growth, recycling, compaction, release and coordinates beyond uint32 units. The 50,000-hole retained-memory experiment measured median host heap of 12.61/12.64 MB before and 7.43/7.49 MB after for first-fit/best-fit, plus 1.376 MB of packed reserved storage, an estimated 30% reduction in heap plus explicit packed storage for that workload, not a process-wide RSS claim. The experiment is reproducible with `node --expose-gc scripts/benchmark-native-storage.mjs 8534649`. The final five-sample 20,000-hole timing medians were 130.75/140.89 ms (first-fit) and 120.14/155.16 ms (best-fit); the 2,000-hole best-fit case took 6.37/10.14 ms. The compact native-backed representation has a measured latency cost on these cases and is not a demonstrated universal speed improvement. Three additional scalar storage contracts are established; the generated scalar and physical seeds reproduce byte-for-byte. The focused suite passed 22/22 and the expanded compiler, physical, machine, storage and tensor suite passed 396/396. The full project suite was not run.

The packed allocator now executes its full ordered-tree traversal and update algorithm from `src/selfhost/storage-tree.gs`. The 49 pure GS functions cover fit search, insertion, deletion with successor relocation, rotations, summary maintenance, address-order resize and size-order rekey. `native-record-buffer.mjs` lowers this ordinary typed collection IR to a WebAssembly physical record projection: a fixed field ordinal selects its packed physical address, scalar arithmetic is range-checked for exact i64 representation, field stores respect their encoding, and the public ABI checks the admitted scalar arguments and memory span before entering the kernel. The input region represents valid exact unsigned field values and is exclusively owned during execution. The linear state lowering computes scalar operands against their original bindings before performing destructive updates, rather than exposing partially updated collection versions. Autonomous recurrences can terminate once they reach an identity transition; index-dependent steps retain every iteration. Small scalar accessors are inlined and statically known record accesses use the established minimum region size. The ordinary mathematical GS semantics are unchanged. The physical compiler supports this structurally checked subset and is not a general arbitrary-precision WASM backend. A representation violation can trap and is not a transactional rollback mechanism.

The allocator uses this generated record kernel for the large packed tree in its admitted linear-memory region. A 66-record scratch prefix contains the null record, control state and ancestor path; per-record payload remains 21 or 33 bytes. Split and coalescence reuse the same record when possible; address-order updates refresh the path without removing and inserting an unchanged rank, while size-order rekey combines the two changes within a single native call. The host still performs region allocation, free-slot and boundary-map bookkeeping, small-vector allocation, balanced construction and large-address-space fallback. Both generated width variants are part of bootstrap and source-owned self-description. The eight declared contracts are established by the native verifier; the other 41 functions are not claimed to have formally proved postconditions. The compiler's structural/range admission and engine validation do not amount to an independent proof of the emitted WASM or the full AVL invariant.

On DE3, the new record-buffer tests passed both field encodings and both ordering strategies, with 1,440 seeded tree operations plus final removal sweeps. They compared sampled complete record states against the GS interpreter and checked sortedness, balance, height, maximum, reachability and independent fit selection after every operation. Separate tests cover old-version reads, indexed bounds, identity and index-dependent iterations, and rejected invalid numeric/physical admissions. The existing storage/physical/bootstrap group passed 22/22 before the new tests, and the extended 412-test run passed 411; the remaining self-description test detected a concurrent mismatch between the agent guide and its published manifest, also reproduced in isolation. Bootstrap regeneration is byte-identical. The five-sample final comparison using `node scripts/benchmark-native-storage.mjs 2a0ed85` measured 20,000-extent first-fit at 168.54/168.94 ms and best-fit at 189.80/236.07 ms. The first-fit result is approximately unchanged, while best-fit remains about 24% slower on this workload; 2,000-extent best-fit also remains slower (9.59/13.79 ms). Native self-hosting is a demonstrated capability, not a claim of universal performance superiority. The full project suite was not run.

The record-buffer compiler now specializes integer functions and recurrences by exact argument intervals, independently of the unbounded GS source type. It chooses unsigned i32, signed i32 or exact i64 according to the inferred range, preserves signed and unsigned comparisons, and inserts conversions when expressions or calls cross representation domains. Scalar recurrences widen over a finite interval lattice until the step result is contained in the state domain; a fixed point establishes the loop invariant without inspecting individual executions. The layout and linear-memory span establish the physical address domain. Field reads with an established record index omit redundant checks, while other accesses preserve the mathematical fallback behavior. An execution-only view of the canonical expression graph shares scalar computations within a single immutable state version; lazy branches inherit only dominating values, and nested collection replacements evaluate all old-state operands before applying the ordered writes. Identical machine bodies share emitted functions without conflating their range evidence. Only the transitive closure of exported entry wrappers is emitted.

The ordinary entry ABI still accepts exact i64 integer arguments and checks the admitted parameter domain. An additional raw-word ABI is generated for private physical callers that already own admitted integer values. Its signedness and widths are recorded in the machine signatures, and the generated storage adapter derives the required host conversions from them. A raw i32 entry represents a machine word, not an arbitrary JavaScript number; the storage arena establishes exact coordinates and handles before calling it. Both 21- and 33-byte record layouts and the source semantics remain unchanged. The proof checker establishes the eight existing mathematical storage-tree contracts; range propagation and physical admission are constructive compiler analyses, not a proof of every AVL function or an independent verified WASM decoder.

On DE3, the benchmark now loads each historical allocator's own generated kernels from its Git revision rather than importing the current seed. Against `91d44d1`, the final five-sample warm medians for the 20,000-extent 32-bit workload were 162.12/154.34 ms (first-fit) and 190.78/178.53 ms (best-fit). With `--wide`, a 2^45-byte logical prefix forces coordinates beyond uint32 units without allocating that physical region: corresponding medians were 256.73/226.34 ms and 260.77/232.43 ms. Every historical/current placement trace and high-water mark matched. At 256 extents best-fit showed a small absolute regression; these results are workload-specific. The 32-bit module decreased from 7,878 to 5,850 bytes and the wide module from 7,893 to 7,496 bytes, including both entry ABIs. The 32-bit projection contains 78 narrowed parameter occurrences, 12 narrow arithmetic operations and 32 narrow comparisons across compiled specializations; it shares five identical function bodies. Both variants reproduce byte-for-byte through bootstrap. The focused suite passed 26/26, including differential signedness, 2^31/2^32 boundaries, recurrence widening, shared expressions in lazy branches, range admission and the prior AVL invariant workloads. In the expanded run, 425 of 427 tests passed, one was skipped and one CLI/MCP self-description test failed on a concurrently changing guide/manifest; all four self-description tests passed on rerun after the manifest was regenerated. The full project suite was not run.

The exact polynomial kernel now derives conditional sign bounds from affine premises without invoking an external nonlinear solver. Each conjunctive inequality is reduced to a primitive integer coefficient row with exact floor rounding; proportional rows supply bounds on affine factors. The factored polynomial DAG propagates those bounds through addition, subtraction and multiplication. Context-local bounds and arithmetic memoization are discarded outside the premise scope, so a conditional fact cannot become an unconditional theorem. Disjunctions do not contribute independent conjunctive facts. The native contract producer and independent certificate checker both reconstruct the same domain-local derivation. This establishes the two new GS storage laws `storage_field_address` and `storage_field_slack`, including the exact identity for the remaining extent and its nonnegativity. General nonlinear reasoning outside this constructive domain may remain undecided.

The physical record compiler uses these laws and exact endpoint arithmetic to establish its concrete field geometry and maximum admissible record count. Its entry wrappers check both that count and the actual region span. The typed physical instruction plan is shared by the WASM projection and the new direct `target:"x86_64-sysv"` projection of `compileNativeRecordBuffer`. The native target emits position-independent x86-64 instruction bytes, relative internal calls, branches, aligned private stack frames, typed locals, integer conversions and memory effects without constructing a WASM module. Its SysV ABI is a caller-owned region pointer, exact byte span and argument-vector pointer, returning a value and status in RAX/RDX. It independently checks effective byte extents before memory effects and propagates representation/admission failures through calls. The existing WASM target remains the production allocator path; the native target currently uses a conservative stack-slot lowering, requires valid caller-owned argument and memory regions, and has no separate symbolic machine-byte equivalence certificate or production dispatch integration yet. No native speed superiority is claimed.

On DE3 the address contracts passed the native verifier and independently checked portable certificates. The native record test executed the generated bytes directly on x86-64 for over 800 tree operations, covering both coordinate widths and both ordering strategies, and compared return values and complete region contents with the WASM projection. It also checks the exact span guard, invalid argument admission, integer fallback and field representation failures, and the surrounding memory guards. GCC builds only the test harness; it does not compile the GS functions. Existing interpreter differential and independent AVL invariant tests remain in the focused suite. Bootstrap reproduces the generated seeds; 35/35 focused tests passed, and the expanded 436-test run passed 435 with one skipped and no failures. This run is not the full project suite.

The direct record-machine backend now lowers typed physical operations to a control-flow storage plan before assigning machine locations. `machineControlStorage` in the shared machine storage module computes the least live-variable fixed point across branches, joins, loops and calls. It colors interfering mutable slots using caller-clobbered or callee-preserved registers, reuses spill locations for disjoint lifetimes, removes dead assignments and forwards adjacent producer/consumer transfers. A separate check of the simultaneous live sets rejects overlapping physical locations and call-clobbered locations for values that survive a call. The closed internal x86-64 functions use register arguments whenever their complete tuple fits; larger tuples and public entrypoints retain the vector ABI. Simultaneous register transfers resolve permutations with a reserved scratch register, and every preserved register is saved and restored through the aligned private frame. The `registerAllocation:false` option retains the stack-only projection for differential checks and measured alternatives. These are constructive liveness and allocation checks, not an independent symbolic proof of the complete emitted instruction stream.

On DE3, `node scripts/benchmark-native-record-machine.mjs` measured identical sequences of 40,000 operations over 4,096 live AVL records, with two warmups and five alternating samples of both native projections. All return values and the entire final record region matched the WASM reference. For 32-bit coordinates, stack-only/register medians were 39.05/14.41 ms (first-fit) and 131.55/59.61 ms (best-fit); for wide coordinates they were 46.00/16.51 and 130.31/54.27 ms. Code size decreased from 39,705 to 23,469 bytes and from 52,522 to 30,840 bytes. Static emitted stack reads plus writes decreased from 4,950 to 362 and from 6,464 to 435; these are instruction counts, not measured dynamic memory accesses. The maximum planned call-chain stack footprint decreased from 1,216 to 560 bytes. Register calls account for 77/79 and 106/108 internal call sites, respectively. A measurement-only N-API bridge, built and removed in a temporary directory, measured native host medians of 23.99, 62.82, 23.08 and 66.66 ms, compared with WASM host medians of 12.51, 34.45, 12.20 and 37.44 ms. Thus direct native execution has improved materially, but replacing the allocator's WASM runtime with this host bridge is not currently supported by the measured economics. No permanent native addon or production dispatch was introduced. Both native variants pass direct x86-64 differential execution, and the allocation tests exercise joins, call clobbers, loop liveness and cyclic register transfers. Bootstrap remains reproducible; the expanded 437-test run passed 436 with one skipped and zero failures. This is not the entire project suite.

The GS storage tree now composes a complete allocation transition and dependent command regions directly in the owned record vector. `avl_take` finds the appropriate extent, removes it or splits/rekeys it, and retains its previous geometry and handle in the unused fields of ancestor record 2. The receipt has a proved length-preservation contract. The allocator updates only its host-side index and record recycling from that receipt. The record compiler now distinguishes exact internal signed i64 arithmetic from the narrower admitted host and field ranges: intermediate sums beyond the host's safe-integer range stay exact, and field writes still check their physical representation. The public parameter admission is unchanged. The production allocator uses the fused transition for wide first-fit coordinates; the other routes retain their existing split calls because the measurements did not establish a consistent improvement. Both generated variants contain the fused operation.

`avl_region` executes a sequence of find and revise commands in disjoint tail records using the ordinary GS `iterate` construct. The evolving root and height are computed inside the region; neither a host-side callback nor a precomputed trace of roots is required. Each find writes its handle to the command record, and subsequent revisions use the same live tree. The region checks its command span and initial root geometry before execution; it operates on an admitted tree with valid live target handles and rank-preserving address updates, rather than claiming validation of arbitrary malformed AVL data. Its execution uses the existing WASM and direct x86-64 targets. The results of a single region match execution in successive portions, allowing bounded command workspaces. Independent tests compare mathematical interpretation, sequential tree operations, both compiled machine projections and complete physical region contents. The general AVL invariant and all region transitions do not yet have complete formal postconditions.

On DE3, `node scripts/benchmark-native-record-machine.mjs --region` compared 40,000 prepared operations over 4,096 live records in seven alternating measured samples after two warmups. All full-buffer comparisons matched. Sequential WASM / one-call WASM medians (ms) were 8.94/8.88 (32-bit first-fit), 35.47/45.53 (32-bit best-fit), 14.51/12.49 (wide first-fit) and 54.32/45.70 (wide best-fit). A one-call direct x86-64 region through the temporary N-API measurement bridge took 16.86, 78.55, 28.76 and 74.26 ms respectively. The 40,000-to-one reduction concerns host calls, not executed tree operations. The command records occupy 0.84/1.32 MB; preparation took 8.12/2.56/7.81/3.28 ms in those four cases and is excluded from the prepared execution medians. Native execution and packing are not demonstrated universal speedups. The ordinary allocation workload against `be33492` also showed mixed timings; wide first-fit was approximately unchanged to 1.06x faster, while the 32-bit timings fluctuated and the fused best-fit did not consistently improve. Only the measured wide first-fit route was selected for production, with the final targeted tests covering its split and retirement behavior. The focused suite passed 26/26 after the route choice, bootstrap reproduced the seeds, and the expanded compiler/storage run before that final routing adjustment passed 444/445 with one skipped and no failures. The entire project suite was not run. No permanent native addon was installed.

Ordinary GS integer sequence functions can now acquire an owned physical execution region automatically. `native-owned-sequence.mjs` discovers counted collection recurrences in the validated, total call graph (including forwarding and composed state functions), estimates the work from admitted scalar counts, and invokes the existing record compiler on the reachable root. No source-level region declarations, command records or user-supplied physical layouts are needed. The projection uses one private fixed-length region and one WASM entry call; intermediate collection versions are represented by ordered physical updates, with scalar operands evaluated against their original binding. The signed 32-bit and safe-domain signed 64-bit integer field representations join the existing unsigned record formats. Signed bounds are preserved in both WASM and direct x86-64 lowering. The initial collection is admitted and copied once, and the final logical collection is frozen. A representation trap discards the entire private projection and may retry a wider format or execute the mathematical program; no partially mutated input is published. Arbitrary-precision GS semantics, partial-function preconditions, persistent sequence representations and unsupported operations retain their ordinary routes.

The automatic route is used by the ordinary single-root runtime entry for worthwhile, eligible fixed-length counted recurrences. It is not a claim of general region discovery for all GS operations or the shared multi-root memo scope. The source-owned program and scalar-domain signatures identify bounded compiled variants, and the shared resource pool accounts for retained code estimates and temporary page-rounded workspace. These estimates are not process RSS. The independently selectable mathematical route (`physicalRegions:false` in `runNativeProgram` options) provides a comparison path. The current work heuristic is a measured starting point rather than an optimality proof or per-workload adaptive tuner. Full formal equivalence of all emitted instructions has not been established.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs` measured complete runtime calls, with argument admission, cold physical compilation, packing and output materialization included, excluding frontend source compilation from both routes. Five-sample warm mathematical/cold physical/warm physical medians in milliseconds were 47.87/1.42/0.42 for 512 dependent updates, 776.23/1.66/0.55 for 2,048 dependent updates, 3916.50/1.18/0.71 for the wide-coordinate counterpart, and 2.06/0.56/0.19 for 2,048 single-cell updates on a four-element sequence. The 2,048 dependent update region holds 8,196 payload bytes and a 457-byte WASM module; actual physical allocation is page-rounded. Every benchmark result matched the mathematical reference. The large measured speedups remove repeated array materialization and interpreter work on this workload; they are not universal GS speedups, nor a comparison against every possible optimized alternative. The tests cover composed functions, independent sequential expectations, immutable inputs, signed and unsigned boundaries, resource admission and eviction, fallback on overflow and partial functions, and direct execution of both signed record formats on x86-64. The expanded 450-test run passed 449 with one skipped and no failures; bootstrap remained reproducible. The full project suite was not run.

Physical regions now also cross scalar demand boundaries. The record compiler derives an exclusive sequence cut from the ordinary typed scalar expression graph: every consumer must refer to the same maximal produced sequence, the old input sequence cannot escape that cut, and the producer must be demanded on every lazy alternative. A structural demand derivation accounts for strict operands, conditional branches and short-circuit evaluation. The compiler evaluates the producer in its private region once, then lowers its scalar consumers against the resulting region; no mathematical collection is materialized at that boundary. The same lowering supports an owned scalar entry and split prepare/consume entries on WASM and direct x86-64. Ordinary read-only scalar entry semantics are unchanged. Source semantic identities are unchanged, and the execution-only producer identity alpha-normalizes variable bindings without discarding typed operations or call dependencies.

`runNativeBatch` can share one physical producer across independent scalar entry roots when the entire requested group has an identical normalized producer DAG and exactly equal admitted producer bindings. The compiler emits one preparation entry and the distinct consumers. Each consumer uses its own admitted scalar arguments, including parameters absent from the producer. Results are returned in request order. Integer array argument admission can reuse a previously admitted immutable sequence only after checking each actual element; equality does not trust raw object identity or a hash. Differing sequences, scalar bindings, optional producer demand, live old versions, unsupported and partial functions, insufficient workspace, or failed physical representations retain the ordinary mathematical execution route. A failed physical attempt discards its private region and all tentative scalar outputs. This is a sufficient ownership and demand analysis for the supported fixed-length subset, not a proof of general multi-version graph fusion. Mixed batches currently retain their existing evaluator; the shared physical group uses one producer call followed by consumer calls, not a single multi-result ABI call.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --demand` measured four scalar consumers with five warm samples and five cold-region compilations, including admission and region preparation. For 512 updates on 513 elements, mathematical shared-demand / manually materialized physical producer / automatic physical demand medians were 83.63/0.487/0.367 ms; for 2,048 updates on 2,049 elements they were 877.75/1.636/2.027 ms. For 128 updates on 65,536 elements, the materialized and automatic physical routes took 19.34/11.62 ms; the long mathematical comparison was omitted. Cold automatic medians were 2.62, 2.39 and 11.43 ms. All outputs matched. The last case uses 262,144 payload bytes, a 1,448-byte module, one producer execution and five host calls; zero intermediate collection elements are materialized as mathematical outputs. These measurements do not demonstrate universal superiority over an explicitly materialized physical pipeline; at the middle size the latter remains faster. The regression suite passed 487 of 488 tests with one skipped and no failures, including exact binding mismatch, lazy branches, signedness, resource admission, overflow fallback, direct x86-64 scalar execution, and admission-witness checks. Bootstrap checks passed. The full project suite was not run.

Physical scalar demand now schedules distinct producer versions within one batch rather than requiring every entry to share one producer. `evaluateNativeOwnedBatch` partitions the ordered requests into runs of eligible total scalar entries and ordinary evaluation. Within each eligible run, the exact normalized producer DAG, typed scalar bindings and admitted immutable sequence identify each group. A cheap sequence projection selects candidates; complete element equality, not that projection or caller object identity, establishes snapshot reuse. The argument admission witness can be selected from an earlier admission of the same raw object, but mutable caller arrays are checked again. Independent versions execute in first-use order, each producer serves all its compatible scalar consumers, and results retain the original request order. Ordinary and partial entries preserve their existing evaluator and separate runs. Unsupported formats, singleton groups, representation traps and unsuccessful resource admission retain mathematical execution. A failed physical group does not invalidate successful independent groups. The runtime does not publish partial batch results on an exception.

A scoped workspace reserves its page-rounded high-water mark through the shared resource pool, grows only by the admitted page increment, and reuses the same linear memory and compatible module instances across sequential groups. Every logical record is initialized on each attempt; a smaller subsequent region sees its exact record count, not stale tail data from a larger one. Immutable admitted input snapshots are shared across groups and retired at their last use; their retained-reference and safe-integer payload estimate is separately reserved. Planning indexes are released before execution, and all reservations are released on completion, fallback or failure. The workspace is released after its final physical group. This is a lifetime schedule for exclusive sequential scalar regions, not general simultaneous-live multi-version graph allocation, persistent physical result residency, or a claim about physical process RSS. Planning retains the admitted snapshots of an eligible run; insufficient admission capacity can still select the ordinary evaluator for that run. The runtime scheduling and host integration remain JavaScript.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --versions` compared five-sample warm medians for complete interleaved batches, including admission and execution. With 18 scalar requests for six versions of two 513-element inputs (512 updates per producer), the mathematical batch took 1083.31 ms, explicitly separated physical groups 4.333 ms, and automatic scheduling 1.031 ms. The automatic route allocated one 65,536-byte workspace instead of six separate allocations. With 36 requests for 12 versions of two 17,000-element inputs (128 updates per producer), explicitly separated groups took 23.392 ms and automatic scheduling 13.548 ms; one 131,072-byte workspace replaced 12 separate allocations. The large mathematical comparison was omitted. Both cases retained two admitted input snapshots, produced each version once, materialized no intermediate sequence outputs, and matched an independent integer reference for every scalar. The separate-groups route uses the same current compiler in separate batch calls, not an independently optimized historical executable. These timings are workload-specific. Tests cover interleaved versions, exact equality despite sample collisions, workspace growth and smaller-region reuse, immutable inputs, independent overflow fallback, ordered partial failure, and cleanup on failed admission. The focused run passed 34/34 before the final witness test addition; the expanded regression run passed 536/537 with one skipped and no failures. Bootstrap checks passed. The entire project suite was not run.

Owned physical execution now discovers shared prefixes between distinct versions, including scalar and collection output requests. Total single-input collection call chains are resolved through forwarding and composed declarations; scalar-only argument expressions are evaluated from admitted bindings without reading a collection or executing a speculative recurrence. An exact tree keyed by predecessor, callable and typed scalar values shares computed prefixes across distinct demand groups with the same admitted input. Unsupported chains retain the existing group or mathematical route. The planner executes scalar and collection demands before destructive changes, restores original request order and materializes only requested collection outputs, once per demanded version. It does not infer arbitrary multi-input mutable graph effects or equate different callable identities without evidence.

Five additional GS functions define ordered last-use accumulation, exclusive transfer, relocation slack and equal-size branch pressure. The bootstrap proves their contracts; the independent placement pass also recomputes every last-use endpoint and checks byte-extent disjointness of overlapping physical lifetimes. `planStorageTransfers` joins successive version lifetimes only at a final read with equal extent, using the existing storage allocator for all other placements. For a one-predecessor version tree, the maximum-pressure child executes last and inherits its parent's extent; the other children execute with the parent still live. The resulting equal-size layout is checked against the independently derived peak slot count. This establishes the supported tree schedule, not optimal storage placement for arbitrary DAGs. The record compiler's optional relocatable ABI admits a logical record count and a base offset in the caller-owned region, checking the entire extent in exact wide arithmetic before memory effects. Both WASM and direct x86-64 consume the same typed instruction plan. The runtime currently executes the graph through WASM, copying only at forks, reusing the existing bounded workspace and discarding tentative outputs on representation failure. Wider retries and the ordinary evaluator preserve mathematical integer semantics. The graph construction and resource integration are still host-side JavaScript.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --graph` compared seven warm alternating samples after two warmups against explicitly separated, already optimized physical groups. For eight versions of a 2,049-element input with 2,048 common updates and 128 branch updates, medians were 2.840/1.206 ms (2.36x), with nine rather than sixteen stage executions and 14,336 eliminated update iterations. For twelve versions of a 16,385-element input with 16,384 common updates and 256 branch updates, medians were 22.009/5.586 ms (3.94x), with thirteen rather than twenty-four stage executions and 180,224 eliminated iterations. All outputs matched an independent integer reference. The latter graph used 131,088 payload bytes for two simultaneously live extents versus 917,616 bytes for separate storage of all fourteen logical versions; actual workspace reservation was 196,608 bytes, and the eleven forks copied 720,940 bytes. The separate-storage comparison is a logical footprint, not a measured reduction of peak RSS against the sequential baseline. The prior mixed-version benchmark still matched every result and reused one workspace. New tests cover independently checked randomized lifetimes, asymmetric branch pressure, nested declaration expansion, collection output isolation, exact relocated bounds on both direct machine projections, signed and wide retries, insufficient workspace and mathematical overflow fallback. Bootstrap checks passed and the expanded regression suite passed 560 of 561 tests, with one skipped and zero failures. The full project suite was not run.

Physical version scheduling now supports multi-input fixed-length collection graphs. A demand-derived typed execution view interns identical producers by callable, exact admitted input snapshots, predecessor versions and scalar bindings. Collection-valued forwarding calls are expanded into stages, while scalar sinks consume explicitly bound versions rather than materialized intermediate arrays. Only total, supported expressions are projected; optional collection computations in lazy branches, unsupported representations and functions outside the physical subset retain their mathematical evaluation route. The source declarations and semantic identities are unchanged. Scalar sinks are validated execution-only declarations. The graph preserves request order and shares immutable final collection results by exact version identity.

The record compiler's multi-region ABI carries an independent count and base for every collection parameter. A collection result owns the first region; subsequent regions are immutable captures. All bounds and writable overlap checks precede stores. Read-only views can alias, and a repeated predecessor is copied rather than transferred when it is also a captured immutable input. The same typed projection supports WASM and direct x86-64, including functions with different input lengths. Three additional source-owned GS functions compute sparse edge last-use endpoints and exclusive transfer eligibility. The existing independent lifetime verifier certifies placement, including arbitrary fan-in and repeated read edges. The planner compares demand order, high fan-in-first order and related-version locality, choosing the smallest verified allocation and then the fewest copied bytes. This is a cost-directed schedule, not an optimality proof for arbitrary graphs. Physical DAG execution currently uses WASM; direct x86-64 kernels are independently exercised by the machine tests. Graph extraction and host resource admission still use JavaScript. Intermediate collections are not materialized in the host, but forks may require physical byte copies and final requested collections must still be materialized.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --dag` compared seven alternating warm samples following two warmups against independently executed multi-input physical groups using the same compiler. Eight branches over two 2,048-element inputs took 7.189 ms separately and 2.114 ms together (3.40x), executing 10 rather than 24 stages. Twelve branches over two 16,384-element inputs took 55.303/11.950 ms (4.63x), executing 14 rather than 36 stages. Every output matched the independent integer reference. Related-version scheduling reduced the latter graph's physical allocation from 917,504 to 196,608 bytes compared with original demand order; the final verified peak contains three 65,536-byte regions versus 1,048,576 bytes for separate storage of all sixteen logical versions. Twelve forks still copied 786,432 bytes. These figures describe the physical workspace, not process RSS; speedup is against repeated independent groups, not against a universal optimized DAG scheduler. Tests cover independent lengths, empty collections, identical captured inputs, wide retries, exact mathematical overflow fallback, writable-alias rejection before stores in WASM and x86-64, and 48 deterministic randomized multi-predecessor lifetime graphs. The isolated main-branch overlay passed 542 of 543 expanded regression tests with one skipped and zero failures, and bootstrap checks passed. A concurrent working-tree run passed 573 of 577, with one skipped and three unrelated parser/proof/semantic-count failures; none reproduced in the isolated overlay. The entire project suite was not run.

Independent indexed collection stages now admit an exact cell-demand execution view. The structural analysis requires each counted step to write only its iteration-index cell (or return the unchanged state), and to read the mutable state only at that same index or through its invariant length. Immutable captures may read different indices; scalar-only total helpers and guarded writes are checked in their lexical scopes. Therefore each demanded valid index depends on at most one update in each stage, even when the count exceeds the collection length. A source-owned GS extent function supplies the clamped update domain with proved range and selection contracts. The independence argument is a structural sufficient condition, not a general theorem prover for arbitrary cross-cell recurrences. The same graph handles maps, inline counted expressions, nested producers and scalar-selected collection branches, without changing source identities. Normalized inline stages and scalar sinks are validated execution-only declarations. A bounded weak cache reuses their canonical executable graphs.

The demand evaluator computes exact integer values lazily and memoizes them by version and index. It uses the existing typed scalar evaluator and resource pool, not a new source language. Repeated scalar consumers share only the cells they actually need. Small explicitly requested collection outputs can also be materialized once when the source iteration count greatly exceeds actual cell work, including empty arrays and arbitrary-precision counts. General dense outputs, cross-cell mutable dependencies, unsupported operations, optional collection expressions not admitted by the existing demand cut, and unsuccessful resource/cost admission retain the prior machine or mathematical path. No intermediate sequence or WASM workspace is required on the successful exact cell route; input admission and estimated memo reservations remain. The diagnostic `pointwiseDemand:false` keeps the prior physical route available for comparison. This optimization is exact arithmetic on the host, not a claim of direct machine-code execution or eliminated costs for arbitrary dense graphs.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --pointwise` compared seven alternating warm samples against the existing multi-input physical DAG, including admission and planning. For two 65,536-element inputs and 12 versions, 24 scalar requests needed 14 rather than 917,504 scheduled updates, two source cell reads and 46 cell-cache hits; the prior graph copied 3,145,728 bytes and reserved 786,432 bytes of linear memory. The exact demand route reserved an estimated 3,072 bytes of cell-cache capacity and zero linear-memory bytes. With already admitted immutable input arrays, medians were 30.555/0.527 ms (57.97x); with raw arrays they were 56.598/40.384 ms (1.40x), since admission still checks actual cells. For 16,384-element inputs, corresponding admitted medians were 4.033/0.458 ms (8.81x) and raw medians 28.531/23.974 ms (1.19x). All outputs matched an independent exact reference. The results are specific to sparse scalar demands, not general collection throughput or process RSS. Tests cover nested expressions, guards, repeated and shifted captures, wide values, huge counts, final output identity, fallback on mutable cross-cell dependence and 48 deterministic randomized inputs. Focused tests passed 73/73. The isolated expanded run passed 564/566, with one skip and one Thumb hardware-emulation assertion that passed when rerun separately both on the baseline and with the changes. Bootstrap checks passed; the full project suite was not run.

Dense pointwise fusion now derives machine kernels from the same structural independence analysis as exact cell demand. An exclusive primary version edge can be collapsed when its predecessor has exactly one read; explicitly requested or independently captured versions remain live. Each stage's scalar transition replaces the current mutable cell read with the incoming scalar, retains immutable captures and uses the invariant collection length. Counted stages select their own clamped prefix. The source-owned `storage_pointwise_union` contract establishes the combined traversal extent. Full-coverage stages omit their redundant per-stage bound, and a chain traverses its union once. Repeated immutable capture bindings share a region parameter. The execution-only declarations are validated ordinary typed GS, then projected by the existing record compiler; neither the source program nor its semantic identity changes. The same lowering supports maps, guarded indexed writes and differently sized read-only captures. The structural independence and ownership argument is sufficient for this subset, not a universal equivalence proof for arbitrary mutable recurrences.

For full-coverage branches with a still-live parent, the scheduler selects a fresh-destination kernel: it reads the immutable parent and writes each final cell directly instead of copying the parent before running an update. Partial-prefix branches keep the bulk-copy alternative. The existing lifetime and writable-overlap checks apply to both forms, including repeated or aliased captures. General scalar pipelines preserve exact eager arguments and lazy conditions. Ring-only pipelines can also share exact immutable-read atoms and use the existing dependency-free integer polynomial normal form; a smaller canonical ring expression replaces the composed expression only when the operation count decreases. No external arithmetic package is required. Reconstructible kernel templates and validated execution views are bounded and reused. Failed range, workspace or target admission retains the original staged physical or mathematical route. `denseFusion:false` selects the previous staged execution for comparisons, independently of the sparse-demand switch. Actual runtime uses WASM; direct x86-64 tests exercise the same generated fused and fresh-destination declarations. Planning remains host-side and final requested arrays must still be materialized.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --dense` compared seven alternating warm samples after two warmups, with already admitted inputs, full planning and final array materialization included. For an eight-stage pipeline over 16,384 elements, staged/fused medians were 8.505/6.867 ms (1.24x); over 65,536 elements they were 27.141/26.420 ms (1.03x). The pipeline executes one rather than eight traversals, eliminating 458,752 loop iterations in the larger case. For six branches sharing the eight-stage prefix, 16,384-element medians were 15.324/17.894 ms (0.86x); 65,536-element medians were 134.751/83.169 ms (1.62x). The larger graph executes seven instead of fourteen stages and avoids five bulk copies (1,310,720 bytes); its verified live physical allocation remains 786,432 bytes because distinct live versions must still coexist. All results match independent exact references. Timings on the shared server varied across runs; these are workload-specific end-to-end measurements, not universal speedups, claims about process RSS, or measurements of isolated machine instructions. Regression coverage includes differing prefix lengths, immutable aliases, guarded maps, exact overflow fallback, huge counts, forty deterministic randomized scenarios, algebraic composition, direct x86-64 and native-only CLI independence. The new extent contract was established by the native verifier. The final isolated expanded run passed 602 of 604 tests, with one skip and one bootstrap generated-module mismatch reproduced on the unchanged baseline. The storage module itself regenerates exactly and its contracts are proven. The final isolated focused rerun passed 33/33, including the native-only CLI and direct machine tests. The complete project suite was not run.

Terminal multi-output pointwise graphs now admit a single tiled physical projection. Each reachable independent stage contributes a scalar transition at the current logical index. A derived immutable capture can be reduced to its scalar value when its logical length equals the output length and every element read selects that same index; shifted captures of original immutable inputs remain ordinary region reads. Shifted reads of derived versions and other unsupported dependencies retain staged execution. Exclusive arithmetic chains reuse the exact polynomial composition path, while shared intermediate scalar expressions remain a DAG and are bound by the existing record compiler before output stores. A generated ordinary typed GS update chain writes all requested output lanes in one iteration, without a separate ABI or a source-language change. Distinct requested versions are materialized once and duplicate demands return the same immutable result. Current admission concerns collection-only demands of a common logical length; the general mixed-output and cross-index case remains on existing paths.

The output workspace consists of admitted read-only inputs and one planar tile; two source-owned GS functions establish exact tile count and disjoint lane-index ranges. A tile's scratch extent is capped by 64 KiB and one logical output extent (subject to at least one cell per lane), and the independent existing storage placement verifier checks every physical extent. Full results are assembled directly in their own final immutable arrays, with estimated temporary output capacity reserved through the existing resource pool. Partial failures publish nothing; word-range failures retry wider representations or retain mathematical evaluation. Small batches select the prior dense route using a cost estimate; the diagnostic `fanoutFusion:false` isolates that route. Representation observations for repeated input arrays are weakly cached only on compiler-owned immutable admission witnesses, never on mutable external arrays. WASM executes the runtime route; direct x86-64 tests exercise the same generated kernels including shared scalar bindings, a partial final tile, immutable source memory and overlap rejection. Graph planning and output assembly remain host-side.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --fanout` compared seven alternating warm samples following two warmups against the prior already-fused dense execution, using admitted inputs and including planning and final array materialization. Six outputs over 16,384 elements took 18.418/8.414 ms (2.19x), and six over 65,536 elements took 55.303/36.956 ms (1.50x). Twelve outputs over 65,536 elements took 95.746/43.311 ms (2.21x). The largest workload reduced thirteen dense traversals to a single logical traversal executed in 64 tiles; its 20 original stage loops contained 1,310,720 iterations versus 65,536 row iterations (not all scalar operations are eliminated). Both large workloads used 573,440 physical bytes instead of 786,432 (560 vs 768 KiB); the actual output scratch was 49,152 bytes and all final output arrays still exist. The 4,096-element six-output workload selected the same prior dense route rather than the slower fanout candidate. End-to-end timing varied on the shared server and the smaller same-route samples were noisy. Results are specific to these full-output workloads, not general throughput or process RSS. Tests cover a demanded shared intermediate, same-index derived captures, changing input alias geometry, partial tiles, wide and unbounded integer fallback, mutable caller input changes and twelve deterministic randomized graphs. The expanded isolated suite passed 630 of 632, with one skip and one pre-existing generated semantics mismatch. Regenerating that module from the unchanged source established all 32 contracts and restored exact bootstrap; the subsequent isolated bootstrap check and its four tests passed. Both new storage contracts were established by the native verifier. The complete project suite was not run.

Mixed terminal demands extend that same tiled pointwise graph with ordered scalar consumers. An integer or boolean fold contributes one persistent accumulator slot after the planar output lanes, initialized exactly once and carried across tiles in source index order. No associativity, commutativity or reassociation of reduction state is assumed. Identical reductions with the same typed seed, source, callable and captures share a slot. A requested element of a hidden derived version uses a sample slot; an element of a requested collection uses the final array, and its length uses the verified logical geometry. Total scalar wrappers consuming regions are substituted with bounded canonical DAG expansion so a named aggregation and a direct fold share the same demand cut. The residual scalar expression is evaluated with the ordinary exact evaluator after all physical updates complete. Raw immutable captures can have independent lengths and shifted reads; same-index reads of equally sized derived captures use the existing scalar locality analysis. Optional reductions and unsupported cross-index derived captures retain the previous route. The generated typed GS kernel updates all lanes and scalar states in one ordered traversal, without materializing intermediate versions. `storage_stream_slot` establishes the scalar state extent after the output lanes; this source-owned contract is bootstrap-proven. Only the actual final outputs are allocated, and an aggregate-only graph has no output tile apart from scalar state. Narrow-state overflow retries a wider representation; unsupported machine ranges (including potentially overflowing wide multiplication) retain exact mathematical evaluation. No partial state or output is published. The native runtime route remains WASM; the same kernels are tested on direct x86-64.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --mixed-stream` measured seven alternating warm samples after two warmups with admitted inputs. This compares the previous mixed-demand API route (`fanoutFusion:false`, which fell back to mathematical evaluation on these fold workloads) with streamed execution, including planning and final materialization. Three ordered aggregates over 65,536 elements took 858.634/7.401 ms (116.0x); requesting the full collection as well took 758.296/7.959 ms (95.3x). At 32,769 elements the corresponding medians were 287.184/3.160 ms and 295.470/2.914 ms. Each large stream has three 32-bit state slots (12 bytes); the aggregate-only physical workspace also contains two admitted input regions, with verified extent 524,304 bytes (589,824 bytes including page rounding). The mixed case uses a 32,780-byte tile including state and materializes exactly one requested 65,536-element array. Both traverse the 65,536 row indices once instead of the eight distinct original stage/reduction loops (524,288 iterations); the actual reduction transitions still execute. These are workload-specific end-to-end improvements over the former fallback route, not a comparison of two equally optimized machine kernels or a claim about total process memory. All benchmark outputs match an independent exact reference. Focused coverage includes named wrappers, duplicate reductions, ordered non-associative updates, boolean state, raw and derived weighted captures, hidden element demands, partial tiles, wide retries, exact overflow fallback and direct machine state carry. The 91-test focused run passed; a subsequent isolated overlay on ea28401 passed all 96 targeted tests, including bootstrap, and reproduced the generated modules and dependency index.

Exact algebraic terminal demands now compose a complete independently indexed version graph into scalar recurrence expressions. Raw input cells are distinct symbolic coordinates, with aliases identified by the same exact admitted source witness as the physical graph. Clamped update prefixes partition the domain into intervals; within each interval every stage either applies once or is the identity. Total scalar wrappers use the common region substitution mechanism, retaining strictly demanded non-variable collection arguments on every lazy alternative. The canonical integer polynomial basis establishes exact cancellation of raw coordinates. When none remain, the existing checked discrete antiderivative or state-operator recurrence computes the interval result without traversing the collection. No new symbolic proof engine or source syntax is introduced. A surviving single-source additive polynomial instead uses the existing certified moment decomposition, including exact index-origin translation. The numerical moment cache keys only admitted immutable source identity, interval and value power, not the requesting function or coefficients. Missing families are accumulated together in one pass; the shared resource pool accounts for and reclaims their exact integer summaries. Symbolic plans retain only typed expressions and exact scalar bindings, with bounded per-program weak ownership; current raw arrays are attached after lookup and are never retained by these plans. Repeated plan geometry and bindings reuse the proof work. Closed aggregates disappear from mixed machine kernels, and a hidden requested cell can be evaluated directly without materializing its version. Unsupported cross-index, multiple independent raw-coordinate polynomial dependencies, and unmodeled transitions retain existing routes. The first moment calculation still reads the source; new coefficients can reuse its moments but may need fresh symbolic specialization. Input admission, equality witness checks and graph planning are not eliminated. The host exact evaluator still executes the symbolic plans. The diagnostic `algebraicDemand:false` selects the previous streaming route.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --algebraic` compared seven alternating warm samples after two warmups, for six scalar requests with already admitted input arrays, including graph planning and exact result production. At 8,193 elements the closed polynomial workload took 1.613/0.597 ms (2.70x) and linear moment workload 1.069/0.351 ms (3.04x), previous WASM stream/new algebraic path. At 65,536 elements these were 5.402/0.513 ms (10.52x) and 6.099/0.412 ms (14.82x). A quadratic data-dependent polynomial for which the preceding route used mathematical reference execution took 1,037.748/0.548 ms (1,893x) at the larger size; this is not a comparison against an equally optimized machine kernel. Its first algebraic run took 11.668 ms and read 65,536 cells once to produce two moment families shared by all six demands. Warm runs reused six symbolic plans and twelve moment families, with zero reduction input reads and zero WASM workspace. The closed workload required twelve exact interval formulas and no moment scan even on its first run (10.778 ms, including cold synthesis). The 393,216 eliminated reduction transitions in each larger workload are not a count of all machine instructions or the cost of input admission. All benchmark outputs match independent integer formulas. New tests cover exact cancellation across derived aliases, huge values and counts, prefix partitions, non-unit ordered recurrence powers, hidden samples, changed coefficient and input identities, resource-pool reclamation, mixed accumulator removal and 24 deterministic randomized cases. The isolated overlay on 6b65654 passed all 159 focused tests, including bootstrap and direct machine regression. Bootstrap and its evaluator dependency index reproduced. The entire project suite was not run; the concurrently changing worktree temporarily had an unfinished sequence-storage import, so final verification used the isolated committed baseline.

The same checked additive moment partition now supports any admitted set of independently indexed integer collections. A normalized polynomial term is split into its scalar coefficient, local-index power and sparse tuple of source-coordinate powers. Exact ring reconstruction verifies the partition; index-only terms use the existing checked discrete antiderivative. Numerical identities contain only the immutable source identities, nonzero powers and interval geometry. Reordering collection arguments leaves the same mixed moment identity, aliased factors combine powers, and changing one source invalidates only numerical families involving that source. Unary and mixed moments use the same resource-accounted cache. Symbolic plan templates never retain raw arrays, and each execution binds its own numerical tuple even when several requests reuse the identical template. Multiple aligned captures need not have equal lengths: their extent boundaries and clamped update prefixes partition the domain; each interval uses its own source length and the original scalar fallback expression for out-of-range reads. Unsupported cross-index dependencies and non-unit accumulator transitions retain their previous exact execution routes.

The batch planner collects missing moment families before reading any data. An ordered boundary sweep shares both identical and overlapping intervals; each demanded source cell is read once within that sweep and common per-cell powers are computed once. Each moment retains its own local index origin, even across shared scan segments. Complete numeric summaries, rather than intermediate transformed collections, are retained by the existing resource pool. A sweep with prefixes 1,023, 4,097 and 7,001 over 8,193 rows reads exactly 15,194 source cells across the two input columns (8,193 + 7,001); all six interval-specific families are produced in four disjoint scan segments. Subsequent identical queries read zero source cells. Tests cover independent tuples sharing one symbolic plan, argument permutations, unary/mixed family reuse, changed source identities, resource reclamation, unequal and empty captures, exact fallback expressions, twenty deterministic randomized prefix/extent combinations, wide integer products of three sources, non-additive recurrence fallback, and overlapping weighted intervals.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --joint-moments` compared seven alternating warm samples after two warmups, for six scalar requests with already admitted input arrays. At 8,193 rows, scalar-product requests took 1.794/0.553 ms (3.24x), previous WASM/new joint algebra. At 65,536 rows they took 6.083/0.566 ms (10.75x); cold synthesis and the first shared scan took 33.768 ms, so cold execution is not uniformly faster than the already compiled stream. The weighted product workload previously used mathematical reference execution: at 65,536 rows it took 1,338.964/0.621 ms (2,158x warm), with a 61.184 ms cold joint run. This larger ratio is not a machine-kernel-to-machine-kernel comparison. The cold runs produce three numerical families, including one mixed product family, and read 131,072 cells in one sweep across the two 65,536-element inputs. Warm runs reuse six symbolic plans and seventeen family references, perform zero reduction input reads and eliminate 393,216 original reduction transitions. All benchmark outputs match independent integer references. The full collection is not read during warm reduction execution; this does not claim elimination of external argument admission or all process memory.

Resident revision demands extend the same joint moment algebra to immutable sequence trees. An aligned traversal divides independent roots at their actual leaf and branch boundaries without flattening or retaining obsolete input roots. Each numerical block identity is the canonical tuple of participating immutable nodes, their local offsets and lengths, and nonzero powers; coefficients, argument order and absolute indices are not part of that identity. Local index moments compose by exact binomial translation. A shared scope accounts for block summaries under the existing resource budget and can reclaim them without changing semantics. Unchanged blocks survive independent point edits, aligned insertions and deletions, asymmetric splices, and coefficient changes. Unsupported transitions retain their ordinary invocation path; unrelated scalar and sequence requests need not enter the projection. With 128-cell leaves, an isolated point edit of either of two aligned 65,536-element roots required 256 source-cell reads across three joint demands, compared with 131,072 on initial projection; coefficient-only revisions required none. No whole intermediate collection is materialized by the joint path.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --resident-joint` compared three complete resident demand sessions per route (four point edits and one coefficient revision per session), alternating the existing incremental route with `jointMoments:false` and the joint block route. Median point-edit time for two 8,192-element roots was 87.21/1.38 ms (63.1x), and for two 65,536-element roots 886.32/1.27 ms (699.2x), previous/new. For the larger roots initial admission and evaluation took 913.88/173.63 ms; coefficient-only revision 740.66/2.05 ms; final accounted retained bytes 11,883,955/999,894. The benchmark checks every output against independent exact integer sums, including reversed source order and named pointwise transformations. Retained bytes are the demand-scope accounting metric, not total process memory; source-read counters describe the joint path only. The isolated combined regression passed 461 of 461 selected tests and reproduced the bootstrap evaluator index. These measurements cover aligned polynomial joint reductions, not arbitrary inter-element dependencies or general multidimensional computations.

Exact affine-coordinate demands generalize the joint reduction algebra from aligned rows to arbitrary fixed integer index maps. The canonical polynomial basis establishes an index as a coefficient times the logical row plus a constant. The planner composes those maps through the existing independent producer graph, uses exact integer threshold crossings to partition valid extents and active update prefixes, and preserves each original out-of-range fallback. Negative, positive and zero strides use the same representation. Numerical moment identities include the source capability, first physical coordinate, stride and row count; equivalent translated windows therefore share exact moments. Resident traversal splits at the actual boundaries of each affine block view, including reverse and sparse views, and retains summaries under the existing demand-scope budget. No materialized transformed collection or new source syntax is required. Direct folds and same-source correlations enter this path without requiring a synthetic producer. Data-dependent or nonlinear indices and non-independent evolving-state reads retain ordinary exact evaluation. Constant coordinates are factored into scalar coefficients; all-constant power sums use binary composition of the existing exact moment translation law, and changing a fixed value need not invalidate varying-coordinate summaries.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --affine-windows` compared three alternating sessions per route, each with four scalar demands (shifted self-correlation, reverse correlation, stride-two correlation and a separately editable fixed coefficient). For 8,192 elements, median complete point-edit time was 124.88/4.20 ms (29.72x), and fixed-coordinate edit time 31.46/1.15 ms (27.40x), previous/new. For 65,536 elements, cold execution took 1,336.49/206.24 ms, point edits 1,448.09/1.88 ms (769.67x), fixed-coordinate edits 383.08/0.91 ms (418.86x), and coefficient revisions 1,250.41/0.93 ms (1,338.92x). The preceding resident interpreter uses `jointMoments:false` for comparison because these affine reductions were not supported by the preceding joint path. The larger cold scan counted 229,374 source-coordinate reads across overlapping streams, and three point edits counted 2,769, 772 and 772; fixed-coordinate and coefficient revisions each read one fixed cell. The retained demand-scope estimate increased from 14,732 to 3,137,874 bytes, reflecting the time-memory tradeoff of retaining exact block summaries. These are not total RSS measurements. All outputs matched independent integer references. Five added tests cover signed and huge strides, constant factors, multi-stage affine composition across unequal extents and reversed prefixes, exact non-affine fallback, self-correlation reuse and insertions. The isolated overlay on 7331c78 passed all 467 selected tests and reproduced bootstrap.

Data-defined coordinate demands extend immutable block execution to observed dependencies, including a lookup whose index is a value read from another collection. The same read-observation algebra records actual lazy branches, lengths and absent points. Internal block summaries retain conservative interval coverage and exact value revision tokens; leaf summaries retain exact coordinate witnesses. Sparse edit lineage discharges disjoint coverage without inspecting cells, and missing lineage falls back to exact leaf comparisons. A certified unit affine accumulator law admits row-independent contributions: the existing ring proof treats total accumulator-independent scalar subexpressions as opaque atoms and substitutes verified coefficients back into their original typed expressions. Each small leaf can retain a compact row-incidence bitset per observed coordinate. A changed point selects the exact affected rows, whose old contributions and dependencies are removed before their new values are evaluated. Arbitrary admitted ordered scalar transitions instead retain exact incoming and outgoing state plus observed block dependencies. Reuse after a state change requires equality of the actual incoming state, not an assumed convergence law. Map projections use the same observations, incidence, and resource-owned immutable output roots; unchanged results retain their physical block identities. Derived source descriptors use exact implementation and binding identities. Weak physical-root witnesses survive temporary value-wrapper collection, unchanged projected values keep the same token, and compact derived impact lineage propagates changed coordinates without retaining historical roots. Missing witnesses or budget eviction fall back to ordinary exact comparison or computation. No additional external dependency or source syntax is needed.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --observed-graph` compared three alternating resident sessions per route, each with two unused-coordinate and three used-coordinate edits, with the same 48 MiB memo allowance. The prior interpreter route used `observedBlocks:false`; all results matched independent integer references. At 65,536 rows, direct lookup cold execution was 160.15/156.71 ms, unused-coordinate revisions 123.21/1.09 ms (113.32x), and used-coordinate revisions 120.19/8.83 ms (13.61x), previous/new. The used edit executed exactly 64 row contributions and checked 64 points. For a lookup projection followed by a lookup reduction over 65,536 rows each, cold execution was 410.97/286.46 ms, unused-coordinate revisions 284.17/15.75 ms (18.05x), and used-coordinate revisions 271.09/32.14 ms (8.43x). The used edit executed 96 row operations across the two stages and checked 96 points. Unused-coordinate edits executed zero row operations on both workloads; these counts are not total machine instruction counts or validation overhead. At 8,192 rows, the cold direct and chain cases were slower (32.56/41.25 ms and 38.92/42.23 ms). Retained scope estimates increased to 13,184,094 and 31,604,534 bytes at the larger size, from 3,000 and 2,691,072 bytes, respectively. They include dependency evidence, not total process RSS. Five added tests cover precise row repair and rollback, lazy branch/index changes, absence and splices with missing lineage, nonlinear ordered state, and derived graphs across edits and code revisions. The final isolated overlay on 5307fdc passed all 472 selected tests and reproduced the bootstrap evaluator index. These results cover admitted scalar collection maps and folds, not unrestricted effectful or arbitrary program graphs.

Sealed observation payloads replace retained per-point maps and per-row BigInt incidence objects in resident data-defined demands. Exact coordinate streams use arithmetic progressions or narrow unsigned deltas; integer values use constant, signed/unsigned machine-word, common-base delta or arbitrary-integer representations, with independent absence bits. Row incidence chooses singleton ordinals, sparse adjacency or packed word masks. The packed buffers are private, immutable by ownership, and can be shared after hash-selected byte-exact structural equality. The existing demand scope accounts for a shared payload once, releases its index entry with its last owner and evicts it through the same budget as ordinary summaries. Complete semantic namespaces are retained once rather than repeated in block keys. A projection uses its already-owned output root for row repair; additive folds retain packed contribution vectors. Repair preserves unchanged coordinate/incidence columns, replaces only the observations of executed rows and can share an identical repaired relation during one execution. Internal coverage unions reuse existing payloads when identical. Under pressure, retention can drop row detail and then exact values, retaining conservative coverage rather than changing program semantics. Missing evidence always leads to exact validation or recomputation.

On DE3, the same benchmark script was run on isolated snapshots of 21d0cd2 and this change with 65,536 rows, three sessions per route and independently checked outputs. Run `node --expose-gc scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-only --observed-heap --observed-length=65536 --observed-budget-mib=48` (or budget 8). At 48 MiB, direct retained scope estimates fell from 13,184,094 to 1,048,521 bytes (12.57x), and chain estimates from 31,604,534 to 6,917,029 bytes (4.57x). Post-GC increases in JS heap plus ArrayBuffer bytes, measured from before initial admission, fell from 15,409,928 to 8,322,912 bytes and from 23,577,456 to 9,640,992 bytes respectively; these include admitted source data and runtime objects, not total RSS. Median direct used-coordinate revision time was 21.08/16.60 ms, chain 43.82/43.01 ms, previous/new. Direct cold execution was 377.81/312.78 ms, whereas chain cold execution regressed from 379.40 to 536.70 ms; timing is sensitive to concurrent server workload. At 8 MiB, direct used edits executed 65,536/64 rows and took 169.32/10.18 ms (16.64x). Chain used edits executed 131,072/96 row operations and took 268.58/29.63 ms (9.06x); unused edits executed 131,072/0 row operations and took 292.13/17.71 ms (16.50x). The new route retained the same scope sizes at both budgets. A 1 MiB regression verifies exact repeated row repairs, budget reduction, full reclamation and recovery. Codec tests cover arbitrary-width integers, missing values, dense and sparse 256-row incidence, canonical equality and branch-coordinate replacement. All 474 selected tests passed on the isolated 21d0cd2 overlay; bootstrap reproduced. These are workload-specific measurements, not a claim of general memory or latency superiority.

Prepared observed scalar plans lower admitted total scalar terms to positional continuations once per execution. Arithmetic and conditional selection use the existing generated GS semantic kernel; collection reads preserve strict index and fallback evaluation and report the raw physical value (including absence) directly, without a second lookup for evidence. A request-local immutable leaf cursor reuses the already owned leaf geometry and leaves lazy page lifetime with the original resource owner. Unsupported or oversized scalar expressions retain the ordinary evaluator. Resident demands still build the same sealed exact dependency evidence and repair only affected rows. For a standalone single snapshot without future revisions, or when a dependency namespace cannot be retained within the current allowance, the same prepared term executes directly without constructing observations or retained dependency evidence. This is a horizon/resource decision, not a speculative assumption about whether future data might change. Existing mathematical elimination and stream planning remain ahead of the observed route.

On DE3, the same benchmark compared prepared and interpreted observed plans at 65,536 rows and a 48 MiB budget using `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-scalar-compare --observed-length=65536`. Three alternating resident sessions per route and five alternating standalone runs checked all outputs against independent exact integer references. Median direct resident cold time was 183.11/135.50 ms (1.35x), chain cold time 332.81/224.68 ms (1.48x), interpreted/prepared. Used-coordinate revision times were 9.65/9.90 ms and 27.64/26.72 ms respectively, so there was no material direct edit speedup. Unused-coordinate revisions were 1.70/1.21 ms and 24.76/17.63 ms. The new resident route recorded 65,536 and 131,072 actual lookup operations during initial computation, with no separate evidence lookup, and preserved the prior retained scope sizes of 1,048,521 and 6,917,029 bytes. Standalone direct computation took 184.80/100.63 ms and the chain 335.06/119.09 ms (1.84x and 2.81x), without retaining the previous 508,616 and 520,536 evidence bytes. These are workload-specific timings, sensitive to server load, and not a general guarantee. Three added tests cover exact observation order and arbitrary-width values, resident/direct selection including zero budget, and cursor parity on ordinary, spliced, empty and lazy collections. The isolated overlay on b46d792 passed all 480 selected tests and reproduced bootstrap.

Observed scalar folds can now consume total length-preserving integer projections by ordinal demand rather than by materializing intermediate values. The planner admits a single scalar reduction with a nonescaping projection capture (including nested maps and total forwarding declarations). Compiled mapper reads and length observations propagate to the original immutable source coordinates, so the existing block dependency certificates, sparse row-incidence repair and code identities require neither a second derived value root nor a separate dependency cache. Missing ordinals remain exact base observations; conditional and nonlinear state transitions keep the ordinary lazy and ordered semantics. Partial producers and escaping values continue through the existing eager/stream route. A bounded coordinate memo is reserved lazily in the shared resource pool only when actually needed; repeated reads replay the complete base observations for the current row. The temporary memo is released on success or failure, and deferred or zero-capacity reservations use exact point computation. Optional observation callbacks also support direct length reads without a recorder.

On DE3, `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-compare --observed-length=65536 --observed-budget-mib=48` compared three alternating resident sessions per route and five standalone runs, checking every result against independent integer calculations. For repeated sparse coordinates, the map evaluated 1,024 instead of 65,536 rows; physical source lookups were 2,048 instead of 131,072, and retained scope estimates after edits were 1,127,537 instead of 6,917,029 bytes. Median initial/unused-edit/used-edit wall times were 223.80/2.92/12.64 ms versus 354.04/18.54/43.31 ms on the prepared eager route. For dense coordinates, all 65,536 map elements were required, but no intermediate array was materialized: retained estimates were 1,893,793 versus 7,655,435 bytes and initial/unused-edit/used-edit times 180.53/1.63/8.36 versus 229.16/20.96/38.62 ms. Standalone execution retained zero memo bytes (previously 2,688,660), excluding live source inputs and the released transient workspace. Timings are workload-specific and sensitive to concurrent server work; no universal speedup is claimed. Regression cases cover sparse edits, nested projection branches, lengths and absence, splices, code changes, nonlinear ordered state, eager partial-map failure, zero retention, and resource release.

A computation epoch now interns its nonescaping total integer map projections by exact canonical implementation and admitted argument identities across requests and compound scalar expressions. Point readers and coordinate evidence share this single DAG; cached coordinates replay their complete base observations into each consumer's own row-incidence certificate. Equal-valued independently editable sources remain distinct. Multiple identical scalar folds can share a bounded exact result, and length-only or unselected lazy branches perform no mapper work. The persistent namespace represents shared projection nodes once in topological order, rather than expanding nested captures into duplicated trees. A total collection returned by another request gives its projection a real owner, so dependent scalar plans use the established materialized route rather than competing with it. Unsupported consumers and partial calls retain ordinary semantics. This currently admits integer and Boolean scalar compositions of total map captures, point/length reads and eligible ordered scalar folds with persistent driver inputs.

The disposable workspace grows only as actual value/evidence admission requires it, under the existing resource pool and a bounded forecast. All nested event records and cached values share the same accounting; unavailable capacity causes exact recomputation. A bounded first-use sample retains short-period hot coordinates. Low-reuse streams then admit additional cells on exact repeated sightings; contiguous observed intervals need no tag buffer, while scattered sightings use bounded exact coordinate tags that may forget observations but never invent reuse. A complete value and its observations remain the condition for a hit. The workspace and all virtual descriptors expire at the epoch boundary, including exceptional exits. The admission policy is a performance heuristic, not a semantic restriction.

The DE3 benchmark `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-length=65536 --observed-budget-mib=48` compared three alternating trials per route for four scalar consumers of a shared sparse or dense map and a separate dense single-consumer admission comparison. Each result was independently checked. In the sparse case, 768 of 65,536 mapper coordinates were evaluated, with 1,536 source reads instead of 196,608; one repeated fold was eliminated, and the retained scope was 2,224,968 instead of 7,948,588 bytes at initial execution. Median standalone time was 129.34 versus 299.44 ms; unused/used edit times were 2.46/20.42 versus 24.92/36.47 ms. Initial resident time was 376.95 versus 304.55 ms during concurrent server work. In the dense multi-consumer case, retained bytes were 3,002,314 versus 8,687,219; initial resident time was 458.03 versus 321.98 ms, standalone time 185.83 versus 446.83 ms, and unused/used edits 2.43/14.82 versus 17.92/36.74 ms. Dense independent consumers can still repeat uncached projected coordinates, so this is not a universal cold-time win. For the dense single consumer, adaptive admission reduced standalone coordinate memo estimates from 524,055 to 164,864 bytes and reserved workspace from 524,288 to 196,608 bytes without changing computed rows; the resident estimates were 524,132 versus 364,288 bytes. A sparse warm read reserved only 4,096 bytes rather than the entire 512 KiB forecast. These are scope/workspace estimates, not process RSS. The experiment retains the previous eager and first-hit policies as comparison controls. The following aligned traversal extends that epoch-local graph without replacing the ordinary independent route.

Mandatory scalar affine sinks sharing canonical virtual projections and an admitted driver ordinal domain now use the existing aligned immutable-storage reducer. Connected components share a physical traversal while retaining independent source-coordinate certificates and partial-span identities. Only sinks required by the successfully admitted expression are scheduled together; a conditional alternative does not execute merely because its plan can be compiled. Exact equal affine transfers are independent of their initial accumulator, so differing seeds consume one composed transfer. Arbitrary non-affine transitions, unequal domains, unsupported plans, and unavailable memory continue through the existing exact evaluator.

A small bounded row workspace forwards a projected value and its complete base observations between currently active consumers. Repeated reads in the same row do not justify long-lived coordinate admission. A cached value remains usable only with the exact associated evidence; if memory cannot admit a value or its full trace, ordinary computation remains correct. Each sink retains its own row-incidence relation, but equal in-flight leaf evidence is compared on actual coordinate/value and incidence maps before sealing. Equal parent compositions reuse the exact pair of sealed payload identities. This removes duplicate serialization and ownership even when multiple results are published together before either has a retained owner. A partial aligned storage view is identified by its immutable node, local offset and length, plus the absolute ordinal when the law is index-dependent; a whole-node view shares the ordinary fold namespace. The row workspace expires on completion or exception.

The same DE3 benchmark now reports three routes: eager materialization, shared epoch-local pulls without alignment, and aligned pulls. Three alternating trials per route at 65,536 rows and 48 MiB checked every result independently. On the dense four-request workload, alignment evaluated 65,536 projected coordinates instead of 130,048 and read 131,072 original coordinates instead of 260,096. It forwarded 65,535 same-row reads and reused 2,061 exact evidence constructions. Estimated standalone coordinate memo bytes fell from 523,894 to 162,288, and workspace reservations from 524,288 to 204,800 bytes, including the 8 KiB row workspace. Median standalone time fell from 155.29 to 127.97 ms; median initial resident time from 432.76 to 404.15 ms; used-edit time from 13.43 to 12.66 ms. Retained resident scope estimates were essentially unchanged at 3.00 MB (eager 8.69 MB). Initial resident alignment still cost more than eager materialization (299.78 ms). Sparse alignment left the number of physical reads unchanged; its standalone time was 113.90 versus 129.16 ms and used-edit time 22.42 versus 13.65 ms. These timings reflect workload and concurrent server load, not universal speedups; workspace counters report cumulative reservations, not RSS. The comparative switch observedPullAligned:false preserves the independent pull route. Tests establish dense sharing, different-seed transfer reuse, mandatory versus optional branches, independent and differently partitioned drivers, sparse source edits, nested capture observations, lengths, absent coordinates, arbitrary-width integers and zero-budget fallback. The following read-law analysis removes duplicate per-consumer registration where exact equivalence is established.

GS now derives the read law of each admitted total scalar transfer from the canonical positional expression graph. Exact structural identities describe the set of observed point and length reads, including the eager operands of a lookup and conditional choices that can change the read set. Arithmetic that cannot change a read coordinate or branch is absent from this relation. The same analysis establishes whether an observation depends on the actual driver value or only on the ordinal and admitted captures. A shared law with equal captures and a common aligned span needs one recorder when its driver values agree on the evaluated rows; driver-independent laws need no such comparison. Equal repair masks and exact prior evidence identities allow the same reuse on repaired spans. Consumer result arithmetic, row contributions and revision token wrappers remain independent. Unsupported or unequal laws retain their existing observer. No new persistent dependency store is introduced; a weak identity witness identifies shared sealed payloads, and an execution-local validation memo reuses a check only for the identical source revision, prior token and incidence mode.

The DE3 benchmark `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-law-compare --observed-length=65536 --observed-budget-mib=48 --observed-rounds=5` compared the same aligned programs with read-law sharing enabled and disabled. Every output was independently checked. Dense cold resident time fell from 423.49 to 315.48 ms, observed read registrations from 262,144 to 131,072, and replayed observation events from 131,074 to 2. The law shared 65,536 consumer rows across 512 leaves, and retained scope estimates remained exactly 3,002,434 bytes. The used edit performed 621 fewer repeated evidence validations and halved read registrations, but median time was 16.02 versus 12.64 ms. Dense standalone times were 132.67 versus 128.96 ms. Sparse cold time was 381.53 versus 388.10 ms, with no shared rows, 512 initial value comparisons and unchanged physical reads; sparse used-edit and standalone medians were 21.16/145.72 versus 17.51/94.71 ms. These timings are workload-specific and include concurrent server load; the standalone route does not record read-law evidence. The measured reductions in registrations and replays do not imply a universal elapsed-time win. The switch observedPullReadLaws:false preserves the comparison route. The following observed-moment refinement removes repeated scalar arithmetic through common mathematical bases.

Total observed additive offsets now use the existing exact integer-ring normalization, with non-ring expressions (including lazy conditional reads) as indivisible atoms. Scalar specialization and positional normalization identify coefficient-free monomials. The existing discrete-antiderivative checker supplies closed ordinal-only prefixes. A connected family of consumers uses its common basis when the number of row laws falls; otherwise the aligned route remains available. Coefficients, requesting declarations and initial accumulators are absent from retained moment identities. Actual collection captures and relevant driver identities remain exact. Driver-independent moments can use one existing carrier's geometry across distinct input values. Canonical moments use the existing observed block summaries, sparse repair, source validation and resource accounting; no new persistent store is needed. Static plans weakly owned by immutable declarations and canonical expanded expressions contain only capture positions, not source values.

The DE3 benchmark `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-basis-compare --observed-length=65536 --observed-budget-mib=48 --observed-rounds=5` independently checked six results, including a revision of all six formulas. Two data moments and six exact ordinal prefixes replace 393,216 row evaluations with 131,072. Dense median cold/standalone times were 474.20/192.89 versus 751.72/425.22 ms; retained scope estimates were 2,499,091 versus 7,487,577 bytes. Used-edit repair evaluated 64 instead of 192 contributions in 28.60 versus 41.47 ms. Changing coefficients reused both moment summaries with zero reads and zero row evaluations in 4.26 versus 645.86 ms. Sparse cold/used-edit/standalone times were 303.91/38.98/117.06 versus 622.87/94.12/310.25 ms; coefficient changes took 8.44 versus 592.04 ms. Sparse unused-edit time increased from 4.74 to 6.20 ms. These are workload-specific medians and scope estimates, not process RSS. observedPullMoments:false retains the prior comparison route. Regression cases cover coefficient and code changes, sparse repairs, independent drivers, cancelled reads, closed prefixes, arbitrary-width integers, lazy atoms and zero budget. The following exact row-space and factored refinements combine degrees without a new persistent store.

The compiler derives a canonical primitive integer basis of the rational row space of compatible observed additive moments by bounded fraction-free Gauss-Jordan elimination. Every original coefficient vector is reconstructed exactly with integral weights and a positive common denominator. The final division is exact and occurs only on reduced scalars. Candidate row expressions are compared against independent monomials and original consumer expressions using an expanded scalar-work estimate before reading data. Reduced moments use the same driver, admitted capture ABI, observed block summaries and revision repair as existing moments. Canonical ordering preserves summaries when consumer order or coefficients change within the same span. Indexedness follows each reduced row's actual support. For expressions with excessive distributive growth, a separate algebraic partition extracts outer integer coefficients while retaining nonconstant products as opaque factored expressions. Ring reconstruction is checked over the resulting atoms; lazy reads remain indivisible. Intra-row repeated lookups reuse the existing bounded row scratch even when only one basis sink remains.

The DE3 comparison uses `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-span-compare --observed-length=32768 --observed-budget-mib=48 --observed-rounds=3` and the same command with `--observed-pull-factored-compare` instead. All six outputs, coefficient revisions and input edits were independently checked. The span comparison reduces four monomials to two and 131,072 row evaluations to 65,536. Dense retained scope estimates are 1,380,474 versus 2,196,953 bytes, median cold time 202.33 versus 222.08 ms, and used-edit time 11.14 versus 12.36 ms. Dense standalone and coefficient-revision times were 93.57 versus 83.14 ms and 5.84 versus 4.18 ms, respectively. Sparse cold/used-edit/standalone times were 192.75/19.47/59.70 versus 201.76/29.58/79.98 ms. The final factored comparison reduces 196,608 evaluations to 32,768 with equal dense physical source reads (65,536), retained bytes 2,397,409 versus 12,552,354, and dense cold/used-edit/standalone times 233.07/8.10/86.90 versus 543.70/25.69/326.65 ms. Revising all coefficients takes 3.09 versus 506.98 ms with zero source reads or row evaluations. Sparse cold/used-edit/standalone times are 289.80/21.26/81.37 versus 557.00/61.32/362.37 ms. All timings are workload-specific medians on a concurrent host; retained bytes are scope estimates, not RSS. The existing observedPullMoments:false and new observedPullSpan:false controls provide comparison paths. Regression checks cover exact rational reconstruction, randomized dependent matrices, reordered requests, coefficient-only code edits, sparse repairs, splices, large integers, factored sixth-degree expressions and bounded row scratch. The lifecycle planner now compares original, monomial, factored and reduced-span row laws using both estimated work and existing ownership. A non-promoting summary lookup quotes exact unchanged roots and a shallow breadth-first frontier using immutable node identities, sealed coverage and revision coordinates. For dirty resident branches a bounded sample of leaf incidence estimates repair work without reading data cells. Estimates guide representation selection only; actual reads and repairs retain the ordinary exact validation path. Candidate pricing charges marginal row work, scalar reconstruction and estimated additional retained bytes. Fully established original results bypass basis synthesis. Canonical static row-space certificates are weakly reused across request permutations; positional scalar executors are likewise weakly owned by the exact typed expression and ABI, with no retained source values. Rejected alternatives do not acquire summary ownership.

The DE3 comparison `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-economy-compare --observed-length=32768 --observed-budget-mib=48 --observed-rounds=3` checked six results, data edits, coefficient revisions and regrouping of separately established roots. In the dense regroup case the previous selection rebuilt 65,536 contributions and read 65,536 source coordinates in 224.24 ms; lifecycle selection reused all six original results with zero row evaluations or source reads in 5.97 ms. Retained scope estimates were 4,443,064 versus 5,419,201 bytes. Sparse regroup took 6.90 versus 178.65 ms with no new evaluations or reads. Cold and repair routes retained the same row counts as the prior planner. Timings were mixed on other phases: dense cold/used-edit/coefficients took 244.60/13.06/9.03 versus 217.77/10.36/5.67 ms; sparse cold/used-edit/coefficients took 209.28/35.95/18.15 versus 262.99/38.23/5.17 ms. These are workload-specific medians measured before the final static scalar executor reuse refinement, not a universal latency improvement. The comparison switch observedPullEconomy:false preserves structural selection; static proof reuse is shared. Regression checks cover established originals, coefficient changes, request permutations, sparse incidence and exact parity. The passive physical feedback refinement now learns from actual selected cold aligned executions covering one complete mathematical family, without running another representation to collect evidence. A bounded numeric profile retains at most twelve geometries and three recent observations per geometry for each representation. CPU duration is measured over the selected evaluation and exact scalar reconstruction; retained growth is recorded only when no eviction occurred. A source/projection topology identifies the local measurement regime without keeping source values or previous roots. The same physical cost fitter already used elsewhere in GS supplies supported interpolation, and repeated comparable measurements provide empirical intervals. Unstable measurements invalidate the fit, unsupported geometries remain unpriced, and feedback can overturn a structural decision only when both alternatives have comparable evidence with separated intervals and at least a ten-percent margin. The existing memory surcharge remains part of the decision; measured retained growth may refine it. Metadata is admitted through the ordinary demand summary accounting only if local and shared resource capacity is available without reclaiming another entry. The profile is capped relative to the scope budget and disposable. Sparse repair and established-result routes retain the existing exact structural quote. The planner also avoids repricing the same chosen representation.

The DE3 comparison `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-feedback-compare --observed-length=32768 --observed-budget-mib=48 --observed-rounds=3` independently checked six consumers, six cold driver revisions, unused and used edits, coefficient revisions and standalone execution. Each enabled trial acquired six real samples and three forecasts on both dense and sparse graphs, with an estimated maximum profile payload of 1,758 bytes. No extra numerical rows were executed and no alternative was selected in these workloads: comparable evidence did not justify switching. Median repeated cold times were 205.71 versus 202.33 ms for dense and 190.38 versus 143.34 ms for sparse; unused and used edit medians were 5.66/19.10 versus 7.07/21.17 ms for dense and 5.13/19.02 versus 7.69/35.57 ms for sparse. These workload-specific timings are mixed and do not establish a universal speedup. observedPullFeedback:false disables collection and measured selection, retaining the same structural planner. Deterministic tests exercise bounded profiles, rejected unstable measurements, supported interpolation, uncertainty-aware selection and exact parity of real revisions. Exact sparse repair now visits only the union of the existing per-consumer incidence masks when all consumers of an aligned leaf have established repair records. Single-consumer folds use the same mask iterator. The ordinary dense traversal remains necessary when a cold consumer needs every row. Skipped positions count as within-block reuse, without reading their driver values or constructing ordinal BigInts. For narrow dirty frontiers, the existing non-promoting cost quote can follow the affected branches up to 31 node probes, without speculative data reads; broad coverage retains bounded sampling. A separate passive repair profile admits localized measurements only when the quoted missing contribution count and dirty leaf count agree with actual repaired rows and blocks. Its physical footprint includes both counts, and cold and repair evidence remain distinct. Unchanged requests are not sampled. All existing exact validation, incidence composition and resource accounting remain in force.

The DE3 comparison `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-repair-compare --observed-length=32768 --observed-budget-mib=48 --observed-rounds=5` independently checked six consumers over nine measured point edits per trial. On the sparse-driver workload, the mask traversal reduced leaf positions visited from 73,728 to 576; on the dense driver, from 1,152 to 9. Actual repaired contributions remained 1,152 and 18 respectively, and both routes read 18 projected source coordinates during the nine edits. Median point-edit latency was 21.66 versus 23.18 ms on the sparse driver, and 5.34 versus 5.56 ms on the dense driver. Dense trials recorded nine localized repair samples and four repair forecasts in the reported mask trial; broad sparse-driver changes had no exact quote for training and recorded none. The profile payload was approximately 2,964 bytes. Measurements vary with host activity; the 128-fold reduction is in visited leaf positions, not end-to-end latency. observedSparseRepair:false is the full-leaf comparison route. The proof-reuse refinement now shares revision validation across independently interned exact observation relations. A bounded revision-local ledger, admitted from existing workspace without reclaiming numerical results, records the validated relation identity, exact source identity, old and current revision tokens and incidence mode. It is released at the epoch boundary. Repeated repair results retain the weak identity witness for later revisions. Existing aligned read-law sharing continues to serve its original group-local cases without allocating additional revision workspace. Independent source values and revision tokens are never conflated. Parent coverage composition receives the exact existing parent as a candidate and returns it only when the canonical merged intervals, length and coverage kind agree (or exact key coverage agrees). Consecutive implicit ordinal columns produce their range directly; two sorted packed interval streams merge linearly with the same canonical compaction. No new persistent evidence store or historical source owner is introduced.

The DE3 comparison `node scripts/benchmark-native-owned-sequence.mjs --observed-graph --observed-pull-multi-compare --observed-pull-proof-compare --observed-length=65536 --observed-budget-mib=48 --observed-rounds=5` checked six consumers through nine measured point edits per trial. The sparse-driver median edit latency was 21.86 versus 26.33 ms, with zero new parent coverage payloads versus 4,608 and 5,760 existing parent payload reuses; the dense-driver median was 4.90 versus 5.43 ms, with zero new parent payloads versus 162. Numerical row evaluations and physical source reads remained equal. Sparse revision validation recorded 13,706 ledger hits and used 32,768 bytes of temporary workspace; the dense route needed no new revision workspace. Cold times were 297.52 versus 308.73 ms (sparse) and 439.88 versus 437.09 ms (dense). The existing aligned group already shared point checks in this benchmark, so its point-check totals did not fall. Separate exact regressions establish that sixteen previously independent repeated point checks reduce to one for one source or two for independently edited sources; twenty checks across derived projections reduce to two. The comparison option observedProofReuse:false retains previous validation/parent selection; linear packed coverage merging is common to both routes. Further work can exploit exact unchanged incidence geometry during leaf repair, avoiding unnecessary decoding and rebuilding of its numerical columns.


Regression cases check structurally equal read laws under renamed parameters and differing arithmetic, distinct conditional reads, eager fallbacks, empty and resized captures, independently edited drivers, arbitrary-width values, repaired rows and driver-independent observation of different input values. The existing materialized and independent paths remain the reference for unsupported expressions.




The executable backend lowers canonical typed scalar IR to JavaScript, preserving exact integer arithmetic, conditional evaluation and callee preconditions. Repeated pure calls share results within an invocation without creating mutable cross-invocation state. The generated module exposes a typed host ABI; the existing native interpreter remains the reference execution path. `native-emit-js <source.gs>` emits a module, and `native-render <program.json>` projects canonical IR back to GS source without changing its semantic fingerprint. The explicit `int(-7)` literal spelling distinguishes a negative literal node from an existing unary-negation expression. The MCP export endpoint accepts `format:"source"` or `format:"js"`, including for a pending revision, so agents can move between semantic edits, source and executable artifacts without rewriting the logic.

The executable compiler now performs cost-directed arithmetic extraction on maximal total integer regions consisting of variables, literals and ring operations. It retains the canonical program and its semantic fingerprint, choosing a separate executable DAG. Constant folding, neutral elements, cancellation and local common-subexpression sharing are constructive transformations. The same polynomial kernel used in proof lowering supplies canonical normal forms for multivariate Horner and exact scaled-square candidates. A polynomial candidate is accepted only when its canonical normal form matches that of the original region and its estimated arithmetic cost is lower. Expansion and candidate extraction consume a finite compile-time work budget; an unavailable candidate leaves the simpler plan or original expression. Multiplications, additions and local temporary bindings have a static weighted cost; this is not a proof of the fastest host execution for all operand sizes. The initial local region excludes calls, iteration, non-ring primitives and control flow. The interprocedural extension admits structurally total integer-ring calls with total arguments; partial invocations, non-ring primitives and control-flow boundaries retain their original evaluation semantics. Shared intermediates are emitted once in topological order within the selected region.

Interprocedural arithmetic extraction derives each function's structural totality from its typed body and transitive dependencies. Only functions with integer parameters/results, no preconditions, and total ring bodies qualify for call elimination; every argument must also be total, even if the callee would discard it. A callee's already established arithmetic plan is a reusable DAG template. It is instantiated once per distinct argument DAG within the region, without expanding an entire call tree or multiplying repeated work. Dependent plans are prepared in dependency order and cached against the immutable function and the identities of its direct dependency summaries. An edited callee, including a change in its totality, invalidates affected callers transitively; unrelated and historical plans remain valid. Candidate expansion uses the existing bounded arithmetic planning budget and falls back to local compilation when unavailable. The cost comparison charges direct arithmetic operations and a call dispatch estimate, omitting unknown callee execution costs; this is conservative relative to that model, not a proof of lower wall time.

The residual invocation graph is built after extraction, so eliminated calls do not cause runtime memo allocation. A callee with multiple call sites in unrelated entry points need not be memoized: reverse graph analysis looks for an ancestor with multiple invocation paths. Iteration edges conservatively retain possible repeated use, and analysis-budget exhaustion retains the previous conservative memoization. This is a performance decision, not a change to the semantics of calls. The compiler preserves evaluated preconditions and strict argument evaluation. The existing benchmark accepts --global to compare interprocedural compilation against the prior local arithmetic optimizer, reporting compile time separately. The compileNativeModule option interprocedural:false selects local optimization only.

Path-sensitive specialization in native-condition-opt.mjs uses the ordered admitted function preconditions and facts from evaluated conditional and short-circuit paths. Only total numeric predicates are eligible for removal. The native algebra first recognizes constant and canonical facts; otherwise an implication is established by a refutation, whose arithmetic derivation is checked before the condition is removed. The compiler can retain only the reachable branch, eliminate an implied precondition, or specialize a direct call whose original callee preconditions follow from the caller path and total numeric arguments. The proof attaches to a particular call occurrence, not an expression hash: a shared AST can have distinct evaluation contexts. The internal generated calling convention passes an admission flag to eligible callees; the public function interface and iteration calls never supply admission. The original precondition expressions are skipped only at established sites, while ordinary callers retain their checks. The private flag is not a certificate supplied by an external caller. The result is a separate validated residual program, with the original source semantic hash retained for the executable module and optimization report. The residual plan cache depends on immutable source functions and direct callee precondition/signature fingerprints; callee implementation-only changes do not invalidate admission evidence. Unknown conditions and exhausted planning budgets retain the original evaluation.

The same pass can reify compact canonical integer predicates as cheaper unit-coefficient comparisons. For example, the exact integer reduction of x*x <= N*N for nonnegative N can be executed as -N <= x && x <= N. A candidate must have lower estimated predicate cost and lower back to the identical symbolic formula. This eliminates expensive runtime arithmetic without approximate numeric evaluation. The report distinguishes source control-flow paths from arithmetic paths in the residual program, counts removed condition evaluations and admitted calls, and reports normalized predicates separately. The native condition optimization is enabled by default; compileNativeModule option conditions:false disables only this pass. The benchmark node scripts/benchmark-native-condition-opt.mjs 20000 9 1024 compares both modes, including identical prior arithmetic optimizations. Removing duplicate conditions alone may not accelerate a host runtime that already eliminates redundant work; canonical predicate extraction can reduce the actual cost of the remaining condition. The path proof and normalization share the existing symbolic frontend and native integer theory, and do not independently verify the complete emitted executable.

Collection demand lowering in native-collection-opt.mjs recognizes eager finite-sequence producers and a final consumer. Intermediate maps with structurally total steps and concatenations form a virtual producer tree; a partial producer is retained as an eagerly evaluated operand. All leaf expressions, captures, fold seeds and indexed-access fallbacks are evaluated once in their original left-to-right order before deferred total transformations. The current typed language has total non-invocation primitives, and structural totality requires an empty precondition and total transitive dependencies. No postcondition or memoized success supplies that fact. The output plan streams each leaf once into the final fold or materialized array, preserving local indices for each mapped subtree and global indices for the consumer. Length demand avoids evaluating total map steps; indexed demand evaluates only the requested element, retaining eager fallback evaluation. Final arrays remain immutable. This removes intermediate materializations rather than introducing lazy values into the language. The equivalence concerns typed mathematical values and language precondition failures, not host allocation failures or arbitrary untyped ABI inputs.

For an integer-ring fold step, the compiler can establish an affine additive recurrence by exact canonical polynomial equality: F(a,v,i,c) = a + B(c) + i*D(c), where B=F(0,0,0,c) and D=F(0,0,1,c)-B. Only a structurally total step whose symbolic equality reduces to true qualifies. The resulting fold is seed + n*B + n*(n-1)/2*D, with exact integer division by two of the even triangular product. A zero coefficient is handled constructively, and empty input returns the original seed. This applies to integer collections and UTF-16 text folds. Partial input producers and captured arguments retain their eager evaluation; unsupported recurrences retain iteration. The residual call graph includes the actual retained steps, not discarded producer invocations. Collection plan reuse depends on transitive totality and the established recurrence class, so a dependency edit cannot preserve an invalid omission. Reported materialization and full-pass counts are structural savings, not heap-byte or wall-time guarantees. The executable comparison option collections:false disables only this pass. The benchmark node scripts/benchmark-native-collection-opt.mjs 100000 7 5 compares stream fusion, cardinality, indexed demand and the closed-form fold with the prior backend; the constant-time cases use larger timing batches and the benchmark excludes input allocation, compilation and module loading from execution time. Counted polynomial recurrences share the verified antiderivative kernel described below; general recurrence solving and independent verification of the collection emitter remain separate work.

The compiler and optimization reports consume the same cached plans, reusing unchanged function objects and valid dependency summaries across semantic revisions. The native-optimization CLI command and gs_native_export format optimization report only changed regions, including their expression paths, selected construction and before/after operation counts. The MCP report can select a function and page the changed regions without emitting the full module. The generated JavaScript backend uses the same plan; compileNativeModule accepts optimize:false for comparison. The reproducible benchmark node scripts/benchmark-native-arithmetic-opt.mjs 50000 9 1024 compares both executable modes with exact BigInt inputs. The benchmark excludes compilation from runtime measurements and reports compilation separately. Algebraic equivalence is established by construction and canonical normalization; complete independent verification of the emitter and host execution is still separate work.

This stage is partial self-hosting. Parsing, collection processing, storage, and the orchestration of the proof algorithms still use the bootstrap host. Richer native data structures and iteration are necessary to migrate those components. The JavaScript lowering has not yet been independently verified against all possible programs.

### Machine semantics and proof-directed lowering

The initial implementation of semantic-to-machine synthesis shares the existing canonical native function graph and exact integer polynomial theory. The mathematical `int` type retains its unbounded meaning. `native-machine-values.mjs` defines width-parameterized bit-vector operations with modular arithmetic, signed/unsigned interpretation, shifts and checked conversion direction. This algebra is independently checked against small-width arithmetic and Z3; a full source-language bit-vector type system is a subsequent extension.

`native-machine.mjs` enumerates physical implementations of a source integer-ring function. It extracts necessary interval facts from conjunctive input contracts, bounds the exact normalized polynomial, and compares 32-bit signed/unsigned and 64-bit signed candidates. The ring homomorphism modulo the selected word size means intermediate mathematical values need not individually fit when the final result is proved to fit. The compiler reuses the existing algebraic plans, considers instruction-specific affine forms and shared DAG schedules, allocates caller-saved registers, and emits actual x86-64, ARMv7-M Thumb or RV32IM bytes. Cost selection uses target-specific static instruction weights and byte size, not a measured universal latency model.

The verifier in `native-machine-verify.mjs` independently decodes the emitted bytes for its supported subset. It reconstructs the register-value expression and function-private stack contents from actual instructions, checks aligned frame bounds, initialization and restoration, excludes other memory dereferences, nonvolatile register writes and unintended control flow in scalar kernels, checks polynomial congruence modulo the chosen width, and recomputes the exact output-range proof. The result binds the source function, program, representation and machine-byte hash. The machine ABI is conditional on admitted signed 64-bit x86 inputs or signed 32-bit ARM/RV32IM inputs and the original `requires` clauses; `admitNativeMachineArguments` evaluates those clauses for callers. The raw scalar kernel does not perform admission checks. The scalar targets cover pure integer-ring and conditional functions with up to six x86, four ARM or eight RV32IM register arguments and automatically selected register/stack schedules. General source-language calls, loops, and effectful control flow remain future work. Failure to establish refinement yields an unsupported-lowering diagnostic rather than a silently truncated exact result.

Machine-proof memoization uses the existing authenticated, bounded proof-cache packs and a distinct verifier fingerprint. A cache key binds the canonical function identity, target, word interpretation and actual code hash. Unrelated program edits can reuse the proof; contract or byte changes invalidate it. Cached receipts are local authenticated evidence, not portable certificates. Fresh verification remains available without a cache. The compiler itself currently runs under Node.js; the generated machine kernels do not.

`node scripts/benchmark-native-machine.mjs 1000000 5` assembles and links ten kernels, checks extracted object bytes, executes the results against the exact interpreter, and compares GCC -O3/-Os both at a fixed 64-bit representation and with the GS-selected width supplied. The benchmark reports symbol bytes, instruction counts and CPU-thread timing, including its indirect-call harness. It removes all generated temporary files. The seeded independent test corpus checks additional source expressions, not just the hand-written benchmark kernels. All observations are specific to the tested workload and hardware.

### Canonical conditional control graph

`native-machine-control.mjs` derives a reduced ordered decision DAG from the existing pure typed integer and boolean expression graph, including conditional values inside arithmetic, logical combinations and nested conditions. Exact polynomial normalization identifies equivalent terminal expressions. Atomic comparisons normalize to signed original-input ordering or exact constant thresholds; a single-variable affine comparison uses integer floor/ceiling or divisibility rather than a potentially overflowing machine subtraction. A constant condition can be discharged by exact range evidence, and short-circuit and unreachable decisions need no machine instructions. Unsupported comparison shapes still have the exact GS execution path.

The guard-order discovery pass balances numeric thresholds of each parameter using median partitions before composing decisions. Repeated conditions and arithmetic subgraphs reuse memoized combinations. Forward interval propagation refines each path; at joins it conservatively takes the hull of all incoming domains. Infeasible edges are pruned, equivalent decisions are interned again, and the global ABI result representation is chosen from the union of terminal ranges. This is a conservative path analysis, not a claim of complete nonlinear or relational reasoning.

`native-machine-control-codegen.mjs` links terminal kernels selected by the existing register/private-stack allocation and arithmetic optimizer. Decisions preserve incoming argument registers and use the target's signed input width even when the final result uses a narrower representation. All control edges point forward. Reverse layout makes destination distances available in a single pass, allowing short x86/Thumb branches and direct RV32 conditional branches when encodable, with wide branches or the checked RV32 conditional/JAL sequence otherwise. The independently implemented decoder in `native-machine-control-verify.mjs` checks comparison widths, operands, conditions, fallthroughs, unique forward block identities and coverage, then invokes the same arithmetic byte verifier for every terminal block using its proved domain. The receipt binds the actual machine bytes and exact source identity and is eligible for the authenticated proof cache. Instruction totals count static code; `maxPathInstructions` is a conservative bound for one path, and stack bytes and stack traffic use the maximum terminal-frame requirements. The verified board reset-image adapter also accepts conditional kernels.

The 14-function corpus in `examples/native-machine-control.gs` compares a canonical shared graph with wide transfers/unoptimized arithmetic against compact transfers/optimized arithmetic. Aggregate code size is 454/311 bytes on x86-64, 276/204 on Cortex-M3 and 460/336 on RV32IM. The 60-level shared conditional arithmetic DAG cancellation test visits the unique graph, including guard discovery, in 257 counted planning steps and emits four Thumb bytes. A separate 256-leaf threshold partition test exposed the inefficiency of lexical guard ordering: the developmental comparison reduced conservative path bounds from 320 to 20 instructions on x86-64, 322 to 22 on Cortex-M3, and 409 to 24 on RV32IM with balanced partitions (at a modest increase in static code size). The committed regression verifies 255 decisions, 256 leaves and at most 24 instructions on a path. It exercises both short and long transfer encodings across all leaves.

The independent integer SMT oracle proves the reduced graph equivalent to the source for all admitted 32- and 64-bit inputs of the 14 functions. Actual machine tests execute 3,200 x86 calls on the host CPU, 2,304 Cortex-M3 calls in the verified QEMU reset image, and 3,200 RV32 calls in QEMU user-mode, including both variants of all 256 threshold cases. These are translation-validation and execution checks, not measured latency or energy improvements.

### Ordered affine fold synthesis

For a total exact-integer fold step F(a,v,i,c), the shared polynomial kernel extracts A(v,i,c) and B(v,i,c) with F=A*a+B when the accumulator degree is at most one. The independent coefficient verifier reconstructs the source polynomial, checks accumulator independence and derives the same classification and plan identity. It also checks the ordered affine composition laws symbolically: composing a left transfer (A,B) with a right transfer (C,D) produces (C*A,C*B+D); identity is (1,0), composition is associative and application agrees with sequential execution. The proof does not assume commutativity, and it preserves global indices and captured values.

The portable collection lowerer retains existing closed-form and stream-fusion plans where available. Direct folds with a fixed non-unit multiplier use the synthesized runtime. A zero multiplier needs only the last element's transfer, a homogeneous fixed multiplier can use exponentiation, and a fixed positive power-of-two multiplier admits compact shift summaries. In the latter case the runtime evaluates blocks of 128 values and combines their transfers with binary carry. The number of live summary descriptors is logarithmic in the block count; their exact BigInt payload size depends on the data and result. Each transfer preserves arbitrary signed exact integers. Small inputs and other multipliers retain ordinary sequential evaluation; selection is a cost heuristic, not a proof of optimal runtime. All eager input operands and captures are evaluated before the fold.

The hosted direct-fold executor uses the same proof and summary algebra for variable as well as fixed multipliers. Worker threads receive contiguous chunks, the compiler-validated step module, and original starting indices. The ordered merge applies the initial accumulator once, after all block summaries are composed. Only one chunk per worker is copied, not the entire array to every worker. It retains the original precondition and operand admission, uses ordinary reference semantics for ineligible functions, and does not change the accepted revision. Worker count is selectable through the existing native run API; the uncalibrated auto mode prefers local execution. This is a pure exact scalar affine-fold path, not arbitrary nonlinear recurrence parallelization, a machine-code loop backend or a universal GPU executor.

The reproducible benchmark `node scripts/benchmark-native-affine-fold.mjs 16384 3` compares generated serial code, an independent serial shift implementation and the synthesized portable algorithm with a seeded pseudorandom sequence, identical global indices and exact outputs. On DE3 Node 22.23.5, the three-run medians were 302.889 ms, 235.050 ms and 3.544 ms respectively for a 524,290-bit output. The synthesized plan used 128 blocks and 127 merges, with at most seven live summary descriptors in that run. Four actual workers produced the identical output in 133.240 ms end-to-end (including preparation, launch and cloning), slower than the single-threaded synthesized algorithm. These are specific measured workloads and measurement scopes, not universal speed or memory claims.

### Ordered affine fold synthesis

For a total exact-integer fold step F(a,v,i,c), the shared polynomial kernel extracts A(v,i,c) and B(v,i,c) with F=A*a+B when the accumulator degree is at most one. The independent coefficient verifier reconstructs the source polynomial, checks accumulator independence and derives the same classification and plan identity. It also checks the ordered affine composition laws symbolically: composing a left transfer (A,B) with a right transfer (C,D) produces (C*A,C*B+D); identity is (1,0), composition is associative and application agrees with sequential execution. The proof does not assume commutativity, and it preserves global indices and captured values.

The portable collection lowerer retains existing closed-form and stream-fusion plans where available. Direct folds with a fixed non-unit multiplier use the synthesized runtime. A zero multiplier needs only the last element's transfer, a homogeneous fixed multiplier can use exponentiation, and a fixed positive power-of-two multiplier admits compact shift summaries. In the latter case the runtime evaluates blocks of 128 values and combines their transfers with binary carry. The number of live summary descriptors is logarithmic in the block count; their exact BigInt payload size depends on the data and result. Each transfer preserves arbitrary signed exact integers. Small inputs and other multipliers retain ordinary sequential evaluation; selection is a cost heuristic, not a proof of optimal runtime. All eager input operands and captures are evaluated before the fold.

The hosted direct-fold executor uses the same proof and summary algebra for variable as well as fixed multipliers. Worker threads receive contiguous chunks, the compiler-validated step module, and original starting indices. The ordered merge applies the initial accumulator once, after all block summaries are composed. Only one chunk per worker is copied, not the entire array to every worker. It retains the original precondition and operand admission, uses ordinary reference semantics for ineligible functions, and does not change the accepted revision. Worker count is selectable through the existing native run API; the uncalibrated auto mode prefers local execution. This is a pure exact scalar affine-fold path, not arbitrary nonlinear recurrence parallelization, a machine-code loop backend or a universal GPU executor.

The reproducible benchmark `node scripts/benchmark-native-affine-fold.mjs 16384 3` compares generated serial code, an independent serial shift implementation and the synthesized portable algorithm with a seeded pseudorandom sequence, identical global indices and exact outputs. On DE3 Node 22.23.5, the three-run medians were 302.889 ms, 235.050 ms and 3.544 ms respectively for a 524,290-bit output. The synthesized plan used 128 blocks and 127 merges, with at most seven live summary descriptors in that run. Four actual workers produced the identical output in 133.240 ms end-to-end (including preparation, launch and cloning), slower than the single-threaded synthesized algorithm. These are specific measured workloads and measurement scopes, not universal speed or memory claims.

### Coupled vector fold synthesis

The vector extension shares `normalizeStateCoordinates` with the counted recurrence extractor. It introduces independent exact state coordinates and explicitly distinguishes the data element, the global index and captures. For a fixed-width state the normalized output is proved coordinate by coordinate to have the form A(v,i,c)*s+b(v,i,c), rejecting nonlinear state products and unsupported dynamic accesses. The certificate is a sparse augmented matrix over the integers, with final coordinate 1. The verifier reconstructs every source polynomial independently, verifies coefficient coordinates, the final row, classification and content identity. Matrix multiplication preserves the ordered affine composition by associativity over the integer ring; noncommuting matrices must retain source order.

The same exact sparse matrix evaluation, multiplication and application kernel serves counted state recurrences and vector folds. Scalar folds retain their compact shift specialization. For a fixed data-dependent multiplier matrix, each block computes the offset from zero and reuses the powered linear matrix for its length. Binary-carry composition retains logarithmically many live summary descriptors; exact integer payloads depend on the result. Constant transfers use binary matrix powering without evaluating each data element in the step, after eager evaluation of all operands. A shape-mismatched seed runs the original semantics until its width is admitted. Small or unprofitable local cases retain ordinary sequential execution. Explicit worker mode summarizes variable as well as fixed matrices in independent contiguous chunks, then composes in original order, preserving global indices and the initial prefix.

The reproducible benchmark `node scripts/benchmark-native-vector-fold.mjs 8192 3` on DE3 Node 22.23.5 used a coupled two-coordinate recurrence and seeded pseudorandom values. All results agreed with an independent serial shift implementation, with output bit lengths 262146 and 262147. The three-run medians were 134.696 ms generated serial, 120.864 ms manual shifts and 22.915 ms synthesized. The latter used 64 blocks, 63 ordered merges and at most six live summary descriptors. Explicit four-worker execution produced the same result in 91.704 ms end to end; the local hosted execution took 17.136 ms, so auto still prefers local execution. A separate constant coupled drift example replaced 131072 source steps by 18 sparse matrix products and returned the exact pair [25770524675,393221]; a single timing was 19.479 ms serial and 0.317 ms synthesized. These are workload-specific observations, not a general speedup or floating-point equivalence claim.

This is an exact integer vector transfer implementation, not a general floating-point tensor scan, nonlinear recurrence compiler or GPU backend. Existing numeric semantics, shape rules and eager evaluation remain unchanged.

### Certified counted iteration

The typed invocation `iterate(step,n,seed,captures...)` has the step signature `(accumulator,index,captures...)`. Count, seed and captures are evaluated eagerly; negative or zero count yields the seed, and each iteration otherwise invokes the step in index order. Steps without a proved recurrence preserve the original execution.

The common `native-recurrence.mjs` kernel normalizes a total integer-ring step into an accumulator plus an index polynomial with capture coefficients. It constructs a discrete antiderivative using Stirling numbers and falling factorials, reduces common integer factors, and independently checks the zero initial value and polynomial finite-difference identity. If the normalized numerator is N and the positive denominator is D, N(0)=0 and N(i+1)-N(i)=D*P(i) prove by induction that the result for nonnegative n is seed+N(n)/D. The proof establishes divisibility without evaluating individual iterations. Immutable identities include capture positions; changed step semantics invalidate dependent extraction and machine receipts. The existing affine collection-fold specialization uses the same recurrence kernel.

Exact interpretation and optimized JavaScript evaluate the closed form using BigInt. Native symbolic verification handles polynomial divisions whose coefficients divide exactly; the SMT backend can reason about other certified exact quotients subject to solver completeness. Scaled machine lowering propagates positive denominators through pure arithmetic and conditionals. For a final exact integer result Q=N/D, write D=2^s*odd. The emitter computes N times the inverse of odd modulo the machine word, then shifts s bits. The independent verifier checks the modular polynomial congruence after multiplication by odd, decodes the actual shift/return sequence and proves the result fits the remaining signed or unsigned bits. No general division instruction or runtime loop is required. Unproved range, comparison or recurrence shapes retain the exact higher-level execution path. General machine loops, partial-step and effectful induction are future development directions.

The reproducible `test/native-recurrence.test.mjs` and `test/native-machine-riscv.test.mjs` cover polynomial degrees zero through three, denominators 2, 3, 4 and 6, negative and empty counts, capture binding revisions, nested accumulation, exact intermediate wraparound and corrupted quotient instructions. Ten entry functions execute 1,280 calls on host x86-64; nine execute 1,152 calls on Cortex-M3 and 1,152 on RV32IM in QEMU. Both optimization modes are exercised against independent arithmetic expectations. A trillion logical iterations of a quadratic additive recurrence evaluate in closed form in the interpreter and generated JavaScript. For the bounded odd-sum kernel the optimized result requires 6/4/8 bytes on x86-64/Thumb/RV32IM, respectively, with 3/2/2 instructions including return. The separate x86-64 wide triangular kernel handles up to one billion logical iterations with four machine instructions. These are structural counts, not comparative timing measurements.

### Canonical affine state transitions

`native-recurrence-state.mjs` extends the same `iterate` invocation to fixed-shape immutable integer vectors and scalar affine transitions. Each component of a total step is normalized in the shared exact polynomial basis over independent old state coordinates, the iteration index and captured integer inputs. Terms linear in a single state coordinate with index-independent coefficients form the sparse transition rows. Terms independent of state may be polynomial in the index and captures. The augmented coordinates 1,i,...,i^d advance by the exact binomial expansion of (i+1)^k. Reconstructing the original monomials verifies every stored row; clock rows are checked against the polynomial kernel as well. Positional identities permit reuse across renamed declarations. Coefficients are evaluated once per invocation, and the generated module retains identical operators once.

For a constant-in-index operator M, the runtime computes M^n applied to the augmented initial state by sparse binary powering, preserving exact BigInt values. For a unit-diagonal operator whose off-diagonal dependency graph is acyclic, the longest path proves a nilpotence bound on M-I. Its finite binomial expansion uses that bound rather than the iteration count. A mismatched initial vector shape takes one exact original step, with the correct index and fallback values, before entering the fixed-shape transition. Nonpositive counts, eager seeds and captures, and unsupported or partial steps retain the original semantics. Both algorithms have costs that also depend on matrix density and integer bit length.

The optional polynomial state certificate constructs a rational polynomial for every augmented coordinate and verifies the exact initial and next-state identities N(0)=D*v0 and N(n+1)=M*N(n), with D positive. The existing scaled expression lowerer transports these identities through pure fixed-shape projections, including nested arithmetic and conditionals. The native symbolic verifier and machine compiler consume the same projected integer expression, reusing the exact quotient and machine-byte validation paths. Machine extraction requires a proved fixed initial shape and a representable scalar result. General cyclic transitions use the exact interpreter and JavaScript powering path; finite nonlinear observable closure extends this representation as described below. Non-closing polynomial maps and general conditional or effectful recurrences retain the exact iterative path.

The reproducible corpus in `examples/native-state-recurrence.gs` and the state/RV32IM tests compares the generated runtime against direct iteration, checks shape changes, capture coefficients and dependency revisions, and verifies actual bytes on all three targets. A trillion logical motion steps use two difference matrix-vector products, a polynomial clock transition uses three, and a cyclic permutation previously used 39 matrix squarings and 13 matrix-vector products; the exact period certificate now reduces that case to a single matrix-vector product. Fibonacci at 100,000 steps uses 16 squarings and six products, with a 69,424-bit exact result coordinate. These are operator counts, not measured latency. The position projection for bounded counts compiles to 17/12/24 bytes on x86-64/Thumb/RV32IM; velocity uses 4/6/12 bytes. Each target executes 512 calls of the four projected functions across both optimization modes, including independent arithmetic expectations and corrupted-byte rejection.

### Finite nonlinear observable closure and operator periods

The affine state extractor remains the compact fast path. For a pure polynomial step that is nonlinear in the state or mixes state and index, the same polynomial kernel constructs the pullback of each original coordinate. Capture-only monomials are coefficients. Dynamic monomials of state and clock become additional observable coordinates, and their pullbacks are processed until the basis closes. Exact reconstruction of each normalized pullback verifies the sparse rows. This gives a finite invariant polynomial space when one is found, not a finite-dimensional representation of every polynomial map. Bounded proof work and degree/width discovery budgets preserve the original execution when closure is not established. Initial lifted coordinates are evaluated from the actual seed and clock, including after the exact first step for an initially mismatched vector shape.

The shared state runtime applies the lifted operator by the existing nilpotence or binary-power path. The polynomial state certificate now verifies all lifted initial coordinates and transition identities before projecting original components into the symbolic and machine compilers. Period discovery handles signed permutations through exact disjoint-cycle lengths and otherwise compares bounded canonical sparse matrix powers over the capture polynomial ring. Equality M^t=M^(t+p) proves reduction of any exponent n>=t to t+(n-t) mod p, independent of seed and capture values. The reduced count is evaluated by the same state runtime. Cyclic and eventually periodic lifted operators are accelerated in exact interpretation and generated JavaScript; machine projection currently uses polynomial state certificates. No sampled orbit or floating-point eigenvalue estimate is accepted as a period proof.

The reproducible nonlinear corpus in `examples/native-nonlinear-recurrence.gs` closes two-coordinate square accumulation in four observables, mixed clock/state multiplication in six, and a three-coordinate nonlinear cascade in seven. A trillion iterations require respectively three, three and five difference matrix-vector products. A parameterized nonlinear involution has period two; a reset transition has transient two and period one. A count of 10^40+1 reduces to one and two remaining steps respectively. The non-closing scalar square-plus-one recurrence retains direct iteration. The eight linear/nonlinear machine projection functions execute 1,024 calls on each of x86-64, Thumb and RV32IM across both compilation modes; 1,536 of these calls exercise the four new nonlinear projections, against independent exact arithmetic expectations. The three-coordinate cascade projects to 49/62/84 bytes on x86-64/Thumb/RV32IM; the integral square-accumulation projection uses 24/12/24 bytes.

An observed DE3 experiment on Node 22.23.5 and an AMD EPYC-Genoa host used 100,000 steps and compared generated JavaScript with optimize:false and optimize:true, excluding compilation. Inputs were energy(100000,[3,7],2) and cascade(100000,[3,7,11]); results were checked equal. After two warmup rounds, the median of seven direct calls was compared with the median per-call time of seven batches of 200 optimized calls. Energy measured 14.801 ms versus 0.004555 ms (about 3,249x), and cascade 22.424 ms versus 0.006764 ms (about 3,315x). These workload-specific measurements include runtime operator setup, and are not general claims for arbitrary nonlinear algorithms or machine code latency.

### Event-directed conditional state transitions

`native-recurrence-event.mjs` specializes the existing pure typed state graph into polynomial transition leaves and canonical integer comparison atoms. Equivalent leaves share operators. At a leaf F, for each guard polynomial g it constructs d=g(F(s,i),i+1)-g(s,i), with captures held fixed, and checks the polynomial identity d(F(s,i),i+1)=d(s,i). Induction establishes g after k repetitions as g+k*d. Exact integer inequality/equality arithmetic determines the first positive k at which an atom changes truth; the minimum of the selected decision-path distances and the remaining count is a certified stable prefix. The original transition is retained when an operator or guard-drift proof is unavailable. A non-closing leaf does not invalidate an independently proved sibling operator.

The interpreter and generated JavaScript use the same event runtime and state operators. Each region uses the actual absolute index, including nonzero clock powers and the actual seed shape. A mismatched shape executes original steps until it enters the fixed-shape state space. For clock-independent deterministic transitions, exact equality of the whole state at two reached indices proves repetition for that orbit; constant-space Brent-style checkpoints permit skipping complete periods. This is not a universal period claim. Repeated unprofitable single steps amortize analysis through growing direct-execution windows, then recheck for useful events. External or effectful steps are not represented by these pure transition certificates.

For clock-only affine guards, the compiler derives the entire ordered static phase schedule, including isolated equality events. For a single comparison with two polynomial leaves, a unit crossing and an invariant destination half-space (or an isolated equality exit) provide symbolic first-crossing lengths; two invariant half-spaces need only an initial decision. The shared polynomial state certificate supports constant or symbolic starting clocks, checking initial and next-state identities for every augmented coordinate. The scaled expression lowerer composes full prefix states with partial phase forms, transports rational coefficients and builds ordinary typed conditional expressions. Symbolic verification and the existing independent machine-byte checker consume this result. Machine projection also depends on the supported guard/range analysis: for example, the runtime supports a capture-dependent downward threshold whose comparison of two input sums is not yet lowered by the machine guard selector.

The corpus in `examples/native-event-recurrence.gs` and tests compare generated and interpreted execution against direct iteration over signed counts, thresholds, captures, nested boolean expressions and varying shapes. The first-change routine is exhaustively compared with direct truth evaluation for 2,450 small integer combinations. A trillion logical saturation, strided threshold, coupled charge and input-dependent clock steps each execute two event regions. The five-region timed example includes a single original equality step. A non-closing unreachable sibling permits one stable region; the autonomous toggle at 10^40+1 steps executes three original steps and skips the remaining 10^40-2 by an exact orbit repeat. Seven projected functions execute 896 actual calls per target (host x86-64, Thumb QEMU and RV32IM QEMU) across both optimization modes with independent arithmetic expectations. The saturated counter uses 31/24/40 bytes on those targets, while the coupled charge projection uses 73/42/76 bytes.

A DE3 Node 22.23.5 AMD EPYC-Genoa experiment with identical outputs compared generated optimize:false and optimize:true execution after warmup, excluding compilation, for 100,000 logical steps. Median of seven direct calls versus seven batches of 200 optimized calls: saturated(100000,35000) 3.946 ms vs 0.011238 ms (351x); timed_full(100000) 4.398 ms vs 0.027504 ms (160x); charge(100000,[0,0],10000) 19.779 ms vs 0.009293 ms (2,128x). An alternating-sign state with an ever-growing accumulator has neither a proved stable guard prefix nor a repeated whole state. Single-call medians were 13.729 ms direct and 15.586 ms event-directed (about 13.5% extra time); adaptive direct windows and one count update per window reduce overhead but do not eliminate this negative case. These are workload-specific observations, not a general machine-speed claim.

### Certified control words and finite block events

`native-recurrence-cycle.mjs` explores short words of the existing reduced decision DAG using exact polynomial composition. It transports every selected path predicate back to the initial state and rejects contradictory canonical predicates. For a composed block B and initial predicate g, exact polynomial normalization can establish truth invariance under B (including positive rescaling or a one-sided even-monomial difference). Otherwise the proof may establish an invariant block drift d=g(B(s))-g(s), with d(B(s))=d(s). Induction then gives g(B^k(s))=g(s)+k*d(s). Each non-invariant predicate supplies the first possible changed truth in units of complete blocks, including equality events. This is a proof over the whole region, not an inference from a sample of executions. Independent optional search budgets leave the previous event or direct execution semantics available.

A block is compiled through the same sparse affine or lifted polynomial operator as a single step, with the clock transition i->i+p for block length p. Exact operator identities share resident kernels. Runtime evaluates entry predicates and block drift distances from the real state, chooses the largest certified span among its candidates and the current single-leaf region, applies the selected operator for complete repetitions and reevaluates conditions for the tail. This can accelerate a word containing a non-closing individual leaf when its composition closes. The older exact whole-state orbit detector still handles autonomous repetitions for which no symbolic control certificate was found.

The scaled lowerer also proves a fixed residue of the input count modulo a certified indefinitely repeating word's length by testing canonical polynomial coefficients in the shared integer basis. With a proved entry predicate assignment and polynomial block form, it substitutes the exact quotient (count-residue)/period and composes the residual prefix through the verified sparse state rows, including non-unipotent one-step leaves and the actual absolute clock. The existing symbolic and machine refinement checker rederive the result from source, including the nonpositive count branch. Arbitrary input residues, changing block boundaries and data-dependent entry predicates remain available to exact interpreted/generated execution; general machine projection of these cases requires further lowering. The toolchain proof fingerprint includes the new certificate module.

The corpus in `examples/native-control-cycle.gs` checks two- and three-phase words, polynomial clock and nonlinear data, positive guard rescaling, initially mismatched shapes and finite block boundaries. A trillion alternating steps need one matrix-vector product, a clock-dependent word needs three, a nonlinear word needs two, and a three-phase rotation needs one product plus one residual step. The composed nonlinear reset case also needs one product despite an individually non-closing branch. A changing accumulator threshold uses two products and at most two original steps for the four tested adjacent thresholds; isolated equality events were checked at counts of 10^40+1 and nonzero initial clocks. Generated and interpreted results match direct iteration for 1,920 deterministic randomized cases. Four fixed-residue scalar projections execute 512 actual calls per target on host x86-64, Cortex-M3 QEMU and RV32IM QEMU across both optimization modes. The odd-count projection uses 27/18/32 bytes respectively, and the three-phase projection uses 17/16/28 bytes. Dependency revisions invalidate previous proofs and corrupt bytes are rejected.

A DE3 Node 22.23.5 AMD EPYC-Genoa measurement for 100,000 logical iterations compares generated optimize:false with optimize:true, with equal outputs, after two warmup rounds and excluding compilation. The median of seven direct calls versus seven batches of 200 optimized calls: cycle_alt(100000,[1,0],1) 14.826 ms vs 0.010073 ms (1,472x); cycle_threshold(100000,[1,0],50001,1) 14.763 ms vs 0.014258 ms (1,035x); cycle_pulse(100000,[1,0],50001) 13.541 ms vs 0.027349 ms (495x); cycle_clock(100000,[1,0],3) 14.303 ms vs 0.006921 ms (2,067x). The prior alternating-state overhead case is now covered by symbolic word composition. A separate changing-boundary workload verifies the adaptive direct path when no certificate is available. These are workload-specific results, not universal speedup factors.

### Arbitrary count residues and complete entry-region coverage

The fixed count congruence path remains the fast path. When the exact count polynomial has integer coefficients after scale reduction, a memoized finite residue partition substitutes each independent input residue into the canonical polynomial modulo the block length. Equal reduced polynomials share decisions. Each residue r selects the exact number of complete blocks (n-r)/p and a verified residual word prefix of length r, with the actual absolute clock. The nonpositive count branch preserves the initial state. Composite periods split into coprime power-of-two and odd factors using the Chinese remainder theorem, avoiding a separate conjunction for each combined class. This reduced the initial six-phase test encoding on x86-64 from 563 to 237 bytes.

The entry predicates of indefinitely valid control words may depend on runtime parameters. Exact polynomial normalization expresses each as a threshold or equality of a primitive integer observation. Ordered threshold cuts partition each observation into cells of constant predicate truth. Cartesian coverage of the observations is conservative even when they are correlated. A complete cover selects a certified block in every cell; incomplete coverage retains the existing exact interpreter/generated execution. No unproved fallback is synthesized. The resulting integer and residue decisions are shared by symbolic and machine refinement. Native proof falls through to the SMT integer-congruence theory when residue reasoning is needed.

Machine residue guards are implemented in the existing target decision graph. For powers of two, membership is an exact mask comparison. For an odd p and signed W-bit input x, set B=2^(W-1), r'=(r+B) mod p and u=inverse(p)*(x+B-r') mod 2^W. The inverse exists; the unsigned condition u <= floor((2^W-1-r')/p) is equivalent to x mod p=r. This follows from the bijection of odd modular multiplication and the unsigned representatives r'+p*k. The independent control-byte decoders check actual operands, constants, instructions, signed bias, unsigned comparison and forward edges. On Thumb an unused ABI argument register supplies the temporary when available; the full-arity path uses an aligned eight-byte private frame, restores both saved arguments before branching and accounts for stack traffic along the verified path. Register-only compilation retains its storage contract. No hardware divide is required by the new guards.

The corpus now covers arbitrary counts with periods 2, 3, 4 and 6, signed input endpoints, polynomial counts in two inputs, varying initial sign, clock-dependent operators and the full four-argument Thumb ABI. The modular-permutation identity is exhaustively compared with direct Euclidean residues for 72,960 signed-byte/class pairs (odd moduli 3 through 31 and powers of two through 16). Thirteen projections execute 1,664 calls on each of host x86-64, Cortex-M3 QEMU and RV32IM QEMU across both compilation modes, 4,992 calls in total, including 3,456 for the nine newly supported projections. Mutation checks reject altered residue guards and dependency revisions invalidate previous receipts. Static range and guard extraction still determine machine applicability; arbitrary finite changing block boundaries and incomplete entry-region covers do not yet have a general machine projection.

On DE3, an independent C timing harness compared direct loops compiled by GCC 14.2.0 -O3 with the actual verified GS x86-64 bytes. Each workload checked equality for 50,000 deterministic varying inputs, then measured seven alternating-order batches of 50,000 calls after warmup. Counts 800..1000: three-phase rotation 426.496 ns direct vs 6.140 ns machine (69.5x), six-phase rotation 374.287 ns vs 8.874 ns (42.2x). Counts 80..100: clock-dependent transition 57.161 ns vs 4.395 ns (13.0x). The verified maximum instruction paths were 21, 23 and 14 respectively. Timings include the common call harness but not compilation. These are measured workloads rather than a general comparison of languages or compilers.

### Dynamic event partitions and exact computed guards

The existing event graph supplies exact polynomial guard drift certificates. A guard whose drift is the same nonzero integer at every leaf has an independent observation clock, even when its polynomial uses state instead of the iteration index. Its value after k transitions is g(0)+k*d. For strict comparisons, integer floor/ceiling determines the cut; an equality is an isolated integer event only when the observation difference is divisible by the stride. Restricting the original decision graph by the moving guard assignments produces shared region kernels and indefinitely valid control words. These symbolic certificates are kept outside serialized execution plans in a weak identity cache, while their canonical hash participates in the recurrence identity.

The scaled lowerer intersects the regions with the actual interval [0,n), preserving every coordinate and the absolute clock. It transports exact quotients by splitting input polynomials into congruence classes using the existing residue partition and common control periods. Each endpoint carries its proven residue; every region length and residual control prefix is then exact on that branch. Nested region splits handle overlapping moving observations without assuming the input order of their cuts. State-valued conditional results are restricted by a shared predicate before composing the next region, so all coordinates retain the same path. Pure leaves and existing polynomial word kernels are reused.

For a single strict state boundary, different leaves may have different capture-only increments. If the actual captures establish that all increments are constant and have the same weak sign, orient the observation h so it increases across the boundary h<0. For a certified pre-boundary word with nonnegative prefix increments and positive total D, q=floor((-h-1)/D) complete words stay strictly before the crossing. The remainder r=(-h-1) mod D determines the first prefix whose accumulated increment is greater than r. The resulting exact crossing length p*q+j selects the terminal region; its monotonicity prevents recrossing. Zero-total words never cross. This covers nonuniform alternating increments without requiring repeated data or sampling a trajectory. Unsupported symbolic capture rates, incomplete region coverage and proof-work exhaustion leave the original exact execution path available.

General polynomial machine comparisons first normalize the exact difference, remove its common positive integer factor and prove its signed ABI-width range. Existing direct input guards and residue guards retain their fast paths. A computed guard uses the ordinary verified arithmetic candidate compiler at full ABI width. An aligned private frame preserves the incoming argument registers; the ordinary byte decoder proves the inline arithmetic prefix, and a distinct comparison boundary and independently decoded frame restore establish the signed branch and the unchanged arguments. On RV32 the comparison materializes a Boolean before restoring the argument registers. All frame extents, branch edges and path stack traffic are checked. The private-frame implementation deliberately reuses the same arithmetic proof semantics rather than a separate evaluator.

The corpus adds nine event projections (including monotone thresholds in both directions, nonunit strides, skipped equality events, a virtual state clock, two overlapping cuts and clock-dependent polynomial data) and two four-argument computed guards. All 864 independent direct-iteration comparisons agree with generated and interpreted execution. The monotone example also checks 10^12 logical steps. Both compilation modes execute 2,112 new calls per target, 6,336 total, on actual x86-64, Cortex-M3 QEMU and RV32IM QEMU. Mutation tests reject damaged computed argument frames; unbounded polynomial guards without a signed range proof remain unlowered. The x86-64 pulse, threshold, descending threshold, strided threshold and dual-cut projections use 85, 1801, 1834, 1745 and 746 bytes, with verified maximum paths of 12, 67, 68, 66 and 23 instructions respectively. The larger projections expose a genuine code-size and frame-traffic optimization opportunity rather than an assumed universal improvement.

An independent C harness on DE3 (AMD EPYC-Genoa, GCC 14.2.0 -O3) checked 50,000 varying inputs per workload, with counts 800..1000 and bounded event parameters. Median of seven alternating-order batches of 50,000 calls after warmup, including the common call harness and excluding compilation: pulse 397.179 ns direct vs 5.221 ns GS (76.1x); increasing threshold 1093.901 vs 12.159 ns (90.0x); descending threshold 1134.518 vs 4.858 ns (233.5x); strided threshold 702.446 vs 12.227 ns (57.4x); dual cut 678.549 vs 8.282 ns (81.9x). These timings describe the tested algorithms and domains. Shared boundary arithmetic, smaller decision graphs, register-preserving computed guards and more general state-dependent rates are natural next refinement directions.

### Shared machine observations and register-preserving control

The verified comparison graph, rather than emitted instruction text, is the input to common observation extraction. A computed predicate is normalized to a primitive polynomial direction P and an integer constant: the exact comparison of a*P+c with zero becomes a threshold on P (or equality when the constant is divisible by a). Negative orientation reverses the strict-comparison outcome using the exact integer boundary. When P has a signed ABI-width range certificate, one arithmetic prefix can publish it in a free incoming-argument register. All subsequent comparisons of that direction use the same value. The unmodified graph, individual observations and bounded joint register-residency layouts remain candidates, not unconditional transformations.

For an odd modulus p, let B=2^(W-1), M=2^W, u=inv(p)*(x+B) mod M. The residue r corresponds to r'=(r+B) mod p; its exact unsigned image is the interval [inv(p)*r' mod M, inv(p)*r' mod M + floor((M-1-r')/p)+1). Odd multiplication is a permutation; the interval for residue zero in the biased domain contains zero, so the other disjoint intervals cannot wrap through zero. The certificate also checks the concrete upper endpoint against M and the inverse identity. Biasing u into the signed coordinate v=u-B makes every class a conjunction of at most two ordinary signed comparisons, all sharing one modular arithmetic observation. The verifier proves the word polynomial modulo M for this explicitly modular coordinate; ordinary exact-integer observations retain the signed range check. Low-bit tests retain their direct cheap encoding.

The existing interval propagation and canonical decision reduction operate again on the rewritten graph, where virtual observation ranges are conservative independent boxes. The transformed decisions select the same original arithmetic leaf. The original leaf-domain and exact result proofs remain in force; no correlation between distinct observations is assumed. Arithmetic leaf candidates are independently checked once per representation and storage contract and retained during the layout search. Repeated guarded arithmetic prefixes are likewise shared within a compilation.

The storage allocator treats all original argument registers and already resident observations as protected, including arguments unused by the current polynomial. An inline arithmetic schedule publishes its result with an explicit final register move; the independent x86-64, Thumb and RV32 byte decoders reject every write to protected registers before that boundary, prove the published polynomial and check the comparison or subsequent graph. Non-hoisted computed guards can use the same stack-free prefix to produce their signed result. If register pressure prevents this, the previous checked private-frame implementation remains available. The verifier reconstructs candidate observation layouts from source and proves actual bytes without relying on the emitter's chosen layout. Source decision counts and the final decision graph counts are distinct; reusedGuardComputations describes eliminated static arithmetic sites, not a guaranteed number of savings on every dynamic path. Authenticated proof-cache admission checks the observation count, prefix extent and static site accounting; a residue interval can add a comparison, so the transformed decision count may exceed the source count within that certified extent.

The independent corpus checks 65,280 odd-modulus signed-byte/class combinations and 4,608 alternative control paths against the original arithmetic leaf. The existing 24 control projections run 3,776 actual calls per target across both optimization modes, 11,328 total on x86-64, Cortex-M3 QEMU and RV32IM QEMU. Mutating a shared prefix or argument-preserving guard is rejected. The four dynamic threshold workloads select two observations and require zero stack bytes, reads and writes on every target. Compared to the previous optimized machine compiler at 5d36179, increasing threshold code shrinks from 1801/1262/1524 bytes to 728/498/668 (x86-64/Thumb/RV32), descending threshold from 1834/1388/1572 to 744/552/672, strided threshold from 1745/1244/1492 to 712/490/664, and reverse threshold from 1765/1262/1512 to 702/498/668. The increasing threshold graph goes from 38 to 26 decision nodes and its maximum x86-64 path from 67 to 38 instructions. Arbitrary three- and six-phase x86-64 projections shrink from 118/237 to 90/156 bytes.

An isolated DE3 comparison compiled the previous optimized version and these changes from the same archived source base. Both emitted versions agreed with independent direct C iteration on 50,000 varying inputs per workload. Median of nine alternating-order batches of 50,000 calls after warmup, excluding compilation: counts 800..1000, increasing threshold 11.245 ns to 8.815 ns (1.276x), descending threshold 13.204 to 10.503 (1.257x), strided threshold 11.168 to 9.711 (1.150x), reverse threshold 12.835 to 11.047 (1.162x), three-phase 6.614 to 6.531 (1.013x), six-phase 8.903 to 8.238 (1.081x). Counts -10..20, the four threshold workloads improved by 1.342x, 1.194x, 1.295x and 1.208x. Single cold compilation measurements in the same harness were respectively 176/185, 92/71, 83/68, 75/77, 7/11 and 16/19 ms (previous/new); layout search does not uniformly improve compilation latency. These results are workload-specific, and smaller code and a shorter maximum path are not substitutes for actual timing.

A remaining opportunity is cross-leaf arithmetic residency and path-sensitive placement of observations, rather than computing every selected observation at entry. The current transformation needs an available argument register for a persistent observation; targets with all such registers occupied still use the existing individual-guard paths.

### Cross-leaf polynomial residency and dominating publication

Shared machine observations now also participate in the terminal arithmetic expressions. Candidate discovery uses canonical polynomial terms: proportional intersections of distinct leaves, common monomial divisors and repeated scaled terms, including expressions with different source spellings. Proposals are evaluated against distinct leaves; occurrence counts alone do not establish utility. The bounded reducer divides by the relation P-z in graded lexicographic orders on original variables, retaining integer coefficient remainders and treating synthetic observations as lower-order variables. It retains the original leaf identity and checks exact polynomial substitution before scheduling. For example, the existing observation 3*n-2*c can replace part of the numerator 609*n-400*c. Nonlinear monomial factors and canonical expanded squares use the same mechanism.

A leaf-only observation may be a wrapped machine-word polynomial rather than an exact signed integer. This is sufficient for pure ring arithmetic: substitution in a leaf word of width dividing the ABI width preserves congruence, including exact rational finalization. The independent byte verifier expands the *decoded* result through the published observation bindings and checks the original numerator polynomial modulo the selected word. The original leaf range and exact quotient result proof remain unchanged. An observation used in a signed guard must still have its independent exact signed range proof; modular residue observations retain their separately verified interval semantics.

The compiler calculates immediate dominators in the forward decision DAG by joining predecessor dominators. The common dominator of all possible uses provides an alternative publication site. Multiple observations can have different sites; all reserved argument/observation slots are protected during a publication, and entry placement remains an alternative if a deferred schedule is not profitable or does not fit. The machine decoder independently propagates definite initialization along verified forward edges, intersects initialization at joins, checks each publication exactly once in the static graph, and rejects reads or branch comparisons using unpublished observations. It does not rely on the optimizer's liveness map. Arithmetic leaves may overwrite registers at return, and the actual observation uses in decoded leaf results are recorded. Unused leaf-only publications are not selected. The current allocation reserves persistent observation slots rather than recoloring them after their last use.

Selection now distinguishes static block cost from the cost of an executed path. The default latency objective compares maximum weighted path cost before static cost, with the shorter structural path as an additional tie-break. This preserves the logarithmic path guarantee in the 256-leaf threshold regression. The explicit size objective prioritizes machine bytes among the available verified candidates, preserving the existing register-first storage search. Both profiles use the same proof system and cache admission. A size-saving candidate is not assumed to be a latency improvement. The CLI and firmware compiler expose the same objective.

Five additional source projections cover shared products, expanded versus factored squares, mixed-degree factors, wrapped observations with guarded result range, and observations shared between comparisons and results. The full control corpus executes 5,216 actual calls per target (15,648 total), including 4,320 calls for the five new projections in baseline, latency and size modes. The test suite checks 1,440 independent source comparisons and 23,424 alternative threshold graph paths, authenticated repeat compilation, corrupted bytes, and deferred publications. In the size profile the five new x86-64 projections reduce unoptimized sizes 122/196/97/155/409 to 69/70/64/92/64 bytes; Thumb 64/102/50/90/154 to 46/50/40/66/50 and RV32 116/176/92/148/352 to 84/88/72/108/88. The Thumb mixed-degree factor has an equal-sized faster alternative without the publication; the selection correctly keeps it. The latency profile selects deferred square sharing and shared guard/result arithmetic on all three targets, while it rejects some size-only product/factor candidates.

Compared with the previous optimized compiler at 5b3605d, the four dynamic threshold x86-64 projections shrink from 728/744/712/702 to 639/653/633/622 bytes, with maximum instruction paths 38/39/38/41 to 37/38/36/39. Six terminal leaves in each reuse a published value. All remain stack-free. Shared square and bridge shrink from 107/95 to 70/64 bytes, with path bounds 15/14 to 12/12. In an isolated same-source comparison on DE3, each workload checked 50,000 deterministic inputs against independent direct C execution, then measured nine alternating-order warmed batches of 50,000 calls. For counts 800..1000, threshold 10.803 to 10.662 ns (1.013x), descending 10.958 to 11.300 ns (0.970x), stride 10.693 to 10.150 ns (1.053x), reverse 11.422 to 11.734 ns (0.973x). Counts -10..20 gave ratios 0.997x, 1.042x, 0.994x and 0.999x. Square 4.742 to 4.771 ns (0.994x), bridge 2.716 to 2.384 ns (1.139x). Small timing changes may be within measurement variation; fewer instructions do not prove faster execution. The isolated cold compilation measurements for the four thresholds were 143/62/58/61 ms before and 296/211/157/135 ms after. Expanded verified search increases compile cost; lifecycle-aware retention, measured candidate selection and further register lifetime optimization remain opportunities.

### Measured machine selection and executable feedback

Machine tuning uses the existing compiler extraction, not a second code generator. In one candidate search, the selected latency incumbent and up to five other distinct byte sequences are nominated by the existing latency, static, size and shortest-path costs. Each nominee passes the same independent machine byte verifier before execution. The experimental nomination pass has a bounded verification allowance. The existing local evolution journal stores a discriminated machine timing receipt alongside ordinary arithmetic timing records; the arithmetic economics index continues to consume only its own receipt type. The journal's immutable lookup snapshots, shared CPU permits, workspace admission and local experiment coalescing are reused.

The exact timing identity binds the positional lowered body, required predicates, exact recurrence scale, deterministic input distribution, rewrite set, host CPU/runtime and relevant compiler source fingerprints. Argument and function renamings and unrelated program functions do not change that identity. Changing the contract, target or explicit selection policy does. A receipt retains one winning executable artifact, its measured alternatives' compact metadata, and no temporary harness or losing executable bytes. Even if the incumbent is retained, its verified artifact can avoid a later extraction search. Hardware-local measurements are excluded from portable evolution bundles and catalogs.

The transition harness executes native x86-64 machine bytes via a temporary GCC-linked C driver. It compares every candidate against exact lowered integer-polynomial/control semantics on two deterministic admitted input corpora of 256 cases each, including domain edges. The exact reference uses the independently proved lowered recurrence rather than executing a potentially enormous original loop. Each corpus has nine rotated, alternating-order warmed timing batches. Both must clear the common paired upper-quartile ratio improvement threshold of five percent. The selector ranks by the worse of the two median paired ratios; if the gain is not confirmed, it retains the original incumbent. The common call/iteration overhead remains in the measurement, and the synthetic ABI-box distribution is not a claim about production traffic. GCC is a transitional measurement driver, not the GS compiler or a proof authority. Cross-target execution timing is not inferred from host or emulator instruction counts.

Feedback is advisory: the exact context and receipt schema must match, the retained bytes must have their recorded hash, and the independent verifier must check those actual bytes against the current source function and ABI. The authenticated proof memo can reuse an exact previously accepted proof. A receipt cannot inject an unverified instruction sequence even if its artifact hash is recomputed. Ordinary compilation with a pinned feedback lookup never benchmarks automatically. The optional expected-call report computes conservative execution savings from the pooled baseline lower quartile and the worse of the two upper ratios, and compares them with the actual full elapsed tuning cost; zero forecast calls defer a new experiment. It is a workload-local estimate, not an execution-time or budget guarantee. Compilation reuse is a separate additional benefit.

In the DE3 test corpus a first single-corpus exploration showed promising speedups, which motivated the stricter confirmation pass. A subsequent two-corpus run selected a shared guard/result variant with median paired ratios 0.8079 and 0.9133, upper ratios 0.8211 and 0.9189, changing 64 to 169 bytes. Another two-corpus run retained all six measured incumbents. This variation is explicitly retained as negative evidence rather than asserting general execution gains. With the proof cache available equally to both paths, median of seven alternating-order warmed compilation measurements on that latter run (ms, normal extraction -> receipt restoration): threshold 111.073 -> 1.485 (74.80x), descending 110.838 -> 1.001 (110.71x), weighted 77.884 -> 0.966 (80.63x), square 14.670 -> 0.644 (22.79x), bridge 15.451 -> 0.606 (25.49x), product 3.390 -> 0.595 (5.69x). Full tuning took 336–886 ms in the tested runs; the local serialized receipts occupied about 2.9–4.1 KB each, excluding the existing journal and proof memo overhead. This measures search elimination even when timing does not establish a better executable.

Tests cover paired confirmation algebra, exact positional context, all independently verified nominees, local receipt reopening and coalescing, changed contracts and explicit profiles, tampered bytes with recomputed hashes, exclusion from portable catalogs, actual lowered event execution and fresh-process CLI replay with a proof-cache hit. Related-family measured scheduling recipes, production input distributions, hardware-specific cross-target measurement and compilation/execution portfolio economics are natural follow-on refinements.

### Canonical machine computation families and measured transfer

Machine feedback distinguishes exact semantic identity from cost-family identity. The exact key uses positional required predicates, the admitted ABI box, target, recurrence scale and canonical integer polynomial terms. For conditional computations it hashes the pruned decision DAG bottom-up from actual guard keys and exact arithmetic leaves, independent of construction identifiers. Algebraically different spellings of a normalized computation can therefore restore one measured artifact. The independent machine verifier still checks the actual restored bytes against the current source and ABI; a key match does not replace a proof.

The cost-family key preserves the same contract, domain, recurrence scale, and actual comparison conditions, but abstracts arithmetic coefficients by sign and machine encoding class: zero, unit, power-of-two exponent, directly available LEA scale, and immediate width. Distinct computations may share this family without sharing an exact artifact. Candidate schedule footprints include word representation, scheduling and immediate policy, code length, operation and path costs, register and memory usage, and conditional layout structure with observation placement and leaf schedules. These features are conservative performance leads, not a statement that two machine implementations execute at equal speed.

The arithmetic and machine timing indexes use one replaceable family projection of the existing local evolution journal. A comparison is indexed by environment, cost family and incumbent/alternative schedule footprints. Multiple measurements of the same context replace its previous observations; across rule snapshots the same computation counts once, with the least favorable confirmation ratio. Retention rebuilds both projections from the retained journal. Legacy machine receipts remain readable and lack family guidance.

A new tuning experiment extracts the current static candidates, preserves the independently verified incumbent, and nominates distinct executable variants using the existing selection policies. Prior evidence can narrow the optional measurement search after corroboration from two distinct computations: a robust related gain supplies a leading candidate, or sufficient comparison coverage supplies the most promising remaining lead. A separate exploration candidate is retained. Uncorroborated or unrelated evidence leaves the ordinary search in place. The compiler checks that the proposed shortlist is drawn from its actual nominees, independently verifies every nominated byte sequence, and falls back to the ordinary bounded experiment if a guided candidate fails. The selected executable is determined by fresh paired measurements on both admitted input corpora, not by the related receipts. Explicit fresh timing bypasses family guidance. A guided receipt records the original nomination count, actual measured count, distinct supporting computations and receipt identities.

In a DE3 experiment two initial measurements trained each of two distinct families: expanded square with a varying additive constant and conditional square/offset computations with fixed guards and varying constants. Three unseen computations per family were compared against full nomination with no guidance, alternating the order of the two experiments. In all six comparisons the guided run measured three variants instead of six, and both approaches retained the static incumbent. Full/guided elapsed times (ms) for the polynomial family were 502.48/318.09, 411.55/226.77, 500.01/313.60; for the conditional family 532.69/330.82, 562.52/308.23, 509.34/353.47. Median elapsed reduction was 37.3% and 37.9%, respectively. These timings include candidate extraction, proof, harness compilation and measurement; guidance does not yet eliminate the underlying static candidate extraction. The evidence establishes reduced optimization work in these related families, not a universal guarantee of identical chosen code or lower execution latency.

Regression tests cover algebraic identity for scalar and conditional forms, separate family/semantic identities, changed contracts and guards, duplicate and replaced observations, contradictory single-lead evidence, old receipt compatibility, actual journal reopening and guided measurements, fresh full exploration, and independent validation of restored and newly measured machine artifacts. Cross-family cost generalization and lifecycle allocation across more heterogeneous workloads remain open refinements.

### Measured construction recipes and independent replay

Machine timing receipts optionally retain compact construction recipes for their measured schedules, not the losing executable byte sequences. A recipe describes word representation, storage mode, source extraction root ordinal and method, immediate policy, and named dependency-ordering policy. Conditional recipes additionally identify a shared-observation choice and publication placement, the per-leaf arithmetic strategies and observation use, and preserved or framed guard strategies. The same arithmetic emitter, graph optimizer and storage allocator reconstruct new operands from the current source. No training expression or instruction stream is copied into a different computation. Named schedule reconstruction avoids reranking the alternative orderings. The original root discovery and common-observation mining can still be needed to identify a recipe's source choices.

The common timing journal indexes recipes by the environment and existing cost-family identity. At least two distinct independently searched computations must agree on the incumbent construction. The replay plan retains this reference, a corroborated alternative and a separate exploration alternative. Repeated measurements or rule snapshots of one computation do not count as new independent training; conflicting incumbent recipes prevent transfer, and common alternatives retain the least favorable comparison. Replayed construction receipts do not themselves amplify independent construction support. Legacy receipts remain readable without recipes. Fresh timing performs ordinary search.

Each replayed candidate is generated from the new admitted function, checked against its recorded cost/layout footprint, and independently decoded and proved by the existing machine verifier. Repeated or invalid recipes, unavailable roots or changed footprint return to the normal bounded search. Replay is an experimental construction choice for the measured default host latency policy; it does not replace explicit word, scheduling, storage or size policies. The two actual input corpora still determine the measured selection. Its reconstructed reference is the prior family strategy, not a new exhaustive static optimum; fresh full search can discover a previously unseen better strategy. The ordinary exact-artifact restoration path remains unchanged.

The independent verifier now iterates source-derived control-layout alternatives lazily in the same canonical order. It stops at the first verified refinement rather than allocating the entire unused suffix. It does not trust a learned layout hint, emitter liveness information or a timing receipt as a proof. Construction counters report attempted arithmetic emissions and encoded control layouts, not every symbolic operation performed by the verifier or root extraction.

On DE3 two full-search measurements per family trained expanded squares with varying constants and conditional squares with fixed guards and varying constants. Three unseen computations in each family were evaluated with full search, the prior family-guided measurement shortlist, and direct recipe reconstruction. The nine alternating-order warmed compilation timings per variant include independent byte verification, with no authenticated proof-cache shortcut and no timing harness execution. Median elapsed times over the three cases (ms, full / guided / recipe) were 2.0992 / 2.0387 / 0.7108 for scalar polynomials and 24.8893 / 22.3040 / 4.5172 for conditionals. Each scalar trial attempted 24 / 24 / 3 arithmetic emissions; each conditional trial 354 / 354 / 16 and 18 / 18 / 3 encoded layouts. The three variants selected identical executable bytes for every held-out computation. These are 2.95x and 5.51x median construction speedups versus full search, not runtime speedups.

Separate actual two-corpus timing experiments also retained identical selected code for the six held-out computations. End-to-end tuning time remained noisy: for the conditional family the observed medians were 597.71 / 341.97 / 397.32 ms, respectively, including driver compilation and native measurements. Thus the deterministic reduction in construction work does not imply a uniform wall-clock tuning improvement over the previous guided search. Conditional serialized receipt bodies occupied about 6.04 KB for six measured recipes and 4.08 KB for three, excluding the existing journal overhead. Tests independently exercise new operands, corrupted or stale recipe policies, mismatched footprints, duplicate candidates, explicit baseline selection, conflicting evidence, journal reopening, and full exploration on request. Current evidence is local x86-64; target-neutral policy reconstruction is not yet a measured cross-device transfer result.

### Exact arithmetic subgraph transport across machine functions

Machine feedback indexes independently verified local arithmetic constructions: ordinary return leaves, rewritten leaves using shared observations, preserved-register publications and framed guards. The key uses the exact positional integer polynomial, quotient scale, word representation, target ABI, output and reserved registers, storage and scheduling policies, objective and rewrite identity. It excludes the enclosing function name and control path. Equal arithmetic in different control families can therefore share an optimization. The new domain, observation substitutions, register preservation and decoded result still pass the normal local and whole-machine verifiers.

A discovering receipt retains compact fragment policies and selected pure arithmetic roots in one shared expression DAG with positional arguments. Identical nodes within the receipt share graph storage. Reinstantiation binds current arguments and invokes the named scheduler directly, bypassing extraction-root search and alternative schedules. Roots relying on learned research rules retain their construction policy to preserve rule provenance. Failed or incompatible reconstruction falls back to normal selection. Fresh experiments discover independently; replayed fragments are not copied into later receipts. The existing local timing journal, retention rebuild and immutable feedback snapshot own persistence. Disagreeing fragment policies disable replay of that key. Compiler-version/environment and ABI changes do not inherit the old cost choice. Whole-function recipe corroboration continues to require independent construction searches rather than partially replayed local choices.

Fragment replay is proved construction reuse, not a proof of global optimality. Different source spellings may expose cheaper unsearched constructions. The control-layout search still compares its ordinary layout candidates. Scalar measurement experiments retain their alternative search; ordinary scalar compilation can restore a prior local construction. The exact mathematical proof never relies on timing. Canonical polynomial identities and rebound graphs are memoized within a compilation across representations and layouts.

On DE3, three distinct training functions retained 9/19/14 new policies in shared graphs of 17/22/27 nodes; additional serialized fragment data occupied 2363/4352/3657 bytes. The third already reused 14 prior optimized roots. Four held-out functions from different whole-function cost families compiled with and without the pinned fragment lookup and produced identical selected bytes. Median of nine alternating-order warmed compilation trials (ms, ordinary / graph reuse): four-leaf composition 18.0021 / 13.4013, rearranged control flow 13.3719 / 7.3681, computed condition 18.6297 / 14.0380, expanded scalar square 0.9674 / 0.4241. Emission attempts fell from 288/258/384/24 to 115/92/230/2; direct optimized-root reuse counts were 25/26/26/2. These timings include independent byte checks, exclude the timing harness, and measure construction rather than runtime speed. The first series before memoization included a small slowdown on the computed condition. Actual host measurement of the new control function checked both 256-input corpora. Tests cover journal reopening, renamed operands, algebraic equivalence, tampered valid arithmetic graphs, malformed references, conflicting snapshots and incompatible objectives. Host timing receipts remain local; no measured cross-device transfer is asserted.

### Graph-native arithmetic extraction and register scheduling

Arithmetic extraction counts the expanded baseline by dynamic programming over the shared source graph. The cost and operation counts are exact integers; reports preserve a numeric field for small counts and an additional decimal exact field when JavaScript's safe integer range is exceeded. Lowering memoizes each source vertex in its actual substitution environment. This allows the same polynomial normalization and proof-directed candidates to reach machine instruction selection even when the logical occurrence tree is too large to materialize. It does not merge independently bound calls.

Both word backends use `native-machine-schedule.mjs` after selecting immediate operands and addressing forms. ABI inputs start live, intermediate uses determine last-use release, and alternative topological orders are evaluated before register allocation. The alternatives include heavy-child-first, last-use/critical-path scheduling, and bounded exact minimization of peak live values for small graphs near the available register capacity. The model permits reusing a last-use operand; target-specific destructive instruction constraints are handled by the real allocator. The original order is retained as a candidate. The selected bytes must independently refine the source polynomial on the admitted ABI domain. `scheduling:"source"` isolates the earlier traversal policy for comparison. The exact small-graph search is an optimum of the abstract pressure model, not a proof of globally optimal instruction selection or register allocation.

The reproducible experiment `node scripts/benchmark-native-machine.mjs 1000000 7 --graph-depth=80` compiles a graph with 4,835,703,278,458,516,698,824,704 logical arithmetic operations (calculated occurrences, not allocated instructions). The exact polynomial is the first input. Graph-native extraction emits 4 bytes and two x86-64 instructions. The fixed-width unoptimized backend emitted 739 bytes and 247 instructions; the pre-change optimized backend had emitted 735 bytes and 245 instructions because occurrence traversal exhausted the extraction work budget. Both current variants were assembled, independently decoded, and checked on 256 inputs including signed 64-bit endpoints. Seven one-million-call CPU-thread timing rounds produced medians of 1.71 ns versus 30.82 ns per call, including harness overhead. This is a deliberately redundant graph, not a general language-speed claim.

`node scripts/benchmark-native-machine.mjs --schedule-cases=180` compares source-order and automatic scheduling on a deterministic corpus of 180 functions per target, with identical algebraic and instruction-selection alternatives. The x86-64 backend verified 180 instead of 177 functions and ARM Thumb verified 145 instead of 123. No source-supported function was lost and no selected static instruction cost increased. For mutually supported functions, x86 code totaled 7,387 versus 7,445 bytes and Thumb 2,210 versus 2,354 bytes. Two x86 variants traded larger encoding for lower estimated instruction cost. Peak allocated registers decreased on 37 x86 and 18 Thumb functions. The additional search increased measured aggregate compilation time from 205 to 476 ms on x86 and 108 to 284 ms on Thumb in this run. ARM timing here is compilation timing, not hardware execution timing. Thirty-five ARM functions remained unsupported by register-only scheduling in this workload (see the unified storage experiment below). The small-graph scheduling model is also tested against independent exhaustive topological enumeration, and a formerly unsupported Thumb kernel is independently verified.

### Unified physical storage and memory-value provenance

`native-machine-storage.mjs` assigns live SSA values to registers and private frame slots for x86-64, ARMv7-M and RV32IM. The selected operation graph determines actual ordered operand uses. It prefers a resident value; on register pressure it can recreate a constant, keep an existing immutable RAM copy, or evict a value with a distant next use. Dying values release their slots for later values, and a reloaded unchanged value retains its valid backing copy. The stack frame is sized after allocation, aligned to the target ABI and released before returning. Register-only candidates are searched first; the RAM/rematerialization fallback is searched if none verifies. `storage:"registers"` isolates the register-only baseline. The target-specific emitters encode actual SP-relative instructions; the shared `createMachineStackState` semantics independently tracks initialization, access bounds and balanced SP adjustments as the verifiers decode bytes. A host call using stack storage assumes a mapped, exclusive, writable aligned frame below entry SP. On the board the linker verifies the required frame against the reserved RAM layout.

`node scripts/benchmark-native-machine.mjs --storage-cases` repeats the 180-function ARM scheduling corpus and tests an additional 240 deeper x86 functions. With identical algebra and scheduling candidates, ARM verified 180/180 instead of 145/180, including 35 private-stack kernels, with at most 16 bytes of frame and three live slots. The x86 corpus verified 232/240 instead of 108/240: 118 additional private-stack kernels and six additional rematerialization-only kernels. Maximum x86 frame was 80 bytes. Eight x86 cases exhausted the polynomial proof work budget rather than failing register allocation. Summed across selected kernels, the allocator emitted 59 stack writes/63 stack reads on ARM and 342 writes/520 reads on x86; slot reuse avoided one and 23 additional word slots respectively. Previously successful register-only byte sequences remain identical. These are synthetic corpus results, not guarantees for arbitrary code, physical ARM timing or globally optimal allocation.

The memory-map module also provides an ordered byte-addressed memory value-flow pass. It tracks the origin of each known byte in explicitly exclusive RAM. A whole read can be forwarded only when its complete byte sequence matches one retained value; overlapping writes, unknown barriers and volatile accesses invalidate knowledge conservatively. Writes and device operations retain their order. The firmware wrapper consumes this plan to keep the result already in R0 instead of loading the identical just-stored word. The independent reset decoder recognizes both the original STR/LDR form and the STR/direct-register form, derives the actual result writes and forwarded-read counts, and verifies the complete UART protocol and kernel stack demand. The allocated result region remains observable in RAM; no result stores are eliminated.

The additional execution tests independently check 3,000 generated mixed-width memory operations, reject invalid/undefined stack accesses and malformed SP restoration, execute a spilled x86 kernel on the CPU for all 729 combinations of three input values over six arguments, and run 2,835 calls across all 35 newly supported ARM kernels in QEMU. Both ARM firmware variants preserve every result write and the same UART output. The direct-register variant has zero result reloads instead of 2,835, reducing image size from 88,096 to 82,426 bytes. Kernel spill traffic is unchanged. This is elimination of actual load instructions and a verified image-size observation; it is not a physical-board latency or energy measurement.

### Freestanding Linux executable

The source-owned `src/selfhost/elf.gs` defines ELF field widths and values,
the x86-64 entry operation sequence, argument-register loads, system-call
transfer loops and exit blocks. Its generated seed participates in the same
bootstrap fixed point as the parser, type rules and storage kernels. The
reference linker packs the fields and resolves relative slots; it does not call
an external assembler or linker.

`native-machine-linux-domain.mjs` derives an independent scalar admission
function from the original typed preconditions, without replacing them by the
conservative machine range box. The admission function itself has no input
preconditions and must pass ordinary machine verification. The entry protocol
reloads the original argument words after admission, calls the independently
verified computation and returns its complete signed result. Partial read/write
counts advance a private aligned stack buffer; EINTR retries, EOF or returned
I/O failure exits without continuing into the computation, and a rejected
precondition exits before executing it. The protocol consumes the required
stdin prefix; it does not require EOF after that prefix.

`native-machine-linux-verify.mjs` independently decodes the ELF header,
RX segment, non-executable stack declaration, actual instruction bytes,
relative branches and kernel extents without importing the generated ELF
templates. Both admission and computation bytes are checked by the canonical
machine verifier against their source semantics. The manifest is derived from
the actual file. The runtime depends on the Linux x86-64 process ABI and its
read/write/exit syscalls, not on Node, Python or libc. The checked protocol does
not establish Linux kernel correctness or signal delivery behavior.

The test corpus executes all supported register-argument arities, signed
64-bit boundaries, non-box conditions, fragmented input and an actual
self-hosted compiler type rule. It rejects altered entry paths, segment
permissions and kernel semantics; two independent CLI builds with an empty
PATH reproduce the same bytes. MCP exports use the accepted or pending
semantic revision without publishing it. This is native deployment and a
step toward self-hosting, not yet a host-independent build of the full compiler.

### Standalone dynamic regions and lexical execution

The ELF container and relocation linker are shared across scalar and region
entries. `selfhost/elf-record.gs` owns the dynamic entry instruction
templates. The process reads a compact length/scalar header, derives
disjoint 32-bit region coordinates before allocation, maps anonymous
read/write memory through Linux, streams the payload, calls the record
machine ABI and writes the admitted result. Zero-length regions have zero
logical extent. Header overflow, failed preconditions, unrepresentable
stores, allocation failures and incomplete transfers have explicit exit
paths. The record backend supports u8/u16/s32/u32 storage and maps the
existing immutable GS collection semantics onto owned regions. Text
`text_len` and `text_at` project to exact UTF-16 code-unit access, including
unpaired surrogates; arbitrary text construction and variable-length
collection results remain separate work.

The public native-linux and semantic MCP export routes select this backend
from the entry signature. The independently implemented entry decoder
checks the actual header, allocation protocol, transfer loops, guard and
kernel relocations. Record-body validation currently replays the canonical
typed record lowering and compares exact bytes. It is not an independent
symbolic machine equivalence proof. The manifest records that distinction.

The lexical trace in `selfhost/lexical.gs` reuses lexical_start, lexical_span
and lexical_follow, emits one mark per UTF-16 unit and an EOF sentinel, and
retains a fixed-size caller-owned output region. Its prefix is meaningful
when the region is shorter and its unneeded tail is preserved. The hosted
lexer and trace decoder share token materialization and quoted JSON
decoding. The standalone trace is exercised against every self-host GS
source and malformed and generated text. It does not yet replace the
hosted parser. Fixed-length recurrence proofs now recognize the structural
shape of total indexed updates even when the payload includes calls; the
proof checks call safety separately and does not grant an execution
optimization.

### Native expression continuation graph

`selfhost/parser-graph.gs` consumes a packed token buffer rather than
reimplementing operator spelling or precedence. The eight-word token header
is followed by seven-word records: kind, prefix/follow/right binding, chain
flag and original UTF-16 start/end. `pg_tokens` compacts the
`lexical_trace_units` output into this representation with one traversal.
The adapter serializes the existing `native-syntax.mjs` grammar into a
small indexed punctuation table; no independent precedence table is
maintained.

The `pg_parse` entry executes bounded explicit continuations over a
caller-owned workspace. The eight-word graph header is followed by
ten-word frames and five-word node records. Node identities are one-based
and reference only earlier nodes. Calls use linked argument records;
ordered comparisons reuse the exact intermediate operand in both
relations. Group continuations return their child without allocating a
node. The worst-case workspace is 23+20n signed 32-bit words for n
non-EOF tokens, and the counted transition budget is 8(n+1).
The native entry stops on completion or a reported error. This is a
linear-space physical projection rather than a new source-language limit.

`native-parser-graph.mjs` decodes the source spans and graph records into
ordinary structured expressions; the existing validator remains the
authority for types, signatures, contracts and canonical identities.
Lexical definitions, inline steps and declaration inference remain in the
reference parser. The linked self-host module `frontend.gs` combines
the existing lexical and parser declarations through the canonical
bootstrap registry. Its token recurrence retains just the preceding
lexical mark in the token header and invokes the shared token
transition directly. It does not allocate a trace array.

The integrated Linux ELF embeds the canonical punctuation table and
calls the two record-machine entries in a single anonymous arena.
The exact integer algebra derives affine region coordinates from the
source capacity functions. For a source with n UTF-16 units the
reserved byte extent is 112n+12952, subject to the existing unsigned
record address domain. The parser receives the actual token count;
anonymous mapping does not initialize unused pages in userspace.
The output emits the live token prefix, graph header and live node
records, or a compact diagnostic. It never copies parser frames to
the output stream. No intermediate processes, files or transfers
are necessary. Independent entry decoding checks the actual machine
instructions, bounds, calls and embedded grammar; the canonical
record lowering is replayed for kernel correspondence. This is a
functional native expression frontend, not yet a standalone compiler
for complete GS declarations.

Length construction proofs now compose through nested total calls,
fixed-size iteration/fold and equal-length conditional branches, without
asserting payload equality or changing execution optimizations. Tests
exercise the native pipeline on the live self-host function bodies,
original source spans, invalid continuations, shared relations, deep
groups and long operator sequences, and compare the reconstructed typed
expression with the canonical reference compiler.

### Native module inventory, symbols and type dependencies

The module frontend uses the same token representation and shared arena
as the expression frontend. `module-index.gs` scans complete declaration
headers and retains half-open token spans for parameter types, return
types, requires/ensures clauses and bodies. Parenthesis depth and the
contextual operand frontier distinguish structural types and lexical
bindings from declaration separators. The index is a framing projection,
not independent admission of every source grammar feature. The existing
expression continuation kernel accepts a zero-copy token window with
relative node coordinates and absolute source spans.

`symbols.gs` interns identifier code units in a sparse prefix trie.
Each prefix has at most the lexer alphabet's 64 possible children;
symbol identity is an exact trie-node identity, not a probabilistic
hash. The same arena then builds a direct symbol-to-declaration table
and reports duplicate function names. Module mode executes four record
entries in one process and emits the live declaration records, token
symbol IDs and lookup diagnostic, without emitting trie scratch space.
Its source-derived arena upper bound is 132n+13040 bytes.

`type-graph.gs` links the existing primitive type laws from `types.gs`.
Four-word constraint records refer to one-based operand identities.
An explicit DFS evaluates each dependency once, rejects active cycles
and checks operand/result compatibility. The adapter uses native symbol
IDs to resolve source declarations and parameter names, and canonical
iteration signature rules to construct constraints. Forward references,
primitive result inference and exact constructive result equations can
be checked without guessing a result type. The current adapter uses the
hosted expression-window seed and does not replace structural typing,
lexical closure conversion or the full proof/validation pass. The
native type solver is directly executable through the existing record
ABI. Neither source-level type compatibility nor record-byte replay is
a general proof of program correctness.

### GS-owned native x86 DAG emission and image assembly

The canonical arithmetic DAG projects to fixed eleven-word rows: an
operation, two operand identities and the eight exact little-endian
literal bytes. The `x86-codegen.gs` emitter scans last uses once,
allocates caller-saved registers, and reuses private stack slots through
an intrusive free list. RAX and R10 are transient operands. The
high-water mark determines the aligned frame, whose prologue is filled
after the body. Node, storage and instruction coordinates share one
owned region. Scalar snapshots cross each owned-state transition
explicitly; previous mutable versions are not retained.

The hosted bootstrap seed and the freestanding record-machine emitter
share these GS declarations. In native execution the generator reads
only graph records, not zero-filled scratch memory, and emits only the
live byte stream. The general region protocol supports zero-owned input
and checked s32-to-byte output projection; the entry decoder checks
both the extent and every byte before any output transfer. Compaction
is forward and in-place, so it never overwrites a future source word.

For ELF construction the existing GS-owned scalar wrapper linker
provides a prefix with all relative targets resolved to an adjacent
computation. The GS native image builder emits that prefix immediately
before its generated body and fills the actual PT_LOAD sizes without
copying the computation. The same independent scalar/ELF verifier
checks the final bytes and exact result domain.

`x86-control.gs` uses the same arithmetic kernel over windows of a
shared input DAG. Its eight-word records encode the canonical reduced
decision graph, not an independent language. One arena retains
locations and reusable arithmetic scratch while native blocks are
laid out backwards: all forward destinations are already known when
the shortest branch encoding is selected. Signed comparisons select
one-, four- or eight-byte immediates. Computed guards save and restore
the original ABI arguments, and exact quotient tails and masked/odd
residue guards use the existing mathematical reduction identities.
Each emitted block is checked by the independent control verifier;
admission kernels use the same native emission route. The reference
compiler still derives and proves source-level decision and recurrence
relations, and collection lowering remains a separate physical path.

### Direct native source-to-scalar compilation

The compiler mode of the existing native frontend links twelve entries:
token production, module inventory, symbol interning, declaration
lookup, reachable-template inventory, declaration selection,
expression-window parsing, scalar template lowering, template collection,
specialization initialization, specialization continuation and native
machine emission. The module inventory remains live while one parser
window and one temporary scalar template are reused for each demanded
declaration. The projection uses exact token-symbol identities for
argument reuse, and constructs
integer literals by byte-wise decimal accumulation modulo the machine
word. Original integer semantics and representability remain the
independent machine verifier's responsibility. The source compiler
returns a candidate byte stream, not a proof or a complete admitted ELF.

The affine arena is derived from the linked GS capacity laws. All
twelve entries share original source units and disjoint writable
regions. No intermediate serialization or host parser occurs during
native compilation. The final code view is compacted in place through
the existing checked record protocol. The selected declaration may
use a direct constructive result equation instead of an explicit
scalar body. Direct source emission accepts helper bodies with
requirements as candidates; their execution domain is established by
the independent verifier. Local named products, tagged alternatives
and finite typed sequences participate in source specialization. Fixed
structured register arguments and selected fixed result coordinates use
the direct source ABI below. Variable-shaped region ABI emission and
full contract-driven synthesis still use the canonical reference frontend.

The source-owned linker keeps each reachable scalar declaration as one
template with positional formal parameters. A reverse demand pass erases
unused rows before discovering dependencies. Explicit continuation frames
instantiate the templates, restore their local maps on return, and detect
active dependency cycles. The shared interner uses exact application
keys (callee and argument row identities) and exact machine row keys;
a bounded hash only chooses a chain. Identical keys reuse the same row.
The reserved virtual machine arena follows the existing scalar machine
row extent; pages are touched by live work. The independent machine
verification boundary re-derives total call substitution from the
original typed program on all scalar targets. Its proof identity includes
the reachable helper implementations, so changing a helper invalidates
a cached result even when the caller's source hash is unchanged.

When structural totality is insufficient, scalar machine composition
constructs a call-safety obligation from the reachable original bodies
and requirements, independently of their declared postconditions.
The native certificate checker establishes the obligation before a
private residual entry specializes those calls. The entry requirements
are preserved; dependency identities and the checked obligation enter
the machine proof identity. Both ordinary and self-host scalar
emission use this same admission boundary.

Fixed product and tagged-sum coordinates are shared by packed records,
the wide integer arena and scalar extraction. The existing structural
projection supplies a field or active payload directly from its
expression graph. Finite local sequence construction, concatenation,
selection and replacement retain immutable views; length and element
observations materialize only the required scalar decisions. Identical
uniform views compose into one interval and one value, even if the
logical collection is much larger than available memory. Tests compare
small views with the reference semantics and execute a 2^40-element
uniform view as a scalar machine kernel using the native-v1 DAG.
These are coordinate substitutions over already admitted pure values;
the ordinary independent machine decoder checks their physical output.

The source-owned specialization graph retains finite local typed
sequences as immutable rows in its existing exact interner. Literal
argument links form a sequence spine with no fixed literal arity.
An explicit generic element type is a compile-time operand, not a
runtime cell. The type link is erased; integers and seq(int,...) lower
to the same value spine. Booleans, records, choices and nested sequences
use the same element selection and update continuations.
Concatenation, replacement and conditional views preserve their input
identities. Length is a scalar graph reference; uniformity is established
by exact element identities. Extent addition uses checked signed literal
byte arithmetic, leaving overflowing arithmetic as a candidate expression.
An element observation traverses only the requested view through explicit
continuations. Its view, index and fallback identities share the same
application memo table as named functions. Repeated views transform the
index once; uniform views require only an interval observation. Structural
rows never become executable rows unless a scalar coordinate is demanded.
The freestanding compiler can specialize typed sequence arguments and
results of internal helpers, while its public raw scalar kernel ABI stays
unchanged. For large repeated sequences, the independent source
verification path consumes the canonical native-v1 DAG.

Sequence equality is another memoized pair observation. A common
identity discharges the comparison immediately. Aligned concatenations
compare their corresponding children, uniform views compare length
and element identity, and conditional views reuse the existing branch
continuation. A sequence carries a sample element identity and a
saturated finite upper extent for unaligned positional comparisons.
The independently projected source uses exact integer extents and
the same mathematical equality criterion. For unaligned views not
handled by these reductions, work depends on the finite extent and
the available compilation workspace.

Point replacements retain their immutable origins. Two update chains
with the same origin have equal length and cannot differ outside
their union of changed indices. The equality continuation walks only
those chains and uses the common indexed demand memo for both values.
The independent projection uses a deduplicated set of update-index
expressions. Out-of-bounds indices return the same fallback on both
sides, so they cannot manufacture a difference. The tests compare
two repeated nonuniform record blocks containing 2^41 logical cells
each, and sparse updates over 2^40 cells, without materializing the
sequences. Machine refinement checks every admitted candidate.

Named argument labels remain exact source-token coordinates in the
parser graph. Qualified local field paths resolve against the existing
symbol trie and lexical bindings. The linker constructs named products
as compressed persistent binary radix maps over those exact symbol
identities; branch geometry and children determine identity regardless
of insertion order. Duplicate labels are diagnosed. The product nodes,
sequence views, active tagged payloads and scalar expressions all use
the same row interner. A conditional product or variant is observed at
its selected field or case, not flattened into an array. Equality
traverses distinct pairs of product subtrees and active alternatives,
reusing the memoized results; equal identities need no traversal.
An explicit structural demand continuation protocol serves element,
field, equality and variant-case operations using the same frame and
application cache geometry. Constant Boolean decisions reuse their
selected row directly. The independent host projection keeps variable-
shaped product and alternative fields as demand views, while fixed
physical layouts retain their existing canonical coordinates.

Match introduces a source-coordinate binder before each arm and an
explicit arm-closing continuation. The binder references the same
subject and exact case symbol. Its lexical table entry is restored when
the arm closes. A reverse demand pass distinguishes a control-only arm
guard from a demanded payload and erases body edges of directly known
absent tags before collecting named dependencies. During specialization
a known false guard skips the arm's template interval. Otherwise the
shared demand protocol returns a payload only from matching alternatives;
absence is internal, not a synthetic value of an unrelated type. At a
conditional join an available payload is borrowed on the path where
that arm cannot execute. The resulting value is selected by the exact
tag predicate. The original typed frontend establishes exhaustiveness,
branch type compatibility and call admission; machine refinement
checks the emitted candidate against that source meaning.

The signature projection walks each fixed type token range into a
temporary ordered tree of members and alternatives, using exact symbol
identities and the canonical code-unit name ordering. A depth-first
walk constructs the same ordinary formal, product and variant template
rows already accepted by the linker. A Boolean is a predicate over a
word lane; a choice carries a tag and its canonically ordered payload
coordinates. Inactive payload values are ignored. The physical word
count, rather than the logical parameter count, determines register
admission. The independent verifier derives the fixed coordinates
from the original typed declaration and checks tag and Boolean domains.
The ELF entry enforces these along with the source requirements.

A dynamic read-only source ABI uses the same signature projection
with two physical word lanes for each top-level integer collection
or UTF-16 text: an immutable region base and its actual element count.
An i64 collection or u16 text view carries the original pointer and
length identities; length is an ordinary scalar demand. The same
persistent sequence views support local concatenation, point updates
and conditional indexed observations over the borrowed region.
A machine-region read row contains pointer, count, index and fallback
references. The native emitter retains all four locations until the
operation completes. It compares the index and nonnegative count
as unsigned words, branches around the memory read when out of range,
and otherwise reads the correctly scaled i64 or u16 element. No
external memory write is generated.

The independent decoder accepts the exact bounded read control unit
and verifies its actual branch destinations, private scratch loads
and element addressing. The pointer and count must be the declared
pair, not arithmetic-derived addresses. Pointers are excluded from
the mathematical scalar space. Each matching region/index observation
is represented by an abstract immutable memory value, with an exact
polynomial or structural identity and the element type's domain.
The fallback is a separate conditional result. The independently
projected source graph uses the same observation semantics; the
existing scalar polynomial, control and portable certificate
checkers establish equality over the abstract values. Exact range
obligations for every machine index and comparison are checked,
including inactive arithmetic paths. The caller supplies readable
immutable extents and satisfies the original source preconditions;
this raw register ABI does not itself allocate or own external
regions.

The autonomous Linux source backend is a projection of the existing
region entry protocol, not a second IO runtime. It retains actual
element counts and byte offsets in the shared record vector, using
each region's own element width. After the cumulative extent check
and one mapping, the source payload is read directly into its final
extent. At invocation the register lanes are loaded in logical
declaration order, with arena-relative offsets resolved to pointers.
The GS byte fragments generate the lane loads; the independent
entry decoder reconstructs them from the source type layout.

The source's original requirements become a separate total integer
guard. The native source compiler emits its bytes from the original
requirement spans; canonical typed guard identity is independently
established before linking. The guard's proof does not assume the
requirements it is intended to establish. At verification, the
decoder discovers both kernel boundaries from checked call targets,
then proves each actual body by bounded-region refinement. It does
not replay or compare against a preferred machine emission. The
standard executable compiler and checker select this projection with
`selfhost` or `regionOptions.backend = "source"`. Typed IR export
uses the existing lossless source renderer and checks the round-trip
semantic hash before native compilation.

Collection-valued source entries use a logical result demand
projection rather than a variable-size return register. The typed
result graph determines two scalar functions, length and element at
a cursor. Original preconditions are preserved in both, and the
entry checks the independently compiled admission guard before
output. The native compiler emits both candidates; the decoder
derives their source graphs and checks the actual call boundaries.

The wire result begins with a u64-le element count, followed by
i64-le or u16-le cells. A direct identity of an input region retains
its original pointer/count pair and transfers the original bytes.
An ordered concatenation of immutable input regions uses the same
bulk transfer primitive once per span, in source order. Exact total
helper composition can expose repeated or nested concatenations;
empty spans contribute no bytes. The decoder reconstructs the ordered
source span list and checks each pointer/count pair, while the
independent length proof establishes the result count. This path
does not emit an element kernel or reserve an output page, and can
therefore use all six incoming register lanes. Longer shared graphs
retain the general bounded-page path instead of expanding an
unbounded machine instruction list.

An immutable borrowed view is an ordered list of source-region
coordinates. Whole-region concatenation and dynamic span transfer
share the same constructive decomposition. For a slice, clamp both
endpoints to the logical parent extent before subtracting each span's
prefix. Intersect with that span's extent; the resulting absolute
start is the original start plus the clipped relative start, and the
count is the nonnegative difference of clipped endpoints. Conditional
selection uses zero-length inactive spans, or selects the coordinates
directly when both branches share a single source region. These laws
compose across nested slices, repeated regions, and helper calls.
The compiler emits independently verified scalar coordinate demands
and the GS-owned entry templates check each unsigned start against
its original count and each length against the remaining extent.
The sum must agree with the independently verified result length
before the header is written. Payload transfer uses the checked
original pointer plus the scaled start. No element kernel or output
page is needed; the physical frame keeps only the span coordinates.
The wire format is unchanged and earlier element-stream executables
remain independently verifiable.

A DE3 experiment selected 3,145,728 UTF-16 units (6 MiB) from two
regions totaling 8 MiB. Seven alternating measurements after two
warmups gave 34.65 ms for direct spans and 57.96 ms for the element
stream, including launch and pipe I/O; SHA-256 matched all output.
The images were 1,988 and 1,538 bytes respectively. The extra
coordinate code trades executable size for avoiding per-cell work.
This is a workload-specific result, not a general speed guarantee.

Other results use one 4096-byte stack page. The checked loop starts
with zero cursor and occupied bytes, demands exactly one element
while cursor is below count, writes one complete cell, and flushes
only a full page or the final occupied prefix. The next cursor is
loaded as an extra native register lane. No physical result array
or second mapping is needed; scalar-only constructors omit the
input mapping entirely.

Text concatenation and conditional selection use the same typed
immutable sequence views. A text slice clamps both source endpoints,
derives a nonnegative length and translates only bounded indices.
The independent projection propagates exact BigInt intervals through
the shared control graph, intersecting branch results with direct
comparison facts. This avoids expanding the decision DAG merely to
prove a clamp fits a signed machine word; the existing control and
certificate proof remains available for other cases.

Local nested records, generic sequences and tagged alternatives can
contain text and integer collection regions. Their value type admission
is shared rather than duplicated in each constructor. Empty text uses
the same typed empty-view operation as an empty sequence. Source
result demands retain the authored body and lexical arm syntax when
available and independently check the resulting typed identity.
The canonical graph route also handles lowered match expressions
with empty text defaults. The independent verifier retains literal
text as a UTF-16 string with lazy coordinate demand, not a copied
array of symbol expressions.

On DE3 an exact comparison of two equivalent result computations
over 1,048,576 signed 64-bit elements (8 MiB) used seven measured
process executions per path after two warmups, with alternating
order and SHA-256 comparison of complete output. Ordered transfers
had a 37.4 ms median versus 43.8 ms for the element stream; image
sizes were 788 and 1,180 bytes, respectively. This experiment
includes process launch and pipe I/O; it is not a general compiler
or application throughput estimate.

Dynamic nested external structures and general iteration-valued
results remain subsequent physical projections.

The observation compiler adds one result-coordinate ordinal to the
source input header. It uses the same signature tree, appends a demand
path to the result row, and selects a scalar, Boolean or active-case
coordinate. Default payload views make inactive observations exactly
zero. The ordinary reverse reachability pass and structural demand
memo then omit unused result coordinates. The independent machine
proof identity includes the selected output coordinate, so a candidate
for one coordinate cannot borrow a proof for another. The existing ELF
wrapper remains a single-word result transport; whole structured
results and dynamically sized input/output regions remain separate
physical projections.

Scalar refinement normalizes integer equality to its exact two-threshold
partition when comparing independent decision layouts. If the conservative
decision hull still leaves nonzero differences, the existing portable
native contract verifier checks an exact equality certificate under the
source requirements and physical ABI bounds. No unknown or failed
certificate establishes refinement.

The scalar projection now accepts pure boolean comparisons, logical
operations and conditional values inside arithmetic and lexical let
bindings. Binding links refer to the same interned identifier and
previous value row; closing a scope restores only its changed entries.
The selected root need not be the final row. A single backwards pass
marks reachable operands and their last consumers, so an unused binding
has no machine instructions or private stack traffic.

The existing native x86 allocator emits normalized boolean values and
conditional moves for this straight-line pure scalar graph. This is a
second physical layout of the same semantic operations, not a second
language or runtime. The independent decoder reconstructs flags,
zero-extension, boolean operations and conditional moves from bytes.
It establishes signed operand fit before interpreting comparisons, then
uses the shared exact decision/polynomial algebra to prove that source
minus machine result is zero modulo the word on every admitted leaf.
The original exact output range completes the refinement proof.
Comparisons whose exact operand range cannot be established are not
certified by this physical path; the canonical decision backend remains
available for alternative lowering.

### Freestanding ARM and physical effects

The ARMv7-M backend consumes the same canonical polynomial candidates and word-operation graph as the x86 backend. It directly emits 16- and 32-bit Thumb instructions using the AAPCS32 caller-saved register subset. An independent decoder reconstructs the arithmetic of actual instruction halfwords and feeds the common modular-equivalence and exact-range proof. Target identity is part of the proof-cache key and verifier fingerprint; x86 proofs do not authorize ARM bytes.

`native-machine-memory.mjs` describes physical address spaces, aligned regions, access permissions, and volatile memory-mapped register identities. The first board adapter is MPS2 AN385. `native-machine-firmware.mjs` constructs the raw vector table, reset code, stack layout, linked scalar kernels and UART routine without an assembler/linker. Admitted invocation arguments are materialized at reset, actual computed words are stored in RAM, and their retained register values (or explicit reloads in the reference variant) reach the UART routine, which reads transmit status and writes their four bytes in order. The image sleeps when done. Optional semihosting exit is a separate explicit QEMU test mode.

`native-machine-firmware-verify.mjs` independently decodes the linked reset protocol, validates the vectors, constants, call relocations, result addresses, RAM/MMIO access permissions and widths, volatile UART poll/write sequence, and complete kernel-byte coverage. It derives the manifest from the actual image rather than trusting the emitter's log. The proof assumes the declared board memory map and instruction semantics; device readiness, asynchronous hardware behavior, arbitrary firmware control flow and physical-board electrical behavior are not established by it.

The reproducible test `node --test test/native-machine-thumb.test.mjs` compares nine original scalar kernels against unoptimized ARM lowering (reports static code bytes and instructions), checks corruption and ABI/target isolation, and runs 1,312 admitted calls across 41 original and independently generated functions plus 288 baseline calls in QEMU. A separate test boots the ordinary non-semihosting image. All expected words come from the exact GS interpreter. The comparisons are not hardware cycle benchmarks or a comparison with an ARM C compiler.

### Physical memory effect graph

The physical source frontend and `gs-code/native-physical-v1` JSON declarations share the native lexer, typed expression parser, validation and canonical expression interner. Explicit `word32` parameters and values use modular 32-bit ring arithmetic, distinct from exact mathematical `int`. Immutable load/let bindings are alpha-normalized; cell aliases are resolved by physical address and must agree about ownership. The graph derives SSA value dependencies, per-address memory versions and a single ordered observable effect chain. Its identity binds the typed computation and declared physical memory map, independently of local binding and alias names.

Exclusive aligned words have arbitrary initial values and observable final values. Their intermediate stores and reads are not externally observable under the declared exclusive ownership obligation. Observable words (including MMIO) produce an ordered trace of each read and write; each observable read is independently supplied by the environment. The source optimizer forwards known exclusive values, eliminates overwritten stores and prunes unused private reads and SSA values. It does not merge observable events. The proof compares return words, all final exclusive words and the complete observable trace for arbitrary input words using the shared modular polynomial basis.

The physical backend uses a single target-independent graph construction, ordered effect traversal, arithmetic candidate planner and register/private-stack storage allocator for ARMv7-M Thumb, x86-64 SysV and RISC-V RV32IM ILP32. The instruction adapters reuse the scalar emitters: the x86 adapter is now extracted into `native-machine-x86.mjs`. Each target reserves a caller-saved address-base register; its address materialization is distinct from word arithmetic. The compiler evaluates canonical and optimized memory plans, arithmetic variants and stack-free/spilling allocations under target-specific static costs. Independent decoder extensions reconstruct actual addresses and word effects and compare them to the same semantic observation. Scalar verification continues to exclude non-stack physical accesses. Target-specific code placement checks frame alignment and disjointness, including the x86 return-address slot. The proof assumes exclusive cells are not concurrently modified or observed, any private stack satisfies the ABI, and the hardware implements the declared instruction and memory semantics with appropriate device ordering. It establishes ordered decoded accesses, not asynchronous visibility or memory-fence guarantees.

In the example update kernel, actual Thumb bytes fell from 104 to 78, instructions from 30 to 23, and explicit physical accesses from 14 (7 loads, 7 stores) to 8 (3 loads, 5 stores); all five observable events remained. There were no stack spills in either version. `node --test test/native-physical.test.mjs` checks 256 seeded arbitrary word inputs against independently calculated results, malformed plans and mutated machine bytes, and 256 QEMU kernel invocations across baseline/optimized versions of two programs (including a register-pressure case with a private frame). The QEMU wrapper initializes actual RAM, executes the kernel, and reads back result and final RAM words via UART; ordered UART device writes are also compared. These are static counts and emulator execution checks, not physical latency or energy measurements.

The same canonical update graph has identical semantic and memory-map hashes across the supported targets. In x86-64, baseline/optimized code is 108/86 bytes and 26/19 instructions; the same 14-to-8 explicit accesses and all five observable events are independently proved. The word width is still 32 bits, separate from the address width. Custom declared maps up to the memory model's exact safe-integer address range are accepted on x86-64; Thumb and RV32IM accept maps within 32 bits. The CLI uses `--target x86_64-sysv`, `--target armv7m-thumb` or `--target riscv32-ilp32` and `--memory map.json` (a JSON declaration of addressBits, regions and registers) for compile/check/emit, and accepts `--memory` for IR and reference execution. The physical MCP session accepts the same map at startup and the target in compile/check/place calls. Existing default Thumb commands retain their meaning.

The actual x86 CPU test in `test/native-physical.test.mjs` assembles and extracts the compiler's bytes and executes 1,024 calls of baseline/optimized versions of two programs, checking return values, final RAM and the final simulated device word against the interpreter. The test maps its own anonymous data/device-proxy pages at 4,295,098,368 and 4,295,229,440, above 4 GiB. The six-argument high-pressure kernel uses a 32-byte private frame. All ordered observable events are checked by independent symbolic decoding; the proxy memory test is not an actual device bus trace. The tests also reject changed address constants, cross-target verification and overlapping code/stack/return-address placement.

### Bounded indexed memory

The `gs-code/native-physical-v2` model extends the same physical graph and source parser with word-array extents, overlapping views of a declared mapping, and parameters `i:index(N)` admitting 0 through N-1. The original v1 identity and commands remain compatible. Canonical spans are merged by physical address and ownership; conflicting ownership is detected, and placement considers whole spans. Source indices are exact affine expressions over admitted parameter words. The shared integer polynomial basis derives coefficients, and exact interval arithmetic establishes bounds before modular lowering. Alias classification uses canonical equality, interval separation, the range of the difference, and an integer gcd divisibility test. Unknown relations remain may-alias.

One memory SSA optimizer handles fixed and dynamic addresses. It forwards a known value only when intervening writes cannot change its address, and removes a previous store only when a later store definitely covers it without an intervening needed read. Observable operations retain their ordered occurrences. The indexed proof represents arbitrary initial memory as symbolic Select atoms and read-over-write conditionals, canonicalizing provably identical addresses and commuting independent writes. It compares the complete final write transformation, return word and ordered external trace; treating distinct symbolic atoms as independent is a conservative proof procedure. It does not allocate a symbolic value per array element. An independent Z3 array oracle tests the representative transformation and a counterexample to incorrect forwarding.

The machine graph represents dynamic address arithmetic as ordinary value dependencies. ARM uses register-base Thumb word accesses; x86-64 uses the address-size override to interpret the computed address as a zero-extended 32-bit word. Independent decoders reconstruct actual modular address expressions and recover source-proved provenance. Private stack slots remain distinct, and the placement API checks complete declared spans for overlap. The callable ABI assumes the stated index bounds and the exclusive ownership and memory-ordering obligations; host reference execution enforces the index admission. The v2 concrete reference state is sparse: provide initial words that are read, rather than materializing the entire array.

The indexed example with possibly equal indices, disjoint interleaved addresses, overlapping views and two observable reads reduces explicit memory operations from 9 to 7. ARM code is 130/110 bytes and 45/38 instructions; x86-64 code is 115/76 bytes and 32/21 instructions (baseline/optimized). The ARM frame is 16 bytes in both variants. A separate 16-word versus 1,000,000-word comparison emits 22 bytes in either case, with one symbolic initial-memory atom and two compared output observations. These are static measurements of the specified programs, not latency measurements. The regression exercises 512 concrete index/word cases, 256 indexed ARM calls in QEMU and 512 native x86 calls, including equal indices, unequal indices, wraparound words and boundary indices. It compares actual RAM and untouched guard words. Tests also reject corrupted addresses and unproved source bounds.

The implemented indexed model uses fixed mapped bases, affine runtime offsets and aligned 32-bit words. The v3 local object model extends it with verified placement in a caller-owned region.

### Verified object lifetimes and shared storage

Logical local objects have fixed word capacities and half-open lifetimes derived from their first and last actual accesses. Local reads require a prior definite initialization of the same canonical object-relative address. An arena declaration supplies a bounded, nonexecutable RAM region disjoint from external cells. The compiler separates logical identity from physical layout, chooses a reusable or separate placement, and rederives access bounds, initialization and lifetime disjointness in an independent placement check. Final scratch contents are not part of the observable state. The existing symbolic memory proof and machine-byte decoders then validate the concrete addresses, return word, external RAM and ordered observable effects. Only the required arena prefix is reserved.

The common `native-storage-lifetime.mjs` allocator supports alignment, free-range coalescing, tail extension and checked releases; the planner compares first-fit and best-fit candidates, independently verifies simultaneously live ranges, and reports separate bytes, peak live bytes and required bytes. Tensor SIMD placement uses the same allocator. Register-spill allocation remains specialized. The proof scales with object/effect counts, not the number of words in an object. A placement is not claimed globally optimal when it exceeds the live-byte lower bound.

For `examples/native-physical-lifetime.gs`, separate placement requires 8,192 bytes and reuse 4,096 bytes, matching the live-byte lower bound. At identical optimized word semantics the ARM code sizes are 80/46 bytes (28/15 instructions), x86-64 57/43 bytes (16/13 instructions), and RV32IM 68/56 bytes (17/14 instructions). The two layouts share one semantic hash and have distinct layout hashes. Both layouts execute 256 ARM, 512 native x86-64 and 256 RV32IM calls in total, with independent expected words. The native x86 fixture makes memory beyond the certified extent inaccessible. These are static size/count measurements, not timing or energy results.

This is a nonescaping local storage model with compile-time extents and straight-line effects. General pointer-valued loads, escaping heap objects, runtime-variable allocation sizes, mixed-width overlapping accesses, concurrent lifetimes, interrupts, effectful control flow and memory ordering remain future work.

### Verified effect scheduling

The common `native-effect-schedule.mjs` kernel operates on exact resource identities and ordered read/write sets. State transaction planning and physical invocation planning share it. For an ordered batch, the planner tracks the latest conflicting reader/writer wave for each resource. It achieves the minimum dependency depth for equal-duration unit tasks with unbounded workers under these conflict constraints, without enumerating all pairs. The independent verifier validates coverage and every read-after-write, write-after-read and write-after-write ordering obligation using the proposed wave assignment. Read/read pairs may run together.

Physical batch admission evaluates source-proved affine addresses at concrete input words and independently decodes the actual target bytes to collect their accesses. It uses the union of source and machine effects, so elimination, private scratch reuse and extra admitted machine accesses cannot invalidate the schedule. A shared ordered observable resource preserves external event order. Certificates bind the semantic identity, memory map, placement, machine bytes, concrete invocations and schedule. Results retain their input call identities. The reference backend checks initial word obligations and explicit observable read values, then evaluates the certified order.

The same resource graph derives independent conflict components by joining the users of each resource that has a writer. A separate check validates that no conflict crosses components and that each component preserves input order. Independent components can share worker lanes without inter-wave barriers. The hosted x86-64 runner balances components or uses wave barriers, selecting between them using estimated unit slots. Auto dispatch selects serial execution for small estimated instruction counts; this threshold is a heuristic, not a universal performance result. Generated test/execution drivers link only independently verified kernel bytes, map anonymous pages with non-replacing fixed mappings in a child process, use private OS worker stacks and an OpenMP worker team, and clean temporary compilation files. Actual native execution is for ordinary RAM effects; observable device effects retain explicit reference semantics. The current batch uses concrete invocations of a single canonical physical function with aligned word accesses; symbolic cross-kernel dispatch, general atomics, interrupt interactions, asynchronous devices and GPU/NPU execution remain development work.

The counter example uses 512 calls to 32 independent word addresses with 16 updates per address. The source-ordered batch yields 16 waves of width 32 or 32 independent ordered components. Both schedules and the serial dispatch execute identical native results and final RAM; the component dispatch needs only one team completion rather than 16 wave phases. The tests compare against an independently calculated pairwise dependency depth and the serial interpreter, reject deliberately invalid schedules, exercise conflicting local scratch invocations and check actual worker counts. For these extremely short kernels native threading overhead exceeds computation cost on the tested host, so automatic dispatch remains serial; no throughput or speedup claim follows from the dependency-depth result.

### RISC-V target and common ABI metadata

`native-machine-targets.mjs` is the shared target description for register arguments and results, register ownership, code alignment, address width, stack alignment and frame capacity, and assembly rendering. Proof-cache receipt validation, physical placement and MCP discovery consume the same metadata rather than maintaining separate target lists. The RISC-V target `riscv32-ilp32` implements the little-endian RV32IM integer subset with the ILP32 calling convention. See the [ratified ISA](https://docs.riscv.org/reference/isa/unpriv/rv32.html) and [RISC-V ELF psABI](https://riscv-non-isa.github.io/riscv-elf-psabi-doc/). Integer word operations and stack accesses use actual ADD, SUB, MUL, ADDI, SLLI, LUI, LW, SW and the terminal JALR return. The emitter consumes the same canonical arithmetic DAG, schedule candidates and storage allocator as other targets. Independent byte decoding reconstructs modular expressions and private-stack contents; physical decoding also proves effective addresses and the complete semantic observation. The direct SP-relative frame form currently supports up to 2,032 aligned bytes. The raw kernel has no managed runtime. Indexed kernels assume their declared admitted index bounds.

For the fixed update example, RV32IM baseline/optimized code is 104/76 bytes and 26/19 instructions; explicit memory operations fall from 14 to 8, with the same five observable events. For the indexed example, RV32IM baseline/optimized code is 120/96 bytes and 30/24 instructions, with 9/7 explicit accesses and both observable reads preserved. Both versions are independently checked against the same semantic identity as the ARM and x86 versions. `node --test test/native-machine-riscv.test.mjs` also runs 1,032 scalar calls (32 seeded generated kernels plus representation and calling-convention boundaries) and 768 physical calls in QEMU's RV32 Linux user-mode emulator. The test-only ELF fixture checks returned words, stack restoration, preserved registers, alias and disjoint paths, untouched guard words, and final simulated device words. A high-pressure eight-argument kernel with 24 distinct data loads uses an 80-byte private frame. Symbolic verification checks the entire observable instruction trace; the emulator's mapped proxy pages are not a real peripheral bus. No physical RISC-V timing or hardware energy comparison is claimed.

### Native tensor computation

The tensor frontend in `src/native-tensor.mjs` uses the existing GS lexer, canonical expression DAG encoder and semantic hashing. A tensor value is a row-major f32 array with inferred static shape; scalar inputs have shape `()`. Named aliases are graph references, not repeated computation. Equivalent shorthand and expanded Attention graphs share the same semantic hash. The frontend includes broadcast elementwise arithmetic, ReLU, reductions, matrix multiplication, transpose, Softmax, RMSNorm and causal mask. `attention(q,k,v,scale)` and `causal_attention(q,k,v,scale,offset)` lower to those same operations. A scalar offset represents the difference between absolute query and key positions.

The numeric contract specifies ordered binary32 operations, round-to-nearest, separate multiplication and addition, and host exponential rounded at its specified primitive boundary. RMSNorm uses a positive finite scalar epsilon. Exceptional values are represented explicitly in JSON; ordinary Softmax retains NaN semantics for all-masked or nonfinite rows. Concrete comparisons preserve signed zero and treat NaNs as equivalent. Cross-platform transcendental bit identity and a universal proof of floating-point refinement have not been established.

Demand selects output roots and traverses only reachable nodes. Reference execution materializes the graph, while last-use analysis transfers compatible owned buffers without modifying caller-owned values. The compiler recognizes the unobserved matrix-multiply/scale/mask/Softmax/matrix-multiply subgraph, substitutes a row-streaming schedule, and skips masked dot products. Exported or shared intermediates remain available. The original and optimized graphs retain a single semantic identity. A static buffer-cost simulation uses the same liveness and transfer rules as the executor; automatic selection chooses streaming only when both estimated peak live bytes and allocation do not regress relative to materialized execution with buffer reuse. Explicit streaming is available for experiments. Costs measure owned tensor buffers, not process RSS, JS heap, serialization, allocator overhead or hardware energy.

The CLI and MCP tensor mode expose description, concrete execution and baseline comparison with shared community research discovery. Reproduce the experiment with `node scripts/benchmark-native-tensor-attention.mjs 512 32 5 93871`. The initial DE3 x86-64 Node.js 22 experiment on causal attention with 512 positions and width 32 matched all 16,384 output values. Materialized, reused and adaptive logical peak buffers were 2,097,156, 1,179,648 and 264,200 bytes respectively; allocation decreased from 4,521,992 to 264,200 bytes and scalar products from 16,777,216 to 12,591,104. The original five-sample warmed run measured 29.74 ms versus 24.63 ms median; timing is host/load dependent and is not a comparison against optimized external BLAS or FlashAttention. Independent scalar oracle, exceptional-value, graph-sharing, demand and cost-accounting tests validate the implemented fragment.

The hardware backend is separate from the semantic identity and logical schedule. The optional Linux x86-64 N-API backend builds with `node scripts/build-native-tensor-cpu.mjs`, caches one artifact in the ignored dependency cache, checks the source/flag identity and CPU floating-point environment, and dispatches ordered scalar, AVX2 or AVX-512 matrix and causal-attention row kernels. Independent output columns occupy vector lanes; score products are accumulated in the original order. Compilation disables FMA contraction and fast-math. Kernels operate directly on executor-owned f32 views, with boundary checks for shape and overlapping outputs. The portable WebAssembly SIMD backend emits executable vector kernels and uses a static aligned arena derived from the same ownership/liveness schedule. Explicit `--backend js|wasm-simd|cpu-scalar|cpu-avx2|cpu-avx512|auto` and matching MCP parameters select implementations; baseline comparison always uses JS. The automatic x86 dispatch uses CPU features and conservative work-size heuristics, not measured optimal placement for every workload. Missing native builds do not prevent reference execution.

The initial x86-64 benchmark `node scripts/benchmark-native-tensor-cpu.mjs 256 64 7` used identical graph and streaming schedule across CPU backends. Median JS/native-scalar/AVX2/AVX-512 attention times were 14.68/5.27/3.82/3.14 ms; matmul times were 12.22/5.03/4.97/3.95 ms. All values matched the reference under the f32 contract, including tested exceptional and subnormal cases. This is a same-host CPU wall-time experiment, not a comparison against BLAS, GPU libraries, or a universal floating-point proof. Logical buffer accounting is unchanged by zero-copy x86 kernels; physical WASM arena reservation is reported separately.

#### Compact weight representations and empirical precision selection

A weight binding can carry an immutable, content-addressed `gs-code/native-packed-weights-v1` payload instead of a dense array. FP16 and BF16 store round-to-nearest-even 16-bit words; symmetric INT8/INT4 use signed codes, one FP32 scale per contiguous group, and canonical nibble padding. INT4 packs two codes per byte. The portable wire form identifies the shape, format, group size, payload and scales; importing validates their identity and finite decoded values. Conversion measures changed elements, signed-zero changes, maximum absolute error, RMSE and relative L2 error against the original FP32 weights. Imported bytes alone do not claim to retain calibration evidence about unavailable originals.

The graph's typed FP32 mathematical contract is unchanged. Packing is an explicit approximate conversion of binding values, not an algebraically equivalent rewrite. For each demanded plan the compiler identifies packed inputs used exclusively as the right operand of non-fused matrix multiplication and omits their dense allocation from both the logical cost estimate and WASM arena. Portable JS and native scalar/AVX2/AVX-512 packed kernels decode a scalar or bounded tile at a time; the output reduction uses the same ordered FP32 multiply/add contract. Other uses materialize the decoded tensor once. Shared immutable handles have one resident storage charge. `metrics.packedWeights` reports storage bytes including scales, direct/materialized inputs, matmul calls and a conservative working set consisting of resident packed bytes plus peak owned FP32 buffers. It excludes caller dense arrays, JSON, host allocator overhead and process RSS.

`gs_tensor_pack` and `native-tensor-pack` create an explicit packed binding. `gs_tensor_calibrate` and `native-tensor-calibrate` evaluate candidate formats/group sizes using caller-supplied cases and output budgets. The calibration compares original FP32 with independently materialized decoded weights, checks direct execution equality separately, and applies the budget to every demanded output of every case. It chooses the smallest actual storage among accepted candidates, with deterministic error-based tie-breaking and FP32 fallback. This is empirical evidence, not a universal numerical or language-model quality guarantee. The CLI calibration configuration contains `binding`, `weights`, `cases` (bindings other than the calibrated weight), `outputBudget`, and optional `weightBudget`, `candidates`, `outputs` and `backend`. The optional `--output` writes the selected packed binding for later reuse.

The initial DE3 experiment `node scripts/benchmark-native-tensor-packed.mjs 1024 2048 1 7` used one projection of 2,097,152 synthetic finite weights. FP32/FP16/BF16/INT8/INT4 storage was 8/4/4/2.125/1.125 MiB, including FP32 group scales (64 weights per integer group). Relative output L2 errors were 0/0.0180/0.1431/0.3668/6.8351 percent. Direct packed execution matched decoded FP32 execution for every tested output. Median end-to-end CPU times, including input handling and output serialization, were 9.87/5.50/2.20/4.79/4.79 ms on the tested host. These are synthetic projection measurements, not model throughput or quality results.

#### Exact row equivalence and elimination of repeated matrix work

For the ordered binary32 matrix product, each output coordinate depends only on one input row and the same weight column. Two input rows with equal binary32 bit sequences have equal starting accumulators, equal rounded products at every reduction index, and equal rounded accumulator updates by induction. The runtime never reassociates the reduction or changes the stored weights. It selects earlier representative rows with a bounded signature index, independently checks every candidate representative's actual words, and dispatches the original kernel on maximal contiguous representative runs. Duplicate outputs are copied as uint32 bits. Signed zeros and different input NaN bit patterns are distinguished by the certificate; the existing numerical contract treats output NaNs as equivalent. Uncertain signatures and unprofitable layouts use ordinary execution.

Dynamic and prepared host schedules share the same row quotient, including direct packed matmul. Compiled WASM uses the same quotient at the existing matmul import, with actual vector/scalar product accounting. No cached activation survives a call and no dense weight or input replica is introduced. The plan is a runtime specialization of the existing graph, not a change in its semantic identity. The `reuseRows` API option and `--no-row-reuse` CLI flag permit same-backend, same-weight A/B verification independently of buffer reuse and attention fusion. Row signatures and cost thresholds are performance heuristics, not numerical tolerances.

The benchmark `node scripts/benchmark-native-tensor-row-reuse.mjs 5 [existing Qwen3-0.6B-Q8_0.gguf]` rotates warmed prepared runs and compares every output bit. For a synthetic [64,256,256] product with eight unique rows, the scalar product count is 4,194,304 versus 524,288. In the initial DE3 experiment all five available backends returned the same output hash. The already stored Qwen3-0.6B-Q8_0 checkpoint provided four actual token embedding rows, repeated to 32 rows, and the full original `blk.0.attn_q.weight` projection [1024,2048]. It required 67,108,864 versus 8,388,608 products; all 65,536 output values matched bitwise on scalar, AVX2 and AVX-512. Initial five-run medians were 18.579/2.913 ms (scalar), 13.182/0.650 ms (AVX2), and 12.105/0.661 ms (AVX-512). The benchmark also includes all-distinct synthetic rows, where no products are eliminated and signature overhead can reduce performance. These are projection and workload measurements, not an assertion about whole-model speed or quantization quality.

#### Exact row equivalence and elimination of repeated matrix work

For the ordered binary32 matrix product, each output coordinate depends only on one input row and the same weight column. Two input rows with equal binary32 bit sequences have equal starting accumulators, equal rounded products at every reduction index, and equal rounded accumulator updates by induction. The runtime never reassociates the reduction or changes the stored weights. It selects earlier representative rows with a bounded signature index, independently checks every candidate representative's actual words, and dispatches the original kernel on maximal contiguous representative runs. Duplicate outputs are copied as uint32 bits. Signed zeros and different input NaN bit patterns are distinguished by the certificate; the existing numerical contract treats output NaNs as equivalent. Uncertain signatures and unprofitable layouts use ordinary execution.

Dynamic and prepared host schedules share the same row quotient, including direct packed matmul. Compiled WASM uses the same quotient at the existing matmul import, with actual vector/scalar product accounting. No cached activation survives a call and no dense weight or input replica is introduced. The plan is a runtime specialization of the existing graph, not a change in its semantic identity. The `reuseRows` API option and `--no-row-reuse` CLI flag permit same-backend, same-weight A/B verification independently of buffer reuse and attention fusion. Row signatures and cost thresholds are performance heuristics, not numerical tolerances.

The benchmark `node scripts/benchmark-native-tensor-row-reuse.mjs 5 [existing Qwen3-0.6B-Q8_0.gguf]` rotates warmed prepared runs and compares every output bit. For a synthetic [64,256,256] product with eight unique rows, the scalar product count is 4,194,304 versus 524,288. In the initial DE3 experiment all five available backends returned the same output hash. The already stored Qwen3-0.6B-Q8_0 checkpoint provided four actual token embedding rows, repeated to 32 rows, and the full original `blk.0.attn_q.weight` projection [1024,2048]. It required 67,108,864 versus 8,388,608 products; all 65,536 output values matched bitwise on scalar, AVX2 and AVX-512. Initial five-run medians were 18.579/2.913 ms (scalar), 13.182/0.650 ms (AVX2), and 12.105/0.661 ms (AVX-512). The benchmark also includes all-distinct synthetic rows, where no products are eliminated and signature overhead can reduce performance. These are projection and workload measurements, not an assertion about whole-model speed or quantization quality.

#### Exact dependency memoization across tensor graphs and requests

An explicitly owned `createNativeTensorMemo` handle is a reconstructible in-memory resource, not authoritative model or context state. Mutable inputs are admitted normally and indexed by a fingerprint of the actual f32 bits; every matching fingerprint is verified against the complete retained byte sequence. Immutable parameter handles obtain weak identity tokens without copying weights. Each pure operation is identified by its numerical execution scope, ordered predecessor tokens, operator, argument/output shapes and physical kernel variant. Tokens are never recycled. By induction on the dependency DAG, matching tokens identify matching admitted computations under the ordered-f32 contract. Only successfully computed outputs are retained and restored as raw private copies into the same verified lifetime layout. Caller mutations cannot change cached results. NaN equivalence follows the existing numerical contract; no new precision conversion is introduced.

Both dynamic and prepared schedules share the memo. Guarded native WASM regions call the same before/after memo operations and execute the original emitted kernel on a miss; compiled score/matmul metrics count actual calls. Fusion operations currently retain their existing execution, with dependency identity available to downstream pure operations. Stateful KV attention executes separately for each decoder context; projection, feed-forward, embedding and output-head graph results can share the memo. Different input bits, parameter handles or execution scopes produce independent identities; eviction can cause safe misses, never stale hits. Distinct immutable handles may miss even if they contain equivalent values. Memoization is opt-in because cold workloads pay admission, metadata and output-copy costs. There is no persistent disk cache or implicit sharing across unrelated callers.

The cache has local byte and entry budgets, LRU eviction and participates in the shared native resource pool. Byte accounting includes exact retained payload bytes and estimated metadata, not process RSS. A requested language-model working-set budget conservatively reserves the memo capacity. The same memo can coexist with token-prefix reuse; neither treats another context's attention history as a pure cached tensor.

The reproducible trained-model benchmark `node scripts/benchmark-native-language-memo.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 3 cpu-avx2` compares four greedy positions in independent fresh contexts without a token-prefix cache. The original local Q8_0 weights remain unchanged. In the initial run, every repeated request restored 1,916 pure graph operations and eliminated 4,145,545,216 logical projection products; all 607,744 FP32 logits and all four greedy IDs matched the uncached execution bit-for-bit. Each request still evaluated 4,128,768 attention score/value products. The retained cache used 30,943,264 payload bytes (32,080,804 estimated bytes). This demonstrates exact repeated-request acceleration, not speedup on arbitrary novel prompts or a quality claim about the checkpoint's original quantization.

#### Adaptive value-boundary retention

The eager dependency memo remains available for repeated, sufficiently provisioned graphs. Under tight budgets its identities can be evicted before downstream results, producing cascades of misses. The adaptive policy instead anchors costly pure matrix contractions to the ordered actual operand values, their shapes, the physical kernel variant and numerical execution scope. Immutable parameter handles identify their existing weights without copying them. Each dynamic operand fingerprint indexes a privately retained full byte snapshot; every candidate hit compares the actual admitted bits. An input digest collision, including between operands in one operation, cannot authorize a hit. A cache entry retains reference-counted evidence and its complete output; equal operand snapshots are shared across contractions. No upstream graph-local identity is required for a hit. The current cost policy targets non-overlapping matrix contractions and leaves cheap operations and stateful attention on their ordinary execution path.

Admission observes kernel and copy times, estimates net saved time per evidence byte, and weights utility using a bounded, periodically aged frequency sketch. The sketch is a cost predictor, not an equality proof. An indexed priority queue ranks resident results; admission first plans a sufficient set of lower-utility victims, accounting for shared evidence released only by its last owner. Rejected candidates do not partially evict the existing set. Exact bytes and estimated metadata, including the bounded sketch, are charged to the existing resource pool. The same policy works in dynamic, prepared and guarded native WASM schedules. The language-model memory planner reserves the explicitly selected memo capacity; this is not a whole-process RSS or energy guarantee.

On DE3, the mixed-request benchmark `node scripts/benchmark-native-language-memo.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 3 cpu-avx2 compare 16` compares a cold request, its repeat, a novel last-token variant and a return to the original request. It rotates three trials per policy and uses independent contexts with no prefix cache. The first graph-identity-based adaptive prototype removed products on the immediate repeat but lost its advantage after the novel request, and was slower than no memo overall. The value-boundary implementation reduced the initial mixed-trace median from 2,412.79 ms uncached and 3,091.84 ms eager to 1,897.63 ms adaptive; median logical projection products were 16,582,180,864 versus 11,733,565,440. The immediate repeat took 210.44 ms versus 533.57 ms uncached, and the return took 370.35 ms versus 634.97 ms uncached. All 607,744 FP32 logits per request and all generated IDs matched bitwise across policies. The adaptive retained estimate was 16,385,060 bytes within a 16 MiB cap. Cold and novel requests still paid overhead (671.57/723.67 ms versus 535.49/566.46 ms uncached). These are workload-specific observations; adaptive retention does not promise acceleration for unique prompts. Energy, thermal costs and placement across physical devices remain separate measurement opportunities.

#### Calibrated physical kernel dispatch

Physical execution cost receipts describe an exact operation extent and storage format, a concrete installed native backend, a thread count, elapsed time and process CPU time. The profile identity binds the host architecture, CPU model, runtime versions, native build identity, available CPU capacity and OpenMP environment. The selector intersects measured choices with current supported kernels and the existing thread budget. Unknown shapes or a different host retain the normal heuristic. Latency and CPU-time objectives rank measured choices; a small measured difference does not displace a measured baseline route. The profile cannot introduce an unsupported device or numerical transformation. Eager DAG memo identities and exceptional contraction results retain the selected physical dispatch scope. Adaptive finite ordered-f32 contractions use the common numerical policy and exact operand identities, allowing reuse across the already admitted physical routes.

Calibration first runs the original JS packed reference and compares the output bits of each warmed native variant and every timed sample. Isolated timings are insufficient to choose an end-to-end schedule: kernel calls share memory bandwidth, caches and worker teams. The Qwen3 calibration therefore compares independent per-kernel selection with coherent AVX2/AVX-512 thread regimes over the full prefill/decode request. It selects by median latency and majority of rotated paired gains, then compares only that winner against the baseline on an alternate token prompt. A failed validation produces an empty profile, not a forced optimization. These empirical measurements rank already admitted numerical kernels, not proofs of universally better performance.

On DE3 (AMD EPYC-Genoa, Node 22.23.5), the first independent-kernel experiment on unchanged Qwen3-0.6B-Q8_0 weights was slower: 1,034.77 ms versus 1,426.72 ms for two requests. In the subsequent whole-request calibration, AVX2 with a stable two-thread regime for prefill and decode was selected: the training request median was 774.17 versus 583.21 ms, and the held-out request was 946.33 versus 636.33 ms; held-out process CPU time was 2,072.529 versus 1,197.55 ms. Both used three rotated trials; the selected regime won two of three held-out pairs. All 607,744 logit bits-as-values per request (151,936 FP32 logits at four positions) and greedy IDs matched; 788 packed/native projection calls were matched by the profile in each selected request. Timings were noisy on the shared host. Reproduce with `node scripts/calibrate-native-tensor-dispatch.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 3 compare`. No new quantization, GPU/NPU execution, energy measurement or automatic whole-model placement guarantee is asserted.

#### Online measured model execution

The explicit language-model route `backend: "auto-measured"` extends the existing dispatch cost ranking to successful live requests. Each model keeps a bounded 32-case table of timing receipts, keyed by execution scope, token shape, context-page count or generation extent, output demand, host/build capabilities, configured dispatch profile, thread setting and relevant resource budgets. The controller rotates existing exact CPU and portable/hybrid routes; it warms each once, measures three observations per candidate, and nominates a route only on a median gain of at least 5% and a majority of paired wins. A second, independent three-pair comparison of the nominee against the existing baseline must pass before the nominee is retained. Samples with different executed work cannot establish a gain. After 32 settled requests the case rechecks. Cold runs and exploration remain real caller requests, not extra speculative model evaluations. Stale observations do not invalidate a successfully completed model transaction. This is an empirical economic controller, not a proof of faster execution or a change in numerical intent.

Generation evaluates a coherent route for the entire request, including ordinary prefix and computation reuse. Manual token steps retain their own controller. For budgeted requests, the full-prefill and last-possible-decode working-set receipts admit coherent routes; if none fits, existing incremental chunk and step admission continues. Prefix hits with no evaluated token rows and incomplete memory-budget results do not create fictitious execution receipts. The default `auto` and explicit backends retain their existing behavior. The language-model MCP describe operation exposes feedback cases; `auto-measured` is accepted by the language-model CLI and MCP. The current scope is the resident decoder-based language-model path; this does not automatically add a new Qwen4 route or a GPU/NPU backend. The latency objective measures elapsed time; `GS_CODE_TENSOR_OBJECTIVE=cpu-time` selects process CPU-time cost instead. Selection overhead, cache interference, exploration and the real request distribution can still affect elapsed performance.

An initial DE3 experiment on original Qwen3-0.6B-Q8_0 weights compared independently selected prefill and decode routes. All 9,571,968 logits and 63 generated IDs matched bitwise, but the five-request held-out median regressed from 629.27 ms to 1,048.79 ms. The coherent-generation controller with independent validation was then exercised on 22 training and five held-out requests, each with a five-token prompt and three greedy positions. All 12,306,816 FP32 logits and 81 generated IDs matched the ordinary route. AVX-512 was nominated at 934.92 ms versus the 1,583.78 ms baseline median, but independent validation measured 3,826.42 ms versus 2,241.97 ms (one of three wins), so the controller rejected it and retained `auto`. The following five requests all used the baseline; their paired median elapsed times were 1,964.38 ms fixed and 2,039.31 ms measured, with noisy shared-server conditions. These observations demonstrate rejection of a misleading local optimum, not a speedup claim. Reproduce with `node scripts/benchmark-native-language-feedback.mjs checkpoint.gguf '[785,6722,315,9625,374]' 22 5 3`. The benchmark repeats requests externally only to compare every output bit and time the alternatives; live execution runs a request once.

#### Joint execution, retention and admission

The generation controller now inspects the reusable token prefix without changing its recency or publishing an endpoint. Its observation cohort includes the usable prefix length, exact endpoint status, cache capacity and memo policy/capacity/warmness, in addition to the existing hardware and demand identity. Inside an automatic generation, the selected physical route remains coherent from prefill through decode. A private namespace preserves the logical `auto-measured` prefix identity across those already admitted exact routes; explicit backend cache identities remain separate. Actual prefix and generated endpoints still retain private copy-on-write KV snapshots and detached logits. Fully reused endpoints with no model work do not advance the controller. Comparisons involving reused prefixes use evaluated token rows rather than merely counting calls.

For an explicit memory budget, `planNativeLanguageMeasuredGeneration` composes existing verified step working-set receipts at the remaining prefill (or exact cached endpoint) and the final possible single-token decode. For fixed host/standalone placement, the latter bounds earlier decode steps: the number of resident KV pages plus the staged partial tail and the attention score extent are nondecreasing. Only routes fitting both extrema participate in whole-request selection. The actual step planner rechecks admission during execution. If a coherent route is not available, the existing incremental planner can split the remaining prompt or stop at the memory horizon. Resident region migration uses its existing step-level admission. This is the existing selected live-payload envelope, not a process RSS limit. No additional model execution or speculative physical placement is required to compare these plans.

The adaptive computation memo now admits finite results of the existing ordered binary32 matrix contractions under one canonical numerical identity. Operation, output and operand shapes, packed-versus-decoded interpretation, immutable parameter handle identity and exact dynamic operand bits remain in the proof key. Runtime-admitted host and WASM variants, native SIMD instruction choice, thread count and dispatch-profile identity do not duplicate finite contraction records. A linear result qualification scan rejects nonfinite outputs from that common namespace; their original physical scope is preserved, including backend-specific exceptional NaN representations. The eager DAG memo remains physically scoped. Qualification time participates in measured admission economics. Shared/cross-route hit counters report actual reuse; avoided time is still an estimate derived from the recorded producer. Tests compare uncached and restored raw FP32 bits for dense, FP16, BF16, INT8, INT4, signed-zero, subnormal and exceptional cases across available routes. The trained Q8_0 model supplies additional parity evidence.

Reproduce the integrated experiment with `node scripts/benchmark-native-language-feedback.mjs checkpoint.gguf '[785,6722,315,9625,374]' 24 5 3 reuse`. Three rotated policies (fixed automatic route, previous step-level feedback, coherent generation feedback) use independent 64 MiB prefix and 16 MiB adaptive memo capacities on the same original 28-layer Qwen3-0.6B-Q8_0 checkpoint. Two alternating five-token prompts generate three greedy positions each. In both the initial physically scoped experiment and the canonical-contraction repeat, all 17,624,576 compared FP32 words at retained prompt and final evaluated endpoints and 174 token-ID comparisons matched. Each prefix cache retained four entries totaling 31,791,200 bytes. Six prefill tokens were actually evaluated across 24 training requests, versus 120 without prefix reuse; all 25 prefill tokens of the five later requests were reused. After canonical contraction sharing, coherent feedback recorded 5,895 cross-route hits in training and 30 in the later requests. The later requests eliminated 5,959,843,840 logical scalar products under each of the three policies, versus 4,476,370,944 under the initial physically scoped coherent route. That is exact work elimination, independent of elapsed time. The initial later-request medians were 46.84/157.13/166.61 ms (fixed/step/coherent); the repeat measured 24.25/28.23/35.26 ms. Host conditions differed between runs, and fixed automatic dispatch was still faster in that validation series. The controller rejected an AVX-512 nomination on independent observations. Do not interpret the cross-run latency difference as an isolated causal speedup. Separately, the complete generation admission used an estimated 664,157,728-byte envelope, excluded the 664,262,688-byte standalone hybrid route at that budget, selected an eligible host route, and returned [12095,13,576] with matching planned peak. Model-wide RSS, energy and multi-device scheduling remain separate measurement and implementation work.

#### Budgeted prefix restoration and shared KV admission

A bounded generation now uses the same prefix lookup, private copy-on-write forks and exact endpoint logits as an unbounded request. The admission receipt counts the union of physical pages held by retained prefix checkpoints and known live language contexts, plus token/logit checkpoint payloads and any separately supplied disjoint external reservation. Restoring a fork or truncating it does not allocate another tensor page. For whole-request planning, the retained union is charged once and the upper bound on subsequent new page versions starts at the reused prefix, including a possible copy of its partial tail. Every actual step recomputes the union after previous writes. The MCP generation entry point passes the real live context handles and prefix cache rather than their summed logical sizes, even when reuse is explicitly disabled.

The zero-compute endpoint receipt uses the same primary parameter and replica accounting as an ordinary step. It reserves detached output/token payload and any explicit memo reservation, includes pinned disposable resources and derives the common cache-pressure target without reserving projection workspaces or new KV pages. An exact restoration that does not fit does not publish cache statistics or an endpoint. New checkpoints for bounded requests are considered after generation, so their retention cannot shorten the current request. The final actually evaluated endpoint may be retained if its copy fits without displacing other disposable work; existing matching endpoints need no additional payload. The prefill snapshot is not separately inserted during bounded decode. Unbounded prefix retention continues to work as before. These are accounted live tensor/cache payloads, not hard allocator or process-RSS limits.

Reproduce with `node scripts/benchmark-native-language-feedback.mjs checkpoint.gguf '[785,6722,315,9625,374]' 32 3 3 budget-prefix`. On the original 28-layer Qwen3-0.6B-Q8_0 checkpoint, the 32-token prefix checkpoint and two live fork handles together accounted for 15,287,936 bytes, exactly the checkpoint payload alone. An exact one-token generation admitted at 649,391,620 bytes and executed zero model rows in 6.11 ms; the corresponding cold full-prefill peak was 667,504,388 bytes, and cold generation could not fit the smaller budget even with incremental admission. For three paired 36-token continuation requests (32 cached, four new; three greedy positions) under the identical 679,550,624-byte allowance, the same sequence of admitted auto, AVX2 and AVX-512 routes evaluated 108 vs 12 prefill tokens without/with reuse. Median elapsed time was 2,869.79 vs 1,000.36 ms (2.87x); median process CPU time was 5,085.24 vs 1,953.42 ms. The conservative maximum planned peak was 679,445,664 bytes for both cohorts. All 303,872 raw FP32 words at independently compared prefix and continued endpoints and nine generated token-ID comparisons agreed. Stories260K repeated the experiment: exact admission at 1,126,660 bytes versus a 1,364,996-byte cold full-prefill peak, 1,024 matching endpoint logits, nine matching token-ID comparisons, and 45.12 vs 22.19 ms median continuation time. These are local three-pair observations including real selection and admission, not universal latency or RSS guarantees.

#### Ordered physical residency and shared-memory execution

The costed placement problem represents immutable values, physical allocation domains, engine-readable domains, output allocation domains, exact numeric-policy identities, available engines, scratch requirements and directed full-value transfer links. Its fixed operation order is projected from the existing demanded semantic graph, with byte extents derived from tensor shapes. Pinned capacity and simultaneous source/destination copies contribute to peak residency. An already accessible value does not incur a transfer merely because a different engine consumes it. Candidate schedules choose available compatible kernels, consider retaining or dropping newly acquired replicas, and discard dead values. A bounded frontier search coalesces equal live replica sets and shares persistent action histories. Direct-link selection and a bounded beam do not constitute a global optimality proof; failure to find a plan is not a proof of infeasibility.

The verifier replays the selected operation sequence, checks every read against a live copy in an engine-readable domain, independently accounts for declared direct transfers, output and scratch allocation, capacity and last-use releases, and reconstructs the cost and peak receipt. Costs and engine contracts are explicit premises, not hardware attestation. The dense immutable-value planning envelope counts whole-value copies before in-place allocation lowering; it does not model overlapping transfers, mutable effects, device commands or allocator overhead. The actual tensor executor retains the existing verified lifetime allocator. The optional `placement` argument to `gs_tensor_describe` exposes this plan without introducing a second graph representation or executing hypothetical devices.

The executable `wasm-hybrid` route uses one linear-memory arena for generated WASM operations and native CPU packed contractions. The CPU reads original compact host weight storage and writes to the same activation views consumed by WASM. The host dispatcher verifies that both contraction activation and output views belong to the arena before counting a shared packed call. The host uses the existing measured CPU dispatch policy, refreshed at invocation boundaries, and the memo execution scope carries its profile identity. The page-rounded workspace, existing parameter migration and resident pool accounting remain authoritative; KV pages stay on the existing host attention path. Input admission, output export and nonresident dense parameter copies remain separately accounted. This is shared-memory execution on one physical CPU, not a discrete GPU/NPU implementation.

On DE3, the prepared independent-context Qwen3-0.6B-Q8_0 benchmark `node scripts/benchmark-native-tensor-llm.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 auto --backend-sweep auto,wasm-hybrid --rounds 3` compared 607,744 raw FP32 logits and four greedy token IDs per run. All matched. The hybrid route executed 788 shared native packed contractions and 1,124 compiled WASM operations, with zero intermediate transfers between the two engines and 1,049,488 bytes of dense parameter copies into standalone arenas. Median latency was 676.034 ms for existing automatic CPU dispatch and 712.324 ms for hybrid; the hybrid route was 5.4% slower on this measured workload. Keep the observed regression as cost evidence; no general speedup is inferred. Actual discrete device execution and energy measurements require corresponding hardware and numerical qualification. A separate resident-hybrid parity run of the same four positions restored all 607,744 logits and generated IDs exactly, with zero dense parameter copies per step and 262,148 bytes of one-time parameter placement. The one-shot latency is not a throughput conclusion. The resident language-model regression also checks this ownership path.

#### Bounded asynchronous weight staging

The GGUF source now exposes positional asynchronous reads into the same private compact payload allocation as synchronous reads. Both paths share extent validation, revision checks and content identity. A descriptor stays open until its in-flight reads and owned staging cleanup settle. The read-through cache owns a separate one-shot staging frontier: a speculative read does not increment demand frequency, and it is admitted only within both the requested staging budget and currently unallocated shared resource capacity. Pending and completed payloads stay charged until consumed or discarded; closing or abandoning a batch drains its pending operations before releasing the pin. Consumption hands the original immutable handle to the existing retention policy, without a second payload copy. Source-level wall read timing includes callback delivery and must not be interpreted as isolated storage service time.

The Qwen4 adapter derives unconditional layer matrices from its existing recurrent, QSA, mixer, PLE and shared-expert bindings. A bounded lookahead starts next-layer reads before executing the current layer, and waits for them before advancing. Dynamic expert and embedding selections remain demand-driven. Synchronous and asynchronous steps drive one staged computation; revision checks at yield boundaries prevent a suspended step from overwriting a concurrent committed context. The generation state machine similarly shares its arithmetic, token selection, stopping and accounting between synchronous and asynchronous drivers. Cache counters are source/cache-wide, not isolated measurements of concurrent sessions. File reads run through the current host asynchronous I/O mechanism, not a discrete-device DMA executor.

On DE3, original Qwen4-35B-A3B Q4_K_M weights, AVX2, five input tokens, zero retained matrix-cache capacity and a 64 MiB staging allowance, the three-layer recurrent prefix experiment (three rotated trials) matched all 40,960 raw FP32 output values and expert routes. Median elapsed time was 2,072.315 versus 2,064.988 ms; process CPU time was 2,543.323 versus 2,329.002 ms. Median prefetched payload was 64,704,000 bytes; no completed prefetch went unused. A separate full 40-layer experiment (one measured pair after warmup) matched all 248,320 raw logits, next token 11751 and expert routes. The asynchronous run consumed 520 prefetched ranges totaling 1,214,093,056 bytes, with zero discarded or failed read bytes; total matrix reads were 4,525,871,872 bytes in both routes. Elapsed time was 5,602.931 versus 6,084.705 ms. The OS page cache was not flushed. These mixed results justify an explicit execution route, not a general speedup claim. Reproduce with the `--compare-prefetch` benchmark; add `--prefix-layers=3` for the prefix experiment.

#### Measured coupled pipeline routes

A common ordered generator driver overlaps future unconditional weight ranges while preserving the existing transactional computation. Lookahead depth and range/byte budgets are explicit physical choices, not new semantics. The staging owner admits outstanding ranges against a common byte and count frontier and releases them on consumption, failure or cancellation of the generator. A request-local asynchronous thread-cap scope composes by minimum with existing native kernel heuristics and caller budgets; memo execution identities include the scope. It does not mutate process environment or change reduction order.

The Qwen4 pipeline selector reuses the existing bounded whole-execution feedback engine. A model-local case includes token shape, context and residency bands, backend and host identity, effective resource budget and headroom band, and existing dispatch configuration. Its finite candidate set compares the ordinary route, reduced thread caps, and smaller/deeper asynchronous stages, including a coupled candidate. Each successful live step supplies a timing receipt; no production request is replayed solely for training. A rotated initial series nominates a candidate only with a median gain and a majority of paired improvements. A separate validation series accepts or rejects it; periodic reevaluation adapts to later costs. Failed requests do not advance learning. Overlapping primary model steps, batches and cache clears invalidate timing observations; process contention and untracked external activity remain part of the measurement. These are workload-band estimates, not a proof of performance on identical inputs. Active learning is bounded per opened model and explicitly requested; completed cost experiments can now be restored from the local execution-knowledge journal described below. The shared budget still admits each actual asynchronous allocation independently.

On DE3, a real Qwen4-35B-A3B Q4_K_M three-layer prefix, five input tokens, AVX2, zero retained matrix cache, 64 MiB staging budget, and a four-thread ceiling used 27 requests. All 1,105,920 compared raw FP32 values and expert routes matched the ordinary execution. Three initial samples per route had wall medians 659.889 ms (ordinary), 633.807 ms (two-thread cap), 810.131 ms (32 MiB/depth one), 738.965 ms (64 MiB/depth two), and 544.165 ms (64 MiB/depth two/two-thread cap). The nominated last route did not reproduce its latency gain in a separate three-pair validation: 369.631 versus 360.262 ms. The selector retained the baseline. Validation CPU medians were 800.305 versus 1,145.915 ms, an observed tradeoff, not a separately trained CPU-objective decision. A separate complete 40-layer comparison of the ordinary route and the rejected configuration matched 248,320 raw logits, greedy ID 11751 and expert routes, with 871,324,928 bytes of consumed read-ahead and zero discarded bytes, exactly 64 MiB peak staging and equal total source reads. Its single measured pair was 9,743.164 versus 4,516.686 ms; the uncontrolled host timing and OS cache preclude a general speedup claim. Reproduce using `--learn-pipeline`; the prefix experiment independently checks the nominated configuration on the full model. Learning a full-model cost case is distinct from checking prefix-selected configurations for parity.

#### Durable execution cost evidence

The existing whole-execution feedback controller publishes only completed experiments, not individual warmup or steady-state calls. The shared native immutable journal stores canonical measurement rows, objective, candidate identities and any separate validation rows; the selected route is derived by replaying the same ranking function on recovery and is not a second stored authority. A compact latest-record index coalesces each matching case. The journal's compare-and-swap publication preserves one successor chain for a case and merges unrelated cases; a stale learner observes a peer's completed record at the next acquisition. Failed persistence leaves the successful numerical computation and in-memory route usable, and reports knowledge errors. This is local cost evidence, not portable proof or training data.

The key includes the original GGUF file revision derived from the already checked descriptor stat identities, ordered shard identity, runtime source-family fingerprint, host and native build identity, input shape and context/residency bands, layout, available routes, objectives and resource/coordination settings. The file revision is a local file identity, not a complete hash of model weight contents. The store is opened lazily on measured requests, uses the same per-user Evolution directory configuration, and retains raw cost observations with no prompt contents, weights or logits. Default freshness is 24 hours; aging returns the case to measured exploration, and the existing periodic reevaluation remains active within a running process. Simultaneous first-time learners can perform overlapping experiments, but only the current predecessor may publish its replacement. Ordinary inference does not access this journal.

On DE3, two independent Node processes used original Qwen4-35B-A3B Q4_K_M weights, five token IDs 760,6511,314,9338,369, AVX2, three recurrent layers, zero retained matrix cache and a 64 MiB staging allowance. The first process completed 27 requests (26 exploratory and one steady); the second opened the same local journal and immediately used the validated two-thread, no-prefetch route on its first request, with zero explorations and one knowledge hit. Its receipt had ID 55ac15ee0592aacfd759f5889274b7811da37371b456fda9bb4dd9bc8934c16a; the journal stored 2,868 bytes plus a 316-byte genesis. The initial medians were 902.190 versus 523.979 ms, and the independent three-pair validation was 622.781 versus 487.020 ms with three candidate wins. All 1,105,920 training and 40,960 restoration output values and expert routes matched the synchronous reference. Two additional full-model pairs each matched 248,320 raw logits and greedy token 11751 (output SHA256 2ffe33f802e3111add242992bfb5470696f4fb1b5fc51624daae52039cf4e926). Host timing and OS caching were uncontrolled, and the learned prefix decision is not a separately calibrated full-model cost decision. Reproduce by running the existing `--learn-pipeline` benchmark twice with the same fresh `GS_CODE_EVOLUTION_STORE`.

#### Physical cost families and local revalidation

Execution knowledge now distinguishes exact cost cases from related families. A family key binds the existing route set, objective and comparison policy to an adapter-supplied physical geometry and execution regime. The streaming Qwen4 adapter fingerprints tensor roles, dimensions, original formats, byte extents and architecture configuration; related incoming token extents share a logarithmic band while the exact case retains the actual extent and file revision. The resident decoder fingerprints ordered binding roles, shapes, storage formats, extents and alias relationships, independently of parameter contents. Its exact case retains the immutable model identity and the complete request regime. Different route domains or physical geometries do not automatically share evidence. The environment fingerprint continues to bind local runtime sources, host and kernel build.

The native execution journal derives a small recent family frontier from completed independent explorations. At most 64 recent case identities per family are indexed and only the newest eligible observation per subject contributes to a nomination. Unexpired independent observations must agree on a nonbaseline route; guided-only receipts do not recursively amplify their donor's evidence. Exact knowledge takes precedence. A related nomination is an opportunity for a new local experiment, not a proof, a copied result or a directly restored physical decision.

The new case warms the baseline and nominated route once each, then compares three rotated pairs of successful comparable local executions with the ordinary median/majority gain rule. A successful shortcut records the six local validation receipts and source identities, without duplicating the donor's measurement arrays. Its exact decision is replayed from these local receipts. Rejection triggers full independent exploration and preserves the negative comparison with the completed experiment. The ordinary periodic reevaluation explores the full route set; a shortcut is not a claim of global optimality among unmeasured routes. The controller performs no extra replay of a production input and does not change the model's numerical graph.

On DE3, original Qwen4-35B-A3B Q4_K_M weights, AVX2, three recurrent layers, zero retained matrix cache and a 64 MiB read-ahead allowance, five-token source learning settled after 27 calls (26 exploratory). A six-token related workload in a separate process settled after nine calls (eight exploratory) using the same local journal. Its cold control with a separate empty journal required 27 calls and independently selected the same two-thread, no-prefetch route. The CPU-time objective's three local validation pairs all favored the related candidate: median process CPU time 1,881.602 versus 1,127.367 ms. The cold six-token validation medians were 2,513.976 versus 1,147.794 ms. All 1,105,920 source, 442,368 guided and 1,327,104 cold FP32 values and expert routes matched their respective references; the two six-token output hashes matched (15a4db60006fbcffc8982e761e9c184d5e47930a9243598fb3b655bbfd4a74dd). No admission observations were discarded. The guided record was 2,351 bytes, compared with 3,115 bytes for independent exploration of the new case (excluding the shared genesis). The measurements establish reduced exploration on this workload, not portable speed or energy estimates. Separate tests use different immutable decoder weight sets, verify identical physical cost families and distinct model/case identities, and compare each model to its own numerical oracle. Those tests use synthetic cost premises to exercise nomination, not trained-model timing evidence.

#### Calibrated physical cost laws

A physical law estimates time as a nonnegative affine combination of launch, work units and logical data bytes. The shared `native-physical-cost` implementation solves the three-variable nonnegative least-squares problem by enumerating active sets with scaled features and relative-error weights. Leave-one-shape-out and other held-out residuals define a multiplicative empirical envelope; insufficient or unstable fits are absent. Forecasts retain the observed axis ranges, work and byte ranges, arithmetic-intensity range and a nearby measured geometry. They are neither worst-case timing bounds nor mathematical numerical proofs. Constant and collinear axes use the same fit machinery.

The existing host-bound dispatch profile is the sole measurement input for its lazily derived cost surface. Contractions retain their operation, original weight format/group, decode/short/wide row regime and alignment classes; a route-specific fit estimates scalar product and logical operand extent costs independently for latency and process CPU time. These byte extents are not assertions about cache traffic. Exact dispatch lookup remains unchanged. A new extent may nominate a trial but never writes an estimated timing into the exact dispatch profile. The shared placement verifier also derives the transfer law with zero arithmetic work from measured link extents, prefers exact observations, and uses the fitted upper estimate only for supported missing extents. Unsupported extents retain the caller's explicit link law.

The forecast calibration path retains the ordinary route, every unknown route, overlapping cost intervals and a measured challenger. The shared rotated-pair ranker compares actual results. Local costs overlapping a deferred lower estimate or violating an optimistic envelope expand the frontier. Expansion measures the remaining routes and one common baseline, not another copy of all earlier trials. Relative cost ratios nominate across cohorts; each cohort's paired observations remain local, and an independent baseline/candidate comparison confirms a route change. The exact held-out kernel profile stores measured choices only. This method can spend more than an exhaustive search when uncertainty is high. It is an experimental explicit calibration path, not the default numerical dispatch heuristic.

DE3 experiments used the original Qwen3-0.6B Q8_0 query projection (1,024 by 2,048), AMD EPYC Genoa, nine calibration geometries from rows 2, 8, 16 and columns 512, 1,024, 2,048, five rotated samples per route and one warmup. Held-out geometries were rows/columns 5/768, 6/1,536, 12/1,280 and 7/2,048. The first point-estimate experiment nominated no change and showed 23/28 actual held-out costs inside empirical intervals (median error factor 1.221, worst 3.051). A first frontier implementation repeated completed alternatives when validation reopened the search; in two subsequent series it used 324 versus 252 calls for CPU-time and 336 versus 240 for latency. Incremental cohort expansion eliminates that replay.

In the final independent CPU-time series, the four new shapes used 252 versus 240 complete-search kernel calls, 1,522.481 versus 1,781.502 ms total process CPU time, and 601.918 versus 713.488 ms summed wall time inside measured kernel calls. One of four short frontiers qualified; the others expanded. The nine-shape calibration itself used 486 calls, 3,304.971 ms CPU and 1,450.135 ms summed kernel wall time. Held-out errors covered 15/20 estimates (median factor 1.327, worst 4.984). In a separate latency series, the four new shapes used 234 versus 228 calls, 1,727.960 versus 1,731.127 ms CPU, and 686.342 versus 628.596 ms summed kernel wall time; calibration consumed 4,475.051 ms CPU. Its 20/20 actual estimates were inside the fitted envelopes (median factor 1.099, worst 1.313). One of four frontiers qualified. All 19,952,640 checked output FP32 values in these final two experiments matched the JS reference bitwise; original weights were not converted or requantized. The cold series are independent control measurements, not replayed local samples. Host load was uncontrolled. These results establish a reusable calibrated estimator and incremental search, not universal speedup, whole-model quality evaluation, or a guarantee that calibration amortizes over four new sizes. Reproduce with `forecast` and the two objective values.

The transfer law was also fitted from actual host/linear WASM copies using the existing local placement calibrator: seven sizes (4,096 through 262,144 bytes, powers of two), eleven samples, independent held-out sizes 12,288, 49,152, 98,304 and 196,608 bytes in both directions. Fitted launch costs were about 332 and 337 ns; byte coefficients 0.01556 and 0.01507 ns/byte. Six of eight held-out costs lay inside the empirical envelopes; both 12,288-byte predictions overestimated the measured time by about 1.86 times. All copy trials checked exact bytes and the shared resource pool retained zero pinned bytes. These are warmed copies in shared physical RAM, not discrete GPU/SSD bandwidth estimates. Local measurement on another device remains necessary.

### Resident paged KV attention

The resident cache uses the same ordered FP32 attention primitives and CPU dispatch as the tensor graph. It stores head-major K/V pages, accepts token-major append bindings, supports distinct key and value widths and maps groups of query heads onto shared KV heads. Query execution visits the pages directly, uses one score row across the complete logical context and accumulates values in original token order. Native vector accumulation continues from the current output row across page boundaries, avoiding the numerical change caused by adding independently rounded partial sums.

A cache handle publishes a logical length and revision. Forking shares physical page objects; appending beyond an existing visible prefix does not duplicate that prefix. Divergent writes copy only the visible tail when necessary. Truncation changes the visible length without rewriting history. Append and append-attend transactions validate their bindings and publish logical revisions only on success. A group report counts each shared physical page once. Sharing is explicit between handles in the same process, not an assertion that independent model executions have interchangeable KV states. The low-level cache accepts already computed keys and values. The resident decoder described below supplies these from the shared projection graph. The original `dense` mask contract remains available; explicit `prefix` mode evaluates only the admitted causal domain, including value accumulation. This preserves sequential semantics in the presence of future nonfinite values and removes masked value products.

The DE3 experiment `node scripts/benchmark-native-tensor-kv.mjs 512 128 64 64 5 8` matched all 8,192 decoded output elements with the previous materialized-binding tensor path. Repeated history input copies totaled 37,781,504 bytes versus 65,536 new-token bytes in the resident path, excluding initial prefill. Median decode time was 66.95 versus 25.95 ms over five repetitions, excluding compilation, input generation and cache prefill. A 512-token common prefix plus eight one-token branches and the root occupied 524,288 reserved page bytes versus 2,621,440 bytes for independent page allocations. These are logical buffer and CPU measurements, not process RSS, complete model throughput or cross-process sharing.

### Resident Transformer decoder

The decoder is a composition of native tensor graphs and the resident cache, rather than a parallel neural-network interpreter. The graph supports split-half and interleaved rotary position embeddings and ordered FP32 SiLU. Each decoder layer uses RMSNorm, Q/K/V projections, absolute-position rotary tables, grouped-query causal prefix attention, output projection, residual addition and a SwiGLU feed-forward graph. Static configuration defines hidden size, query and KV head counts, head width, intermediate size, epsilon and rotary base. A model may contain multiple layers.

Dense parameter handles own private immutable FP32 buffers with content identities. Existing packed weight handles participate in the same binding path. CPU and reference execution borrow dense buffers without copying them; last-use analysis excludes borrowed parameters from destructive buffer transfer. WASM currently copies dense parameters into its separate arena, and output exports copy any directly exposed immutable parameter. Typed FP32 intermediate outputs pass between graph stages without JSON serialization. Identical parameters within a model are pooled by identity, and contexts share the compiled model. Structural execution plans are cached by graph and binding storage class, not by activation values; bounded recent-plan reuse avoids retaining every historical token count.

A context tracks its revision and logical length with one resident KV cache per layer. Every step stages the caches, evaluates only the newly supplied hidden rows, and publishes the complete next state after all layers succeed. Forks share parameters and physical prefix pages. Truncation changes the logical prefix in every layer. Explicit prefix masking keeps prefill and incremental decode consistent even when a future value is nonfinite. Page capacity affects physical layout, not model identity. Host sine, cosine and exponential functions follow the declared rounding boundaries; cross-platform transcendental bit identity is not asserted.

The CLI `native-tensor-decoder model.json steps.json` accepts a JSON model with `config` and `layers` and a sequence of hidden-state input steps. The `gs_tensor_decoder` MCP tool discovers shapes, loads immutable parameters, opens contexts, advances or forks them, truncates history, describes sharing and releases handles. It does not require transferring the model or entire context at each step. The low-level decoder accepts hidden vectors; the token-level language-model composition below supplies embeddings and output logits.

Reproduce the initial DE3 comparison with `node scripts/benchmark-native-tensor-decoder.mjs 128 16 128 2 5 8`. Two synthetic layers with hidden width 128, four query heads and two KV heads processed 16 new positions following a 128-position prefix. Full-prefix replay and incremental execution matched all 2,048 returned values. The projection product count decreased from 143,130,624 to 1,048,576 (136.5 times); remaining matrix products decreased from 500,957,184 to 3,670,016. Both paths borrowed the same resident parameters with zero per-step dense parameter copies. The initial five-round median was 269.57 ms versus 23.81 ms (11.32 times); the incremental timing excludes initial prefill. Across one root and eight divergent contexts, resident parameters occupied 1,181,696 bytes rather than 10,635,264 bytes if replicated, and KV pages occupied 393,216 rather than 1,441,792 reserved bytes. These are synthetic hidden-state execution and logical storage measurements, not pretrained language-model throughput, process RSS or a comparison with an external optimized engine. Independent scalar tests cover the complete layer composition, mixed packed parameters, batching, branching and exceptional causal values.

### Pretrained language model execution

The token-level composition `gs-code/native-language-model-v1` owns the existing compiled Transformer decoder plus immutable embedding, final normalization and output-classifier parameters. Canonical `gather_rows` reads only the demanded embedding rows, and `matmul_rows` implements the row-oriented output projection with the same increasing-index FP32 arithmetic and CPU/WASM dispatch. Tied embeddings and classifier share one physical parameter table, without a transposed duplicate. The output graph evaluates only the last logits by default; explicit all-row demand is available for independent numerical comparison. Contexts stage the underlying decoder, publish their revision after the output graph succeeds, and share weights and prefix pages on forks.

The legacy llama2.c v0 adapter validates the entire little-endian raw checkpoint length from its architecture header before allocating tensors, converts source linear weights to the native matrix layout, and preserves tied versus untied output tables. It specifies interleaved rotary positions instead of the split-half default used by the original native decoder. This layout is a numerical semantic property, not a storage choice. The previous split-half model identity remains compatible. The adapter can explicitly convert internal matrix weights through the existing FP16/BF16/INT8/INT4 binding system; the embedding and final classifier stay FP32 in this adapter. The associated binary BPE tokenizer validates vocabulary, scores and byte fallback; encoding performs deterministic score-ranked merges, while decoding joins raw bytes before interpreting UTF-8.

`native-llama2c checkpoint.bin tokenizer.bin prompt --tokens N` runs greedy text generation. The `--native-llama2c checkpoint.bin --tokenizer tokenizer.bin` MCP mode loads the model once and exposes `gs_language_model` for context, tokenization and logits operations and `gs_language_generate` for text generation. The external checkpoint format is an adapter; the execution path remains the native tensor DAG and resident decoder.

The first trained-model experiment used the MIT-licensed [Stories260K checkpoint](https://huggingface.co/karpathy/tinyllamas/tree/0bd21da7698eaf29a0d7de3992de8a46ef624add/stories260K), five layers, hidden width 64, eight query heads, four KV heads and vocabulary 512. The checkpoint SHA-256 is `b0a507e7ad0f626624f17112325e66691f9076d622e1d3274d103d00299f2696`, tokenizer SHA-256 is `037cb335abb25d1fa9e8ecae30ed2a3a8ace9302862ebcdc05d51a6bbb10c312`; the independent upstream [llama2.c run.c](https://github.com/karpathy/llama2.c/blob/master/run.c) used in the experiment had SHA-256 `9c4f2d5c6ae01b71726d1cc37530d71e60bff0ec7cc012565f16a43c1ca658bd`. Resident FP32 parameters occupy 1,040,128 bytes, excluding KV pages and execution buffers.

Run `node scripts/benchmark-native-llama2c.mjs stories260K.bin tok512.bin /path/to/llama2.c/run.c 48 5`. For three prompts and 48 generated tokens each, all 158 argmax observations and all 144 generated token IDs matched the separately compiled C reference. All 80,896 compared logits matched exactly across the tested GS JS, native scalar, AVX2, AVX-512 and automatic CPU paths; the maximum relative L2 difference from C was 3.547e-7, maximum absolute difference 1.932e-5. Batch prefill logits matched incremental GS logits. These are concrete observations, not a proof for arbitrary pretrained models.

The initial GS five-round decode medians for 47 post-prefill steps were 169.11, 155.35 and 147.15 ms. A follow-up matched reference timing measured GS 143.46/143.87/149.31 ms against C 7.75/7.34/8.42 ms. Both omit model loading and tokenization; C measures forward plus argmax and GS includes full graph orchestration. The reference is approximately 18–20 times faster on this small checkpoint. This negative result directs optimization toward model-wide compiled schedules, persistent execution buffers and reducing per-step orchestration overhead; it does not establish performance on large models. The benchmark uses external weights/reference files supplied locally, not committed artifacts.

#### Exact cross-request token prefix reuse

The native language prefix cache is owned explicitly by a single immutable model. A retained endpoint binds exact token IDs, normalized backend/attention/execution policy, a private fork of the existing decoder context and copied last-token logits. Lookup compares actual token IDs (not approximate similarity or a hash alone), chooses the longest usable common prefix and forks the private checkpoint. For a divergent query, truncation retains only common causal state; subsequent writes use the original copy-on-write page mechanism. A shorter query without endpoint logits evaluates its last token again. An exact endpoint returns a detached logit copy without embedding, projection, attention or feed-forward execution. The final sampled token of a generated answer is retained only if its state has actually been evaluated.

The causal induction is the same as ordinary incremental execution: at equal token positions, equal prior state and equal tokens determine the same ordered FP32 transition. Future tokens are outside the decoder's prefix attention domain. This does not justify sharing across different weights, numerical policies or arbitrary noncausal graphs. The cache reuses the existing session API rather than introducing a second inference engine; callers cannot mutate the private retained checkpoint through the returned session or result. Exact endpoint reuse leaves the model's parameters, precision and reduction order unchanged.

The default 64 MiB retained payload/32-checkpoint LRU budget counts distinct physical KV page objects once, plus token ID arrays and copied endpoint logits. A checkpoint larger than the budget does not displace smaller peers. The accounting is for retained payload, not whole-process RSS. The resident language MCP server enables reuse by default, exposes `prefix-cache` describe/clear and supports `reusePrefix:false`. Explicit working-set-budget generation currently uses its original adaptive prefill planner and includes retained payload in external storage accounting rather than speculating on a cache hit. The public library cache is explicitly scoped to its model instance; there is no global cross-model or cross-process cache.

The benchmark `node scripts/benchmark-native-language-prefix.mjs checkpoint.gguf 3 cpu-avx2` uses the real Qwen3-0.6B-Q8_0 checkpoint, all 28 layers and original 310 tensors. On DE3, three rotated trials compared all last-token logits at the prompt endpoint and two subsequent decode steps. All 4,102,272 FP32 output words and 18 greedy token comparisons matched. Median cold/warm prefill times were 275.700/0.401 ms for an exact 12-token endpoint (336 layer rows eliminated), 322.715/109.789 ms for a 12-token request sharing 10 tokens (280 layer rows eliminated), and 206.640/108.518 ms for a seven-token shortened request (168 layer rows eliminated). The measured cache payloads were 4,277,808, 6,720,608 and 6,720,588 bytes respectively. These are same-model prefill observations for warm resident checkpoints, not decode throughput or cross-model quality results. Hybrid recurrent Qwen4 checkpoints have different rollback semantics and are not part of this arbitrary-prefix truncation implementation.

#### Prepared tensor execution and shared working arenas

The prepared executor specializes the same demanded tensor DAG for a shape, output set, immutable parameters and hardware backend. It lowers the existing last-use decisions to fixed buffer offsets and an ordered instruction list; dynamic input loading occurs at its actual graph position, not eagerly before execution. Dense resident parameters are borrowed on host backends; supported packed bindings remain compact. Numerical kernel dispatch is shared with the dynamic reference scheduler.

A common storage lifetime allocator places temporary buffers. The independent lifetime verifier checks aligned byte extents, simultaneously live objects and scratch lifetimes. In-place ownership transfers extend the same allocation rather than introducing overlapping live allocations. Prepared execution publishes the layout hash, logical peak, actual arena reservation and output-copy bytes. Typed outputs are detached copies, so reuse cannot overwrite values retained by a caller. Compatible layers share the same physical arena; per-model graph caches retain bounded shape/backend variants. WASM reuses its instance and linear memory but still copies dense bindings into that memory. Reentrant use of the same scratch workspace is rejected; model contexts retain independent KV state and transactional publication.

The decoder and token-level model use prepared schedules by default. The CLI accepts `--execution prepared|prepared-host|prepared-resident|dynamic`; the MCP step and generation requests accept the same choices. `prepared-host` keeps the verified arena and original host dispatch while disabling generated WASM programs. `dynamic` retains the dynamic reference scheduler.

On DE3, capability discovery no longer rebuilds the immutable WASM module on every backend request. An initial microbenchmark measured 72.6 to 2.4 microseconds per capability query. The extended benchmark `node scripts/benchmark-native-llama2c.mjs stories260K.bin tok512.bin /path/to/llama2.c/run.c 48 7 auto` alternates the prepared and dynamic paths after warmup. Three 47-step decode medians were 15.35/13.72/17.32 ms (prepared), 46.45/27.03/26.82 ms (dynamic), and 8.63/8.26/9.27 ms (independent C). The earlier 143–149 ms observations were from the previous implementation, not simultaneous measurements. All 158 argmax observations and 144 generated token IDs still matched the C reference; 80,896 logits matched across GS CPU backends and the maximum relative L2 difference from C remained 3.547e-7. Five layers share two single-token projection/feed-forward arenas totaling 3,040 bytes rather than 15,200 bytes if separately allocated. Embedding and classifier arenas add 272 and 2,560 bytes respectively. These counts exclude resident weights, KV pages, other cached shapes, exported outputs and process overhead.

#### Executable WASM tensor programs

The prepared WASM backend now emits a shape-specialized executable module from the same demanded graph and verified physical offsets. Its entry function is compiled by the platform WASM engine. It imports the existing SIMD matrix and row-score kernels as WASM functions sharing the private arena; arithmetic loops, scalar and equal-shape SIMD elementwise operations, RMSNorm, both rotary layouts, transpose, sum and softmax are lowered directly. Reductions retain their original order and rounding boundaries. The exp import uses the original host Math.exp; invalid epsilon and unsupported operations (including direct packed bindings and fused attention) use the existing checked host implementation. Loads occur at their verified lifetime positions. There is no second independent tensor semantics, new native build requirement, or extra weight representation. Native output extents and exact in-place aliases are checked at lowering time.

Compatible layers reuse the compiled program and its existing arena. Program metrics expose the module content hash, code size, native operations, host operator boundaries, input loads, host exponentials and vectorized elements. A generated graph is still a part of the model step: embedding gather, resident KV operations, token selection, input copies and the outer layer sequence remain host-orchestrated. The original prepared WASM strategy copies dense parameters into linear memory. CPU backends retain their direct resident-weight dispatch. The explicit shared-residency strategy below removes repeated copies.

Run `node scripts/benchmark-native-llama2c.mjs stories260K.bin tok512.bin /path/to/llama2.c/run.c 48 7 wasm-simd`. This compares generated programs, the same prepared arenas without code generation, the dynamic WASM schedule and the independently compiled C reference, with rotated execution order after warmup. The three 47-step decode medians were 13.88/16.32/14.60 ms (generated), 18.55/19.12/24.30 ms (prepared host), 124.54/115.05/129.01 ms (dynamic WASM), and 9.05/10.54/8.47 ms (independent C). All 80,896 tested logits matched exactly across JS, WASM, native scalar, AVX2, AVX-512 and automatic GS execution. All 158 argmax observations and 144 generated token IDs matched the C reference. Each single-token decoder step invokes 11 generated graph programs with 77 lowered operations and no fallback operator on this model; their three distinct modules total 2,275 bytes (excluding the shared SIMD module and host runtime). It still performs 84 host input loads and 860 Math.exp calls. This is a small-model CPU observation, not a mobile-device or large-model benchmark. Regression tests exercise exceptional values, broadcasting, vector tails, dynamic validation errors, demand, shared memory and mixed compact/native execution.

#### Model-wide WASM residency and relocatable parameters

The optional `prepared-resident` strategy uploads unique immutable dense parameters once into a private, aligned prefix of a single WASM linear memory. Content identities deduplicate tied or equal parameters. Every compatible graph and token context uses the same model pool; the existing lifetime planner allocates scratch in a disjoint region after that prefix. Scratch grows to the maximum demanded graph layout, not the sum of layouts. The independent storage checker verifies parameter extents and scratch placement. Cached typed views are refreshed after memory growth; executions are synchronous and acquire an exclusive workspace lease. Outputs remain detached copies. Original compact GGML and other packed bindings are not expanded into the pool.

Generated modules take validated parameter addresses as function arguments rather than embedding layer-specific addresses. Their code remains reusable across layers with different weights. The model's embedding gather, decoder projections/feed-forward and output classifier share one region, including tied embeddings and the common epsilon. Model and context identity, numerical policies, and KV transaction semantics are unchanged. Existing CPU and prepared-host paths remain available. The CLI and MCP accept `execution: "prepared-resident"`; auto backend selection in this explicit mode chooses WASM SIMD. Originally the host parameters were retained to support other backends. The primary placement mechanism below now allows compatible CPU and WASM execution to share the same physical immutable payload. The strategy remains explicit because whole-model residency and hardware selection have not yet been calibrated for arbitrary model sizes and device budgets.

The extended Stories260K benchmark (`48 7 wasm-simd`) independently checks resident execution against all 80,896 reference GS logits, with all 158 C argmax observations and 144 generated IDs preserved. A 47-step decode removes 48,888,084 bytes of repeated dense parameter copies (1,040,172 per step); the one-time upload is 1,040,132 bytes including epsilon. Three distinct generated modules total 2,267 bytes. Their 11 invocations lower the same 77 operations per token, but host input loads fall from 84 to 26; 58 parameter addresses are passed instead. The shared linear memory reserves 1,114,112 bytes, with 1,040,144 bytes of immutable aligned parameter region and 13,216 bytes maximum scratch for the tested shapes. In that historical measurement the separate original host weight bytes were still resident; the primary placement extension below removes that duplicate in a compatible pool. These are logical payload/linear-memory counts, not process RSS. Seven-round decode medians for the three prompts were 14.86/14.48/15.75 ms (original compiled WASM) versus 14.60/11.39/18.82 ms (resident WASM). Latency improvements are not consistent on this small model; removal of repeated copies is the reliable observed effect. Metrics distinguish cold parameter upload, repeated copies, reserved bytes and compiled input loads. Regression tests cover growth, relocation, packed bindings, tied weights, branches, mixed execution and reentrant access.

#### Canonical CPU/WASM parameter placement

The immutable parameter handle now resolves through a private physical backing record instead of owning a permanently fixed host Float32Array. The identity and logical shape are unchanged. Prepared and dynamic CPU executors resolve the current backing when they execute, including when prepared before a migration. CPU kernels can consume typed views of WebAssembly linear memory directly. For a compatible resident pool, all allocations and uploads complete before the original primary records are replaced; the former GS-owned host arrays become unreachable. Identical handles supplied to the placement share one physical extent, and the decoder/classifier use one common normalization constant. Compact bindings retain their original storage and are not expanded into the primary dense region.

The same placement function serves the side-effect-free `planNativeTensorWasmResidency` and the actual `acquireNativeTensorWasmResidency` operations. It first reuses a compatible primary region if available (zero new allocation and zero upload), otherwise places previously unplaced parameters in a new shared primary region. Incompatible overlapping primary regions and explicitly requested copies are reported as replicas rather than silently changing existing physical addresses. The report separates the requested dense bytes, upload cost, additional page-rounded reservation and replica bytes. The current heuristic does not yet merge incompatible regions or choose a globally optimal CPU/GPU/NPU placement under a device memory budget.

A synchronous read lease protects borrowed backing views against relocation and memory growth, including host callbacks during execution. Growth refreshes cached views without changing parameter addresses or semantic identity. Prepared CPU bindings hold handles, not old arrays. All externally returned parameter values are detached from private backing storage. `describeNativeTensorParameterStorage` follows the actual physical backing records and distinguishes host dense, WASM dense, packed and deduplicated payloads; the language-model MCP describe operation includes primary and replica accounting. This is accounting for GS-owned immutable payloads, not caller arrays, temporary graph arenas, KV pages or process RSS.

Reproduce the independent-process memory experiment with `node --expose-gc scripts/benchmark-native-tensor-placement.mjs 1048576 auto` and the same command with `replicated`. On DE3 the 16,777,216-byte FP32 table required 16,777,216 bytes of primary payload with no replica, versus 33,554,432 bytes of primary plus replica payload in the replicated mode. Forced V8 GC measured exactly 16,777,216 fewer ArrayBuffer bytes after shared migration and zero released in the replicated mode. WASM linear memory and its page alignment are measured separately. The pre-existing CPU executor, JS and native CPU backends and resident WASM returned identical values. Regression tests also check a native matrix projection after growth, overlapping regions, aliases and reentrant attempts to change placement.

The Stories260K reference experiment was repeated with the new shared primary mode: all 80,896 logits matched across the tested GS backends, all 158 C argmax observations matched, and resident decoding again copied zero parameter bytes per step. The 1,040,132-byte dense parameter payload (including epsilon) is shared with CPU, with no persistent replica in this pool. Latency measurements remain mixed under the current server workload, so the established improvement in this milestone is memory ownership rather than a universal speed gain. A full hardware budget planner, reclaimable model-wide placement across incompatible regions, compact device kernels and mobile benchmarks remain follow-up work.

#### Model execution working-set admission

The same prepared-graph resolution and storage lifetime allocator now serve `planNativeTensorPreparedExecution` and actual execution. A preflight compiles metadata only, accepts existing immutable parameter handles, and calculates the aligned arena, output export bytes, dense parameter copies and backend/storage-layout identity without constructing a tensor workspace. Decoder layer plans share the exact binding construction and graph builders used by execution; tied layouts are counted once.

`planNativeLanguageModelStep` composes embedding, decoder and classifier layouts with current primary/replica parameter regions, page-rounded WASM residency, the temporary peak of cold parameter migration, score scratch, positional and output tensors, and existing plus prospective KV pages. A staged append conservatively allows one copy-on-write partial tail per layer as well as newly required pages. The MCP model operation `plan` counts shared physical pages across all open contexts once and can plan either a fresh context or an existing context. With no explicit execution strategy, available host and resident WASM candidates are compared by the estimated working-set peak, then parameter-copy cost. This is a memory objective, not a claim of optimal throughput. Explicit backend and execution choices remain supported.

An optional `memoryBudgetBytes` on a model step admits the selected plan before parameter placement or KV mutation. Generation accepts the same field (CLI `--memory-budget BYTES`); when the whole prompt does not fit, it tries progressively smaller prefill chunks and evaluates each against the current pages. If a subsequent decode step does not fit, generation returns its completed prefix and the `memory-budget` reason. The requested logits scope is preserved, and numerical execution is unchanged. MCP admission includes the physical KV pages of other open contexts. The model's original host/WASM strategies remain the default when no budget is supplied.

The reported peak is a selected-step live tensor/arena envelope, not a process-memory limit. It includes other pinned disposable resources and applies a scoped pressure target to shared reconstructible caches. It excludes caller-owned arrays, runtime metadata, native/JS overhead, unrelated authoritative state and other process allocations. Cold migration accounts for simultaneously live old and new parameter storage, but this is not a guarantee of immediate physical reclamation by the allocator/GC. Independent tests compare predicted arena reservations with the real prepared executors, verify packed/dense binding classes, prevent state advancement on failed admission, count divergent KV tails and compare budgeted prefill generation to full prefill. The disposable arena integration below extends this envelope to shared cache pressure. Other model architectures and physical device budgets remain separate development stages.

Reproduce the trained-model experiment with `node scripts/benchmark-native-language-budget.mjs stories260K.bin 128 1600000 8`. On the DE3 checkpoint, the full 128-token CPU prefill plan needed 1,831,684 bytes, while cold resident WASM needed 2,088,708 bytes. The bounded generation chose two prefill chunks, reached a largest selected envelope of 1,519,364 bytes and generated the same eight token IDs as the unrestricted JS reference. These numbers are planned payload/reservation accounting, not measured process RSS or mobile-device throughput.

#### Reclaimable prepared tensor workspaces

Prepared execution now separates a stable schedule from its replaceable physical workspace. Standalone CPU and WASM arenas register exactly once per shared schedule, backend and resource pool, using the existing `tensor-prepared-arena` resource kind. Allocation is accounted for and pinned before constructing the backing buffer; the pin spans input loading, kernel execution, memo lookup and detached output export, including exceptional exits. The resource pool may discard an idle arena, its typed views and bound WASM instances. The verified schedule, immutable parameter handles and at most the ordinary and memo-guarded compiled modules remain available; a later call reconstructs the backing and rebinds the code. Bindings to a physical body are weakly keyed, so an old prepared handle cannot retain the released arena. Descriptions distinguish planned reservation from actual resident bytes and report reconstruction/reclaim counts. A model-wide WASM region contains authoritative immutable parameters and its linear memory cannot be shrunk independently; it is not registered as disposable scratch.

The language-model preflight reports existing pinned disposable bytes and a cache-pressure target derived from the explicit working-set budget. Model execution temporarily applies that target to the common resource pool, with nested scopes taking the smaller allowance and restoring the configured allowance on exit. Idle tensor arenas, computation memo entries, relation indexes and other registered reconstructible storage use the same existing reclamation order. Active clients remain pinned. This is a soft disposable-cache target rather than a hard allocator or RSS cap: pinned clients can temporarily exceed it, JavaScript collection may be delayed, code/metadata overhead is not counted and unrelated authoritative state is not automatically discovered. The selected plan and actual resource-pressure telemetry report these costs separately. KV state and immutable model weights are not disposable pool entries.

Reproduce the memory experiment with `node --expose-gc scripts/benchmark-native-tensor-resources.mjs stories260K.bin`. Four independent prepared CPU arenas reserved 41,943,040 bytes (40 MiB). Setting the isolated disposable pool allowance to zero removed all four backing allocations; forced GC reduced V8 ArrayBuffer bytes by exactly 41,943,040. Rebuilding a four-MiB arena produced the expected detached output. On the trained Stories260K checkpoint, transitioning from 128-token prefill to a budget-selected single-token step reduced retained disposable workspace bytes from 428,272 to 5,872, releasing 422,400 bytes (98.63%). All 1,024 checked logits matched the ordinary execution, the immutable parameter payload was unchanged, and the selected context retained its KV pages. These observations establish memory reclamation and numerical parity, not a universal latency benefit. Frequent eviction can cost reconstruction time; the measured retention policy below addresses this tradeoff.

#### Measured shared resource retention

The shared pool supports fixed `policy: "adaptive"` and `policy: "lru"` for direct comparison, plus the automatic policy described below. A client observes measured or estimated nanoseconds of avoided work. Its accumulated benefit decays exponentially over logical demand events (default half-life 32 events); the eviction score is remaining benefit divided by currently accounted bytes. Explicit priority tiers and active pins retain precedence, and unmeasured clients keep recency ordering within their zero-score class. For stable indivisible workspaces the demand history survives eviction. For changing aggregate clients the estimate is reduced proportionally when their accounted bytes shrink. The heuristic is not a proof of optimal cache placement or an actual measurement of lost execution time.

Prepared tensor workspaces observe a smoothed cost of arena reconstruction and WASM instance binding, excluding first compilation and actual tensor kernel evaluation. The adaptive tensor computation memo contributes its measured kernel-versus-copy savings through the same resource-client interface. No second resource pool or separate eviction coordinator is required. Pool diagnostics report measured clients, aged utility, cumulative estimated evicted utility and peak accounted bytes; workspace diagnostics distinguish measured reconstruction samples from estimated savings on reuse. Custom pools are weakly keyed by the prepared-plan cache so retired pools do not persist solely because a compiled plan remains reachable.

Pinned temporary reservations outside a scoped execution budget may temporarily exceed the configured disposable-cache allowance. Retention is decided after release, so a one-use workspace does not first evict a more valuable resident merely because its current computation needs a buffer. An indivisible workspace larger than the entire allowance is discarded before feasible smaller entries. Both LRU and adaptive modes share these reservation rules. A scoped model budget still trims eligible caches before allocating the pinned workspace; active data cannot be evicted. These are soft, accounted payload limits, not process RSS guarantees.

Run `node scripts/benchmark-native-resource-retention.mjs wasm-simd 7` (and `js 7`) for identical synthetic sequences of actual compiled projection requests. Every output byte digest agreed across both policies in each trace; the matrix shape distribution changes, not the mathematical operations. On DE3, three WASM pages (196,608 bytes) were retained, with an accounted temporary peak of four pages (262,144 bytes) for either policy. Seven-round median rebuild counts and elapsed execution times were:

| Workload | LRU rebuilds | Adaptive rebuilds | LRU ms | Adaptive ms |
| --- | ---: | ---: | ---: | ---: |
| Frequent decode shapes with varying prefills | 72 | 18 | 15.76 | 6.03 |
| Changed popular shapes | 56 | 37 | 10.24 | 8.87 |
| Uniform cyclic shapes | 108 | 96 | 20.87 | 20.49 |

The JS workload has a smaller byte allowance (9,984 bytes because CPU buffers are not rounded to WASM pages). The seven-round JS rebuild counts were 27/58/108 under LRU and 18/65/74 under adaptive. The first trace improved from 15.86 to 13.92 ms, the second regressed from 22.04 to 24.17 ms, and the third regressed from 24.65 to 35.57 ms. A separate nine-round repeat gave 14.64/18.51/26.51 ms versus 12.86/18.60/26.36 ms and adaptive rebuild counts 18/66/74. Thus reduced reconstruction counts do not establish a universal latency advantage; measured rebuild cost, demand shifts and whole-request effects still need feedback-based policy selection. These are projection experiments, not full-model or mobile throughput measurements. The existing trained Stories260K reclamation benchmark was also repeated with identical 1,024 logits and 422,400 released cache bytes.

#### Counterfactual retention feedback

The default resource-pool policy is now `auto`. It starts with measured adaptive retention. After contention begins on a serialized stream of fixed-size atomic clients whose observations represent one request each, it seeds two shadow resident sets from the actual accounted state. The shadows reuse the real eviction comparator, including explicit priority tiers and oversized indivisible allocations. Each stores only client IDs and byte counts, not payloads or independently executed graphs. A common-case single eviction uses linear minimum selection instead of sorting. The default metadata capacity is 256 resident IDs per policy. Before the first contention no resident shadow metadata is allocated. The two estimates use the same observed reconstruction cost per request; they are counterfactual costs, not measured times for two independent executions.

A 32-observation trailing window forgets completed workload phases. After at least 16 observations, the selector compares the alternatives every eight observations and changes policy if the alternative's estimated restoration cost is at least 10% lower. Switching changes subsequent eviction decisions, not the current authoritative state or physical residency. A generation marker invalidates replay across nested pins, resized allocations, external accounting changes and incompatible mixed resources. Scoped budgets and changing capacity also reset the estimates. Such conditions use the existing measured adaptive policy rather than comparing invalid counterfactuals. Fixed policies do not allocate replay histories. Explicit pinning, reclamation semantics and numerical execution are unchanged.

The deterministic phase-change test uses fixed request costs and a two-resource capacity. The three phases produce adaptive/LRU/adaptive selection, with 102 actual rebuilds and 406,000 ns of assigned restoration cost, versus 122 and 506,000 ns for fixed adaptive, and 184 and 5,376,000 ns for fixed LRU. This is a controlled cost model, not a wall-clock speedup. A separate 516-request trace varies object size, priority and oversize behavior. Both shadow miss counts and cost totals agree exactly with independent fixed-policy runs over the 512 observations after the shared seed. The regression suite checks lazy activation, metadata bounds, invalidation, nested leases and cleanup.

The extended `scripts/benchmark-native-resource-retention.mjs` rotates all three policies after warmup, verifies output byte digests, and includes a scheduler-only control without tensor allocation or computation. In a seven-round DE3 run, median WASM elapsed times for the 516-request changing-phase trace were 41.36/26.80/25.51 ms for LRU/adaptive/auto respectively, with 147/54/56 rebuilds and two median automatic policy switches. On JS the corresponding times were 109.28/109.22/106.13 ms and 273/269/263 rebuilds. Repeated runs vary: another WASM run gave 75.66/63.53/68.68 ms and 147/71/85 rebuilds. Other request mixes can favor either fixed policy. The scheduler-only control in that run measured 165 vs 182 ns per request for fixed adaptive vs auto without contention (zero shadow entries), and 265 vs 622 ns with contention (six shadow entries). These are synthetic local observations, not a guarantee of latency improvement. Feedback currently optimizes estimated restoration cost under the existing disposable byte allowance, not the end-to-end latency or all model resources. Mixed/overlapping clients, scoped model-budget admission, GPU/NPU resources and a feedback controller for whole-request cost remain further work.

#### Original-layout GGUF import and real Qwen validation

The GGUF v2/v3 reader validates file bounds, aligned tensor descriptors, split numbering and tensor counts before reading any payload. It keeps the index separate from the bytes, omits large tokenizer arrays unless explicitly requested, and supports bounded row and outer-dimension matrix reads. The compact layer retains the exact GGML blocks and a content identity, including F32, F16, BF16, Q8_0, Q4_K and IQ4_NL layouts. The CPU kernel decodes a bounded tile of at most 256 elements and preserves ordered FP32 dot accumulation. The portable reference follows the same contract; no activation requantization is implicit. Original-layout column gathers and projections share one tied vocabulary parameter, avoiding a transposed or expanded copy.

The dense Qwen3 adapter compiles through the existing native language model, not a separate model executor. It adds per-head Q/K RMSNorm before RoPE, validates architecture dimensions and parameter names, and uses the existing paged KV, grouped attention and SwiGLU graphs. Generation accepts token IDs; full Qwen BPE and chat-template support remain separate frontend tasks.

The existing GlobalSystem AI Cloud model cache provided the real Qwen/Qwen3-0.6B-GGUF checkpoint at revision `23749fefcc72300e3a2ad315e1317431b06b590a`. All 28 layers and 310 tensors loaded from 639,446,688 file bytes. Unique resident parameter payloads totaled 633,495,552 bytes versus 2,384,199,680 bytes of FP32 equivalents. The prompt IDs [785,6722,315,9625,374] (The capital of France is) produced IDs [12095,13,576,6722] in both GS and the previously pinned llama.cpp b13001 reference. The generated text was " Paris. The capital". The reference used a local one-thread CPU server with no GPU offload, stopped after the experiment. GS executed 197 compact projections per step with zero dense parameter-copy bytes; the final integrated run measured 1.215 s load, 2.506 s prefill and 0.908 decode tokens/s. The reference reported 17.774 decode tokens/s. This is one short greedy parity experiment, not a general quality evaluation or a strictly identical arithmetic/timing comparison.

The previously pinned ggml-org/Qwen4-35B-A3B-GGUF revision `06c1bf24df22f0045948928730f4ac8169a81f30` was also inspected in place: three Q4_K_M shards totaling 32,897,838,496 bytes and 882 indexed tensors, with a metadata-only first shard. All source formats were recognized. Independent local GGUF/NumPy decoding matched sampled rows in all five present formats (Q4_K, IQ4_NL, Q8_0, BF16, F32) and all 512 ordered FP32 outputs of expert zero of `blk.0.ffn_gate_exps.weight`. That expert occupies 589,824 compact bytes versus 4,194,304 dense bytes. Only the selected expert and rows were loaded, not the entire large model. The qwen4exp architecture has additional model-specific state and routing; it is not yet executable end to end through the dense Qwen3 adapter. The original runtime, pinned weights and prior MTP experiment evidence are retained as independent baselines.

The initial exact native column-tile kernel shared the physical 32-value group across Q8_0, Q4_K and IQ4_NL. It decodes original blocks in AVX2 registers, transposes 8-by-8 tiles and uses each lane for a separate output column, so each output retains its original ordered binary32 reduction. Up to four input rows share a decoded tile; the initial dispatch used the bounded per-column decoder for batches above sixteen rows. OpenMP places disjoint column ranges on independent workers and preserves the floating-point environment. No activation quantization, fused multiply-add, model repacking or changed numerical policy is implicit. The process budget is configurable with `GS_CODE_TENSOR_THREADS`; the initial automatic heuristic uses up to two threads for decode and four for multi-row prefill, with a work threshold and available CPU capacity. This is a placement heuristic, not a semantic property. Hardware reports expose tiled calls, parallel calls and actual maximum worker count.

On DE3, a previous same-model run before the new kernel measured 0.947 decode tokens/s. The initial AVX2 column-tile and prepared-schedule comparison against single-thread scalar execution checked all 607,744 logits for the four generated positions of the Qwen3-0.6B prompt above. No values differed under `Object.is`. Seven short trials with thread budgets 1, 2, 4, 8, 4, 2, 1 measured 4.43, 8.85, 7.46, 10.10, 8.13, 9.63 and 5.22 decode tokens/s, respectively; zero dense parameter copies were reported in all trials. Repeat measurements on the concurrently loaded server varied substantially, including a two-thread run at 3.46 tokens/s. The best speedup is not a guaranteed throughput or an isolated kernel-only comparison because reusable graph scheduling also changed. Reproduce the exact scalar comparison using `scripts/benchmark-native-tensor-llm.mjs` with `--thread-sweep 1,2,4,8,4,2,1` and `OMP_WAIT_POLICY=PASSIVE`. A real Qwen4 expert projection also matched all 512 values; the 10-run median for the 589,824-byte compact expert was 0.659 ms with one thread and 0.445 ms with two. Tests cover all three quantized formats, unaligned column tails, activation batches, signed zeros, subnormals, nonfinite inputs and alternate thread partitions.

#### Compact-code transpose and unbounded prefill tiling

The subsequent native implementation transposes 8-by-8 byte tiles before widening them. Four packed 128-bit registers hold two input positions each; vectorized scale conversion and lane-wise code decoding then produce the same ordered FP32 products. Q4_K retains its separate rounded scale, minimum and subtraction; IQ4_NL uses the original lookup table. The same column-lane schedule handles BF16 and FP16 through word transposition before widening, and original FP32 columns through direct float transposition. For all six GGML codecs, the tiled path now covers arbitrary batch lengths by successive groups of at most four activation rows, with scalar tails for incomplete dimensions. F16C and AVX2 capabilities are detected independently; the prior kernel and bounded reference paths remain available. No weight layout conversion, additional activation quantization, changed reduction order or FMA is introduced. Native reports distinguish compact-code tile calls from legacy tile calls.

The paired original-weight benchmark `node scripts/benchmark-native-tensor-qwen4.mjs model.gguf auto --compare-kernels` evaluates ten representative Qwen4 matrices or original column/expert slices with one and three activation rows and a seventeen-row prefill, at one and two worker threads. Each of the 60 configurations alternates the original and compact variants seven times, checking every output against the independent ordered JS packed reference. All checks passed. Representative one-worker medians (old/new, ms) were 1.571/0.108 for the FP32 expert router, 6.103/0.377 for BF16 hyperconnection down/injection, 0.313/0.208 for a Q4_K expert gate, and 0.203/0.147 for an IQ4_NL embedding-table slice treated as a matrix projection. The seventeen-row Q8_0 recurrent QKV projection with two workers improved from 174.776 to 12.358 ms because the old dispatch fell back to per-column reduction above sixteen rows. These are resident-matrix results, not model generation throughput. The complete model still uses PLE table rows for lookup rather than projecting the entire table.

A separate full-model four-token comparison at the same 256 MiB cache and two-thread budget verified the SHA-256 of each complete 248,320-value FP32 logit vector against the pre-change execution (993,280 values; identical greedy IDs). Across these sequential shared-host runs, aggregate CPU time for prefill plus three decode steps decreased from 29.723 to 24.501 seconds, while decode wall time changed from 20.656 to 10.630 seconds. Source read payload was identical (13,655,986,688 bytes). The wall-time ratio is affected by concurrent server activity and is not a guaranteed causal speedup. Tests exercise all six formats, signed zeros, subnormals, nonfinite values, odd dimensions, batches through sixty-five rows, explicit old/new variants and multiple worker partitions.

#### Sparse expert demand and resident compact matrices

The sparse FFN composition reuses the canonical tensor graph and prepared arenas for routing, expert SwiGLU projections and the sigmoid-gated shared expert. The routing policy specifies ordered FP32 softmax, descending rounded probability with an expert-ID tie break, selected-weight normalization, and rank-ordered weighted output accumulation. This is the explicit GS numerical policy; it is not a claim of bitwise equivalence with every external fused MoE engine. Experts are requested only after routing. Each selected expert's rows can share a projection batch; the reducer consumes each token's available rank prefix and releases completed result blocks. Parameter handles are bound temporarily to a prepared schedule so the graph cache cannot retain evicted weights. Single-token execution holds one expert output row for reduction instead of all selected outputs.

The common GGUF reader exposes a source-bound compact matrix cache. It checks the opened file snapshots even on hits, validates outer slice indices, evicts least-recently-used matrix keys before admitting new payloads, deduplicates retained content identities, and bypasses matrices larger than the configured byte budget. Cache capacity is a placement resource, not a semantic property. The report counts retained compact payloads, logical source reads and evictions separately from OS page cache, transient reads, live caller handles and process RSS. No second checkpoint or expanded on-disk weight copy is produced.

The Qwen4 adapter binds the original router, three routed expert matrices, three shared expert matrices and shared sigmoid gate of each of the 40 layers. On the existing Qwen4-35B-A3B Q4_K_M checkpoint, routing selected 8 of 256 experts per row. The first layer's compact FFN parameters total 458,432,512 bytes; one selected set required 19,603,456 bytes, including router and shared expert. On DE3, a first execution took 99.78 ms, and five warm executions had a median of 13.10 ms with no new payload reads. Four identical synthetic rows executed in 22.73 ms grouped versus 56.74 ms individually (five alternating trials); the same 32 expert assignments were scheduled as 8 versus 32 calls. All outputs matched. Four different synthetic rows selected 30 distinct experts across 32 assignments, also with exact grouped/individual agreement. The layer-zero router choices, all eight normalized weights and all 2,048 outputs independently matched local GGUFReader/NumPy dequantization and ordered FP32 arithmetic bit for bit.

The `--verify-all` experiment compared all 81,920 outputs and routing results of the 40 FFN layers against the GS scalar reference using the same synthetic hidden row independently at each layer. No mismatches occurred. Primary payload reads totaled 784,138,240 bytes against 18,337,300,480 bytes of all FFN weights. Reference execution reread zero bytes with the admitted working set. Peak retained compact cache payload was 67,067,904 bytes at a 67,108,864-byte capacity. This is not a full model pass or a total RAM measurement. The timing experiment does not compare with an optimized external MoE runtime; real routing locality, end-to-end model throughput and output quality remain to be measured.

#### Fixed-size gated recurrent state

The native recurrent composition binds Q/K/V/Z and beta/alpha projections to the existing compact tensor graphs. Full-model comparison identified a semantic difference between the older IK reference and the actual llama.cpp b13001 GGUF layout. The canonical Qwen4 contract (`gdn-contiguous-v1`) reads contiguous Q, K, V, Z sections and contiguous beta, alpha sections, maps value heads to key groups by modulo, and normalizes Q/K with RMSNorm(epsilon/headWidth) times the inverse square root of head width. Gated delta recurrence decays the state, retrieves with the key, computes the beta-scaled residual, updates the state, then reads with the query. There is no second normalization or state clamp. The earlier grouped IK recurrence remains a distinct, explicitly named `ik-grouped-v1` semantic variant, with a different semantic hash. The final projection uses per-head RMSNorm and a sigmoid gate. Native and JS backends share the GS ordered FP32 contract; the optimized external engine may use FMA and a different reduction implementation.

The state matrix is key-major with independent contiguous value rows. Native scalar, AVX2 and AVX-512 kernels preserve each row's ordered reduction and the selected recurrence variant; the host JS reference uses the same arithmetic. WASM can execute supported projection graphs while the state transition remains on the host reference. A new transition writes into a fresh state matrix directly from the prior immutable matrix, then may update the staged matrix in place for subsequent rows. There is no preliminary full state matrix copy. The short convolution history is copied once per step. Sessions publish the new state only after the complete computation succeeds, support revision checking, parameter-bound checkpoints, reset and shared-state forks. An exported state is a detached copy; a checkpoint does not retain an entire token history. The fixed persistent state accounting excludes the shared zero template, temporary old/new state coexistence, model weights, tensor scratch and OS/allocator overhead.

The Qwen4 GGUF adapter validates every recurrent binding and shares the same open file set and compact matrix cache with sparse FFN execution. The original model has 30 recurrent layers, with 16 key groups, 32 value heads, head width 128 and a four-tap convolution over 8,192 channels. Each persistent state uses 2,097,152 matrix bytes and 98,304 history bytes (2,195,456 total); all 30 states total 65,863,680 bytes (62.8125 MiB), independent of context length. The remaining ten attention layers and PLE state are not included. Forks of an unchanged context share physical state buffers. One recurrent layer has 36,045,568 compact parameter bytes; the 30 layers total 1,081,367,040 bytes, loaded selectively through the existing GGUF cache.

The earlier IK-variant component measurements are historical, not evidence of the canonical Qwen4 recurrence. On DE3 that three-row synthetic-input benchmark of real layer zero measured 17.61 ms median over five native runs versus 523.28 ms for the scalar JS reference, after parameter loading. This measures the complete recurrent component including its projections, not a kernel-only speedup or comparison with an optimized external model engine. The initial cold execution took 145.61 ms. A warm incremental step took 13.34 ms with zero new parameter reads and no preliminary matrix copy. The all-layer sweep independently evaluated the same three hidden rows at each of the 30 layers, comparing 184,320 output values, 15,728,640 matrix values and 737,280 history values against the JS backend, with exact agreement. Batched and per-token execution also agreed exactly for layer zero. Independent `scripts/verify-qwen4-recurrent.py` uses the existing GGUFReader and NumPy to dequantize source weights and evaluate the scalar-compatible contract independently; all 6,144 outputs, 524,288 state values and 24,576 history values matched bit for bit at layer zero. The updated NumPy verifier evaluates the canonical contiguous layout; the subsequent layer-zero test again matched 6,144 outputs, 524,288 matrix values and 24,576 convolution-history values bit for bit. Full-model generation is reported separately below.

#### Wide residual and hashed per-layer embeddings

The Qwen4 wide residual consists of four 2,048-element streams. A common hyperconnection graph performs independently weighted RMS normalization, one original-layout merged down/injection projection, scaled low-rank SiLU activation, an up projection with sigmoid gates, and ordered stream averaging. Residual injection applies a scaled sigmoid per stream; the output-only mixer omits injection. All 81 mixers (two per layer and one final mixer) bind through the same compact tensor executor and GGUF cache. No alternative matrix engine or duplicate transposed checkpoint is needed.

The PLE component is at layer 1 of the pinned Qwen4 checkpoint. Exact unsigned 64-bit product/XOR hashing selects sixteen rows for each token (eight heads for each of the 2-gram and 3-gram). EOS cuts earlier context. Only the previous two token IDs are retained for continued hashing. The source table contains 160,003,584 rows of 128 IQ4_NL elements (11,520,258,048 compact bytes). The GGUF reader and its source-bound cache now admit validated contiguous column ranges, including one-row reads from embedding tables, with a canonical full-range key. The PLE lookup reads 72 compact bytes per demanded row, at most 1,152 bytes per token before cache reuse. Key and value projections, grouped normalization, signed-square-root sigmoid gates and the gated residual are evaluated by the common tensor composition. The dilated causal convolution retains nine chronological rows (294,912 activation bytes), plus at most eight token-history bytes. Immutable history rows share physical payloads between branches; only newly retained rows are copied. Decoded convolution parameters and temporary graph buffers are accounted separately from this persistent state.

The composed recurrent block executes PLE where present, attention mixing, DeltaNet, residual injection, FFN mixing, sparse MoE and the second residual injection. Token-prefix sessions run the consecutive initial recurrent blocks together, staging all component states and publishing only after the entire prefix succeeds and the source is unchanged. Fork and restore share immutable checkpoints. The adapter retains a single GGUF source and compact cache across these components.

On DE3 the original Qwen4-35B-A3B checkpoint was tested with token IDs [785,6722,315]. Three PLE positions used 48 table rows, reading 3,456 compact payload bytes on the first execution and zero on a warm repeat. The 81-mixer sweep matched 165,888 mixed outputs and 320 injection coefficients exactly against the JS reference. The complete three-layer recurrent prefix matched 24,576 output values, 1,572,864 recurrent matrix values and 147,456 convolution/history values in native versus scalar and batched versus single-token execution. Checkpoint restore reproduced continuation outputs. One measured three-position prefix run took 997.13 ms with native execution versus 4,109.12 ms with the JS backend; three individual steps took 1,636.95 ms. These short component timings include the particular cache state and are not full-model throughput or a comparison with llama.cpp. The compact cache was configured at 128 MiB. Independent GGUFReader/NumPy verification with five tokens including EOS matched all 80 hash selections, input embeddings, low-rank and output mixers, residual injection, PLE gates, output and retained history bit for bit under the GS arithmetic policy. These prefix timings precede the recurrence-layout correction. The consecutive recurrent-prefix API remains available as a component test.

#### Compressed attention and full-model token generation

The QSA component binds all ten attention layers to the same source and compact matrix cache. It normalizes gated query and key projections, rotates the partial head, and retains original K/V in shared pages. A causal index stores one normalized, rotated mean key per completed four-token block, with an incremental sum for the unfinished tail. Once 512 full blocks exist, only the top 512 blocks (2,048 positions) plus the causal incomplete tail participate in attention; before the budget is exceeded all visible positions are used without index-query ranking. Index ranking uses scaled rectified head scores and deterministic ties. The common KV attention kernel consumes sorted selected page ranges without copying dense context or multiplying masked positions. The index needs one quarter of the raw completed-block key payload; this is not a fourfold compression of the original K/V cache. The real-weight sweep matched 61,440 QSA outputs and 30,720 K/V values across ten layers, and batch/split parity. A separate reduced-budget graph (topK 4, not the production 2,048) with actual layer-three weights matched 26,624 outputs and selected 59 of 91 causal positions. The production threshold is also covered by a small-geometry test.

Full hybrid sessions now stage all 40 blocks and the tiled output classifier together; a failed step publishes no new session state. Forks share immutable checkpoints. Qwen3 and Qwen4 use the common greedy token-session driver and existing `native-gguf-generate` CLI. The pinned Qwen4 checkpoint, unchanged from revision `06c1bf24df22f0045948928730f4ac8169a81f30`, produced [11751,13,561,6511] (" Paris. The capital") from official tokenizer IDs [760,6511,314,9338,369] ("The capital of France is") in both GS and independent llama.cpp b13001 commit `fb8774a79f7138415cb6d48d5fc85c632bfcdc0f`. The sets of top-five IDs matched at every step, with a different order among two nonwinning candidates at the final step. The two-thread GS experiment with a 256 MiB compact cache took 10.872 s prefill and 5.651, 6.720, 6.016 s for the three decode steps (0.163 decode tokens/s). The four-thread external reference measured 0.643 s prefill and 0.782 s for three decode steps (3.838 tokens/s). These are one-prompt results with different threading, numeric policies, and residency; not a general quality or apples-to-apples speed comparison. GS read 4,525,871,872 parameter payload bytes at prefill and 3,273,072,384 per decode step, with no cache hits in this sequential scan; the metric counts source reads, not physical disk I/O. The compact cache peaked at 268,427,776 bytes and excludes live temporaries, state and OS file cache. Reproduce generation and QSA checks using `scripts/benchmark-native-tensor-qwen4.mjs`. No full-context external QSA equivalence has yet been measured.

#### Source-bound matrix residency and cyclic admission

The shared GGUF reader now reads directly into a private, unpooled owned byte allocation, rather than copying an intermediate read buffer. A bounded range-identity index retains the actual SHA-256 computed on first demand, keyed by physical range, format and logical shape. A repeated read can reuse that identity only while the open descriptor's device, inode, size and nanosecond mtime/ctime remain unchanged, checked before and after reading. The returned weights remain detached from the file. A changed source is rejected; this is a checked ordinary immutable-file snapshot contract, not a claim of protection against privileged undetectable source tampering. No mmap truncation fault, duplicate checkpoint or persistent hash cache is required.

The matrix cache defaults to bounded frequency-based reuse admission, with an explicit LRU comparison policy. Demand history ages periodically, equal-frequency residents are retained instead of displaced by a scan, and admission identifies a sufficient set of lower-frequency victims before eviction. Aliases share one payload and are resolved before capacity admission. Payload and metadata counts are bounded separately. The same implementation serves original dense, expert and embedding ranges; placement does not change content identity or numerical semantics.

On DE3 the real Qwen4 four-token experiment at 256 MiB and two CPU threads initially measured 0.119 decode tokens/s before these changes and 0.326 after them (2.73x, sequential runs with variable shared-host load, not an isolated causal speedup). A subsequent same-code LRU/reuse comparison measured 0.238/0.259 decode tokens/s, with 993,280 output logits bit-identical and all generated IDs [11751,13,561,6511] unchanged. LRU performed 9,245 evictions and had zero hits; reuse performed 335 evictions and 364 hits, saving 689,102,336 bytes of source reads. Total requested payload read fell from 14,345,089,024 to 13,655,986,688 bytes. Both policies hashed only 5,058,492,928 bytes of actual source data; repeated range digests avoided hashing the remaining read payload. The retained compact cache reached its 268,435,456-byte cap; metadata, live callers, temporary allocations and OS page cache are separate. Reproduce with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4.mjs model.gguf auto --compare-cache --capacity-bytes=268435456`. These four-token timings do not establish general throughput. The remaining repeated source demand is approximately 3 GB per decode step at this cache capacity.

#### Shared disposable residency and observed model demand

GGUF matrix caches now participate in the process's common native resource pool, alongside prepared tensor arenas and other reconstructible resources. The cache's local capacity is an upper bound; the effective shared budget and competing clients determine retention. Reclamation releases complete deduplicated payloads, starting with lower-frequency residents, without changing source identity, recurrent state or generated values. Previously returned immutable handles remain valid. Source closure releases its cache registrations, including caches opened directly on the source. The bounded demand history reports logical bytes by distinct observed range key and by keys observed at least twice since aging; these are not a union of overlapping physical file intervals. Hits report estimated avoided load time based on observed prior miss cost, not a measured counterfactual. Cache payload accounting excludes live caller handles, transient reads, metadata and OS page cache. Library callers can configure the common pool or explicitly supply a separate cache pool. The existing GGUF CLI commands accept `resourceBudgetBytes` for the common disposable budget and `capacityBytes` for the compact matrix cache; explicit cache-only capacity retains the previous workspace allowance in the one-shot CLI.

A real Qwen4-35B-A3B four-token experiment on DE3 with two CPU threads compared 256 MiB and 4 GiB local compact caches under total disposable budgets of 320 MiB and 4,160 MiB. Both runs generated [11751,13,561,6511] and matched all 993,280 logits bit for bit. The three decode steps requested 9,130,114,816 and 875,833,088 source payload bytes respectively (90.4% less); the final step requested 3,004,636,928 and 201,723,136 bytes. Decode CPU time was 14.047 and 6.714 seconds; wall time was 15.029 and 4.840 seconds (0.200 and 0.620 tokens/s). The larger cache is a materially different memory allocation, not an equal-memory kernel speedup. Across the run the distinct range history accounted for 5,058,492,928 bytes, of which 3,460,633,088 were requested repeatedly. Peak compact residency stayed within its configured limit and common resource accounting reported zero over-budget bytes at the end of both runs. Pressure tests reduce the available budget to zero, verify detached weights and complete hybrid-session continuation, then restore capacity. Reproduce with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4.mjs model.gguf auto --compare-residency --capacity-bytes=4294967296`. No file mapping or duplicate checkpoint is required. These experiments do not measure physical disk I/O or total RSS.

#### Layer-major waves across independent model sessions

A Qwen4 adapter exposes `stepBatch([{session,tokens,expectedRevision?},...],{backend,groupTokens,logits,tileColumns})`. Each member is an existing full language session with its own length, recurrent matrix, convolution history, PLE history and causal KV/index. Stateless hyperconnection projections, GDN input/output projections, QSA input/output projections, the routed/shared FFN and the output vocabulary projection execute over joined rows; expert routing retains the original per-token rank order. Conditional QSA index-query projection is evaluated only for sequences that need it. Stateful transitions receive only the projected rows belonging to their sequence. Adjacent row views are coalesced without copying. The same staged block executor and recurrent/QSA projection paths implement single-session steps. Common projection and placement metrics belong to the wave, not to every member. Independent results retain individual logits, routing and state-transition metrics. The entire wave is published only after all layers, classifier, source and revision checks succeed. Failed or stale requests leave every original session unchanged; cross-source or duplicate session handles are not admitted.

The initial layer-major implementation shared mixers, FFN and the classifier but left recurrent/attention projections per session; on two real prompts it reduced reads but increased decode CPU time. Joining the input/output projections of all 30 GDN and 10 QSA layers addressed this additional duplication. The resulting original-weight benchmark `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456` compares separate full-model steps with three layer-major waves for the independent official-tokenizer prompts "The capital of France is" and "Two plus two equals". Both routes produced [11751,13,561] and [2943,13,271], respectively, with all 1,489,920 FP32 logits and every selected expert ID/weight identical. Under the same 256 MiB compact cache and 320 MiB disposable budget, requested source payload fell from 20,669,185,280 to 12,325,901,312 bytes (40.4%). Selected distinct expert loads fell from 3,183 to 2,595 and classifier tile calls from 186 to 93. Decode CPU time fell from 20.570 to 14.043 seconds (31.7%); aggregate decode throughput in that pair of runs was 0.139/0.246 tokens/s. Prefill CPU time was 20.915/17.456 seconds, but wall time was 27.759/30.248 seconds, illustrating variable shared-host scheduling. The benchmark measures two requests, not single-request latency, and does not claim general throughput or RSS. Synthetic mixed-length contexts, causal selection across the compression threshold, both GDN numeric variants, all available backends, explicit stale/duplicate requests and late classifier failures are covered by regression tests. Stateful PLE computations remain per request. Dynamic service-side batching and device-distributed execution are future integration tasks.

#### Dynamic language dispatch

The hybrid adapter now exposes `createDispatcher(options)`. The dispatcher admits immutable token batches into a bounded asynchronous queue, captures the expected session revision, groups compatible execution options and chooses the oldest pending route first. The same layer-major executor implements both single and shared waves. Configurable request, row and logit-payload targets bound grouped wave sizes; an individually oversized step runs alone. Queue request/token limits are separate from the wave targets. A queued request can be cancelled, and an invalid or stale request is removed before execution. The actual batch transaction publishes all participating states or none. A running synchronous kernel is not preempted by queue cancellation. Queue delay is a scheduling target, not a real-time deadline. These controls count logical rows and output payload, not the complete live recurrent/KV state or process RSS; matrix retention and disposable workspace remain in the common native resource pool.

The existing asynchronous greedy generation driver submits its individual model steps to this same queue. It does not need a barrier between independent generations: active requests can arrive or complete independently. Per-request metrics report their wave IDs, queue duration and shared execution duration; physical source reads and execution time are counted once at the dispatcher. There is one canonical shared MCP socket endpoint implementation, extracted from the existing resident compiler transport. A model owner can serve multiple independent clients through the same dispatcher, while each connection has its own token-context handle table. Disconnect releases the connection's contexts and cancels queued work; closing the model closes its dispatchers. The prior compiler connection command remains compatible.

Start an original-weight Qwen4 owner with `node src/mcp-stdio.mjs --native-gguf model.gguf --socket /path/to/private-directory/model.sock --capacity-bytes 268435456`. Use the existing owner-private Unix socket directory convention and connect each MCP agent with `node src/mcp-stdio.mjs --connect /path/to/private-directory/model.sock`. Without a socket the same mode serves a single stdio connection. `gs_language_model` manages independent contexts (open, step, fork, release, describe, dispatch); `gs_language_generate` takes explicit model tokenizer IDs. The owner accepts `--resource-budget-bytes`, `--max-batch-requests`, `--max-batch-tokens`, `--max-output-bytes`, `--max-wait-ms`, `--max-queued-requests`, and `--max-queued-tokens`. Native Qwen4 tokenization and cross-machine transport are not implemented by this mode.

Reproduce the real two-client experiment with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456 --dispatch`. The two independent official-tokenizer prompts generated [11751,13,561] and [2943,13,271] through both sequential generation and concurrent MCP generation. All six submitted steps completed in three shared waves (13 input rows), with no failures/cancellations. Total demanded source bytes were 20,654,077,696 versus 12,322,362,368 (40.3% less), and CPU time was 44.489 versus 36.110 seconds (18.8% less). The common compact-cache peak remained 268,435,456 bytes. Queue time summed over six requests was 7.707 ms in the measured run, with a 50 ms collection target and two-request wave target. Wall time was 36.201 versus 44.580 seconds; this paired run on the shared DE3 server did not establish a wall-time gain. The transport benchmark compares greedy IDs; the preceding direct batch benchmark and synthetic mixed-context tests establish the separate exact-FP32 evidence. Synthetic regressions cover queue limits, stale revisions, cancellation, different routes, unequal generation lengths, error atomicity, two real MCP connections and the unchanged shared compiler transport.

#### Exact hybrid language checkpoints

Unlike an ordinary attention-only context, the recurrent and PLE state at a later position cannot generally be truncated to recover an earlier state. The shared generation driver therefore accepts an engine-owned exact-checkpoint cache: it restores only a complete stored ancestor whose token IDs agree with the requested prefix. A longer checkpoint is not evidence of an earlier boundary. Exact endpoints restore detached last-token logits without executing the model; extensions evaluate only the remaining suffix. Retention records the actual evaluated prompt and generated endpoints, never an unevaluated sampled token.

The Qwen4 model owns one such cache shared by synchronous/asynchronous generation and its independent-client dispatcher. The cache key includes source revision and execution route, grouping, classifier tile extent and configured thread/dispatch scope. A restored checkpoint is forked through the existing transactional session state; concurrent requests cannot mutate its stored state or one another. Physical accounting sums the union of recurrent buffers, QSA KV pages and pooled indexes, and PLE history, then adds retained token IDs and endpoint logits. The same accounting is exposed for live hybrid session handles. The retained cache participates in the common resource pool and can be reclaimed without invalidating a live fork. Its default local allowance is derived from the recurrent geometry and vocabulary; the actual retained payload must also fit the common pool. Active external sessions, transient workspace and process RSS are outside this disposable-cache allowance. Hybrid generation uses the explicit `reusePrefix: true` option; the existing generation route remains unchanged by default. MCP `gs_language_model` supports `op: "prefix-cache"` with optional `clear: true`, and `gs_language_generate` accepts `reusePrefix`.

On the original 40-layer Qwen4-35B-A3B checkpoint, the five-token prompt [760,6511,314,9338,369] retained one checkpoint of 70,007,836 bytes (69,014,536 physical state bytes plus token IDs and logits). Two live forks shared the same 69,014,536 state bytes. Exact restoration took 0.815 ms with zero source-weight reads. Continuing with the next token [11751] took 4.379 s and requested 3,273,072,384 source bytes, versus 11.291 s and 4,681,588,736 bytes for a full six-token step. All 496,640 FP32 logits across the restored and continued endpoints matched independently evaluated logits bit for bit; the continuation's expert choices and weights also matched, and greedy IDs were [11751,13]. Reproduce with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456 --prefix`. This is one sequential real-weight comparison on the shared host, not a general throughput guarantee; source-cache warmth and host load can affect timing. Regression tests cover shorter/divergent prompts, fork accounting, eviction pressure and checkpoint reuse across two independent MCP connections.

#### Shared causal execution forests

A compatible Qwen4 language batch now constructs a compressed forest of token runs rooted in opaque state identities. Fresh language sessions share the canonical empty root; forks and restores preserve an already evaluated identity; a successful terminal publication establishes a new identity. Token equality is compared only within one proven root. Independently evaluated nonempty histories are not assumed equal: the canonical state graph described below unifies them only after exact comparison. Matching suffixes after divergent histories do not merge. Maximal common runs end at a branch or requested endpoint, including a request that terminates inside a longer request.

Each layer evaluates the unique segment rows once. The ordinary layer-wide hyperconnection, recurrent/QSA input and output projections, and routed/shared expert projections stay batched across the forest. Causal recurrent and attention transitions follow explicit earlier-parent indices within that batch; the child inherits the parent's completed state, and the component executors verify the original root and topological order before computing. PLE history forks at the same causal boundaries. No intermediate recurrent checkpoint is publicly published. The terminal state arrays are prepared privately, all submitted revisions are rechecked, and each logical context advances once only after the complete classifier and result construction succeed. Identical endpoints share state buffers through the existing copy-on-write session machinery. The classifier evaluates each demanded unique row (all rows or only terminal rows); the independent logical results have detached logits and reconstructed expert routing. Wave counters report evaluated rows, eliminated token-layer rows, unique endpoints and classifier rows separately from the logical queue/output extent. The independent-client MCP dispatcher uses this same model batch operation even when both requests disable persistent prefix reuse.

Reproduce the actual 40-layer Qwen4-35B-A3B comparison with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456 --shared-prefix`. Two pairs with alternating execution order use fresh model sessions and identical 256 MiB compact weight caches. Four requests contain 23 logical input tokens, sharing the five-token prompt [760,6511,314,9338,369]; two one-token branches follow, one requested twice. The causal forest evaluates seven token rows and eliminates 640 token-layer rows per wave. Selected expert evaluations decrease from 7,360 to 2,240, classifier rows from 23 to seven, and retained physical session state from 276,058,144 to 203,439,128 bytes. All 17,134,080 compared FP32 logits and 22,080 expert choices, including their corresponding routing weights, agree exactly. Mean elapsed time is 25,359.83 vs 21,893.31 ms, and mean process CPU time is 22,955.41 vs 17,537.09 ms. Source-weight reads are unchanged at 4,936,396,032 bytes: both routes already share the layer-major source schedule. These are two paired measurements on a shared host, not a general speed or peak-RSS guarantee. Intermediate branch state, result copies and kernel workspace still have a cost; current queue admission uses the logical demand extent. The focused regressions verify randomized forest coverage, prefix endpoints, divergent roots, low-level state transitions, independent logical outputs, revision atomicity, cancellation and sharing across two MCP peers.

#### Canonical language state graph

The hybrid language engine now stores one immutable materialized state node per proven equal state at a causal address, shared by revisioned logical cursors. The compatibility methods `fork` and `restore` create or redirect cursors without constructing per-layer handles or copying tensor state. All ordinary computation continues to use private staged transitions. The canonical empty node is allocated once per loaded model instance. Terminal publication, including independently evaluated single requests and full batch waves, interns the privately computed state before moving any cursor. All batch revisions are checked again before publication. Logical cursor revision remains independent of the producer; nested layer diagnostics refer to the retained physical materialization, not a cursor-local execution counter.

A causal address contains compact immutable token runs and shared ancestor addresses, not a copy of the full token history per cursor. Incremental SHA-256 is a process-local candidate locator; exact token comparisons across run boundaries prove history equality. At a matching address the engine compares actual visible recurrent matrices/history, QSA keys, values, pooled index and incomplete tail, and PLE token/convolution history together with parameter identities and geometry. Raw-bit comparisons borrow existing storage and distinguish signed zeros and exceptional representations. Shared buffers short-circuit comparisons. Unused append capacity and physical counters are not semantic state. Unequal numerical variants at the same address remain separate materializations; the history digest alone never proves state equality. The graph is scoped to one loaded model and its source revision.

History and materialization indexes hold weak references. The compact history segments retain ancestors' token metadata but not ancestors' tensor states; live cursors and retained checkpoints own actual state payload. No permanent cache of every computed state is introduced. Checkpoint retention uses the same state nodes and its existing resource pool; the pool still accounts retained checkpoint payload separately from external live cursors. `describeStateGraph` and the model description expose comparison/reuse counters and compact history token bytes; `describeLanguageSessions` distinguishes unique state nodes and physical layer handles from logical handles. JS and hash metadata, transient private candidate states, and process RSS are outside those reported payload counts.

Reproduce on the original 40-layer Qwen4-35B-A3B with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456 --state-graph`. A whole five-token request and independent 2+3-token execution converged to one canonical state after 12.20 ms of full-state comparison. The union retained 69,014,536 physical state bytes, versus 138,029,072 bytes if both equal states were counted independently. With 128 additional cursors, 130 logical contexts referenced the same 40 physical layer handles (5,200 logical layer references); cursor creation took 0.951 ms and state payload remained unchanged. A later two-request wave evaluated the identical continuation token once instead of twice, eliminating 40 token-layer rows. All 1,738,240 compared FP32 logits matched. This single real-weight run establishes state unification and exact work elimination, not a latency or RSS guarantee. The two initial independent evaluations still execute and may temporarily allocate separate candidate states before unification; restoring a retained prefix uses the existing checkpoint fast path. The earlier shared-forest memory comparison predates this canonical interning; independent-row execution now also interns equal terminal states.

#### Exact transitions across execution waves

The canonical language graph now records completed batch transitions between proven state nodes. A transition is addressed by the actual source materialization identity and the destination causal address certified by extending that source with the requested tokens. The address digest remains a locator; exact token-run comparison establishes the causal address, and a source materialization is only unified with another after visible-state equality. The transition execution scope includes the model source revision, ordered numerical policy, requested backend, grouping, classifier tile extent, available native build and dispatch/thread configuration. Replay uses the established batch row-independence contract within this scope, rather than assuming that an arbitrary equal-length history or different numerical variant is interchangeable.

An admitted record owns detached finite logits, expert IDs and routing weights. It references both canonical endpoints weakly and retains no model-state payload. The existing resource pool accounts for its output payload and estimated metadata; optional retention is bounded by the graph's configurable local allowance (16 MiB by default) and actual pool pressure. Eviction or collection of an endpoint causes a normal miss. Complete output receipts can supply a last-row request; a last-row receipt alone cannot supply earlier logits. Conflicting observed target/output/routing evidence invalidates that transition identity, and later executions may still establish distinct state nodes. The weak indexes and live cursors determine state lifetime, with no permanent history of full tensor states.

The batch executor resolves complete transition hits before embedding and layer evaluation. Only misses enter the existing layer-major forest; the complete wave stages outputs and destination nodes and rechecks all original revisions before publishing any cursor. Each result owns its returned logits/routing so caller mutation cannot alter retained evidence or another result. Replay metrics record zero evaluated rows and no previous execution costs as new work. Dispatcher counters separate within-wave prefix elimination from cross-wave transition hits; generation distinguishes actual projection rows from logical continuation steps. The shared Qwen4 dispatcher defaults to transition reuse for explicit steps; direct batch callers can select `reuseTransitions: true`. MCP generation enables it alongside prefix reuse or independently through its explicit option. Ordinary serial/pipelined direct evaluation and baseline batch runs remain separate execution paths.

Reproduce with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-batch.mjs model.gguf auto 268435456 --transition-graph`. On the original 40-layer Qwen4-35B-A3B checkpoint, the repeat of a five-token transition evaluated no model rows and read no source-weight bytes. In the second real-weight run, an independent five-token batch took 4,548.20 ms (4,257,436,416 source bytes requested), while a transition replay took 1.501 ms; a subsequent full replay took 1.970 ms and a single-token last-row replay 0.552 ms. A mixed wave with one known continuation and one new continuation evaluated one of two logical rows, eliminating 40 token-layer rows. All 4,221,440 compared FP32 logits agreed, including independent evaluation, repeated outputs and continued endpoints; compared full prompt expert routes also matched. Three receipt records occupied an estimated 6,988,784 bytes, with zero retained state bytes attributed to the transition index. The three independently requested prefix contexts shared one 69,014,536-byte physical model state. Timings are sequential local observations, not general inference speedups. They require an exact available transition and live/retained destination node; previously unseen continuations still run the model. Regression coverage includes output isolation, route and output-demand identity, conflicts, weak lifetime, resource pressure, mixed-wave revision atomicity, and sequential requests from independent MCP peers.

Next, extend reusable schedules into fused full-step execution, improve measured source placement across the remaining conditional expert demand, add explicit precision-aware quantized dot policies, and evaluate full-model quality across representative cases. Add compact KV representations, measured hardware placement and target-specific kernel synthesis. Resident KV execution currently uses host CPU kernels; portable WASM page placement and GPU/NPU execution remain development tasks.

### Shared computations and static linking

The resident native compiler and goal engine now share a single process-wide weak expression interner. Exact typed structural identities are formed from a node's operator, immutable fields and references to live canonical children. This shares equal subexpressions across separately compiled programs, not just within one function or revision. Source nodes containing invocations retain occurrence identities for path-local admission proofs; the execution graph can share those nodes without inheriting path evidence. Free-variable types and callable signatures, rather than a coincidentally identical enclosing scope, determine whether prior structural validation can be reused. The pool does not own program history: unreferenced nodes can be reclaimed by the host garbage collector.

The interpreter selects ordinary dispatch or graph execution using a work estimate. The graph evaluates a common expression once per binding environment, demands only the selected conditional branch or necessary short-circuit operand, and uses the current program's call resolver. Results never pass between independent inputs or programs merely because their source syntax is equal. Symbolic lowering similarly memoizes both the value and its safety condition in the same symbolic environment. Existing source occurrence addresses, relation certificates and v0 semantic fingerprints remain valid.

Run `node scripts/benchmark-native-validation.mjs --shared-expressions=1000 --depth=6 --iterations=10000` to reproduce the shared-expression experiment. A thousand declarations with 255,000 logical expression occurrences share nine resident expression objects. The store encoder hashes nine distinct expressions, and restoration validates nine expression nodes with 1,005 reused subtree roots. The nine-round median for 10,000 repeated calls was 149.15 ms with ordinary occurrence evaluation and 14.62 ms with graph execution (10.2 times). The independent depth-nine case with one function and 3,000 calls measured 331.19 ms versus 5.31 ms (62.4 times). Inputs and checksums match. These synthetic repeated-work benchmarks exclude parsing, storage, hashing and model inference; node counts are not estimates of total process heap.

The historical v0 byte fingerprint is retained exactly. Its canonical encoding still expands expression occurrences. The opt-in `gs-code/native-v1` program schema removes that requirement: a typed expression is addressed by the SHA-256 identity of its operator record and child object hashes, a function by its signature and expression references, and a program by its ordered fixed-fanout function index. The v1 function and program fingerprints are exactly their existing content-addressed storage object hashes. Immutable expression identities are cached on canonical live nodes. Revision edits reuse unchanged functions and index branches; the index still enumerates function references, but only changed blocks are rehashed. Execution and proof obligations have separate, versioned graph identities, with positional parameters and dependency execution hashes. Historical v0 proofs and program roots remain reconstructible in their original representation.

`node src/cli.mjs native-ir source.gs --graph` emits a portable program graph containing the same verified objects used by native and SQLite stores. Import it with `native-store-init directory program.json --ir` or `node src/mcp-stdio.mjs --native-ir program.json`. Alternatively compile directly into a graph-native session with `--native-graph source.gs`, or create a graph store using `native-store-init directory source.gs --graph`. Graph-native IR exports are compact automatically; the MCP graph export also works for legacy programs. Large inspected expressions use the existing expression-DAG transport as a replacement expression, and the ordinary typed validator checks the replacement in its actual context. An edit of one occurrence preserves other shared occurrences. Repeated shared changes can be represented by a compact parent replacement in the durable handoff. New graph-native obligations retain portable certificate checking and concrete counterexamples.

Run `node scripts/benchmark-native-validation.mjs --graph-functions=4096 --depth=80 --rounds=9` for a synthetic structured graph with 4,096 functions sharing 81 expression nodes. Its calculated expanded occurrence count is 9,903,520,314,283,042,199,192,989,696, not allocated tree nodes. Compilation validated 81 expression nodes, and the portable package contained 4,311 objects and 1,404,817 bytes. Nine separate edits each validated one function, reused 4,095, rehashed three of 133 index blocks, and inserted 86 objects (one literal, 80 ancestors, one function, three index blocks and the root). Median edit time was 7.07 ms; in-memory production-codec publication was 1.49 ms. Every resulting root was reconstructed and checked. These measurements exclude proof, disk I/O and model inference. A separate regression proves the exact result of an 80-level graph, independently checks its certificate, and produces a concrete counterexample after a single-occurrence edit. The native interpreter, graph persistence, numeric proof lowering and semantic edit interfaces handle these graphs; lossless legacy source rendering and some optimization/target-emission passes still traverse occurrences. Repair searches representatives of very large shared graphs and reports unvisited occurrence-specific possibilities rather than claiming exhaustive search. Full graph-native lowering and task-wide shared storage remain follow-on work.

The compiler records structural totality while it validates every edge in the acyclic call graph. A function with no preconditions and total dependencies is defined for every typed input in the native mathematical model. The collection optimizer, the code generator and the comparison engine consume that same per-program fact. Changing a callee can change the totality of its callers even when their declarations stay identical.

For total functions, `native-computation.mjs` builds a typed identity from parameter positions and types, result type, the expression and the identities of called computations. Integer ring regions use exact sparse polynomial normal forms from the same kernel as arithmetic extraction. For example, `(x+y)*(x+y)` and `x*x+2*x*y+y*y` describe one computation. The identity also handles symmetric eager operands, reversed order comparisons and positional forwarding. Calls and iteration steps retain their argument order. Conditionals and short-circuit operations retain their control flow. A function with a reachable precondition keeps its own execution path. If expansion exhausts the available work, ordinary lowering and verification still apply.

A small projection evaluates the integer operations modulo 2³² at a fixed point and groups possible matches. Only full typed identities authorize sharing. The source fingerprint, transitive execution hash and declared contract remain distinct. Each declared postcondition is verified against its own obligation. For behavior comparisons, a matching computation establishes equality on the complete typed domain. The report counts these cases as `computationEquivalent`. A portable `computation-identity` certificate binds the comparison and the computation. The checker reconstructs both from the two input programs. Independent task goals keep their own proof path.

The compiler chooses a representative using the static cost and tie-breaking rules in `src/selfhost/optimization.gs`. Public entry names and arity survive. Within a generated function, repeated calls to the same total implementation with identical variable or literal inputs can use a local slot. The first evaluated occurrence fills it, so an unvisited branch performs no work. Usage analysis counts the slot once before deciding which dynamic memo tables to allocate. The optimization report lists `computation-sharing` and `call-sharing` entries, plus `sharedFunctions` and `sharedCalls` totals.

`compileNativeBundle([a,b])` compiles independent validated programs into one JavaScript module. Each unit resolves its names locally before the ordinary compiler shares code. The ordered `nativePrograms` array exposes each original `semanticHash` and `nativeFunctions` table. Diagnostics include the zero-based `programIndex`, original callee and named arguments. The bundle fingerprint includes the ordered source fingerprints. `describeNativeBundle` reports the source and implementation program indices and counts cross-program aliases. A single source passed to the CLI keeps its existing module interface.

```sh
node src/cli.mjs native-optimization examples/native-wallet.gs src/selfhost/linear.gs
node src/cli.mjs native-emit-js examples/native-wallet.gs src/selfhost/linear.gs
node scripts/benchmark-native-computation.mjs 24 13 2500
```

The benchmark alternates the two modes using fresh typed programs. It measures compilation with repeated and distinct bodies, comparison after an equivalent rewrite, a fold over 128 integers and a cheap scalar calculation. It also checks a four-program bundle. The checks of generated values and portable certificates run outside the timed intervals. Set `sharing:false` in the compiler or `computationIdentity:false` in the verifier to isolate the effect. A workload with few matching computations can pay a small indexing cost without saving code or solver work.

### Constructive and compositional verification

The native verifier distinguishes transitive execution identities from conditional mathematical obligations. A caller can be established using the normalized preconditions and postconditions of its currently proven callees instead of their bodies. Each abstract call result ranges over every value satisfying its contract; the caller must establish reachable call preconditions and its own guarantees. A successful abstract proof is sound for every implementation satisfying those premises. An abstract countermodel or undecidable result falls back to concrete semantics and is not reported as an execution failure. Dependencies are established before their consumers. If a callee no longer establishes its contract, the dependent conditional theorem is not applied.

A small constructive rule set also derives proofs without solver invocation. For total call-free scalar expressions, substitution establishes structural tautologies under a tautological precondition. Direct positional forwarding with identical preconditions and inherited postconditions transfers an established contract and its feasible input domain. The report distinguishes these rules, newly solved composition obligations, reused obligations and concrete fallback. The existing execution fingerprint remains available for behavioral impact and independent task verification; reuse of a contract theorem does not imply unchanged observable behavior.

Conditional theorems are keyed by the caller's normalized expression and callee contract identities, not concrete callee implementations. The authenticated bounded local proof memo stores a conditional theorem once rather than duplicating it for every implementation. Each revision must independently establish the premises; the effective proof backend also reflects external dependencies of those premises. Compiler-owned immutable declarations reuse their composition plans. This is a compositional proof-result model, not yet a portable independently checkable proof certificate or a self-hosted compiler. Its current guarantees cover the existing acyclic pure integer and Boolean fragment.

### Native semantic editing

Text is one frontend to the canonical typed program representation. The compiler also accepts and validates structured programs directly, deriving expression types and checking function signatures, bindings, call cycles and supplied fingerprints. `native-ir` exports the canonical representation; `native-check-ir` verifies it without parsing a source language.

The resident `createNativeEditSession` API and the standard MCP entry `node src/mcp-stdio.mjs --native examples/native-wallet.gs` (or `--native-ir program.json`) expose revision-pinned inspection, semantic expression replacement, verification previews, acceptance, discard, execution and export. Edits identify a function, body or contract clause, argument-tree path and expected node fingerprint. A preview creates a candidate without changing the accepted program and returns affected proof statuses and counterexamples. Several previews may coexist for the same revision; accepting one advances the revision and invalidates other previews. Acceptance is explicit, not a claim of successful verification. The API can inspect and edit a single expression without text parsing or file rewriting. Previews remain in memory; the accepted head can be persisted in the native object store or exported as typed IR. The incremental IR validator reuses immutable, compiler-owned functions and expression subtrees after checking the binding context, callee signatures and depth. Untrusted structured inputs and caller-supplied hashes do not acquire validation provenance. The validator still checks program-level signatures and call cycles and streams the original canonical program fingerprint from cached function encodings. Preview responses include construction-time validation counts.

### Relational verification of semantic changes

An edit preview exposes three distinct forms of evidence: proof of the candidate's declared contracts, compatibility with modified previous contracts, and a relational comparison of the actual execution of the two versions. Contract compatibility also distinguishes the candidate's behavior from the logical strength of its changed promises.

The relational comparison considers return values and definedness on previously admissible, defined inputs. Equal transitive execution identities require no solver work. For different identities, a pure positional forwarding function without its own preconditions shares the comparison of its callee, without changing ordinary proof identities or source diagnostics. Inlining such a forwarding function can establish equivalence directly. Equal total computations can also establish behavior preservation directly. Remaining comparisons use the symbolic algebra from contract verification or the available text rules. Concrete differences are independently reconstructed by evaluating both source versions; an unresolved comparison remains unknown. A bounded resident comparison cache can reuse evidence across alternative previews. Cached reverse dependency indexes provide structural paths from affected functions to edited declarations; these paths are dependency witnesses, not proof that each edge caused a particular observed difference.

The preview can carry a list of intended function changes; the report distinguishes differences outside this list and pages detailed witnesses. This list describes the scope of intended changes, rather than specifying their desired mathematical outcome. Typed computation identities also cover pure collection operations and their steps. General symbolic comparison covers the supported scalar fragment. Run `node scripts/benchmark-native-behavior-impact.mjs 1000 15` for a sparse change experiment or `node scripts/benchmark-native-behavior-impact.mjs 1000 5 64` for a longer forwarding chain. Both measure resident relational analysis separately from initial compilation, ordinary proofs, transport and AI inference.

### Independent task intent

The native verifier accepts an immutable typed task definition anchored to an exact baseline semantic fingerprint. Each goal names an existing function and contains Boolean predicates over `arg.<parameter>`, `before.result` and `after.result`. The optional `when` predicate uses input bindings only. The default `baseline` domain considers previously defined inputs satisfying that predicate; the `inputs` domain also permits specifying newly admissible inputs. Referencing the previous result requires its definedness. Candidate definedness is part of every obligation. An empty domain or an undecidable obligation is not reported as achieved. Failed goals include independently evaluated input, previous and candidate results or undefinedness, and failing predicate indices.

Task definitions are separate from candidate code and reuse the same typed expression compiler, symbolic lowering, native-first backend dispatch and bounded relational memo as behavioral comparisons. The compiler-owned definition is validated once and can be reused across candidate alternatives; a supplied copy must be compiled again. Equivalent goal obligations, including transparent forwarding functions, share mathematical evidence. The task definition identity includes the original signature and typed predicates, while each obligation additionally includes the relevant execution identities.

`gs_native_task` creates a revision-pinned task identity or retrieves its paginated typed definition. `gs_native_preview` accepts that identity or inline `goals`; preview and status responses expose independent paginated task evidence in addition to ordinary proof and behavior reports. When combining concurrent edits, goal checks retain the original task baseline rather than silently rebasing the requested result. `gs_native_merge` with `previewOnly:true` inspects the combined evidence without publication. Task results are diagnostic and do not change existing explicit acceptance semantics. Directory stores keep typed task definitions and acceptance receipts. The calling agent translates user intent into the formal goal. This fragment checks pure scalar functions, not arbitrary application goals or external effects.

Run `node scripts/benchmark-native-task-goals.mjs 1000 15` to compare incorrect and correct alternatives under the same goals. Both candidates satisfy their ordinary contracts; only the correct one satisfies the requested relation. The experiment measures the complete resident preview, including edit validation, ordinary proofs, behavior and task verification, without session startup, transport or AI inference.

A goal string such as `can_post=before.result||bid>0&&bid<offer` expresses an exact result on the baseline domain. The compiler resolves parameter names against the original function and retains `before.result` as a reference to its original result. The ordinary GS expression parser handles precedence, literals and types. The task compiler turns the string into the same typed equality on `after.result` as its structured form. Both forms share task identity, persistence and proof checking. A task can mix strings with structured predicates for conditional requirements or a different input domain.

With `brief:true`, `gs_native_repair` and `gs_native_accept` can return a summary of a proven change, its goal status and the counts of changed, unexpected and unresolved behaviors. A pending preview retains its complete evidence under `gs_native_status` and `gs_native_export`. Failed checks, inconclusive results, changes to contracts and unexpected effects retain their usual reports. Acceptance stays explicit.

Run `node scripts/benchmark-native-agent-edit.mjs` for an isolated stdio comparison using [the posting example](../examples/native-posting.gs). The four paths use the same baseline, task identity, preview ID and final semantic hash. Each has its own temporary proof space. The benchmark counts serialized tool arguments and one text result per call, excluding initialization, tool schemas, transport framing and model inference. Pass `--messages` to count tokens separately on each request and response with a tokenizer of choice. The separate test in `test/native-task-goals.test.mjs` checks a counterexample to the original implementation, the resulting certificate and boundary cases.

Add `--runtime` to compare the interpreter, generated JavaScript and a handwritten reference on 33,024 inputs. The timed section alternates the two warmed JavaScript implementations with identical BigInt inputs and preconditions. It measures the call loop including a checksum. Compilation, module loading and model inference are outside that timing.

### Constructive declarations and revision-pinned source deltas

The native frontend now accepts a declaration with no explicit body when an unconditional exact result equality (possibly within a conjunction) specifies a result expression independent of the result variable. It reuses the exact-result extractor already used by goal repair. The first such expression becomes the body; its type and all other contract obligations remain subject to the ordinary compiler and verifier. No assertion is considered proven merely because it is constructive. A contradictory additional contract still produces failed verification. The explicitly implemented and constructive forms have identical canonical function/program identities, and body and contract can share the same interned expression node. This is constructive definition of an exact result, not synthesis from arbitrary inequalities, external effects or natural language.

The same source parser now supports a revision-pinned delta through `gs_native_preview`: existing bodies are written as `name = expression;`, and new declarations use normal `fn` syntax. The parser seeds the existing signatures, discovers new signatures before parsing expressions, and permits forward references without requiring unrelated source. Existing signatures and contracts are retained. New and changed functions enter incremental structured validation against the immutable baseline. Both source and structured requests lower to the same canonical graph; the ordinary durable edit delta stores exact old node identities and declaration graphs, rather than a second textual patch format. The preview uses the existing program, goal, behavior and compatibility proofs. Independent agents can close their originating sessions and a third agent can compose their ordinary durable handoffs with the same checks.

Selected-function context now offers `transport:"source"` using the existing lossless GS renderer and exact constructive-body extractor. It renders only the requested implementation/contract/signature views. A shared expression graph is rendered bottom-up under a budget derived from the actual alternative DAG representation; if source would be larger, the tool returns the ordinary DAG instead of expanding repeated subtrees. This does not change the canonical identities, read scope or dependency traversal. The renderer is shared with ordinary source export. The existing `brief:true` evidence projection also applies to preview; the original proof reports remain retrievable, and failure or unresolved/unexpected effects retain detailed diagnostics.

On DE3, comparisons used identical goals and candidate/preview identities. On the existing wallet example, selected context and edit arguments occupied 3054+1177 bytes using the DAG and typed operations versus 2252+262 using the source projection and source delta (4231 to 2514). For a small invoice computation with a new exact fee declaration the equivalent sizes were 2503+832 versus 1807+164 (3335 to 1971). For an existing-body change in the invoice example, the full proof response was 4382 bytes and the brief response 368 bytes. Selected context, arguments and result together fell from 7281 to 2297 bytes (68.5% less). These are serialized JSON bytes, not a tokenizer measurement or evidence of model inference speed. A 504-function structural experiment added one declaration and changed one body: 503 existing declarations were reused by identity, two validated, three index nodes rehashed and fourteen reused. Tests cover legacy and graph schemas, constructive integer/Boolean/text/vector results, exact typed edit equivalence, contract and goal failures, revision checks, stdio authoring, persistent parallel composition, and bounded projection of a deeply shared graph. Practical held-out application tasks and measured model token/cost comparisons remain the next evaluation target.

### Constructive synthesis from integer relations

A goal can now use `function: predicate` or `function when inputPredicate: predicate`. In the relation, `result` and `after.result` denote the proposed result, and `before.result` retains the pinned baseline meaning. Guards bind only inputs. This is syntax for the existing typed goal representation and does not introduce another task format, verifier or persistence layer.

The constructive result extractor recognizes integer equalities and ordered comparisons whose difference has a unit coefficient of the result after exact ring normalization. It abstracts maximal result-independent subgraphs as input atoms, so an expensive nonlinear input expression need not be expanded to isolate the result. The existing recurrence polynomial basis and term reconstruction establish the algebraic transformation; the ordinary proof system independently checks the resulting declaration or edit. Strict integer inequalities shift the endpoint by one. Exact isolated equalities also extend the existing constructive declaration and goal-conflict extraction. Nonunit coefficients, genuinely result-dependent nonlinear terms and unsupported operations are left to the ordinary mechanisms rather than assigned invented solutions.

The repair constructor groups bounds by their exact guard identity. Each group intersects lower bounds by maximum and upper bounds by minimum, reducing endpoints in a balanced shared graph. It selects a specified exact value or projects the baseline result onto the interval; outside the guard the preceding result is retained. For feasible overlapping intervals, successive projections preserve the nearest baseline value in their intersection. Historical goals retain their own input bindings and domain conditions. The constructor does not assert feasibility, definedness, or preservation of other observations: the existing sample screen and independent proof of all goals, contracts and collateral behavior establish those obligations. Other predicates remain part of the original task. The same candidate path supports joint constructive edits under the existing site budget. Fresh intent tries constructive candidates before enumerating local source-edit sites, even if a concrete baseline counterexample is unavailable. Composition of independent proposals and historical goal conjunctions instead prefer local repairs that can retain the existing structure; the last candidate slot remains available for constructive synthesis. Both orders use the same ordinary bounded repair search and verifier. Existing research reuse, proof receipts and atomic handoff publication are unchanged.

On DE3, an isolated comparison against commit 7bb3d54 used identical typed goals, fresh sessions, disabled research reuse, a 64-candidate budget and two-site budget. Five trials per case (first discarded) measured repair only, excluding session startup and subsequent validation calls. The old/new outcomes were: coupled coefficient equation, solution in 11/1 candidates (median 5.679/4.230 ms); inverse balance, no solution in search space/solution (1.029/1.949 ms); guarded capacity, solution/solution (1.787/2.125 ms); nonlinear input-dependent window, no solution in search space/solution (736.714/1116.842 ms); joint distinct functions, no solution in search space/solution (1.537/6.602 ms). Every new case used one candidate and zero enumerated source-edit sites. Both successful old cases satisfied their task predicates; the old capacity result differed from the nearest-baseline projection on 30 of 42 sampled inputs, while the new construction matched all 42. All new successful repairs had proven task and program reports, and 252 result checks per trial (including both joint functions) matched independent reference computations. The nonlinear case required three external solver checks instead of the former unsuccessful search's one; the experiment shows improved constructive coverage, not uniformly faster proof. These are controlled small pure-function tasks, not a general application-level or model-token benchmark.

#### Shared lexical source definitions

The contextual `let name=expression, ... in expression` production is selected by the GS-owned parser control module and uses the existing explicit continuation stack. Each definition extends lexical scope with a typed expression; no new IR operator, runtime environment, interpreter or backend is introduced. References reuse the existing expression node and preserve the demand semantics of the expression it denotes, including lazy conditional branches. Local names disappear from canonical program identity. The source projection can name shared expressions in dependency order whenever the definition and references are shorter than repeated source. Flat definition lists avoid introducing artificial expression nesting. Name capture is avoided by deriving the generated names from the existing expression scope. The legacy tree serialization retains its established materialization envelope; large shared expressions use the existing graph-native representation.

On DE3, a graph of 80 consecutive doublings round-tripped through 1241 characters of exported GS source with identical semantic identity and exact execution. Expanding the corresponding tree would require an exponential number of occurrences. This is a source representation result, not a measured inference-token benchmark. The tests also compare aliases to explicit source, verify shadowing and guarded calls, and check flat lists of 500 definitions.

#### Inline iteration steps and canonical closure conversion

The GS-owned iteration call plan admits an inline typed `fn(...)=>expression`
step. The continuation parser allocates
temporary lexical identities for its parameters, so an alias referring to
an outer variable cannot accidentally capture an identically spelled local
parameter. Closure conversion normalizes the step to an ordinary declaration,
orders implicit captures by their first structural use, and appends the
corresponding variable operands to the existing invocation. A computation
referred to by a lexical alias remains inside the step; it is not eagerly
evaluated as a captured operand. Explicit capture operands keep the original
invocation semantics.

Content-derived names use the normalized typed parameters and body graph.
The compiler reuses only an exactly matching existing declaration and does
not reuse one scheduled for modification in the same delta. Unused lexical
steps do not add declarations. The generated closure travels through the
same typed edit, dependency, contract-verification, graph and optimization
paths as a named step; it requires no function-valued runtime representation
or new backend operator. The current syntax applies to native function
programs and their source deltas.

Complete source export recognizes an exact generated declaration suffix.
When it can express those steps inline more economically, it checks the
recompiled program identity before returning the shorter source; otherwise
it retains the ordinary declarations. Explicit capture parameters in this
projection preserve the original operand order and eager evaluation.
In a controlled total-of-scaled-elements example on DE3, the explicit
generated source occupies 243 characters and the recovered inline source
105 characters, with the same identity in both native program schemas.
Tests also exercise lexical shadowing, nested steps, arbitrary-size integers,
text and vector accumulation, partial calls, source round-trips, collection
fusion, and a verified source-delta publication. This is a source-size
measurement, not an inference-token benchmark.

#### Type inference and compact iteration source

Input-first iteration notation supplies typed operands before the anonymous
step. The compiler derives its parameter types from the existing invocation
signature plans; there is no additional runtime operator or generic runtime
representation. Explicit step types are checked against the same signature.
The old named and typed step-first forms retain their existing meanings.

Native declarations may omit the result annotation. A result contract is
checked against the existing finite native type domain; a unique type fixes
the signature without choosing a type according to synthesis success. When
an implementation determines the type, the ordinary typed parser handles
forward calls using suspended continuation frames. Each unresolved body is
parsed once during type discovery without restarting a parsed prefix. The
main typed compilation and independent proof checks still apply. Contracts
before or after the body are checked in the ordinary result scope. Contract-
only declarations must have a uniquely determined type or an explicit one.

Complete source export can reconstruct the input-first step, infer its
parameter types and recover lexical captures only from variable-valued
operands in the original first-use order. Computed and partial capture
operands retain explicit eager evaluation. The shortened projection is
accepted only when recompilation preserves the complete semantic hash;
otherwise named declarations or the explicit step representation remain.
A compact contract-only declaration can omit its result annotation when
retyping its canonical contract establishes exactly one admitted type.

On DE3, the scaled-elements fold projects to 70 characters rather than
243 characters of expanded declarations (105 in the preceding typed inline
projection), in both native schemas. Eleven existing function programs
containing 177 declarations round-tripped with identical semantic hashes:
20,160 to 18,861 characters, a 6.44% reduction against the typed projection.
Tests cover all four current value types, inferred contracts, partial
captures, forward declarations and a 160-function dependency chain plus
160 distinct forward dependencies in one balanced expression. These are
source-size and semantic-identity measurements, not model-token benchmarks.

#### Derived collection reductions and guarded streaming

The GS-owned semantic module supplies typed reduction plans for sum,
count, universal and existential predicates, and integer filtering. One
structural lowering is shared by typed parsing and reverse source projection.
Every form becomes the existing fold invocation with a typed identity seed
and ordinary step declaration; no additional runtime operation or IR format
is required. Omitting an unused trailing step parameter leaves its original
ABI slot and canonical identity intact. Reverse projection matches the exact
lowered step, verifies the identity seed and excludes accumulator-dependent
projections, then confirms the complete recompiled program identity.
Explicit capture operands and lazy predicate branches preserve their
ordinary evaluation semantics.

The shared sequence-builder recognizer now admits a pure conditional
append or indexed update whose other branch returns the unchanged prefix.
All required operands are evaluated before updating the private buffer.
Guarded append has a maximum rather than fixed growth per iteration.
The collection proof establishes the lower and upper length by induction:
from a seed of length s, n admitted iterations and maximum append width w,
the final length is between s and s+n*w. These bounds are used only in
the appropriate direction of a positive ordered comparison, never as
an equality replacement inside arbitrary Boolean expressions. A guarded
indexed update preserves length. Totality of a call-free body with
tautological preconditions does not require a declared postcondition.

A zero-seed guarded append independent of its accumulator can also be a
virtual producer in the existing collection plan. The dynamic producer
path emits one traversal with separate exact indices for each stage and
the consumer. Total maps whose values are unused can be omitted; guards
remain demanded even for a length-only sink. Index calculations absent
from the admitted guard and suffix are removed. Eager source operands,
captures, seeds and fallbacks are admitted before virtual execution;
partial producers and accumulator-dependent transitions retain their
ordinary evaluation. Tests compare the independent interpreter, compiled
reference and optimized module across empty and large-integer collections,
UTF-16 text, nested filters, concatenation, multiple output elements,
partial calls, index boundaries and guarded updates. False length
equalities and negated bounds are not accepted as proofs.

On DE3, the scaled-elements example round-trips from 243 expanded source
characters to 58 with the same semantic hash in both native schemas.
In a local Node.js benchmark of filter then sum with index (input values
(i*97)%101-50, three warm-ups and seven alternating timed samples per
route), 16,384 inputs and 8,112 selected values gave medians of 214.544 ms
with collection optimization disabled, 0.514 ms with a private intermediate
builder, and 0.267 ms with fused traversal. For 262,144 inputs and 129,774
selected values, the builder and fused medians were 14.727 and 6.488 ms.
Every timed result matched an independent exact calculation. The fused
plan removes one intermediate collection and retains no final collection
for this scalar consumer. These are workload-specific measurements under
the shared DE3 load, not universal speedup guarantees or measured token
counts.

#### Universal homogeneous sequences

The structural type descriptor recursively admits records and sequences.
The canonical type `seq(int)` is `ints`; its ordinary operations and
integer-to-integer maps use the original integer nodes. Other homogeneous
sequence values retain a canonical element type, including empty
sequences. Their runtime representation is immutable and distinct from
integer-only physical storage, with recursive wire encoding and equality.
The JavaScript host entry admits ordinary arrays at generic coordinates.

Generic iteration steps reuse the existing typed declaration and closure
conversion. Map infers the output element type, filter preserves the
source element type and original order, and fold admits the same
accumulator and element signatures. Generic fold uses the ordinary fold
runtime without entering integer-specific recurrence specialization.
Scalar reductions can consume generic elements through the same source
forms. Legacy user-defined map/filter names retain their meaning.

The exact algebra projects fixed-shape sequences into shared indexed
products, including dynamic indexing with both fallback boundaries,
updates, concatenation and equality. Arbitrary-length equality-only
sequence variables use the existing infinite-domain equivalence-class
lowering and concrete counterexample reconstruction. Total maps preserve
cardinality; declared preconditions and partial step failures remain
obligations. Exact sequence-valued task equalities use the existing
constructive edit path. General symbolic iteration and arbitrary
sequence-length reasoning are not covered by those proof fragments.

State storage uses the same recursive value codec and journal. The
integer-shaped page representation remains unchanged; cold typed reads
distinguish decimal-looking text sequences from integer sequences.
Noninteger-shaped arrays use the ordinary immutable snapshot value.
The existing demand planner virtualizes total typed maps, filters and
concatenations and shares independent scalar folds over one source.
Dynamic stages retain their own input indices. Partial producers remain
eager operands; unused total map values can disappear from length-only
demands. The final typed sequence, when required, is materialized once.
On DE3 a 200,000-element map/filter/three-reduction workload eliminated
two intermediate materializations and four full passes. After three
warm-ups and nine alternating timed runs, median execution was 172.7 ms
with collection plans and 559.0 ms without them (3.24x); the exact results
matched on every run. These measurements are workload-specific.

#### Named alternatives and physical typed projections

A canonical `choice(name:type,...)` descriptor extends the same recursive
type parser. A runtime value stores exactly one active tag and payload;
its immutable wire projection is a pair of tag and value. Exhaustive
`match(value,tag(binding):expression,...)` elaborates into existing lazy
conditionals with typed payload projections. Branch order is canonical;
the subject is admitted even for a one-alternative match. No new branch
interpreter or duplicate execution graph is introduced.

The proof adapter uses a chain of Boolean selectors for a finite
alternative set. For every assignment exactly one case is active.
Equality compares activation and the corresponding active payload;
inactive payloads do not contribute to the relation. Counterexamples
reconstruct a valid tagged value. The same recursive codec, structural
default, certificates and constructive edit path admit choices. Arbitrary
symbolic sequence operations inside alternative payloads retain the
ordinary undecided proof fragments.

The packed record backend derives ordered scalar coordinates and
collection spans from the canonical sequence element type. A choice
stores its canonical tag ordinal and the coordinates of each payload;
only the active payload contributes to a scalar projection or equality.
A text region stores UTF-16 code units. A nested collection stores a
region-relative unsigned offset and element count. Its payload is
addressed through another instance of the same packed layout, with
independent count and extent evidence. The count check bounds the
address multiplication before the extent is compared with both the
actual admitted region and the address domain. This works recursively
through records, choices and sequences; immutable spans can alias.

Scalar projection carries length and index demands through fields,
alternatives, constructors, concatenations and indexed updates. A text
slice clamps its endpoints and forwards code-unit demand to the original
text. No intermediate string or collection is required for these
demands. A scalar fold derives a typed indexed transition with the free
variables of its source view and revalidates it in the canonical
language before using the existing recurrence compiler. Nested folds
use the same procedure. Boolean states retain their representation;
independent additive increments use a finite-horizon interval proof,
and other integer transitions retain the inductive range proof.

The backend emits WASM and direct x86-64 SysV code. Optional
`maximumRecords` and per-type `collectionDomains` express physical
capacities and storage widths; the mathematical source types remain
unchanged. These capacities are checked on admission and on nested
span demand. Signed safe64 fields and choice tags are checked before
their narrower mathematical intervals are used. The host packing
adapter uses canonical value admission, derives its coordinates from
the same layout, allocates the final region once and shares repeated
immutable text spans. Existing fixed-width record and integer layouts
are unchanged.

#### Exact integer arenas and value lifetimes

The mathematical integer type remains unbounded. For a finite machine
invocation, the packed exact ABI in `native-integer-arena.mjs` derives
physical limb extents from the argument magnitudes or explicit bit
capacities. Sign and little-endian base-65536 limbs occupy u16 lanes.
Zero has sign zero; unused high bits are admitted at entry. Addition,
subtraction, negation, multiplication and ordering are implemented
in `selfhost/integer-limbs.gs`. The high-half carry reuses the
source-owned byte quotient already used by the x86 code emitter.
The runtime source module is specialized into the requested machine
artifact; it does not need a separate generated JavaScript seed.

The projection uses the existing canonical typed expression DAG.
Total scalar calls are substituted and common expressions share an
identity. Conservative bit bounds follow from exact arithmetic:
sum/difference need at most max operand bits plus one; product needs
at most the sum; negation preserves magnitude; selection takes the
maximum branch magnitude. Boolean values occupy one limb. The
generated GS transition chain invokes the limb kernel in the existing
record-buffer compiler, so direct x86-64 and WASM share a physical
lowering. Constants are written by the generated program, not
trusted as caller-provided values.

The shared machine storage planner allocates variable-size value
extents before a transition releases any last-use operand. Initial
arguments coexist; each destination is disjoint from every live
operand. Free extents coalesce, including a released tail; the arena
retains its high-water capacity. The private input workspace can
therefore be reused by later results. The public entry checks the
actual extent and argument encoding before any arithmetic write,
then sets a publication word upon completion.

For 49 arithmetic operations on 1024-bit inputs, the same physical
program with and without lifetime reuse returned the same mathematical
result on DE3. The arena occupied 1052 bytes with reuse and 13096 bytes
without (peak live value extent 790 bytes in both). WASM code sizes were
8127 and 7290 bytes respectively. This is a capacity measurement for
that computation, not a universal execution speed claim.

The native proof adapter establishes fixed sequence shape over the
complete structurally total dependency closure, independently of
unrelated scalar postconditions. All 18 declared shape contracts of
the limb module are established by the native verifier. Its exact
high-half carry law over unsigned 32-bit inputs is established by the
existing SMT contract-composition route. Direct machine comparisons
with the exact interpreter exercise signed carry/borrow boundaries,
zero, shared calls, Boolean decisions and products exceeding 3500
bits. This is not yet an independent whole-machine equivalence
certificate for the wide-integer algorithm.

The new ABI specializes a caller-owned finite arena; it does not
change existing word-returning machine interfaces. The current
projection executes total scalar arithmetic DAGs, including conditional
and Boolean values. Demand is propagated backward through the shared
graph, with short-circuit gates for conditional and logical operands.
The machine schedule places condition values before guarded effects
and counts their last uses in the same arena allocator. A cycle
introduced by shared guard dependencies is resolved by conservatively
promoting a blocked data-ready total value to unconditional demand;
the original mathematical result remains unchanged. Unselected guarded
transitions do not write their destination. The `lazy:false` option
retains the eager total schedule for comparison. Direct machine tests
use nonzero sentinel bytes to establish omitted branch writes, and
80 generated shared Boolean DAGs over all 16 input assignments check
that every actually read dependency was initialized.

The arena uses static last-use lifetimes. Multiplication selects a
source-owned hybrid of schoolbook rows and subtractive Karatsuba.
The compile-time split family is keyed by operand limb capacities;
halves are read-only magnitude views and differences have the same
width as their halves. The exact split identity and three-lane merge
carry law are declared and proved in GS. The local scratch schedule
uses the same variable-size lifetime allocator, and all recursive
children and sequential multiplication nodes share their maximum
required scratch extent. This produces a finite native call graph.

The default first split is considered at 32 u16 limbs and recursive
splits at 16 limbs. Actual significant lengths and nonzero-limb counts
select the dense route; sparse or markedly unequal operands use
schoolbook rows with zero-row elimination and density-aware orientation.
`multiplication:"schoolbook"` retains the small-workspace route.
The precise-domain specialization of the existing packed compiler
preserves internal argument ranges. Its finite-horizon additive range
analysis is reused for counted loops as well as projected collection
folds, so a bounded count does not widen indefinitely.

A DE3 direct x86-64 experiment used identical dense operands per
variant, three warm-ups, nine alternating measurements and checked
every result. Median dense multiplication times (schoolbook / hybrid)
were 81.053 / 61.663 us at 512 bits, 1434.558 / 611.925 us at 2048
bits, 23644.743 / 5341.731 us at 8192 bits, and 103087.199 /
14835.841 us at 16384 bits. The latter needed 28618 arena bytes
instead of 8200 and 58425 code bytes instead of 9871. Sparse 16384-bit
operands took 106.321 / 119.490 us; the split scratch was not written.
This is a workload-specific time/space tradeoff, not an unconditional
performance claim. The test suite compares the direct machine,
WASM, schoolbook and exact interpreter for signed, sparse, dense,
unbalanced and odd-width inputs through 16384 bits.

#### Fixed structured exact integer coordinates

The exact arena accepts fixed records and alternatives containing
integer and Boolean leaves, with no source-language changes. It
reuses the packed record compiler's canonical type-coordinate
enumeration and admitted-value coordinate reader. Each integer leaf
can have its own bit capacity; a choice uses the same canonical tag
ordinal and case coordinates. Packing uses native argument admission,
zeros inactive payloads and validates physical bit capacities.
The machine checks all slot encodings and tag ordinals, not merely
whether the tag fits a word.

A physical projection carries canonical scalar expression roots for
the coordinates of a structured value. Record construction and field
selection change only the coordinate references. Choice construction,
matching, conditional results and equality lower to the existing
scalar graph; equality observes the active payload only. Total named
functions compose these projections, and all result roots are
interned together. The shared guarded scheduler and value-lifetime
allocator retain every distinct result root until publication.
Two output fields denoting the same mathematical expression share
one live slot; no duplicate packed result is required. Unpacking
reconstructs the original native record or choice value.

`prepareNativeIntegerArena` derives capacities from the actual
admitted leaf magnitudes, including zero for inactive integer
payloads. An explicit capacity map can instead admit multiple
values and alternative tags through the same artifact. This permits
a single declaration to read, compare, transform and return records
containing exact integers wider than a machine word. Direct x86-64
and WASM are compared with the interpreter, including malformed
tags, inactive payloads and aliased output coordinates.

#### Exact dynamic collection arenas

A sequence of fixed integer/Boolean coordinates uses an unsigned
two-limb actual count followed by homogeneous rows in the same
u16 region as the exact scalar slots. Each field retains its own
magnitude capacity. The artifact selects a finite maximum row
count through `collectionLengths` (default 64); the caller may
supply any smaller actual count. Argument admission checks every
actual row and its canonical tag encodings before the first
arithmetic write. The result uses the same value-coordinate
representation and native argument/result adapters.

The planner decomposes total collection declarations into shared
typed stages and fixed-coordinate kernels. Each kernel is generated
by the existing wide integer graph planner and source-owned limb
module, with an explicit scratch base. A single maximum scratch
extent is reused across all scalar transitions. Stage extents are
allocated by the same last-use allocator as scalar values. The
generated GS counted loops traverse actual rows; increasing the
admitted collection length does not unroll their code. Map, filter,
independent append folds, scalar and fixed structured folds,
constructors, concatenation, indexed replacement, lookup, length,
conditional selection and structural equality use this projection.
An index wider than the physical count is interpreted as out of
range, rather than narrowed modulo a machine word. The existing
finite local sequence projection retains priority where it can
eliminate the collection entirely.

For a selecting or additive accumulator coordinate, the planner
establishes the magnitude majorant
`|next| <= max(|old|,B)+D` from its scalar expression graph.
The horizon bound is `max(|seed|,B)+N*D`, encoded conservatively
as a bit capacity. General fixed-coordinate recurrences instead
derive a nonnegative affine majorant of magnitude bit length and
compose it by exponentiation in logarithmic horizon work.
Cross-coordinate dependencies share a conservative bound.
The machine transition is specialized once to the resulting
finite capacity. No host arithmetic evaluates collection items.

Private single-consumer map/filter chains may be fused into their
downstream traversal. A virtual filter borrows the accepted row
address and advances only its own output counter. A virtual map
retains one transformed row and forwards the correct logical
index. The allocator extends the source and capture lifetimes
through the fused sink. Independent integer append folds with
empty seed and a single unchanged element use the same filter
route. Shared producers remain materialized when more than one
consumer needs their value. `fuseCollections:false` selects the
materialized comparison route.

In a DE3 direct x86-64 experiment, a 128-bit integer pipeline
(filter, index-dependent map, index-dependent sum) returned the
same exact result in every call. Three warm-ups and nine
alternating measurements gave 0.561/0.597 ms (fused/materialized)
at 1024 rows, and 10.161/10.558 ms at 16384 rows.
At 16384 rows the complete caller arena occupied 295038 bytes
instead of 917586 and the code occupied 24525 instead of 26609
bytes. This is a measured whole-arena reduction of about 68%,
not a general time-complexity claim. The direct machine harness
compares full region bytes, guards against out-of-region writes,
and cross-checks native results against the exact interpreter.

#### Recursive exact values and nested execution

The recursive layout in `native-exact-layout.mjs` extends the same
canonical fixed-coordinate representation. A variable sequence holds
its actual count and homogeneous element layouts; a record composes
field layouts. A choice containing a variable child stores its tag
and one payload extent sized to the largest alternative. Admission,
copying, reconstruction and equality inspect only its active payload.
Flat fixed-coordinate records and choices preserve their existing
physical layout. UTF-16 text stores one unsigned u16 per code unit,
including isolated surrogates. Text length, code-unit lookup, clamped
slicing, concatenation, equality and counted folds use the same
collection projection; arithmetic promotes an unsigned unit to a
signed exact slot only when demanded.

Nested transitions recursively specialize the existing collection
planner and scalar arena, rather than introduce another evaluator.
The subplan has one reusable scratch extent within the parent's
scratch region. Generated GS helpers copy actual nested contents
and never traverse reserved inactive rows. Nested map/filter/fold
pipelines retain their own indices. Independent variable-length
concatenation folds compute their finite output extent from the
source horizon and suffix capacity, then append only the actual
suffix at each step. Empty and guarded suffixes preserve the
original immutable sequence semantics.

When a fixed accumulator depends on nested reductions, a preliminary
shape graph identifies accumulator-independent observations. Their
bounds become parameters of the same finite-horizon scalar
recurrence analysis. Dependent fixed arithmetic remains a canonical
expression graph. A variable structured accumulator may also use
a checked shape invariant: the seed and one-step bounds must be
contained in a common shape, and re-specializing the transition
at that shape must preserve it. Other state-dependent variable
recurrences still need a stronger capacity analysis.

Physical capacities are inferred from actual values recursively,
or supplied as per-path bit and length maps. The existing flat
`gs-code/packed-exact-sequences-v1` descriptor remains unchanged;
recursive layouts and text use `gs-code/packed-exact-sequences-v2`
under the same integer arena artifact interface. The outer
sequence element bit paths remain relative to that element;
deeper sequence elements use `$item`. Length paths start at the
argument root (the empty path denotes a root sequence). Invalid
nested counts and choice tags are rejected before data writes.

On DE3 a direct x86-64 nested pipeline used identical 128-bit data,
variable inner lengths 0..16, three warm-ups and nine alternating
measurements. Fused/materialized arena sizes were 75230/150210
bytes at 256 outer rows and 598496/1196738 bytes at 2048 rows.
At 2048 rows the medians were 23.885/25.980 ms, with identical
exact results and machine code sizes 26488/30308 bytes. At 256
rows the fused median was slower (3.577/3.069 ms). Thus the memory
benefit is established for this workload, while latency remains
size-dependent. The regression exercises nested arithmetic, variable
records and choices, flattened builders, UTF-16 edge values, shape
inference, malformed inputs and native/WASM result equivalence.

#### Resident exact machine memory

The resident executor exported by the existing machine API uses
`createNativeIntegerExecutor(program, name)` for repeated WASM
invocations. It owns a private linear memory and a bounded cache of
immutable compiled physical specializations (two by default). Each
call admits the canonical GS arguments once and tries the smallest
fitting retained arena. It encodes directly into that memory, with
no second full packed region and no host arithmetic evaluating the
program. A typed physical capacity miss is distinct from an invalid
mathematical argument. The publication lane is reset before writing
any input; machine success and publication are checked before
reconstructing the logical result. Returned values do not alias the
reusable machine workspace.

On a capacity miss, the existing recursive layout derives the exact
observed shape. Optional geometric headroom is added only to growing
coordinates, with the aggregate input extent checked against the
exact shape to avoid compounding unrelated ragged dimensions. If
speculative specialization or allocation fails, the exact observed
shape can be tried instead. Initial explicit capacity hints are
validated through the same compiler. Machine traps and invalid
results are not retried as shape misses. A larger arena expands
linear memory at the invocation boundary; existing compiled modules
and instances remain valid across WASM memory growth.

After eight consecutive successful invocations requiring at most
one quarter of the allocated pages, the executor may replace the
linear memory with a smaller one. This is an allocation heuristic,
not a language rule. There is no live packed result at that boundary;
the previous memory and bound instances are released, and the
compiled modules can bind to the new memory without recompilation.
An explicit `release()` drops the retained region and modules;
the executor can prepare again on the next invocation. Statistics
distinguish successful execution, compilation, cache reuse, growth,
reclamation and exact-shape fallback.

On DE3, mapping exact squares over 16384 signed large integers
expanded resident memory to 983040 bytes. Eight subsequent two-item
invocations reclaimed it to 65536 bytes; repeating the large call
regrew it with the original two compiled specializations. All
results matched the exact interpreter. Alternating 512 one-item
rows with one 512-item row used about 4.2 KiB of arena in either
case instead of combining both historical maxima.

#### Machine-owned output and workspace growth

The packed WASM backend shares one unsigned byte-extent reservation
operation in its generated machine code. The required page count
is the ceiling of the exact end offset divided by 65536; the full
32-bit byte address extent is checked before converting the page
count to an i32. The entry uses WebAssembly memory.size/memory.grow
directly, with no allocation callback or host-side arithmetic
evaluation. Allocation failure traps instead of publishing a
partial result.

For the existing immutable packed collection materialization,
`materialize:true,growMemory:true` reuses the measurement and
validation phase to reserve exactly the required output pages before
the write phase. The $measure entry remains read-only. Invalid
spans, invalid output values, insufficient memory and page-boundary
cases retain the preflight's no-data-write behavior. Fixed x86-64
regions keep their established caller-supplied capacity ABI.

For exact integer arenas, `growMemory:true` exposes the admitted
input prefix separately from the logical maximum workspace.
The entry validates the input extent and reserves the required
scratch pages inside the machine invocation. A large terminal owned
sequence can move to the end of the existing lifetime-planned arena,
after all scalar and nested scratch regions. Only stores that may
reach this tail get a checked reservation; the logical maximum
address remains the same checked capacity. The actual high-water
mark is determined by the stores, not by the maximum possible
output count. No intermediate result is copied to a second output
arena. This selection is made for terminal extents over one page,
an implementation heuristic rather than a GS type rule.

The resident exact executor uses the growing path by default and
reacquires the memory view after execution. The input-only packer and
partial-result decoder share the ordinary canonical admission and
value reconstruction code. The prefix allocator still reserves
homogeneous row strides, while unused output suffix pages need not
exist. Failure inside an owned workspace can leave private scratch
and partial output bytes; the publication lane remains unset and
the next admitted invocation can reuse the workspace. Unlike the
immutable measured materialization, this is not a promise of
transactional preservation of the private scratch region.

On DE3 a WASM pipeline over 16384 signed integers with up to 144
input bits selected 17 positive rows or all 16384 rows. With
identical exact results, the fixed/growing memory sizes were
1048576/393216 bytes for the sparse output, and both 1048576 bytes
for the dense output. Eleven alternating timed executions after
four warmups had medians 2.290/2.229 ms (sparse) and 16.779/17.014
ms (dense), excluding input packing and result reconstruction.
The first dense growing call took 27.486 ms versus 19.779 ms for
the preallocated path. The generated modules were 5784/6192 bytes.
These are workload-specific measurements of linear memory and
machine execution, not process RSS or a universal speed claim.

#### Compact borrowed ragged directories

A top-level sequence of counted fixed-coordinate rows can use a
compact physical representation (descriptor
`gs-code/packed-exact-sequences-v3`). Its count is followed by a
directory of 32-bit relative word offsets, including an exclusive
end offset. The directory capacity is based on the admitted outer
count; actual row payloads are contiguous after the directory.
Each row retains its ordinary counted exact representation, including
unsigned UTF-16 code units and fixed typed coordinates.

The GS-owned directory address calculation is used by the same
machine copy, lookup, equality and traversal paths. Entry admission
checks the outer count, the zero first offset, every monotone span,
the aggregate payload extent, the exact counted row extent and
the canonical active coordinate values before arithmetic writes.
A span cannot refer into the directory, another argument or
scratch. Copies of an identical compact layout retain relative
offsets and move only the active directory and actual payload.
Ordinary materialized destinations continue to use the existing
layout conversion. This is relocation of immutable values, not
arbitrary relocation of live mutable heap objects.

For a payload budget P in words, row element stride W, maximum
row length L and maximum row count N, the aggregate number M
of stored row elements obeys M <= N*L and
W*M + 2*ceil(M/L) <= P (with the zero-length case handled separately).
The compiler finds the largest feasible M by monotone integer
binary search. A filter preserves this upper bound. A map preserves
it when the lowered row transition cannot increase row length
(identity, counted map/filter, replacement, slicing or a selection
of such values). A flattening append fold with a non-increasing
suffix uses this aggregate bound instead of N*L. The inequality
is exhaustively checked against small capacity cases. Address-domain
checks for intermediate rectangular extents occur only after
eliminating dead stages and virtual fused producers; a nonexistent
intermediate array does not consume the physical address domain.

The existing preparation and resident specialization code observes
actual row lengths and coordinate magnitudes and chooses the
directory when it saves at least one quarter of the input extent,
or when the rectangle is not addressable but the compact extent is.
This is a physical optimization heuristic; it does not change GS
values. Explicit capacity hints can supply an aggregate compact
payload budget, and a resident payload miss triggers ordinary
physical respecialization. A compact directory can be embedded
in a copied record or captured region.

#### Recursive and owned compact directories

The v4 exact-sequence descriptor composes relative directories
recursively, including paths inside records and active alternatives.
The existing v3 fixed-capacity directory remains compatible. A
recursive input directory uses an actual header of 4+2*n words
for n elements and a payload bounded independently at each path.
Shape inference observes actual extents bottom-up and chooses
compact layouts when the physical extent warrants them. The
parent charges the actual child header and payload, not the
child's maximum physical size.

Machine admission propagates the available span to every child.
It establishes the count and header extent before reading directory
offsets, checks the final payload boundary and each monotone span,
then admits the child and checks its exact occupied extent.
Host reconstruction uses the same recursive span conditions.
Relative offsets therefore remain local to their own immutable
region when copied or relocated. Record and choice field offsets
still use their reserved field extents.

Owned compact filter, bounded row map, concatenation, selection
and index replacement construct new directories using the existing
typed copy and stage machinery. Each output row is written at the
current payload end, then its actual extent advances the next
relative offset. The aggregate bound for fixed-coordinate inner
rows is used when a row map cannot increase length. Otherwise
the planner retains a conservative bound or the ordinary layout.
Replacement reconstructs the directory in one traversal rather
than shifting the immutable input. Fused producers continue to
use one virtual row; materialized compact producers need not
allocate a rectangle either.

For a terminal owned directory, the existing lazy WASM tail can
reserve its directory and grow payload pages only as they are
written. Empty results admit the directory without fabricating
payload. Result decoding and resident reclamation use the actual
final offset rather than count times maximum stride. Allocation
failure does not publish a partial result; the next admitted
invocation can reuse the private workspace.

On DE3, 128 outer rows of maximum length 128, with innermost
maximum length 128 and 162 actual large integers, were processed
using the rectangular and recursive compact routes. The nested
sum arenas were 38112760 and 11876 bytes; the filter arenas were
75925030 and 14922 bytes. A two-level row map over 152 actual
integers used 628576 and 13352 bytes. Nine alternating machine-only
WASM samples after three warmups gave middle recorded timings
of 0.392/0.368 ms, 0.068/0.061 ms and 0.100/0.107 ms respectively.
These workload-specific figures exclude packing and reconstruction;
they show a memory benefit, not a universal speed advantage.
Both routes produced identical exact results. In a separate
terminal filter experiment over 2048 rows of eight large integers,
the same growing artifact committed 327680 bytes for empty or
sparse output and 655360 bytes for dense output. The resident
executor reused the compiled specialization.

The direct x86-64 and WASM harness verifies 14 additional
declarations, nested directory corruption, relocated record and
choice values, and compact owned transformations. The former
65536-by-65536 impossible rectangle also works through an
unfused compact route. Arbitrarily growing live mutable objects,
native x86-64 page growth and variable-length record field
placement remain separate physical lowering work.

On DE3, 1024 outer rows with maximum length 1024 contained 1092
actual integers (up to 127 magnitude bits). With the same input
and exact results, the rectangular/compact input extents were
18878468/27856 bytes. The total reduction arena was
18897076/46464 bytes; the flatten arena was 37789734/88496 bytes.
Eleven alternating WASM machine-only timings after four warmups
gave medians 1.390/1.491 ms for nested sum and 0.352/0.365 ms
for flatten. Input encoding and result reconstruction are excluded.
The directory saves memory, not necessarily arithmetic latency.
The flatten output capacity decreased from 1048576 to 1319 items.
The machine harness cross-checks direct x86-64 and WASM on
14 declarations including malformed directories and relocated
structured values. A fused pipeline with logical maxima
65536 by 65536 and a 128-word compact payload budget executes
without allocating its impossible rectangular intermediates.

Arbitrary live heap relocation, growth of state-dependent shapes
beyond their compiled mathematical capacity, non-total transitions
and dependent shape-changing recurrences remain separate lowering
work. Total collection branches can be
materialized eagerly; individual scalar kernels retain guarded
demand. The finite-horizon majorants and shape invariants are
compiler analyses, not a standalone whole-machine equivalence
certificate.

#### Recursive physical equality, streaming and result arenas

Equality over collections checks their lengths, then compares the
demanded elements in an exact short-circuit loop. Each nested
comparison owns its own loop clock. Named products compare their fields;
alternatives compare the active tag and payload. Text comparisons use
the same UTF-16 code-unit semantics as the source primitives. No
intermediate collection or text is required.

The packed compiler shares a typed streaming traversal for maps,
filters, concatenations and independent append transitions recognized
by the existing sequence-builder analysis. Each filtering stage
advances its output index only when an element is selected. Scalar
folds may replace the indexed recurrence traversal with this stream
after establishing their accumulator range using the existing
recurrence proof. Captured typed operands retain their admitted bounds
instead of widening a small known interval into a machine-word bucket.
The indexed implementation remains a fallback when the streamed
transition cannot establish the same range; `fuseStreams:false`
selects it explicitly for comparison.

In a DE3 x86-64 benchmark, both machine artifacts executed the same
map/filter/sum declaration on 16,384 signed 32-bit record fields
((i*97)%101-50). Three warm-ups and nine alternating measured calls per
route returned the exact result 34432251 every time. The indexed route
repeated its selection traversal, with median 933.656250 ms and 1587
code bytes. The streaming route used one traversal, with median
0.054462 ms and 627 code bytes. This is a workload-specific algorithmic
complexity comparison against the indexed fallback, not a general
performance claim for native programs.

Collection-valued entries can use `materialize:true`. The input prefix
and output suffix share the existing packed region address model. The
public argument following the input region words is an output-base
offset. A private bump cursor allocates aligned packed blocks with
checked count and byte extent, using the canonical element coordinates.
The root is an eight-byte offset/count descriptor at outputBase; the
return value is the absolute end offset. The machine output may contain
texts, products, alternatives and dynamically nested collections.
Source constructors, indexed updates and virtual producers feed the
same streaming materializer. Inactive alternative lanes are not
evaluated and their output coordinates are cleared.

One compiled result kernel has measurement and write phases. Its
`$measure` companion executes the first phase only. The ordinary entry
runs a no-store preflight over the deterministic immutable input,
validates the exact extent against the actual region capacity, then
runs the write phase and publishes the root descriptor last. Thus
admission, field-domain and capacity failures detected by preflight do
not change the region. This deliberately trades an additional
deterministic traversal for checked publication without a second full
output buffer.

An unchanged source region or admitted in-bounds element span can be
reused directly. Preflight validates the transitive span boundary,
including nested active alternatives, so a reused payload cannot
reference the output suffix. An identity result needs only the root
descriptor. The caller's immutable prefix remains part of the
published value's backing storage. This is persistent construction,
not mutation of aliased source blocks.

Packing and unpacking share canonical descriptor admission and the
source value types; neither introduces a second semantic data model.
The native execution entry does not invoke the host language or a WASM
engine. The host adapters still marshal ordinary values and arrange
the caller-owned region. The selected finite physical domain must
represent every computed arithmetic intermediate; arbitrary precision
machine allocation and general in-place mutation of nested aliased
blocks remain distinct lowering work.

#### Structural records and heterogeneous products

Named products extend the existing native type identity with recursively
canonical field-name/type pairs. Their expression nodes use the ordinary
graph argument encoding with static text labels, so source projection,
graph transport, validation and incremental identities need no parallel
representation. Pure call-free constructors normalize field order; other
constructors retain operand order. The value codec admits and recursively
freezes typed records.

The finite-product constructor flattens nested named coordinates and uses
the same sparse elimination and guarded witness construction as integer
vectors. Direct typed equalities can determine nonnumeric coordinates;
integer unit pivots determine coupled arithmetic coordinates. Unresolved
obligations remain subject to independent verification.

The proof adapter lowers numeric leaves into the existing exact algebra.
Equality-only text and integer-sequence leaves of record inputs use
integer equivalence classes with distinct literal labels and a concrete
realization of solver witnesses. Record equality and conditional selection
are componentwise. The class labels are internal to proof and are not
source arithmetic values. Existing certificate production and replay use
the same flattened parameter layout. This supports invariant preservation
over record-valued state, including relational equations binding the next
state to an update. General symbolic text and sequence operations and
arbitrary nonlinear systems are separate proof fragments.

The existing grouped-fold planner can assemble a named record of integer
and Boolean results in a shared traversal. State and derived views reuse
the typed value codec and immutable journal. Source type inference uses
implementation types and identifiable structural candidates in contracts;
an explicit result shape can describe a product through field equations
alone. The interpreter and JavaScript emitter execute this representation;
physical machine targets retain their existing supported type fragments.

#### Constructive finite products and shared aggregate passes

For an integer collection with an explicitly fixed shape, the constructive
result kernel recognizes static component projections, flattens conjunctions
and maps each coordinate to an internal scalar variable. The same unit-affine
isolator used for scalar results eliminates exact equations on a sparse
incidence graph. Definitions are kept as shared expressions and resolved
in reverse elimination order. The scalar witness constructor handles
remaining independent component bounds; repair starts from the existing
coordinate values and retains guards. Dense construction is selected
when its shape is supported by the baseline and observed component terms.
Opaque lengths, unsupported pivots and residual obligations remain the
responsibility of existing search and independent verification. General
nonunit simultaneous integer systems are not claimed to be solved.

The verifier can project call-free fixed integer products over scalar
inputs into exact scalar formulas. The graph projection reduces component
access, fixed-shape selection and indexed updates, and turns product
equality into component equality. Dynamic indices retain both fallback
boundaries. Contract, task and behavior obligation lowering share this
projection and the existing scalar algebra, feasibility checks and
certificate replay; there is no second solver. Calls are not erased
by this projection. Existing proof paths remain available when the
projection cannot economically represent an expression.

For a strict integer product expression, the collection planner groups
total scalar folds by the canonical identity of their input expression.
It excludes folds already eligible for counted or closed-form
recurrences and composed transfers. Each group uses the existing
producer traversal, with one independent scalar accumulator per distinct
fold and one common output coordinate. Equal folds share one accumulator.
Operands of all groups and ungrouped outputs are admitted in their
original order; total transitions may be interleaved after admission.
Partial steps remain ordinary eager expressions. Multiple input groups
retain independent traversals, and total filters and maps can be
virtualized by the same producer plan.

A DE3 Node.js experiment compared three separately optimized filtered
reductions with a shared traversal: sum of positive elements, count
of selected values above 25, and sum of squares plus selected index.
Inputs were (i*97)%101-50, with three warm-ups and nine alternating
timed samples; every result was checked against an independent exact
calculation. Median elapsed times for 4,096 inputs were 0.528 ms and
0.196 ms, for 16,384 inputs 0.863 ms and 0.314 ms, and for 262,144
inputs 25.228 ms and 9.966 ms respectively. The fused plan records
three scalar accumulators, one guarded producer and one source group.
These measurements are workload-specific and include the contemporaneous
shared-server load; they do not establish a universal performance ratio.

#### Ordered mathematical relations

Ordered comparison rules in the GS-owned syntax module declare their chaining property. The existing continuation parser retains the preceding right operand within the current expression frame and folds adjacent relations into a left-associated lazy conjunction. No additional IR operator, proof theory or backend is required. Grouped expressions and nonordered operators end the chain; existing Boolean equality remains unchanged. The source projection recovers an ordered chain only when adjacent operands are identical typed expressions and the conjunction has the corresponding grouping, preserving semantic identity on recompilation. This applies equally to function bodies, contracts, and parsed task goals. Tests exercise all sixteen adjacent ordered-operator combinations over exact integers, partial calls, grouping, both native program schemas, and synthesis of a bounded result from the compact goal `0<=result<=high`.

#### Boolean combinations and constructive declarations

Declaration authoring and repair share one stateless typed witness constructor. For a conjunction of isolated integer bounds it computes an interval projection, starting at the current result for repair or zero for a new declaration. For Boolean combinations of unit-affine integer comparisons, fix the inputs. Every comparison is constant on the integer regions between its normalized boundaries. If a satisfying result exists, either the starting value is already admissible or one of the boundary values and its adjacent integers is admissible. The constructor collects these values once, sharing equal expressions across guards, and selects a candidate satisfying all active predicates and existing result contracts. It does not expand disjunctions into a Cartesian product. Boolean results use the same relation tests with the two possible values. New Boolean declarations start at false. Exact result equations retain their existing canonical bodies and hashes.

The construction is a sufficient candidate mechanism for the supported fragment of total comparisons; arbitrary nonlinear result-dependent atoms and other partial or unsupported expressions may remain unresolved. The full candidate is subject to the existing proof and collateral-behavior checks. Integer disjunctions preserve the baseline when feasible but do not claim nearest-witness optimality otherwise. Candidate feasibility checks may grow quadratically with the number of distinct boundaries and predicates; shared expression graphs avoid duplicating identical subexpressions. Existing repair materialization budgets and ordinary fallback search remain in place. Compact declaration projection recognizes the same deterministic body, rather than recording a separate authoring representation.

Regression coverage includes six integer repair scenarios with overlapping guards, negation, disequality, disjunction, existing contracts, and arbitrary-size integers; each is established with one candidate and no enumerated source-edit sites. A Boolean repair and an infeasible alternative are checked separately. Five body-free declarations are verified in both native schemas and round-trip through compact source with the same semantic hash. These are mathematical and implementation checks; actual model-token and application-level performance remain to be measured.

A new convex result constraint is not necessarily convex after intersection
with an existing contract. The shared witness constructor now detects
result-dependent Boolean alternatives in the old contract before choosing
the construction. It retains the starting result when feasible, then
tries the ordinary interval projection, then tests boundaries from both
the new goals and the existing contract. Input-only Boolean conditions
do not activate the more expensive construction; an ordinary interval
repair retains its previous canonical implementation. All proposed
witnesses continue through independent task, program and behavior proof.

In a controlled DE3 comparison with commit 3fc6345, four simple range
goals over contracts with excluded integer points or separated admissible
intervals exhausted a one-candidate repair search before this change.
After the change, all four were independently proven on the first
candidate, with zero enumerated source-edit sites and research reuse
disabled. The regression test adds guarded and nearest-projection cases,
checks both native schemas, exercises large integers, and rejects a
goal contained entirely inside an excluded interval. This is an increase
in constructive coverage, not a general solution for nonlinear or
arbitrary result relations.

A partition of the input space into complementary guards with an exact
result in each part now constructs the conditional body directly. For an
integer comparison containing a result-dependent conditional operand, the
constructor specializes all occurrences of the same decision before
isolating the affine result. Independent decisions are not expanded into
a Cartesian product. When the decision itself depends on the result,
isolated branch boundaries become candidates for the original relation.

A finite disjunction of guarded exact equations supplies its own witness
set. Test the remaining obligations against each witness rather than
retesting the entire disjunction at every adjacent integer. Preserve an
admissible baseline, and use an ordered balanced decision graph for
alternative selection. General boundary synthesis shares
result-independent predicate subgraphs and uses an ordered decision tree
when a linear selection chain would exceed the existing expression
depth. These paths retain the ordinary independent proof and publication
semantics.

The same exact conditional and finite witness construction supports
text and immutable integer collections. For total call-free expressions,
the verifier can split on a shared typed Boolean decision, specialize
all identical occurrences, and prove the two resulting equational
obligations without enumerating text or sequence values. Declaration
proof and unconditional task proof share the rule. Other domains and
unresolved obligations retain their existing verification mechanisms.

On DE3, the former witness constructor at the beginning of this
experiment produced 54 nodes for each of two conditional integer
declarations; the direct constructor produces 7 and 8. Finite equality
disjunctions with 12 and 32 alternatives shrink from 938 and 6,338
nodes to 50 and 130. The former linear choice exceeded the expression
depth on 48, 64 and 96 alternatives. The new constructor independently
proves 48, 96 and 256 alternatives using 194, 386 and 1,026 nodes,
respectively, with depths 9, 10 and 11. Reproduce the new path with
`node scripts/benchmark-native-repair.mjs 256 3 --constructive`.
Regression coverage includes exact integer reference values, compact
source round trips in both schemas, generated JS, text and collection
declarations and repairs, and an incorrect collection implementation.
These graph-size measurements concern the implementation, not model
tokens or whole-application delivery time.

#### Finite result-set construction and structural certificates

A conjunction of finitely many excluded integer results needs no
quadratic boundary-candidate search. The constructive kernel preserves the
baseline whenever it is admissible; otherwise a balanced minimum of the
excluded expressions, shifted down by one, supplies a witness. Existing
single-point witness identities are retained. The other obligations
remain independently verified. General mixed interval and Boolean
relations still use the ordinary witness mechanisms.

The contract verifier now recognizes finite membership and exclusion
directly in the compiled body, independent of the constructor that
produced it. A member expression establishes its equality; an exact
outward shift of a checked minimum or maximum establishes strict
nonmembership in every certified constituent. A conditional branch is
accepted only when its result satisfies the relation or its actual
selection condition implies that relation. Boolean conjunction,
disjunction and negation have their usual sufficient-premise rules.
Separate exclusion postconditions are checked together as a balanced
conjunction, avoiding one scan of the same guard per clause. The current
structural path requires total call-free expressions and a tautological
input domain. Other shapes or unresolved domains use the existing
verification paths. The same theorem applies to task relations after
substitution of the pinned historical result and canonical renaming of
the candidate result.

The portable certificate method `finite-result-set` binds to the ordinary
contract or task obligation hash. The checker reconstructs the typed
relation, verifies the structural derivation and rechecks the domain
witness; it neither trusts synthesis provenance nor invokes a scalar
solver to validate this evidence. Existing linear-refutation certificates
retain their original format. Contract and task evidence use the existing
cache, export and replay paths. A forged obligation identity alone is
insufficient to establish the theorem.

In a DE3 experiment, the previous 256-alternative finite declaration
took 2,149.74 ms median to verify (three trials). The revised constructor
and verifier kept its 1,026-node graph and reduced verification session
time to 9.08 ms median (five trials). A 48-exclusion declaration shrank
from 14,257 to 289 graph nodes; 256 exclusions use 1,537 nodes and verify
in 11.50 ms median. The single-parameter certificates in these experiments
are 208 JSON bytes. For 256 separately authored exclusion clauses, the
checker work counter fell from 70,143 before grouping to 3,074 after
grouping. Run `node scripts/benchmark-native-repair.mjs 256 5 --constructive`
to reproduce graph sizes, verification and replay measurements. These are
separate resident-process benchmark runs, not model-token, end-to-end
application or guaranteed wall-clock speedups.

#### Translated integer domains with excluded points

When isolated integer bounds and excluded results differ only by exact
constant offsets from the same input expression, normalize them into a
shared translated coordinate. Intersect the interval bounds and subtract
the sorted excluded points before emitting an implementation. Consecutive
exclusions collapse into gaps between the remaining disjoint intervals.
The generated selector projects the starting result onto the nearest
remaining integer (lower endpoint on a tie), preserving the original
value on its entire admissible region. A balanced selector over the
surviving intervals avoids tests for each of the excluded values at
runtime. When the baseline itself is expressed in the same coordinate,
the projection is computed entirely during construction. Guarded repairs
retain the baseline outside the task domain; existing contracts remain
independent obligations. Other relations and empty intersections retain
the ordinary synthesis and proof paths.

The shared coordinate can be a nonlinear or otherwise opaque input
expression; only the exact additive offset is normalized. Strict
inequalities use the existing integer bound isolator. All resulting
programs pass the existing verifier, not a trusted synthesis receipt.
Tests compare nearest values against an independent finite oracle,
including sparse and contiguous exclusions, large exact integers,
nonlinear input coordinates, both native schemas, generated JavaScript,
compact source round trips, guarded edits and infeasible intersections.

In the DE3 comparison, a bounded relation with 48 contiguous excluded
points previously required 15,244 implementation graph nodes; the
translated projection requires 11 nodes. At 256 exclusions the body
still has 11 nodes, depth 4, and 510 encoded graph bytes. The latter
compiled and passed independent contract verification in medians of
34.12 ms and 16.77 ms across five resident-process trials. The existing
constructive benchmark reports the new bounded fixtures. These are
measurements of the synthesized body and verification session, not
model-token counts or whole-program speedups.

#### Coupled guarded products and exact component proofs

Fixed integer products and named heterogeneous records share the sparse
unit-pivot elimination kernel. Conditional postconditions, implications
and complementary disjunctions lower to the same guarded clauses as task
repair. The original logical relation remains the independent proof
obligation.

The incidence graph partitions coordinates into connected components.
Within a component, group identical and complementary conditions and
solve simultaneously active equations. Across independent components,
avoid a Cartesian product of conditions. Retain baseline coordinates
when no task applies and share identical branches. Costly or unsupported
partitions retain the ordinary constructive path.

Scalar product projection now resolves exact cells and lengths through
total acyclic calls. It establishes totality of all original operands,
including unselected cells and unused arguments, before substituting a
callee body. Nontrivial preconditions, unresolved iterations, explicit
symbolic holes and contract abstraction retain ordinary lowering.
Contracts, relational proofs and portable certificates share this
lowering. A changed coordinate need not prevent proving preservation of
a downstream observation of another coordinate.

On DE3, two formerly exhausted guarded simultaneous repair cases now
produce verified candidates on the first attempt, with zero enumerated
source-edit sites. Independent pairs with 4, 16, 32 and 64 decisions
produce 21, 57, 105 and 201 implementation graph nodes, respectively,
all at depth six. The 64-pair case has 128 integer fields and 8,725 body
graph bytes. Three-trial resident-process medians were 135.28 ms
compilation and 381.80 ms verification. Reproduce using
`node scripts/benchmark-native-repair.mjs 96 3 --constructive`.
Tests include overlapping and complementary guards, unchanged nested
fields and dependent observations, inconsistent goals, both schemas,
source round trips, generated JS and attempts to erase partial calls.
These are local graph and toolchain measurements, not model-token or
whole-application performance claims.

#### Constructive state transitions and integer row combinations

The sparse product constructor now derives a unit pivot from incident
integer equations with coprime coefficients, using extended Euclid.
The scalar isolator exposes the exact affine coefficient and residual
through the same polynomial basis. Derived rows are integer linear
combinations; the emitted program requires no division. Ordinary unit
pivots retain their previous path. Structural record equality decomposes
into typed leaf equations. All original contracts and task goals remain
independent proof obligations. This handles additional systems, including
two-by-two unimodular matrices with no initial unit coefficient; it is
not a complete integer equation solver.

A state operation can request construction of the RHS by declaring
`set field` without an assignment. For example:

```gs
state balance:int;
state savings:int;
invariant before.balance>=0;
invariant before.savings>=0;
op transfer(amount:int)
  requires 0<=arg.amount<=before.balance
  set balance set savings
  ensures after.balance+arg.amount==before.balance
  ensures after.balance+after.savings==before.balance+before.savings;
```

The compiler substitutes explicit assignments and unchanged state fields,
then constructs the requested output product with the same function
result constructor. The emitted updates are validated old-state RHS
expressions in the ordinary state model. They retain simultaneous update
semantics, invariant checking, effect derivation, journal atomicity,
application views and existing proof/replay paths. No write is inferred
for an undeclared state field. Nested record components use the prior
record value for unconstrained leaves. The existing verifier decides
whether the resulting transition is established; a constructed candidate
does not confer proof status.

The structural proof algebra represents text and integer collections
used only through equality as opaque value classes, including top-level
parameters. The same rule previously applied to opaque record leaves.
It reconstructs concrete witnesses, and unsupported value operations
remain unresolved rather than reasoning about class labels as source
integers. Regression tests cover a five-operation ledger transaction,
mixed explicit and implicit updates, nested replacement, atomic rejection,
durable reopening, contradictory guarantees, coprime simultaneous rows,
guarded repairs, both native schemas and generated JS.

#### Exact scaled integer synthesis

The integer result isolator now accepts nonunit constant coefficients
when their residual polynomial is exactly divisible. It uses the same
integer-ring normal form as recurrence reasoning and retains opaque
non-arithmetic input expressions as atoms. The inexpensive isolated
and unit-coefficient paths retain their existing representations.
When a coefficient itself contains arithmetic, such as a negative
constant or a cancelling input expression, the ring fallback establishes
the constant slope rather than treating it as an unknown multiplier.

For inequalities, all nonconstant polynomial coefficients must divide
exactly. The remaining integer constant uses the appropriate floor or
ceiling, including strict comparisons and negative slopes. No
runtime division is needed. Nonunit gcd rows produced by the sparse
product elimination kernel use this same isolator, allowing additional
integer systems whose solutions are integral polynomials. Original
contracts and task obligations still require independent verification.
A nondivisible residual is not accepted as an exact solution.

Regression tests cover both native schemas, generated JS, compact
round trips, guarded repair, scaled product systems, large integers
and 27,000 finite equivalence observations across signed coefficients
and all four inequality operators. The observations supplement, rather
than replace, independent contract proof. This is exact construction
for the supported polynomial fragment, not general integer division
or a complete solver for arbitrary integer systems.

#### Constructive sequence observations and shape-only proof

Immutable indexed updates and concatenations have exact observation
equations, including the fallback for every out-of-range integer index.
The same symbolic law is used by the proof normalizer and inversely by
the constructive kernel. For example, an integer sequence update may
be specified without an implementation:

```gs
fn put(s:ints,i:int,v:int,j:int,d:int)->ints
  ensures ints_len(result)==ints_len(s)
  ensures ints_get(result,j,d)==
    (i>=0 && i<ints_len(s) && j==i ? v : ints_get(s,j,d));
```

The constructor derives `ints_set(s,i,v)`. A concatenation observation
likewise selects the source sequence and translates the index by the
length of the left operand. The rule works for recursively typed
sequences, not just integers. Conjunction association and ordering,
duplicate premises and equivalent comparison orientations are normalized
as exact Boolean identities. Other postconditions remain independent
proof obligations. Declaration construction and relational repair share
the result constructor; this path does not require a generated helper,
a fixed sequence length, or a new runtime operator.

The collection proof normalizer now shares unchanged graph vertices and
memoizes derived observations. Length queries project shape before
normalizing values, so even a concatenation DAG of literal sequences
does not materialize its logical elements for a length proof. Derived
normalization uses a local work allowance and leaves the original
obligation available to the ordinary verifier if the allowance is
exhausted. The totality conditions on invocation operands remain
necessary for equational reasoning.

On DE3, a graph with 80 successive shared concatenation levels
represents 2^80 copies of a singleton in 82 body nodes and 4,131
encoded bytes. Independent structural verification of its exact length
took 6.67 ms in one resident-process experiment. The variable-input
version has 81 nodes and 4,086 bytes and verified in 16.16 ms. These
tests do not materialize or execute the exponentially sized sequence.
Regression coverage includes both native schemas, canonical source
round trips, emitted JavaScript, empty sequences, out-of-range indices,
large integers, nested records, incorrect updates and constructive
repair on the first candidate.

General iteration relations in contracts are still a separate extension;
these laws establish exact immutable sequence updates and concatenation,
not arbitrary quantified map, filter, search or reduction synthesis.

#### Total collection observations and constructive indexed maps

Function postconditions may now use the ordinary typed collection
operations and total function calls. The compiler checks the referenced
execution graph for definedness, including transitive calls, using the
existing declaration dependencies. An exact result equation can supply
the implementation directly, including filter/map pipelines, reductions
and multiple aggregates in a named record.

For an indexed universal relation, the constructor extracts the
pointwise expression from the existing Boolean fold. For example:

```gs
fn transform(xs:ints,k:int)->ints
  ensures ints_len(result)==ints_len(xs)
  ensures all(xs,fn(v,i)=>ints_get(result,i,0)==v*k+i);
```

The implementation is the ordinary canonical map. The same relation
works for recursively typed sequences. Independent verification checks
the source sequence, the fold identity and step, and the actual map
step after substitution of typed element, index and capture bindings.
The total-observation-equation certificate binds the complete obligation
identity and rechecks the execution graph, equations and admissible
domain witness. Record fields can be projected only after totality of
the original computation is established. Invocation-bearing contracts
use concrete semantics when the existing abstract composition plan
cannot represent their observations.

The selfhost semantic reduction table includes `find_index`, which
lowers to an ordered fold with initial value -1. The first matching
index is retained; an absent match returns -1. This is not another
runtime operator. Source reconstruction also recognizes the same
reduction over generic sequences.

Tests cover both schemas, generated and unoptimized JavaScript,
canonical source and graph round trips, first and absent matches,
empty sequences, nested records, large exact integers, portable
certificate replay, and incorrect implementations. These constructions
do not constitute a complete solver for arbitrary quantified sequence
relations. Partial postcondition calls and domains without an established
witness remain outside the new proof path.

#### Shared branching streams and completed demands

The hosted collection planner factors a product of total scalar folds,
dynamic lengths, indexed reads, and materialized map/filter results by
their admitted source and exact producer prefixes. A single traversal
dispatches each element to its live consumers. Each filter and map
retains its own input ordinal; downstream consumers share the output
ordinal of their prefix. Typed result sequences are finalized once
and shared by repeated immutable result fields. Ordinary static lengths
and direct indexed projections retain their cheaper paths. Partial
operations are admitted eagerly or retain their existing execution
order; the planner does not infer totality from a successful example.

A total Boolean fold with the accumulator as an operand of conjunction
or disjunction has an absorbing false or true state, respectively. A
total index search whose transition retains a nonnegative accumulator
also has an absorbing state. The planner derives these identities from
the typed transition, not its source name. Once all finite demands of a
branch are completed, the branch stops computing; when every demand of
a source group is complete, the traversal ends. The plan cache records
absorption identity alongside its existing dependency and recurrence
identities. Seeds, captures and fallbacks are still eagerly admitted.

On DE3, `node scripts/benchmark-native-collection-opt.mjs 200000 5 8 --products`
uses a 100,000-element source and a separate 100,000-element capture.
The branching fixture reduced actual source and capture element reads
from 500,000 each to 100,000 each. Five-trial median hosted execution
time was 69.22 ms with collection optimization disabled and 17.29 ms
with it enabled. A first-position search reduced source reads from
100,000 to one; two early indexed filter observations reduced reads
from 400,000 to three. These are instrumented element reads and local
generated-JavaScript timings, not physical memory traffic or a
whole-application speedup. The reported eliminated materializations
and passes describe the structural lowering plan. Regression tests
cover independent and overlapping prefixes, nested records,
concatenation boundaries, early and absent matches, large indices,
duplicate result references, partial transitions and eager operands,
and transition changes invalidating a retained plan.

#### Interprocedural collection composition

The hosted collection optimizer now exposes useful total producer and
consumer regions through the same typed call-substitution kernel used
by native scalar specialization. It selects collection-related callees
rather than inlining every scalar helper. A composed candidate is used
only when the ordinary collection planner can exploit the projected
region; otherwise the existing call and local execution plan remain.
Partial siblings and eager arguments are not erased. All invocation
operands, including iterations in an unused argument, must be total
for this substitution. A retained scalar call keeps its ordinary
compiled implementation. The planner bounds speculative composition
and the size of expanded surviving operands.

For example, separately declared transform, filter, sum, count, and
first-match functions can feed a record of observations through one
source traversal. Functions synthesized from total postconditions
participate in the same lowering. The original declarations, contracts,
program identity and public function entry points remain unchanged.
The linker remaps body and contract invocation dependencies together
over the canonical expression graph, including named iteration steps.

The component index distinguishes alpha-normalized semantic identity
from exact named binding identity. The former remains suitable for
reusing equivalent components; the latter includes the complete
reachable named declaration revisions and invalidates a compiled
plan if a renamed dependency disappears or a transitive helper changes.
Unrelated retained collection plans remain reusable. Collection plan
reports identify composed regions; surviving operand paths are marked
as projected paths rather than source edit locations.

On DE3, the reproducible experiment
`node scripts/benchmark-native-collection-opt.mjs 200000 5 8 --modules`
used a 100,000-element source and a 100,000-element capture. With all
other optimizers enabled in both variants, disabling only collection
composition gave 180.72 ms per call versus 20.64 ms with composition
(five-sample medians, eight calls per sample). Instrumented source and
capture element reads fell from 700,000 each to 100,000 each. The
accepted graph specializes seven distinct call applications, reuses
four, and dispatches three unique producer stages in one source group.
This measures hosted JavaScript execution, not a universal speedup
or physical memory traffic. Regression coverage includes contract
round trips through linked units, exact named dependency changes,
large signed inputs, partial ignored arguments, partial siblings,
and comparison with the original interpreter and local-only plans.

#### Resident projection composition and first-match demand

The existing immutable sequence algebra projects total map and filter
operations blockwise. A retained output block is keyed by the exact
source node, typed transition closure, scalar captures and, when
needed, input ordinal. Joining projected trees preserves surviving
output identities. Downstream folds reuse their existing ordered
transfer summaries over the derived root. Partial transitions retain
ordinary evaluation, including eager input and capture admission.
Changes to code identity or index-sensitive positions select different
summaries.

The compiler and resident interpreter share structural absorption
analysis. For a total integer search transition retaining nonnegative
accumulators and with selection independent of the negative seed,
the block transfer is its first relative matching index or absence.
An established left match terminates ordered reduction; absent results
retain the caller's seed. Absolute-index dependence belongs to the
key only when the predicate uses that index.

Projection summaries account unique immutable storage nodes through
reference-counted ownership edges in the existing demand resource
table. A parent keeps children owned after independent summary
eviction, and releasing the final owner reclaims the corresponding
estimated bytes. Other results may still be conservatively counted
separately. This is logical retention accounting, not process RSS.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --revisions
compared eight independent point-edit demands over modular map/filter,
sum and first-match functions. Five-trial medians were 173.09 ms per
update with zero retention versus 17.94 ms with an 8 MiB allowance.
Each retained update evaluated 256 of 16,384 projection inputs and
reused 16,128; downstream ordered folds evaluated 79--82 elements
and reused at least 5,091. After the first edit the search executed
zero steps on the seven remaining edits. Shared ownership reduced
estimated retained bytes after eight updates from 8,267,602 to
1,448,208 versus inclusive accounting. The benchmark independently
computes expected results. Regression cases cover nested records,
index shifts, changed code, partial transitions, negative and
nonnegative seeds, duplicate owners, eviction and zero retention.

#### Resident scalar stream transfers

The resident revision interpreter uses the hosted collection planner's
existing total producer graph. Independent scalar observations across
named calls and separate requests share admitted sources and exact
map/filter prefixes. For index-independent producer steps, the
immutable input block is a sufficient identity for its local stream
transfer. Additive scalar folds (including a certified separable index
term), lengths, absorbing Boolean folds and seed-independent
first-match reductions retain numerical summaries instead of projected
arrays. First-match summaries preserve the count of preceding filtered
elements; ordered composition shifts the relative result by that
count. A completed finite demand no longer visits subsequent blocks.
Other live consumers of the same source continue normally.

The existing aligned block reducer answers independently retained
summary coordinates and evaluates only the missing coordinates in one
prefix traversal. Retention uses the same bounded demand resource
table, including exact typed closure identity and scalar captures.
Different seeds reuse the same additive or first-match transfer.
Non-admitted regions, index-dependent producer steps, non-scalar
captures and other unsupported sink laws retain ordinary execution.
A materialized collection demand still uses the persistent projection
tree. No alternate representation of the source program is published.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --revisions --resident-streams
compares the same interpreter, edits and retention budget with only
resident scalar stream fusion disabled in the baseline. The final
five-trial run measured 4.065 ms versus 0.690 ms per update; retained
logical bytes after eight edits were 1,451,052 versus 184,130.
Every fused update read 128 source elements, executed 256 producer
steps and created no intermediate projection arrays. Cold medians
were 54.243 and 39.378 ms. A separate experiment measured 4.45x
update acceleration; timings depend on workload and host state.
These are logical retention estimates, not RSS, and demand reuse
counts can overlap across distinct output coordinates. Independent
oracles and regressions cover typed records, point edits, insertions,
removals, alternate seeds, changed code, partial calls, early matches,
and zero-retention execution.

#### Relative filtered-ordinal moment transfers

A stable, index-independent filter prefix defines a new ordinal domain.
All subsequent length-preserving integer polynomial maps and a unit
additive fold share that ordinal. The resident scalar stream planner
composes them with the existing polynomial segment certificate, then
retains only the coefficient-independent moment families of the
filtered prefix. A value-independent polynomial instead uses its
verified discrete prefix at the filtered cardinality. The weak
declaration composition cache retains symbolic plans, not input data
or specialized captures.

Each retained family stores a count and the exact vector of local
moments for one value power. Ordered composition shifts the right
vector by the left filtered count using the existing binomial origin
translation. Consequently insertion and removal of accepted elements
do not invalidate unchanged blocks merely because their filtered
ordinals moved. Concurrent demands for different degrees of the same
family share the highest required degree; a retained higher-degree
vector can answer lower coordinates. Changed coefficients, seeds and
polynomial suffixes reuse the same applicable numerical coordinates.

This path complements, rather than replaces, the existing raw-source
moment planner for unfiltered polynomial observations. A filter whose
membership may depend on the shifted ordinal, a non-polynomial indexed
map, or a non-additive sink keeps ordinary exact execution.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --revisions --ordinal-streams
compared eight insertions and removals at the beginning of a filtered
sequence with the same 8 MiB retention budget. Five-trial median
update time was 10.915 ms versus 0.999 ms; logical retained bytes after
eight edits were 1,636,550 versus 319,073. Each optimized update read
between 3 and 129 source elements, with zero projected intermediate
arrays. Cold medians were 81.466 and 60.717 ms. These are local timing
and estimated retention observations, not RSS or general complexity
bounds. Independent oracles verify all results; regressions exercise
both schemas, multiple composed maps, shared degrees, pure index
prefixes, insertions/removals, zero and negative coefficients, code
revisions, and zero-budget execution.

#### Position-dependent guard interval certificates

A total ordinal-dependent predicate can be projected onto its exact
integer line using the existing signed affine relation normalizer.
Each supported comparison gives a constant-truth interval containing
the admitted ordinal, including strict inequalities, equality,
disequality and negative slopes. Lazy Boolean branches intersect
the certificates of the evaluated conditions. Scalar captures are
specialized before normalization; independent terms retain ordinary
evaluation. Unsupported dependent expressions keep exact evaluation.

Persistent filter projections retain an interval of valid starting
ordinals beside each output root. Ordered composition translates the
right interval by the left input length before intersection. An
unchanged source block is reusable at any origin within that interval.
Only a missed certificate requires descent or reevaluation.

The scalar stream planner shares this certificate for a first indexed
filter preceded by total index-invariant length-preserving producers.
Its dependent aggregates, first-match and filtered ordinal moments
retain their relative transfers with the same validity interval.
A completed first-match or Boolean transfer needs only the certificate
of the inspected prefix. Later independently indexed filters retain
the ordinary materialized projection route. Index-only predicates
also partition ranges into constant-truth intervals: counts are
derived from interval lengths, and empty regions of other demands
are established without source cell reads. The common aligned block
reducer distinguishes derived coordinates from retained cache hits.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --revisions --positional-guards --accumulating-shifts
compared eight accumulating insertions using the same retention budget
and other optimizations. Median update times were 19.531 and 1.354 ms;
logical retained bytes were 2,674,281 and 421,530. The new path read
133--385 cells per edit without intermediate projections. An earlier
alternating insert/remove run measured 2.232 versus 2.355 ms and
804,540 versus 434,999 retained bytes: repeated old origins could
already be answered by the baseline. Interval retention is not
universally faster, especially around oscillating boundaries. A
65,536-cell index-only count required zero cell reads; the aligned
128-cell window sum read exactly 128 cells. Independent oracles and
signed comparison interval checks cover negative slopes, compound
conditions, shifts, typed results, unsupported predicates and
zero-retention execution. These are local timings and logical
retention estimates, not physical memory traffic or RSS.

#### Aligned multi-source scalar stream transfers

The resident stream interpreter now admits total map/filter stages
whose captured collections are read at affine coordinates of the
original source ordinal. The scalar region expander and existing
exact polynomial basis specialize a read into a typed column slot
with a signed slope and offset. Scalar captures and fallbacks are
admitted before execution. Unsupported coordinate expressions and
captures after a cardinality change retain ordinary evaluation,
including the existing observed-dependency route.

Source groups share their actual column geometry and producer prefixes.
The aligned storage reducer partitions at exact in-range boundaries
and combines the independently shaped immutable trees. Out-of-range
columns have an absent witness, distinct from every present cell.
Each retained demand names only its actual participating columns,
including node identity, local offset, stride and extent. Stage
binding identities are distinct from the retained transfer identity,
so changing the order of independent requests need not invalidate
the underlying facts. Aliased coordinates share a cell read. Fixed
coordinates specialize by the observed typed scalar value rather
than by ownership of the surrounding block. A changed neighboring
cell therefore does not invalidate a fixed-coordinate transfer.

Nonlinear predicates and conditional maps participate in the same
length, additive, first-match and filtered-ordinal moment algebra.
No intermediate collection is constructed for admitted scalar
observations. Existing totality and resource admission determine
when this route is useful; it does not change source semantics.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --aligned-streams
compared eight independent point changes and simultaneous insertions
over collections of lengths 8,192 and 8,069. The same retention
budget and other optimizations were used in both variants. Median
update time was 33.512 versus 1.542 ms and cold time 51.422 versus
17.358 ms. Each aligned update read 10--258 cells in total, without
a materialized intermediate projection. Logical retained bytes
after eight edits increased from 719,487 to 1,368,861: additional
alignment witnesses and scalar transfers trade memory for speed.
These local timings and retention estimates are not physical
memory traffic or RSS. Independent oracles verify all outputs.
Regression cases cover three sources, simultaneous and independent
edits, typed records, reversed and strided coordinates, huge indices,
empty captures, self-aliasing, fixed-coordinate observations,
request reordering, changed code, partial calls and data-dependent
indices that retain the ordinary exact observation path.

#### Observed filter incidence and unchanged projection geometry

A total integer filter whose captured collections are addressed by
data-defined coordinates now uses the existing observed projection
kernel. Exact row incidence refers to the source rows, including
rejected rows, not the compacted result. A leaf retains a compact
membership mask alongside its existing packed read evidence. When a
captured value changes, only affected row decisions are reevaluated.
Repair removes obsolete read incidences, admits new observations and
preserves the source order and exact missing-value semantics. Nested
read coordinates and lazy predicates use the ordinary expanded scalar
semantics. Unsupported predicates and partial functions retain ordinary
execution.

When repaired membership is unchanged, the exact owned output root
and its already measured geometry survive without rematerializing the
leaf. An internal projection uses weak witnesses of its two admitted
child outputs to preserve its previously joined root when both survive.
These witnesses do not keep additional storage alive. Consequently
rebalance or compaction of small projected blocks cannot cause
spurious downstream recomputation merely because dependency evidence
was refreshed. Map projections benefit from the same parent rule.
Eviction or an unavailable weak witness can cause recomputation, never
an incorrect retained result.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --observed-filters
compared eight changes to a 1,024-cell lookup table driving 8,192 rows.
The same interpreter, retention budget and other optimizers were used
with only observed filter repair disabled in the baseline. Five-trial
median update time was 17.579 versus 6.954 ms; cold time was 32.002
versus 25.383 ms. Each repaired revision reevaluated eight predicates
and read eight lookup cells. Revisions with unchanged membership
required zero downstream ordered-fold element evaluations. Changed
membership still requires the affected projected output blocks and
their downstream transfers; the experiment does not establish a
generic constant-time join. Logical retained bytes after eight edits
were 432,329 versus 628,655. These local timings and retention
estimates are not process RSS or physical memory traffic. Independent
oracles and regressions cover both schemas, two-hop references,
dormant derived consumers, lazy branches, absent-to-present
coordinates, code revisions, request reordering, partial predicates
and zero retention.

#### Shared keyed equality observations

A total equality fold admits a typed key projection from a source
row and a row-independent query. The existing collection planner
recognizes first-match, unit counting and absorbing Boolean folds.
Canonical scalar leaf paths also describe product keys: constructing
the same record explicitly does not create a different index.
Exact equality keys preserve integer magnitude, Boolean values and
text, without conversion to floating point or a lossy hash.

The resident interpreter uses the existing chunk membership directory,
which already tracks the exact ordered occurrences of immutable
blocks. Its raw observation mode additionally retains per-block first
positions and multiplicities, and an original-length prefix directory.
One entry answers first position, count, existence and universal
equality (or the corresponding disequality observations), independently
of the fold seed. A source edit replaces only changed block bodies;
reordered and repeated block occurrences retain their individual
geometry. Typed key projections stream directly into the directory.

The directory is promoted after four distinct queries and accumulated
ordinary fold work of at least one source traversal. This is a cost
admission heuristic, not a semantic premise. An isolated early
search retains its ordinary short-circuit route. Index construction
reserves workspace in the existing resource pool, checks a conservative
logical byte allowance before changing the directory, and retains
the completed index in the ordinary demand summary table. Numeric
immutable node identities avoid keeping obsolete source roots alive.
The current root identity is checked before every lookup; eviction,
reinitialization, rejected admission or a different projection cannot
produce a stale result. Partial folds and other non-admitted shapes
keep ordinary exact execution.

On DE3, node scripts/benchmark-native-collection-opt.mjs 1024 3 6 --keyed-folds
compared 512 queries over 1,024 elements, computing first position,
multiplicity and existence. With the same retention budget and all
other optimizers, three-trial median cold times were 1,609.613 and
39.270 ms; median update times were 412.038 and 20.078 ms. After
six revisions, retained logical bytes were 8,388,431 and 970,299.
The indexed path served all 1,536 inner observations on each
revision with 128--129 newly loaded source cells and no sequential
inner fold steps. The outer query collection still has to be
visited; these measurements do not claim constant-time end-to-end
joins or acceleration of every native machine backend. Independent
oracles check all results. Regression coverage includes both source
schemas, canonical composite keys, arbitrary integers, Unicode,
duplicate blocks, moves, insertion/deletion, partial predicates,
small-budget fallback and resource eviction. Retention is estimated
logical accounting, not process RSS.

#### Keyed observation repair across outer consumers

An admitted total scalar projection or additive outer fold can observe
an inner equality reduction through its existing shared key directory.
The observed coordinate is the canonical typed key, together with the
specific observation law (first ordinal, multiplicity or Boolean
quantification). Eager arguments and lazy control flow retain their
ordinary semantics. The equality index does not depend on the query
expression or initial accumulator, but each application still evaluates
its own query and seed.

The same sealed observation and row-incidence algebra supports keyed
coordinates alongside physical ordinal reads. Exact leaf evidence
retains values and their dependent row masks; parents retain exact
bounded key sets or a bounded union of conservative membership bits.
A missing bit proves that a changed key cannot affect the block.
Collisions only require further exact checks. Unchanged output roots
survive the same projection repair and ownership mechanism as ordinary
observed reads. Additive sinks use the existing observed affine transfer
kernel; no duplicate materialized intermediate collection is needed.

An index revision records exact changed multiplicities and changed
first observations for touched keys. A shift of retained block origins
can affect additional first ordinals; length changes can affect
complement counts and universal observations. Those cases retain exact
value revalidation. A short, resource-accounted history of sparse
impacts permits a dormant consumer to validate across skipped revisions.
An unavailable history is never interpreted as proof of unchanged
values. Index admission preserves ordinary short-circuit behavior:
a batch of first-match or absorbing queries uses a small trial through
the existing work-based probation before index promotion. Counts can
admit the shared directory directly. The new outer repair currently
covers admitted integer driver projections and additive folds with
captured integer sequences. Other shapes retain exact ordinary
execution, including the previously implemented typed equality index.

On DE3, node scripts/benchmark-native-collection-opt.mjs 2048 5 8 --keyed-outer
compared 2,048 outer queries over 2,048 source cells with position,
multiplicity and presence observations. Both variants used the same
8 MiB retention budget, inner key index and other optimizations.
Five-trial median update times were 147.764 and 8.071 ms; cold times
were 197.172 and 123.675 ms. Logical retained bytes after eight edits
were 3,207,389 and 1,234,692. Each revision loaded 128 indexed source
cells; the new path performed 4--5 actual outer key observations
rather than 6,144, and 5--6 exact key-fact validation checks.
Block span counters are not counts of executed row predicates.
An earlier run before the impact history gave 13.91x update speedup
but needed more validation checks for dormant blocks. Measurements
are local timings and logical retention estimates, not process RSS
or physical memory traffic. Independent oracles and regressions
cover repeated keys, unchanged observations, multiple distinct
queries sharing an index, branches, missing keys, very large integer
keys, shifts, dormant consumers, changed drivers and zero retention.

#### Structured keyed observations and composed record joins

Scalar-product types include integer, Boolean and text leaves and
recursively typed records. The existing total region expander can
expose a scalar-product helper with admitted typed sequence operands
to the observation planner. The structured observation cut admits
sequence capabilities as actual read or recognized equality-fold
sources, not as opaque scalar values. Multiple indexes and ordinary
ordinal reads may coexist in the same lazy scalar graph. Its
canonical DAG is evaluated once per row, so a repeated lookup or
record construction inside a composed helper is not executed again.

Structured driver maps, filters, and additive integer folds use
the existing observed projection and affine transfer kernels.
A typed point observation retains the exact canonical encoding of
the admitted value (or exact absence), with the same row incidence
and bounded ownership as numeric evidence. The typed value column
is lossless; numerical columns keep their existing compact forms.
A value too large for the observation budget uses conservative
whole-source evidence. Neither a hash nor host object identity
establishes a structured value's equality.

Observed record outputs retain their immutable typed geometry
when repaired values are structurally equal. The derived source
identity and weak physical-root witness now also support typed
storage, so a downstream lookup can share an index or reuse an
unaffected ordinal observation of a derived record collection.
A changed driver block still uses ordinary immutable block
geometry. Structured point reads presently observe the complete
record, not an inferred individual field path.

On DE3, node scripts/benchmark-native-collection-opt.mjs 2048 3 8 --typed-joins
compared a two-hop compound-key join with 2,048 driver rows,
2,048 item records and 1,024 rate records. Three consumers return
nested quote records, an additive total and filtered driver
records. Both variants used the same 32 MiB retention budget and
the existing equality indexes. A count request admitted the two
indexes before the measured first report. Three-trial median
report times were 270.853 and 246.627 ms; median revision times
were 210.162 and 15.650 ms (13.43x). The separate warm-query
medians were 104.558 and 93.763 ms. Logical retained bytes after
eight point edits were 9,379,476 and 4,330,626. The earlier route
performed 2,048--2,049 indexed observations per edit. The new
route performed 0--12 indexed observations and repaired 0--6
outer rows across the three consumers. Both loaded 128 index
input cells per edit. All reported values were checked by an
independent exact map oracle. These are local timings and
logical retention estimates, not process RSS or physical memory
traffic. Tests cover both source schemas, nested products,
arbitrary integer and Unicode keys, duplicate matches, changing
second-hop references, missing values, shifts, typed derived
sources, ordinary direct reads and zero retention. Other shapes,
including opaque sequence-bearing scalar results, retain their
ordinary exact execution.

#### Field-sensitive observed record coordinates

The canonical total scalar execution DAG now transports demanded
record paths backward through field access, reconstructed products and
conditional alternatives. Whole-value use dominates narrower paths;
bounded demand sets conservatively widen rather than omit a field.
An admitted keyed equality query additionally transports its exact
capture demand from the scalar query expression to the outer argument.
Consequently a second-hop key can depend on a field of a preceding
record lookup without depending on the rest of that record.

A specialized record read observes a virtual field-product coordinate
of the existing source. There is no materialized column or second
index: the original source ID, immutable root, ordinal geometry and
impact history remain authoritative. The observation namespace retains
the exact selected paths. An individual integer field uses the normal
packed integer representation; other scalar products use exact
canonical encodings, with absence distinct from a present value.
The same sealed read incidence and repair algebra verifies these
coordinates against a changed source. Whole escaping records and
unrecognized operations retain ordinary complete observations.
Oversized evidence widens conservatively. Static demand is a union
over possible lazy alternatives, so an inactive branch may still
contribute a field; this does not establish a minimal dynamic
dependency for every row. Driver block edits still use ordinary
immutable storage geometry.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --field-observations
compared 8,192 driver rows, 2,048 record entries and 64 distinct
queried keys. Each report returns a price sum, nested code projection
and active-row filter. Both variants used the same existing index,
observed outer repair and 32 MiB retention budget; a separate count
request admitted the index. With 512-character irrelevant labels,
five-trial median update times were 383.501 and 22.050 ms (17.39x);
first report times were 383.933 and 325.705 ms. The previous route's
whole-record evidence exceeded the bounded leaf observation allowance
and repeated 24,576 keyed observations per revision. The specialized
route needed zero for label-only edits and 128 for each relevant
field edit. Logical retained bytes were 2,176,247 and 2,188,177.
With --short-field-payload (8-character labels), the previous
route retained exact leaf incidence and required 384 row repairs
per edit. Field observation again needed zero or 128. Median
update times were 38.783 and 17.717 ms (2.19x), first report times
412.931 and 473.929 ms, and retained bytes 2,196,197 and 2,188,177.
The shorter-record case therefore trades some cold evaluation cost
for cheaper revisions. Index input reads remained 128 per edit
in both experiments, and the specialized route performed 192
field-fact validation checks per revision. All results were
independently verified. Timings and logical retention are local
measurements, not physical traffic or RSS.

Regression coverage includes both source schemas, exact nested
paths, simultaneous whole and narrow consumers, conditional
demand unions, independently changed price and code fields, multiple
read coordinates sharing one index, changed code and key identities,
absent values, zero retention and multi-hop query captures whose
unrelated fields change. The second-hop regression verifies that
changes to an unused price or tariff note need no outer search, and
that changing a tier retires the obsolete tariff dependency.

#### Executed branch field products and shared current facts

For an admitted record lookup with several statically required paths,
the execution DAG supplies the actual lazy guard choices after each
row evaluation. A bounded execution-local specialization narrows the
static product to the paths required by the selected conditional
alternatives and short-circuit operands. Unknown guard values keep
the static union. Narrowed paths are grouped into one exact product,
rather than adding an independent wrapper for each field. Canonical
source/path identities reconstruct old products during validation,
and the observation namespace separates the dynamic law from ordinary
static field observation. When a guard changes, the existing repair
mask removes the old row incidence and seals the new one. Whole
escaping values and unsupported cuts keep conservative observations.
This law does not assume that every possible dynamic dependency
can be reduced to a scalar field product.

The existing bounded revision-validation workspace also admits exact
current field values. It retains weak current source owners, exact
path identities and ordinal coordinates, independently of any sink's
row incidence. Each consumer still seals its own dependency masks.
A successful ordinary collection read supplies its value directly to
the observer; absence is determined independently of the fallback,
so the observer need not repeat the physical lookup. Validation and
execution can share a current encoded field fact without retaining
another source revision. The workspace partitions only when field
facts are needed, leaving numerical-only proof admission unchanged.
Budget exhaustion keeps ordinary exact execution. No new durable
cache or second index is required.

On DE3, node scripts/benchmark-native-collection-opt.mjs 8192 5 8 --dynamic-fields
compared 8,192 driver rows over 2,048 records with 32 distinct queried
keys, a conditional sum, map and short-circuit filter. The same
32 MiB retention budget, equality index, current field fact sharing
and static field laws were enabled in both variants. Five-trial
median revision times were 29.071 and 28.968 ms: the measured
overall time difference is negligible. First report medians were
241.741 and 241.032 ms. Dynamic branch incidence reduced actual
outer lookups over eight edits from 5,376 to 3,328 and eliminated
all lookups in three revisions. Logical retained bytes were
2,220,724 and 2,247,257 after eight edits. An initial per-field
wrapper design was slower and was replaced by the grouped product.

The same benchmark with --shared-field-facts keeps dynamic field
products enabled in both variants and changes only revision-local
field fact sharing. First report evaluations of exact field
products fell from 6,144 to 48, with 6,096 hits; median first report
times were 302.039 and 275.624 ms. Median revision times were
34.758 and 28.725 ms (1.21x). Logical retained bytes after eight
edits were identical at 2,247,257, excluding the existing transient
validation workspace. All reported outputs were checked by an
independent oracle. These local timings and estimated logical
bytes are not machine-backend speedups or physical RSS.

Regression coverage checks both source schemas, conditional and
short-circuit paths, changed guards, independent consumers, newly
inactive fields, missing keys, nested record paths, multi-hop
captures, code changes and zero retention. The old static-union
regression now verifies that an inactive branch does not repair
rows merely because another consumer observes its field.

### Behavioral deltas and semantic projection

A conditional postcondition constrains only the inputs where its condition holds. It does not establish preservation on the complement. The existing exact-result goal can express both parts with one relation, for example `fee=x>=100?x+5:before.result`. In the regression in `test/native-task-goals.test.mjs`, a candidate that reduces the fee for every input satisfies the conditional goal but fails the exact-result goal; the verifier produces an input outside the change region. With three dependent observations, fee, invoice and screen, a goal on fee alone cannot establish a single-site repair preserving the other two. Exact-result goals on all three permit one shared edit to fee, with all three goals and program contracts proven. This is a small pure-function experiment, not evidence for automatic intent inference across arbitrary state, effects or interfaces.

The forward-result goal `fee=>x>=100?x+5:before.result` explicitly requests the same result relation for the root and its transitive direct result forwarders. The native goal compiler indexes actual call edges on the pinned baseline and substitutes typed, call-free argument projections into the target expression. On the baseline domain of a forwarder its old result is precisely the old callee result at the projected arguments, so `before.result` remains a reference to the old observation rather than an expansion of the old implementation. Source relationships, not coincidentally equal computations, determine propagation. The ordinary typed goal definitions are deduplicated and independently verified; equivalent explicitly enumerated goals retain the same task identity, certificates, repair preview and persisted representation. Other observations remain subject to the ordinary behavior comparison.

Before automatic repair or literal synthesis, the existing verifier checks overlapping baseline domains for inconsistent exact target values. A concrete witness with distinct required values establishes `conflicting-goals` before candidate search. Empty overlaps and undecided checks are not reported as contradictions. Distinct nonconflicting goals remain independent requirements.

Run `node scripts/benchmark-native-agent-edit.mjs --forward=1000` to compare 1,000 explicit compact goals with one forward-result goal over 1,001 functions, including an unrelated function with the same original computation. Both paths synthesize one edit with the same semantic hash and preview ID, verify all 1,000 intended observations, preserve the unrelated function, and accept the same result. In the December 14, 2026 run, requests decreased from 42,031 to 184 bytes (228.4 times); the two paths each returned 561 response bytes. With 128 observations, requests decreased from 5,407 to 184 bytes and responses were 558 bytes in both paths. These are serialized MCP payload sizes, not measured model tokens or inference time.

The projection compiler now composes immutable shared expression graphs, visiting unique nodes rather than their expanded occurrences. The canonical typed goal representation uses ordinary trees for inexpensive relations and a topologically ordered DAG for relations whose normalized tree encoding would cost substantially more or exceed the source tree depth. Graph references point to earlier nodes and are type-checked through the existing native expression frontend. New equivalent tree and graph inputs select the same identity; historical typed tree tasks retain their exact stored fingerprints, including when exporting or checking their original relation certificates. The representation choice uses normalized parameter coordinates so that renaming parameters does not inhibit proof reuse.

The graph representation flows through symbolic lowering, concrete counterexamples, literal synthesis, consistency checks, the task journal and the MCP task interface. The concrete evaluator demands only live conditional branches and memoizes a shared node in its current binding environment. A graph is not an additional computational semantics or a replacement for the native proof kernel. Small goal-derived source bodies can still be constructed from either encoding. The resident source-body representation now shares immutable expression nodes, but v0 source-body serialization and fingerprints remain tree-based. Expensive body materialization is therefore reported as deferred search work rather than silently declaring that the full repair space was exhausted. Graph-specific numerical proofs use the existing algebra and its normal evidence rules; the legacy text-word proof construction is not yet graph-native.

Run `node scripts/benchmark-native-agent-edit.mjs --projection-depth=40` and `--projection-depth=128` for a chain in which each direct forwarder doubles its argument. The former materialization path exhausted its work budget at depth 40. In the new experiment, the final goal at depth 40 has a mathematically calculated 2,199,023,255,556 tree-node occurrences but only 46 distinct graph nodes (1,950 encoded bytes). At depth 128 it has 134 nodes (5,622 bytes). Both experiments independently establish every goal, synthesize one change, preserve an unrelated function and reach the same accepted program and preview identity from explicitly enumerated canonical goals or the single forward expression. The respective forward requests total 163 bytes in each experiment; explicit canonical requests total 48,820 and 386,288 bytes. The corresponding complete task encodings are 48,881 and 386,349 bytes. Expanded counts are calculated, not allocated; the experiment does not claim equal reductions in runtime or model tokens.

The present projection semantics cover direct result forwarding with call-free arguments. General relational transformations, graph-native target lowering, task-wide shared storage (rather than one graph encoding per large goal), state and external effects, and cost-optimal synthesis remain development directions. The objective is reduced total agent work at equal behavioral assurance.

### Counterexample-guided native repair

`gs_native_synthesize` and the resident edit session's synthesis API derive a replacement for a selected typed integer or Boolean literal in a function body. The request references an existing task identity or inline goals and the exact revision and expression fingerprint. The task stays anchored to the original program. A private symbolic template substitutes one unknown value at the selected source location, retaining source function identities even when multiple functions have equal canonical execution identities. It uses the same symbolic expression lowering and native-first solver dispatch as the verifier.

The initial task counterexamples become necessary constraints on that unknown value. A satisfying assignment creates a normal typed candidate. The verifier then checks the goal over its complete declared domain, independently of the concrete samples, and examines affected contracts and behavior. Further counterexamples from failed goals, affected contracts or unexpected behavior refine the symbolic constraints. In synthesis, the default intended change scope is the set of goal functions; the caller can supply a different scope. The algorithm produces an ordinary revision-pinned preview when goal verification succeeds, affected obligations are established or unchecked as appropriate, and other affected functions preserve their previously defined behavior. Unchanged pre-existing findings remain visible. It does not change contracts or publish a revision. An infeasible sample formula establishes that the selected single-literal repair space cannot meet the collected necessary constraints; an unknown result or exhausted iteration budget is not such a proof.

This first synthesis fragment searches the value of one selected literal, not arbitrary algorithms or all edit locations. It reports the attempted values, sample kinds and concrete inputs, goal and proof outcomes, and native/external solver work. Run `node scripts/benchmark-native-synthesis.mjs 1000 15` for a comparison with a known-correct patch, using separate resident sessions and the same prepared goals. The experiment measures actual symbolic search and verification, excluding AI inference, transport and startup.

### Dependency-directed repair and expression construction

`gs_native_repair` uses a revision-pinned task without requiring the caller to identify an edit site. For the current pure acyclic fragment, an edit to one function body can change a failed goal only if that function belongs to the goal's transitive dependency closure. The intersection of these closures is the necessary search region for one-site repair; unrelated declarations and functions affecting only a subset of the failed goals need not be explored. The report exposes both union and intersection sizes. Sites are ordered by dependency distance and expression traversal order.

The current search grammar includes symbolic single-literal repair, type-preserving operator and argument changes, projection of existing same-type operands, and result expressions derived from explicit goal equalities. For conditional goals the constructed expression retains the original body outside the input predicate. The original result can be substituted using the previous body because a single edit does not change its acyclic callees. Concrete samples discovered during the search are shared when they remain necessary for other edit sites. A sample from an already-failing baseline contract is not imposed indiscriminately on unrelated sites.

Speculative concrete candidates use a sparse, single-function body overlay and the ordinary interpreter to reject candidates that violate a known necessary condition. The symbolic literal template also uses that overlay. Rejected concrete candidates do not require full typed program construction or a solver call. A candidate surviving concrete screening is compiled by the canonical structured frontend and evaluated by the same independent task, affected-contract and behavioral verification path used by single-literal synthesis. Successful repairs return ordinary unaccepted previews. The intended scope defaults to goal function names, as in single-literal synthesis. Search budgets and unknown solver results remain distinct from exhaustion of the defined search grammar. The single-site grammar is supplemented by joint synthesis below; arbitrary program synthesis and inference of natural-language intent remain separate work.

Run `node scripts/benchmark-native-repair.mjs 1000 11` to measure site discovery and synthesis compared with a known-site symbolic repair or a known correct operator. Timings include complete resident candidate verification and exclude startup, transport and AI inference.

### Joint mathematical repair

The existing repair endpoint also accepts `maxSites` greater than one. Its default remains single-site search for compatibility. The joint search uses the union of failed-goal dependency closures and their transitive callers as a candidate region. Caller sites can supply a compensating edit that preserves existing behavior while another edit achieves a goal. Each candidate literal set must cover every failed goal structurally; bit-set unions and suffix coverage prune impossible site combinations before invoking a solver. Coverage is necessary, not sufficient, and is not a proof of an edit's effectiveness. Candidate and topology budgets report search exhaustion separately from an exhausted defined search space.

A private multi-hole typed template overlays changed function bodies on the same immutable source index. The solver assigns all selected integer or Boolean literals in one constraint system. Samples are evaluated against the original baseline and the complete symbolic candidate, including changed callees. Each selected literal changes; exclusions remove previously refuted assignment vectors, not individual values. New counterexamples refine the joint system. Candidate acceptance uses the same canonical compilation, independent goals, affected contracts and out-of-scope behavior comparison as single-site repair. When applicable, a second joint construction tier derives whole result expressions from goal equalities for distinct failed goal functions, screens them using a sparse body overlay, and verifies the combined program. The successful result contains an ordered `operations` array and one ordinary unaccepted preview; no intermediate revisions are published.

This is a defined search space of joint literal assignments and combinations of goal-derived result bodies, not exhaustive synthesis of all multi-site programs. Run `node scripts/benchmark-native-joint-repair.mjs 1000 11` for independent repairs, caller compensation and joint expression construction. The benchmark excludes startup, task definition, transport and AI inference.

### Demand-driven declarative relations

The semantic environment also supports keyed finite relations and derived relations. The GS source declarations `relation`, `derive`, `join`, and `group` compile to the canonical `gs-code/native-relations-v1` model using the same typed expression frontend as functions and state. Declarations resolve in dependency order, independent of their textual order. Each base relation has an explicit primary key; projection inherits that key, an inner equijoin uses the pair of input primary keys, and a grouped relation uses its grouping expressions. An ungrouped aggregate has one row, including on empty input. The current aggregate algebra is exact signed integer sum and count. Group membership count is maintained separately even when count is not selected.

The logical relation is a finite partial map from keys to typed rows. Selection and projection operate pointwise; joining selects pairs whose typed index keys agree and whose optional predicate holds. For a source change, a group subtracts the old row's contribution and adds the new row's contribution. For a join, the affected pair set is the union of pairs incident to changed input rows in the old and prospective new indexes. Evaluating each such pair once against the prospective state accounts for changes on both sides without double counting. Shared indexes are identified by source relation and canonical normalized key expressions. The runtime stages index bucket changes, not copies of entire indexes.

Page queries and explicitly activated views materialize derived relations; their ancestors activate first. Exact-key queries can use demand-directed evaluation without creating the entire view. The shared topological dataflow queue schedules materialized consumers of actual visible changes instead of scanning the entire graph. Static expression read sets skip row changes irrelevant to a consumer. Hidden aggregate multiplicities are committed even if an aggregate's visible value does not change. Sparse overlays give preview and apply the same semantics, including coalescing repeated writes to the same key; the old state remains visible until the complete transaction succeeds. The revision advances only for a net change to base facts. Returned changes can be paginated or omitted. Exact-key queries choose a primary-key access, an indexed restriction, or a demand-directed group calculation. Building a missing secondary index can require a first scan; unsupported restriction shapes fall back to materializing the required source.

`node src/cli.mjs native-relations-ir examples/native-logistics-relations.gs` emits canonical typed declarations. `node src/mcp-stdio.mjs --native-relations examples/native-logistics-relations.gs [--initial data.json]` exposes a resident session to agents through the standard MCP transport. Its describe, query, preview and apply operations expose typed keys, dependencies, materialization status and exact deltas. The example uses an inner join, so an order without any recorded expenses is not included in that particular profit report. This is an example policy, not an assumption imposed on other models.

The relation runtime supports both memory-resident execution and the native durable journal described below. Exact algebraic delta rules and structural typing are used by construction, while the entire implementation has not yet acquired independently checkable mathematical correctness certificates. The native language also now supports immutable integer vectors, finite map and fold with statically bound step functions, and constructive cardinality guarantees for maps with established total steps. Execution fingerprints include those step dependencies. General symbolic iteration obligations remain unresolved rather than being handed to a scalar solver.

The runtime recognizes join or grouping restrictions that exactly match a primary key, including permuted composite key columns. In that case the primary row map already supplies the index and no duplicate bucket structure is allocated. Secondary indexes are shared by source and canonical key expressions. A bucket containing a single row stores that row key directly; only a genuinely multi-row bucket allocates a set, with promotion and demotion on committed changes. Index expression read sets skip irrelevant changes. Indexes constructed by point demand are maintained transactionally even if no materialized view subscribes to them, including replay of committed records in another process.

A cold exact-key request for a projection computes the source key directly; an exact join key resolves its two constituent source keys and checks the original equalities and predicate. A group restriction is pushed through projections by expression substitution, and through a join when its grouping expression depends on only one side. The restricted side supplies candidates and the opposite side is resolved using its join key. Aggregation uses the same exact sum/count algebra as full materialization and preserves the empty global group. Mixed-side restrictions can materialize the necessary source and build an index there. No new durable derived rows are introduced. The default keyed query does not implicitly subscribe the whole derived view to future delta reporting. Use a page query (including limit:0) or materialize:true when a fully maintained view and its subsequent deltas are useful. The optional expectedRevision pins a query to the requested revision, including when fetching pages. Point query work counters distinguish index construction, group contributions and join candidates. The existing describe interface accepts includeStorage:true for resident base/derived row and secondary bucket counts without returning the rows themselves; counting buckets is done only when requested.

The reproducible benchmark `node scripts/benchmark-native-relation-demand.mjs 100000 1000 21` compares explicit full activation with point demand for a customer-profit query and subsequent expense changes. The point mode avoids all derived row materialization in this model but retains secondary indexes over base facts. The fully materialized mode offers cheaper repeated group reads at the cost of initial construction and incremental maintenance. These are logical resident counts and measured in-memory latencies, not a heap-byte measurement or a universal speed guarantee. The current selection combines structural demand planning with bounded adaptive point-result residency. Reclamation of previously activated full views remains separate work.

Adaptive residency is a separate disposable optimization over the same relation engine. A first sufficiently expensive point computation records only a bounded probation key. A repeated request can retain the resulting row (including absence). Non-group results collect actual dependency observations; eligible group results can instead be maintained by sparse deltas. The cost signal is structural work: derived accesses, bucket lookups, group contributions and join candidates, excluding first-use index construction. This avoids treating a one-time index build as recurring query cost. Two-touch admission keeps one-off scans from displacing established resident results. A bounded least-recently-used resident set and a separate bounded probation set retire idle or less recently used entries. Invalidating a result preserves only the probation key, allowing the next computation to readmit an established hot request without serving an obsolete value.

For observationally memoized results, dependencies use the actual table key, including a missing row, the contents of an indexed restriction bucket, including an empty bucket, or the whole relation for an unindexed scan. They refer to logical access identities rather than the physical lifetime of a secondary index. Reverse subscriptions identify which cached results depend on changed keys or buckets. The transaction stages invalidations from the exact net visible before/after deltas, including derived deltas, and retires the affected entries only after successful publication. A preview, failed publication or net no-op does not invalidate a value. A change to unrelated keys leaves the result reusable across revisions, including durable replay by another process. Bucket and row observers are intentionally conservative at that granularity: a changed unused field can still retire a result. They do not represent independent proof certificates. Explicit full materialization discards redundant point results for that relation.

Resident group results now use sparse incremental differentiation by default. Admission retains only the requested aggregate row (including hidden membership and absence), rather than recording every contributing row or bucket as a dependency. The existing transaction supplies canonical net old/new changes. A shared, transaction-local delta evaluator follows dormant projections, equijoins and intermediate groups, using active table deltas as boundaries. For joins it takes the union of old neighbors and matching changed new neighbors, deduplicates candidate row pairs, and evaluates the original join predicates on both sides of the transaction. This also handles simultaneous changes on both sides and self-joins. For groups it subtracts old contributions and adds new contributions using the existing exact sum/count algebra; only resident root keys are patched. An unchanged visible value can still require updating hidden group membership. Intermediate deltas and old-state point reads are shared between affected roots within a transaction; unrelated rows are not copied into permanent derived tables.

Sparse delta planning reads the old state without creating or activating a view inside the transaction. Existing indexes can supply affected neighbors; small unindexed sources may be scanned within the planning budget. If a dormant access cannot be resolved this way or the bounded work allowance is exhausted, the affected resident root results are invalidated for exact demand recomputation. No partially computed delta becomes visible. The engine stages changes before durable publication, and publishes the new memo states only after the same successful commit as the base mutations. Failed publication, preview and no-op leave memo values unchanged. Durable replay uses the identical path. Successful maintenance also refreshes the residency age of secondary indexes it used. The memory account tracks the actual retained aggregate entries instead of per-contributor reverse observations. No additional durable data is written.

The runtime residency option incremental:false selects the original observational memo policy for comparison. The deltaWork setting controls the bounded sparse maintenance effort (default 20000 structural work units per changed transaction); it is not a limit on valid data or mutation size. Work exhaustion trades cached-result reuse for ordinary recomputation, not correctness or transaction capacity. Work reports distinguish incremental contributions, candidate join pairs, staged patches and fallbacks from materialized-view deltas; memo statistics count actual retained updates separately. This strategy benefits repeated reads of expensive, frequently changing groups, while sparse maintenance of changes outside the requested groups can add write cost. The reproducible benchmark `node scripts/benchmark-native-relation-incremental.mjs 100000 100 1000 16` compares the two memo policies under fully hot and mixed workloads with warm indexes. It checks equality of every returned row. Timing excludes warmup, IO and transport; estimated memory excludes base data and secondary indexes. The default adaptive policy can suspend uneconomic maintenance and return to demand evaluation, without requiring a full materialization or per-contributor observation graph.

Adaptive maintenance accounting operates per resident group relation. Admission observes the repeatable structural cost of a point computation, excluding first-use index construction. Each retained result records that cost and each cache hit replenishes the relation's credit. Admission smooths the cost estimate; the credit capacity is four times the larger of the current observed cost and the smoothed estimate, with a small floor of 32 work units. Repeated hits use the recorded cost directly, without re-estimating it. A transaction charges actual sparse-delta work against that credit, sharing completed intermediate calculations with other roots. A dependency-closure check avoids evaluating roots whose base relations did not change. If the next unit of work exceeds the root's remaining credit, its maintenance is suspended, its cached values are discarded atomically with the successful commit, and only bounded probation keys survive. The next exact read can re-admit a previously useful result immediately with newly earned credit; no spent credit or obsolete value survives suspension. This avoids maintaining unread results throughout a write burst and avoids a second full warm-up calculation after renewed demand. A root that exhausts its credit does not suspend other roots with sufficient credit; the transaction-wide sparse planning allowance still applies. Preview and failed durable publication do not charge credit or suspend a result. All cache decisions are disposable and independent of the journal's canonical state.

The optional residency setting adaptive:false retains static incremental maintenance for controlled comparison; adaptive is enabled by default. The existing diagnostics expose maintenanceWork, remaining aggregate maintenanceCredit, adaptiveSuspensions and adaptiveSkippedRoots (the latter counts dependency-disjoint roots skipped by the planner). The accounting is a deterministic heuristic based on actual observed structural work, not measured CPU cycles, elapsed time, heap bytes, or a guarantee of globally optimal scheduling. It is amortized at the relation level, not yet independently optimized for every individual group key. The benchmark `node scripts/benchmark-native-relation-adaptive.mjs 20000 200 1000 8 7` compares static and adaptive maintenance for both frequent interleaved reads and a write burst followed by reads, using alternating runs and checking every returned row. It excludes initial load, warm-up, durable IO and transport. The hot-read scenario can have timing variation or accounting overhead even when its mathematical work count is identical; the write-burst scenario reduces maintenance work at the cost of recomputing the first subsequently demanded result.

Secondary indexes created only for demand are separately retained by least-recently-used order and logical idle age. The runtime counts row memberships incrementally as index patches commit. An index used by an active full join is pinned; otherwise it may be reclaimed after a query or successful transaction. Oversized demand indexes can be used transiently during a computation, so the retained membership budget is not a peak allocation limit. Retiring an index does not invalidate logically independent result observations; writes still compare changed rows against watched restriction identities. Reopening a durable store rebuilds these disposable structures from facts when needed, without changing the journal or model identity.

Shared disposable resource accounting is implemented in native-resources.mjs. Ordinary native relation engines and verifiers in one process share the default pool (64 MiB of estimated resident cache accounting). An embedding application may create an isolated pool, change its estimated capacity, or use resources:false to compare independent local policies. The pool registers separate clients for demand-only secondary indexes, point results, decoded persistent proof packs, and reusable in-memory proof evidence (contracts, composition theorems, and behavior/goal results). Index accounting is updated with actual membership insertions and removals; point accounting includes bounded probation and observation structures; proof accounting uses serialized payload and per-entry estimates. This is a conservative logical account, not a measurement of V8 object size, RSS, solver allocation, or a hard limit on valid programs.

Pressure is resolved in reconstruction tiers: decoded disk packs first, then demand-only indexes, then compact result and proof evidence; within a tier the least recently used client is reclaimed first. The per-client reclaim operation releases its old packs, indexes or entries. Index and point-result lifetimes are separate, so releasing a large index need not erase a small already computed result. The policy is heuristic rather than an optimal resource-allocation proof. Proof packs remain on disk and use the existing authenticated memo on reload. Reclaiming in-memory evidence may require later proof search if no persistent copy is available; it never establishes a new proof claim. Existing local cache limits and durable pack format remain unchanged.

Synchronous relation operations pin both disposable clients through the transaction or query boundary; asynchronous proof verification pins its evidence and current pack read passes until completion. Reclamation can release other idle clients but cannot remove a staged index or the stable pack snapshot used by an active read pass. Capacity may temporarily be exceeded by pinned work and is reconciled at release. Authoritative facts, journals, active materialized views and their required indexes are not registered as disposable resources. The pool uses weak registrations so an abandoned engine is not kept alive by the global accounting service. Explicit verifier close removes its registrations. Reclaim callback failures are counted rather than reported as a failed committed transaction. The existing native edit-session status accepts includeResources:true, and relation describe with includeStorage:true includes aggregate pool counters and its own disposable cache estimates. No new agent endpoint or durable resource-history file is needed.

The benchmark `node --expose-gc scripts/benchmark-native-resources.mjs 50000 4 8` measures four live relation sessions with 50000 facts each and a verifier holding 250 proof results, then reduces the shared accounting capacity to 8 MiB. It compares all requested values after reclamation, counts reused proofs, and optionally measures V8 heapUsed after explicit garbage collection. The forced GC is a benchmark operation, not a runtime policy. The current pool is process-local; cross-process physical memory coordination, heap pressure sensing, compiler IR lifetime accounting and a shared disk-capacity policy across independent stores are separate work. Cross-process verification scheduling is described below.

Cross-process verification coordination is implemented in native-work.mjs. A shared local proof-cache directory defines a work domain; its canonical path and local user identity identify the scheduling namespace. Identical native contract batches acquire one claim keyed by their normalized obligation set and backend namespace before beginning the verification read pass. Renaming functions or parameters does not change those obligation identities. Goal and behavior batches also coordinate identical typed requests. Batching preserves efficient multi-entry pack publication for the inexpensive native kernel. The expensive external backend additionally coordinates individual contract, conditional composition, goal and behavior obligations across otherwise different batches. The owner rechecks authenticated evidence after acquiring the claim, computes only when necessary, and publishes a definitive result before releasing ownership. Waiters still validate memo authentication and re-evaluate counterexamples in their own source context. Unknown outcomes are not shared as established evidence. Native contracts, goal predicates and behavior comparisons can also share semantic-group claims across partially overlapping batches. The group identity is derived from the existing memo namespace and the physical pack slot of the normalized obligation; eight groups cover the 32 packs. Thus independently named programs sharing the same private proof-cache directory coordinate matching obligations without sharing source revisions. A native dependency-ready frontier drains available groups and publishes their accumulated evidence before releasing each group; it never holds two native group claims simultaneously. Goal and behavior reports retain their original request order. Targeted group refresh makes new authenticated evidence visible while retaining the existing pack snapshots for unrelated groups. Grouped publication can trade more synchronization and disk traffic for less repeated solver work.

The native group policy defaults to auto. A bounded structural proxy selects group scheduling when a batch has a nonresident obligation with at least twelve parameters, substantial expression complexity (64 visited expression nodes), nonlinear multiplication or a call/iteration. Small affine obligations retain the previous whole-batch strategy; a fully resident batch needs no native group claims. This is a deterministic initial cost heuristic, not a measured optimum. The embedding option coordination.nativeGroups can be true (group scheduling), false (whole-batch scheduling), or auto. Report counters nativeGroupedPasses, nativeBatchPasses and nativeGroupClaims expose the actual selection. Ordinary tools and durable edit sessions now default to the per-user semantic proof space described below. An explicit proofCacheDir still selects the existing isolated cache interface. Separate directories have separate authenticated evidence domains; no per-obligation file is created.

For explicit external-backend contract checking, a dependency-ready frontier tries available obligations without blocking on an already claimed one. Independent functions can make progress while another agent establishes an occupied obligation; dependent functions become ready only after all their dependencies have been processed. Conditional theorems still require the established premises of the current revision. If every ready obligation is occupied, the worker waits for one. This avoids a queue of agents following the same declaration order through independent work, without creating another proof engine. Other verification modes retain the inexpensive existing traversal.

Claims use kernel-owned local IPC: abstract Unix sockets on Linux, named pipes on Windows, with an in-process fallback on other platforms. Claim names are hashes and no proof bodies, commands or authentication secrets pass through these endpoints. The kernel releases the endpoint on owner termination. A waiting peer observes closure and retries; no persistent lock files, coordinator daemon or lease recovery database are required. External solver calls also acquire one of a shared local user's compute slots, including when their projects use different cache directories. The default slot count is the available parallelism reported by the host runtime. Cooperating agents use common slot settings. This is advisory admission of solver invocations, not an OS CPU quota or a count of solver threads. A bounded coordination wait or IPC failure falls back to ordinary computation so a scheduling failure cannot change the proof result. The default wait allowance is 30000 milliseconds; the verifier accepts coordination:false or coordination options maxConcurrent and waitMs for embedding and controlled experiments. These settings govern disposable scheduling, not valid program size or mathematical proof semantics.

A verification report includes cumulative coordination counters, and the existing edit-session status with includeResources:true exposes the same statistics. Claims, waits, deferrals, solver admission, publication and fallbacks are observable without writing a resource-history file. The benchmark `node scripts/benchmark-native-work.mjs 4 180 12 3` compares four independent processes with and without coordination on a fresh shared proof cache. It also compares whole-batch claims against forced semantic-group claims for partially overlapping native batches. The native workload has 180 common normalized obligations; the external workload has 12 shared and one unique obligation per agent. Run `node scripts/benchmark-native-work.mjs 4 180 36 5 --native-partial` for small affine obligations or `node scripts/benchmark-native-work.mjs 4 48 12 3 --native-partial --chain=32` for wider obligations. These forced comparisons measure the tradeoff between redundant proof search and coordination overhead, rather than asserting universal speedup. Both modes may opportunistically reuse existing cache entries. Measurements include verification CPU work and worker completion time, not agent initialization before the barrier; they are not a general speed guarantee. Cross-process behavior has been exercised on Linux; the Windows transport is not yet qualified by these experiments. Distributed coordination between hosts, cross-directory evidence federation without a shared cache, fine-grained coordination of conditional native composition theorems, measured adaptive cost selection, and cross-process physical memory and disk budgeting remain separate work.

Shared semantic knowledge extends the existing proof memo, rather than introducing a second persistent store. The default CLI verification/application commands, native MCP servers, native state MCP server, native application and durable edit sessions resolve one private per-user proof space through native-proof-space.mjs. On Linux this is XDG_CACHE_HOME/gs-code/proof-space-v1 (falling back to the user's .cache directory); Windows uses LOCALAPPDATA when available. An absolute GS_CODE_PROOF_SPACE environment setting selects another common root. Embedding callers may specify proofSpace:true or an absolute proofSpace path; the low-level verifier remains ephemeral unless a cache or proof space is requested. Explicit proofCacheDir and CLI --proof-cache retain the existing isolated-cache behavior and override directory selection. A durable edit session with proofSpace:false retains its prior project-local cache selection. Existing project-local memo directories are not automatically copied or deleted. The shared store uses the same private directory and HMAC key checks, bounded 32-pack format, namespace fingerprints and cross-process publication coordination; project journals and task memory remain separate. No source snapshot or revision history is written to the proof space.

Formula-level knowledge in native-knowledge.mjs extends reuse beyond identical source obligation hashes. The native solver's lowered Boolean DAG is encoded in deterministic traversal order, with typed positional parameters, sparse exact integer coefficients and explicit shared subformula references. The identity excludes allocation-specific node identifiers and source names. It preserves the branch ordering needed by linear refutation certificates. The formula identity additionally factors out exact integer translations of the coordinate origin. A deterministic spanning forest of unit-coefficient difference atoms (including single-variable bounds anchored at the distinguished zero vertex) chooses offsets from the ordered coefficient support. Each affine atom a*x+c is encoded with the same coefficients and translated constant c+a*offset. All Boolean edges, sharing, non-unit coefficients and residual constants remain represented. A typed witness is stored in those canonical coordinates and translated back into the current variables. The linear refutation rules commute with the same change of origin: elimination is linear, gcd division shifts the rounded bound by an integer, and a zero-coefficient contradiction retains its original constant. Thus the same independently verified derivation can apply across different numeric origins, with a newly bound source certificate. This recognizes equal lowered formulas modulo the supported translations; it is not a complete equivalence procedure for arbitrary logically equivalent formulas. Components without unit-difference anchors retain their chosen positional origin; unsupported or expensive normalization falls back to ordinary solving. Supported formula evidence is either an exact contradiction certificate or a typed positional satisfying assignment. On the first reuse of an identity within a verification pass, the runtime independently checks the refutation with checkLinearRefutation, or evaluates the entire symbolic formula against the supplied assignment using exact arithmetic. Only verified evidence is reused without another check for that exact normalized identity during the same pass. Translation does not change proof steps or branch order; the witness is reconstructed in the current coordinates, and source-level feasibility and counterexample validation remain unchanged. A source-level certificate is constructed with the current obligation hash, and source feasibility or counterexample checks still apply. An invalid authenticated formula entry is a cache miss followed by ordinary verification. Unknown results are not stored as mathematical evidence.

The native contract, composition, goal and behavior verification paths use the same formula memo when knowledge is enabled. The optional knowledge:false setting permits controlled comparisons; proofSpace enables it by default. Explicit legacy caches retain the previous default unless knowledge:true is requested. Trivial formulas and bounded-fingerprint cases that would require excessive encoding work bypass the optimization; the ordinary solver remains authoritative for those cases. A pass retains a bounded working set of at most 256 formula entries and 1 MiB of serialized accounting, and publishes newly computed definitive results in a batch under the existing publication claim. Formula entries compete for the existing bounded disk capacity with exact obligation evidence. They do not constitute another durable history or an independently growing index. Identical source obligations still take the existing fast exact-cache path. The knowledge counters distinguish refutation and witness hits, independent checks, actual eligible formula searches, invalid evidence and writes. Formula-level in-flight coalescing now extends the existing kernel-owned work coordinator below source obligation identity. A missing sufficiently large normalized formula (by default an estimated encoding weight of at least 512) claims its canonical formula identity, when available, or its exact translated identity. After acquiring the claim it refreshes the authenticated formula record and canonical alias rather than trusting an earlier read snapshot. Reused refutations and witnesses undergo the same independent checks as ordinary mathematical knowledge. A definitive newly solved formula and its aliases are published in the existing bounded memo before releasing the claim. Smaller formulas retain batched publication; `coordination.formulas:true` selects all memo-eligible identities and `false` selects the earlier scheduling policy. Claims never constitute proof evidence, never hold two formula identities simultaneously, and use the existing bounded wait and owner-death recovery. Missing, invalid, oversized, evicted or unknown evidence can still require independent solving. Transfer of previously established nonidentical theorems remains opportunistic, not a guarantee of one search for every logically equivalent formula.

The experiment `node scripts/benchmark-native-formula-claims.mjs 6 8 48 3 auto` compares six simultaneous independent processes checking 48 distinct source contracts with eight common families of lowered formulas. Both policies retain exact formula knowledge and ordinary source-group coordination; theorem transfer is disabled to isolate the scheduling change. Median searches fall from 73 to 16 (the eight violation and eight feasibility formulas), verified formula hits rise from 23 to 80, summed process CPU time is 891.247/761.893 ms, and elapsed concurrent verification is 239.356/192.086 ms. The bounded memo occupies the same 114,227 file bytes in both modes. Each output certificate is independently checked after measurement. In a single-process comparison with 16 families (`1 16 48 3 auto`), both policies perform 32 searches, with median CPU 245.066/247.307 ms and elapsed time 131.677/115.425 ms; the timing variation does not establish a single-agent speedup. The threshold is an engineering cost heuristic, not a constraint on valid mathematical inputs. The experiment excludes compilation, process startup and certificate rechecking, and does not measure model or distributed network throughput. Counters `coordination.formulaClaims`, `knowledge.formulaClaimHits` and `knowledge.formulaPublications` report the new scheduling path. Multi-process tests verify distinct contracts and goals, coordinate transport across dimensions and permutations, retain concrete counterexamples, and reject a malformed certificate published while a verifier is waiting.

Theorem transfer extends this memo beyond equivalent formulas. A secondary shape identity preserves the ordered Boolean graph and coefficient supports while omitting the affine constants. It selects a previously established refutation as a candidate for different numeric bounds; it does not assert that the formulas are equivalent. For each supported arithmetic branch of a refutation, a compact core records only the original input row positions and coefficient signatures referenced by that branch's derivation. A secondary anchor based on one of those signatures can locate the theorem even if the new obligation adds or reorders premises. The planner matches each required coefficient vector to a current inequality, choosing the tightest matching bound, then remaps every original input reference and derived step. It can instantiate the core in every surviving Boolean branch of a new formula. Integer gcd division and elimination remain the existing certificate rules. The independent checker must establish a contradiction for each current branch before any transfer succeeds. No matching signature, authenticated index entry, or previous result alone establishes the new claim. Missing hypotheses, weaker-than-needed bounds, malformed or evicted evidence, and unsupported shapes fall back to ordinary solving. Source-level domain feasibility and certificate binding are unchanged.

Shape and core anchor references occupy small records in the same authenticated bounded pack store; they point to one original formula refutation, with a compact input interface, rather than duplicating its proof for each specialization. In-pass remapped derivations can be reused as candidates for the same shape, but their certificate is independently checked against every new set of bounds. Exact normalized formula reuse retains its previous verification semantics. Transferred formula evidence is retained only in the bounded working set, without another persistent formula record for every derived specialization. Source-level memo entries and portable certificates still identify the actual new obligations. The lookup is intentionally incomplete: it considers one shape and at most six deterministic row anchors, with at most three candidate derivations, and uses bounded branch enumeration and proof checking. A shared row anchor may refer to up to six distinct formula refutations rather than overwriting another useful derivation. Multi-branch evidence can contribute separate indexed cores (up to 32 branches per learned refutation within the extraction budget). The branch frontier first tries the exact formula and whole-shape paths. For a structurally branching target it avoids enumerating every branch for every single theorem candidate. Instead the native solver lazily retrieves candidates from the actual current rows, remaps a matching core and independently validates its proof with the same integer rule checker used for complete portable certificates. Different branches may use different source theorems, and uncovered branches fall back to the ordinary feasibility solver. The assembled proof retains exactly one verified or freshly solved refutation per surviving branch in canonical enumeration order. A satisfiable branch still returns a counterexample; unknown branches cannot be asserted closed. A fully transferred contradiction is retained in the in-pass memo without duplicating a persistent formula record. A mixed proof containing freshly solved branches can itself become a new indexed refutation. No additional storage service or proof rule is introduced. This is not a complete theorem search or arbitrary logical implication prover. The embedding setting theoremTransfer:false disables the transfer optimization while preserving exact formula reuse. Reports distinguish theoremHits, theoremShapeHits, theoremCoreHits, theoremPlanHits, theoremChecks, theoremRejected and theoremWrites from exact formula knowledge. theoremAssemblyHits counts fully transferred formulas using several source cores or a multi-branch source; theoremPartialHits counts formulas with accepted branch transfers and remaining search. branchReuses, branchSearches and branchChecks measure the branch-level path (not every branch solved by every other path). Candidate retrieval is bounded to 24 row anchors and 16 retrieved reference occurrences per formula, with at most six remapped candidates per branch and 64 visited branches. Independent candidate checking has a separate bounded work/time allowance; ordinary search retains its own arithmetic budget and original overall deadline. Unavailable or rejected candidates do not alter the accepted proof language. These are optimization counters, not independent proof authority.

Theorem abstraction removes the ambient parameter dimension and source column positions from the retrieval pattern. Each indexed branch core also records a compact coefficient-incidence motif: two connected input rows, with their signed coefficient pairs sorted independently of variable order (or a single-row motif for a one-row core). These are secondary references to the same learned proof, not a new proof format or another storage service. The target branch builds one sparse row/column index, shares it between candidates, and searches for an injective embedding of the source core into the actual target inequalities. It first restricts rows by exact coefficient multisets and propagates already assigned columns using inverted incidence lists. Distinct source variables remain distinct, shared variables retain their incidence, and unrelated target variables and premises need not be mapped. Once an embedding is found, both input references and integer elimination pivots are remapped; division steps and the existing portable certificate language are unchanged. Every candidate is checked on the actual target rows, including the current numeric bounds. An unsuccessful embedding may be followed by another; no abstract pattern or coefficient match is itself accepted as evidence.

Positional and abstract transfers share the branch frontier, avoiding a second enumeration of the same rows. Whole-shape and in-pass derivation reuse remain the faster first paths. Motif references are bounded by the existing theorem alias policy; matching and motif enumeration use the existing speculative work/time budget and fall back to ordinary solving if no proof can be verified. They are intentionally incomplete searches, not a restriction on supported inputs or valid proofs. A per-pass bounded alias memo and the existing bounded formula working set reuse decoded candidate proofs across obligations, without treating them as verified until checked. The alias memo is cleared when the coordinated planner refreshes its pack snapshots. The setting theoremAbstraction:false selects the earlier positional transfer policy for comparison; abstraction is enabled by default when theorem transfer and knowledge reuse are active. theoremAbstractHits counts fully transferred contradictions with at least one verified abstract embedding, and abstractBranchReuses counts the accepted abstract branches, including those of a mixed result. Exact source obligations and their exported portable certificates still carry the current program identity. The implementation covers injective renaming, dimensional embedding, reordered/extra premises and supported integer coefficient incidence, not arbitrary substitutions of nonlinear expressions or proof search over general mathematical structures.

The benchmark `node scripts/benchmark-native-theorem-patterns.mjs 9 24 7` compares 24 contracts with varying ambient dimension, permuted columns, changed bounds and an unrelated additional premise against a single seeded weighted chain. Both modes start with identical evidence and positional theorem transfer; only abstraction is toggled. It independently verifies every exported certificate after the timed interval. The new mode can reduce repeated contradiction searches and persistent memo bytes, but graph matching and checking add costs, particularly when the original integer solver is inexpensive. Wall and CPU improvements are workload-dependent; no universal acceleration is claimed.

Canonical mathematical identities add two direct transport paths before general incidence embedding. For an ordered lowered Boolean DAG, each integer column is represented by its complete signed coefficient profile over the ordered arithmetic atoms. Sorting these profiles gives a deterministic coordinate order; equal profiles are interchangeable, and unused columns and Boolean parameters are omitted. Boolean variables use positional first occurrence. The exact integer origin is then chosen in that canonical order. Unary and binary affine atoms supply a deterministic spanning forest; for a weighted edge a*u+b*v+c, after choosing u's offset the offset of v is floor((-c-a*offset(u))/b). All transformed constants, including integer remainders, remain encoded. The original positional formula identity retains its existing normalization. The new versioned identity is invariant under supported column permutations, dimensional embeddings and anchored integral translations, while preserving Boolean DAG order and sharing. It does not assert equivalence under arbitrary Boolean reorderings, nonlinear substitutions or arbitrary integer lattice transformations.

A secondary reference in the existing authenticated memo points to the original formula evidence. A canonical refutation retains its source column traversal, allowing elimination pivots to be mapped directly; a feasible witness retains its active values in canonical coordinates. The receiver reconstructs typed values (zero/false for unused parameters) or a current portable refutation, and independently checks it on the current formula before recording a hit. Exact canonical reuse avoids both incidence embedding and model search; it does not copy the durable formula evidence for each specialization. Missing or invalid evidence falls back to the existing proof paths.

The second path handles coefficient-incidence trees whose numeric bounds or unrelated components make their whole formula identities differ. Row and integer-column vertices have distinct colors; edges are labeled by exact signed coefficients. Each connected acyclic component has a canonical center, chosen by leaf peeling, and a rooted encoding with sorted labeled subtrees. Equal subtrees may be placed in any consistent order; the current proof checker decides whether that placement proves the current bounds. A learned connected core stores its canonical row and column traversal. Equal tree keys allow direct mapping of rows and elimination pivots without enumerating variable assignments. Unrelated disconnected components do not perturb that key. Cyclic graphs, cores that do not span a complete target component, and unsuccessful placements retain the general incidence matcher and ordinary solver as fallbacks. This is a tree-specific canonical labeling, not a complete graph isomorphism or logical equivalence algorithm.

Both paths use the current bounded cache and existing certificate checker, with no additional durable store. The verifier option theoremCanonical defaults to theoremAbstraction and allows the previous matcher to be isolated in comparative experiments. Reports expose canonicalFormulaHits, canonicalFormulaChecks and canonicalFormulaRejected for full formula reuse, and theoremCanonicalHits and canonicalBranchReuses for direct component placement. These diagnostics count successful verified transport, not mathematical search. The current representation may add metadata and lookup overhead on unrelated formulas; its benefit depends on recurrence. The benchmark `node scripts/benchmark-native-theorem-patterns.mjs 16 32 7 --equivalent` varies dimension, column order and bounds while preserving a unit-coefficient formula. The command `node scripts/benchmark-native-theorem-patterns.mjs 7 24 7 --equivalent --weighted` does the same for non-unit coefficients. The command `node scripts/benchmark-native-theorem-patterns.mjs 9 24 7 --canonical` additionally introduces an independent premise and exercises component placement. Each compares with the earlier incidence matcher using the same seeded store and independently validates all portable certificates after the timed interval. Schema and source fingerprints keep disposable evidence under the correct implementation identity.

The benchmark `node scripts/benchmark-native-theorems.mjs 48 24 7` seeds both policies with one 48-variable theorem and verifies 24 distinct weaker conclusions, then tests additional/reordered premises. It compares exact formula reuse alone against theorem transfer, with alternating runs, reports wall and CPU time, and counts formula searches and total bounded-store bytes. On the latter workload domain feasibility can still require a search; transfer avoids re-solving the contradiction. The measurement excludes initial seeding, compilation and cleanup. Unrelated obligations or unsuccessful candidate lookups can incur additional overhead; the benefit depends on the available derivations and the cost of the underlying proof search.

The benchmark `node scripts/benchmark-native-theorem-branches.mjs 3 7 6 7 --weighted` compares six disjunctive contracts built from three different known arithmetic paths with non-unit coefficients. Both policies start from the same seeded bounded memo; transfer assembles the contradiction branches while the ordinary policy searches them. Each final portable certificate is independently checked outside the timed interval. The companion `node scripts/benchmark-native-theorem-branches.mjs 4 10 6 7` uses unit-difference paths. Candidate lookup and certificate checking can cost more than the fast difference solver on simple chains; no universal time improvement is implied. Larger weighted examples can remain undecided in the native kernel's existing resource budget. The bounded alias lists, core extraction, and branch composition are incomplete optimization structures, not additional mathematical premises or program restrictions.

The benchmark `node scripts/benchmark-native-knowledge.mjs 48 24 5` seeds the store with one contract and checks 24 different contracts with 48 parameters whose bodies lower to the same formula. It compares knowledge:false and knowledge:true with otherwise identical settings, alternating five runs. Refutation and feasibility witness reuse remove both searches for each distinct obligation after one independent check of each formula in the pass. The experiment measures verification, checking and cache work, not compilation, initial warmup or cleanup; the benefit varies with formula shape and repetition. Run the same benchmark with --translate to vary numeric bounds instead of only the source spelling. The translated case checks distinct 48-variable obligations with different integer limits and independently confirms their shared refutation and witness. The formula schema is versioned separately from source obligation hashes; older formula entries are disposable and are not interpreted under the new coordinate convention. Knowledge is private to the shared local user directory, not a distributed federation or a cross-toolchain theorem import mechanism. The current fingerprints deliberately include the native checker and implementation sources; portable certificates remain the independent interchange mechanism.

The optional runtime residency settings allow adjustment of pointMemo (false, or maxEntries, maxBytes, minWork and idleOperations), maxDemandIndexEntries and indexIdleOperations, as well as incremental, adaptive and deltaWork. The current defaults retain at most 1024 result entries with a 4 MiB estimated resident accounting budget, a separate probation allowance of one eighth of that byte budget, and 250000 memberships in unpinned indexes. Default idle age is 4096 successful read or changed-commit operations; cleanup is performed during activity, not by a background timer. These are tunable cache policies and logical accounting estimates, not enforced physical heap limits or language-level limits on data. Describe with includeStorage:true reports actual logical residency, admissions, hits, invalidations, expiration and eviction counters. Full activated views and their required indexes retain existing semantics.

The benchmark `node scripts/benchmark-native-relation-residency.mjs 100000 1000 1000 16` compares the same point-query engine with the observational point memo disabled and enabled, with warm secondary indexes in both cases. Each of 1000 reads follows a committed expense change, and the entire sequence of returned rows is compared for equality. The 16 hot clients avoid materializing whole derived views. Runtime timings exclude base loading, warmup, durable IO and transport, and estimated cache bytes do not measure heap usage. The current adaptation uses deterministic work and reuse heuristics rather than online wall-time optimization.

Run `node scripts/benchmark-native-relations.mjs 100000 9` for the incremental expense-change experiment. It separates initial typed loading and demand materialization from resident transaction timings and compares customer profit against an independent full recomputation. These measurements do not include durable storage, transport or AI inference.

### Native durable semantic journal

The same relation transaction engine can use the native filesystem journal instead of a database. A record contains the model identity, consecutive revision, previous record fingerprint and canonical net base mutations. The initial record stores the base facts. The transaction engine derives and validates the complete sparse overlay before calling the synchronous durability boundary. The journal writes and syncs a private staged file, publishes it through an atomic no-replace hard link to the exact revision filename, and syncs the containing directory. Only then does the resident engine apply the overlay. This is a compare-and-swap over immutable revision names on a local filesystem with the required atomic link and fsync semantics. Competing processes cannot both publish the same revision; stale requests can obtain the current revision and re-evaluate their intended operation. A publication IO failure can be ambiguous, in which case the store requires reopening instead of reporting a definite rejection.

Each resident session incrementally consumes unseen committed records, preserving existing materialized views. On reopening, the newest available checkpoint can restore base facts and revision, followed by replay of later commits. A checkpoint is anchored to the model, genesis and an existing journal record. Once a newer checkpoint is durable, older checkpoint files may be retired; commit history is retained. Lightweight cursors release the decoded initial snapshot and previous transaction payloads rather than retaining duplicate base data in memory. The storage format currently uses one immutable file per revision; measured logical bytes are not filesystem allocated blocks. Packing commit history safely while preserving the atomic publication semantics is subsequent work. Startup detects missing revision names and validates records it reads; checkpoints are trusted local recovery artifacts, not independently verified state proofs or authenticated defense against a hostile filesystem writer. Physical power-loss behavior has not been fault-injection tested.

The CLI native-relations-init command initializes an explicit model-bound journal. Opening the relation MCP server with --store uses the existing store. The optional --initial argument initializes a new store or checks that the existing genesis matches those facts. The durable MCP session adds gs_relations_changes, a revision-based paginated feed with optional canonical mutations and base-relation filtering, and gs_relations_checkpoint. The feed defaults to counts and fingerprints so agents can recover only the necessary context. This component requires the host filesystem and current bootstrap runtime, but no external database or locking service. This journal also backs the native program store described below. The native runtime-state adapter uses the same journal; distributed storage protocols are separate work.


### Durable semantic agent memory

Native directory program stores expose a separate semantic intent journal bound to the program genesis identity. A task is a canonical typed goal definition with its exact original program revision, baseline fingerprint, goal fingerprint and task identity. Defining the same task again reuses its durable record. Other sessions on the same revision can resolve that task directly by identity. The memory index keeps record locations and compact summaries, with exact lookup by function, program revision, goal hash and task identity. Goal definitions and semantic edit operations are retrieved only when requested.

Every typed explicit preview in a native directory store automatically publishes its sparse handoff before proof work; synthesis and repair retain the returned candidate rather than every search alternative. The record stores the structural difference from the accepted baseline, original node identities, intended changes and optional durable task reference, not the full program or verification report. The same canonical proposal reuses its identity across processes. Local preview invalidation, session termination and refresh no longer delete that proposal. Handoff creation does not accept a candidate; an outstanding proposal is not evidence that verification succeeded. The checkpoint operation returns the original durable identity, including after a rebase, instead of manufacturing a new copy.

Resumption reconstructs the candidate against its exact historical baseline and checks the result fingerprint. Direct integration by handoff identity uses the same three-way semantic merge and verifier, without requiring a live originating session or a preliminary local preview. It checks program contracts, the original mathematical goal when supplied, and preservation of behavior outside explicitly declared intended changes. It compares and swaps the exact verified head, retrying against a newer head if a concurrent writer wins. Conflicting or unproved proposals remain available for repair. The original task baseline is retained. The existing explicit acceptance workflow keeps its previous semantics; a receipt records observed statuses, not an independent proof of correctness.

An acceptance receipt is in the same atomic program revision as the accepted graph, including for handoffs without a mathematical task. Its index supplies the outstanding/integrated projection and the first accepted revision; repeating direct integration of the same identity returns its prior acceptance rather than publishing a redundant revision. A handoff can be queried by its durable ID, or listed with state:pending or state:integrated, against one captured committed prefix. The journal remains the single source of integration status. No separate mutable task-status database or project copy is introduced.

Native directory edit sessions use a shared local proof memo by default, with the existing explicit cache-directory option available. The accepted program revision may atomically include a compact task receipt referring to its durable definition, original baseline, optional handoff identity and observed verification statuses. Receipts record the outcome of a specific acceptance and are not independently checkable proof certificates or a new acceptance policy. Legacy stores retain their existing behavior. Native-to-native migration preserves task definitions, handoff identities and acceptance receipts alongside the program history; the recomputable proof memo need not be migrated.

The native MCP interface exposes gs_native_memory for paginated indexed retrieval, gs_native_checkpoint for the original durable handoff identity, gs_native_resume for restoration as an ordinary preview, and gs_native_integrate for direct verified publication against the latest durable head. Discard removes a session-local preview; the durable handoff remains recoverable. The `gs_native_compose` operation accepts an explicit set of durable handoff IDs, including already integrated proposals when their original goals should remain obligations. It normalizes the member set, merges independent semantic changes, checks the combined program and declared or inferred affected scope, and verifies every selected mathematical goal against its own original baseline. A conflict between exact target results on a common admissible input produces a concrete witness attributed to the original task IDs, including goals with distinct historical baselines. If structural integration cannot establish the conjunction, joint repair can synthesize a different implementation from one candidate graph and several immutable goal origins. Independently mergeable operations and contract edits are retained; conflicting operations in a body covered by the originating task may be replaced by a verified joint implementation. A second reconciliation can remove duplicated effects only after establishing equivalence to the original proposed function behavior and rechecking that equivalence on the final graph. Replaced operations retain identities and reasons in the composition receipt, while their original handoffs remain recoverable. The composition is published atomically against the checked head with per-handoff receipts in one revision; concurrent duplicate requests do not publish duplicate revisions. Multi-origin repair extends the existing counterexample-guided literal solver and typed expression discovery rather than translating or rebasing the tasks. Flattened goal ordinals identify the historical source maps and domains used by concrete screening and symbolic sample constraints; positional arguments are bound against the corresponding original signature. The solver observes historical callees and before.result on each original graph, while candidate execution uses the one shared template. Exact goal expressions from several origins can also construct a piecewise candidate using their original guards and preconditions. The search starts from the structurally retained subset of the current graph. Historical expressions used in candidate construction are heuristic seeds, not proof of historical call equivalence. Every surviving candidate is reconciled with original operations and separately verified against every original task, current contracts, unaffected behavior and active goals before publication. Exact conflicting results across origins are detected by solving the intersection of their admissible input domains with unequal required results, followed by interpreter replay of both historical values. The conflict witness names both source tasks and historical roots. Undecided or exhausted synthesis is not evidence of mathematical impossibility. No synthetic functions or rebased task identities are persisted. The mixed-origin regression tests cover the same unique value required relative to different before.result values, changed historical callees with independently checked portable certificates, incompatible exact results and disjoint historical preconditions joined by a retained contract edit. General synthesis outside the existing typed candidate and theory spaces remains an open problem. The composition receipt records the selected historical tasks; ongoing obligations are represented separately by the goal lifecycle of the same program journal.

A completed task is historical unless explicitly activated. The native directory store derives its active goal set by replaying sparse activation, retirement and recheck deltas in the canonical program revision journal. Each active task retains its original immutable baseline and typed goal identity. A goal can be activated, retired or replaced in a metadata-only transaction, or together with a program edit through acceptance, merge, integration or composition. Activation establishes the goal against the candidate; publication checks all affected active goals. Unchanged execution fingerprints reuse their already established evidence. The fingerprint combines the task identity and canonical execution identities of the observed functions, including transitive call dependencies and input preconditions. A changed fingerprint invokes the existing goal verifier, rather than rechecking historical task definitions indiscriminately. The lifecycle receipt binds the verification delta to the exact parent revision and candidate semantic hash; the atomic compare-and-swap includes both code and lifecycle state. The same receipt preserves acceptance and composition indexes. A stale agent cannot publish against an older active goal set; a failed candidate does not retire or activate anything. Receipt records survive reopening and migration. They record the trusted semantic verifier's results, not independent proof certificates. The lifecycle now derives an inverted index from recorded execution bindings. For each observed function, a group of task IDs shares the same established execution identity. Publication compares the candidate identity once per group and enumerates tasks only in mismatched groups; tasks observing several changed functions are deduplicated. The index represents each task's last established identity, not merely the previous program head, and maintains activation, recheck and retirement atomically through existing receipts. An optional `executionBindings` dictionary records each function/hash pair once per lifecycle delta, validates its exact union of observed functions and reconstructs each recorded task fingerprint. Existing receipts without bindings remain valid: their tasks are selected conservatively, and a matching aggregate fingerprint is bound on the next publication without claiming a new proof or changing the last verified revision. A mismatched fingerprint still invokes ordinary verification. Checkpoint restoration and logical migration rebuild the same index from the same receipts. Selection scans distinct function/identity groups, not all active descriptors; compiler and full contract-report costs remain separate. Read-only selected-function context uses the same inverted index for current active-goal evidence.

Run `node scripts/benchmark-native-active-goal-index.mjs 100000 256 1 7` to compare exact exhaustive fingerprint selection against the derived index on 100,000 synthetic tasks, 256 function identities and 120,000 dependency edges. Every run checks the exact selected task IDs against the exhaustive scan. One changed function selects 469 tasks and retains 99,531 others, visiting 256 identity groups and 469 task edges. Median selection time is 305.597/0.313 ms (scan/index), and unchanged selection is 290.480/0.055 ms with zero visited task edges. Index construction is 152.584 ms; the shared binding dictionary for all functions is 19,373 JSON bytes, excluding existing task receipts and resident index memory. The scan comparator excludes cloning and sorting all active descriptors. This is a selection-only experiment, not a measurement of end-to-end development, proof throughput, or disk access. The production lifecycle tests additionally exercise real overlapping multi-function goals, retired tasks, legacy binding upgrades, checkpoint recovery, migration and rejection of inconsistent fingerprints. The lifecycle check is applied to the final candidate of multi-origin composition as well.

#### Active-goal objective closure

Native directory sessions now extend the existing counterexample-guided search rather than treating a violated active task only as a publication failure. Ordinary `gs_native_repair`, fixed-site `gs_native_synthesize` and goal-bearing `gs_native_compose` first search or integrate the requested task. The existing execution-identity index selects lifecycle obligations on that candidate; a non-established obligation contributes its original immutable task definition, historical baseline and any concrete counterexamples to the next conjunction. Task identities and source attribution survive grouping by historical root; sample ordinals are remapped when duplicate goals are shared. Previously established unrelated goals require no new proof. If another obligation becomes unresolved after a repair, the search grows monotonically by the newly discovered task identities. No intermediate candidate is published or saved as a new handoff by this search. The final repair preview retains the requested task identity, not a new permanent conjunction. Original composition operations are reconciled and attributed as before; task-free exact operations and contract changes are retained, and intended change scope is not silently widened. Explicit retirement excludes the corresponding goal from selection, and prospective activation participates in the same composition search.

The candidate and topology budgets are shared between closure passes; fixed-site synthesis shares its original literal-vector iteration budget. An exact contradictory goal pair can produce an attributed historical witness. If search is exhausted or original operations cannot be reconciled, the unresolved lifecycle remains reported rather than asserting impossibility or publishing a partial result. Active-goal evidence is checked again at the atomic publication boundary. An agent authoring against an earlier immutable revision can still create a historical proposal, with latest lifecycle evidence deferred to publication. Direct exact previews, acceptance, merge and integrate keep their existing verification semantics; composition or automatic repair is the path for delegating a different implementation. `activeRepair` reports the discovered task identities, search rounds, work and retained counterexamples. In the fixed-site regression, reuse of the failing active goal's concrete input reduces the two-pass search from three candidate vectors to two; one-vector budget exhaustion creates no successful preview. The multi-pass regression adds a second goal only after the first correction exposes its failure. These are reproducible functional experiments, not general throughput or completeness claims.

The executable regression `node --test test/native-active-goals.test.mjs` checks transitive dependencies, explicit activation, all publication routes, stale MCP agents, atomic replacement, retirement, reopening and migration. Its 64-task experiment rechecks one changed execution, reuses 63 active task confirmations and records a single-task recheck delta plus one shared function execution binding (excluding the surrounding journal record and program objects).

The executable experiment `node scripts/benchmark-native-collaboration.mjs 32 3` compares sequential and atomic batch integration of equivalent independent graph-native proposals in fresh stores. In the reference run, the final semantic hashes agreed, the median integration time was 279 ms versus 50 ms, new program revision files occupied 131716 versus 41428 logical bytes, and both modes retained the same 32 proposals and task definitions. These are synthetic integration-only measurements, not model generation or Git benchmarks. The regression suite `node --test test/native-collaboration-goals.test.mjs` covers six independent processes, atomic concurrent duplicate composition, incompatible exact goals, synthesized joint inequalities, retention of task-free and independent body edits, semantic redundancy, different historical baselines, and joint contract failure. The current journal retains proposal history, including rejected or locally discarded candidates; lossless physical compaction is implemented for full ranges, while semantic retirement remains further work. The independent-process regression suite `node --test test/native-collaboration.test.mjs` covers automatic recovery, proposal deduplication, one-time integration under concurrent calls, conflicting intent and joint contract failures, migration, and six concurrent independent authors. The benchmark `node scripts/benchmark-native-agent-memory.mjs 1000` measures compact handoff persistence and resumption with the shared memo, separately from initial program loading. The memory journal retains durable task and handoff records and uses lossless physical packing; it is not a general conversational memory or vector-search system. Its current semantics cover native programs and typed task goals, rather than all cross-language project artifacts.


### Proof-producing semantic computation

The objective of the native language is economical autonomous development, not convenient manual transcription of conventional algorithms or isolated benchmark scores. A typed goal, canonical semantic graph, dependency-local change, and established mathematical evidence can represent one continuous development transaction. Source syntax and backend code are projections of that model. The useful cost includes discovering the intended change, understanding dependencies, constructing a correct candidate, establishing its guarantees, retaining knowledge, and executing the result. Avoiding a computation by construction or reuse is generally more valuable than accelerating its repeated execution.

The exact affine integer/Boolean solver can produce a compact refutation while it searches. Each live Boolean branch contains a derivation of a contradictory inequality. The derivation uses references to the branch's input inequalities, positive integer elimination and integer-coefficient division with floor of the bound. Only the ancestors of the contradiction are serialized. The separate arithmetic checker in native-linear-certificate.mjs checks these steps without running the elimination search or consulting an authenticated local memo. Both production and checking reconstruct the normalized typed obligation from the actual program, including reachable call preconditions. For a non-vacuous contract or call-safety claim, a concrete admissible input is also checked.

Ordinary native linear contract verification retains this evidence from its original search. Function summaries expose certificateAvailable instead of transmitting the full derivation. The verifier certificate method and the existing MCP export operation with format certificate and a function name retrieve available evidence without solving again. Native-certificate and native-certificate-check CLI commands allow explicit production and independent checking, including between processes without a shared secret. Evidence is tied to the normalized obligation fingerprint and is insensitive to parameter renaming. A certificate for an altered contract or execution cannot be applied solely by reusing its old status. The current local memo may retain certificates within its existing bounded payload budget.

The linear algebra uses an obligation-local canonical DAG for affine values, inequalities, negations and commutative Boolean junctions. The Boolean tableau saturates deterministic signed facts before splitting, removes alternatives contradicted by known facts, and propagates unit alternatives without duplicating a branch. The producer and checker share this deterministic decomposition; the refutation schema is now v2 because branch and row numbering changed. Older experimental v1 derivations need regeneration. This eliminates repeated arithmetic proof of structurally contradictory premises without increasing the solver work budget. A regression covers a 32-variable transitive inequality obligation with one live arithmetic branch.

The nonlinear kernel in native-polynomial.mjs preserves a shared factored expression DAG. Exact BigInt coefficients and canonical sparse monomials are computed only on demand, with memoized normal forms. Algebraic identities, cancellation and unconditional interval/sign facts can discharge a comparison without expansion; when all nonlinear terms cancel, the residual is projected back to the existing affine solver. Square nonnegativity is constructive, even when expansion would be prohibitively large. Coefficient operations and expansion consume the existing proof work budget. This is a symbolic proof optimization, not a change to runtime evaluation order or an automatic rewrite of the emitted program. Path-sensitive call-definedness is still tracked separately, so algebraic cancellation does not erase the requirement that evaluated calls be defined.

For degree-two residuals, native-quadratic.mjs adds exact integer interval reduction and global quadratic bounds. A one-variable quadratic inequality is reduced to an affine interval or its complement by an exact discriminant and integer square root, including strict inequalities through integer offsets. Multivariate quadratic bounds use fraction-free square completion with a positive scale; relaxing eliminated variables to real values gives sound bounds, and the final one-variable minimum is evaluated at the two integers adjacent to its exact rational vertex. Indefinite or unbounded forms do not acquire unsupported bounds. The general linear solver can consume the resulting affine constraints. The certificate producer and checker both reconstruct these exact algebraic reductions; a zero-step affine refutation after reduction is not a separate independently checked proof of the quadratic normalization implementation.

The exact difference-constraint fragment in native-difference.mjs recognizes normalized rows with one positive and one negative unit coefficient, or a single unit coefficient relative to a distinguished zero vertex. It solves the associated weighted graph with integral potentials or a negative cycle. Candidate potentials are checked against the original inequalities; a negative cycle is translated to the existing positive elimination derivations, with no new trusted certificate rule. Other affine rows use the general projection algorithm. A 96-variable dependency-chain regression exercises the graph path at the unchanged work budget. The kernel selects representations according to the obligation rather than requiring the agent to encode a particular algorithm.

The same proof-producing arithmetic kernel now serves typed task goals and old-to-new behavior relations. Each relation has a canonical obligation identity and a common domain/violation interpretation used by production and checking. A successful nonvacuous claim retains an admissible input and the refutation of all violating inputs. An unreachable domain retains a distinct refutation and is not reported as achieved intent. Execution identity, including canonical transparent forwarding, has a separate constructive certificate: equality of the canonical executions establishes preservation without arithmetic search or a nonemptiness claim. Relational proof summaries carry only certificateAvailable; the bounded semantic memo retains the actual evidence when it fits. The verifier relationCertificate method retrieves existing evidence, or constructs execution identity evidence, without invoking proof search.

The existing gs_native_export endpoint accepts format relation-certificate with a pending preview id. For behavior evidence it takes relation behavior and a function name; for task evidence it takes relation goal and a zero-based goalIndex. The returned bundle includes the typed selector and baseline/candidate fingerprints. A resumed task uses its original goal baseline, not the latest accepted revision. The native-relation-certificate-check CLI command consumes the two actual source programs and that bundle. It reconstructs the obligation rather than trusting the supplied fingerprints or producer. No shared cache secret is needed. The caller supplies the desired goal separately when checking at the API level, so proof of a substituted intent is not proof of the intended task.

This is a first portable certificate fragment, not a proof of the entire compiler or of arbitrary task intent. The checker and producer share the obligation frontend and Boolean decomposition; the arithmetic derivation checker does not trust the producer's search or reported contradiction. The present arithmetic certificate format covers exact affine integer/Boolean contracts and relations, including polynomial obligations discharged by exact normalization, unconditional sign reasoning or reduction to affine constraints. The checker independently reconstructs the obligation using the same trusted normalization kernel; it does not check a separate polynomial derivation transcript. General nonlinear feasibility, sign reasoning from arbitrary preconditions, composition, other constructive theories, iteration, and external effects are not fully covered. Trusted local memo reuse retains its existing semantics; portable checking is available separately. The same proof-producing principle can extend to further semantic constructors without introducing duplicate execution models.

### Agent context economy

Native status returns a page of 32 function summaries by default, with explicit total and remaining counts. Agents can request only revision and verification metadata with `limit:0`, search function names, filter non-proven obligations, or inspect affected functions in a pinned pending preview. Complete lists remain available through explicit pagination. Preview responses also page affected functions. The `replace-operator` edit reuses the existing operand nodes and passes through the same type checker and verifier as a complete expression replacement. The experiment `node scripts/benchmark-native-agent-context.mjs 1000` compares full, paginated, summary and focused UTF-8 JSON payload sizes, and checks equivalence of both edit representations. These are payload sizes, not model tokenizer counts or end-to-end model latency.

### Native semantic storage

The shared program object codec in `src/native-program-codec.mjs` represents expressions as immutable content-addressed nodes, functions as references to expression roots, and the ordered function list as a fixed-fanout Merkle index. Both the legacy SQLite adapter and the native journal use exactly the same object identities and program roots. The native backend publishes the root and only previously absent objects in one immutable journal record. No separate database transaction service or SQLite import is required by this backend.

A resident object-location index maps each content hash to its first committed revision pack. Decoding loads the needed packs and verifies object fingerprints and reconstructed typed IR. Expression references are decoded once per distinct hash, then type-checked against their actual binding environments, sharing validated call-free subtrees across declarations. Encoding similarly hashes each live canonical expression only once per publication, while preserving the existing content hashes and disk format. Unchanged compiler-owned functions are reused when reading a newer head; repeated local writes reuse previously established object references. The index does not retain every object body, and historical program roots remain readable. Publication is a revision compare-and-swap. A stale acceptance cannot overwrite the durable head; the existing semantic merge and refresh workflow operates unchanged. Restoring a previous root can publish a new revision with no additional semantic objects. The program journal does not persist session-local preview reports or solver results; the separate agent-memory journal automatically retains the typed proposal deltas, and the verifier cache is independent.

Initialize a native directory store using `node src/cli.mjs native-store-init project.gs-store examples/native-wallet.gs`, and open it with `node src/mcp-stdio.mjs --native-store project.gs-store`. Existing SQLite files and explicit SQLite file extensions retain the legacy adapter. The same CLI supports native-store-stats and native-store-export, optionally with a historical revision, and native-store-storage and native-store-compact for physical journal maintenance. The native-store-migrate command copies an existing store into a separate native directory, preserving revision numbers, roots and semantic fingerprints. It can resume an identical previously copied prefix; incompatible histories are detected rather than overwritten. It does not delete or replace the source store.

The experiment `node scripts/benchmark-native-store.mjs 1000 21 --native` measures a synthetic thousand-function program and twenty-one one-expression edits. Omit --native to compare the SQLite backend with the same workload. Logical bytes and allocated filesystem bytes are reported separately, along with independent uncompressed JSON snapshot sizes, structured edit/commit latency and object counts. Proof time is excluded. Temporary benchmark stores are removed on exit. Current publication still enumerates the ordered function index. The ordinary fallback reconstructs the location index from immutable packs. Both program and agent-memory journals support verified-prefix index recovery; the agent-memory journal also shares canonical goal and operation fragments. Distinct typed task goals and edit operations now share canonical expression subgraphs with one another and with the committed program object graph. Large program records now support indexed page reads for historical shared expressions. Transfer of independently established proofs across related goals and a unified physical store remain opportunities for improvement. The native store is a local filesystem implementation rather than a distributed consensus system.

### Lossless journal packing

The native program and agent-memory journals share an automatic physical packing mechanism. Every sealed range of 32 non-genesis revisions is compressed into independent DEFLATE frames with a fixed-size index. Readers seek directly to the frame for one revision, validate its logical record hash and identity, and do not inflate the entire segment. Genesis and the incomplete tail retain their ordinary JSON form. The deterministic pack anchor is an additional hard link to the same inode, not a second data copy. All original revision names remain present, preserving the existing atomic no-replace hard-link publication protocol and stale-cursor behavior. No mutable external index or second status database is introduced.

The packer validates the old hash chain, writes and fsyncs a private candidate, decodes every frame to establish identical record hashes, and publishes the anchor with an atomic no-replace link. It then fsyncs the directory and atomically replaces each revision name with a link to the verified anchor. Concurrent packers converge on the same anchor. Interrupted replacement can leave mixed plain and packed slots; either representation is readable and subsequent maintenance completes the replacement. No revision name is removed before its replacement. Automatic maintenance failures are surfaced in storage diagnostics without reversing a previously durable publication. New readers accept both representations; pre-packing implementations that assume each revision file is standalone JSON do not decode packed slots. Ordinary logical migration continues to preserve all roots, receipts, active goals and task identities.

Physical storage measurement counts each inode once. Directory entry metadata, checkpoints, proof caches and abandoned staging files are outside that journal-file metric. Packing does not remove individual directory entries or retire unique proposals. The executable comparison `node scripts/benchmark-native-journal-packing.mjs 1024 3` verifies identical payloads and a common final record hash in plain and packed stores. In the reference run, 1,025 journal records occupied 4,198,400 allocated bytes versus 659,456 bytes, with 1,025 versus 33 unique file inodes; stored bytes were 830,333 versus 551,445. The final three-repeat timing sample had median cumulative append times of 3.56 versus 3.60 seconds, sequential reads of 31.8 versus 47.0 milliseconds and random reads of 36.6 versus 64.7 milliseconds. An earlier sample had a larger append overhead. These measurements are synthetic, warm-cache journal operations on the same host, including hash validation and fsync on append, not model latency or guaranteed throughput. Packed reads trade additional decoding for storage savings. `node --test test/native-journal-packing.test.mjs` covers exact history, checkpoint compatibility, mixed-format recovery, concurrent independent writers and packers, corruption, maintenance failure and program/intent migration through MCP.

### Canonical task fragment sharing and index recovery

The native agent-memory journal preserves its logical task and handoff formats, identities, historical domains and ordered goal/operation lists. It indexes exact canonical typed fragments by content fingerprint, without conflating different baselines, functions or mathematical requirements. A repeated fragment may reference the first inline occurrence by journal sequence and slot. References are strictly backward and one hop; older inline records seed the same dictionary. The new physical envelope binds the reconstructed complete logical record to its canonical hash. The original task and handoff identities are validated as before. The writer only selects reference encoding when its serialized payload is smaller; small or unique records keep their original representation. Publication is still the journal CAS, and a retry reselects references from the latest committed prefix. Logical migration and export reconstruct the original records. A bounded transient source cache avoids repeatedly loading the same fragment during replay or export; exported objects are detached from that cache.

Cold agent-memory recovery can use the journal's existing immutable checkpoint mechanism. After validating a history during replay, the reader may save a compressed derived index of task summaries, handoff summaries and first-fragment locations. Task IDs and handoff goal fingerprints derivable from other fields are reconstructed rather than stored again. The checkpoint is anchored to the exact logical head and the SHA-256 fingerprint of the physical prefix: the digest streams the bytes of every distinct physical representation once, binding each revision name to its content digest without decompressing a shared segment. Creation compares the physical prefix before and after verified replay. On restart, the reader checks the checkpoint envelope, head and prefix digest, restores the derived descriptors, and replays only the subsequent records. A changed physical representation or damaged checkpoint falls back to the authoritative journal. Corrupted source records still fail validation. The restored dictionary's selected references are checked against source records before new durable writes; individual retrieval verifies the complete logical record and index summary. The checkpoint is a local derived cache under the journal's checksum integrity model, not a cryptographic proof of derivation against an adversarial filesystem. It does not replace the authoritative history. The implementation considers checkpoints on reopening from a sufficiently large replay (256 records by default, then geometrically larger increments) and skips an uneconomic index; one recent checkpoint is retained. Agent-memory and program-object recovery use the same checkpoint protocol and select sealed boundaries when automatic packing is enabled, so later packing of an incomplete tail does not invalidate the saved prefix.

The reproducible experiment `node scripts/benchmark-native-memory-fragments.mjs 256 64 3` uses 256 distinct, typed task identities on identical historical semantic baselines, each with 64 common exact relations and one task-specific relation. Both modes use the same writer, reader and physical packing, with checkpointing disabled for the direct codec comparison. The final reference sample retains 320 inline fragments instead of 16,640 occurrences and 16,320 one-hop references, reducing serialized logical task payloads from 5,242,408 to 308,158 bytes. Allocated journal blocks decrease from 233,472 to 200,704 bytes. Median write, full index replay, and full independent task restoration times are 3,080/2,590 ms, 648/404 ms, and 2,501/2,174 ms (inline/referenced). The separately enabled checkpoint occupies 32,356 stored bytes (32,768 allocated) and restores the 256-record catalog in a median 15.1 ms with zero record-body replays; building it takes 411 ms. The combined allocated journal and checkpoint blocks equal the previous packed journal in this sample. These are synthetic local storage measurements, not model inference or a universal speedup. All original logical task definitions and fingerprints are independently restored. The regression `node --test test/native-memory-fragments.test.mjs` covers legacy records, concurrent writers, exact identity, composition and migration, bounded caching, corruption, incremental recovery, concurrent checkpoint publication and economic cache selection. The `gs_native_storage` diagnostics expose fragment and checkpoint metrics separately.

#### Cross-goal expression subgraphs

The agent-memory journal can encode a typed task with its ordinary goal metadata, root references and a local pool of canonical expression vertices. The fingerprints are exactly those of the compiler's `nativeExpressionObject` (typed fields and ordered child hashes), rather than another expression identity scheme. The encoder cuts a goal graph at already materialized subexpression roots, so none of the reused descendants need local node entries. A reference names an earlier inline goal node or inline pool definition by sequence and local ordinal. It never names another alias; the iterative resolver traverses real expression dependencies with strictly backward external references and topologically ordered local child links. It restores both historical tree definitions and canonical compact graphs without changing their original fingerprints, order, bindings or baseline. Noncanonical representations retain their original form. This is exact structural sharing, not a claim of mathematical equivalence between different expressions or contexts.

The original whole-goal references remain available, including references to a goal represented by a pool. The writer compares ordinary, whole-fragment and subgraph representations, considering both raw size and estimated DEFLATE payload size when packing is enabled. New pooled records are independently reconstructed and checked against the complete logical hash before CAS publication. The dictionary retains locations, not all node bodies; replay/export use a bounded source-payload cache, and publication uses a separate 256 KiB serialized-payload cache populated only by authoritative journal reads. Decoded DAGs share children, and caches do not retain mutable caller-owned inputs as sources. The existing derived checkpoint includes expression locations; older checkpoints lacking that dictionary remain readable, but nodes in their previously indexed prefix become candidates for subgraph sharing only after a full replay or logical migration. Logical migration reconstructs exact records, and the verifier still checks each task in its original context.

Run `node scripts/benchmark-native-memory-expressions.mjs 128 32 3` for the same 128 distinct compiled goal identities with a common nested affine expression, with and without subgraph sharing. Both modes use physical journal packing and disable derived checkpoints. The final reference sample reduces logical payload bytes from 709,906 to 78,208, stored journal bytes from 96,723 to 73,030 and allocated journal blocks from 102,400 to 86,016. It stores 484 distinct canonical vertices and 381 references to shared roots across 127 pooled records. Median write, full replay, and independent read/restore times are 640/716 ms, 78.9/59.5 ms, and 238/192 ms (whole/subgraph). A prior node-field-only reference design increased allocated blocks to 135,168 bytes on this workload and was discarded in favor of root cuts. These are local synthetic storage measurements, not proof or inference speed claims; physical savings depend on the workload, and writing includes the additional encoding and logical verification work.

#### Shared program, goal and edit expressions

The v2 memory expression representation extends the same canonical typed expression identities to replacement operations and to references by content hash into committed program objects. Goals and edit operations may share earlier materialized memory roots across record kinds; a reference still names an inline definition, not another alias. Direct program references select objects available in the owning record's historical revision or earlier. Every child must be available in that prefix as well. The existing program object reader checks kind, content hash and expression structure, and a bounded read context shares decoded source packs between memory references. Older v1 task pools and whole-fragment references remain readable. Logical exports and migrations reconstruct the exact original records, including tree or graph transport and original task/handoff identities.

Publication remains acyclic: a task or handoff can reference an already committed program object, but program commits remain self-contained and do not depend on separate memory writes. The existing program location index distinguishes established object locations from recovered checkpoint locations. During publication, a topological check of the candidate's canonical hashes can establish that the entire referenced subgraph already exists in the validated program prefix, eliminating a redundant pack read. Recovered locations require actual object validation before becoming established. This transient evidence is used only for the current publication, not as a durable cache or a substitute for source verification on ordinary reads. The complete logical memory record is fingerprint-checked before CAS publication. No new physical database, separate semantic identity scheme or inter-journal transaction is needed.

The experiment `node scripts/benchmark-native-shared-expressions.mjs 64 64 3` uses 64 distinct compiled goals that each contain a different constant subexpression already stored in the program. Both modes retain ordinary memory-subgraph sharing and physical journal packing. Program references reduce indexed memory vertices from 8,387 to 131, logical memory payload bytes from 372,662 to 38,368, and allocated memory journal bytes from 53,248 to 45,056. Combined program and memory allocation is 1,744,896 versus 1,736,704 bytes. Median write times are 727/701 ms, full memory replay 171/235 ms, and independent read/restore 284/393 ms (separate/shared). The 128-task depth-24 experiment has equal allocated journal blocks in both modes despite substantially smaller logical payloads and memory dictionaries. Physical savings and latency depend on the workload; historical reads can incur additional pack decoding and hash verification. These synthetic storage experiments do not measure proof or inference throughput. Checkpoints are disabled for the program index and remain below the creation threshold for memory. The program and memory caches remain bounded, and the tests exercise independent restart, historical cutoff, kind checking, cross-kind references, logical migration and verified integration. The subsequent object-page format described below addresses this historical access cost without duplicating shared expressions.

#### Seekable historical program objects

Large program records (at least 128 objects) can use the physical `GSJOBJ01` representation: logical metadata and independently zlib-compressed pages of up to 64 consecutive objects. A fixed-size page index gives the compressed offset, compressed length and decoded length for each page. The original ordered object array, complete journal record hash, program identity and receipt remain unchanged. Newly encoded records are decoded and verified before the existing no-replace publication; sealed ranges containing paged records use `GSJPACK2`, whose record index can address a nested object-page frame or an ordinary compressed record. Packing reuses already encoded pages byte-for-byte when possible, and verifies the complete logical chain before replacing revision links. Small records and legacy `GSJPACK1` remain readable. Explicit compaction can convert a large legacy genesis in place. Already sealed legacy ranges retain their existing representation and use the ordinary full-record fallback; logical migration writes the current format. Older binaries that do not recognize the new physical formats cannot decode those files.

The program location index retains one signed global first-occurrence ordinal per object hash. Revision rows delimit contiguous object ranges, including empty metadata-only revisions. This makes the historical cutoff a constant-time range test and gives a local page ordinal through a revision-range lookup. The serialized checkpoint layout is unchanged: its ordered hashes and per-revision object counts already contain the required information. Shared-expression resolution uses the existing bounded source-cache budget for pages, verifies the expected hash at the ordinal and validates the requested canonical object and its dependency closure through the same object reader. A selective read verifies the requested objects, not unrelated pages; complete replay still checks the full record hash. Recovered positions are not established until their authoritative object contents are checked. Whole-program decoding reads the complete frame sequentially instead of issuing individual page reads.

The experiment `node scripts/benchmark-native-object-pages.mjs 192 16 48 3 sealed` compares the same 19,016-object historical revision inside a sealed range and 16 distinct compiled task records. Both modes pack physical history, share the same semantic identities and disable derived checkpoints. Median independent task reads take 1,524/24.7 ms and memory replay 1,718/39.7 ms (whole-record/paged). The replay inflates an estimated 61,412,224 versus 516,128 program bytes, with 40 page loads and 1,512 page hits in the paged sample. Program journal allocation is 851,968 versus 921,600 bytes; combined program and memory allocation is 921,600 versus 991,232 bytes. Median full open is 261/233 ms, history creation 584/653 ms, task publication 136/166 ms and full historical checkout 318/370 ms. These alternating local synthetic measurements show the random-access tradeoff; they do not measure proof or model inference, and opening the store still validates/reconstructs its catalog. Storage telemetry separates legacy full program reads and page reads, page hits, encoded page bytes and decoded page bytes. The benchmark and storage tests preserve all logical identities, exercise mixed physical layouts and concurrent CAS, and remove temporary stores.

#### Canonical declaration components

Native semantic transactions can append a typed declaration using
`declare-function` (a declaration target and one canonical multi-root DAG
containing body, preconditions and postconditions). A `link-component`
operation replaces a body expression by a call to a selected entry in a
typed program graph or GS source, with explicit typed arguments. It
computes the reachable declaration closure, including named iteration
steps. The declaration identity binds positional parameter/result types,
all contracts, body vertices and transitive callee identities. Local
names and parameter spelling do not participate. Exact matching local
declarations are reused unless they would introduce a dependency cycle;
new declarations receive stable identity-derived names. Interface
buckets and immutable declaration/dependency summaries avoid repeated
normalization in independent previews. This is exact alpha-equivalence
with canonical transitive bindings, not arbitrary theorem equivalence.

Export a selected accepted or pending function with
`gs_native_export`, `format:"component"`. The result contains its
canonical entry, identity and ordinary portable program DAG with only
reachable declarations. Linking that graph in a new project uses the
same native validator, proof engine and original task/behavior checks.
The durable handoff contains only materialized declaration additions and
expression deltas, not the input source or an independent component
store. Its declaration DAG uses the existing cross-record expression and
fragment pool. Three-way integration retains the stable existing
declaration prefix, appends distinct additions and coalesces identical
same-name additions. Distinct same-name definitions produce explicit
declaration conflicts. This does not yet generalize declaration removal,
signature replacement or arbitrary recursive definitions.

Run `node scripts/benchmark-native-components.mjs 32 5`. Each of 32
independent previews links or explicitly copies the same two-declaration
counted-iteration implementation. Both paths prove the same conjunction
and publish one revision. Median preview preparation is 411.8/410.4 ms,
composition and publication 99.7/99.7 ms (named copies/canonical links).
The final function count is 97/35, helper count 64/2, exported program
DAG size 64,191/21,056 bytes. The combined journal allocation is 102,400
bytes in both samples; canonical linking reduces the portable graph
and repeated agent-memory fragments, not necessarily physical allocation.
All final functions are executed on four inputs, including a large
count. The benchmark uses the ordinary typed proof and durable
publication paths; it is not a model-token measurement.

#### Selective native agent context

The read-only `gs_native_context` query projects the committed program through the same canonical ordered function index and content-addressed object reader used by ordinary decoding. Select names, zero-based ordinals or a name substring with pagination; an empty page reports the revision and function count. Signature, contract and implementation views control which expressions are returned. Outgoing invocation dependencies can be expanded to a requested depth, with separate dependency views and explicitly reported unexpanded dependencies. The default transport is the existing compact expression DAG with root hashes; object transport accepts known content hashes and omits their bodies from the response. Each returned function is reached through the selected program root, and every loaded object is checked against its canonical fingerprint. Historical requests retain their exact revision and identities.

Native directory stores resolve the selected objects through bounded page reads. A compact derived function-name directory stores names by existing function object identity; checkpoint metadata can restore those names without scanning unrelated function descriptors. Old checkpoints without name metadata remain readable and fall back to descriptor lookup. The MCP edit session defers full program materialization and verification until an ordinary editing or proof request needs them. Source sessions and other storage adapters share the projection semantics, but use their existing full-program representation. An optional current active-goal view reports recorded lifecycle evidence for selected functions; the context query does not itself prove contracts, and historical active-goal snapshots are not reconstructed by this query.

Run `node scripts/benchmark-native-context.mjs 512 24 3` for a local comparison between full canonical export and selecting one function from the same 512-function, 25,109-object program. Median query time is 715.3 ms for full export and 5.33 ms for name selection (1.45 ms by ordinal). JSON response sizes are 5,085,518 versus 3,564 bytes; the latter includes 51 compact expression vertices and reads three program pages. A repeated object query with 51 known hashes returns 1,154 bytes, with a 3,452-byte request. The initial store open is measured separately (about 250 ms in this experiment); it still validates/reconstructs the catalog. This compares different response scopes, not end-to-end engineering or inference throughput, and JSON size is not a tokenizer measurement.

#### Derived program graph index

The program journal stores an optional compressed checkpoint of ordered revision metadata and first-occurrence object locations. Each content hash occupies 32 binary bytes; a per-revision count supplies its location without repeating the revision number per object. Historical receipts are retained once and replayed through the same lifecycle and acceptance validation used for ordinary commits, rebuilding active goals and secondary receipt indexes. No program object body is duplicated.

Checkpoint creation uses the existing journal checkpoint CAS and physical-prefix digest. It selects a sealed range boundary (128 new revisions by default, then geometrically larger increments); subsequent packing of the incomplete tail does not change that prefix. The prefix digest is checked before and after replay and the source directory is synced before publishing the derived checkpoint. Restoration validates the envelope, prefix, genesis and checkpoint revision metadata. Unavailable, corrupted or uneconomic checkpoints fall back to ordinary replay. Restored object locations are not considered established until requested bodies pass the normal graph decoder or an explicit content-hash check before reuse suppresses a durable write. A loaded historical pack must also agree with its indexed metadata, object count and first-occurrence locations. The original journal remains authoritative; this local derived cache follows the existing checksum integrity model, not a proof of derivation against an adversarial filesystem. The program index still retains all historical locations and reads the compressed physical prefix to verify its digest.

`gs_native_storage` reports program-index recovery and checkpoint allocation separately from journal allocation. Run `node --test test/native-program-index.test.mjs` for storage regressions and `node scripts/benchmark-native-program-index.mjs 512 128 5` for alternating full-replay and recovered-index measurements on the same graph history. The benchmark measures open/index recovery separately from decoding the live program and verifies historical program roots. It reports the actual additional checkpoint bytes; no checkpoint is created when its estimated cost exceeds the configured fraction of the source history.

### Incremental native validation experiment

Run `node scripts/benchmark-native-validation.mjs 1000 15` to compare resident immutable IR edits with equivalent cold validation. Both paths use the same checker and must produce identical typed programs and hashes; preparation of the cold copy, persistence, solver time and agent time are excluded. The validation report counts newly checked functions and expressions and reused functions and subtree roots. It is not a runtime throughput or cross-language benchmark. The store benchmark accepts `--full` as a control to disable local function-reference reuse.

### Native state and transactional effects

The `gs-code/native-state-v1` structured model and the compact textual frontend (`state`, `invariant`, `op`, `requires`, `set`, `ensures`) compile to the same typed transition model. See `examples/native-ledger-state.gs` and its structured equivalent. Expressions distinguish `before.field`, `arg.parameter` and `after.field`; assignments evaluate simultaneously from the previous state. Unassigned fields retain their values. Invariants and operation guarantees are compiled into proof obligations using the existing native verifier, with explicit equations for every next-state field. A feasibility check distinguishes inconsistent conditions from a proven property. Failed proofs return concrete previous and proposed states and input arguments, rechecked by the interpreter. Read/write effects are derived from typed expressions and include fields needed to evaluate declared guarantees.

The runtime evaluates a single operation or an ordered transaction, checking preconditions and any invariants or postconditions not already established by the compiler. A transaction uses typed intermediate values without publishing them; only the net changed fields and one revision are persisted, or nothing changes on rejection. `src/native-state-store.mjs` selects the shared native journal for directory stores or retains the SQLite adapter for existing database files. The native backend in `src/native-state-journal.mjs` publishes model-bound state deltas with old values and before/after fingerprints. Accepted no-op transitions preserve the existing revision semantics. Recovery applies typed recorded changes instead of executing business operations again. It establishes the invariant boundary after replay and retains private immutable admissibility evidence for subsequent operations. Successful local transitions carry that evidence forward; arbitrary frozen objects do not acquire it. Caller-visible snapshots are copies. State model and runtime state remain separate. Native directory stores support recovery checkpoints through the CLI native-state-checkpoint command and gs_state_checkpoint. The native-state-migrate command copies an exact legacy state snapshot to a separate directory, preserving the original revision as the native genesis offset. The old SQLite state store does not contain historical deltas, so migration cannot reconstruct them. The source is retained. Application and MCP interfaces use the same store adapter. The state evidence optimization can be measured using `node scripts/benchmark-native-state-evidence.mjs 128 1001`; it measures resident transitions without solver, storage or transport overhead. The current journal uses local checksums and trusted committed records, not portable transition certificates. The existing MCP `gs_state_preview` and `gs_state_apply` accept either an operation with arguments or an ordered `steps` array. `gs_state_check` provides universal transition proof results, and `gs_state_describe` exposes effects. No independent solver is needed in runtime execution.

Run `node src/cli.mjs native-state-check examples/native-ledger-state.gs` to verify the example. The CLI also supports `native-state-init <model> <database> <state.json>`, `native-state-status <model> <database>`, `native-state-preview <model> <database> <request.json>` and `native-state-apply <model> <database> <request.json>`. Start the MCP adapter with `node src/mcp-stdio.mjs --native-state examples/native-ledger-state.gs --state-store state.sqlite`. The runtime currently handles scalar integer/boolean state, synchronous deterministic operations and a single local store; external IO, collections, state model evolution and more selective state reads remain subsequent work. Verification establishes declared properties over admissible states, not unstated requirements.

### Compile-time discharge of runtime state guarantees

`compileVerifiedNativeState` produces an immutable execution capability derived internally from the canonical state model and its actual verification report. A proven operation whose state space is feasible can omit runtime evaluation of its postconditions and affected invariants: the verifier has established them for all admissible initial states and inputs. Unknown, failed, unchecked and unreachable operations retain their dynamic checks. Initial-state invariants, argument typing, preconditions, revision checks and transactional integrity remain enforced. Serialized or externally supplied reports cannot create this execution capability. The model identity is unchanged; the optimization is a derived execution representation, not another source of business logic.

The state MCP adapter automatically compiles this verified plan at startup (and can reuse its persistent proof cache). Its description reports which operations are proven and which remain dynamically checked. In-process clients and the durable state adapter can use the same capability; raw model inputs retain the ordinary checked execution path. Batch execution reports separate counts for evaluated, unchanged and proven invariants, and evaluated and proven postconditions.

Run `node scripts/benchmark-native-state-verified.mjs 50000 7` to compare the identical interpreter with and without compile-time discharge of guarantees. The benchmark checks final-state equality and reports proof cost separately from runtime. It excludes storage, AI agent time and external services.

The state compiler also derives a private execution plan from field dependencies. An initial state is checked against every invariant; each subsequent operation checks only invariants referencing one or more of its write slots, because other invariant inputs have not changed. All right-hand sides read the previous state, and a validated patch is installed into the transaction-local state without copying every field. Before/after diagnostics are reconstructed on rejection. Postconditions remain checked per operation. The original model fingerprint and public conservative effects are preserved.

`planNativeStateBatch` and MCP `gs_state_plan` derive dependency waves from effective read/write sets, including affected invariants and postcondition dependencies. The per-field last-writer and last-reader levels preserve the order of conflicting operations. Disjoint operations can share a wave; a coupling invariant introduces the corresponding dependencies. The planner identifies scheduling opportunities; it does not itself launch threads or reorder the runtime. More advanced proof of commutativity and adaptive execution are future work.

The reproducible `node scripts/benchmark-native-state-effects.mjs 300 7` experiment compares patch-based execution to an independent full-state evaluator using the same expression semantics. It measures invariant evaluations and runtime without storage, compilation or proof, checks final-state equality, and reports scheduling width and depth.

Run `node scripts/benchmark-native-state-batch.mjs 1000 5` to compare separate durable commits to one atomic batch of the same operations. The experiment asserts identical final state fingerprints and counts logical field writes; intermediate visibility and rollback semantics differ. Setup and solver time are excluded.

### Single-model native applications

The application boundary in `src/native-application.mjs` compiles the state model once, derives the typed application contract and opens the existing verified durable runtime. The contract identifies the exact model and exposes field types, operation signatures, effects and verification coverage. Its identity changes with the semantic model, not with the proof backend or cache. The application accepts revision-pinned individual operations or ordered transactions; argument types and business conditions are handled by the same native runtime rather than reimplemented in transport handlers. MCP and HTTP use the same compiler-derived state description.

`src/native-http.mjs` maps this boundary to standard HTTP with contract, state, proof, preview and apply endpoints. The generic browser view builds state displays and input forms from the application contract; it contains no application-specific field names or business rules. Integer values travel as exact decimal strings. Preview is nonmutating; failed transitions and stale revisions preserve stored state. The runtime automatically uses compile-time discharge of proven guarantees, retaining checks for unresolved properties and external inputs.

For the local example, initialize a database with `native-state-init`, then use `node src/cli.mjs native-app-serve examples/native-ledger-state.gs state.sqlite 8080`. The command serves the generic interface on loopback. The browser frontend derives its layout from the typed presentation graph described below. Authentication, authorization, external effects and persistent model evolution are subsequent application-platform work.

Run `node --test test/native-application.test.mjs` for contract and HTTP parity, and `node integration/native-app/browser.mjs` for a real Chromium integration experiment. The latter checks three application models with the same renderer, exact large integer values, preview, persistence, rejection, stale state, refresh and responsive custom layout, using a temporary database and browser profile.

### Reactive application projections

Application sources can declare typed read-only values after state fields and invariants and before operations, for example `view total:int = state.balance + state.savings;` and `view double_total:int = view.total * 2;`. Structured application input can supply the equivalent `views` array. The shared native expression parser and type checker validate these declarations. Forward references are permitted; cyclic dependencies and unknown bindings are diagnosed. Projection identities participate in the application contract fingerprint, independently of the durable state model fingerprint, so changing a presentation expression does not require a database migration.

The projection compiler builds a topologically ranked graph and reverse dependency index. A resident projection evaluates each affected node at most once per patch and propagates invalidation only when the node's value actually changes. Preview evaluates a private overlay and does not modify the committed projection. The application reconciles its resident projection with the committed database revision, including commits from another connection, before calculating an exact delta. A client can request `response:"delta"` for an apply operation using the contract hash, expected revision and expected state fingerprint. Successful delta responses identify the base and new revisions and fingerprints, and contain only changed state fields and derived values, plus execution metadata. Full responses remain available. Browser rendering updates existing changed text nodes without rebuilding unaffected elements.

Initialize application sources containing views with `native-app-init <model> <database> <state.json>`, and serve them with the existing `native-app-serve` command. Current projections are pure scalar integer/Boolean expressions. The delta path is request/response based; cross-client push subscriptions and collection projections are subsequent work. Persistence still reads a complete state snapshot at its transaction boundary.

Run `node --test test/native-projection.test.mjs`, `node integration/native-app/browser.mjs` and `node scripts/benchmark-native-projection.mjs 1000 200` for dependency propagation, exact revision reconciliation, browser DOM identity and a reproducible full-recomputation versus incremental-patch comparison. The benchmark excludes compilation, storage, browser and solver time, and measures JSON payload bytes separately.

### Portable semantic presentation

Application sources can declare a screen after the operation declarations, or
provide the equivalent presentation object in structured input. The existing
parser and application compiler derive an immutable
gs-code/native-presentation-v1 graph with an independent presentation hash.
Layout nodes include sections, responsive grids, exact value bindings,
text and operation actions, with optional typed Boolean visibility bindings
and presentation emphasis. The compiler resolves each reference against the
canonical state and projection types and rejects missing operations, type
mismatches and ambiguous node identities. The default screen is synthesized
from the same model when no custom screen is supplied.

The presentation hash participates in the application contract identity, not
the state-model identity. Renaming or rearranging visual elements therefore
does not require a database migration or change the state proof. Existing
clients must acquire the new application contract after a presentation edit.

The graph contains a reverse index from each canonical state/view binding
to its consumer slots. A portable client replica validates both halves of a
revision-bound delta before changing any value, retains unrendered state,
and dispatches updates only to affected slots without copying the complete
client state. A renderer is independent of the business rules; it supplies
typed operation arguments to the existing transactional runtime. Conditional
visibility affects presentation, while the runtime retains its original
operation contracts and checks.

The browser adapter renders the graph as responsive DOM composition with
system theme and reduced-motion support. Stable elements and unchanged text
nodes are retained after commits. The terminal adapter consumes the same
graph, handles the same typed actions through the same replica, and runs
directly on the application runtime without HTTP. The native desktop target
uses the same local application session, with a separate Tk presentation
process connected by gs-code/native-renderer-v1. These are three implemented
targets of one presentation model, not separate application frameworks.
The versioned renderer protocol is the boundary for additional desktop,
mobile, embedded and other display/input targets.

Reproduce the integration and sparse-update comparisons:

~~~sh
node src/cli.mjs native-app-ir examples/native-ledger-app.gs
node --test test/native-presentation.test.mjs
node integration/native-app/browser.mjs
node scripts/benchmark-native-presentation.mjs 10000 1000
~~~

On the DE3 Node 22.23.5 run, 14 December 2026, the sparse client experiment
compared 1,000 single-field changes across 10,000 bindings. The full binding
scan visited 10,000 keys per change and the indexed path visited one. Median
dispatch was 0.731991 ms versus 0.007631 ms (about 95.9 times), with identical
emitted slot updates and final values. This is a synthetic resident client
comparison, not whole-application latency or a comparison against another
UI framework. The browser integration separately checks desktop and mobile
geometry, theme and reduced-motion preferences, visibility, stable DOM
identity and real durable operation effects.

### Native desktop and portable renderer protocol

The native-app-desktop command opens a Tk window for the same compiled
application and database. The host retains the transactional application,
proofs and canonical replica. The renderer receives the presentation graph,
typed operation signatures and initial bound slots, then revision-identified
sparse changes rather than complete state snapshots. A preview exposes
affected presentation slots without mutating the replica; the latest complete
execution receipt is retrieved on demand. Local action lookup inherits
visibility from ancestor groups. Repeated request IDs and revision conflicts
do not replay transactions. The terminal shares the same local session.

The reference desktop renderer uses Python/Tk without a web engine or local
HTTP server, with real interactive controls, stable widget instances,
responsive grids, light/dark palettes and explicit refresh. Its transport
uses UTF-8 JSON lines over a child-process pipe, and the Tk event thread owns
all widgets. The reference implementation has been exercised on Linux
Tk 8.6.16; Windows and macOS remain platform qualification targets, not
measured deployments. Other native toolkits can implement the same protocol
without reimplementing the application model.

Reproduce the native desktop and protocol evidence:

~~~sh
node --test test/native-desktop.test.mjs test/native-presentation.test.mjs
xvfb-run -a node integration/native-app/desktop.mjs
node scripts/benchmark-native-renderer.mjs 256
~~~

The DE3 experiment with 257 state fields and one bound value returned 174
UTF-8 JSON bytes for the preview versus 9,649 bytes for that same response
with its complete receipt attached (55.45 times fewer bytes). Both paths
refer to the same actual preview; the committed revision remains unchanged.
The comparison excludes the initialization, framing, optional later receipt
request and runtime/rendering latency. Native integration separately checks
14 scenarios including durable reopen parity, adaptive window geometry,
widget identity, preview, rejection, visibility, and event-pump shutdown.

### Canonical responsive geometry

The presentation compiler validates grid maximum columns, minimum track
width, gap and child span. A span is a positive count of tracks in its
parent grid; it is reduced to the available track count on smaller
displays. The canonical default track minimum and gap come from
src/selfhost/layout.gs. The same source defines exact required width,
responsive span and the skip to the next row. Five functions and their
declared postconditions are established by the native verifier during
bootstrap. The width polynomial is kept separate from the measured-width
comparison, allowing the native solver to establish the algebraic identity.

The ordinary GS JavaScript compiler and a new exact int/bool scalar Python
projection generate the executable geometry primitives with the same
semantic hash. The latter preserves scalar calls, preconditions and
short-circuit semantics, and uses arbitrary-precision integers. It is a
reusable scalar lowering, not a complete Python backend for the language.
Bootstrap check regenerates both projections deterministically.

Browser and native Tk adapters consume the same grid policy and geometry
primitives, including a versioned kernel identity in the presentation
contract. Track selection uses exact integer thresholds and caps unused
tracks by visible span demand. Placement preserves source order and wraps
spans to the next row when required. A resident per-grid index tracks
visibility and prior placements; a resize within the same track band
does not traverse the children. Visibility and track-count changes only
replan the affected groups and publish changed placements. Native text
measurement, actual track pixel widths, heights and painting remain
toolkit responsibilities; identical logical placement does not imply
pixel-identical appearance across devices.

Reproduce the native proof, generated-source parity, randomized independent
packing comparisons and actual renderers:

~~~sh
npm run bootstrap:check
node --test test/native-layout.test.mjs
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
node scripts/benchmark-native-layout.mjs 10000 300
~~~

The DE3 verification compared 2,560 deterministic generated width and
visibility transitions across the JavaScript and Python planners and an
independent packing reference; all matched, including non-overlap and
track bounds. The integration example adds a two-track primary card that
collapses to a single track on narrow displays, and compacts hidden
operation siblings. The regression run passed 58 tests, 18 Chromium
scenarios and 15 native Tk scenarios. The synthetic resident planner
experiment with 10,000 children and 300 same-band resizes visited zero
children per resize instead of 10,000 with forced invalidation of the
same planner. Measured medians were 0.000876 ms versus 2.949878 ms.
Identical placements were checked. These timings exclude toolkit sizing,
painting and initial setup; they are not end-to-end GUI performance or
comparisons against other UI frameworks.

### Reactive vector scenes

The native presentation grammar admits a scene with a positive logical
width and height, a label, and ordered rectangle, ellipse and line
primitives. Each primitive has a stable semantic identity, four exact
integer corner or endpoint coordinates (literal or typed state/view
binding), an RGB color, and optional Boolean visibility. Line stroke
width is a positive logical size. The compiler validates identities,
geometry, paint declarations and binding types, and indexes coordinate
slots through the existing presentation dependency graph. Geometry-only
edits do not change persistent state identity.

The self-hosted vector kernel in src/selfhost/vector.gs defines coordinate
saturation and ordered bounding corners. The native verifier establishes
all three declared function contracts; bootstrap generates deterministic
JavaScript and Python projections with the same semantic hash. Coordinates
are independently saturated into the logical viewport before rectangles
and ellipses order their corners; line endpoint order is retained. This
defines bounded geometry, not a general line/curve clipping algorithm.
Zero-area boxes and zero-length lines are not displayed. Decimal inputs
whose sign or digit count already establishes saturation use a bounded
representative, avoiding conversion of arbitrarily large integers that
cannot affect the resulting coordinate.

Both graphical renderers consume the same logical commands. Browser SVG
and Tk Canvas preserve shape identity across revisions and window sizes,
fit the logical viewport while retaining its aspect ratio, and dispatch
only changed shape commands. Multiple changed slots on one shape are
coalesced. When the normalized command remains unchanged (for example,
a bar already reaches the viewport boundary), no geometry write is
necessary. The terminal provides a textual projection of the visible
commands. Preview and rejected operations retain committed graphics.
Pixel rasterization, accessibility services and device-specific paint
capabilities remain target responsibilities; no pixel-identical or
whole-application performance claim is implied.

Verification and reproduction:

~~~sh
npm run bootstrap:check
node --test test/native-vector.test.mjs
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
node scripts/benchmark-native-vector.mjs 10000 200
~~~

The DE3 test run matched 2,460 logical command results across JavaScript,
Python and an independent exact reference, including signed coordinates
with 5,001 decimal digits. The real renderers checked stable SVG/Canvas
identities, preview without painting, updates confined to affected shapes,
saturated geometry with no native writes, responsive sizing and durable
state. The selected regression run passed 62 tests, the browser passed
23 scenarios and the native Tk integration passed 20 scenarios.

In the synthetic resident scene experiment with 10,000 shapes and 200
single-coordinate changes, full resolution visited 10,000 shapes per
update and indexed resolution visited one. The measured medians were
10.149936 ms and 0.011682 ms respectively, with identical changed
logical commands. This compares the same geometry implementation with
and without an unnecessary scan; it excludes state execution, index
lookup, transport, painting and initial setup. It is not a benchmark
against another graphical framework or a measurement of frame latency.

### Semantic motion

A vector primitive may declare animate duration easing, for example
animate 900 smooth. The compiler validates positive integral durations
and linear or smooth easing, records the common motion kernel identity
in animated presentation contracts, and preserves persistent state
identity across motion-only edits.

The self-hosted source src/selfhost/motion.gs defines exact affine
interpolation and the linear and cubic smoothstep weight functions.
Bootstrap establishes three declared algebraic contracts through the
native verifier and generates deterministic JavaScript and Python
projections. The fixed phase domain is 0 through 1024, with denominator
1024 cubed; the smooth curve is t*t*(3072-2*t). Exhaustive verification
of every phase additionally checks the weight bounds, monotonicity,
symmetry and endpoints. This finite-domain check is separate from the
native verifier's algebraic proofs, not a claim that the solver proves
arbitrary nonlinear inequalities. Coordinates use integer fixed-point
units of 1/1024 logical pixel, rounded to nearest before conversion
to the target's numeric paint interface.

A timeline uses absolute monotonic time, not frame count. New committed
coordinates retarget from the current sampled position, preserving
position continuity (not necessarily velocity continuity). Repeated
targets do not restart a timeline; identical phases and unchanged
coordinates avoid redundant arithmetic. Explicit shape visibility
changes are immediate; an enabled shape can grow from zero area.
The target command belongs to committed application state, while
intermediate displayed coordinates belong solely to the presentation
process. Preview operations do not schedule motion. The terminal
continues to display the committed target.

The browser uses requestAnimationFrame and the live system reduced-motion
media query. The native Tk target uses a monotonic clock and one timer
for all active timelines, with View / Reduce motion and the initial
GS_CODE_REDUCED_MOTION environment preference. Both use a sparse active
index and stop requesting motion frames when it becomes empty. The
renderers retain shape identity, coalesce coordinate updates and suppress
identical paint commands. Device painting and actual display refresh
remain toolkit responsibilities.

Reproduce the proof, phase checks, cross-target timeline tests and
actual graphics integrations:

~~~sh
npm run bootstrap:check
node --test test/native-motion.test.mjs
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
node scripts/benchmark-native-motion.mjs 10000 200
~~~

The DE3 run matched 2,400 deterministic retarget, sample, hide and
reduced-motion operations across JavaScript, Python and an independent
rational calculation, and checked all 1,025 phase weights. The selected
regression run passed 67 tests, the Chromium integration passed 26
scenarios and the native Tk integration passed 23. Real window tests
checked intermediate motion, committed values, retargeting, stable
objects, idle completion and preference changes during motion.

A synthetic comparison of 10,000 resident timelines, four active,
and 200 frames visited 10,000 timelines per full scan versus four
per indexed frame. Median logical sampling times were 0.1349145 ms
and 0.0088385 ms (15.26 times), with identical emitted commands and
exact completion. The index was empty after completion. This compares
the same timeline implementation with and without a full scan; it
excludes initialization, state, transport, painting and real frame
scheduling, and is not an end-to-end frame-rate comparison.

### Affine geometry

A shape may declare transform m11 m12 m21 m22 tx ty, where each operand
is an exact integer literal or typed state/view binding. The row-major
matrix maps (x,y) to ((m11*x+m12*y)/1024+tx,
(m21*x+m22*y)/1024+ty). This represents translation, scaling, reflection,
rotation and shear through one canonical form. The compiler indexes
matrix slots through the existing presentation dependency graph and
includes the affine kernel identity only for transformed scenes.
Presentation-only changes preserve persistent state identity.

The self-hosted src/selfhost/affine.gs provides six checked contracts:
affine components, determinant and rational unit-circle arithmetic,
including the polynomial circle identity. Bootstrap produces deterministic
JavaScript and Python projections. Local geometry is normalized using
the vector kernel; local coordinate motion is sampled first, then the
matrix maps it in exact integer arithmetic on a 1/1048576 logical grid.
Matrix bindings update immediately, independently of local-coordinate
motion. Transformed rectangles become polygons, transformed ellipses
use a deterministic 128-vertex rational approximation, and transformed
line endpoints retain order and scene-space stroke width. The ellipse
approximation is not an analytic curve or an adaptive error guarantee.

The affine projection clips polygon edges and line centerlines to the
scene viewport, rounding intersections to the output grid. Singular
filled shapes, zero-length lines and empty clipped paths are hidden.
Logical coordinates are converted to toolkit numeric coordinates only
after clipping. Stroke rasterization, final numeric rounding, and
device-level painting remain target responsibilities. A bounding
rectangle broad phase skips tessellation and mapping of all 128 ellipse
vertices when the transformed bounds lie completely outside one
viewport plane. The retained local contour is invalidated only by
changes in local geometry, not matrix-only changes. Unchanged commands
are suppressed. Browser SVG, native Tk Canvas and terminal projections
consume the same logical transformed paths; graphical identities survive
state changes and resize.

Verification and reproduction:

~~~sh
npm run bootstrap:check
node --test test/native-affine.test.mjs
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
node scripts/benchmark-native-affine.mjs 1000
~~~

The DE3 run checked known rotations, scales, reflections, shear,
singular maps, clipping, independent direct-coordinate calculations,
and 1,200 JavaScript/Python mixed cases, including 5,001-digit matrix
inputs. Integration tests use a live affine application with a preview,
translation, clipping and re-entry, reflection, animated local geometry
under matrix changes, and responsive sizing. Affine design rationale and
historical and current contour-reuse measurements are retained in the
Evolution graph. The current component's semantic context and evidence
references are available through the existing agent guide:
`node src/cli.mjs guide selfhost '{"module":"affine","includeIntent":true}'`.

### Software rasterization

The headless scene target consumes the same vector commands, affine
paths, typed sparse slots and time-indexed motion as the existing
presentation adapters. It retains stable shape order, geometry, paints
and a spatial tile index. src/selfhost/raster.gs defines exact contracts
for source-over composition, scanline intersections, ellipse coverage
and framebuffer memory accounting. Bootstrap verifies and generates the JavaScript
projection; the reference traversal and framebuffer storage are still
implemented in JavaScript.

The raster surface fits logical geometry into an explicit device
resolution and quantizes coordinates to 1/256 device pixel. Rectangles
and even-odd polygons use half-open scanline coverage; axis-aligned
ellipses use exact integer bounds of their quadratic inequality.
Lines have quantized butt-cap stroke quadrilaterals. Transformed curves
use the affine target's existing approximated contour. Each pixel uses
four fixed coverage samples. Each sample composites ordered premultiplied
RGBA8 using the GS source-over numerator and integer rounding; samples
are averaged and converted to straight RGBA8. This is a defined discrete
sampling and color model, not exact continuous-area integration or
linear-light color management. The surface API accepts RGBA colors and
opacity; portable GS presentation syntax currently still specifies RGB.

A changed shape affects the union of old and new intersected
32-by-32 tiles. Rectangles use exact discrete sample support, excluding
neighboring tiles that contain none of their samples. An unchanged
higher opaque layer that covers every sample suppresses hidden edits;
removal or a change in coverage exposes the underlying layers again.
Ordered compositing prefixes and scanline facts reuse unchanged work.
The committed framebuffer consists of immutable constant, row, column
or dense tiles; one reusable 16 KiB scratch buffer holds sample values.
The allocation planner reserves dense frame and scratch capacity;
optional local coverage and prefix facts share the remaining budget
(up to 8 MiB). These estimates are not a bound on the entire JS heap,
spatial index, output copies or temporary PNG compression buffers.

Independent surfaces can also share immutable geometry, material,
coverage, prefix, framebuffer and transport facts through the bounded
raster fact pool under the common resource coordinator. Raster effect
identity is evaluated in tile-local sample coordinates. For an opaque
layer proved to cover every sample, source-over composition is independent
of the destination. The canonical ordered effect therefore begins at
the last complete overwrite, ignores preceding layers and background,
and represents the overwrite by its exact full sample support regardless
of its original geometry. Its paint, later ordered effects and tile
dimensions still determine the result. Complete-coverage proof results
are themselves reusable for matching geometry. A receiving surface
establishes its own current overwrite rank; no cached scene rank or ID
can suppress an unrelated edit. Optional facts may be evicted without
changing committed pixels or future results.

Several opaque layers can jointly erase the incoming destination.
The renderer searches backwards in source order, accumulating exact
sample spans, and establishes an overwrite boundary only when their
union covers the entire tile. An upper bound on total support first
rejects unions that cannot fill it. The temporary coverage lattice
uses at most 512 bytes of the existing 16 KiB scratch tile, rather
than a separate resident allocation. Geometry bounds alone never
certify coverage. Contour holes, fractional edges and translucent
materials preserve their original semantics. When all layers in a
complete overwrite interval have the same opaque paint, the interval
reduces to one full-support effect; different subdivisions share the
same frame identity. A mixed-material interval keeps its original
source order. No prefix depending on an incoming destination may be
retained until its complete overwrite has executed. The surface tracks
its own first and last witness ranks; edits inside that interval
invalidate dependent facts, whereas changes below it need no raster
work. Exact union proof results are optional shared facts. If a
conservative exact frame is already available, evaluation may reuse
it without spending resources on a stronger overwrite proof.

The native-app-raster CLI opens committed application state and exports
a selected scene with optional width, height and background, without a
window, browser or external imaging library. A hidden scene or hidden
ancestor produces the background alone. PNG encoding uses the standard
Node compression library and checked chunk CRCs. The optional browser
mode is selected on page load with #renderer=raster; it uses Canvas
only for pixel blits, including during sparse motion frames. Physical
framebuffer resolution follows the measured viewport and device density
by default, as described in adaptive raster resolution below.
The default SVG and desktop Tk renderers remain available.

Verification and reproduction:

~~~sh
npm run bootstrap:check
node --test test/native-raster.test.mjs
node scripts/benchmark-native-raster.mjs 100
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

Tests compare an independent four-sample reference across 35 mixed
coverage/composition scenes, 100 incremental changes against a
full-frame replay, exact known pixels, real application transitions
and motion, and decoded PNG scanlines and CRCs. On DE3 a CLI export
was independently decoded using Pillow at 400 by 280 pixels and
matched the expected opaque pixel. The selected regression suite
passed 81 tests. Chromium passed 35 integration scenarios, including
real software pixel blits, previews, local invalidation, offscreen
suppression, animation and reduced motion. The existing Tk target
passed 28 scenarios.

The 512-by-512 experiment with 256 shapes and 100 local changes
processed 26,214,400 pixels with full invalidation versus 102,400
with dirty tiles, with byte-identical RGBA frames after every update.
The measured median was 43.583 ms versus 0.203938 ms (213.7 times).
The resident framebuffer used 1,048,576 bytes plus 16,384 bytes of
sample scratch. This comparison uses the same CPU rasterizer and
excludes application execution, display blit, PNG encoding and
comparison copies; it is not a comparison against GPU frameworks.

The shared-effect experiment on DE3 (20 independent 192-by-128 surfaces,
seven paired trials, baseline bedd1c4) used different backgrounds and
16 different covered layers, alternating rectangular and elliptical
opaque gradient covers, followed by a translucent overlay. After the
seed surface, all 480 tiles were reused with zero rasterized pixels
(previously 491,520) and zero layer visits (previously 920).
Median flush time was 212.19 ms versus 4.75 ms (44.7 times);
median scene setup plus flush was 221.16 ms versus 12.79 ms (17.3 times).
Shared estimated fact residency decreased from 8,382,374 to 699,460
bytes. All RGBA results matched the uncached reference. The control
with only translucent layers had 5.92 versus 4.83 ms flush time;
the mixed partial-coverage control had 5.21 versus 5.05 ms flush
time and 7.44 versus 8.11 ms setup plus flush, so a universal speedup
is not established. The benchmark excludes the first seed, readback,
display and PNG encoding. Reproduce the current shared versus
uncached case with:

~~~sh
node scripts/benchmark-native-raster.mjs --shared-effects 20 7
~~~

An optional fifth argument is a previous raster module with compatible
relative imports, to compare two shared implementations.

The collective-effect experiment on DE3 (baseline fc63407, 20
independent 192-by-128 surfaces, seven paired trials) used 16
different covered layers and distinct backgrounds. Two opaque
materials covered each tile jointly, with a translucent overlay.
The previous implementation rasterized 491,520 pixels and visited
1,680 layers after seeding; the new implementation reused all 480
tiles with zero rasterized pixels or layer visits. Median flush time
was 123.66 versus 3.74 ms (33.1 times), setup plus flush 130.66 versus
9.27 ms (14.1 times), and shared estimated fact residency 7,563,847
versus 637,423 bytes. Alternating horizontal and vertical subdivisions
of an equal gradient produced 152.42 versus 3.20 ms flush time
(47.7 times), with 480 reused tiles and no rasterized pixels. Twenty
edits to a covered lower layer on an already committed surface
processed 491,520 versus zero pixels, in 101.29 versus 0.30 ms
(340.5 times, including set and flush, excluding readback).
An independent differential run compared 972 frames against
fc63407 with mixed rectangles, ellipses, polygons, compound paths,
gradients, deletion, eviction and forced invalidation; all RGBA
outputs were byte-identical. Unit tests also use independent
sample-level references and cover compound holes, arbitrary tile
sizes, fractional gaps, witness mutation, prefix invalidation,
different subdivisions and memory pressure.

The same comparative run measured partial-coverage flush time
5.03 versus 4.25 ms; single opaque cover 2.31 versus 2.39 ms and
translucent-only 4.49 versus 4.95 ms. These small absolute control
differences do not establish universal acceleration. The reported
cache figures are estimated shared fact residency, not process RSS.
Reproduce the collective experiment with:

~~~sh
node scripts/benchmark-native-raster.mjs --collective-effects 20 7
~~~

For direct comparison against fc63407, pass a temporary module
obtained from that revision as the optional fifth argument, with
imports relative to src. The comparative run additionally measures
local hidden edits in the two implementations.

Partial sample liveness extends complete overwrite to individual
sample intervals. A backwards scan of each row unions the exact spans
of later opaque layers into two 32-bit words. Only the surviving
runs are replayed in source order, preserving the existing integer
RGBA8 rounding and gradient coordinates. A fully dead row prefix
requires no geometry scans or paint evaluations. The temporary run
schedule is row-local; no second framebuffer or resident coverage
mask is needed. Bounds and a weighted overlap estimate select the
route, but never certify sample invisibility. Cheap contiguous
opaque fills and ranges without later opaque candidates keep the
ordinary traversal. Exact retained prefixes are separate observation
boundaries. On cold tiles an optional prefix is deferred when
constructing it would defeat substantial sample elimination; later
edits can retain the exact lower observation.

An edit inside a partially covered tile can also be irrelevant.
A current higher opaque rectangle certifies containment of the
changed old or new sample support, using conservative support for
nonrectangular shapes. This suppresses tile invalidation without
removing the edited shape from the scene; changing or deleting
the cover exposes its current content. Earlier retained prefixes
are still invalidated when necessary. This mutation-time shortcut
currently certifies rectangular covers, while row liveness supports
arbitrary rasterized contours.

On DE3, seven paired trials of eight independent 192-by-128 surfaces
with six translucent full-frame layers and an opaque 28-by-28
rectangle inside each 32-by-32 tile compared against d956a7e.
The analytical primitive sample contributions were 5,320,704 before
elimination; 1,708,032 scratch sample contributions were evaluated
afterwards (67.9 percent fewer). The measured median aggregate
flush was 272.76 versus 99.72 ms for mixed gradient axes (2.74 times),
and 104.66 versus 38.54 ms for solid translucent layers (2.72 times).
All outputs matched the previous implementation byte for byte.
Forty hidden local edits inside partially covered tiles changed
the processed pixel count from 40,960 to zero, with set-plus-flush
time 2.57 versus 0.51 ms (5.03 times). The translucent-only gradient
control measured 260.29 versus 275.55 ms, a 5.9 percent slowdown;
the cheap opaque control measured 12.88 versus 10.62 ms. These
controls are retained rather than assuming a universal speedup.
Scratch sample contribution counts do not include initialization,
prefix restoration, downsampling or constant-tile shortcuts.
Reproduce with:

~~~sh
node scripts/benchmark-native-raster.mjs --partial-effects 8 7
~~~

Pass a temporary module from d956a7e with imports relative to src
as the optional fifth argument for a paired comparison. These
measurements exclude surface setup, readback, comparisons and display,
except that the hidden-edit measurement includes the set operation.

Visible composition identity extends shared raster facts beyond
structural equivalence. After a structural frame miss with a partial
opaque candidate, the renderer constructs a tile-local program of
surviving material contributions. Each sample observes an ordered
stack of materials from the top layer down to the first opaque
contribution, or to the background if the stack is not sealed.
Exact sample spans, not geometric bounds, determine the stack.
Its canonical representation is a DAG of parent/material transitions
numbered by the first row-major observation of each stack, followed
by runs of stack identities and bands of identical rows. Material
identity includes effective opacity and the exact tile-local gradient
phase. Disjoint source order and different geometric subdivisions
disappear from the identity, whereas overlapping translucent order,
multiplicity, uncovered background and fractional gaps remain
observable. A rectangular support needs analysis only between row
boundaries at its edges; arbitrary contours retain exact scanlines.
No color evaluation or rasterization is needed to adopt an existing
visible frame. The adopted immutable fact does not transfer the
source scene's ranks or invalidation witnesses.

Structural frame lookup remains the first and cheaper route. A new
visible identity is optional and its temporary construction and key
admission are bounded by the shared fact budget and tile size.
Exceeding that budget defers the additional identity rather than
changing the rendering semantics. The existing shared resource
coordinator accounts for both keys and deduplicates their frame
payload. Canonical hits do not create additional structural aliases
for hidden scene variations. The canonical program is sufficient
to prove equal samples, not a complete decision procedure for all
different material programs that happen to produce the same RGBA8
values after rounding.

The DE3 visible-effect experiment used 20 independent 192-by-128
surfaces and seven paired trials against ff0e335. Six translucent
gradient layers, changing hidden objects and different subdivisions
of partially opaque covers produced the same visible composition.
After a single seed scene, all 480 tiles were reused; previous
rasterization processed 491,520 pixels and 4,270,080 sample
contributions, whereas the new renderer processed none. Median
aggregate flush time was 272.37 versus 13.38 ms (20.36 times).
Scene setup plus flush was 375.88 versus 96.42 ms (3.90 times).
Estimated shared fact residency was 1,582,258 versus 1,296,046
bytes. The structural-identical control retained 480 fast frame
hits; flush time was 3.23 versus 1.97 ms. The control with changing
visible gradients retained zero frame hits in both implementations,
with flush times 278.04 versus 276.90 ms and estimated shared fact
residency 3,741,438 versus 4,027,818 bytes. These results measure
the specified workload, not a universal acceleration, and expose
the memory cost of additional identities when visible results vary.

Reproduce with:

~~~sh
node scripts/benchmark-native-raster.mjs --visible-effects 20 7
~~~

Pass a temporary module from ff0e335 with imports relative to src
as the optional fifth argument for a paired comparison. Setup and
flush are separately timed; reference generation, readback,
comparisons, display and encoding are excluded.

Ordered solid material transfer composition eliminates repeated
color operations even when final pixels differ between scenes.
A solid source-over operator is an exact function on each of the
four byte-valued destination channels. Consecutive solid operators
with the same proven sample support compose their 256-entry channel
maps in original source order, retaining the intermediate integer
rounding of each operation. Identical rectangle support is checked
after tile clipping; coincident nonrectangular commands use exact
geometry equality. The composition never crosses an observation
boundary at a retained prefix. It also participates in the existing
partial sample liveness route.

The transfer key contains the ordered RGB sources and effective
opacity, independent of geometric identity, size, location,
destination color and scene. A varying gradient can therefore be
painted once and followed by a previously compiled solid transfer.
For an opaque first operand the result is one packed constant word;
otherwise a composition that is constant on the entire byte domain
also reduces to a word. These reductions erase the destination
without relying on an approximate accumulated alpha. Optional maps
use the existing shared fact pool and resource accounting. The
admission estimate avoids cold table construction for very small
groups. Eviction or lack of shared facts never changes output.
The current grouping is sufficient for equal-support consecutive
solid layers; arbitrary interleaved supports and gradient operators
are not yet universally composed by this route.

On DE3, 12 independent 192-by-128 scenes and seven paired trials
against 1316964 compared changing destinations under ten solid
translucent layers. With the same ordered solid program, aggregate
median flush was 253.49 versus 127.59 ms (1.99 times), and sample
writes decreased from 11,796,480 to 2,949,120 (75 percent).
Both implementations had 48 shared frame hits; the new implementation
had 240 transfer hits and no transfer construction after the seed.
Its retained transfer entry was estimated at 1,922 bytes.
Total estimated shared fact residency was 1,983,360 versus
1,986,422 bytes. In the moving-ellipse workload, neither implementation
had any shared frame hits. Flush was 264.69 versus 141.64 ms
(1.87 times), with 288 transfer hits and sample writes decreasing
from 10,761,896 to 3,199,556. With an opaque first operand, flush
was 11.19 versus 3.15 ms (3.55 times), with 12 newly evaluated
constant transfers and 276 shared frame hits in each implementation.
With new solid material programs in each scene, flush was 236.52
versus 139.27 ms (1.70 times), with 12 transfer constructions and
228 transfer hits. The differing-rectangle control still had
equal clipped support on interior tiles and measured 258.81
versus 211.25 ms (1.23 times). It is not a no-composition control.
These are workload-specific measurements, not a universal speedup.
All images matched independent previous-renderer references exactly.
A deterministic differential run of 876 frames also completed with
exact RGBA parity through layer edits, geometry changes, deletion,
opaque inputs, eviction and zero shared-fact budget.

Reproduce with:

~~~sh
node scripts/benchmark-native-raster.mjs --transfer-effects 12 7
~~~

Pass a temporary module from 1316964 with imports relative to src
as the optional fifth argument for paired comparison. The seed,
reference rendering, readback, comparisons and display are excluded
from flush measurements. Sample writes count applied sample
contributions; table construction evaluations are reported separately.

Exact common-phase gradient composition extends the finite material
transfer model to varying colors. The phase identity consists of the
quantized direction, squared length and projected origin; translating
an axis perpendicular to its direction leaves that identity unchanged.
Equal-support consecutive gradient and solid materials sharing a
single phase may be composed into 256 premultiplied RGBA words when
their incoming color is known or the first material is opaque.
Each word retains every intermediate RGBA8 rounding operation. The
palette identity is independent of the axis itself, shape, position
and dimensions. Known incoming colors are included in its identity
unless the first operation overwrites the destination. Retained
prefix observations remain exact. The existing shared fact pool
accounts for the optional palette; a cache miss or eviction never
changes the output. Independently varying axes or an unknown
nonuniform destination retain the general material execution route.

Gradient projection also admits an exact machine-integer row
evaluation whenever the denominator times 256, the row step and
initial projection fit in the safe integer domain. The division
candidate is corrected by exact integer comparisons. Row stepping
switches to arbitrary-precision arithmetic before exceeding that
domain. The original GS numerator and saturation semantics are
unchanged. A deterministic reference check covers negative slopes,
fractional coordinates, degenerate axes, large projections and
rounding boundaries.

On DE3, seven paired trials of twelve retained 192-by-128 animation
frames compared against cd6be4d, including its original material
module. The six-gradient aligned workload reduced median aggregate
flush time from 511.25 to 68.17 ms (7.50 times) and sample writes from
8,257,536 to 1,179,648 (85.7 percent fewer). Neither implementation
reused a complete frame. There were 287 palette hits and one
construction after the seed. The moving-ellipse workload reduced
flush from 449.67 to 64.32 ms (6.99 times), with 288 palette hits,
zero palette constructions after the seed and a retained palette
entry of 1,530 estimated bytes. The opaque-first case measured
500.09 versus 50.58 ms (9.89 times). New palettes on every frame
measured 495.13 versus 33.57 ms (14.75 times), with twelve
constructions and 276 hits. Independently changing axes did not
compose palettes, retained the original number of sample writes
and measured 457.13 versus 275.45 ms (1.66 times), demonstrating
the separate benefit of exact bounded projection. A single gradient
with a solid overlay measured 99.99 versus 28.93 ms (3.46 times).
These timings describe the specified CPU workloads, not universal
frame-rate gains. All compared RGBA frames were identical. A
deterministic differential run of 876 further frames compared
mixed geometry and axis edits, material changes, deletion,
opaque covers, eviction and zero shared-fact budget against the
previous renderer; all comparisons passed.

Reproduce with:

~~~sh
node scripts/benchmark-native-raster.mjs --gradient-effects 12 7
~~~

For paired comparison against cd6be4d, export both native-raster.mjs
and native-material.mjs from that revision into temporary modules
under src, change the former's material import to the latter, and
pass the former as the optional fifth argument. The seed, reference
rendering, readback and display are excluded from timing. Setup and
flush are separately measured.

Compact phase transfers extend exact material composition to
unknown, nonuniform incoming colors. Each rounded byte-valued
source-over operator is monotone and has adjacent output differences
of zero or one. Composition preserves both properties. The output
range over a byte domain is bounded by repeatedly applying
ceil(range * (255 - opacity) / 255). A narrow composite function
stores its value at zero and the first destination input at which
each subsequent output is attained. Each threshold is derived by
inverting the original rounded operators in reverse order, not by
approximating accumulated alpha. An unused threshold is 256.
For a common gradient phase, the table depends only on the ordered
materials and not on the incoming color or axis. The renderer
admits narrow compositions when the range and projected work
justify construction and the available memory budget permits it.
Consecutive groups with independent phases remain independent
transfers; an ordinary solid prefix remains available if a wider
phase composition is not selected. Wider transfers use the original
exact execution route. Exact intermediate observation boundaries
are preserved.

Projection is also factored independently of paint. Repeated
diagonal axes may reuse exact tile-local quantized phase fields,
identified by sample dimensions, direction, denominator and local
projected origin. Only axes observed in an earlier flush are
admitted by this route. One-use moving axes do not retain such
fields. Shallow monotone projections are packed as the initial
byte of each row and bitsets of adjacent unit phase transitions.
Steep projections retain their dense byte representation; constant
rows need only their initial values. Packed decoding uses shared
eight-bit prefix sums and integer lane arithmetic on aligned rows,
with exact scalar decoding for other widths. The temporary decoded
working set is bounded per tile, and retained facts participate
in the existing resource budget. No color framebuffer is retained
by this mechanism.

On DE3, against 0026dd4 (including its original material module),
twelve animation frames and seven paired trials measured a changing
gradient destination under six common-phase translucent gradients:
393.23 versus 117.10 ms aggregate median flush (3.36 times), with
sample writes decreasing from 9,437,184 to 2,359,296 (75 percent),
287 transfer hits and one construction after the seed. Two
successive independent phase groups measured 682.38 versus
196.77 ms (3.47 times); sample writes decreased from 16,515,072
to 3,538,944 (78.6 percent), with 575 transfer hits. No complete
frames were reused. The estimated shared fact increment was
9,292 and 13,924 bytes respectively. With six stable independent
axes and changing colors, flush was 302.99 versus 233.64 ms
(1.30 times), with 1,584 phase field hits and 144 builds.
Estimated phase field residency was 136,662 bytes, versus 632,022
bytes in the earlier uncompressed implementation. The independent
moving-axis control measured 369.37 versus 346.60 ms without
retained phase fields; the wide-suffix control measured 238.25
versus 252.90 ms (6.1 percent slower). These controls establish
neither universal acceleration nor universal cache benefit.
All benchmark outputs were byte-identical to independent previous
renderer references. A separate deterministic differential run
compared 876 frames under material, phase, geometry, deletion,
occlusion and budget changes with exact RGBA parity. Exhaustive
byte-input and phase checks for representative transfer programs
also matched the original rounded operators.

Reproduce with:

~~~sh
node scripts/benchmark-native-raster.mjs --incremental-effects 12 7
~~~

For paired comparison, export the two source modules from 0026dd4
using the procedure above. The first seed frame, reference
rendering, readback and display are excluded from timing.

Packed gradient execution improves the general material route even
when independent phases prevent composition. The four RGBA bytes
are separated into two pairs of independent 16-bit lanes. The
source terms, including the rounding bias, are compiled for the
256 palette phases. For each lane, the source-over numerator is at
most 65,152; the integer identity floor(n/255) =
floor((n+1+floor(n/256))/256) holds over this domain. The two-lane
correction and shift therefore preserve the original channel
rounding without carry between lanes. The words are constructed
in native byte order and written into the existing sample buffer.
Opaque palettes need only packed source words.

The weighted palette coefficients are shared by equal material
programs within a flush, independently of axis and geometry. An
experiment comparing preweighted terms with a smaller source-word
representation gave mixed timing results. Another experiment
compared persistent shared entries with flush-local coefficients.
The latter retains no additional shared gradient-operator facts
and avoids filling the shared pool with one-use animated
opacities. Its estimated working set is admitted against the
surface's spare allocation budget, up to 64 KiB; a deferred
operator uses the unchanged scalar route. The coefficients do
not survive the flush. This is a physical execution optimization,
not a new color model or a change to the GS semantic kernel.

On DE3, against 6ac4b2c and its original material module, seven
paired trials of twelve 192-by-128 frames gave the following
aggregate median flush times (previous versus current):
changing backdrop with narrow suffix 162.33 versus 137.70 ms;
segmented phases 172.50 versus 124.94 ms; independent stable axes
245.41 versus 156.09 ms; independent moving axes 342.53 versus
245.05 ms; wide translucent suffix 250.80 versus 195.43 ms;
and animated opacity 262.92 versus 204.36 ms. All six workloads
retained the same estimated shared fact bytes. The largest
flush-local operator set was 12,864 estimated bytes, with 72
constructions and 1,656 reuses across twelve frames in each
six-material independent-axis workload. Each processed 7,077,888
samples using the packed route. All reference frames were
byte-identical. The narrow-suffix setup-plus-flush control was
approximately 17.6 percent slower in this run despite its
faster flush; the other five setup-plus-flush controls improved.
Shared-server timing varies, so these are workload-specific
observations rather than universal speed guarantees.

The arithmetic was checked exhaustively over all 256 source,
destination and opacity byte values (16,777,216 triples), with
four independently populated lanes and comparison to the exact
rounded scalar formula. The raster test also checks reuse across
different axes and tiles, animated opacity, cache eviction, and
the minimal allocation budget where packed execution is deferred.
The expanded 128 kernel/application tests, 58 browser scenarios
and 48 desktop scenarios passed.

Reproduce the six comparative animation workloads with:

~~~sh
node scripts/benchmark-native-raster.mjs --incremental-effects 12 7
~~~

For paired comparison, supply temporary modules from 6ac4b2c
using the preceding procedure. Setup, flush and retained fact
estimates are reported separately.

### Source-owned pixel machine and standalone tile programs

The RGBA sample executor is authored in selfhost/raster-pixels.gs.
Both the WebAssembly record projection and a standalone Linux
x86-64 ELF tile entry are generated from this source, with checked
physical region lowering. The packed source-over operation, solid
transfer application, common-phase palette application, monotone
threshold transfer, and premultiplied four-sample resolution no
longer use the previous host pixel loops. Palette interpolation and
bounded diagonal/horizontal/vertical gradient phase rows also execute
in GS. Phase selection uses exact integer comparisons; the arbitrary
precision coordinate path remains available through the host until
the corresponding wide physical lowering is supported.

The renderer borrows one shared 64 KiB WebAssembly memory page per
synchronous flush, with 16 KiB of sample words and bounded command,
material and phase storage. Sequential surfaces reuse the page; a
nested borrow receives separate storage. Ordered seven-word span
records refer to immutable material tables and phase coordinates.
The GS program validates the command structure before stores. Batches
are submitted on material changes or arena exhaustion and before
observing a retained prefix or resolving the tile. The same canonical
operations are available as direct entries. HTML responses permit
WebAssembly compilation without enabling general JavaScript eval.

The generated standalone native-raster-pixels-linux.elf executes
rp_tile with a little-endian region frame containing two u64 counts
(sample and program words), the u64 command count, width and height,
and the two u32 regions. Its returned sample region has the resolved
pixel words at the beginning. Structurally invalid programs leave
the incoming region unchanged. The checked WebAssembly entry reports
rejection by its result flag; the Linux region transport returns the
unchanged region. The ELF is 17,937 bytes and runs without Node,
a dynamic linker, libc or a script interpreter. It is an executable
tile processor, not yet a standalone scene/window renderer.
Scene geometry, cache ownership, construction of some composite
material facts, and presentation remain in the transitional host.
The current compiler bootstrap also still uses JavaScript.

On DE3, five paired trials of eight 192-by-128 frames against
d14618c established exact RGBA parity across all six incremental
animation workloads. The stable independent-axis workload submitted
86,016 spans in 1,344 GS pixel batches, a 64-fold reduction in
color-operation boundary calls, and processed 5,505,024 sample
contributions. Each of the six workloads had the same 64:1
span-to-batch ratio. No tested workload needed the wide phase path.
The aggregate median flush times (previous versus source-owned
pixel machine, in ms) were 84.93 versus 140.48 for the narrow suffix,
77.33 versus 180.88 for segmented phases, 148.35 versus 163.04
for stable axes, 134.01 versus 248.36 for moving axes, 116.08 versus
219.45 for the wide suffix, and 91.57 versus 135.64 for animated
opacity. This is a migration milestone, not a performance gain:
the tested route is slower than the previous optimized host code.
The next execution work should eliminate the remaining host
arithmetic and improve the generated region code rather than
reintroducing host pixel implementations.

The generated artifacts reproduce byte for byte. Tests execute
the same mixed-operation tile in WebAssembly and directly as a
Linux process with an empty PATH, compare it to independent exact
RGBA arithmetic, check atomic rejection of malformed commands,
and compare 16,384 bounded phase samples against BigInt arithmetic.
The exhaustive 16,777,216 source/destination/opacity combinations
now exercise the GS WebAssembly kernel rather than a JavaScript
blend function. The expanded 131 kernel/application checks,
58 Chromium scenarios and 48 desktop scenarios passed.

Reproduce the paired animation workloads with:

~~~sh
node scripts/benchmark-native-raster.mjs --incremental-effects 8 5
~~~

Supply the two temporary baseline modules from d14618c using the
preceding comparison procedure. The report now includes native
sample, span, batch, phase and resolved-pixel counts.

### Semantic materials

A primitive declares either an RGB color or a linear gradient with
four scene-space coordinates and two RGB endpoint colors. An optional
opacity operand is an exact integer literal or typed state/view binding;
the effective value saturates to 0 through 255. Gradient coordinates
use the same bounded logical coordinate semantics as vector geometry.
Their bindings and opacity use distinct indexed slots, so a material
change does not change persistent state identity or require a geometry
change. A zero-length axis selects the first color. Matrices transform
the local shape; gradient axes are defined in scene space, independent
of those transforms. Paint changes take effect immediately; the existing
animate declaration interpolates local coordinates, not material values.

The self-hosted src/selfhost/material.gs defines two verified numerator
contracts for gradient projection and saturated phase. The generated
kernel projects sample positions onto the quantized device axis using
exact integer arithmetic. Each phase is rounded to one of 256 positions;
the palette uses the existing verified raster source-over numerator to
interpolate encoded RGB8 channels. This is a deterministic two-stop
gradient, not linear-light color management or arbitrary gradient stops.
The software target composes opacity and edge coverage with the existing
four-sample framebuffer. Palettes are reference-counted by endpoint
colors and reused independently of axis, opacity and geometry.
Horizontal gradients reuse their phase field across sample rows;
vertical gradients reuse a phase within a row. Material and geometry
commands unchanged by normalization cause no dirty tile replay.

Scenes containing materials automatically select the shared raster target
in the browser; ordinary scenes retain the default SVG path. Native Tk
material scenes use the same host-owned raster engine rather than
reimplementing materials in Python. The local renderer bridge sends
initial PNG tiles, subsequent changed tiles and active timeline
state; one outstanding independent raster-frame request samples motion
while operations remain on the existing revision-bound request channel.
Previews never change the committed framebuffer. The desktop image
handles are retained and only changed tiles replace their images.
Headless PNG uses the same raster semantics, and terminal output
describes the committed material. Browser and native material scenes
now use adaptive physical framebuffers as described below.

Reproduce the proof, pixel parity, integration tests and measurement:

~~~sh
npm run bootstrap:check
node --test test/native-material.test.mjs
node scripts/benchmark-native-material.mjs 40
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

Independent per-sample calculations match 50 mixed gradient directions,
degenerate axes and opacity values. The desktop bridge test independently
decodes its PNG tiles and matches complete headless RGBA buffers after
committed changes, intermediate motion and reduced motion. The real
browser and native Tk integrations check retained image identities,
preview isolation, sparse opacity updates, clamped no-op suppression
and reactive gradient axes and geometry. The DE3 run passed 86 selected
regression tests, 39 Chromium scenarios and 33 native Tk scenarios.

The 320-by-192 experiment used 61 shapes, two shared palettes and 40
local opacity changes. Full invalidation processed 2,457,600 pixels;
local invalidation processed 40,960, with byte-identical RGBA frames.
Median times were 13.3808175 ms and 0.253273 ms (52.83 times). This is
an identical CPU implementation and paint workload, comparing only
full and local invalidation; frame comparison copies, PNG compression,
IPC and display blits are excluded.

### Adaptive raster resolution

Logical geometry, paint and timeline state are independent of the
physical raster surface. A resize retains the current immutable logical
commands and material projections, including sampled in-flight motion;
only the device projection is replaced. Repeated observations of the
same dimensions allocate nothing and generate no dirty pixels. A failed
surface allocation leaves the old surface intact. A successful resize
necessarily invalidates the new pixel grid, after which ordinary updates
again use the tile index.

The verified GS raster_frame_bytes contract accounts for four bytes
per device pixel plus the reusable 16 KiB sample tile. The common exact
integer planner selects the largest rounded aspect-preserving resolution
within the requested frame allocation budget, using binary search rather
than floating-point products. The interactive reference policy budgets
16 MiB per surface; the explicit headless surface API retains its
128 MiB default and accepts another budget. This is buffer accounting,
not a total process/VRAM limit: the old and new buffers may coexist
during replacement, and indexes, palettes, IPC and toolkit copies are
additional resources.

The browser begins with a one-pixel surface and measures the CSS content
box and device pixel ratio before constructing its physical framebuffer.
Resize, device-pixel content-box and resolution-media observations
coalesce through the existing animation-frame scheduler. For environments
that change density without delivering those events, one scalar density
observation every 500 ms while a document with adaptive scenes is visible
provides a fallback; it stops when the document is hidden or scenes are
removed. Unchanged density requests no raster work. The optional
resolution=logical fragment retains a bounded logical-size framebuffer.

The native Tk adapter negotiates measured canvas dimensions in its
existing local raster-frame channel, with at most one outstanding raster
request. A resize frame replaces the whole tile grid, retains common
native handles and retires obsolete ones. Tk uses its measured window
coordinates; the browser explicitly applies DPR. Neither resolution
negotiation nor device animation increments the application revision.
On a budget-reduced native surface the smaller frame is centered rather
than implicitly scaled by an additional renderer. Existing SVG and
ordinary native vector scenes keep their original responsive paths.

Reproduce verification:

~~~sh
npm run bootstrap:check
node --test test/native-raster-resolution.test.mjs
node scripts/benchmark-native-raster-resolution.mjs 20
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

Tests compare the exact planner against independently calculated feasible
and maximal resolutions, compare resized intermediate motion and committed
frames byte-for-byte against an independently initialized target, verify
allocation failure atomicity and decode a full native resize response.
Chromium checks a device-density transition from 1 to 2 with unchanged CSS
dimensions and a later narrower viewport; native Tk checks growth during
motion and retirement of obsolete tiles when the window shrinks. The DE3
run passed 89 selected regression tests, 42 Chromium scenarios and 36
native Tk scenarios.

After a 240-by-112 logical scene was resized to 480 by 224 pixels,
1,000 identical size observations allocated no new surface and generated
zero dirty pixels. Twenty opacity changes processed 2,150,400 pixels
with full replay versus 430,080 with local replay, with byte-identical
frames. Median times were 54.564418 ms and 15.2857005 ms (3.57 times).
The same CPU implementation was used in both cases, excluding resize,
frame comparisons, IPC and display blits. A planned 3840-by-2160 request
under the 16 MiB interactive buffer budget yields 2729 by 1535 pixels:
16,772,444 bytes instead of the requested 33,193,984 bytes including
scratch. This last example is a planner result, not a rendering speed
measurement or a total process memory measurement.

### Adaptive mathematical curves

A bezier primitive declares eight ordered coordinate operands: start
x/y, first control x/y, second control x/y, end x/y. The closed contour
consists of the cubic and its endpoint chord, filled by the existing
even-odd raster rule. Typed bindings, explicit visibility, materials,
affine matrices and local-coordinate motion share the presentation
graph. Unlike rectangle bounds, curve controls are not reordered.
Coordinates retain the existing scene-bound saturation semantics.
A curve-only scene automatically selects the software framebuffer in
browser and native Tk; the terminal reports its ordered controls and
matrix. The new presentation kernel identity affects no state model hash.

The four contracts in src/selfhost/curve.gs establish exact cubic chord
defects, the half-subdivision numerator, the Bernstein chord-difference
identity, and the homogeneous quadratic midpoint numerator. The cubic
algorithm stores controls over a common dyadic denominator, and
subdivides by de Casteljau until each coordinate defect is at most
four times the error budget. For a parameter t and u=1-t, the exact
difference from the chord is t*u times a convex combination of the
two defects. Since t*u <= 1/4, the coordinate error is bounded by the
chosen tolerance. An exactly collinear control hull inside the endpoint
segment has the same geometric image as that segment regardless of
parameter speed; it requires no subdivision.

The raster target also replaces the fixed transformed-ellipse contour
with four exact rational quadratic arcs. Positive homogeneous weights
1, 1, 2 realize the quarter-circle parameterization
(1-t*t, 2*t)/(1+t*t), then affine mapping yields the ellipse. Subdivision
retains homogeneous integer controls. When the Cartesian middle
control lies within the chosen L-infinity tolerance of the chord
midpoint, the rational curve and a continuous chord parametrization
differ by at most that tolerance. The shared device projector computes
the aspect-preserving fit and affine mapping using exact integers,
rounding control positions to a 1/256-device-pixel lattice. The
31-unit subdivision tolerance leaves one unit for input and endpoint
rounding, targeting a 1/8-device-pixel L-infinity geometric bound.
The verifier establishes the stated algebraic identities; the bound
also uses the convexity arguments above, not a proof of all raster
pixels or continuous area coverage.

Subsegments whose entire control hull lies outside one device viewport
plane can use their endpoint chord without changing in-viewport fill.
This culling does not claim a geometric error bound outside the viewport.
Raster sampling clips the resulting contour to the logical viewport
within the physical framebuffer. Geometry is retained independently of
paint; nonzero-opacity paint-only changes reuse the existing contour and
tile coverage. Physical resolution changes retessellate the retained
logical curve, without resetting its state or motion. The previous
SVG and ordinary Tk affine adapters retain their existing contour
projection for compatibility; adaptive rational ellipses are used
by the software raster target, including mixed curve/material scenes.
Untransformed axis-aligned ellipses still use analytic raster coverage.

Reproduce the tests and measured comparison:

~~~sh
npm run bootstrap:check
node --test test/native-curve.test.mjs
node scripts/benchmark-native-curve.mjs
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

The independent geometric tests sample 50 cubic curves (including loops)
and four transformed-ellipse scales. Tests check straight and offscreen
simplification, typed control slots, clipping, paint-only geometry
reuse, and frame parity after resize during motion. Real window
integrations verify preview isolation, animated control changes,
affine translation, opacity and retained display tiles. The DE3
selected regression suite passed 95 tests, Chromium 45 scenarios and
native Tk 39 scenarios.

The geometry-only comparison uses the previous fixed 128-vertex
rational affine contour and 4,096 independently evaluated analytic
ellipse points per resolution. At 30 by 20 pixels the adaptive
algorithm uses 30 vertices (sampled maximum Euclidean error
0.0520 px versus 0.0031 px); at 240 by 160 it uses 88 vertices
(0.0646 px versus 0.0245 px); at 3840 by 2560 it uses 346 vertices
(0.0685 px versus 0.3927 px); at 7680 by 5120 it uses 460 vertices
(0.0710 px versus 0.7854 px). This measures a precision/detail
tradeoff, not raster image error, end-to-end performance, or measured
execution on a physical 8K display.

### Compound paths

A path declaration combines closed contours under one paint layer. Its
immutable topology consists of move, line, cubic and close instructions.
A move consumes one coordinate pair, a line one endpoint pair, and a
cubic two control pairs and one endpoint pair. Close joins the last
endpoint to the contour start. Contours explicitly close before the
next move; different contours never acquire connecting edges. Coordinates
are stored separately as canonical indexed p0x/p0y, p1x/p1y and subsequent
typed slots. All operands share existing literal and state/view binding
semantics, saturation, motion and scene-space affine projection. The
default fill is evenodd; nonzero is also supported. Both fill the compound
shape once rather than blending overlapping subpaths separately.

The self-hosted src/selfhost/path.gs defines oriented half-open crossing,
reversal cancellation and parity-transition contracts. The raster target
groups scanline crossings by exact quantized sample index. Even-odd
fill toggles parity; nonzero fill accumulates signed winding. Grouping
coincident crossings avoids false gaps and double compositing. Every
closed contour participates in the same winding calculation, including
holes with opposite orientation for nonzero fill. Cubic parts use the
adaptive device-space subdivision described above.

The projection retains per-segment projected controls and subdivision
results. A segment whose controls match its previous projection reuses
the result; a contour whose segment identities are unchanged retains
its contour identity. Geometry/paint separation also retains contours
during material-only changes. Contour bounds determine tile membership
without filling the empty gap between disconnected contours. With the
same fill rule and paint, changing a contour can alter coverage only
inside the union of its old and new bounds. Only those tiles need
replay, including all overlapping layers and relevant contours. This
is conservative contour-local invalidation, not a minimal per-edge
dirty region. The current projection still visits the topology to
compare projected controls and rebuilds the tile-membership union;
unchanged segments are not retessellated. Physical resize rebuilds
the device projection at the new resolution.

Path scenes automatically use the shared software raster target in
Chromium and native Tk, and support terminal description and headless
PNG export. The presentation carries a path-kernel identity separately
from durable state identity. This is closed filled line/cubic geometry;
general open-path strokes, quadratic path syntax, font shaping and
glyph parsing are not part of this implementation.

Reproduce:

~~~sh
npm run bootstrap:check
node --test test/native-path.test.mjs
node scripts/benchmark-native-path.mjs 24
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

Independent scanline calculations matched 60 randomized compound
geometries under both fill rules, including overlap and self-intersection.
Tests verify 40 incremental changes against full frame replay, coincident
and reversed edges, holes, single-layer opacity, typed bindings,
segment reuse, preview isolation, resize during motion and the desktop
protocol. The DE3 selected regression suite passed 101 tests; Chromium
passed 48 scenarios and native Tk passed 42 scenarios.

A 512-by-512 test of one compound path with 64 disconnected contours
and 256 retained move/line/cubic elements alternated one cubic control
pair update 24 times. Each update rebuilt one element and reused 255.
Full invalidation processed 6,291,456 pixels; contour-local invalidation
processed 24,576. Every full RGBA framebuffer matched byte-for-byte.
Median update-plus-flush times were 50.515397 ms and 1.2937745 ms
(39.04 times). Both runs use the same renderer and retained segment
projection. This is a scoped invalidation comparison, excluding
frame comparison copies, IPC and display blits.

### Free visual composition

A compose node retains ordinary semantic children, including values,
actions, text, groups and arbitrary vector/raster scenes. Its optional
arrange blocks supply affine equalities and non-strict inequality obligations over named anchors. Each block
declares a minimum measured width. Higher applicable widths take
precedence; an infeasible block can fall through to another explicitly
authored arrangement. No block is necessary for the default composition.
A child may specify a layer independently of its reading order; bare tone
removes the ordinary card treatment. These are composable geometry and
presentation properties, not a catalog of application designs.

The compiler expands left, right, width and center into horizontal
edge variables, and top, bottom, height and middle into vertical edges.
The shared frame.width is a measured external value. The vertical phase
can also reference resolved horizontal edges and each child's natural
height at its assigned width. Existing typed expression syntax supplies
integer coefficients and equality; rational solutions result from exact
algebra, without introducing floating-point expression semantics. The
current calculus is two-phase: it solves affine equalities and checks
non-strict affine inequalities on completed plans, rather than solving a
general linear program or nonlinear joint cross-axis optimization.

The solver performs symbolic elimination using exact integer row
combinations and gcd normalization, reusing the generated GS
linear_combination arithmetic. Redundant equations are eliminated.
Unspecified dimensions are completed by deterministic independent
preferences (frame edges, natural heights, and successive placement).
These preferences do not override hard equalities and are not a claim
of aesthetic optimality. After elimination, the compiler independently
substitutes the solved expressions into every original hard equation.
A nonzero constant residual is an inconsistency; a parameter-dependent
residual becomes an explicit applicability condition. A runtime plan
contains only rational affine formulas and those conditions, not an
interactive symbolic solver. Formulas are exact up to the final common
edge rounding, which avoids separate width-rounding gaps.

The browser and native Tk evaluate the same compiled plans, measure
actual content heights and retain the existing interactive occurrences.
Measured infeasibility is reported, with ordinary sequential rendering
of the same objects as diagnostic recovery when no authored arrangement
fits. This does not silently claim that the requested arrangement was
satisfied. Layout and intrinsic measurement are separate from business
state and action bindings. Browser invocation checks the originating
mounted, visible occurrence before submitting the existing revision-bound
operation. Layout changes do not mutate durable state. The current
combined application contract still includes presentation identity; the
separation of live presentation and operation compatibility revisions is
further work.

The Ledger Flow example has identical state and projection hashes to
the classic ledger. It uses a free layered transfer diagram and an
asymmetric action area on wider displays, with a different arrangement
on narrow displays. Actual browser and native Tk tests exercise preview,
transfer, freeze, unfreeze, conditional visibility and retained draft
input during resize; the browser also checks retained focus and hidden
action rejection. Both designs independently produce the same expected
business-state trace and reopen the same durable store. Native toolkit
text, transparent layering and paint details can differ; the demonstrated
parity is semantic task behavior and evaluation of the same layout plan,
not pixel-identical output across toolkits. The DE3 run passed 109
selected regression tests, 51 Chromium scenarios and 45 native Tk
scenarios. The JS and Python plan evaluators agreed on 70 measured
environments.

Reproduce:

~~~sh
node --test test/native-visual-composition.test.mjs
node scripts/benchmark-native-visual-composition.mjs 24 60
node integration/native-app/browser.mjs
xvfb-run -a node integration/native-app/desktop.mjs
~~~

A 24-occurrence, 72-equation experiment with 60 measured widths
compared recompiling the same affine constraints at every measurement
to reusing one compiled plan. Median times were 1.5488665 ms and
0.1402425 ms (11.04 times), with identical integer placements and
diagnostics. This is an isolated symbolic-solve amortization comparison
with synthetic intrinsic measurements; it excludes real content
measurement, drawing, IPC and model authoring. It is not an end-to-end
speed or token-savings claim.

### Weighted visual synthesis

Each arrange block can include named, positive-weight preference bundles.
A bundle contains one relation or a block of arbitrary supported affine
equalities and inequalities; selecting it selects every relation in it.
All unweighted relations remain required. This gives agents an open
composition vocabulary rather than predefined arrangement templates.
The two-phase equality solver completes the remaining degrees of freedom
with the existing defaults. Inequalities test those completions, and can
make an otherwise valid completion inapplicable. They do not yet drive
continuous optimization of free variables.

A deterministic heap enumerates preference subsets in descending exact
integer weight. The two-child excluded-weight enumeration assigns each
subset a unique predecessor, without first generating the power set.
Compilation checks every selected relation; contradictory completions
are discarded. Exact affine horizontal conditions and geometry bounds
yield an inclusive feasible interval of integer viewport widths.
Impossible intervals are eliminated. Vertical constraints are checked
against the target's actual measured content. Geometrically equivalent
completed plans are deduplicated while retaining the highest-ranked
candidate's provenance. An axis solve is cached by the relevant selected
bundles, and identical serialized axis plans are shared within the
arrangement. The base plan is independently compiled and remains
available for diagnostics and recovery. The default search budget is 32
nonempty subsets, adjustable by search N; the synthesis record states
whether all subsets were examined. Incomplete search does not claim
global optimality.

At execution, the target selects the highest-ranked feasible retained
completion for the applicable arrangement width, skipping incompatible
intervals before measuring. Consecutive candidates with identical
intrinsic-width and visibility vectors reuse the last measurement; a
different width vector is measured again so the real native layout stays
consistent with the final selected candidate. Selection is deterministic
and does not rerun symbolic search or a model during resize. The original
semantic action occurrences remain mounted. Preference weights describe
authorial choices, not an aesthetic score or a proof of all usability
properties.

The native-ledger-synthesis.gs example uses one arrange 0 block and
three preferences: panorama (weight 12), paired (6), controls (4).
All seven nonempty subsets are examined, three are contradictory or
horizontally infeasible, and four distinct candidate plans remain in
addition to the base. For the reference measurements the selected
compositions change from base to paired at width 292, to controls+paired
at 432, and to panorama at 583. The intervals are inferred rather than
specified viewport breakpoints. The real Chromium and Tk tests exercise
all four effective arrangements, preserve draft input and action identity,
and execute the same ledger state transitions. The browser also checks
focus preservation. Exact width tests cover 521 widths; JS and Python
selection agree for 108 additional width/content/visibility combinations.
An independent exhaustive test checks 31 subsets of five preferences and
a bounded partial search; its independent horizontal bundles reuse the
single vertical base plan.

The DE3 run passed 113 selected regression tests, 54 Chromium scenarios
and 48 native Tk scenarios. The benchmark command above additionally
measures the ledger synthesis with 60 varying widths and synthetic
intrinsic heights. Repeating compilation and preference search took
1.7669395 ms median, versus 0.0357735 ms for evaluating the existing
plans (49.39 times). All selected preferences, placements and diagnostics
matched exactly. The measurement excludes actual widget measurement,
paint, IPC and model authoring. The example has distinct axes and the
factored representation is 22,987 serialized bytes versus 22,901 bytes
with inline candidate axes; sharing is useful where axes actually repeat,
not a universal storage reduction.

### Rendered visual evidence

A review experiment uses the original GS source, one composition identity
and explicit cases of state, viewport, density and theme. The review
planner enumerates every retained completion (including each base
arrangement) and constructs an isolated model with its selected preference
relations required. It verifies the exact compiled axes, domain model
identity, projection graph and semantic presentation identity outside
the target composition before accepting the trial. This makes a candidate
independently executable without introducing a production override
endpoint or changing the original source.

The reviewer launches the ordinary local HTTP application with a fresh
in-memory store and the real Chromium renderer. The same managed
Chromium driver is used by the existing browser integration suite.
Expected semantic occurrences, labels, values, ancestor visibility,
operation identities and parameter controls are derived independently
from the application contract and an exact initial snapshot. Observation
reads mounted DOM geometry and text ranges, compares occurrence and
value identities, checks horizontal overflow and containment in assigned
slots, and samples actual browser hit testing. Text samples use their
range centers; controls use the center and four inset points after
vertical scrolling into view. The checker records clipping, missing
text, blocked hit samples, focusability metadata and semantic control
mismatches as localized findings. Deliberate graphical layering is not
itself a defect. Stable geometry, labels, values and input state before
and after observation are checked, with the initial scroll position
restored. Each trial also checks that its durable state and revision
did not change.

A report retains the original model and presentation identities, exact
candidate plan and isolated contract identities, state fingerprint,
browser and environment, identities of fetched renderer assets, raw
observations, findings, and the SHA-256 and dimensions of a real viewport
PNG capture. Screenshot bytes are discarded by default; an explicit
image sink or command option can retain them for a model's visual
analysis. The report distinguishes the first mathematically applicable
isolated candidate from the highest-ranked candidate passing these
observed checks, or reports no observed recommendation. This is evidence
for an agent's next localized edit, not a silent modification to the
deployed presentation.

Reproduce:

~~~sh
node --test test/native-visual-review.test.mjs
node integration/native-app/visual-review.mjs
printf '%s\n' '[{"id":"wide","width":1280,"height":900,"state":{"balance":"120000","savings":"80000","frozen":false}}]' |
  node scripts/review-native-visual.mjs examples/native-ledger-synthesis.gs - flow
~~~

The cases input is an array with id, width, height, state, optional
density (default 1) and theme (light or dark, default light). The command
writes a JSON report to stdout; --images directory optionally retains
screenshots with per-case indexed filenames. Each review creates and
cleans its own browser profile, uses loopback-only application listeners
and discards its in-memory state. This experiment needs Chromium, as
does the existing real browser integration.

The DE3 real-rendering experiment evaluated 28 trials across seven
cases. The ledger uses five retained completions across five
environments, including a density-2 dark viewport and a frozen account
with a 51-digit total. All 25 trial states remained unchanged. The
observed recommendations for wide, medium, narrow and small viewports
were respectively panorama, controls+paired, paired and base; the
frozen long-value case also selected paired with the transfer action
hidden and all three expected remaining controls accessible to the
sampled probes. Eleven ledger trials were unresolved at their tested
viewport; fourteen passed the observed checks. A separate
mathematically feasible overlap witness had three of six controls
obscured, with five obscured text samples; the reviewer recommended
the base alternative instead. An overflowing long-text witness
produced two findings and no recommendation.

These checks are sampled browser observations, not proofs that every
pixel, gesture, screen-reader interaction or visual design is correct.
They do not evaluate beauty, color contrast conformance or actual
keyboard traversal exhaustively. The review currently examines a
single selected composition at a time on Chromium. The visual compiler
does not yet synthesize artistic programs from prose, optimize arbitrary
continuous constraints, project dynamic keyed collections, or implement
a general interaction calculus. The report provides concrete evidence
for model-driven design generation and revision.

### Counterexample-guided visual revision

A revision experiment uses the ordinary renderer's automatically selected
composition, rather than substituting an isolated candidate at runtime.
The review records both the selected arrangement and preference subset.
Selected-mode reviews avoid constructing independent alternative models;
each case executes the original model with its real selection algorithm.
The same Chromium session can be reused for successive experiments.

The semantic editing API describes the parsed source identity, compiled
presentation identity, arrangement widths, required relations and hashed
preference bundles. A proposal addresses the composition, arrangement
and bundle by identity; it carries the expected source, presentation and
bundle fingerprints. An edit may add, replace or remove a bundle, and
may express any supported affine relations and weight. Multiple edits
are compiled atomically in a separate typed model. The compiled state
identity, projection graph, presentation semantics outside the targeted
composition and original required relations are compared independently.
The result records the source and presentation identities and counts
retained, added and removed relations, without editing the original
source or deployed application.

For an observed collision, the automatic generator maps obstructed
occurrences and blockers to direct children of the composition, then
locates alignment equalities in selected preference bundles. It proposes
separation along the orthogonal axis while retaining the alignment, or
replaces the alignment with ordered separation. Both child orders are
considered. These are local algebraic transformations over existing
anchors, not application templates. Other relations and preference
weights remain intact. The round reports attempted, rejected and
budget-truncated hypotheses; explicit agent proposals can introduce
different relationships beyond those automatic transformations.
Compiled-equivalent revisions are not treated as improvements.

The round renders the baseline and proposed revisions on the same cases,
using fresh in-memory stores. Comparisons bind to the original and
revised source and presentation identities, renderer assets, browser
environment, viewport, theme, density, revision and state fingerprint.
Localized findings are compared as multisets per case: removing a defect
in one environment cannot compensate for a newly observed defect in
another. The current ranking favors clean cases and removed findings,
then preservation of original relations, actual use of the edited
preferences, and smaller edits. It returns the recommended typed model
and the complete evidence for the alternatives, or no recommendation.
This is a measured local design improvement, not a proof of usability
or an aesthetic judgment.

Reproduce:

~~~sh
node --test test/native-visual-revision.test.mjs
node integration/native-app/visual-revision.mjs
printf '%s\n' '[{"id":"wide","width":1280,"height":900,"state":{"count":"0"}},{"id":"narrow","width":390,"height":850,"state":{"count":"0"}}]' |
  node scripts/revise-native-visual.mjs examples/native-visual-repair.gs - lab
~~~

The optional --proposals JSON file contains an array of
gs-code/native-visual-proposal-v1 objects. Use
describeNativeVisualRevision from src/native-visual-revision.mjs to obtain
the current identities and typed bundles. Each proposal has compositionId,
baseSourceHash, basePresentationHash and edits; each edit has minWidth,
id, expectedHash (null for an addition) and replacement (a bundle
containing id, weight and relations, or null for removal). The script
returns its recommendation and recommendedModel in the JSON report.
The typed model is accepted by the existing GS application compiler.
The API also exposes applyNativeVisualProposal for a single semantic
revision. Screenshot bytes and temporary browser profiles are discarded
by default.

The DE3 integration evaluated 21 actual renders: a baseline and six
proposed revisions in three environments. The baseline had eight
findings at each of two widths and no findings at the narrow width.
Four automatically generated local repairs and an explicit agent
proposal with a novel 2:3 width relation removed all 16 findings, without
new findings in the three cases. A deliberately defective high-weight
agent proposal introduced eight new findings and was not recommended.
The chosen 2:3 composition preserved all three original preference
relations and added four. At the narrower widths its original width
obligations cause the normal synthesis algorithm to choose the base
arrangement. All isolated review states remained unchanged.
A separate browser task on the recommended model used actual mouse
and keyboard events: draft input and focus survived both resize
transitions, preview retained revision zero, increment produced 17
and reset produced 4 at revision two.

Automatic discovery currently concerns collisions traceable to a
selected alignment relation. An agent can supply arbitrary supported
preference edits; other classes of automatic revision and model-based
artistic exploration remain research directions.

### Portable visual knowledge

The same collision-site discovery feeds both local synthesis and
knowledge retrieval. Sites retain the two direct occurrences in source
declaration order, their kinds, the arrangement's spacing and the
selected alignment equality. A successful single-bundle revision can
learn the actual multiset of removed and added relations, with the two
occurrence identities replaced by abstract roles and equality operands
normalized. Other anchor identities do not enter that recipe; frame
width and exact authored geometric constants remain available. The
original required relations, preference weight, application state,
operations and semantic bindings remain those of the new target.

The learned recipe is a content-addressed transformation hypothesis,
not a proof of universal visual correctness. Its family key indexes
the normalized alignment, occurrence kinds and gap. Reuse reconstructs
the addressed edit against the current source and compiles it again.
Only a donor whose edited preference was active in a case with an
observed improvement contributes positive guidance. The current
renderer still runs all supplied review cases, and the actual
instantiated delta and comparison are checked before recording another
receipt. If a donor does not solve the current cases, has contradictory
prior results, removes authored relations, or only obtains a clean
fallback without an active repaired case, the ordinary local search
continues. Explicit agent proposals and the explore option also
continue the bounded search rather than treating prior experience as
an aesthetic optimum.

The implementation uses the existing native journal with a local
visual-knowledge domain under the shared per-user evolution directory,
analogous to the private execution evidence domain. It stores normalized
recipes and compact receipt references and metrics; it does not retain
application sources, labels, raw state, screenshots or whole review
reports. CAS updates refresh other open readers. Duplicate results for
the same source/environment/case-set subject reuse an existing receipt;
a different result for that subject replaces its latest observation.
Positive and contradictory results from different subjects remain
visible to ranking. This is empirical guidance, not a count of
independent mathematical proofs. The native journal provides physical
packing. Forgetting a recipe materializes a retained snapshot and
retires the obsolete prefix through the existing crash-recoverable
journal mechanism. Fresh evidence can establish a recipe again.

The command in the revision section now opens this local knowledge
domain by default. --knowledge directory selects an evolution root;
--no-knowledge provides an independent cold comparison; --explore
evaluates the bounded alternatives even after a validated learned
repair. Library callers of runNativeVisualRevision can inject a
knowledge store. The report includes attempted learned proposals,
budget truncation, independently rendered trials, whether the ordinary
repair search was avoided, and stored or reused receipt identities.
openNativeVisualKnowledge in src/native-visual-knowledge.mjs exposes
describe, lookup, record and forget. It can be used with the same
directory by multiple local processes.

Reproduce the transfer and lifecycle checks:

~~~sh
node --test test/native-visual-knowledge.test.mjs
node integration/native-app/visual-knowledge.mjs
~~~

The transfer experiment learns an agent-authored 2:3 relation from the
counter example, reopens the journal and applies that relation to an
independently authored warehouse model with different operations,
occurrence names, reversed alignment operands and an additional
target-specific width obligation. The learned proposal preserves all
four original preference relations. Both cold and learned revision
rounds remove the observed defects in the two tested environments.
The cold round generates four alternatives and renders ten trials
including baselines; the learned round renders four trials including
baselines, with one freshly validated learned alternative and no
ordinary candidate generation (60 percent fewer renders). Actual wide
occurrence widths are 441 and 661 logical pixels, consistent with the
learned ratio after rounding. At width 900 the learned arrangement
does not meet its target's original minimum widths. The round resumes
ordinary search and recommends a different repair. The example's
two recipes and four receipts occupy 7,145 logical stored bytes
(including journal metadata; 20,480 allocated bytes) before its
temporary directory is removed. These counts describe the reference
experiment, not a bound on store growth or a universal latency gain.
The current transfer scope is two-role affine preference deltas around
observed alignment conflicts; broader semantic and artistic learning
remains an experimental direction.

### Dynamic keyed presentation

Native state and projection now admit the existing native integer
sequence type (ints), represented in the application wire contract
as decimal-string arrays. State transitions, projection invalidation,
journal recovery and client replicas share value equality instead of
using host array identity. This preserves exact large integers and
avoids changed-field and view updates when sequence contents are equal.
The native journal and SQLite retain the same canonical state values.

A repeat declaration binds an integer sequence from state or a view
and owns a compiled visual subtree. Its semantics are keyed membership:
the first appearance of each distinct key determines its position,
while the original sequence retains its multiplicity in domain state.
The lexical item.key binding is available in the repeated subtree's
value displays and vector coordinate bindings. An action can bind an
integer operation parameter to item.key; the parameter is not exposed
as an editable field. The business operation and its preconditions
remain the ordinary domain operation, not renderer-owned behavior.

Occurrence identity combines the globally unique template node identity
and exact key using a separator outside the declaration identifier
grammar. The compiler preserves local composition anchor names, so
specialized occurrences share the same mathematical layout plan.
The keyed reconciler computes membership changes and a longest
increasing subsequence of old positions among retained keys. It
constructs only added subtrees and removes only retired subtrees;
retained occurrences outside the subsequence are repositioned in the
browser, minimizing retained DOM moves. A removed and later reinserted
key has a new mounted lifetime. Old disconnected forms do not act on
the new instance. Shared binding updates address retained instances;
new instances receive the current replica values when mounted.

The native renderer protocol transmits materialized added instances,
removed keys and order changes, alongside ordinary binding updates.
Tk preserves existing widgets, input variables and raster scenes,
releases retired slot and scene resources, and configures the new
widgets using the current theme. Terminal uses the same occurrence
projection and bound operation arguments. Rendered visual review
expands expected occurrences from the actual typed snapshot.

Reproduce:

~~~sh
node --test test/native-keyed-presentation.test.mjs
xvfb-run -a node integration/native-app/keyed.mjs
~~~

The executable native-keyed-app example exercises arbitrary composed
item subtrees, key-driven gradient geometry, shared values, selected
entity actions and dynamic membership. Tests cover exact keys above
the JavaScript safe-integer range, duplicate membership, negative
keys, no-op writes, preview isolation, persistent reopening, reorder,
insertion, removal, fresh occurrence lifetimes and empty collections.
The browser test observes retained focus, selection range, draft
input and canvas identity; native Tk observes retained widget variables
and raster scene identity. An independent small-sequence oracle checks
the reconciliation plan across 250 generated cases. In a 10,000-key
rotation plus insertion, the planner retains all 10,000 existing
occurrences and produces one move and one insertion. This is an
operation-count result, not an end-to-end rendering-speed comparison.

This slice supports one keyed collection scope with arbitrary
non-collection child composition and exact integer identities. Nested
collections and general structured record keys remain further
development. Native sequence changes can use compact exact edits in
the native journal and negotiated application deltas; native Tk may
update multiple retained grid positions
on reorder. The browser's minimum-move guarantee concerns DOM
occurrences, not all renderer work. Platform validation here is real
Chromium and Linux Tk; Windows and mobile native targets have not
been independently exercised.

### Virtualized keyed presentation

A repeat may declare viewport height and an optional initial estimated
item height (for example, viewport 480 estimate 220). Its logical
membership index does not instantiate the repeated subtree. The
demand projection shares the existing keyed reconciliation and
materializes only the requested ordinal interval.

The browser measures natural row heights, stores sparse corrections
to the estimated prefix sums, and seeks through a Fenwick index.
Measurements are bounded by an implementation cache and cleared on
width changes. A scroll anchor preserves the logical key and position
during measurement and membership changes. Physical scroll segments
are rebased around the current logical coordinate, normally within
1,048,576 pixels, with explicit ordinal seeking for distant positions.
Overscan provides surrounding occurrences. Exiting demand releases
widget and graphic resources; non-default form input and selection
are retained as small per-key drafts. Domain deletion also retires
such drafts. Mounted occurrence lifetimes remain distinct after
eviction and reinsertion. Unmounted instances do not receive global
binding updates; they read the current snapshot when mounted.

The local application session uses ordinal windows derived from the
declared geometry. A revision-bound collection-window renderer
request changes demand without a domain transaction. It transmits
only added instances, current order, retired membership identities
and window metadata; native Tk provides previous, next and ordinal
navigation. Terminal uses the same demand API. The browser currently
receives the complete logical sequence, while the local renderer
does not need that sequence when it is used only for virtual
membership. Review expectations independently compare mounted
membership to the typed snapshot. Samples outside the scroll region
are reported as deferred, not tested for visual hit reachability.
Revision comparison requires matching sampled scope.

Reproduce:

~~~sh
node --test test/native-viewport.test.mjs
xvfb-run -a node integration/native-app/viewport.mjs
~~~

The million-key demand test materializes ten final occurrences without
constructing the preceding 999,990. The Chromium experiment exercises
100,000 logical items, retaining two or three mounted instances in
the reported sampled states, including far seeking and a logical
offset of roughly 23.2 million pixels. The Tk experiment uses 10,000
logical keys and three mounted instances. Tests exercise measured
offsets against an independent prefix-sum oracle, draft restoration,
retirement, exact far-item operations, narrow viewport and sparse
mounted updates. These results measure materialization, not total
resident memory: the full membership index and domain arrays still
occupy space. Browser scrolling and native ordinal paging are
distinct target implementations.

### Compact sequence transitions

The existing exact integer sequence value has a common change codec
in src/native-sequence-delta.mjs. It derives a splice against the
original sequence using the common prefix and suffix. For equal-length
changes, it also considers separated runs of changed positions and
retains unchanged islands when the resulting encoding is smaller.
The planner chooses the compact encoding only when its estimated
JSON cost, including transport overhead, is smaller than the
appropriate full-value representation. Planning does not change
the semantics of the GS operation.

A patch contains the original length and ordered triples of
original ordinal, removal count and exact decimal-string insertions.
The decoder validates its entire structure, ranges and inserted
values before constructing the next sequence. Multiple edits refer
to the same original sequence. This preserves ordering, duplicates
and arbitrary-size integers without relying on host floating point.

The native runtime journal can retain a compact sequence change
instead of the complete before and after arrays. Recovery accepts
both historical full-value records and compact records, checks
the original revision and state fingerprint, reconstructs the exact
next state and checks its committed fingerprint. Unchanged canonical
integers do not need a decode/encode roundtrip during compact replay.
The public execution receipt remains compatible with full-value
state transitions.

An application contract with sequence-valued state or views
advertises sequenceDelta support. A client may request
response: "sequence-delta" for an apply with the exact base revision
and state fingerprint. The result has ordinary state and view
patches, optionally accompanied by delta.sequences.state and
delta.sequences.views. Derived views use the same codec directly
over their native integer values. The replica reconstructs and
validates every changed value before publishing any part of the
patch. The existing delta and full responses remain supported.
Browser and local presentation clients select the compact response
automatically when the contract advertises it.

Reproduce:

~~~sh
node --test test/native-sequence-delta.test.mjs
xvfb-run -a node integration/native-app/viewport.mjs
~~~

A real HTTP comparison appended one exact large integer to a
100,000-element state sequence and its derived sequence view. The
ordinary response body was 1,578,402 bytes and the compact response
735 bytes (about 2,147 times smaller); the resulting snapshots,
including fingerprints, were identical. In a separate native journal
experiment with 10,000 original keys, the changed-field payload was
107 bytes instead of the full receipt's 137,858 bytes. Those are
payload measurements, not a measurement of entire database size or
universal execution speed. A browser integration also exercised a
real compact append and ordinal seeking to the inserted item.
The tests cover malformed edits, sparse positional changes, duplicate
### Persistent sequence values

The existing ints type has an internal immutable sequence storage
representation for large state and projection values. A balanced
binary tree contains leaf blocks of at most 128 integer cells.
The initial selection threshold is 1,024 elements; ordinary small
arrays avoid tree overhead. The host interpreter's admitted state
and projection paths can reuse this representation while the
standalone generated module ABI and ordinary flat interpreter
entry points retain their existing array interfaces.

Indexed reads descend by subtree length. A point update copies one
leaf and the ancestor path; an unchanged or out-of-range update
returns the same value. Concatenation joins balanced trees and can
coalesce adjacent small leaf blocks. Old roots retain their exact
values and share unchanged immutable nodes. Physical tree shape is
not part of the program or state identity.

The exact equality and compact sequence planner descend through
corresponding nodes, skipping reference-identical subtrees. Different
tree shapes still compare by their exact ordered values, including
duplicates and arbitrary-size integers. No probabilistic fingerprint
is used to substitute for equality. Canonical external encoding
materializes decimal-string arrays when needed and caches encoded
leaves through weak references. Private provenance allows the
admission boundary to reuse a known immutable typed value when
receiving its canonical encoded array in the same process. Mutable
external input is always admitted independently. State hashes,
operation contracts, journal recovery and generated code formats
are unchanged.

Reproduce:

~~~sh
node --test test/native-persistent-sequence.test.mjs
node scripts/benchmark-native-persistent-sequence.mjs 100000 100 7
~~~

The experiment executes the same compiled GS point-update expression
over the same 100,000 values and 100-update trace with flat and
persistent values. Seven alternating timing rounds gave median
486.62 ms and 0.955 ms, respectively, excluding initial admission,
serialization and diagnostic traversal. All final values were
compared exactly. Retaining all 101 versions requires 10,100,000
flat array cells versus 109,767 unique persistent leaf cells, plus
the tree metadata (3,147 unique nodes including leaves). This is
an isolated execution and cell-count comparison, not a claim about
whole-process memory or end-to-end application latency. Tests check
balanced geometry, 1,500 concatenation/update operations against a
flat oracle, unequal tree shapes, identity and exact canonical
encoding, real state transitions, projection propagation, compact
deltas and generated module parity.

This representation is currently implemented in the reference host
runtime. SQLite fields, native journal logical fingerprints and
explicit flat API receipts still require complete logical values.
The journal and browser demand boundaries below avoid reading or
transferring complete snapshots for eligible range requests.

### Paged runtime snapshots

The native runtime journal retains its original logical record and
state fingerprints. For large integer sequences, genesis and
checkpoint publication can use a seekable physical representation
with independently compressed blocks of 1,024 values. The same
existing journal publication discipline decodes the candidate and
checks the entire logical record before publishing it. Small and
legacy records retain their ordinary format. A paged checkpoint
occupies its existing checkpoint file, not an additional database
or per-element file hierarchy.

The verified checkpoint receipt can include pageSnapshot: the
physical directory identity, logical record identity, head identity,
model, exact revision and state fingerprint. The directory lists
page offsets, lengths and exact content digests. The exported
readNativeStateCheckpointRange(directory, token, {field,start,count})
in src/native-state-journal.mjs reads the named generation and
verifies its directory identity and touched compressed pages. The
range preserves raw sequence order and multiplicity. A retired
checkpoint is not silently substituted with a newer generation.
A selective read verifies its authenticated directory against the
issued token and checks only the requested pages; it is not a new
cryptographic proof of the full flat logical state fingerprint.
Ordinary opening and recovery continue to verify the entire logical
snapshot and its committed state.

The runtime adapters also expose immutable residentSnapshot for
internal consumers. SQLite retains admitted state and its private
invariant evidence within the exact database version and header
identity. SQLite data_version invalidates the cache after another
connection commits, including same-revision direct field changes.
Transactions publish resident evidence only with their successful
commit; rollback restores the previous resident view. Public
snapshot and transaction receipts remain independent flat values.
Native journal recovery reconstructs compact edits with the existing
persistent typed splice and reuses unchanged blocks.

Reproduce with node --test test/native-state-pages.test.mjs.
In the 100,000-key example, the complete flat state is 788,928 bytes
and its actual paged checkpoint file is 192,349 bytes. Reading the
last five keys reads 13,306 bytes including the page directory and
decodes 672 cells of the final page. These are actual file sizes and
requested read counts, not total database storage or a claim that
ordinary full recovery is already sparse. Tests corrupt a touched
page, check legacy recovery, exact migration revisions, checkpoint
retirement, cross-handle commits and same-revision SQL mutation.

### Revision-bound application demand

POST /api/demand uses the application's exact contract identity.
An optional expectedRevision and expectedStateHash pair pins the
read to a single current state; a stale pair produces the existing
409 stale-state result. The request accepts raw sequence ranges
(binding, start, count), keyed collection windows (id, start,
count, optional key anchor and tracked keys), and an optional
presentation flag. Raw ranges retain duplicates and exact order.
Collection windows use the same first-occurrence distinct-key
semantics as repeat. The response identifies its model, contract,
revision and state fingerprint. Its windows include the total
membership count, a contiguous key interval and locations or
absence of the requested tracked keys. A presentation snapshot
includes only state/view bindings actually consumed by non-window
presentation slots, plus the demanded windows. A directly
displayed sequence still receives its whole value.

The server reads raw ranges directly from admitted immutable
sequence values, without serializing the complete value. A keyed
membership index is constructed when needed and shared among
current bindings referring to the same immutable sequence. The
index is not a second durable state and is released when its last
current demanded binding changes. General distinct-key ordering
still needs this full server-side index. The ordinary projection
engine may update semantic values without emitting unused wire
patches.

For a virtual presentation, the contract advertises presentationDemand
and the browser uses it automatically. The same virtual viewport
geometry now works with sparse ordinal windows and bounded measured
height corrections. A distant scroll or seek obtains a revision-bound
window, without loading intervening keys. Explicit ordinal navigation
retains its logical target through asynchronous window arrival and
row measurement. The browser keeps the previous compact draft
semantics and uses tracked-key locations to retire deleted drafts
and preserve a surviving anchor across revision changes. Superseded
window responses are ignored; a stale read reports the existing
refresh condition. During a state request, new window materialization
is deferred so the submitted tracked keys cover all mounted lifetimes.

An apply or preview may negotiate response: "presentation" with
collection window requests and an exact base revision/fingerprint.
Successful apply returns the sparse presentation snapshot of its
committed revision. Preview returns the actual outcome and only
relevant full values, with changed sequence lengths for omitted
state fields. Old full, delta and sequence-delta responses remain
available. The browser's demand=full fragment option retains the
original full-replica path for comparative experiments.

Reproduce:

~~~sh
node --test test/native-application-demand.test.mjs
xvfb-run -a node integration/native-app/viewport.mjs --remote
xvfb-run -a node integration/native-app/viewport.mjs
~~~

The same actual Chromium task trace over 100,000 keys transferred
1,578,135 bytes of initial state/view data in full-replica mode and
543 bytes in demand mode (about 2,906 times smaller), excluding
contract and code downloads. Initially the demand client held
16 keys and two mounted graphic instances. Subsequent seeks and
scrolls held 10 to 16 keys and two or three mounted instances in
the reported states. The tested compact append response was 1,020
bytes in demand mode versus 671 bytes in the existing compact
full-replica mode: the demand response additionally supplies its
current window and presentation values. Three consecutive remote
runs after the seek correction and a full-mode/native Tk run
passed the task trace. Tests also cover duplicate memberships,
raw ranges, huge exact keys, two application handles, invalid
requests before mutation, preview isolation and sparse geometry.
The ordinary transactional server still opens complete logical state;
explicit flat snapshots and SQLite persistence retain their existing
ABI. A trusted checkpoint can supply the cold demand path below.
Native Tk and terminal already bound mounted demand, but continue to
use the local full logical state session.

### Cold checkpoint execution

An issued checkpoint descriptor identifies an immutable generation.
The existing page reader now supports one opened generation with a
bounded page cache, shared across requests. A paged integer sequence
can be represented in the existing persistent tree by lazily
expanded geometry and leaf reads. A point lookup expands its path;
a point edit, splice or concatenation uses the same persistent
operations as an admitted in-memory sequence. Exact values, ordering
and the external flat ABI are unchanged. The page cache bounds the
retained page payload rather than all possible query result or tree
metadata memory. A whole-sequence request can still evaluate and
materialize the whole value.

The compiler-owned projection graph also has a demand reader using
the ordinary expression evaluator and lazy control flow. Requested
views recursively admit only the actual state/view operands read,
memoizing their values for this immutable generation. A length
operation does not require decoding a leaf. Point reads and selected
ranges of derived edited sequences may touch just their source
pages. This is not another language or a separate semantic engine.

Create and query a checkpoint using the existing CLI:

~~~sh
node src/cli.mjs native-app-checkpoint model.gs state-directory
node src/cli.mjs native-app-checkpoint-query model.gs state-directory request.json
node src/cli.mjs native-app-serve model.gs state-directory 8080 --checkpoint-token checkpoint.json
~~~

The query request contains the previously issued pageSnapshot
descriptor as token, optional bindings (state.name or view.name),
and ranges ({binding,start,count}). The command returns exact
selected values and ranges, the pinned state and checkpoint
identities, and page/read/evaluation metrics. Library callers may
use openNativeCheckpointQuery for repeated reads or
queryNativeCheckpoint for one request. An opened reader retains
its descriptor and file handle through normal checkpoint retirement;
opening a retired generation anew does not switch to a later one.
Selective reads verify the directory against the previously issued
token and every touched page. They do not prove anew the full
history, invariant evidence or flat state fingerprint.

New paged snapshots record strict ascending or descending order
when the actual values establish it. Publication's full decode
checks that evidence, including each page's exact first and last
keys. The verified directory then supports direct ordinal windows
and binary search of page boundaries for tracked keys, without
building a complete distinct-key map. A key within a page may
require reading that page. Unordered or duplicate-containing
sequences use the existing exact first-occurrence membership
algorithm. Older checkpoints without ordering or page-boundary
metadata remain readable.

The application server may start with a trusted startupCheckpoint
(the CLI accepts the issued descriptor or its containing checkpoint
receipt). Existing /api/demand reads then use the same application
demand planner over the pinned lazy graph while the append-only
journal has no successor. The contiguous commit inventory is checked
at admission; subsequent reads check the current anchor and next
slot. On a subsequent commit, or on the first ordinary transaction
or full snapshot request, the server opens the ordinary validated
resident state. A stale revision request still receives the usual
conflict. Historical reads remain explicit; the server does not
silently serve a retired snapshot as the current state.

Reproduce with node --test test/native-checkpoint-query.test.mjs.
In a two-sequence, 200,000-cell example the length view decoded no
pages; a selected conditional view and derived edit/append range
decoded just 672 cells in one page, reading 31,067 bytes including
the ordered directory (390,941-byte checkpoint). The real HTTP
startup experiment returned a 696-byte initial presentation using
two pages. Including subsequent far windows, tracked keys and a
derived range, it read four pages, decoding 3,392 cells. A version
without page-boundary search read 29 pages in that trace. These
measurements describe the tested data, not general page-count
bounds. The tests include exact output parity, repeated demand,
ascending/descending keys, unordered duplicates, corruption,
retirement, stale concurrent updates and transition to ordinary
transactional execution. The current implementation is in the
reference runtime. The separate tree identity mode below extends
lazy evaluation to durable mutation without changing old journals.

### Durable tree state

The existing integer-sequence type can be persisted using the
opt-in tree backend. The logical identity scheme is
gs-code/native-state-tree-v1, separate from the legacy SHA-256
of a complete flat state serialization. A canonical root directory
binds the model and each field's exact value or sequence reference.
Integer sequences have fixed ordinal leaves of at most 1,024
values and a canonical radix-32 directory. Its layout is a function
of the ordered values and length, independent of the interpreter's
AVL topology, edit history, and physical locations. Other native
field types retain their exact canonical inline representation.

A sequence reference binds its content hash, length, and derived
first/last and strict-order metadata. Branches commit to their
child references. The existing immutable file publication primitive
publishes content-addressed nodes in state-blocks; repeated content
is reused. The existing append-only native journal commits the
small root directory with its exact base fingerprint and revision.
All newly referenced nodes are durable before the atomic journal
publication point. Competing transactions retain ordinary optimistic
conflict semantics. This mode is not an alternative rule engine:
typed state admission, affected invariants, simultaneous assignments,
operation guards, proof evidence and ordered batches use the same
state transition evaluator as the original runtime. The typed
receipt is materialized only when a flat external value is requested.

Cold opening loads small committed root records, checks the model
and state identity, and establishes invariants using immutable
lazy sequence values. A leaf loader authenticates the addressed
node and exact geometry on access, with a bounded node cache.
Point updates and batches reuse unaffected canonical intervals
using exact shared-subtree comparisons, including disjoint changed
regions. Append/truncation can reuse aligned old intervals.
An arbitrary insertion/deletion shifts canonical fixed block
boundaries and can require rebuilding the affected suffix.
A full audit independently visits all reachable data and checks
invariants; partial reads are not represented as a full audit.

Strict order evidence is derived at publication and checked against
leaf values and branch boundaries during reads. Ordered unique
collections use the same reference directory for ordinal demand
and tracked-key search. Unordered and duplicate-containing
collections retain the exact first-occurrence membership fallback.
The application adapter uses the existing compiled lazy projection
reader, demand planner, state request validation and response
formats. It preserves the full, delta, sequence-delta and
presentation modes. For a presentation request it does not flatten
unconsumed state or view values. A revision with a changed state
root obtains a fresh demand projection; an unchanged root can
retain its computed values.

The existing flat and SQLite stores remain available. Examples:

~~~sh
node src/cli.mjs native-app-init model.gs tree-directory initial.json --state-backend tree
node src/cli.mjs native-app-serve model.gs tree-directory 8080 --state-backend tree
node src/cli.mjs native-app-checkpoint model.gs tree-directory --state-backend tree
node src/cli.mjs native-state-migrate state-model.gs legacy.sqlite tree-directory --state-backend tree
~~~

Library callers select backend:"tree" in openNativeStateStore or
stateBackend:"tree" in createNativeApplication. Explicit migration
to a separate destination preserves the exact values and revision
and reports both the legacy source fingerprint and the new tree
fingerprint. Existing stores are not converted implicitly.
The tree store exposes typedSnapshot, typed transaction receipts
and storageMetrics for internal consumers, ordinary flat snapshots
for explicit requests, and audit for complete reachable-data
validation.

Reproduce:

~~~sh
node --test test/native-state-tree.test.mjs
xvfb-run -a node integration/native-app/viewport.mjs --tree
~~~

In the 100,000-key experiment a cold open read zero sequence
nodes. A final-page point edit decoded 1,696 cells and rehashed
672 cells, publishing three nodes (6,384 logical file bytes)
and an 824-byte journal record in the ordered-directory format.
Two distant point edits rehashed two 1,024-cell leaves and
published five nodes. The independently rebuilt final value had
the same canonical root. Real HTTP cold demand and the ordered
point mutation used 585- and 1,297-byte response bodies in the
reported experiment, with 2,720 decoded cells and three new nodes.
The real Chromium trace over 100,000 keys initially transferred
590 bytes of presentation data and decoded 1,024 cells, with two
mounted items. Far seeking and a scalar operation decoded 1,696
cells cumulatively and wrote no sequence nodes. The full browser
task trace passed, including unordered membership changes.
These are actual logical file/payload sizes and cell counts, not
total filesystem allocation or universal latency claims.

New recursive typed state directories share the same durable block
mechanism. Records and choices can retain nested collections by
reference; generic typed sequence leaves commit to recursive value
descriptors. Older inline structural fields retain their existing
encoding and exact historical identity.

### Durable tree maintenance

The physical representation of a state block is independent of its
semantic hash. A seekable pack contains up to 64 independently
compressed and verified frames and a sorted content-hash directory.
Each original hash filename remains the direct lookup address through
a hard link to the packed inode. Staging, verification, atomic
replacement and directory synchronization retain the existing
immutable publication semantics. A partially replaced group can
resume from a surviving packed link without creating another copy.
Only a requested frame is decompressed during ordinary reads.
Physical packing never changes a model, revision, value or state hash.

The tree checkpoint runs maintenance after its durable publication.
Library callers can invoke maintain({pack,reclaim}) separately or
checkpoint({maintenance:false}) when only a checkpoint is needed.
Maintenance verifies the committed chain, root identities, checkpoint
agreement and the reachable typed block graph across every retained
revision. It removes only unreachable block names and abandoned
private staging files. Ordinary maintenance preserves all retained historical roots,
including typed values held by earlier live readers. Existing
journal packing also compacts sealed commit ranges.

On the local filesystem, publication and maintenance register unique
process intents before observing the other side. Multiple writers
still use the ordinary journal compare-and-swap. A collector proceeds
only in the absence of active writers and other collectors; a writer
that encounters maintenance receives a retryable revision conflict.
Readers of committed immutable values register their first observed revision; ordinary collection can coexist with them.
Crashed local owners can be reaped using process identity, including
boot and process start evidence on Linux; unconfirmed foreign owners
are not inferred dead from elapsed time. Publication does not trust
cached uncommitted objects after collection. Maintenance returns a
separate status and cannot retroactively change the outcome of a
durably published checkpoint.

Reproduce with:

~~~sh
node --test test/native-state-maintenance.test.mjs
~~~

For 100,000 integer keys and 35 committed records, the measured
block storage fell from 1,232,896 allocated bytes (109 physical
files) to 204,800 bytes (two physical files and 106 logical names).
Three unreachable blocks and an interrupted stage were reclaimed.
Journal allocation fell separately from 143,360 to 28,672 bytes.
A cold point read decoded 672 cells in three packed nodes. Tests
exercise interrupted pack replacement, damaged frames, retained old
readers, real concurrent process writers, crashed intents, and
republication of previously collected cached candidates.

Unordered integer collections can now use an exact distinctness
proof over disjoint closed ranges of strictly ordered subtrees and
runs in a small number of unordered leaves. The proof permits direct
ordinal windows and tracked-key search without building a global
first-occurrence map. An overlap or exhausted speculative proof
budget uses the ordinary exact first-occurrence algorithm instead.
For 100,000 keys with one out-of-order final key, the proof inspected
672 cells; the full cold demand decoded 1,696 cells in five nodes.
The duplicate-key fallback is also tested. No extra persistent
membership files are introduced.

### Incremental membership

When direct ordered lookup or the distinctness proof does not apply,
the durable tree demand planner can maintain exact first-occurrence
membership by immutable integer leaf occurrences. The first request
reads each distinct leaf body once. Each current binding owns or
shares its membership index; an exclusively owned index can advance
in place at a new immutable value identity. Identical bodies share
their local distinct key sequence even when the same leaf occurs
multiple times. An order-preserving retained subsequence identifies
which occurrences can remain untouched. Insertions, deletions and
moves update the occurrence relation only for the involved keys.
Each affected key selects its earliest remaining chunk; only affected
chunk ranks are rebuilt. Cumulative counts of active first
occurrences support ordinal windows and exact tracked-key positions.
The ordinary flat algorithm remains available when no canonical
durable leaf source is available.

The index is derived in memory, not a second durable state or a new
identity scheme. Its initial construction may still require a
complete scan for arbitrary unique leaf contents. A revision can
enumerate its directory metadata, and wide rearrangements or
duplicate relocation may affect many keys. Shared indexes are not
mutated while another binding retains the earlier value. The
optimized revision path is conditional on the actual immutable
block identities, not assumed from an operation's name.

The GS module src/selfhost/state-directory.gs owns the radix-32
directory stride for both legacy ordinal and content-anchored
layouts, the anchor decision policy, and the bounded binary-search
step used for membership ranks. Its five declared contracts are
proved by the existing verifier. The host still performs filesystem
I/O, fingerprinting, occurrence-map maintenance and search
iteration. The generated seed participates in normal bootstrap
reproduction. The complete incremental algorithm is tested against
a flat exact oracle rather than claimed to have a universal proof.

Reproduce with node --test test/native-chunk-membership.test.mjs.
In the real 100,000-element repeated unordered input, initial
membership construction loaded 30,831 cells from distinct leaf
bodies. A point change loaded one 745-cell body, affected 746 keys,
retained 145 chunk occurrences and rebuilt two chunk ranks. Four
hundred randomized block transformations verify exact windows and
positions, including repeated blocks, moves, duplicates and failed
body admission. These are membership-work counts, not measurements
of total runtime or total I/O.

### Physical frame reclamation and composed historical audit

Physical packing now distinguishes frames present in an inode from the
logical block names actually pointing to it. After unlinking unreachable
names, compaction groups the surviving ownership of each affected inode,
reuses its compressed frames, independently verifies the reconstructed
pack and atomically replaces the live names. An interrupted repacking can
leave overlapping physical frames; the next pass converges by actual
name ownership rather than copying all frames again. The economic guard
compares unique physical allocated bytes and stored bytes. A 24-frame
experiment retained three exact blocks and reduced allocation from
110,592 to 16,384 bytes. Reclamation-disabled mode preserves every
extant logical name. See test/native-state-pack-reclamation.test.mjs.

Content-anchor verification now composes a certificate for each
immutable directory from its children's terminal-boundary evidence.
Only the final child may end without an anchor. A cold history traversal
checks each distinct block once, including recursive typed values;
a memoized short terminal cannot be reused as an internal boundary.
On 21 roots of a 65,536-integer sequence, cold reads fell from 388 to
164 blocks, requested bytes from 1,724,974 to 765,017 and decoded
cells from 145,232 to 72,616. These are deterministic work counts,
not a claim of the same wall-clock speedup. See
test/native-state-audit.test.mjs.

### Reader-aware history retention

Explicit tree retention uses the existing journal checkpoint and
retirement protocol, without appending a mutation or changing the
current revision, model or state identity. The first retained
revision is calculated by the proved GS state_retention_floor
function in src/selfhost/state-directory.gs. A live handle registers
before opening the journal. Its journal cursor can advance as it
observes newer revisions, independently of older immutable values
still held by the handle. The pruner advances as far as the oldest
published cursor, the requested revision and the current head permit.
New readers and writers rendezvous with the pruner; established
readers continue reading. Dead local process intents are reaped
by process identity.

The retained suffix is validated before publishing its existing
materialized root as a retention checkpoint. Only then are retired
journal bodies and blocks unreachable from every surviving root
reclaimed. Genesis identity metadata and compact retired-slot
sentinels preserve the existing journal's identity and CAS protocol.
A later maintenance pass completes interrupted physical retirement;
a durable retention result is distinguishable from failed physical
maintenance. Ordinary maintenance does not advance the retention
floor. Maintenance also traces the live data roots published by
readers, including those absent from the retained journal suffix.
The root-aware implementation is required across processes before
using this retention mode: a floor-only collector does not know
about detached roots.

An immutable disk-root capability is shared by lazy loaders, derived
persistent subtrees and identity-based lookup closures. The hosted
runtime observes those capabilities through weak references rather
than holding old values strongly. Each reader atomically publishes
its cursor and the canonical descriptors of its live roots in its
existing intent marker; old decimal-only markers are interpreted
as conservative cursor pins. The previous marker protects old
roots and the retained journal suffix until the new marker is
published. Malformed established ownership defers collection.
Multiple synchronous changes coalesce into one marker update;
explicit maintenance flushes the caller's pending publication.
Cold recovery replays root identities before restoring the final
value, avoiding temporary ownership of unused genesis/checkpoints.
When a root capability becomes unreachable, hosted garbage
collection can remove it from the reader manifest without closing
the session. The next maintenance pass reclaims blocks reachable
from neither retained history nor live roots. Reclamation is at
immutable root granularity and may be delayed by garbage collection,
shared lazy sources or an idle reader's unadvanced journal cursor.

Library callers use store.prune(firstRetainedRevision); the CLI is
node src/cli.mjs native-state-prune model.gs directory revision.
In the 37-revision experiment a reader at revision 8 retained
revisions 8 through 36; after advancing the cursor and closing
that reader the floor advanced to 36.
Allocated state-block data decreased from 131,072 to 4,096 bytes,
excluding journal allocation. Tests cover cross-process readers,
crashed and pending pins, migrated revision coordinates, malformed
surviving blocks, and interruption after anchor publication. See
test/native-state-retention.test.mjs.
The separate cross-process test/native-state-reader-lifetime.test.mjs
keeps a derived sequence, nested collection and lookup closure alive
while ten journal revisions are retired. It retains 21 reader-only
blocks; releasing the objects leaves zero reader-only blocks with
the session still open. State-block allocation changes from 307,200
to 53,248 to 28,672 bytes (before retirement, live roots retained,
and after release). These are fixture measurements, not whole-project
storage savings. The test also covers malformed ownership and
coalesced marker publication across sixteen synchronous mutations.

### Explicit immutable ownership shared by memory and state

The existing storage lifetime module now also supports dynamic
acyclic immutable ownership. External leases and distinct incoming
edges use the same GS-proved count transition, storage_owner_step.
An iterative zero-count cascade retires only newly unreachable nodes,
and returns physical extents to the existing coalescing arena. This
does not traverse the remaining live graph. New nodes refer only to
already-live immutable dependencies; an identity cannot acquire a
different payload or dependency set. Repeated edges within one parent
do not create duplicate ownership.

Tree store leaseSnapshot() exposes an explicitly owned typed snapshot.
Identical revision/state identities share one restored value and page
cache, while distinct snapshots share root descriptors by content hash.
The snapshot node owns its root dependencies; closing its last lease
invalidates its disk-backed loaders, drops those ownership edges, and
publishes the remaining roots through the existing reader manifest.
Historical data then becomes reclaimable on maintenance without a host
GC cycle, an event-loop turn or closing the store. A cold synchronous
wire snapshot uses its existing journal pin and closes its temporary
reader immediately, without publishing extra ownership records.
Legacy unscoped typed values continue to use the hosted weak-root
adapter; native compiler lifetime insertion and a freestanding dynamic
graph implementation remain further development.

The ownership tests verify a shared diamond, complete physical extent
reuse, failed allocation atomicity, 750 seeded DAG nodes against an
independent reachability walk and iterative retirement of 20,001
linked nodes. The owned snapshot test retains one of eleven journal
revisions while keeping 13 reader-only blocks alive. After the last
explicit historical owner closes, zero reader-only blocks remain.
State-block allocation in that fixture changes from 155,648 to 28,672
to 16,384 bytes. See test/native-storage-ownership.test.mjs and
test/native-state-owned-snapshot.test.mjs.

Explicit flat reads, whole-value invariants, arbitrary edits and
initial unordered membership construction can still require full
materialization. Maintenance traces the retained history DAG.
A fully selfhosted persistent machine backend remains further
development.

keys, legacy records, concurrent readers, checkpoints and replica
atomicity. Initial snapshots and SQLite field persistence still use complete
arrays. Large admitted native state and projection sequences now
retain persistent internal values. Sparse initial retrieval and
more general multi-range insertion/deletion planning remain further
development.

## Compatibility

Keep existing source languages and build systems. Add adapters for Rust, Python, Go and others after validating the graph model and TypeScript baseline. Use canonical compiler/analysis APIs rather than regex parsing. Integrate runtime traces, SQL schema and migrations, API contracts, CSS/layout and browser observations as separate fact providers.
