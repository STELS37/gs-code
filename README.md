# GS Code

**GlobalSystem Code (GS Code)** is a developing systems programming language and native toolchain. It focuses on self-hosted compilation, deterministic builds, zero-libc executables, explicit effects and evidence-backed language evolution.

[Discuss a language improvement](https://github.com/STELS37/gs-code/discussions/1) · [Feedback format](docs/developer-feedback.txt) · [Roadmap](evolution/atlas-roadmap.tsv) · [Platform matrix](ci/platform-capabilities.json) · [Releases](https://github.com/STELS37/gs-code/releases)

## Try GS Code

A source checkout includes a pinned native compiler for **x86-64 Linux**. The first example needs no installed `gs`, package manager, language runtime or service.

```gs
fn total_price(quantity:int, unit_price:int, fee:int) -> int =
  quantity * unit_price + fee;

effect(write, exit) fn main() -> int =
  let n = sys_write(1, "Hello, GS!\n", 11) in
  sys_exit(n == 11 && total_price(3, 7, 4) == 25 ? 0 : 1);
```

From the repository root, copy the example to a temporary directory, verify the tracked compiler inputs, compile and run:

```sh
set -eu
S=./bootstrap/gs-seed.x86_64.elf
sha256sum -c bootstrap/gs-seed.x86_64.elf.sha256
(cd bootstrap/stages && sha256sum -c SHA256SUMS)
D=$(mktemp -d)
cat > "$D/hello.gs" <<'GS'
fn total_price(quantity:int, unit_price:int, fee:int) -> int =
  quantity * unit_price + fee;

effect(write, exit) fn main() -> int =
  let n = sys_write(1, "Hello, GS!\n", 11) in
  sys_exit(n == 11 && total_price(3, 7, 4) == 25 ? 0 : 1);
GS
"$S" --det-compile "$D/hello.gs" "$D/hello.elf" --cli --regions 0 --scalars 0
"$S" --det-compile "$D/hello.gs" "$D/hello-again.elf" --cli --regions 0 --scalars 0
cmp "$D/hello.elf" "$D/hello-again.elf"
"$S" --check-elf64 "$D/hello.elf"
chmod u+x "$D/hello.elf"
"$D/hello.elf"
```

Expected final output: `Hello, GS!`. The two independent output files must compare equal, and the ELF64 check must pass.

The [executable learning example](examples/pure-gs/language_learn_exec.gs) covers typed functions, signed arithmetic, branching, iteration, records and enum matching. Read the corresponding [Surface language examples](examples/pure-gs/language_learn_surface.gs.txt) to explore more of the syntax.

The [native identifier and UTF-8 literal scope](docs/native-identifier-scope.txt) distinguishes the current ASCII native lexer from Unicode text values and retained XID table contracts.

The three application walkthroughs below are bounded x86-64 Linux examples built from a pinned source checkout, without an installed GS runtime. The AArch64 and WASM execution slices in the platform matrix do not certify these complete CLI applications.

For a small complete offline native application, try the [bounded CSV summary CLI](examples/pure-gs/local_csv_summary.txt): multiple source modules, actual stdin input, explicit error results and deterministic builds on x86-64 Linux.

The [local text metrics reference](examples/pure-gs/local_text_metrics.txt) demonstrates explicit versioned data, native multi-module UTF-8 input, inspection and non-overwriting migration.

The [local reading log reference](examples/pure-gs/local_reading_log.txt) demonstrates a second bounded native app with Gregorian records, explicit schema1/2 data and non-overwriting migration.

To try project evidence formats, see the [local package-lock fixture](docs/local-package-lock-v1.txt) and [recorded test receipt fixture](docs/project-test-receipt.txt). These passive native validators consume explicitly supplied fixture bytes; neither installs dependencies nor executes project tests.

## What's implemented, what's still evolving

| Area | Scope |
| --- | --- |
| Native compiler | Pinned x86-64 Linux seed, self-host compiler stages, deterministic executable builds and ELF64 checks |
| Additional compiler targets | AArch64 Linux and WASM32 execution slices; see the platform matrix for the verified subset |
| Other targets | Windows, macOS, Android and iOS are planned, not verified here |
| Library and language | Typed examples, standard-library modules, compiler tools and reproducible positive/negative test fixtures |

The [platform capability matrix](ci/platform-capabilities.json) is the authoritative declared scope; a planned emitter or capability must not be read as a verified runtime. The [CI catalog](ci/checks.tsv) describes tests, not their execution results.

The local example is an onboarding check, not certification of every compiler stage, target or release. This README describes the development tree. A released snapshot must be identified by its own tag, source revision and checksums; this page does not designate a stable version. [Regression evidence](evolution/qa-regression-evidence.tsv) records scoped verification; [hosted verification review](docs/hosted-verification-contract-review.txt) documents outstanding aggregate verification obligations. Source commits, successful local tests, hosted CI and published release artifacts are distinct kinds of evidence.

## About the GitHub language label

GS Code is its own language, not JavaScript. GitHub Linguist currently groups much of this repository's `.gs` source with JavaScript because the extension is shared. Native GS language recognition requires upstream Linguist support; we do not relabel GS files as another language.

## For developers

- [Architecture](docs/ARCHITECTURE.md) and [engineering vision](docs/vision.json) explain the design.
- The [standard library manifest](std/manifest.tsv) lists logical module IDs, physical source paths, declared module ABI versions and dependency references. Multiple IDs can share one source file: for example, `std/args` and `std/cli` both name `std/cli_text_util.gs`. Use the `source_path` and explicit dependencies for native build examples; read source contracts and [fixed test fixtures](tests/vectors/) for the tested result and units. The manifest is not an installed package registry or a guarantee of every target or API.
- [AGENTS.md](AGENTS.md) defines repository development and acceptance conventions.
- [Living Atlas boot capsule](evolution/atlas-boot.txt), [roadmap](evolution/atlas-roadmap.tsv) and [summary](evolution/atlas-summary.tsv) track the current work and evidence without duplicating live counters here.
- If the project's developer tools are already installed, `gs-atlas boot`, `gs-atlas roadmap` and `gs-spec` provide source-bound orientation.
- Have a question, counterexample or language improvement? Share it voluntarily in the [public GS Code discussion](https://github.com/STELS37/gs-code/discussions/1). A finished patch is not required. For a reproducible report, the [developer feedback format](docs/developer-feedback.txt) helps record a minimal example, exact source revision, target, expected and observed behavior. Keep credentials, private paths, device identifiers and customer data out of public posts. A discussion post or feedback receipt is a proposal for human consideration, not automatic intake or acceptance into Atlas.

## Origin and license

Canonical upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code). See [project origin](docs/ORIGIN.md), [citation](CITATION.cff) and [notices](NOTICE).

GS Code is source-available under the [PolyForm Perimeter License 1.0.1](LICENSE), which restricts competing products. See LICENSE for permitted use.
