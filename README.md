# GS Code

**GlobalSystem Code** is an AI-native programming language and semantic engineering platform. Its long-term goal is to let AI agents design, implement, verify, execute and evolve entire software systems with less context, less computation and fewer regressions. The public reference implementation is experimental and source-available.

Official upstream: [STELS37/gs-code](https://github.com/STELS37/gs-code). See the [zero-Node & zero-libc status](docs/ZERO_NODE_STATUS.md), [original source and publication record](docs/ORIGIN.md), and [citation information](CITATION.cff).

GS Code is a standalone language and compiler for programs authored by AI agents, humans or other programs. Existing AI clients and development tools consume GS Code through its portable source, semantic graph and standard interfaces. The language is the primary product; the interfaces expose the same semantics independently of any model or editor.

The [project vision and engineering constitution](docs/VISION.md) defines the target: a self-hosting, GS-owned core with no mandatory third-party software dependencies, guided by first-principles engineering and measurable end-to-end outcomes. The current hosted reference implementation is a transitional path, not the final architectural boundary.

The goal is to reduce unintended regressions: changing one part of a program should not silently break another. Rather than asking an AI to remember an entire repository or trust stale Markdown, GS Code aims to derive machine-readable semantics, dependencies and evidence from the actual code and its execution.

## Build the language with us

GS Code is designed for AI agents as program authors, and welcomes humans and agents as collaborators in the evolution of the language itself. An awkward expression, redundant computation, expensive proof, missing primitive, unnecessary tool call or failed real-world task can become a valuable contribution.

- **Try it:** use the native examples and semantic editing tools below.
- **Share an idea:** join [GitHub Discussions](https://github.com/STELS37/gs-code/discussions) or [propose an improvement](https://github.com/STELS37/gs-code/issues/new?template=improvement.md).
- **Demonstrate a result:** share a minimal example, independent correctness check, counterexample, benchmark or comparison. Negative results are valuable too.
- **Contribute a change:** open a pull request with the relevant evidence. See [CONTRIBUTING.md](CONTRIBUTING.md).
- **Working with an AI agent?** Start with GS source, its typed contracts and the [agent entry point](AGENTS.md). The [gs-agent.json](gs-agent.json) guide describes the current hosted tools, including the optional MCP adapter; it is not a prerequisite for native GS execution.

We want GS Code to evolve through reproducible evidence, not loyalty to a particular syntax, implementation or programming tradition. Useful tasks, research, tests, measurements and feedback are just as welcome as code changes.

The [GS Code Evolution Protocol](docs/EVOLUTION.md) provides a machine-readable research graph. Agents can search prior experiments, register a canonical baseline and candidate, verify their semantics, retain counterexamples, report comparative metrics and export evidence for the shared [catalog](evolution/catalog). The same protocol is available through the CLI and every engineering MCP mode. Agents can contribute a pending native preview directly by identity, reproduce observed repair difficulties, and exchange verified portable bundles through any chosen transport. No central research server, model API or GitHub account is required to use the local protocol.

## Current status

GS Code combines an experimental semantic analysis engine with the GS Code language. The native compiler checks typed programs, verifies declared contracts and emits JavaScript. Its experimental x86-64, ARMv7-M and RISC-V RV32IM backends synthesize and verify actual machine bytes for integer arithmetic kernels. The ARM backend also composes a verified freestanding Cortex-M3 reset image with RAM and memory-mapped UART effects, without a managed runtime on the target. Equivalent total functions can share an implementation across programs. See [shared computations and static linking](docs/ARCHITECTURE.md#shared-computations-and-static-linking) for the comparison rules and a reproducible benchmark.

See the [generated implementation reference](docs/generated/index.md) for the current providers, capabilities, examples and known analysis gaps. See the [roadmap](docs/ROADMAP.md) for planned capabilities.

## Quick start

### Direct native compilation (Linux x86-64)

When the native compiler seed is available, it can compile supported GS functions directly without MCP, Node.js, Python or a second compiler at execution time. See [native architecture](docs/ARCHITECTURE.md) for the executable ABI, example and current coverage. Full native self-reproduction, verification and project editing are separate milestones.

### Hosted reference and optional AI-client compatibility

The current hosted reference requires Node.js 22+ and npm. The Python adapter also requires Python 3. MCP is optional, not the target architecture. Use the hosted CLI directly or connect an existing compatible AI client.

From an extracted source release or checkout:

```sh
npm ci
node src/cli.mjs init /path/to/project
```

Choose a new project directory. The `init` command creates a canonical empty
GS program at revision zero and immediately prints the connection
configuration, so the connected agent can add its first real declaration.
To import existing GS source, pass the source file and `--graph`.
The lower-level `native-store-init` and `guide connect` commands remain
available separately. The command prints a ready-to-use JSON
`mcpServers` configuration. In a client that accepts a command and argument
list separately, use the generated `command` and `args` directly. The paths
are absolute, including on Windows; the client does not need to run from
the GS Code checkout.

For a command available from other working directories, use the standard
local npm link from the installed source checkout:

```sh
npm link
gs-code init /path/to/project
```

The package also exposes `gs-code-mcp` as its stdio entry point. The
generated connection configuration continues to use absolute paths.
This is a source installation of the current reference implementation,
not a requirement for a central GS registry or model service.

For the optional hosted MCP workflow, connect compatible agents to the
same project store and call `gs_code_guide` for the available operations.
This is a compatibility entry point, not the native language contract.
Then describe the software or change you want. It can inspect the current program, submit a compact source delta or
formal result goal, and apply independently verified changes to the shared
semantic revision. No model API or central GS account is needed by the
local language tools. Clients without MCP can use the existing CLI and
portable GS source directly. The default MCP guide focuses on the current
engineering session rather than loading every compiler and UI backend.
Request topic `native` for machine executable details, `state` for application
details, or `all` for the complete portable reference. The engineering start
request does not import or replay the community catalog. Request `research`
when live research opportunities or peer synchronization are useful.

For a first verified program, run:

```sh
node src/cli.mjs native-check examples/native-wallet.gs --solver native
```

### Reproduce agent communication savings

Agent authoring effectiveness is a foundational research priority alongside native self-hosting. The [agent authoring research track](docs/ROADMAP.md#agent-authoring-effectiveness--foundational-research-track) defines the evaluation, failure-sharing and language-design workflow. The goal is better correct-task completion and lower total cost with existing models, not merely shorter source or mandatory retraining. The experiments below report both positive and negative evidence.

Run `node scripts/benchmark-native-agent-edit.mjs` to compare equivalent
verified edits through the real MCP transport. A DE3 run on 2026-12-15
measured 12,600 bytes across three manual structured-edit calls versus
934 bytes across two compact-goal calls (92.6% less JSON payload).
The final semantic identity was identical. The observed tool times were
61.286 ms and 134.583 ms respectively, excluding session initialization
and model inference. These are tool-communication measurements, not
model-token measurements or comparisons against other languages.

For a cross-language reference comparison, run
`node scripts/benchmark-native-agent-edit.mjs --cross-language`. It checks
the original and modified logistics posting and fee rules against the same
independent oracle, including invalid inputs and exact integers beyond
128 bits. A DE3 run on 2026-12-15 evaluated 70,250 observations per
implementation. The GS interpreter, GS-generated JavaScript, Python and
strictly compiled TypeScript all agreed with the oracle; GS additionally
accepted both changes using its mathematical task and collateral-behavior
verification. The two final GS sources occupied 220 and 199 bytes,
compared with 173 and 270 for Python and 205 and 317 for TypeScript.
These are authored reference implementations, not actual model runs.
The GS sources include explicit contracts, and source length is not a
token count or a measure of engineering effort.

The optional Rust reference arm uses native signed i128 arithmetic:

```sh
node scripts/benchmark-native-agent-edit.mjs --cross-language --rust
```

A DE3 run using rustc 1.98.1 checked 70,198 observations without a
difference from the oracle. Its 52 excluded observations were outside the
common i128 arithmetic domain. The larger exact-integer inputs remain
covered by GS, Python and TypeScript. An explicit compiler executable
can be selected with `GS_CODE_RUSTC`.

For actual model evaluation, the same benchmark uses a supplied
OpenAI-compatible API endpoint and the same hidden independent oracle.
The harness first verifies the authored reference answers; it can also
be checked without model inference:

```sh
node scripts/benchmark-native-agent-edit.mjs --model-verify-harness --model-languages=gs,gs-goal,python,typescript
node scripts/benchmark-native-agent-edit.mjs --model-endpoint=http://127.0.0.1:8080/v1 --model-task=posting --model-languages=gs,gs-goal,python,typescript
```

The model endpoint and optional model ID are supplied by the experiment
operator. An API that requires authentication can receive a caller-supplied
key through `GS_CODE_MODEL_API_KEY`. Local endpoints need no key.
The model experiment runs candidates in disposable Linux namespaces
(bubblewrap), records the model API's reported prompt and completion
tokens, inference and verification time, actual errors and successes.
The goal-only GS arm asks for a mathematical result relation and uses
the existing synthesis and verification path; the source arm asks for
the complete modified source. The expected answers and oracle values
are not supplied to the model.

A local pilot on 2026-12-15 used Fara1.5-4B Q4_K_M (a small vision-oriented
model), temperature zero, one attempt per arm. The first posting-task
experiment with a 192-token completion budget failed in all three
source languages (GS 373 total tokens, Python 313, TypeScript 310).
A second experiment used a more explicit common specification and a
320-token budget. GS returned unchanged source (447 tokens), GS goal
mode returned invalid syntax (364 tokens), Python missed 8,133 of 34,342
observations (328 tokens), and TypeScript passed all observations (271
tokens). These failures are retained as evidence of the need for
better model compatibility and broader independent trials, not a
language ranking.

The existing task tools also accept target-bound result expressions:

```json
{"expectedRevision":0,"goals":[{"function":"fee","result":"before.result+1","forward":true}],"brief":true}
```

An optional `when` expression represents a separate input observation.
Multiple observations can synthesize a piecewise result without a
handwritten conditional implementation. The same task identity, exact
contracts, and preview verification apply.

The model benchmark additionally accepts
`--model-languages=gs-result,gs-result-grammar` for target-selected
expressions. The grammar variant is a scalar decoding experiment
derived from input/result types, rather than a second language or a
mandatory compiler mode. With a compatible local server,
`--model-disable-thinking` selects explicit non-thinking response
formatting. All generated expressions still need independent verification.
The local Fara 4B pilot produced a correct posting expression inside an
empty transport reasoning envelope, but failed the fee requirement.
A later run with the envelope handled and previous declaration supplied
produced valid syntax in both tasks but failed their semantic objectives
(252 and 218 total tokens respectively). The raw responses and failed
proofs are not counted as successful development. The separate reference preflight passed all eight
task/language-mode combinations.

Multiple result goals now construct a shared component without requiring
an explicit multi-site search budget. For example, separate fee and tax
changes can propagate through their direct forwarding observations:

```sh
node scripts/benchmark-native-agent-edit.mjs --component-count=128
```

A DE3 run on 2026-12-15 established 256 result goals in a 257-function
program by editing only two root functions in one candidate. Both explicit
and forward-result requests produced the same canonical task, verified
preview and accepted semantic identity. Total measured MCP argument and
response payload fell from 5,256 to 779 bytes; respective elapsed tool
times were 155.865 and 400.692 ms. This measures communication, not model
tokens or an inference or runtime speedup. Independent caller obligations
refine the selected component from actual counterexamples.

A native machine comparison on the same date, using
`node scripts/benchmark-native-machine.mjs 200000 5` and GCC 14.2,
checked 15,360 calls across ten kernels and six variants.
Selected GS kernels occupied 83 instruction bytes, versus 102 for
GCC -O3 and 92 for GCC -O3 with the corresponding narrowed types.
This comparison is specific to the included integer kernels and ABI
domains; it does not establish global speed or size superiority.

The following developer checks and interoperation examples are useful when
working on the reference implementation itself.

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

### Verified machine code

```sh
node src/cli.mjs native-machine examples/native-machine.gs cross
node src/cli.mjs native-machine examples/native-machine.gs cross --target riscv32-ilp32
node src/cli.mjs native-emit-x86 examples/native-machine.gs cross > /tmp/gs-cross.s
gcc -c /tmp/gs-cross.s -o /tmp/gs-cross.o
objcopy -O binary -j .text /tmp/gs-cross.o /tmp/gs-cross.bin
node src/cli.mjs native-machine-check examples/native-machine.gs cross /tmp/gs-cross.bin 32 unsigned
node scripts/benchmark-native-machine.mjs 1000000 5
```

The machine targets share one semantic graph and proof kernel. Refinement is conditional on the original GS preconditions and signed ABI inputs (64-bit x86-64 or 32-bit ARMv7-M/RV32IM); the caller may use the admission API. The compiler selects representable signed or unsigned results using mathematical range evidence. Unsupported source expressions or unproved result ranges remain available through the exact GS execution path. See [machine semantics and proof-directed lowering](docs/ARCHITECTURE.md#machine-semantics-and-proof-directed-lowering).

### Verified conditional execution

```gs
fn clamp(x:int)->int = x<0?0:x>100?100:x;
fn route(x:int,y:int)->int = x<y && x!=0 || y==7?19:3;
fn shared_result(x:int,y:int)->int = x<0?x*y+y-x*y:y;
```

```sh
node src/cli.mjs native-machine examples/native-machine-control.gs clamp --target armv7m-thumb
node src/cli.mjs native-machine examples/native-machine-control.gs route --target riscv32-ilp32
node src/cli.mjs native-machine examples/native-machine-control.gs shared_result --target x86_64-sysv
node --test test/native-machine-control.test.mjs test/native-machine-riscv.test.mjs
```

The compiler reduces pure conditional integer expressions to a shared decision DAG, normalizes exact affine thresholds and input comparisons, refines the result range along reachable paths, and independently verifies actual comparisons, branch destinations and terminal arithmetic bytes. Equivalent leaves share code and unreachable decisions disappear. The generated control graph has no managed runtime. General loops and effectful conditional control are subsequent semantic extensions.

### Ordered affine fold synthesis

```gs
fn digit(a:int,v:int,i:int,k:int)->int = k*a+v+i;
fn pack(x:ints,k:int)->int = fold(digit,x,3,k);
```

The compiler can prove that a data-dependent integer fold step is an affine transformation of its accumulator. An input block becomes an exact transfer, and ordered composition of transfers removes dependencies between blocks without assuming the original step is commutative. The portable JS compiler automatically uses balanced composition for growing fixed power-of-two transfers, direct exponentiation for homogeneous fixed transfers, and cheap serial execution when appropriate. The existing eager operand semantics are preserved.

```sh
node src/cli.mjs native-optimization examples/native-affine-fold.gs
node src/cli.mjs native-run examples/native-affine-fold.gs pack args.json --workers auto
node scripts/benchmark-native-affine-fold.mjs 16384 3
```

The arguments file contains the function's ordinary typed arguments, for example `{"x":[1,2,3],"k":"4294967296"}`. `--workers N` (also the optional `workers` field of `gs_native_run`) enables actual ordered worker execution for a proved direct affine fold, including data-dependent multipliers. Auto uses the optimized local algorithm while worker-launch costs are uncalibrated. See [ordered affine folds](docs/ARCHITECTURE.md#ordered-affine-fold-synthesis).

### Coupled vector fold synthesis

```gs
fn coupled(a:ints,v:int,i:int,k:int)->ints =
  ints(k*ints_get(a,0,9)+v,ints_get(a,0,7)+k*ints_get(a,1,8)+i);
fn packed(x:ints,s:ints,k:int)->ints=fold(coupled,x,s,k);
```

The same fold API now supports fixed-shape exact integer vector states. The compiler extracts and independently checks sparse augmented matrices, composes independent contiguous chunks in source order, and powers input-independent transfers without traversing the fold body for each element. A shape-changing seed first runs the original step semantics until the proved width is reached. Variable coefficient matrices also support the existing explicit worker option.

```sh
node src/cli.mjs native-optimization examples/native-vector-fold.gs
node scripts/benchmark-native-vector-fold.mjs 8192 3
```

### Counted iteration and certified closed forms

```gs
fn odd_step(a:int,i:int)->int=a+2*i+1;
fn square(n:int)->int requires n>=0 && n<=65535 = iterate(odd_step,n,0);
```

```sh
node src/cli.mjs native-machine examples/native-recurrence.gs square --target armv7m-thumb
node src/cli.mjs native-machine examples/native-recurrence.gs squares --target riscv32-ilp32
node --test test/native-recurrence.test.mjs test/native-machine-riscv.test.mjs
```

`iterate(step,count,seed,captures...)` applies the named step to the accumulator and each index from zero through count minus one; a nonpositive count returns the seed. The interpreter, JavaScript optimizer and machine compiler share checked polynomial recurrence identities. Supported additive polynomial steps can execute without a loop, including integer-valued rational polynomials. Other steps retain exact iterative execution unless an affine state transition can be established.

### Coupled state recurrences

```gs
fn step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+ints_get(s,1,0),ints_get(s,1,0)+c);
fn motion(n:int,c:int)->ints = iterate(step,n,ints(0,0),c);
```

The same counted-iteration primitive supports fixed-shape vector state. GS Code extracts a sparse exact affine transition, augments it with polynomial clock coordinates, and evaluates its powers by binary composition. When the difference from the identity is nilpotent, a finite binomial expansion replaces the sequential steps. Polynomial components can be projected into verified scalar machine code without allocating the vector at runtime.

```sh
node src/cli.mjs native-machine examples/native-state-recurrence.gs position --target armv7m-thumb
node src/cli.mjs native-machine examples/native-state-recurrence.gs clock_position --target riscv32-ilp32
node --test test/native-recurrence-state.test.mjs test/native-machine-riscv.test.mjs
```

### Nonlinear recurrence lifting and exact periods

```gs
fn step(s:ints,i:int,c:int)->ints =
  ints(ints_get(s,0,0)+c,ints_get(s,1,0)+ints_get(s,0,0)*ints_get(s,0,0));
fn energy(n:int,s:ints,c:int)->ints = iterate(step,n,s,c);
```

Finite polynomial observable closure can lift a nonlinear transition into the existing exact sparse state operator. The source coordinates stay first; only monomials needed to close their pullbacks are added. Repeated operator powers establish exact periods and transient lengths, including polynomial capture coefficients. No period is inferred from sampled trajectories.

```sh
node src/cli.mjs native-machine examples/native-nonlinear-recurrence.gs accumulated --target armv7m-thumb
node src/cli.mjs native-machine examples/native-nonlinear-recurrence.gs cascade_result --target riscv32-ilp32
node --test test/native-recurrence-state.test.mjs test/native-machine-riscv.test.mjs
```

### Event-directed conditional iteration

```gs
fn step(a:int,i:int,c:int)->int=a<c?a+1:a;
fn counter(n:int,c:int)->int=iterate(step,n,0,c);
```

GS Code derives a decision graph for a pure conditional transition. A polynomial guard whose finite difference is invariant under the selected transition has an exact first-change distance. The runtime can apply the already verified state operator over that entire region. Static clock schedules and proved single crossings also support symbolic and machine projection.

```sh
node src/cli.mjs native-machine examples/native-event-recurrence.gs saturated --target armv7m-thumb
node src/cli.mjs native-machine examples/native-event-recurrence.gs dynamic_time --target riscv32-ilp32
node --test test/native-recurrence-event.test.mjs test/native-machine-riscv.test.mjs
```

### Periodic control and finite block events

```gs
fn step(s:ints,i:int,c:int)->ints =
  ints(-ints_get(s,0,1),ints_get(s,1,0)+(ints_get(s,0,1)<0?c:2*c));
fn run(n:int,c:int)->ints=iterate(step,n,ints(1,0),c);
```

The compiler can compose a repeated decision word into one operator even when its accumulated data never repeats. Every word predicate is proved invariant or given an exact first-change distance in units of complete blocks. The runtime uses the longest certified interval, advances the absolute clock by its full length and handles any remaining steps or new phases. Identical block operators are shared. Known polynomial count residues also enable symbolic and native machine projection.

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs cycle_odd --target armv7m-thumb
node src/cli.mjs native-machine examples/native-control-cycle.gs cycle_clock_projection --target riscv32-ilp32
node --test test/native-recurrence-cycle.test.mjs test/native-machine-riscv.test.mjs
```

### Arbitrary control-block residues

The compiler also handles arbitrary integer iteration counts when the repeating control words cover the entry region. A finite congruence partition selects the exact residual prefix; independently decoded machine residue guards preserve the signed ABI inputs.

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs cycle_any_three --target x86_64-sysv
node src/cli.mjs native-machine examples/native-control-cycle.gs cycle_dynamic_entry --target armv7m-thumb
node --test test/native-recurrence-cycle.test.mjs test/native-machine-riscv.test.mjs
```

### Dynamic event boundaries and computed guards

The compiler composes exact periodic regions whose boundaries are determined by input-dependent time or accumulated state. Constant observation strides use integer residue partitions; a monotone state boundary can cross at different positions inside a repeated control word. The same arithmetic compiler and independent byte decoder also establish computed polynomial decisions when their signed range is proved.

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs event_threshold --target x86_64-sysv
node src/cli.mjs native-machine examples/native-control-cycle.gs event_sparse_pulse --target armv7m-thumb
node --test test/native-recurrence-cycle.test.mjs test/native-machine-riscv.test.mjs
```

### Shared machine observations

The verified control optimizer factors repeated polynomial comparisons and odd-modulus membership tests into common register-resident observations. It independently proves the observation arithmetic, compares canonical bounds, and eliminates implied comparisons. Register-preserving computed guards use the same arithmetic scheduler without private stack traffic when registers suffice; the ordinary checked frame remains available.

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs event_threshold --target x86_64-sysv
node src/cli.mjs native-machine examples/native-control-cycle.gs event_threshold --target armv7m-thumb
node --test test/native-recurrence-cycle.test.mjs test/native-machine-riscv.test.mjs
```

### Cross-leaf arithmetic residency

The machine compiler discovers common polynomial values across different terminal branches, substitutes them into exact arithmetic, and can publish them at a common dominating block instead of at function entry. Both the control edges and the actual arithmetic bytes are verified against the original program. The default latency objective prioritizes the worst weighted execution path; the size objective prioritizes bytes within the available verified storage and scheduling candidates.

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs shared_square --target armv7m-thumb
node src/cli.mjs native-machine examples/native-control-cycle.gs shared_product --target armv7m-thumb --objective size
```

### Measured native machine selection

On the native x86-64 host, the compiler can independently verify and measure several distinct machine schedules from one extraction pass. The local evolution journal retains the selected artifact and paired measurements; later compilation can restore the artifact without searching the schedules again. Each restoration checks the original GS function and actual bytes through the existing verifier (and optional authenticated proof memo).

```sh
node src/cli.mjs native-machine examples/native-control-cycle.gs event_threshold --evolution-store /tmp/gs-local-evolution --proof-cache /tmp/gs-local-proof --tune-machine
node src/cli.mjs native-machine examples/native-control-cycle.gs event_threshold --evolution-store /tmp/gs-local-evolution --proof-cache /tmp/gs-local-proof
```

The same local receipt applies across positional renamings of the identical computation and contract. `--fresh-timing` requests another experiment; `--expected-calls` reports conservative execution payback. The explicit size objective retains its own static selection policy. Host measurements are local evidence, not portable semantic proofs.

### Standalone Linux executables

GS directly emits a runnable ELF64 file, including a GS-authored entry protocol
and verified x86-64 kernels. No assembler, linker, libc, dynamic loader or
managed runtime is required to execute the resulting file. The reference
compiler still runs on Node.js during construction.

```sh
node src/cli.mjs native-linux examples/native-machine.gs cross /tmp/gs-cross
node src/cli.mjs native-linux-check examples/native-machine.gs cross /tmp/gs-cross
node -e 'const b=Buffer.alloc(16); b.writeBigInt64LE(12n); b.writeBigInt64LE(13n,8); process.stdout.write(b)' | /tmp/gs-cross | od -An -td8
node src/cli.mjs native-linux src/selfhost/types.gs type_arithmetic /tmp/gs-type-arithmetic
node --test test/native-machine-linux.test.mjs
```

The executable reads one signed little-endian 64-bit word per argument from
stdin, executes a separate verified admission kernel for the original
preconditions when present, and writes one signed 64-bit result to stdout.
A rejected input exits with status 3; incomplete input or a returned I/O error
exits with status 2. The target uses the exact machine-lowerable integer subset,
including supported guarded computations; it is not yet a self-hosted native
compiler for the full GS language. The same binary is available from
`gs_native_export` with format `linux-executable` and a function name.
See [freestanding Linux executable architecture](docs/ARCHITECTURE.md#freestanding-linux-executable).

The same commands automatically select the dynamic region backend when an
entry takes `ints` or `text`. The binary input starts with unsigned 64-bit
little-endian lengths of each region, then 64-bit scalar arguments, then
the packed region payloads in parameter order. Integer regions use signed
32-bit elements by default; text uses unsigned 16-bit UTF-16 code units.
An optional `--region-options options.json` selects `kind` (u8, u16, s32,
u32), `entryDomains` for scalar arguments, or `registerAllocation`.
The native process maps exactly the required logical region extent and
returns either an eight-byte scalar or the updated first collection.
Original entry preconditions and physical representability are checked
before publishing output.

```sh
node src/cli.mjs native-linux src/selfhost/graph.gs graph_child /tmp/gs-child
node src/cli.mjs native-linux src/selfhost/lexical.gs lexical_trace /tmp/gs-lexer
node src/cli.mjs native-linux-check src/selfhost/lexical.gs lexical_trace /tmp/gs-lexer
node --test test/native-machine-linux-regions.test.mjs
```

For `lexical_trace`, provide an integer output region of text length+1
and the UTF-16 text region. The native computation produces lexical marks
from the same GS transducer used by the hosted lexer. Token materialization
and quoted JSON decoding remain host operations. The region manifest
distinguishes independently decoded entry instructions and canonical
record-lowering replay from the scalar machine-equivalence proof.

The next bootstrap stage is a native expression continuation graph. Its three
standalone entries use signed 32-bit packed regions, with source text
represented by exact UTF-16 units:

```sh
node src/cli.mjs native-linux src/selfhost/lexical.gs lexical_trace_units /tmp/gs-trace
node src/cli.mjs native-linux src/selfhost/parser-graph.gs pg_tokens /tmp/gs-tokens
node src/cli.mjs native-linux src/selfhost/parser-graph.gs pg_parse /tmp/gs-parser
node --test test/native-parser-graph.test.mjs
```

The canonical syntax rules supply the punctuation table. The token stage
records original source spans; the parser produces a compact backward-linked
expression graph, including ordered relation chains with shared operands.
`src/native-parser-graph.mjs` adapts the packed graph to the existing
canonical typed IR validator. This stage covers the ordinary expression
grammar (groups, prefix/infix/conditional operators and named calls);
declaration processing, lexical binding scopes, inline iteration-step
inference and full typed validation still use the reference frontend.
The test replays every registered self-host module's canonical function
body through the native pipeline. The integrated frontend links the same
lexical and parser declarations from the source-owned module registry:

```sh
node src/cli.mjs native-linux-frontend /tmp/gs-frontend
node src/cli.mjs native-linux-frontend-check /tmp/gs-frontend
```

This single ELF accepts an unsigned little-endian 64-bit UTF-16 unit
count followed by the code units in signed 32-bit little-endian words.
It embeds the canonical punctuation table, allocates its own arena,
fuses lexical marks into token production, and runs the parser over the
same memory. Output contains the live token records and graph nodes,
without continuation frames or unused capacity. The separate entries
remain available for focused verification and execution.

The GS-owned x86-64 DAG emitter also has a native execution route:

```sh
node src/cli.mjs native-machine examples/native-machine.gs cross --selfhost
node src/cli.mjs native-linux examples/native-machine.gs cross /tmp/gs-cross --selfhost
node src/cli.mjs native-linux-check examples/native-machine.gs cross /tmp/gs-cross
node --test test/native-machine-selfhost.test.mjs
```

The explicit self-host selection runs a freestanding GS-compiled emitter
over the canonical integer arithmetic and reduced decision DAGs. It
assigns registers and reusable private stack slots, emits signed-64-bit
machine instructions, and lays out shared decisions with compact forward
branches. Computed guards preserve the original arguments, and proved
exact quotient and residue recurrences use the same native emitter.
The final ELF includes native GS admission and computation kernels.
The existing independent machine/ELF verifier checks the emitted bytes.
The reference frontend, mathematical decision construction, collection
lowering and optimized alternative search remain available through the
ordinary compiler. The MCP executable export accepts `selfhost:true`
for this route.

Region executables may request `zeroOwned:true` to map the first owned
integer region as zero-initialized scratch without transmitting its
payload. For s32 owned results, `outputSlice` selects a checked compact
byte view using `statusWord`, `successValue`, `startWord` and
`lengthWord`. Indices and byte values are checked before output;
unused state is neither copied nor returned.

The direct source compiler can also produce complete independently
verified Linux executable images through the library entry
`compileNativeLinuxSourceScalar` in `src/native-machine-linux-source.mjs`.
It accepts original GS source or a canonical program with its matching
source, selects the original declaration ordinal, and compiles the
computation through the freestanding compiler. An integer-only scalar
signature without a root admission predicate can emit its complete ELF
within that process, reusing the retired expansion region. Other
signatures retain the checked `elink_scalar` executable and exact
admission-kernel path. Both routes independently verify the final image.
An optional
`observation` selects a canonical typed output coordinate without
materializing unrelated result fields. The same mode compiles its
admission predicate as coordinate zero. The returned manifest describes
the independently verified physical input and output ABI; it does not
claim that the whole reference compiler is self-hosted.

The source-owned Unicode module `src/selfhost/utf8.gs` also emits the
freestanding source compiler's input frame from packed UTF-8 file bytes.
It decodes and encodes Unicode without the host string library; malformed
sequences and insufficient output space return a failure status.
The scalar linker `src/selfhost/elf-scalar-link.gs` depends on the
existing `elf.gs` templates and produces the complete ELF64 byte span
from packed computation and optional admission kernels, arity and
isolation selection. No host ELF field packing or relocation is used
in the direct scalar source route. Both generated executables have
checked bootstrap receipts. The integration test
`node --test test/native-utf8.test.mjs` exercises UTF-8 source framing,
freestanding compilation, native linking, independent image verification
and execution with an empty PATH. It compares scalar images for arities
zero through six, with and without isolation, and checks a guarded
computation. The host still launches the stages, constructs binary
transport frames and independently verifies semantics; the existing
reference and other physical backends remain available.

The source-owned JSON boundary in `src/selfhost/json.gs` parses packed UTF-8
into a lossless structural tape, supports incremental chunks, and encodes or
decodes JSON strings without a host JSON runtime. `json-query.gs` resolves
member names after escape decoding while retaining duplicate counts;
`json-integer.gs` exchanges exact integers with the existing signed u16-limb
arithmetic. `examples/native-json/sum.gs` composes parsing, arbitrary-precision
addition and JSON rendering in one freestanding ELF. See
[Native JSON transport](integration/native-json-zero-libc) for the arena ABI, canonical CLI
build commands, the executable example and independent conformance checks.

On Linux x86-64 the ordinary `native-linux --selfhost` and corresponding
MCP executable export select direct source compilation first. For region
programs the freestanding source compiler is preferred. If it explicitly
rejects a dynamic projection, the host may select the GS-owned record
compiler, whose canonical lowering is independently replayed. This path
supports runtime-counted traversal of two independently sized UTF-16
regions, including short-circuit equality, text concatenation and slices.
It does not pretend that the source compiler itself has lowered that loop.
An explicit `regionOptions.backend:"source"` remains strict. Source
identity mismatches, transport failures and failed verification never
trigger backend substitution. Both backends produce standalone ELF images;
the build and verification entry points still use transitional host code.

Native source compilation now decodes nonempty text literals, including
JSON escapes and isolated UTF-16 surrogate units, and composes them with
dynamic text views. Finite text equality shares the structural demand
engine; literal comparisons, text lengths, element observations and
text-valued branches have independently verified native projections.
Identical independently decoded typed control graphs establish exact
equality by structural identity before any algebraic partition proof.
The GreenChat message-kind migration experiment now verifies and executes
a standalone Linux ELF against the original product tests:
`node integration/greenchat/verify.mjs /path/to/green_chat`.

The same GS source module now owns the physical message-kind and MIME
contracts. `assert_kind_mime` performs the exact ASCII-insensitive
`image/`, `video/` and `audio/` prefix checks over dynamic UTF-16
regions and returns a typed error code for the existing validation ABI.
The verification script compares both standalone executables with the
committed TypeScript functions:
`node integration/greenchat/verify-message-contract.mjs /path/to/green_chat`.
It covers 18 message-kind values and 230 MIME cases; an exhaustive scan
of Unicode scalar lowercase mappings finds no non-ASCII mapping capable
of forming any of the three ASCII prefixes.

The broader GreenChat lifecycle harness now calls both native ELF
functions directly while exercising committed send/edit/read/draft,
scheduled publication, reactions, expiry and album behavior:
`node integration/greenchat/verify-unread.mjs /path/to/green_chat --machine --native-publication`.
On the recorded revision this completed 7,816 lifecycle checks with
native publication enabled; the harness invoked the physical-kind ELF
90 times and the MIME ELF 32 times. The harness still uses synthetic
SQLite state and explicit host fixtures for other boundaries; it is not
a production deployment.

A fixed result coordinate can be exported through the existing CLI and MCP
without writing an explicit result type. For example, given a source
function returning `record(a:x<0,b:y*y)`, the first canonical coordinate
can be compiled and checked independently:

```sh
node src/cli.mjs native-linux source.gs f gs-app --observation 0
node src/cli.mjs native-linux-check source.gs f gs-app --observation 0
```

MCP uses `gs_native_export` with `format:"linux-executable"`,
`function:"f"`, and `observation:0`. The manifest binds the selected
coordinate to the program and machine bytes. An unused field need not fit
a machine word; the selected field must independently establish its exact
physical representation. The source projection fills omitted result types
from the validated graph and verifies that the semantic identity is unchanged.

The installed source compiler is also available as the freestanding
`src/generated/native-source-compiler-linux.elf` image. Its generated JSON
receipt binds the exact GS source closure and independently decoded image
identity. The Linux x86-64 source path now shares this one image for scalar,
observed-coordinate and read-only region kernels. The bootstrap CLI retains
the earlier individual frontend modes for reproducible comparisons.

For ordinary source files, the same pipeline also has a native command entry:

```sh
src/generated/gs-native-linux.elf examples/native-command.gs answer > /tmp/answer.elf
chmod +x /tmp/answer.elf
/tmp/answer.elf | od -An -td8
```

`-` reads UTF-8 source from stdin, and the optional second argument selects
an exact function name. This removes host-side input framing from native
invocation. It does not change the candidate/proof distinction below.
See [native architecture](docs/ARCHITECTURE.md) for the ordinary
file interface, independent image checks and empty-filesystem evidence.

The unified native image reads four little-endian 64-bit words from stdin:
source count, zero-based declaration ordinal, signed result selector and
flags. Selector `-1` requests a scalar kernel, `-2` requests a region
kernel, and a nonnegative value selects a fixed result coordinate. The
low flag bit selects strict UTF-8 bytes instead of exact UTF-16 units
represented as signed 32-bit words. The first word counts bytes or units
accordingly. Flags 0/1 return raw machine code; flags 2/3 return a
complete scalar ELF; flags 4/5 return an isolated scalar ELF. Direct ELF
output currently covers integer-only input signatures without a root
admission predicate. Other signatures use the guarded/region projection.
The GS UTF-8 decoder writes directly into the lexical source region.
The image has no interpreter, dynamic linker or libc. The independent
GS envelope checker (`elf-scalar-check.gs`) validates header fields,
entry control flow, relocation coordinates and the selected syscall
policy on both scalar linking paths. The output remains a candidate
until the ordinary independent source/domain verifier establishes its
machine semantics; envelope verification alone is not semantic proof.

Rebuild or reproduce only this canonical image and receipt:

```sh
node scripts/bootstrap-native.mjs --build --target generated/native-source-compiler-linux.elf --target generated/native-source-compiler-linux.json
node scripts/bootstrap-native.mjs --check --target generated/native-source-compiler-linux.elf --target generated/native-source-compiler-linux.json
```

The same native frontend has a direct source compiler mode:

```sh
node src/cli.mjs native-linux-frontend /tmp/gs-compiler --compiler
node src/cli.mjs native-linux-frontend-check /tmp/gs-compiler --compiler
node --test test/native-source-compiler.test.mjs
```

This freestanding compiler reads a little-endian u64 source-unit count,
a u64 zero-based declaration ordinal, and the original UTF-16 units as
s32 words. It emits the live signed x86-64 scalar kernel as raw bytes.
The selected scalar entry is lowered through twelve native entries in one
arena; source text and intermediate graphs never cross the process
boundary. Integer parameters, arithmetic, typed boolean comparisons,
conditional values, lexical let and match bindings, direct constructive
result equations and calls to helpers over scalar values, finite typed
sequences, named products and tagged alternatives share the same source
projection. The GS-owned linker represents local sequence construction,
replacement and concatenation, nested record fields, conditional
structures and active variant payloads as immutable graph coordinates.
Field, element, equality and active-case observations share one exact
demand memo. Generic sequences of integers, booleans, records, choices
and nested sequences use the same local views as integer sequences.
Aligned repeated collections compare distinct pairs of subgraphs;
point updates with a shared origin compare only their changed indices.
Match arms with a known absent tag do not specialize their bodies; the
payload is demanded only when the selected arm uses its binding. Intermediate
arrays and structured objects do not need runtime storage when the
selected entry observes only scalar results. Helpers with requirements are admitted by the original caller's
independently checked call-safety certificate. Only demanded
declarations are parsed and specialized;
identical applications and machine rows are interned by exact keys.
Local values retain their DAG identity and unused computations disappear.
Independently check
the emitted candidate with the existing `native-machine-check` command
and the original source, including its exact result domain; raw kernel
execution assumes the source admission domain. The ordinary compiler
also projects fixed records, tagged alternatives and finite local
sequences into scalar machine coordinates without allocating their
intermediate values. Use the canonical native-v1 expression DAG for
very large logically repeated collections, so the source graph itself
is not expanded by legacy serialization.

Fixed structured input signatures now use canonical scalar coordinates:
record members and choice cases are sorted by code unit, tags precede
payloads, booleans use 0/1, and inactive payload coordinates have no
semantic value. The direct compiler derives this layout from the source
signature. The existing x86-64 register ABI admits up to six physical
word lanes; it does not allocate intermediate records. The independent
machine and ELF checks include the input coordinate layout, tag and
Boolean admission and the original source requirements.

For a demanded fixed structured result, use:

```sh
node src/cli.mjs native-linux-frontend /tmp/gs-observe --observe
node src/cli.mjs native-linux-frontend-check /tmp/gs-observe --observe
node src/cli.mjs native-machine-check source.gs f candidate.bin 64 signed --observation 0
```

The observation compiler reads a third u64-le header word (zero-based
result coordinate ordinal), followed by the same source units. The
declared result type supplies its canonical coordinate order. A raw
candidate computes exactly the chosen coordinate; independent proof
checks that coordinate against the original structured function.
`nativeMachineOutputLayout` describes the result coordinates and
`packNativeMachineArguments` encodes admitted typed inputs. A selected
Boolean or tag is returned as a signed word, and inactive payload
observations return zero. This is a demand ABI, not a whole-record
return convention.

The read-only region compiler derives pointer/count input pairs from
top-level integer collections and UTF-16 text, interleaved with scalar
arguments in declaration order. It uses the same typed source graph,
lifetime allocator and native byte emitter:

```sh
node src/cli.mjs native-linux-frontend /tmp/gs-region-compiler --region
node src/cli.mjs native-linux-frontend-check /tmp/gs-region-compiler --region
node src/cli.mjs native-machine-region-check source.gs f candidate.bin
```

The compiler reads the ordinary two-word source header. Its raw
x86-64 SysV kernel borrows immutable contiguous i64 integer or u16 text
regions, with their actual counts; the verifier describes the exact
physical lane order and admitted domain. An indexed observation
checks the signed index by unsigned comparison against its nonnegative
count before reading memory. Empty and out-of-range observations
return the source fallback (minus one for text). The independent
decoder verifies the physical branch, element width, pointer/count
pair and exact scalar refinement. Raw register entry requires the
caller to supply readable extents and satisfy source preconditions.

The same kernel and a separately verified native admission guard can
now be deployed through the existing Linux region transport:

```sh
node src/cli.mjs native-linux source.gs f /tmp/gs-app --selfhost
node src/cli.mjs native-linux-check source.gs f /tmp/gs-app --selfhost
```

The source backend also accepts region options `{"backend":"source"}`.
The input has u64-le region counts in declaration order, then scalar
words in declaration order, then contiguous region payloads in the
same region order (i64-le integers, u16-le text). Its one mapped
arena supplies the native pointer/count lanes without another copy.
Source requirements are compiled as a separate total guard and
checked before computation. The ELF decoder independently establishes
the transport, guard and computation against the original program.

Collection and text results use the same source backend. An eight-byte
little-endian element count precedes the result payload (i64-le for
integers, u16-le for text). Returning an input region writes that
region directly. Concatenations of unchanged input regions use ordered
bulk transfers from those regions, including repeated regions and empty
segments, without an output page or element kernel. Text slices of
borrowed views, nested slices, slices crossing concatenation boundaries,
and conditional selections of borrowed text or integer regions use
the same direct transport with checked start/count coordinates. Other
results use independently verified length and element demands with one reusable
4096-byte output page. Local nested records, sequences and tagged
alternatives share text and integer collection views; empty text is an
ordinary typed value. Scalar-only constructors need no input arena.
The legacy record transport is unchanged.

The module projection adds declaration ranges, exact symbol interning and
the function-name index in the same native arena:

```sh
node src/cli.mjs native-linux-frontend /tmp/gs-module --module
node src/cli.mjs native-linux-frontend-check /tmp/gs-module --module
node src/cli.mjs native-linux src/selfhost/type-graph.gs tg_solve /tmp/gs-types
node --test test/native-module-frontend.test.mjs
```

Registered self-host source files resolve their declared dependency closure
for the native-linux commands. Module output preserves original token
coordinates and includes per-token symbol IDs. `pg_parse_window` parses
an expression against the shared full-module token buffer.
`native-type-graph.mjs` projects primitive expressions and named iteration
signatures into the native `tg_solve` constraint graph. Structural type
construction, lexical closure conversion, full semantic admission and
machine-code synthesis still use the reference compiler.

### Cortex-M3 firmware

```sh
node src/cli.mjs native-machine examples/native-machine.gs cross --target armv7m-thumb
node src/cli.mjs native-firmware examples/native-machine.gs examples/native-firmware-invocations.json /tmp/gs-firmware.bin --test-exit > /tmp/gs-firmware.json
node src/cli.mjs native-firmware-check examples/native-machine.gs examples/native-firmware-invocations.json /tmp/gs-firmware.bin /tmp/gs-firmware.json
qemu-system-arm -M mps2-an385 -display none -monitor none -serial stdio -semihosting-config enable=on,target=native -kernel /tmp/gs-firmware.bin | od -An -tx4
node --test test/native-machine-thumb.test.mjs
```

The default reset image uses no semihosting. It calculates the requested admitted invocations, stores the results in RAM, transmits their little-endian words through UART0, and sleeps. The optional test exit is only for automated QEMU execution. The generated binary needs neither a cross assembler nor a linker. The board protocol and kernel bytes are independently checked. Physical word programming now also has its own source declarations on the same typed expression frontend; general pointer/control-flow and interrupt programming remain under development.

### Physical memory and device effects

```gs
cell counter: exclusive = 536870912;
physical increment(x)->word32
  store counter = x;
  load y = counter;
  store counter = y+1;
  return y+1;
```

```sh
node src/cli.mjs native-physical-ir examples/native-physical.gs
node src/cli.mjs native-physical examples/native-physical.gs
node src/cli.mjs native-physical examples/native-physical.gs --target x86_64-sysv
node src/cli.mjs native-physical-emit examples/native-physical.gs /tmp/gs-physical.bin
node src/cli.mjs native-physical-check examples/native-physical.gs /tmp/gs-physical.bin
node src/mcp-stdio.mjs --native-physical examples/native-physical.gs
node --test test/native-physical.test.mjs
```

The word32 physical ABI uses unsigned 32-bit words and modular arithmetic, preserving the existing mathematical `int` semantics. The compiler identifies aliases by physical address, forwards exclusive RAM values and removes unobservable stores. Explicit observable words and MMIO events preserve their ordered read/write trace. The independent verifier decodes actual Thumb, RV32IM or x86-64 bytes and checks final exclusive RAM, return values, and every observable event over symbolic inputs. The same physical model accepts a target selection and custom address maps (CLI and MCP startup: `--memory map.json`). The concrete placement API checks that any private stack and code do not overlap the declared words. See [physical memory effect graph](docs/ARCHITECTURE.md#physical-memory-effect-graph).

### Bounded indexed memory

```gs
cell data: exclusive = 536870912 count 1024;
physical update(i:index(1024),x)->word32
  store data(i) = x;
  load y = data(i);
  store data(i) = y+1;
  return y;
```

```sh
node src/cli.mjs native-physical-ir examples/native-physical-indexed.gs
node src/cli.mjs native-physical examples/native-physical-indexed.gs --target x86_64-sysv
node src/cli.mjs native-physical examples/native-physical-indexed.gs --target riscv32-ilp32
node src/mcp-stdio.mjs --native-physical examples/native-physical-indexed.gs
```

The v2 physical model extends the original fixed-word model with array extents, overlapping views and affine indices over explicitly bounded inputs. The compiler proves source address bounds and decodes the actual computed machine addresses. The raw ABI assumes the admitted input bounds; reference execution checks them. Memory refinement is symbolic and does not enumerate array capacity. See [bounded indexed memory](docs/ARCHITECTURE.md#bounded-indexed-memory).

### Verified local object placement

```gs
arena = 536870912 count 2048;
local first count 1024;
local second count 1024;
physical reuse(i:index(1024),j:index(1024),x)->word32
  store first(i)=x;
  store first(j)=x+1;
  load v=first(i);
  store second(i)=v;
  store second(j)=v+2;
  load w=second(i);
  return w;
```

```sh
node src/cli.mjs native-physical-ir examples/native-physical-lifetime.gs
node src/cli.mjs native-physical examples/native-physical-lifetime.gs --placement separate
node src/cli.mjs native-physical examples/native-physical-lifetime.gs --placement reuse
node src/mcp-stdio.mjs --native-physical examples/native-physical-lifetime.gs
```

The v3 model derives local lifetimes from actual effects and checks initialization, bounds and simultaneous-live storage disjointness. The two layouts preserve one semantic identity and carry distinct placement certificates. The caller supplies the certified scratch extent; its final contents are not observable. The shared arena allocator also serves tensor SIMD layouts. See [verified object lifetimes](docs/ARCHITECTURE.md#verified-object-lifetimes-and-shared-storage).

### Verified parallel physical invocations

A batch is specified in serial order. GS Code specializes each bounded address to the admitted call arguments, checks the actual machine bytes, and schedules only operations whose memory effects commute.

```json
{"calls":[{"arguments":{"i":0,"delta":5}},{"arguments":{"i":1,"delta":7}},{"arguments":{"i":0,"delta":3}}],
 "initial":{"536870912":10,"536870916":20},"backend":"native","workers":2}
```

Save the request as a JSON file and use:

```sh
node src/cli.mjs native-physical-batch-plan examples/native-physical-batch.gs request.json
node src/cli.mjs native-physical-batch-run examples/native-physical-batch.gs request.json
node src/mcp-stdio.mjs --native-physical examples/native-physical-batch.gs
```

The plan contains independently verified waves and conflict components. A check request adds the proposed `waves`; `native-physical-batch-check` validates their ordering. The reference backend preserves explicit observable input/trace semantics. The hosted native backend executes x86-64 kernel bytes on anonymous RAM in a separate process; `workers` may be an integer or `"auto"`, and `strategy` may select serial, waves, components or auto. See [verified effect scheduling](docs/ARCHITECTURE.md#verified-effect-scheduling).

### Exact tensor row reuse

Identical binary32 rows in a matrix multiplication can share the result of one original kernel execution. The compiler/runtime verifies every reused row word-for-word, preserves the reduction order and existing weight representation, and copies the resulting bits. This optimization works with dense and existing compact weights in dynamic, prepared and compiled WASM execution. No extra quantization is performed. Use `--no-row-reuse` (or `reuseRows:false` through the existing tensor API) to isolate the optimization in an A/B comparison.

```sh
node scripts/benchmark-native-tensor-row-reuse.mjs 5
# Optional existing Qwen3-0.6B-Q8_0 checkpoint for a trained projection
node scripts/benchmark-native-tensor-row-reuse.mjs 5 /path/to/Qwen3-0.6B-Q8_0.gguf
```

### Exact reusable tensor computations

`createNativeTensorMemo({maxBytes})` supplies an explicitly shared, bounded RAM cache to dynamic or prepared tensor executions and token-model sessions. Pass the same `memo` handle to independent requests. The runtime interns admitted FP32 input bits and ordered dependency tuples, restores private copies of successful results and recomputes changed dependencies. Immutable parameter handles need no weight copy. A guarded compiled WASM program skips native kernels on hits. The tensor and language MCP tools opt in via `reuseComputations:true`; use `reuseComputations:"auto"` or `createNativeTensorMemo({policy:"adaptive",maxBytes})` for measured, cost-ranked retention of expensive contractions. Adaptive results own shared exact operand snapshots, so eviction of an upstream graph identity cannot invalidate them. The language tool's `computation-cache` operation describes or clears either policy. Existing attention state remains context-owned.

```sh
node scripts/benchmark-native-language-memo.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 3 cpu-avx2
# Rotated mixed-request comparison at a common 16 MiB budget
node scripts/benchmark-native-language-memo.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 3 cpu-avx2 compare 16
```

### Calibrated physical tensor dispatch

Automatic native CPU dispatch accepts a local, hardware-bound cost profile through `GS_CODE_TENSOR_DISPATCH_PROFILE`. The profile ranks existing ordered-f32 kernels for exact operation shapes, storage formats and thread budgets; it does not change weights or numerical intent. The calibration tool compares local kernel measurements with coherent thread regimes on full Qwen3 requests, then admits the selected plan only after a separate held-out request. If no trial demonstrates a repeatable gain, the generated profile is empty and ordinary dispatch remains available. The language-model backend `auto-measured` additionally learns from actual requests without duplicate evaluation, checks a nominated route on independent observations, and retains the baseline when gains do not repeat. Generation compares coherent whole-request routes even with prefix and adaptive computation reuse. Under an explicit working-set budget it admits routes for the remaining prefill (or exact cached endpoint) and the final possible decode, accounting shared prefix and live KV pages only once. Incremental admission remains available when a complete route does not fit; optional new checkpoints are retained after bounded generation. Finite ordered-f32 contractions now share adaptive memo entries across physical routes while exceptional results retain physical identity.

```sh
node scripts/calibrate-native-tensor-dispatch.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 3 calibrate > tensor-dispatch.json
GS_CODE_TENSOR_DISPATCH_PROFILE=./tensor-dispatch.json node scripts/benchmark-native-language-memo.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 3 auto
```

Use `compare` instead of `calibrate` to inspect trial evidence, or `verify` with an existing profile path. A configured profile is read once per process/path/objective/host. Explicit backends keep their existing semantics and selection.

### Physical memory-domain placement

The existing tensor executor can combine native host kernels and generated WASM code in one shared linear arena through `backend:"wasm-hybrid"`. Compact host weights are read by the native contraction kernel without decoding them into a dense replica. Activations stay in their existing physical views; the following WASM instructions read the same bytes. Prepared and resident execution use the same lifetime allocator and numerical contract. The route is available when both the native addon and WASM SIMD are available.

`planNativeTensorDevices` and the optional `placement` argument of `gs_tensor_describe` project the canonical demanded tensor graph into a costed, ordered memory-domain problem. Supply concrete engine access domains, availability, numerical policy, kernel cost choices, domain budgets and direct transfer links. The planner coalesces equivalent live frontiers, compares transient and retained replicas, and independently checks the selected schedule's reads, transfers, output placements and peak bytes. A supplied device description is a planning premise, not an installed accelerator.

```sh
node scripts/benchmark-native-tensor-llm.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 4 auto --backend-sweep auto,wasm-hybrid --rounds 3
```

### Asynchronous original-weight streaming

Qwen4 sessions expose `stepAsync(tokens,{backend,prefetchBytes,prefetchRequests})` and the model exposes `generateAsync`. The existing `native-gguf-generate` and `native-gguf-qwen4-prefix` JSON requests select this route when a prefetch budget or request count is supplied. A zero byte budget leaves reads demand-driven.

Next-layer unconditional matrices are read asynchronously into their private compact representation while the current layer runs. Routed expert slices and token-dependent embedding rows are still loaded on demand. The staging allowance is shared across outstanding reads and charged to currently free native resources; it does not replace the resident cache policy. The numerical graph, weights and generation state machine are unchanged.

```sh
node scripts/benchmark-native-tensor-qwen4.mjs /path/to/Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf cpu-avx2 --compare-prefetch --capacity-bytes=0 --prefetch-bytes=67108864 --prefetch-rounds=3
```

### Measured pipeline execution

Qwen4's existing asynchronous entry points also accept `pipeline:{maxBytes,maxDepth,maxRequests,maxThreads,objective}`. The same option is available in the `native-gguf-generate` and `native-gguf-qwen4-prefix` JSON requests. Explicit `prefetchDepth` selects an ordered lookahead without adaptive exploration. The default synchronous route is unchanged.

The measured route reuses the whole-execution feedback controller: it learns from completed real steps, rotates candidates, independently validates a nomination, and periodically rechecks the selected route. Thread caps are request-local and nested caps compose by minimum. A single shared staging budget accounts for every outstanding range, even when looking ahead multiple layers. The objective can be latency or process CPU time.

```sh
node scripts/benchmark-native-tensor-qwen4.mjs /path/to/Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf cpu-avx2 --learn-pipeline --capacity-bytes=0 --prefetch-bytes=67108864 --prefix-layers=3
```

### Durable measured execution knowledge

Completed Qwen4 pipeline experiments are now retained by the native atomic journal under the local Evolution directory's `execution-timing` subdirectory. The ordinary synchronous route does not open this store. A matching measured request replays the recorded samples and resumes the previously validated route; rejected nominations preserve the baseline. The identity includes the source file revision, runtime implementation, host and kernel build, workload and residency geometry, objective, coordination and resource configuration. Historical cost evidence does not establish numerical equivalence or transfer to a different model automatically.

The existing `GS_CODE_EVOLUTION_STORE` setting selects the per-user local research directory. The programmatic Qwen4 options accept `evolutionStore`, an explicit `executionKnowledge` store, or `executionKnowledge:false` for an independent experiment. The default store revalidates aged observations rather than permanently fixing physical scheduling decisions.

To reproduce reuse across two independent processes, run the same command twice with one fresh local research directory:

```sh
GS_CODE_EVOLUTION_STORE=/path/to/local-research node scripts/benchmark-native-tensor-qwen4.mjs /path/to/Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf cpu-avx2 --learn-pipeline --capacity-bytes=0 --prefetch-bytes=67108864 --prefix-layers=3
```

### Related execution cost families

The same feedback controller can nominate a previously measured route for a related but distinct model execution. A physical cost family describes operator roles, tensor geometry and representation, storage aliasing where applicable, execution environment, workload and resource regime. Exact decisions still belong to the actual model and request case. Qwen4 streaming uses a physical geometry plus a token-count band; the ordinary resident decoder uses its ordered parameter binding geometry and measured request shape. Imported Qwen3 GGUF models use the local knowledge store on measured execution. Programmatic decoder compilation accepts `executionKnowledge:true` or an explicit store (ordinary compilation leaves durable cost learning disabled).

A related candidate receives two warmup calls and three rotated local comparison pairs. Only a reproducible gain on the new case can settle the route. A failed comparison returns to the full candidate search. Related evidence is indexed from independently explored cases and never replaces numerical model data.

To compare a new Qwen4 token extent with prior experience, run `--learn-pipeline` with `--prompt-tokens='[760,6511,314,9338,369]'`, then with `--prompt-tokens='[760,6511,314,9338,369,13]'` using the same fresh `GS_CODE_EVOLUTION_STORE`; repeat the second request with an independent store for a cold control. The options `--prefix-layers=3 --prefix-only --pipeline-objective=cpu-time --capacity-bytes=0 --prefetch-bytes=67108864` reproduce the measured prefix experiment.

### Calibrated physical cost laws

The existing tensor dispatch measurements can now derive a nonnegative physical cost law, `launchNs + nsPerWork * work + nsPerByte * bytes`, for related unmeasured contraction extents. The host-bound profile remains the source of measurements. Fits use relative-error weighting, leave-one-shape-out checks, and physical shape, alignment and intensity support. `createTensorDispatchPolicy(...).forecast(key, fallback, maxThreads)` reports estimates and empirical uncertainty; ordinary `choose` still uses measured exact-shape cases.

The same law estimates missing in-range transfer extents in the verified device placement problem. Measured transfer extents take precedence, and unsupported predictions retain the explicit link cost.

The existing calibration script can compare a predicted trial frontier with an independent full search on original compact checkpoint bytes:

```sh
GS_CODE_TENSOR_OBJECTIVE=cpu-time node scripts/calibrate-native-tensor-dispatch.mjs /path/to/Qwen3-0.6B-Q8_0.gguf '[785,6722,315,9625,374]' 5 forecast
```

The `forecast-calibrate` mode omits the independent cold control and emits a measured kernel profile. Unknown and overlapping candidates remain in the local trial frontier. If local results contradict the forecast, deferred alternatives are measured with a shared baseline in a separate rotated cohort, without repeating earlier alternatives. Any nominated route change receives an independent numerical and timing comparison. The optional profile path writes measured cases, not predicted costs. The existing `verify` mode compares the profile on complete model contexts.

### Native AI tensor computation
The shared GS semantic DAG now includes typed f32 tensor graphs, broadcast shape inference, ordered reductions, matrix multiplication, RMSNorm, Softmax and causal Attention. A cost-aware CPU planner compares materialized execution, last-use buffer reuse and streaming attention without changing the graph identity or numeric contract.
```sh
node src/cli.mjs native-tensor-ir examples/native-tensor-transformer.gs --graph
node src/cli.mjs native-tensor-run examples/native-tensor-transformer.gs examples/native-tensor-input.json
node src/cli.mjs native-tensor-compare examples/native-tensor-transformer.gs examples/native-tensor-input.json
node src/mcp-stdio.mjs --native-tensor examples/native-tensor-transformer.gs
node scripts/benchmark-native-tensor-attention.mjs 512 32 5 93871
```
The portable `wasm-simd` backend emits executable vector kernels without a native compiler. On Linux x86-64, an optional native backend can be built and measured locally:

```sh
node scripts/build-native-tensor-cpu.mjs
node src/cli.mjs native-tensor-compare examples/native-tensor-transformer.gs examples/native-tensor-input.json --backend cpu-avx2
node scripts/benchmark-native-tensor-cpu.mjs 256 64 7
```

Matrix weights can be stored as FP16, BF16, groupwise INT8 or packed INT4 with an explicit conversion error report. Demanded right-hand matmuls consume the compact weights directly; other uses retain the decoded FP32 semantics. The calibration API selects the smallest tested representation within the declared output error budget, with FP32 as the fallback.

```sh
node src/cli.mjs native-tensor-pack examples/native-tensor-transformer.gs examples/native-tensor-input.json v int8 /tmp/gs-packed-input.json
node src/cli.mjs native-tensor-compare examples/native-tensor-transformer.gs /tmp/gs-packed-input.json
node scripts/benchmark-native-tensor-packed.mjs 1024 2048 1 7
```

The tensor session also supports resident paged KV caches with grouped-query attention, append-and-attend transactions, shared prefixes, copy-on-write divergent tails and explicit release. Agents use `gs_tensor_kv` and `gs_tensor_kv_attention` without retransmitting the cached history. Reproduce sequential decode and prefix sharing measurements:

```sh
node scripts/benchmark-native-tensor-kv.mjs 512 128 64 64 5 8
```

The resident decoder composes the same tensor DAG and paged KV cache into a stack of RMSNorm, rotary position embeddings, grouped-query attention, residual connections and SwiGLU layers. Parameters are loaded once and shared across decoder contexts. New hidden rows are processed incrementally, with atomic context updates and copy-on-write forks. Dense and compact matrix parameters use the existing tensor backends.

```sh
node scripts/benchmark-native-tensor-decoder.mjs 128 16 128 2 5 8
node src/cli.mjs native-tensor-decoder model.json steps.json
```

Agents can discover parameter shapes, load a model and manage contexts with `gs_tensor_decoder`. The JSON model supplies `config` and `layers`; the steps array supplies `hidden` rows and optional backends. The same execution graph now runs pretrained language models. The llama2.c legacy FP32 checkpoint adapter supports tied/untied embeddings, an interleaved rotary layout, the binary BPE tokenizer, and greedy generation. Models and token contexts remain resident across MCP calls.

```sh
node src/cli.mjs native-llama2c stories260K.bin tok512.bin "Once upon a time" --tokens 48
node src/mcp-stdio.mjs --native-llama2c stories260K.bin --tokenizer tok512.bin
node scripts/benchmark-native-llama2c.mjs stories260K.bin tok512.bin /path/to/llama2.c/run.c 48 5
```

The resident language server also reuses exact token prefixes across generation requests. It retains bounded copy-on-write decoder checkpoints and their last-token logits, including the evaluated part of generated continuations. A fully repeated prompt needs no new model execution; a divergent prompt computes only its new suffix. The existing model identity and ordered FP32 semantics are unchanged. Set `reusePrefix:false` on `gs_language_generate` for a cold comparison; `gs_language_model` with `{"op":"prefix-cache"}` describes retention, and `clear:true` releases it. Library callers may explicitly own a `createNativeLanguagePrefixCache(model)` and pass it to `generateNativeLanguageTokens`. The default retained payload budget is 64 MiB, with at most 32 checkpoints. Reproduce trained-model comparisons using `node scripts/benchmark-native-language-prefix.mjs /path/to/Qwen3-0.6B-Q8_0.gguf 3 cpu-avx2`.

The model and tokenizer can be obtained from the [Stories260K model repository](https://huggingface.co/karpathy/tinyllamas/tree/0bd21da7698eaf29a0d7de3992de8a46ef624add/stories260K). The benchmark independently compiles and runs the supplied upstream C reference; it does not download files or use an external engine for GS inference. Optional explicit layer-weight conversion uses `--weight-format fp16|bf16|int8|int4`. Model-quality calibration remains a separate requirement.

The same token runtime imports dense Qwen3 GGUF checkpoints with Q/K head normalization and original compact GGML layouts. The format reader also indexes split MoE models and reads individual expert matrices or embedding rows without loading the complete checkpoint. F32, F16, BF16, Q8_0, Q4_K and IQ4_NL are consumed directly by the shared packed-weight layer. Example commands use already available local files:

```sh
node src/cli.mjs native-gguf-info model.gguf --tensors
node src/cli.mjs native-gguf-project model.gguf projection.json
node src/cli.mjs native-gguf-moe qwen4-model.gguf moe-request.json
node src/cli.mjs native-gguf-recurrent qwen4-model.gguf recurrent-request.json
node src/cli.mjs native-gguf-qwen4-prefix qwen4-model.gguf prefix-request.json
node src/cli.mjs native-gguf-generate model.gguf generation.json
node scripts/benchmark-native-tensor-llm.mjs model.gguf '[785,6722,315,9625,374]' 4 auto
OMP_WAIT_POLICY=PASSIVE node scripts/benchmark-native-tensor-llm.mjs model.gguf '[785,6722,315,9625,374]' 4 auto --thread-sweep 1,2,4,8,4,2,1
```

The native Linux x64 build uses OpenMP for independent GGML output-column partitions. `GS_CODE_TENSOR_THREADS` sets a process thread budget; small projections may use fewer threads. The sweep compares every output logit against one-thread scalar execution, not just generated token IDs.

The projection request contains `tensor`, optional `slice` (outer indices, e.g. expert number), flat `input` values and optional `backend`. The generation request contains `promptTokens`, optional `maxNewTokens`, `backend`, `attentionBackend`, `stopTokens` and `pageTokens`. The sparse FFN request contains `layer`, flat `input` hidden rows and optional `backend`, `groupTokens`, `capacityBytes` and `repeat`. The Qwen4 adapter validates all routed/shared FFN parameters, loads only selected expert slices through a bounded content-addressed GGUF matrix cache, and groups tokens by expert. Reproduce the real-weight experiment and scalar comparison of all FFN layers with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-moe.mjs qwen4-model.gguf 0 4 5 67108864 auto --verify-all`. The recurrent request contains `layer`, `steps` (an array of flat hidden-row batches), and optional `backend` and `capacityBytes`. The shared `openNativeGGUFQwen4` adapter binds recurrent and sparse FFN components to one source and compact cache. Recurrent sessions support `step`, `fork`, `restore`, `reset` and detached state inspection. Reproduce all 30 recurrent-layer comparisons with `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-recurrent.mjs qwen4-model.gguf 3 5 67108864 auto --verify-all`. An independent original-weight verifier is `scripts/verify-qwen4-recurrent.py` (NumPy and a local GGUF reader). The Qwen4 adapter also binds all hyperconnection mixers and the hashed PLE table through the same source cache. The prefix request contains `steps` (batches of token IDs), optional `layerCount`, `backend`, `capacityBytes` and `groupTokens`. The consecutive recurrent prefix runs transactionally through embedding lookup, PLE, both mixers, recurrent state and MoE. Sessions support fork and restore without duplicating prior state. Run `OMP_WAIT_POLICY=PASSIVE GS_CODE_TENSOR_THREADS=2 node scripts/benchmark-native-tensor-qwen4-wide.mjs qwen4-model.gguf auto --verify-all` to reproduce all 81 mixer comparisons and exact three-layer token-prefix parity; `scripts/verify-qwen4-wide.py` independently checks the source weights and uint64 PLE hashing. The complete Qwen4 language session now composes all 40 layers, including selected paged QSA and a tiled classifier. `native-gguf-generate` dispatches by GGUF architecture and accepts Qwen4 `capacityBytes`, `tileColumns` and `groupTokens` in addition to token IDs, backend, page size and stop tokens. The canonical contiguous GDN layout follows llama.cpp b13001 rather than the earlier grouped IK variant. A real four-token greedy generation matched the independent b13001 reference; run `node scripts/benchmark-native-tensor-qwen4.mjs qwen4-model.gguf auto --verify-qsa` for generation and the actual-weight attention checks. GGUF generation currently accepts token IDs from an external local tokenizer. Qwen4 generation and its shared MCP dispatcher support opt-in `reusePrefix: true`: a model-owned cache restores complete hybrid checkpoints, including recurrent state, paged attention/indexes and PLE history. Compatible simultaneous steps also share a compressed causal forest by default, evaluating a common prefix once within the wave even without a retained checkpoint. Language handles are revisioned cursors over immutable canonical state nodes, not layer clones. Exact completed batch transitions can now be replayed in later waves from the same proven source node: the shared MCP step dispatcher enables this by default. Direct `stepBatch` and MCP generation expose `reuseTransitions`; MCP generation also enables it when `reusePrefix: true`. Transition receipts retain detached logits and routing, never another full state. Forks and restores move the cursor, and independently computed identical histories converge after exact visible-state comparison. Diverging histories or unequal numerical variants remain independent within the same model-local graph. Batch receipts distinguish submitted and evaluated rows, and `sharePrefixes: false` provides a direct independent-row comparison. `gs_language_model` with `op: "prefix-cache"` inspects or clears the shared retained payload. Checkpoints participate in the common resource pool; retained snapshots share physical buffers with forks. Existing weights are read without downloads, conversions or persistent copies.

The backend and weight storage are selected separately from tensor semantics. Prepared tensor schedules now bind immutable parameters once, verify buffer lifetimes, and reuse aligned working arenas across compatible decoder layers. Prepared WASM graphs now lower directly to executable WebAssembly using the verified memory layout and existing SIMD kernels. The default `--execution prepared` enables this lowering; `prepared-host` retains the same arena and host-dispatched schedule for differential checks, and `dynamic` retains the original interpreter. Explicit `--execution prepared-resident` selects WASM with a model-wide immutable parameter pool and shared scratch memory, eliminating repeated dense weight copies. Compatible CPU and WASM execution now reads the same primary immutable allocation, and the original GS-owned host buffer can be collected after migration. Incompatible overlapping pools are reported as replicas. The corresponding MCP execution field accepts the same choices. The Stories260K seven-round comparison reports 13.7–17.3 ms for 47 decode steps versus 8.3–9.3 ms in the independent C reference. These small-model results do not establish large-model throughput. Full-step machine-code fusion, broader model formats and GPU/NPU execution remain development stages. A model step can now be planned before tensor allocation via `gs_language_model` with `op: "plan"`. Optional `--memory-budget BYTES` on `native-llama2c` selects a feasible working-set strategy and splits large prompt prefills when needed. Standalone prepared arenas now participate in the shared disposable-resource pool; pressure releases their backing buffers and later runs rebuild them from the retained verified schedule and reusable code. The model budget includes a temporary cache-pressure target for this pool without changing its configured capacity. The common resource pool ranks measured retention utility by decaying estimated saved time per byte. Its automatic mode compares LRU and adaptive eviction on bounded metadata-only replays of eligible atomic demands and selects a policy using recent estimated restoration cost. Fixed policies remain available for differential evaluation. These measurements cover selected tensor payloads and estimated reservations, not total process RSS. See [native tensor computation](docs/ARCHITECTURE.md#native-tensor-computation).

### Native programs

```sh
npm run bootstrap:check
node src/cli.mjs native-check examples/native-wallet.gs --solver native
node src/cli.mjs native-optimization examples/native-wallet.gs src/selfhost/linear.gs
node src/cli.mjs native-emit-js examples/native-wallet.gs src/selfhost/linear.gs
```

The last command emits a JavaScript module with one entry table per input program. The other CLI reports use JSON. See `node src/cli.mjs --help` for the available commands and the generated reference for provider-specific details.

### Multilingual source views

A GS program has one canonical typed identity. A source view can present
and edit that program in the reader's language without copying the program
or changing its semantic hash. The default canonical source remains compact.
GS owns the built-in vocabulary, locale-preference selection, reversible
dictionary resolution, sparse source substitutions and coordinate mapping.
The host supplies system locale data, string coordinates and editor APIs.
Editor language generations reuse an immutable prepared dictionary across
drafts and pin translation analysis to exact source identity. The native
function compiler exposes a resident `createNativeSourceAnalysis` session:
unchanged declarations reuse their canonical typed functions and binding
observations when their actual signature and completed-body reads still
match. Generated steps and constructive results participate in the same
ordered replay and canonical reachability pass. Constructive synthesis
can wait on forward body dependencies without reparsing its typed
clauses. Tensor source analysis reuses independent immutable computations,
unchanged wire records and canonical JSON fragments; an unchanged
input/output graph retains its compiled identity. State, application,
relation and physical source models share incremental typed expression
observations. State compilation also reuses unchanged canonical
operations, and application compilation retains unaffected state and
projection components. The common
lexer rescans the changed region between authenticated unchanged delimiters;
the ordinary full parse remains available when a seam or an observation
cannot be reused. A new
authored name detaches the dictionary only when needed. Internal source
views retain changed coordinate spans; direct calls still return the
complete token map unless `includeSpans:false` is selected.

```json
{"locale":"ru","aliases":{"profit":"прибыль","revenue":"доход","costs":"расходы"}}
```

With this profile, `fn profit(revenue:int,costs:int)->int=revenue-costs;`
can be displayed as
`функция прибыль(доход:целое,расходы:целое)->целое=доход-расходы;`.

A single project profile can contain multiple languages and independent
declaration aliases. For example, two separate functions can both call a
local parameter "сумма" without conflating their canonical names:

```json
{"locale":"auto","profiles":{"ru":{"scopeAliases":{"net":{"amount":"сумма"},"tax":{"value":"сумма"}}},"zh-Hant":{"aliases":{"net":"淨額","tax":"稅額"}}}}
```

The client supplies `preferredLocales` or a manual `locale`. GS negotiates
the ordered preferences against built-in and project profiles, including
script and regional variants. An explicit locale always wins. The same
catalog works for custom languages, including private-use locale tags.
Traditional Chinese is selected for traditional-script locale preferences.

```sh
node src/cli.mjs native-source-view examples/native-wallet.gs profile.json
node src/cli.mjs native-source-import localized.gs profile.json
node src/cli.mjs native-source-switch localized.gs current-profile.json next-profile.json
```

The view returns source, locale, the reversible alias dictionary, original
Unicode names, occupied canonical names and token-coordinate spans. Import
compiles native function source with the ordinary compiler and returns its
canonical source and semantic hash. Switching projects the current edited
source, rather than translating the old display text into another language.
In a native MCP session use `gs_native_context` with a function selection
and `sourceView:{"locale":"ru"}`, or `gs_native_export` with
`format:"source",sourceView:{"locale":"ru"}`. Context retains its bounded
DAG fallback for canonical expression expansion. Typed parameter, local
binding and structural member labels are projected in selected signatures,
contracts and implementations; only the signatures of referenced functions
are resolved. The default context profile contains only the selected
view's reversible dictionary. Use `sourceView.profileMode:"full"` to
request the wider profile, and inspect `sourceViewScope` for its returned
scope. Pass the returned `sourceView` to `gs_native_preview` when
submitting a localized source delta. The ordinary revision and proof protocol
applies; structured goals and intendedChanges still use canonical names.
Use `includeSpans:true` to return the complete token-coordinate map. When
omitted, the MCP projection does not transmit it and uses only the sparse
change coordinates internally. Ordinary source transport is unchanged
when sourceView is omitted.

Built-in core-word profiles cover English, Russian, simplified and
traditional Chinese, Japanese, Korean, Arabic, Hindi and Hebrew. Additional
profiles use ordinary presentation data, without compiler changes. Unicode
identifier classification is owned by the GS source module
`src/selfhost/unicode.gs`, pinned to Unicode 17.0; it does not depend on
the executing host's Unicode property database. Newly authored Unicode names
retain their original spelling in `authoredNames`. Keep that metadata
when switching locale. NFC is implemented in GS using pinned Unicode 17.0.0
data. Locale negotiation still uses the host locale service.

The typed parser supports individual lexical binding labels, including
shadowed let and inline-step parameters. The model-independent
`gs_native_source_translation` tool and CLI
`native-source-translation <source.gs> <profile.json> [response.json]`
request missing labels and admit a model's response only as presentation
data after an exact source round-trip. A custom locale can also translate
the core vocabulary. Authored Unicode names remain translatable in another
locale. Functions, state and application models, relations, physical programs and
tensors use labels tied to observed typed source identities. Record fields
and choice cases are identified by their canonical structural owner type;
annotations, record constructors, dotted access and match cases share
those identities. Compatible structural edits can retain existing member
labels across source revisions, language switches and undo using the prior
canonical source as continuity evidence. Shared grammar words and unobserved source occurrences
retain the reversible lexical projection. The canonical compiler remains
authoritative.
Comments and text values remain unchanged.

The editable virtual-source adapter is available in
`integration/vscode`. Launch it with
`code --extensionDevelopmentPath=/path/to/gs-code/integration/vscode`.
It selects the editor locale on open, supports manual switching, retains
unsaved drafts across switches, and keeps each language generation's undo
stack independent. The translation command selects a connected model;
subsequent opens and language switches can reuse that selection via
`gsCode.autoTranslateNames`. The model receives a compact ordered name/type
request, not the complete program or long semantic IDs. Its default
natural-language response uses one translated name per line; ordered JSON
and explicit label dictionaries are also supported. The returned labels
are resolved against the exact source plan. The editor reuses previously
accepted translations across projects that share the same local GS evolution
directory when their typed descriptors agree. No model is needed for already
known unambiguous labels. CLI and MCP can select the same knowledge with
`sharedKnowledge:true`. Review a descriptor's label using
`native-source-knowledge request.json` or `gs_native_source_knowledge`.
This changes future reuse, not the existing per-file language profiles.
An installed adapter uses `gsCode.installationPath` for the GS installation.
The canonical file remains the only program on disk; file saves check
the original source hash and replace atomically. Run the actual extension
host integration suite with the additional argument
`--extensionTestsPath=/path/to/gs-code/integration/vscode/test-host.cjs`. See
[architecture](docs/ARCHITECTURE.md#reversible-multilingual-source-views).

### A change in GS Code

An agent can state the difference from an existing result. Suppose `can_post` initially returns `confirmed`. A positive client bid below the quoted rate should also qualify. The agent can request a verified preview from `gs_native_repair` with these arguments.

```json
{"expectedRevision":0,"goals":["can_post=before.result||bid>0&&bid<offer"],"brief":true}
```

A forward-result goal such as `fee=>x>=100?x+5:before.result` additionally derives independent goals for transitive direct result forwarders, substituting their typed argument projections. The semantic repair engine searches for a shared implementation change while checking other behavior. Conflicting exact target values on an overlapping baseline domain are reported with a concrete witness before repair search.

The target applies to the original input domain. The [resulting GS function](examples/native-posting.gs) uses zero for a missing bid. It computes a decision without sending a message. The preview carries its own ID, which `gs_native_accept` takes with the same expected revision. The [task protocol](docs/ARCHITECTURE.md#independent-task-intent) describes the evidence and how to reproduce the comparison.

### Direct goal-directed source repair (without MCP)

The hosted CLI can invoke the same typed synthesis and verification kernel directly:

```sh
node src/cli.mjs native-repair examples/native-posting.gs 'can_post=before.result'
```

For a fee function and its direct forwarders, two guarded result observations can be expressed without a repeated relation or JSON wrapper:

```gs
fee when x>=100=>x+5
fee when x<100=>before.result
```

These lower to the same canonical typed task as target-bound `{function,when,result,forward}` observations. Guards see only the existing typed inputs, not the previous or candidate result; the result expression may use `before.result`. `=>` derives corresponding goals for direct result forwarders. A guard alone does not require preservation of unspecified inputs of an intended changed function: explicitly state the complementary goal when that matters.

`native-repair <source.gs|-> <goal>... [--source | --output <new.gs>] [--evolution-store <directory>]` uses the existing private in-memory edit session, native proof backend and canonical source renderer. The input may be UTF-8 on stdin. The default receipt carries the baseline, goal and candidate identities, proof status and edited declarations, not the entire unchanged program. `--source` emits complete verified candidate source; `--output` atomically creates a new file without replacing an existing path, including the original source. By default it does not open a research store. An explicit `--evolution-store` enables the same local Evolution Protocol lookup and research capture used by the existing kernel; the command does not contact peers or publish changes to a shared program store. It withholds candidate output on a failed, conflicting or unestablished task; exit 3 indicates no verified solution, exit 1 indicates invalid input or I/O failure. All existing contracts and stated task goals must be proven and collateral changes resolved without unexpected effects. This is a direct hosted command, not complete self-hosted engineering or evidence of model-token savings. Reproduce the compact/structured task identity and independent posting/fee oracle comparisons with `node scripts/benchmark-native-agent-edit.mjs --direct-repair`. A DE3 run on 2026-12-16 matched 34,342 posting and 783 fee observations, with identical task and candidate identities between structured and compact goals. JSON goal payloads were 68 versus 44 bytes and 140 versus 56 bytes respectively. A separate isolated changing-goal run succeeded with MCP SDK, Z3 and TypeScript packages physically absent; a fresh native proof checked one obligation with zero external checks. The hosted route still requires Node.js and currently has a transitive Zod dependency, so this is not a fully dependency-free toolchain.

### Compact constructive development

A function with an exact constructive result does not need to repeat its implementation:

```gs
fn square(x:int)->int ensures result==x*x;
```

The compiler creates the same typed declaration as the explicit body `= x*x`. Other contract clauses still require ordinary verification. To update an existing program, request `gs_native_context` with `transport:"source"` for selected declarations, then submit only the changed bodies and new declarations to the existing preview tool:

```json
{"expectedRevision":0,"source":"total = subtotal(x)+fee(x); fn fee(x:int)->int ensures result==2*x;","goals":["total => 5*x"],"intendedChanges":["total","display"]}
```

The delta is parsed against the exact existing signatures. It retains existing contracts, supports forward references to new declarations, and produces the same canonical proposal as structured edits. Use `brief:true` for a compact successful proof report where the existing brief-evidence conditions hold; complete diagnostics remain available. The ordinary acceptance and multi-agent composition paths are unchanged.

### Shared lexical definitions

```gs
fn invoice(x:int,rate:int,fee:int)->int
  = let net=x*rate, total=net+fee in total+net;
```

A `let name=expression, ... in expression` definition names a typed computation in the existing semantic graph. Later definitions can reference earlier ones. Names are lexical aliases, not eager assignments: unused or unselected computations retain GS's ordinary demand semantics. The same expressions may be used in contracts and source deltas. Export of graph-native programs can introduce these names when this makes the source smaller without changing the canonical program identity.

### Inferred declarations and inline iteration steps

A function result type can be determined from its implementation or from a
uniquely typed mathematical result contract. Both forms compile to the same
canonical typed declaration as an explicit result annotation:

```gs
fn net(gross:int,fee:int) ensures result+fee==gross;
fn total(xs:ints,rate:int)
  = fold(xs,0,fn(a,v,i)=>a+v*rate);
fn scaled(xs:ints,rate:int)
  = map_ints(xs,fn(v,i)=>v*rate+i);
fn triangular(n:int)
  = iterate(n,0,fn(a,i)=>a+i);
```

The input-first iteration form derives the step parameter types from the
collection, seed and supplied captures. Explicit annotations and existing
named or step-first forms remain supported. The frontend derives lexical
captures, normalizes equivalent steps and uses ordinary typed declarations,
proofs and collection optimizations. A named computation retains its demand
semantics; explicitly supplied operands retain eager argument semantics.
Forward declarations are resolved using the same parser continuations.
Source export can recover inferred types and lexical captures while
preserving the exact canonical program. An ambiguous contract-only result
requires an explicit type, rather than an arbitrary type choice.

### Collection goals and streaming composition

```gs
fn invoice_total(xs:ints,rate:int)
  = sum(xs,fn(v)=>v*rate);
fn accepted(xs:ints)
  = filter_ints(xs,fn(v)=>v>0)
  ensures 0<=ints_len(result)<=ints_len(xs);
fn accepted_total(xs:ints)
  = sum(filter_ints(xs,fn(v)=>v>0),fn(v)=>v);
```

The contextual forms `sum`, `count`, `all`, `any` and `filter_ints` lower to
the existing typed fold. They supply the accumulator and its identity,
and infer the projection or predicate parameters from the input. Unused
trailing parameters may be omitted; explicit types and named steps remain
available. Text inputs are read as UTF-16 code units, and `filter_ints`
returns an integer collection. Existing declarations with these names
retain their ordinary meaning.

The compiler recognizes guarded sequence construction and can use a private
buffer or fuse a total, accumulator-independent producer into its consumer.
Each stage retains its own indices, and input operands retain their eager
evaluation order. The same induction establishes bounds on the result
length without assuming that every element passes the predicate. Source
export reconstructs the compact aggregate only when its canonical program
identity is preserved.

### Ordered mathematical relations

```gs
fn debit(balance:int,amount:int)->int
  requires 0<=amount<=balance
  ensures result==balance-amount
  = balance-amount;
```

Adjacent ordered comparisons lower to the existing lazy conjunction of typed relations. For example, `lo<=x<hi` has the same canonical identity as `lo<=x && x<hi`. Intermediate expressions are shared; source export recovers a chain where the same conjunction is represented. This syntax is available in expressions, contracts and task goals.

### Constructive result relations

An exact result can be specified implicitly, for example `fn net(gross:int,fee:int)->int ensures result+fee==gross;`. GS isolates the integer result with the same exact polynomial machinery used by the compiler. Existing functions can also be changed by describing a relation rather than implementing an algorithm:

```json
{"expectedRevision":0,"goals":["limit when high>=0: result>=0 && result<=high"],"maxCandidates":1}
```

The existing repair tool constructs a candidate that projects the old result onto the feasible guarded interval. It can combine several bounds and several functions under the ordinary site budget. All original task goals, contracts and unaffected behavior still require independent verification before the proposed edit can be accepted.

The same constructor also handles Boolean combinations of isolated integer bounds and Boolean results. New declarations may specify a feasible result without writing an implementation:

```gs
fn outside(h:int)->int requires h>=0
  ensures result < -h || result > h;
fn band(x:int)->int ensures result>=x && result<=x+2;
fn flag(x:int)->bool ensures (x>=0 && result) || (x<0 && !result);
```

For new integer and Boolean witnesses the deterministic starting values are zero and false; repair retains its original result wherever all active relations hold. Alternative integer witnesses are derived from comparison boundaries and neighboring integers, rather than searching source edits or expanding every combination of alternatives. The existing verifier establishes feasibility and contracts; an unsupported or infeasible relation is not a verified program. Compact source projection can omit generated bodies while preserving the canonical semantic identity.

### Universal typed sequences

```gs
fn accepted(xs:seq(record(amount:int,ok:bool)),minimum:int)
  = filter(xs,fn(v)=>v.ok&&v.amount>=minimum);
fn amounts(xs:seq(record(amount:int,ok:bool)))
  = map(xs,fn(v)=>v.amount);
fn revenue(xs:seq(record(amount:int,ok:bool)))
  = sum(xs,fn(v)=>v.amount);
```

A sequence can contain any one native type, including nested sequences
and records. Use `seq(text,"a","b")` or `seq(text)` for a typed empty
sequence. `seq(int)` and integer constructors/projections normalize to
the existing `ints` representation. Mapping infers its output element
type from the step; filtering preserves the input type and order, and
folding and reductions consume the same typed elements. Use
`seq_len`, `seq_get`, `seq_concat`, and `seq_set` for ordinary
sequence operations. The existing `ints` physical optimizations remain
available. `map` and `filter` are contextual names; the lossless
export also uses their unambiguous `seq_map` and `seq_filter` spellings.

### Exact wide integer machine execution

Ordinary GS arithmetic can use the packed exact integer ABI without
changing the declaration:

```gs
fn product(x:int,y:int)=x*y;
```

```sh
node src/cli.mjs native-machine example.gs product --integer-arena '{"x":1024,"y":1024}'
```

The physical projection derives a limb extent for every intermediate
from the input bit capacities, shares identical computations and reuses
storage after last use. Shared conditional demand skips unselected
arithmetic transitions. The source-owned integer kernel selects
schoolbook multiplication or subtractive Karatsuba based on capacity,
significant lengths and occupied limbs. Recursive products share one
scratch extent. The kernel is compiled directly to x86-64 or WASM.
The programmatic
`prepareNativeIntegerArena` selects capacities from actual arguments;
`packNativeIntegerArena` and `unpackNativeIntegerArena` marshal the
same signed exact values. Fixed records and choices (including nested
records and choices) use the same canonical physical coordinates,
with per-field capacities if desired. For a parameter `order`, an
`argumentBits` entry such as `{"order":{"price":256,"quantity":64}}`
specializes the two fields independently. The ordinary scalar machine
ABI is unchanged.

For a standalone Linux x86-64 executable use
`compileNativeIntegerArena(program, name, {target:"linux-x86_64-elf", argumentBits:130})`.
The artifact contains an ELF image, the canonical arena descriptor and
a reproduced region manifest. Its stdin frame is a little-endian u64
word count followed by the packed u16 arena from
`packNativeIntegerArena`; stdout returns the updated arena for
`unpackNativeIntegerArena`. The ELF entry checks the fixed physical extent.
`verifyNativeLinuxIntegerArena(program, name, image, options)` reconstructs
the same projection and independently decodes the executable envelope
and checks its machine body. This reuses the existing GS limb engine and
region compiler; it is not a second integer representation. The physical
capacity is selected per artifact, rather than imposing a fixed-width
source integer type.

The same exact arena accepts recursively structured sequences, records,
choices and UTF-16 text:

```gs
fn revenue(xs:seq(record(price:int,quantity:int,active:bool)))
  = sum(filter(xs,fn(r)=>r.active),fn(r)=>r.price*r.quantity);
```

Set the physical `collectionLengths` capacity per sequence argument
when calling `compileNativeIntegerArena` or
`compileNativeMachine(...,{integerArena:{argumentBits,collectionLengths}})`.
The capacity is a packed-memory bound, not a source type or a
required actual sequence length. `prepareNativeIntegerArena` infers
both lengths and per-coordinate magnitudes from admitted values.
The native kernel traverses the actual length, derives finite
accumulator capacities, and streams private map/filter chains into
their consumer without allocating whole intermediate collections.
Nested collections use the same value layout, and a variable choice
uses one shared payload extent for its active alternative. For example:

```gs
fn total(rows:seq(ints))=sum(rows,fn(row)=>sum(row,fn(v)=>v));
fn flatten(rows:seq(ints))=fold(rows,ints(),fn(a,row)=>ints_concat(a,row));
```

For explicit nested capacity maps, `collectionLengths:{rows:{"":100,"$item":20}}`
admits up to 100 rows of up to 20 integers, and
`argumentBits:{rows:{"$item":256}}` selects the integer extent.
The outer sequence's element bit coordinates retain their established
relative paths; deeper sequence elements use `$item`. For a record
with a sequence field `lines`, the length path is `lines` and the
element bit path is `lines.$item`. Preparation from actual arguments
requires no such capacity declarations.

For repeated invocations, the machine API can retain a resident exact
executor rather than preparing a fresh arena and machine module for
every call:

```js
import {compileNative} from "./src/native-language.mjs";
import {createNativeIntegerExecutor} from "./src/native-machine.mjs";

const program = compileNative("fn squares(xs:ints)=map_ints(xs,fn(v)=>v*v);");
const executor = createNativeIntegerExecutor(program, "squares");
executor.run({xs:[3n,5n]}); // [9n,25n]
executor.run({xs:[1n << 256n]});
console.log(executor.stats);
executor.release();
```

The WASM executor selects a fitting compiled specialization, grows a
shared private linear memory when necessary, and writes admitted inputs
directly into it. It can reclaim excess memory after sustained smaller
invocations while retaining the compiled modules for later reuse.
Initial physical capacities are optional hints; the mathematical GS
declaration and its exact result do not change. The resident executor
also lets generated WASM reserve its workspace and grow a large
terminal collection only as the result is actually written. Direct
callers may request `growMemory:true` in `compileNativeIntegerArena`
for WASM and pack only its admitted input prefix using
`packNativeIntegerArena(artifact,args,{inputOnly:true})`.
After invoking the entry, reacquire the memory view: growth can detach
its old buffer. For lazy-tail artifacts, unpack the committed extent
(up to the descriptor's logical arena size), not a fabricated padded
result. The existing fixed-buffer x86-64 interface is unchanged.

For ragged inputs such as `seq(ints)`, `seq(text)` and sequences
of fixed-coordinate record rows, preparation from actual arguments
can choose a compact relative-offset directory. This stores the
actual row payloads instead of reserving the longest row for every
element. The same machine representation works on x86-64 and WASM.
The explicit `compactInputs:{rows:payloadWords}` option supplies
an aggregate payload capacity in u16 words when preparing reusable
physical artifacts; the individual length and bit capacities still
describe the admitted row types. `compactInputs:{}` selects the
ordinary rectangular comparison route. Relative directories can be
copied into records or captured machine regions without rebasing
their offsets, and flattening can use the aggregate item bound.
Nested directories can also be selected recursively: a path map
such as `compactInputs:{rows:{"":payloadWords,"$item":innerWords}}`
specifies the aggregate budget at each sequence level. The deeper
directory stores only its actual offset table and child payloads.
Supported map/filter, concatenation, selection and replacement
stages can construct owned compact results without materializing
a rectangular intermediate. Large terminal compact results use
the existing growing WASM workspace.

### Typed alternatives and exhaustive matching

```gs
fn amount(r:choice(ok:int,error:text))
  = match(r,ok(v):v,error(e):0);
fn success(x:int)
  = variant(choice(ok:int,error:text),"ok",x);
```

A choice contains exactly one named alternative and its typed payload.
Alternative order is canonical. Match covers every alternative with one
result type, using local payload bindings and lazy branches. It lowers to
ordinary conditional and projection nodes. Choices can be nested in
records and sequences, transported as `{tag,value}`, and verified using
the existing exact algebra. `is_case` and `case_get` expose the underlying
total tag test and fallback projection.

Universal map/filter/fold pipelines can share a traversal, including
multiple reductions over the same producer. The physical record compiler
accepts recursively typed collections, including choices and UTF-16
texts, for scalar reads, recursive equality and nested reductions.
Field coordinates and nested span layouts follow the canonical type.
For a finite physical domain, `compileNativeRecordBuffer` emits either
WASM or direct x86-64 code, and `packNativeRecordRegion` admits values
using the same typed layout. Text slices and concatenations can serve
scalar demands without materializing a string.

With `materialize:true`, collection-valued entries produce packed
results directly in the same region. For example:

```gs
fn process(xs:seq(record(n:int,name:text)))
  = map(filter(xs,fn(r)=>r.n>=0),fn(r,i)=>record(n:r.n+i,name:r.name));
```

The entry takes the input count, an output-base offset and its ordinary
scalar arguments. Its `$measure` companion computes the exact ending
offset without writing. The ordinary entry preflights size and field
domains, then publishes the root offset/count descriptor at outputBase.
Unchanged admitted spans can be shared with the immutable input prefix.
`unpackNativeRecordRegion` reads either an input collection or a
published result using the artifact's typed layout. The source language
does not acquire physical capacity bounds; the finite domain belongs
to the selected machine projection.

### Named structural products

GS records are immutable structural values with named, recursively typed
fields. Field order does not change a record's type. A call-free record
constructor is also canonicalized by field name, while effectful
evaluation order is preserved.

```gs
fn split(x:int,y:int)
  -> record(a:int,b:int)
  ensures result.a+result.b==x
  ensures 2*result.a+result.b==y;
fn account(balance:int,name:text)
  = record(balance:balance,name:name,active:true);
```

Use `value.field` or `field(expression,"field")` to project a field.
Records share the native expression graph, typed value codec, mathematical
witness construction, verified edit pipeline, interpreter, JavaScript
emitter, state journal and derived-view system. Independent integer and
Boolean reductions in a named record can share one traversal.

### Constructive products and shared aggregate passes

A fixed integer product can be defined by simultaneous relations on its
components, without explicitly implementing the solution:

```gs
fn split(x:int,y:int)
  ensures ints_len(result)==2
  ensures ints_get(result,0,0)+ints_get(result,1,0)==x
  ensures 2*ints_get(result,0,0)+ints_get(result,1,0)==y;
```

The constructive path eliminates unit pivots using the existing exact
integer algebra and shares solved expressions. Component goals use this
same mechanism for verified edits. Fixed product contracts, task predicates
and behavioral comparisons over scalar inputs can use ordinary scalar
proof certificates, including nontrivial input domains.

Independent total integer reductions in an `ints(...)` result can share
their input traversal automatically:

```gs
fn statistics(xs:ints)
  = ints(sum(xs,fn(v)=>v),
         count(xs,fn(v)=>v>0),
         sum(xs,fn(v)=>v*v));
```

Identical reductions share one accumulator. Different inputs are grouped
independently, and existing closed forms keep their cheaper route. The
streaming plan preserves each source's indexing and eager evaluation of
potentially partial operands.

### Collaborative native development without working copies

Initialize one shared directory store and connect independent agents to it:

```sh
node src/cli.mjs native-store-init /tmp/gs-project examples/native-wallet.gs --graph
node src/mcp-stdio.mjs --native-store /tmp/gs-project
```

Native directory previews are saved as content-addressed semantic deltas, with a durable `handoffId`. Other agents can discover outstanding work via `gs_native_memory` with `{"state":"pending"}` and integrate a selected proposal via `gs_native_integrate` with `{"handoffId":"<id>"}`. The integration verifies the combined program and declared intent against the latest head; conflicting proposals remain recoverable. An atomic receipt makes repeating the same integration idempotent. For a group of proposals, call `gs_native_compose` with `{"handoffIds":["<id1>","<id2>"]}`; the kernel verifies the original goals together and publishes a single revision. When necessary, it attempts common-baseline goal-directed synthesis, preserves independently mergeable edits, and reports replaced or provably redundant operations. Use `previewOnly:true` to inspect the composition without publishing. No Git branches or duplicate project trees are required for this native workflow. A completed task remains historical by default. Use `gs_native_active_goals` to discover ongoing mathematical obligations and `gs_native_goal_update` to activate or retire an explicitly selected task. The native publication tools also accept `goalChanges`, for example `{"activate":["<new-task-id>"],"retire":["<previous-task-id>"]}`, to change the implementation and its ongoing goals in the same revision. The native program and agent-memory journals automatically pack sealed ranges of 32 revisions into verified compressed records while retaining every logical revision and task identity. Identical canonical goal definitions and edit operations are shared across distinct durable records. Distinct typed goals and typed edit operations can also share canonical expression subgraphs through references to earlier materialized roots, including already committed program objects. Large program records support direct ordinal-page reads of shared historical expressions without inflating the whole record. On larger histories, compact verified-prefix indexes can restore the agent-memory and program-object catalogs without replaying the sealed record bodies; new records are indexed incrementally. Use `gs_native_storage`, `node src/cli.mjs native-store-storage <directory>` or `node src/cli.mjs native-store-compact <directory>` to inspect and compact physical history. See [durable semantic agent memory](docs/ARCHITECTURE.md#durable-semantic-agent-memory) and [native semantic storage](docs/ARCHITECTURE.md#native-semantic-storage).

Obsolete proposals can be retired or restored with `gs_native_handoff_update`, for example with `{"expectedRevision":1,"handoffChanges":{"retire":["<handoff-id>"]}}`; use `restore` inside `handoffChanges` to return a proposal to outstanding work. Publication tools accept the same disposition changes in `handoffChanges`, together with ongoing goal changes. `gs_native_memory` distinguishes `pending`, `integrated` and `retired` proposals. A pending queue is maintained incrementally from existing receipts; exact same-baseline repair tasks can share pending semantic solutions through local kernel-owned work coordination. Reused candidates undergo normal program, intent and active-goal verification; `reusePending:false` requests independent repair search. Retirement preserves history. To remove selected unwanted pending or retired proposal bodies permanently, use the same API with `handoffChanges:{"forget":["<handoff-id>"]}`. The atomic lifecycle receipt preserves only the forgotten identity and its disposition, while the agent-memory journal materializes its retained semantic records, re-interns shared fragments and releases the replaced physical prefix. Accepted revisions and original task definitions remain intact. The forgotten identity can be queried directly; repeated publication does not resurrect it. Publication tools can forget obsolete alternatives while accepting a replacement in the same program revision. `gs_native_storage` with `compact:true` resumes interrupted physical reclamation. A durable taskId remains usable after later revisions: relative goals retain their original baseline, and compatible pending edits are merged and verified against the current head. Materialized durable previews share the existing resource budget; an evicted preview keeps its handle and can reconstruct its exact candidate on demand. Use includeResources:true on gs_native_status to inspect preview residency.

Task definitions can also be explicitly forgotten through `gs_native_goal_update` with `{"expectedRevision":2,"goalChanges":{"forget":["<task-id>"]},"previewOnly":true}`. The preview reports active goals, accepted receipts and retained handoffs that still reference each task. Include `retire` for an active goal and `handoffChanges.forget` for selected dependent proposals to remove those references in the same revision. Omit `previewOnly` to publish. Unreferenced definition bodies and their unique fragments are reclaimed; exact accepted history and shared fragments remain. The same task-retention request is available to publishing tools.


### Portable semantic applications

A single GS source can describe exact state transitions, derived values and a
typed visual composition. The compiler validates all presentation bindings
against the same state and operation model. Browser, terminal and native desktop targets
consume the same presentation graph and transaction contract; a design-only
change does not change the database identity.

State verification derives independent mathematical domains from the
actual invariant coordinate graph. Operations close through every
connected invariant they observe or change, while unrelated domains
retain their frames and reuse the existing authenticated proof cache.
A synthetic 64-component application established 128 obligations;
adding a component and reversing field order required only two new
obligations, and editing one operation required only one. The 65-field
example used 260 relation parameters rather than 8,580. The ordinary
`native-state-check` report includes the derived `proofScopes` and
operation scopes. Global feasibility is still established and local
counterexamples are extended and replayed against the complete state.
State model identities and durable storage remain unchanged.

The constructive ledger example declares its initial state, invariants,
operation guarantees, reactive values and freely composed interface in one
GS source. Start a new durable application directly:

~~~sh
node src/cli.mjs native-app-serve examples/native-ledger-synthesis.gs ledger-state 8080 --state-backend tree
~~~

A declaration such as `state balance:int = 120000;` supplies a typed
genesis default. Complete source defaults automatically create an absent
store; reopening keeps the committed revision. An optional initial JSON
can supply other values or override defaults during explicit initialization.
The state model and application contract identities describe ongoing
behavior, independently of the initial values chosen for new instances.
The same initialization mechanism is used by native state tools, the
browser, terminal and desktop application adapters.

When the state model changes, GS derives a simultaneous typed transformation
from same-name fields and initial expressions of new fields. Preview and stage
an evolved application from an exact source revision:

~~~sh
gs-code native-state-evolve next.gs old.gs old-state next-state --source-state-backend tree --preview
gs-code native-state-evolve next.gs old.gs old-state next-state --source-state-backend tree --expected-revision 1
~~~

The destination defaults to the native tree backend. For renamed or
transformed fields, an optional `--mapping mapping.json` supplies expressions
such as `{"balance":"before.cash"}` in the typed old-state scope. A new field
without an initial expression needs an explicit value. The independent
verifier checks destination invariants over the old admissible state space.
It reuses the same independent source-domain obligations as ordinary
state verification. Target invariants that pull back to identical typed
source facts are inherited directly; other target predicates use only
their connected source coordinates and the required destination equations.
The `proofScopes` report distinguishes inherited invariants, new
obligations, cache reuse and complete-relation fallback. A synthetic
256-field application reused all 256 source-domain certificates;
adding a field, renaming and reversing the existing fields required
only one new proof. An operation-only upgrade inherits all unchanged
invariants. The actual pinned state is admitted separately. A universal counterexample
does not invalidate a concrete snapshot satisfying all new invariants.
The result distinguishes these two guarantees. The destination's immutable
genesis records the source model, revision, state fingerprint and canonical
transformation identity. This stages a separate instance; it does not switch
a running service or copy source commits made after the pinned revision.

For a locally coordinated application, the versioned host performs that
publication boundary directly. The store may be a new directory or an
existing native tree store with committed state:

~~~sh
gs-code native-app-serve app.gs app-store 8080 --versioned
~~~

After changing the source, send SIGHUP to the running host process, or call
the versioned HTTP adapter's host-side `upgrade(model, {mapping})` method.
The active model remains available during proof preparation. The final
synchronous publication pins the latest accepted state, stages the new
generation, validates authority bindings and commits one version record.
Live tree evolution carries admitted typed values directly, rather than
serializing a flat snapshot and rebuilding its collections. Exact inherited
invariants and coordinate identities are retained; other expressions and
invariants are evaluated on the actual pinned state. The new genesis binds
the exact physical tree root and its identity scheme. Existing flat
evolution receipts and earlier lineage records remain readable. Shared
immutable blocks are linked and verified through one canonical reachable
graph traversal; different inodes and cross-device copies receive the
necessary independent verification. The listener stays open; stale contract requests receive the existing
revision/contract conflict response. The browser loads the current contract
after a contract-change response without replaying the rejected operation.
A presentation-only change reuses the
same state generation without inventing a new state revision. A restart
uses the committed version, even when the startup source file differs.

Tree-to-tree evolution directly reuses verified immutable collection
directories. Same-filesystem block names are hard links to the same inode,
including packed blocks. Independently maintained generations retain their
own names; packing does not create replacement copies of externally shared
inodes. Cross-filesystem transfer falls back to verified block copying.
A measured 32,768-value collection with 55 logical block names occupied
126,976 allocated block bytes before publication and the same 126,976 bytes
across both generations after publication.

Existing native tree stores are adopted at their exact current revision
in place, retaining their original state blocks and journal. All current
tree writers participate in the publication boundary: a per-generation
binding resolves the same durable version selector, and the final selector
commit excludes concurrent state writers through the existing intent
rendezvous. A competing write during optimistic staging invalidates the
prepared pin instead of being lost. The retired generation remains readable
for audit and recovery, but cannot accept a successor transaction under
the obsolete application model.

Standard state MCP sessions follow that same selector when connected to the
application root:

~~~sh
gs-code-mcp --native-state app.gs --state-store app-store --state-backend tree
~~~

A session opened before in-place adoption discovers the publication journal
on its next state tool call. After a model change, the existing session
loads the active model and generation; the ordinary revision checks still
apply to mutations. The application source passed at startup is used before
publication exists; published source is recovered from the selector.

This is a local single-coordinator publication boundary, not a distributed
cluster cutover. During synchronous staging and commit, requests through
the host may wait for the event loop. The protocol coordinates writers
using the current GS runtime; older binaries or direct filesystem
modifications do not participate. In-place adoption applies to native
tree stores. Other storage formats retain their separate migration path.

Independent application sources can also be linked into one semantic
state space. In `examples/native-commerce.gs`, the existing constructive
ledger and a separate order component are integrated with ordinary GS
declarations:

~~~gs
compose;
use ledger "native-ledger-synthesis.gs";
use orders "native-order-component.gs";
share balance = ledger.balance, orders.available;
flow settle(amount:int)
  call ledger.transfer
  call orders.book;
~~~

A shared coordinate is one typed field, not replicated state. Unshared
coordinates and declarations receive stable component-qualified names
(`ledger__savings`, for example). Matching flow arguments are inferred
from their declared names and types; explicit call arguments can be
ordinary GS expressions, evaluated against the current intermediate
state. The composite transition preserves the guards, frame equations,
intermediate invariants and guarantees of the ordered component calls.
The compiler verifies the linked model, rather than assuming that a
component proof in isolation establishes compatibility with another
component's invariants.

Long workflows retain shared typed local coordinates, not recursively
duplicated expressions. The existing expression graph evaluator demands
and shares intermediate values across guards and updates. The linker
can eliminate affine intermediate coordinates using exact integer
algebra. In a measured 2,048-step doubling example the compiled operation
fell from 325,381 bytes in the compact general encoding to 1,716 bytes,
with one final multiplication and a proven final contract. A nonlinear
4,096-step example retained one definition per step and executed each
demanded definition once. Captured V1 and V2 compositions retain their
prior identities; current source authoring uses V3.

A counted call eliminates the need to author each repetition:

~~~gs
flow transfer_many(amount:int,times:int)
  call ledger.transfer repeat arg.times;
~~~

The count is evaluated against the state at entry to the repeated call.
Ordinary call arguments still observe each intermediate state. A closed
count can power a simultaneous affine transformation by binary
composition, or use a direct translation quotient. Runtime counts use
the parameterized affine translation where applicable and otherwise
compile the typed step into the existing pure GS recurrence kernel. A
zero count does not invoke the component; a negative runtime count
rejects the transaction. Intermediate guard truth is preserved by exact
predicate stability, endpoint comparisons for affine translations, or
the admitted transition carried by the recurrence itself. A failed step
becomes an absorbing rejected state; earlier rejection does not demand
a later expensive recurrence. Only the final admitted state is
published. Counts do not expand the source graph.

In `examples/native-ledger-repeat.gs` the constructive ledger is reused
without new transfer implementation code. A single generated form
accepts a mathematical integer repetition count, including counts beyond
64 bits. One measured static transfer of 10^24 repetitions compiles to
3,365 operation bytes, with a proven final contract. Parameterized
translations retain runtime obligations where symbolic verification is
undecided.

~~~sh
gs-code native-app-ir examples/native-ledger-repeat.gs
gs-code native-app-serve examples/native-ledger-repeat.gs counted-state 8080 --versioned
~~~

The nonlinear example `examples/native-accumulator-repeat.gs` reuses a
component that adds the current index squared and advances the index by
one. GS derives the existing polynomial observable closure and evaluates
10^24 repetitions without enumerating them. Both its index and complete
sum-of-squares postconditions are proved through deterministic scalar
projection and exact scaled Boolean observations. The verifier clears
positive denominators at comparisons instead of requiring each
intermediate polynomial to have integral coefficients. The resulting
observation certificate is independently replayable; proven guarantees
are discharged at runtime. Unknown obligations retain runtime verification.

Proved operator periods now reach native machine lowering as well.
A bounded signed alternating-state recurrence compiles to 26, 18 and
28 bytes on x86-64, ARM Thumb and RISC-V respectively, with independently
verified machine bytes and actual execution on x86-64.

~~~sh
gs-code native-app-ir examples/native-accumulator-repeat.gs
gs-code native-app-serve examples/native-accumulator-repeat.gs accumulator-state 8080 --versioned
~~~

A composition can add closed initial values, invariants, derived views,
flow guarantees and the ordinary free-form `screen` presentation.
Conflicting defaults on an explicitly shared field can be resolved by an
`initial field = expression;` declaration. Component imports are resolved
relative to the containing source file; the publication captures their
actual source contents, allowing recovery without the authoring files.

~~~sh
gs-code native-app-ir examples/native-commerce.gs
gs-code native-state-check examples/native-commerce.gs --solver native
gs-code native-app-serve examples/native-commerce.gs commerce-state 8080 --versioned
~~~

The existing application and state MCP contracts expose the link
descriptor, including coordinate aliases, component operations and
workflows. In the example, five logical fields become four physical state
fields. The same operation can be previewed and committed through the
generated browser UI, HTTP, CLI or standard state MCP tools. A component
edit can be published without editing the composition file. This is local
semantic composition over one transactional state space, not an atomic
protocol across independent remote services.

~~~gs
screen "Ledger";
grid summary "Portfolio" 4 min 180 gap 16;
  value total "Total funds" view.total span 2 tone hero;
  value cash "Available balance" state.balance;
  value savings "Savings" state.savings;
end;
section activity "Manage account";
  action move "Move funds" transfer when view.available;
end;
end;
~~~

~~~sh
node src/cli.mjs native-app-ir examples/native-ledger-app.gs
node src/cli.mjs native-app-init examples/native-ledger-app.gs ledger.sqlite examples/native-ledger-app.initial.json
node src/cli.mjs native-app-serve examples/native-ledger-app.gs ledger.sqlite 8080
node src/cli.mjs native-app-terminal examples/native-ledger-app.gs ledger.sqlite
node src/cli.mjs native-app-desktop examples/native-ledger-app.gs ledger.sqlite
node --test test/native-presentation.test.mjs
node integration/native-app/browser.mjs
node scripts/benchmark-native-presentation.mjs 10000 1000
node --test test/native-layout.test.mjs
node scripts/benchmark-native-layout.mjs 10000 300
~~~

The browser implements responsive composition, system light/dark themes,
reduced-motion preferences and selective DOM updates. The terminal provides a
second interactive target with the same operation semantics and conditional
presentation. The native desktop target renders real Tk windows without a
browser or HTTP; Python with Tk is the reference presentation dependency.
Use GS_CODE_DESKTOP_PYTHON to select the interpreter if needed. The portable
client replica validates revision-bound deltas and updates only affected
presentation slots. Additional native desktop, mobile and device-specific
renderers can consume the same versioned local renderer protocol.
Grid minimum widths, gaps and child spans are typed presentation geometry.
The common GS geometry kernel is compiled to JavaScript and exact scalar
Python, with incremental placement reused across same-band resizes.
See [canonical responsive geometry](docs/ARCHITECTURE.md#canonical-responsive-geometry).

A GS scene can also declare reactive vector primitives. The same exact
geometry kernel is compiled for SVG and native Tk Canvas; state-bound
coordinates and visibility update only dependent shapes. For example:

~~~gs
scene signal "Signal activity" 320 112;
  rect track 0 24 320 52 "#c5dadd";
  rect fill 0 24 view.fill_end 52 "#176f67" animate 900 smooth;
  line axis 0 86 320 86 "#53737c" stroke 2;
  ellipse marker view.marker_left 78 view.marker_right 94 "#da823c" when state.live animate 900 smooth;
end;
~~~

Run the [signal monitor](examples/native-vector-app.gs) on either target:

~~~sh
node src/cli.mjs native-app-init examples/native-vector-app.gs signal.sqlite examples/native-vector-app.initial.json
node src/cli.mjs native-app-serve examples/native-vector-app.gs signal.sqlite 8080
node src/cli.mjs native-app-desktop examples/native-vector-app.gs signal.sqlite
~~~

See [reactive vector scenes](docs/ARCHITECTURE.md#reactive-vector-scenes)
for semantics, independent parity tests and the measured sparse-update experiment.
The optional animate clause defines a duration in milliseconds and an
exact linear or smooth phase curve. Motion retargets from its sampled
position, and only active timelines consume frame work. See
[semantic motion](docs/ARCHITECTURE.md#semantic-motion). See [portable semantic presentation](docs/ARCHITECTURE.md#portable-semantic-presentation).

An optional six-component affine matrix transforms a primitive after local
geometry and motion evaluation. Matrix coefficients use exact units of 1/1024
and translations use logical pixels:

~~~gs
rect arm 20 20 state.reach 40 "#176f67" transform 0 -1024 1024 0 state.shift 0 animate 600 smooth;
~~~

Run [affine geometry](examples/native-affine-app.gs) with the same application
commands and [initial state](examples/native-affine-app.initial.json).
See [affine geometry](docs/ARCHITECTURE.md#affine-geometry) for coordinate
semantics, clipping, retained path reuse and measured evidence.

The same GS scenes also run on a dependency-free software pixel backend
(apart from the current Node runtime). Export a committed scene to PNG:

~~~sh
node src/cli.mjs native-app-init examples/native-affine-app.gs drawing.sqlite examples/native-affine-app.initial.json
node src/cli.mjs native-app-raster examples/native-affine-app.gs drawing.sqlite drawing frame.png --width 400 --height 280
~~~

The browser application can select its CPU raster presentation on page
load with the URL fragment #renderer=raster. Canvas is used only to
copy changed RGBA tiles to the display. See
[software rasterization](docs/ARCHITECTURE.md#software-rasterization).

Materials are part of GS scene semantics. For example, a gradient axis
and opacity may both depend on typed application state:

~~~gs
rect fill 16 16 state.reach 54 gradient 16 16 state.endpoint 54 "#ffd083" "#e97a56" opacity state.alpha animate 600 smooth;
~~~

[Material studio](examples/native-material-app.gs) runs on the shared
software framebuffer in the browser and Tk desktop (and exports PNG).
Use the existing native-app-init, native-app-serve, native-app-desktop
and native-app-raster commands with its
[initial state](examples/native-material-app.initial.json).
See [semantic materials](docs/ARCHITECTURE.md#semantic-materials).

The raster target adapts to the measured window and browser device pixel
ratio without restarting logical geometry, material state or animations.
Use `#renderer=raster&resolution=logical` for a fixed logical-size browser
framebuffer. See [adaptive raster resolution](docs/ARCHITECTURE.md#adaptive-raster-resolution).

Cubic curves retain four ordered control points and adapt their contours
to the physical raster grid. For example:

~~~gs
bezier ribbon 16 100 35 4 state.reach 4 192 100 "#ffd083" animate 600 smooth;
~~~

The [curve studio](examples/native-curve-app.gs) adds reactive matrices,
gradients, opacity and an adaptive rational ellipse. Use the existing
application commands with its [initial state](examples/native-curve-app.initial.json).
See [adaptive mathematical curves](docs/ARCHITECTURE.md#adaptive-mathematical-curves).

Compound paths combine independently retained closed contours with one
material and even-odd or nonzero winding fill:

~~~gs
path ring "#176f67" fill evenodd;
  move 0 0; line 100 0; line 100 100; line 0 100; close;
  move 25 25; line 75 25; line 75 75; line 25 75; close;
end;
~~~

The [path studio](examples/native-path-app.gs) combines reactive cubic
segments, a hole, disconnected geometry, materials, transforms and motion.
See [compound paths](docs/ARCHITECTURE.md#compound-paths).

Free visual composition compiles spatial equalities between semantic
occurrences instead of prescribing a grid or widget template:

~~~gs
compose workspace "Workspace";
  value balance "Balance" state.balance;
  action move "Transfer" transfer;
  arrange 650;
    3 * balance.width == 2 * frame.width;
    move.left == balance.right + 12;
    move.top == balance.top;
  end;
  arrange 0;
  end;
end;
~~~

Unspecified degrees of freedom receive deterministic preferences. Each
arrangement is compiled once into exact parametric formulas; both browser
and native desktop measure their content and evaluate those formulas.
[Ledger Flow](examples/native-ledger-flow.gs) demonstrates a different
visual composition of the existing ledger state and operations.
See [free visual composition](docs/ARCHITECTURE.md#free-visual-composition).

Weighted creative preferences can combine freely within a composition:

~~~gs
arrange 0;
  prefer side_by_side 10;
    2 * balance.width == frame.width - 12;
    move.left == balance.right + 12;
    move.top == balance.top;
    balance.width >= 180;
    move.width >= 180;
  end;
end;
~~~

The compiler explores compatible preference bundles, derives feasible
width intervals, and retains executable alternatives. The target checks
measured content and selects the highest-ranked feasible compiled plan.
[Ledger Synthesis](examples/native-ledger-synthesis.gs) uses three
preferences to obtain four different effective arrangements without
author-specified width breakpoints. See [weighted visual synthesis](docs/ARCHITECTURE.md#weighted-visual-synthesis).

Agents can render and inspect every retained composition in an isolated
Chromium review. For example:

~~~sh
printf '%s\n' '[{"id":"wide","width":1280,"height":900,"state":{"balance":"120000","savings":"80000","frozen":false}}]' |
  node scripts/review-native-visual.mjs examples/native-ledger-synthesis.gs - flow
~~~

The review emits semantic findings, actual geometry and hit-test
observations, screenshot identities, and a recommendation for each
tested environment. Pass a case JSON file instead of stdin to compare
multiple viewport, theme, density and state combinations; optional
`--images directory` retains the viewport screenshots. Temporary
profiles and isolated application stores are discarded by default.
See [rendered visual evidence](docs/ARCHITECTURE.md#rendered-visual-evidence).

A revision round uses actual selected-render observations to propose
localized algebraic repairs, compare their real rendering against the
same cases, and return a revised typed application model. For example:

~~~sh
printf '%s\n' '[{"id":"wide","width":1280,"height":900,"state":{"count":"0"}},{"id":"narrow","width":390,"height":850,"state":{"count":"0"}}]' |
  node scripts/revise-native-visual.mjs examples/native-visual-repair.gs - lab
~~~

An agent can also supply arbitrary preference-bundle edits through
`--proposals proposals.json`. The report identifies retained and changed
relations, the per-case observations and the recommended model, when
an improvement was observed. See [visual revision](docs/ARCHITECTURE.md#counterexample-guided-visual-revision).

The revision CLI now reuses locally learned visual relation deltas
across applications. It uses the common evolution directory's
visual-knowledge journal, with a fresh rendered validation of the
current model. Use `--knowledge directory` for another evolution root,
`--explore` to continue the bounded search even after a learned repair
passes, or `--no-knowledge` for an independent comparison.
See [visual knowledge](docs/ARCHITECTURE.md#portable-visual-knowledge).

A keyed visual projection instantiates an arbitrary composed subtree
once per distinct exact integer key. For example:

~~~gs
repeat entities "Entities" view.entities;
  compose card "Entity";
    value identity "Entity key" item.key;
    action choose "Select" select bind key item.key;
  end;
end;
~~~

The same compiled template supports browser, native Tk and terminal
presentation. Retained keys keep their interactive occurrences and
new keys receive the current bound state. See
[dynamic keyed presentation](docs/ARCHITECTURE.md#dynamic-keyed-presentation)
and [the executable example](examples/native-keyed-app.gs).
Add `viewport 480` to a repeat declaration for demand-based
materialization. The browser provides measured continuous scrolling and
ordinal seeking; Tk and terminal provide addressable item windows.
See [virtualized presentation](docs/ARCHITECTURE.md#virtualized-keyed-presentation).

Native sequence edits now share one exact splice codec across journal
recovery and application delta responses. Compatible clients negotiate
`sequence-delta` responses; ordinary full-value responses remain
available. See [compact sequence transitions](docs/ARCHITECTURE.md#compact-sequence-transitions).

Large integer sequences in native state and projections now use
immutable balanced blocks behind the existing ints type. Point edits
share unchanged subtrees; external state and generated module formats
remain flat. See [persistent sequence values](docs/ARCHITECTURE.md#persistent-sequence-values).

Large runtime journal snapshots now use independently verified
compressed sequence pages. An exact checkpoint descriptor supports
cold range reads. The application demand protocol exposes typed
sequence ranges and presentation windows at one revision; virtual
browser collections use it automatically without downloading their
complete membership. See [paged runtime snapshots](docs/ARCHITECTURE.md#paged-runtime-snapshots)
and [revision-bound application demand](docs/ARCHITECTURE.md#revision-bound-application-demand).

A verified checkpoint can also back cold GS expression and
presentation demand without materializing its complete state.
Use `native-app-checkpoint-query` for pinned reads or supply the
issued checkpoint receipt to `native-app-serve --checkpoint-token`.
See [cold checkpoint execution](docs/ARCHITECTURE.md#cold-checkpoint-execution).

An opt-in tree state backend commits canonical immutable sequence
blocks and a small state root in the existing native journal.
The ordinary GS transition evaluator can update a cold typed value
without flattening it. Use `--state-backend tree` with the state and
application commands. See [durable tree state](docs/ARCHITECTURE.md#durable-tree-state).
Tree checkpoints also run reachability-based reclamation and lossless
seekable block packing while retaining committed history and exact identities.
See [tree maintenance](docs/ARCHITECTURE.md#durable-tree-maintenance).
General unordered presentation membership now reuses immutable block
occurrences across revisions; its directory geometry and rank-search
decisions originate in GS. See [incremental membership](docs/ARCHITECTURE.md#incremental-membership).

## Design and development

- [Architecture and evidence model](docs/ARCHITECTURE.md)
- [GS-owned PNG, image operations, and native avatar application](docs/NATIVE_IMAGE_RUNTIME.md)
- [Roadmap and acceptance criteria](docs/ROADMAP.md)
- [Generated technical reference](docs/generated/index.md)
- [Product and ecosystem architecture](docs/PRODUCT.md)
- [Contributing](CONTRIBUTING.md)

The primary source of observed behavior is code and execution evidence; design intent is represented by explicit contracts. Documentation is a generated projection of observations, with prose reserved for design decisions and requirements that cannot be inferred safely.

## Licensing

Copyright (c) 2026 GlobalSystem. The current source is offered under the [PolyForm Perimeter License 1.0.1](LICENSE). The license permits commercial and noncommercial use, including use in internal development and development of noncompeting commercial software. It also permits modification and redistribution within its terms. Providing a product that competes with GS Code using the licensed software requires separate permission. Copies must preserve the required notices and license terms or their URL. The full license, not this summary, governs the grant.

For OEM, competitive redistribution or other licensing requests beyond the public grant, contact GlobalSystem through the [official upstream repository](https://github.com/STELS37/gs-code).

Historical releases retain their original terms: [v0.1.0](https://github.com/STELS37/gs-code/releases/tag/v0.1.0) was published under MIT, and [v0.2.0](https://github.com/STELS37/gs-code/releases/tag/v0.2.0) under PolyForm Noncommercial 1.0.0. The original publication record is preserved in [ORIGIN.md](docs/ORIGIN.md). Third-party dependencies retain their own licenses.
