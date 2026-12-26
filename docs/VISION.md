# GS Code — vision and engineering constitution

<!-- Canonical vision document. For current LLM-facing language rules, register ABI, and live native CLI commands, see docs/LLM_SPEC.md. -->

## Mission

Enable AI agents to design, implement, verify, execute and evolve complete software systems with lower total engineering and computation cost, on a self-hosting GS-owned foundation with no mandatory third-party software dependencies in the target core.

## Compact guidance for agents

Reason from first principles, not inherited software conventions. Prefer shared canonical semantics, goal-directed construction, independently checked evidence and reuse over repeated work. Prioritize agent authoring effectiveness alongside self-hosting and runnable native application slices. Reduce model work through typed, goal-directed construction and shared verified knowledge; treat recurring agent failures as language-design evidence. Preserve behavior and measure total cost; retire mandatory host dependencies. The target is a self-hosting, dependency-independent GS core; current host tools are transitional or optional compatibility and independent verification instruments. MCP is optional compatibility for the hosted prototype, not a required interaction protocol. Derive operational knowledge from actual GS declarations, types, contracts, semantic identities and verified evidence; strategic guidance is advisory, not a runtime prerequisite.

## Foundational principles

### AI-native authoring

Optimize the entire path from human intent to a correct running system. Humans define and review goals; agents formulate precise semantic obligations and construct or repair implementations. Do not require agents to reproduce mechanical work that the system can perform.

### Model-native authoring effectiveness

Existing general-purpose models should complete equivalent correct software tasks more reliably and economically in GS than through conventional engineering, without mandatory GS-specific retraining. Treat syntax, semantic intent, missing primitives, context and verification friction as evidence for improving the language itself. Derive context and available operations from actual program semantics; investigate compact typed goals, constructive synthesis, valid continuations, counterexamples and independently verified repair. Allow empirically useful representations of the same canonical semantics without imposing a new mandatory protocol, model-specific language forks or silent assumptions. Prioritize this research alongside native self-hosting; reduce unnecessary intellectual and mechanical model work, not merely source length.

### Semantic identity before representation

Use one versioned canonical meaning for code, types, data, effects, goals, state and evidence. Text, files, visual views, physical layouts and transport formats are representations, not independent sources of truth. Keep distinct identities, lifetimes and authority boundaries where their semantics differ.

### Correctness with explicit scope

Separate intended requirements from observed behavior. Establish contracts, preconditions, effects and collateral behavior with sound proofs where supported, independent execution oracles where needed, and explicit unknowns otherwise. Never confuse a proof of a stated contract with proof of the user's unstated intent, all runtime behavior or universal correctness.

### Knowledge and computation reuse

Reuse applicable verified transformations, computations, certificates and components across programs, revisions and agents. Verify applicability to the current domain and costs; do not assume that syntactic similarity or a remote assertion transfers proof.

### Dependency independence

The target native compiler, proof kernel, storage, runtime, agent interface and application platform must build and execute without mandatory third-party language runtimes, compiler toolchains, databases, package managers, SDKs or model services. Replace transitional implementations by closing verified native capabilities, not by deleting functioning fallbacks prematurely. Neither MCP nor a mandatory tool-call protocol belongs in the target core. Native GS operations and self-description must work directly; no replacement middleware is presumed necessary.

### First-principles architecture

Treat conventional languages, files, version control, database designs, frontend/backend separation, frameworks, build systems and execution models as hypotheses rather than required architecture. Use known algorithms and standards when evidence favors them; do not equate novelty with superiority.

### Resource economy

Optimize the total cost across agent context, verification, compilation, storage, execution, data movement, CPU, GPU, RAM, energy and human rework. Use demand-driven and incremental computation, common semantic identity and measured physical scheduling. Avoid unnecessary translation, duplicated storage and speculative work without a justified payoff.

### Collaborative evolution

Let independent agents exchange reproducible evidence, counterexamples, reusable knowledge and proposals through the existing Evolution Protocol. Recheck imported claims locally, preserve provenance, record failures and alternatives, and accept changes atomically with explicit authority and rollback.

### Safe adoption

Preserve functioning deployments, compatibility and data integrity during migration. Promote only independently verified native replacements; do not conflate research evidence with production deployment permission. Security, isolation, privacy, durability and recovery are system requirements.

