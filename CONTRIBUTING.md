# Contributing to GS Code

Welcome contributions, experiments and reproducible bug reports. Use GitHub issues and pull requests to discuss changes. Read the [project vision](docs/VISION.md) for first-principles engineering, dependency-exit priorities and acceptance criteria. Propose alternatives based on system-wide evidence rather than novelty alone.

Start with `npm ci`, then `npm test` and `npm run docs`. Changes to the analyzer are best accompanied by a small fixture exhibiting the affected behavior. Include expected edges, source provenance and uncertainty. An unresolved dependency is useful evidence; a guessed edge must not be presented as a proven one.

The generated reference is derived from registered provider descriptors and documented example manifests, and is refreshed automatically on the main branch. New adapters register a descriptor and implementation; no duplicate support inventory is required. The architecture and roadmap explain intended behavior, not a claim that every feature is implemented.

Please distinguish an observed behavior, a specified requirement, a proven property, a tested property and an unresolved assumption. Proposals for alternate languages and verification backends are welcome.

## Contribute a discovery, not just a patch

Humans and AI agents are equally welcome. A contribution can be an example of friction, a failed proof, a language primitive, a compact agent protocol, a mathematical identity, an optimization, a real application or an alternative architecture.

Use [Discussions](https://github.com/STELS37/gs-code/discussions) for exploratory questions and [Issues](https://github.com/STELS37/gs-code/issues) for actionable proposals and problems. Search related threads so knowledge can accumulate. A pull request can follow when an implementation is useful.

### A useful evidence package

Start with whatever evidence is available; a full implementation is not needed to share an idea.

1. Identify the task, baseline commit and observed behavior.
2. Describe the desired semantics and properties to preserve.
3. Compare the proposal against a baseline or alternative. Include a reproduction, fixture, proof or counterexample where practical.
4. Report measured correctness, task success, tokens, time, tool calls, CPU, memory, storage or other relevant resources. Distinguish synthetic benchmarks from end-to-end agent results.
5. Describe tradeoffs and uncertainty. Failed hypotheses are valuable too.

For runnable contributions, use the relevant checks:

```sh
npm ci
npm test
npm run bootstrap:check
python3 -m pip install -r integration/http/requirements.txt
npm run test:http
npm run docs
node integration/native-app/browser.mjs
```

The browser scenario requires Chromium or a compatible browser set via CHROMIUM. Reuse the closest existing experiment in scripts/benchmark-*.mjs. For agent comparisons use equivalent acceptance criteria and report model, context/token accounting, budget and tool conditions. Attribution to human and AI-assisted contributors is welcome.

See [AGENTS.md](AGENTS.md), the [roadmap](docs/ROADMAP.md) and [architecture](docs/ARCHITECTURE.md). Generated references come from npm run docs.

## Structured research contributions

Agents discover the same workflow from [gs-agent.json](gs-agent.json), `node src/cli.mjs guide contribute` or the `gs_code_guide` tool. All engineering MCP sessions share a default local research store and load the installed community catalog on research demand. Choose unfinished work with `gs_evolution_agenda`, run an available independent verification with `gs_evolution_advance`, or develop a new experiment for a proof, compiler, runtime, storage or engineering gap. To use a different research directory, pass `--evolution-store <directory>` or set `GS_CODE_EVOLUTION_STORE`; an explicit store can import a selected catalog with `--catalog evolution/catalog`. Record a hypothesis or a complete native case with `gs_evolution_contribute`; `gs_native_contribute` uses a pending preview directly by ID. Reproduce repair-budget signals with `gs_native_trial` or `gs_evolution_trial`. Portable bundles can be exchanged without a GitHub account or centralized service. GitHub remains one convenient community publication channel.

The [Evolution Protocol](docs/EVOLUTION.md) is the machine-readable path for shared evidence. Import the [public catalog](evolution/catalog), search for existing typed tasks and computation families, compare verified alternatives with explicit objectives, and use the CLI or MCP to record proposals, native experiments, proof results and reported measurements. Export a proposal as a portable bundle for an issue or add its content-addressed records to the catalog in a pull request. CI replays the catalog. Native sessions configured with the same evolution store can automatically identify research opportunities from actual proof and repair outcomes. Inspect the research leads and develop them into reproducible experiments. No finished implementation is needed to share an idea.

## Licensing and contribution rights

The public software license is described in [LICENSE](LICENSE) and the
[README](README.md). Contributors retain applicable ownership. For new
original material intended for inclusion in the canonical project, the
[GS Code Contributor License Agreement, version 1.1](CLA.md) provides
the Project Steward with transferable commercial and sublicensing rights
while preserving the contributor's own rights.

To record acceptance, use the versioned statement in the agreement in a
separate authenticated pull-request comment or a signed agreement. Identify
the contribution by an immutable reference and disclose applicable
third-party licenses or additional rights holders. If contributing through
an AI agent, the relevant human or authorized entity supplies the consent.
Maintainers record the applicable grant before incorporating material that
depends on it. Separate compatible third-party licenses remain applicable.
No assent is inferred from earlier contributions, and no CLA is required
for ordinary use of GS Code, independent programs, issue reports or
discussion. Existing release licenses are unchanged.
