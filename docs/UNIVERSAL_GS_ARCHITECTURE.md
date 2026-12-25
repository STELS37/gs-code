# Universal GS Platform Architecture (`GS-UNIVERSAL-PLATFORM`)

## 1. Core Directive
GS Code is engineered as a **maximally universal, reusable, zero-dependency platform** where complete programs are written in pure GS and compiled to standalone static zero-libc Linux x86-64 ELF64 binaries (`PT_INTERP=0`, `PT_DYNAMIC=0`, `NEEDED=0`).

**Anti-fragmentation rule (mandatory):**
- Do **not** proliferate disposable one-off micro-kernels when reusable logic belongs in `std/` or `selfhost-pure-gs/subsystems/`.
- Extract shared primitives (math, bitwise, UTF-8/text, sequences, crypto, wire framing, storage, validation) into reusable modules imported transitively via the compiler's module resolver.
- Keep application entrypoints (`apps/pure-gs/*/main.gs`) thin orchestrators over verified shared modules.

## 2. Target Platform Pillars
1. **Standard Library (`std/`) & Transitive `import`:**
   - Canonical pure-GS standard library modules with stable ABI, zero external dependencies, and deterministic builds.
   - Transitive dependency resolution in the zero-Node self-hosted compiler driver (`scripts/gs-selfhost-compile.sh --dep ...` evolving toward automatic `import` graph closure).
2. **Full `text` / `seq(text)` Native ABI:**
   - Thread `.rodata` string pools cleanly across `S1 -> S2 -> S4 -> S5` so real programs manipulate strings and string collections natively inside zero-libc ELF64 binaries.
3. **Lazy DAG Emitter:**
   - Emit only reachable functions/blocks from entrypoints so universal libraries can grow rich without bloating compiled ELF64 binaries beyond size ceilings.
4. **Unified Zero-Libc CLI (`scripts/gs` — 12 commands):**
   - Single pure-POSIX entrypoint (`help`, `doctor`, `test`, `bench`, `seal`, `verify-deps`, `bootstrap`, `compile`, `parity`, `apps`, `init`, `build`) delegating directly to zero-libc scripts (0 `node`, 0 `python`, 0 `awk`, 0 `perl`, 0 `ruby` in `scripts/gs`).
   - `std/manifest.tsv` indexes **40** canonical reusable pure-GS modules resolved transitively by `scripts/gs-build.sh` with cycle detection and verified end-to-end via `scripts/gs init` / `scripts/gs build` and `examples/universal-std-hello/`.

## 3. Canonical Zero-Libc Verification & Sealing Pipeline
Every platform change is verified on a clean detached worktree from `origin/main` using these canonical zero-Node commands (or via `scripts/gs <cmd>`):

| Stage | Command | Contract |
|---|---|---|
| Unified CLI | `scripts/gs help` | 12 commands (`help`, `doctor`, `test`, `bench`, `seal`, `verify-deps`, `bootstrap`, `compile`, `parity`, `apps`, `init`, `build`), pure POSIX |
| Project Init & Build | `scripts/gs init` / `scripts/gs build` | Delegates to `scripts/gs-init.sh` & `scripts/gs-build.sh`; `std/manifest.tsv` (40 modules), zero-libc ELF64 |
| Compiler Driver | `scripts/gs compile` | Canonical `selfhost-pure-gs/gen/` default (`--gen-dir` / opt-in `--legacy-gen`), zero-Node |
| Zero-Deps Audit | `scripts/gs verify-deps` | Delegates to `gs_verify_zero_deps.elf` & `gs_audit_zero_deps.elf` (`hardZeroViolations=0`) |
| Runtime Seal | `scripts/gs seal --check` | Delegates to `gs_verify_gen_stack.elf`, `gs_verify_release_gate.elf`, `gs_verify_zero_deps.elf`; emits deterministic `seal_sha256` |
| Native Benchmarks | `scripts/gs bench` | 14/14 pure-GS zero-libc ELF64 harnesses (`INTERP=0`, `det=true`, `SHA256SUMS` 30/30) |
| Fixpoint Bootstrap | `scripts/gs bootstrap` | `ZERO_DEPENDENCY_SELFHOST_BOOTSTRAP_OK 5/5` bit-exact `Gen1 === Gen2` (`s1_s5=228,755 B`) |
| Apps Gate | `scripts/gs apps` | `6/6` `apps/pure-gs/*` via `scripts/verify-pure-gs-revolution.sh`, `GS_SYSTEM_GATE_RESULT=0` |
| Native Self-Test | `scripts/gs test` | `GS_NATIVE_SELF_TEST=1270/1270_PASS` |
| Full Doctor Gate | `scripts/gs doctor` | `GS_DOCTOR_GATE_RC=0`, `GS_UNIFIED_CLI=PASS (commands=12)`, `GS_COMPILER_DRIVER_SYNC=PASS`, `GS_NATIVE_BENCH_ZERO_LIBC=PASS`, `GS_SEAL_AND_ZERO_DEPS_NATIVE=PASS` |
| Parity Suite | `scripts/gs parity` | Full semantic parity across `selfhost-pure-gs/src` and `src/selfhost` |

## 4. Safety & Repository Discipline
- Never mutate a dirty shared checkout directly; land changes via clean detached worktrees from `origin/main`.
- Always verify `SHA256SUMS` for generated binary sets (`selfhost-pure-gs/gen/`, `selfhost-pure-gs/subsystems/*`, `integration/native-bench-zero-libc/`).
- Preserve all existing doctor gate counters (e.g., `GS_NATIVE_CONTRACTS_SHA256`, `GS_SUBSYSTEMS_SHA256`) when adding new integrity gates.