## Acceptance milestones

### M1 — Standalone, self-hosting foundation

Complete source-to-native compilation and the GS-owned compiler closure. Starting with a documented native seed, rebuild the compiler from GS sources on a declared host/ISA with no mandatory Node.js, npm, Python, GCC/LLVM, external solver or network service. Independently check source, emitted artifact behavior and reproducibility, and demonstrate a second-generation rebuild. The existing stage-0 host toolchain remains until the acceptance evidence exists.

### M2 — Independent verified engineering kernel

Use a GS-owned semantic representation, verifier/checker, constructive synthesis, native storage and revision publication. Demonstrate a complete goal-driven edit, collateral checks, multi-agent composition and recovery without mandatory external proof, database or SDK dependencies. Report unsupported proof fragments rather than fabricate success. The acceptance path must not require an MCP server, SDK, tool discovery or separately maintained operational instructions.

### M3 — Complete native application slices

Progressively replace whole application paths in GreenChat, then other authorized pilots such as Office Managers, using shared state, storage, network, visual and effect semantics. Validate user-visible behavior, authority, concurrency, failures, crash recovery and deployment rollback against independent references. Real application blockers determine the next language/runtime work.

### M4 — Model-independent agent efficiency and evolution

Run held-out end-to-end comparisons with equivalent tasks, model, budgets and acceptance criteria; compare first-pass correctness, completed-task cost, tokens, time and resource use. Demonstrate that prior verified knowledge and independent agent collaboration improve future tasks without retraining a model or depending on a central GS service. Establish competitive correctness and then lower total cost against strong conventional workflows on representative held-out tasks with existing models; include failed attempts, all reported tokens, context acquisition, tool calls, synthesis, verification and elapsed cost. Distinguish direct source authoring from assisted semantic construction, and cold trials from knowledge-assisted trials. No mandatory model-specific training; numeric gains remain hypotheses until measured.

### M5 — Heterogeneous native platform

Extend common machine and resource semantics to additional CPU architectures, GPU/NPU and model execution. Optimize complete workloads and device transfers rather than isolated metrics; establish exactness or explicit approximation budgets. A GS-owned operating environment is a longer-term research direction only if measured host limitations justify it. Distributed supercomputer work remains a separate direction.

## Scope and engineering discipline

### Target versus current state

This is a strategic destination, not a statement of current capability. Current implementation details, proof coverage, benchmark observations and limitations remain in ROADMAP.md, ARCHITECTURE.md and the generated implementation reference.

### Dependency boundary

Initially target a declared operating-system ABI and hardware ISA; those are explicit environmental assumptions, not a claim of independence from hardware or all operating systems. Standard file/network/display protocols, existing model weights and optional compatibility adapters may remain at the boundary. Do not replace proven cryptographic standards with novel unaudited cryptography. Existing MCP adapters may remain optional while useful to external clients, but native engineering must work without them.

### Migration and priorities

Develop the milestones in parallel where they share foundations. Prefer the next missing end-to-end native capability or measurable application blocker over repeated micro-optimization. Treat external toolchains as bootstrap, independent reference, or optional compatibility paths, never as a required final core. Keep a measurable dependency inventory by build, runtime, proof, storage, transport and optional adapter. Agent authoring effectiveness is a foundational parallel track, not a late milestone after the compiler is complete. Use reproducible agent friction and real application blockers to select language and kernel improvements; consolidate independently checked discoveries through the existing Evolution Protocol.

### Acceptance discipline

Compare equivalent observable behavior under declared assumptions, use reproducible inputs and independent evidence, retain negative results, and report tradeoffs. A new mechanism is valuable when it removes a demonstrated blocker, reduces total cost or increases assurance without unacceptable regressions. Do not introduce a permanent dependency or duplicated semantic model without explicit evidence and an exit plan.

## Success metrics

- First-pass and budget-limited completed-task correctness and escaped regressions
- Actual reported model tokens, retries, tool calls, elapsed delivery time and total cost per accepted task, including failed attempts and non-model work
- Compiler and verifier latency, proof coverage, counterexamples and reuse
- Runtime latency, throughput, CPU/GPU work, peak RAM, storage and data transfer
- Energy when measurable, reliability, recovery and migration cost
- Mandatory third-party dependencies by lifecycle stage, with reproducible independent build/run evidence

