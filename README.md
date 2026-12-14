# GS Code

**GlobalSystem Code** is a public, source-available research and engineering project for AI-native software development.

Official upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code). See the [original source and publication record](docs/ORIGIN.md) and [citation information](CITATION.cff).

The goal is to reduce unintended regressions: changing one part of a program should not silently break another. Rather than asking an AI to remember an entire repository or trust stale Markdown, GS Code aims to derive machine-readable semantics, dependencies and evidence from the actual code and its execution.

## Current status

GS Code combines an experimental semantic analysis engine with the GS Code language. The native compiler checks typed programs, verifies declared contracts and emits JavaScript. Equivalent total functions can share an implementation across programs. See [shared computations and static linking](docs/ARCHITECTURE.md#shared-computations-and-static-linking) for the comparison rules and a reproducible benchmark.

See the [generated implementation reference](docs/generated/index.md) for the current providers, capabilities, examples and known analysis gaps. See the [roadmap](docs/ROADMAP.md) for planned capabilities.

## Quick start

Requires Node.js 22+ and npm. The Python adapter also requires Python 3.

```sh
npm ci
npm test
node src/cli.mjs providers
npm run analyze -- examples/wallet/gs-code.json
npm run impact -- examples/wallet/gs-code.json ledger.ts
node src/cli.mjs context examples/wallet/gs-code.json ledger.ts
node src/cli.mjs flow examples/wallet/gs-code.json ledger.ts debit
npm run demo
node src/cli.mjs plan examples/contracts/wallet.json
npm run docs
```

### Native programs

```sh
npm run bootstrap:check
node src/cli.mjs native-check examples/native-wallet.gs --solver native
node src/cli.mjs native-optimization examples/native-wallet.gs src/selfhost/linear.gs
node src/cli.mjs native-emit-js examples/native-wallet.gs src/selfhost/linear.gs
```

The last command emits a JavaScript module with one entry table per input program. The other CLI reports use JSON. See `node src/cli.mjs --help` for the available commands and the generated reference for provider-specific details.

### A change in GS Code

An agent can state the difference from an existing result. Suppose `can_post` initially returns `confirmed`. A positive client bid below the quoted rate should also qualify. The agent can request a verified preview from `gs_native_repair` with these arguments.

```json
{"expectedRevision":0,"goals":["can_post=before.result||bid>0&&bid<offer"],"brief":true}
```

A forward-result goal such as `fee=>x>=100?x+5:before.result` additionally derives independent goals for transitive direct result forwarders, substituting their typed argument projections. The semantic repair engine searches for a shared implementation change while checking other behavior. Conflicting exact target values on an overlapping baseline domain are reported with a concrete witness before repair search.

The target applies to the original input domain. The [resulting GS function](examples/native-posting.gs) uses zero for a missing bid. It computes a decision without sending a message. The preview carries its own ID, which `gs_native_accept` takes with the same expected revision. The [task protocol](docs/ARCHITECTURE.md#independent-task-intent) describes the evidence and how to reproduce the comparison.

## Design and development

- [Architecture and evidence model](docs/ARCHITECTURE.md)
- [Roadmap and acceptance criteria](docs/ROADMAP.md)
- [Generated technical reference](docs/generated/index.md)
- [Product and ecosystem architecture](docs/PRODUCT.md)
- [Contributing](CONTRIBUTING.md)

The primary source of observed behavior is code and execution evidence; design intent is represented by explicit contracts. Documentation is a generated projection of observations, with prose reserved for design decisions and requirements that cannot be inferred safely.

## Licensing

Copyright (c) 2026 GlobalSystem. The current source is offered under the [PolyForm Perimeter License 1.0.1](LICENSE). The license permits commercial and noncommercial use, including use in internal development and development of noncompeting commercial software. It also permits modification and redistribution within its terms. Providing a product that competes with GS Code using the licensed software requires separate permission. Copies must preserve the required notices and license terms or their URL. The full license, not this summary, governs the grant.

For OEM, competitive redistribution or other licensing requests beyond the public grant, contact GlobalSystem through the [official upstream repository](https://github.com/STELS37/gs-code).

Historical releases retain their original terms: [v0.1.0](https://github.com/STELS37/gs-code/releases/tag/v0.1.0) was published under MIT, and [v0.2.0](https://github.com/STELS37/gs-code/releases/tag/v0.2.0) under PolyForm Noncommercial 1.0.0. The original publication record is preserved in [ORIGIN.md](docs/ORIGIN.md). Third-party dependencies retain their own licenses.
