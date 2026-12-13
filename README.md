# GS Code

**GlobalSystem Code** is a public, source-available research and engineering project for AI-native software development.

Official upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code). See the [original source and publication record](docs/ORIGIN.md) and [citation information](CITATION.cff).

The goal is to reduce unintended regressions: changing one part of a program should not silently break another. Rather than asking an AI to remember an entire repository or trust stale Markdown, GS Code aims to derive machine-readable semantics, dependencies and evidence from the actual code and its execution.

## Current status

GS Code is an experimental semantic integrity engine. It is not a new programming language, a complete dependency analyzer or a proof of program correctness. See the [generated implementation reference](docs/generated/index.md) for the current providers, capabilities, examples and known analysis gaps. See the [roadmap](docs/ROADMAP.md) for planned capabilities.

## Quick start

Requires Node.js 22+ and npm. The Python adapter also requires Python 3.

```sh
npm ci
npm test
node src/cli.mjs providers
npm run analyze -- examples/wallet/gs-code.json
npm run impact -- examples/wallet/gs-code.json ledger.ts
node src/cli.mjs context examples/wallet/gs-code.json ledger.ts
npm run demo
npm run docs
```

The CLI emits JSON. See `node src/cli.mjs --help` for the available commands and the generated reference for provider-specific details.

## Design and development

- [Architecture and evidence model](docs/ARCHITECTURE.md)
- [Roadmap and acceptance criteria](docs/ROADMAP.md)
- [Generated technical reference](docs/generated/index.md)
- [Contributing](CONTRIBUTING.md)

The primary source of observed behavior is code and execution evidence; design intent is represented by explicit contracts. Documentation is a generated projection of observations, with prose reserved for design decisions and requirements that cannot be inferred safely.

## Licensing

Copyright (c) 2026 GlobalSystem. GS Code v0.2.0 and subsequent versions are offered under the [PolyForm Noncommercial License 1.0.0](LICENSE), unless a specific version states otherwise. The source is public; noncommercial use, modification and redistribution are permitted under that license. Commercial use requiring rights beyond those granted by the license may be authorized by a separate written agreement with the relevant rights holders. For commercial licensing inquiries, contact GlobalSystem through the [official upstream repository](https://github.com/STELS37/gs-code).

The original v0.1.0 release was published under MIT; its original license and already granted rights remain unchanged. See the [publication record](docs/ORIGIN.md). Third-party dependencies retain their own licenses.