## Related documents

- [Architecture](ARCHITECTURE.md): mechanisms and technical boundaries.
- [Evolution Protocol](EVOLUTION.md): reproducible research and knowledge exchange.
- [Agent guide](../AGENTS.md): engineering entry point.
- [Machine-readable vision](vision.json): structured strategic snapshot.

## Swarm-1000 v2.0 Mandate (2026-12-26)

To scale from ~30 to 1,000+ concurrent AI agents on one project without Git rebase races, textual manifest collisions, or cold-compile CPU saturation:

1. **Resident Zero-Libc `gsd` as Sole Write-Path**: Agents interact with `gsd` over a persistent Unix/TCP socket (`gs mcp v2 -> gsd`), never via direct `git push`. `gsd` holds the symbol index, advisory TTL leases, and `.o32` chunk cache in RAM, committing 64-shard OCC transactions into 500 ms micro-batch epochs (`TREE_HEAD` Merkle root) and exporting verified snapshots to `origin/main` asynchronously.
2. **Eliminate Textual `SHA256SUMS` Contention**: Retain only `bootstrap/stages/SHA256SUMS` for the 7 pinned bootstrap ELFs; verify source integrity in O(1) via CAS `TREE_HEAD`.
3. **Two-Tier Ownership**: Lock-free OCC + crash-safe monotonic TTL leases (default 90 s auto-reclaim) for function bodies; explicit `contract-bump` epochs with `gs_sym_impact` transitive re-verification for public signatures, layouts, `effect(...)`, and `law` contracts.
4. **Sub-10 ms Incremental Link & Speculative Bisect**: Content-addressed `.o32` chunk linking (`<10 ms` warm, `DET=2/2`), proof-carry preservation for untouched witnesses, and `O(log K)` batch bisection isolating faulty symbols without rolling back disjoint commits.
5. **Control / Compute Split & Target SLOs**: Offload heavy `law` fuzzing, E2E, and multiarch (`aarch64`/`wasm32`) checks to stateless workers over `GSSR0001` CAS delta replication with GCRA admission control. Target SLOs at 1,000 concurrent sessions: `0%` false conflicts, `<5 ms` p99 `context`/`?hole`, `<10 ms` warm link, `<2 s` p95 `submit -> land`, `>=100` verified symbol commits/sec.

### Verified Live Status (2026-12-26)

- **Mandatory Catalogs (Strict `seccomp-BPF`, `env -i PATH=""`):** `ci/mandatory-checks.json` (`158/158`) and `evolution/ci-mandatory-catalog.json` (`120/120`, `disc=0` via `gs_catalog_gate.gs`); `TRACKED_ELF=7`, single `bootstrap/stages/SHA256SUMS` in git (`MD=15`).
- **Swarm-1000 & Resident `gsd` Runtime (`/opt/gs-code-runtime/bin` on `de3-netcup`, `10/10 SHA256SUMS OK`):**
  - `gsd_loop_server.elf` (`158,142 B`, `6267447f...dff6f`, `wal=1`, `th_eq=1`, `bb=1`, `s2=1`, `r2p=1`, `t2p=1`, `xmt=1`, `xst=1`, `qau=1`, `ew=577`): `P0` beats `bulk` (`p0_max=287 us` vs `bk_max=809 us` on `de2-netcup`; `p0_max=7,749 us` vs `bk_max=13,459 us` on `de3-netcup`).
  - `swarm1000_chaos.elf` (`87,726 B`): `--det`, `--bench` (`61,293 tx/s`), `--ipc` (`38,957 tx/s`), `--tcp` (`23,026 tx/s`), `--gsd` (`p0=200 bk=800`, `pm=153 us` vs `bm=542 us`, `mr=1`, `26,231 tx/s` `de2` / `26,041 tx/s` `de3`), and `3x` concurrent `--tcp` stress (`0` failures, `15.9k–24.7k tx/s` each).
  - `gsd_mcp_crash_fallback_e2e.elf` (`38,478 B`, `DET=2/2`, `zero_libc=1`): `GSD1_MCF_E2E=OK RTT_US=102 FALLBACK=OK CORR=OK SHED429=OK FD_BAL=OK` (`de2`) / `RTT_US=133` (`de3`).
  - `gs_swarm_occ_lease.gs` (`test-swarm-occ-lease-e2e` `17,924 tx/s`, `gsd-e2e-pipeline-gate` `22,460 tx/s`), `test-gcra-admission-pure-gs` (`--scalar-result`, `00000000`).
