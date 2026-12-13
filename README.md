# GS Code

**GlobalSystem Code** is an open-source research and engineering project for AI-native software development.

Official upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code). See the [original source and publication record](docs/ORIGIN.md) and [citation information](CITATION.cff).

The goal is to reduce unintended regressions: changing one part of a program should not silently break another. Rather than asking an AI to remember an entire repository or trust stale Markdown, GS Code aims to derive machine-readable semantics, dependencies and evidence from the actual code and its execution.

## Current status

Level 1 / experimental TypeScript adapter. This is not a new programming language, a complete dependency analyzer or a proof of program correctness.

- Compiler-derived source, declaration, import, reference and call graph.
- Source locations and explicit unresolved/external/dispatch boundary observations.
- Conservative reverse-impact queries with a full-project fallback for uncertain boundaries.
- Deterministic generated documentation; automated tests and documentation regeneration on GitHub Actions.
- No production integration or proprietary application code.

## Quick start

Requires Node.js 22+ and npm.

```sh
npm ci
npm test
npm run analyze -- examples/wallet/tsconfig.json
npm run impact -- examples/wallet/tsconfig.json ledger.ts
npm run docs
```

The CLI emits JSON for both commands. File paths in impact queries are relative to the tsconfig directory. The adapter reads a project without modifying its source.

## Design and development

- [Architecture and evidence model](docs/ARCHITECTURE.md)
- [Roadmap and acceptance criteria](docs/ROADMAP.md)
- [Generated example graph](docs/generated/example.md)
- [Contributing](CONTRIBUTING.md)

The primary source of observed behavior is code and execution evidence; design intent is represented by explicit contracts. Documentation is a generated projection of observations, with prose reserved for design decisions and requirements that cannot be inferred safely.

License: MIT.
