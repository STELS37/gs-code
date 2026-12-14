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

## MCP for agents

Launch a second MCP server alongside the normal native editing server:

```sh
node src/mcp-stdio.mjs --evolution-store /tmp/gs-evolution --catalog evolution/catalog
```

The eight tools are `gs_evolution_find`, `gs_evolution_get`,
`gs_evolution_propose`, `gs_evolution_experiment`, `gs_evolution_verify`,
`gs_evolution_observe`, `gs_evolution_export`, `gs_evolution_import`.
Their schemas describe the exact inputs. Search the catalog before repeating an
experiment; when appropriate, create a hypothesis, run the existing semantic
checks, record observations, and prepare a contribution through the usual
authorized GitHub workflow.

## Exchange and community catalog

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

Observations do not execute attached reproduction commands. Sharing happens
through GitHub using the contributor's authorized workflow; no implicit external
submission or automatic merging of proposed changes is performed.

This first protocol is a working local/distributed-by-Git research graph, not a
hosted global service, natural-language semantic search engine or automatic
architecture optimizer. Its trust and measurement scope are intentionally
explicit so later extensions can build on the same immutable evidence identities.