- **Multi-Server & Multi-Arch Parity:** Cross-node replication verified live across `de2-netcup`↔`de3-netcup` (`DET=2/2`) and `de2-netcup`↔`ru2-wg` (Encrypt-then-MAC + epoch key rotation); `gs_auto_seccomp_elf_pipeline.gs` + `multiarch_seccomp_lattice_matrix_gate.gs` cover x86_64 (`24/24 SIGSYS`, `9/9` `net_udp`/`net_tcp` `SOCK_DGRAM`/`SOCK_STREAM`/`SOCK_RAW`) and AArch64 (`mode=4` `QEMU_RC=32`, Linux `6.12.107` kernel `SIGSYS 9/9` after `a64_cbz` fix in `9f18d133f`).
- **Supply Chain & Bootstrap Headroom:** Verified `5/5` fixed-point and `7/7` bootstrap ELFs with `~336.6 KB` headroom (`doctor --verify-runtime` `39/39`), plus cumulative `seccomp-BPF` `time`/`nanosleep` fix and fail-closed `wait4` signal exit decoding (`15/15` 4-way `sym_commit` races with `0` failures).
- **4-node persistent Swarm-1000 parity & 5-cycle soak (strict `seccomp-BPF`, `env -i PATH=""`):** byte-identical `gsd_loop_server.elf` (`158,142 B`, `6267447f...dff6f`), `swarm1000_chaos.elf` (`87,726 B`, `7dfd3729...6d19`), and `gsd_mcp_crash_fallback_e2e.elf` (`38,478 B`, `5d65bb76...61e1`) deployed across `de2-netcup` (`3/3 OK`, `RTT_US=69–120 us`), `de3-netcup` (`10/10 OK`, backup `bin.bak.20261226T132750Z`, `RTT_US=64–112 us`), `ru2-wg` (`10.66.0.6`, `3/3 OK`, `RTT_US=68–110 us`), and `ru1` (`10.66.0.2`, `3/3 OK`, `RTT_US=97–212 us`, 1 transient jitter spike `1,552 us` on cycle 3). Every node passed `5/5` cycles (`20/20` total, `fail=0`), `FD_BAL=OK`, `SHED429=OK`, `th=5fcabeb23eb40988`.
- **CAS `import_full` acceleration (`7e539a0f`):** `1,001` symbols reduced from `8,471 ms` to `269.6–308.5 ms` (`27.5–31.4x` vs baseline; `511,966 B`, `med_user=240.0 ms`, `med_sys=52.3 ms`; `export 321.5–336.8 ms`).

### Verified Infrastructure Audit & Open Blockers (2026-12-26)

Direct live verification on `de3-netcup` and `de2-netcup` corrected several stale assumptions and isolated the real open blockers:

- **Shared repo tree drift (`de3-netcup`):** `/srv/projects/gs-code` is dirty and behind `origin/main` (`[behind 3]`, modified `.githooks/pre-commit` and `.github/workflows/ci.yml`, deleted `CLAUDE.md`, `GEMINI.md`, `CONTINUATION.jsonl`, and `apps/pure-gs/edge-proxy/main.gs`). Active builds and pushes must run in isolated clean worktrees/clones until cleaned.
- **No single promotion checklist file:** No consolidated promotion checklist exists in `docs/`, `ci/`, or `evolution/`; `bootstrap/gs-seed.x86_64.elf` (`116,424 B`) remains pinned while `E_EFFECT_VIOLATION` catalog parity checks run against it.
- **CPK1 wire verification gap:** Live artifact output under `/tmp/cpk1_live_de3` (`gs_cpk1_wire.wal...`) recorded `GS_CPK1_WIRE=PASS` followed by `GS_CPK1_WIRE=FAIL`. Root-cause isolation and promotion out of `/tmp` into `ci/mandatory-checks.json` remain open.
- **GreenChat immutable flag check:** `lsattr` on `/etc/systemd/system/mcp-webagents-blue.service.d/zzz-immutable-release.conf`, `/etc/nginx/sites-available/greenchat-*`, and checked `.env` files on both hosts showed no `+i` attribute (`--------------e-------`).
- **Mail/finance containers vs. failed systemd units:** On `de2-netcup`, `slteshka-ms-mail-service-1` and `slteshka-ms-corporate-finance-service-1` are already running and healthy (no blind restart needed). Actual failures are **10 failed systemd units on `de2`** (including `globalsystem-mail-corporate-imap-health`, `globalsystem-mail-provider-receipt-send/verify`, `globalsystem-mail-routing-watch`, 4 `ippool-*` units, and `cargo-enrichment`) and **2 failed units on `de3`** (`gc-github-mirror.service`, `green-chat-play-owner-alpha-ensure.service`).
- **Android lab containers (`de2-netcup`):** `gs-android-lab-01` (`redroid/redroid@sha256:0a611199...`) and `gs-android-lab-02` (`sha256:f770e6d7...`) remain on `2026-12-15` images.
- **`wg-cluster` mesh & naming:** WireGuard transport and `mcp_fleet_ed25519` / `mcp_fleet_known_hosts` keys are already live (`de2` `10.67.0.1` ↔ `de3` `10.67.0.2`, `10.67.0.3`, `10.67.0.4`). What is actually missing is short-name resolution (`getent hosts de2/ru1/ru2/fn1` returns `NOT_RESOLVED` on `de3`), direct L3 peering beyond hub-and-spoke on `de3`, and resolving `server-mesh-heartbeat@de-ru1.service` stuck in `activating start` on `de2`.

### Canonical 4-Phase Execution Plan (2026-12-26)

1. **Phase 1 — Clean Trunk & Atomic Two-Stage Self-Hosting Promotion (`Stage N -> N+1 -> N+2`):**
   - Clean or isolate `/srv/projects/gs-code` on `de3-netcup`; run all builds from clean worktrees.
   - Replace manual promotion checklists with an atomic cycle: pinned `Stage N` (`gs-seed.x86_64.elf`) builds `Stage N+1`, which rebuilds itself into `Stage N+2` with byte-for-byte parity (`DET=1`, zero-libc, `fixed-point`), full `E_EFFECT_VIOLATION` parity across `ci/mandatory-checks.json` and `evolution/ci-mandatory-catalog.json`, signed `SHA256SUMS`, atomic symlink flip, and automatic rollback to `N-1`.
2. **Phase 2 — `Code = Specification = Sandbox` (Auto `seccomp-BPF`):**
   - Generate minimal `seccomp-BPF` directly from declared `effect(...)` call graphs for `x86-64` and `ARM64` (`mode=4`), failing loudly if a target backend lacks a required effect.
   - Retire legacy manual filters and wrappers in the same commit that cuts each subsystem over to auto-BPF.
   - Exit gate: all active `.gs` services pass live `SIGSYS` tests under `env -i PATH=""` without external manual profiles.
3. **Phase 3 — Resident Graph Daemon & CKP1/WAL1 Pre-Prod Gate:**
   - Reproduce and fix `GS_CPK1_WIRE=FAIL`, then promote the check from `/tmp` into `ci/mandatory-checks.json`.
   - Enforce `gsd` (`sym_commit` / CAS with OCC and CKP1/WAL1 quorum) as the sole write-path; update `origin/main` asynchronously via a single branchless fast-forward snapshot exporter (never `--no-verify`).
4. **Phase 4 — Cluster Naming, Real Failed Units & Android Lab Sync:**
   - Publish a single name map for `10.67.0.1` (`de2`), `10.67.0.2` (`de3`), `10.67.0.3`, and `10.67.0.4` in `/etc/hosts` or local DNS; unstick `server-mesh-heartbeat@de-ru1.service` on `de2` and evaluate direct L3 peering on `de3`.
   - Triage and repair the actual failed systemd units on `de2` (10) and `de3` (2) without blindly restarting already-healthy mail/finance containers.
   - Upgrade `gs-android-lab-01` and `gs-android-lab-02` on `de2` via a reproducible manifest with pinned SHA-256 digests, and confirm the exact file path if any `+i` release flag still exists outside the audited paths.

