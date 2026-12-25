# Pillar 5: Zero-MD Semantic Layer Specification

Status: **Canonical Spec Approved (2026-12-25 22:21 MSK)**
Constraint: **Additive over S1–S5 (`+0 B` runtime overhead for erased compile-time constructs), C-FREEZE (zero new `.c` files), zero `.bak*` clutter, direct landing on `main`.**

## Goal

Eliminate external markdown drift (`*.md` specs, runbooks, architecture notes) by encoding domain types, invariants, module boundaries, state machines, and replay traces directly inside `.gs` source so the compiler and `gs query` / `gs patch` enforce them at build time.

## The 5 Compile-Time Semantic Layers

### 1. `enum` + Exhaustive `match` (S1 Lowering → `+0 B` `int`)
- Syntax:
  ```gs
  enum Region { RU = 0, EU = 1, US = 2 }
  enum Transport { Direct = 0, Relay = 1, Quic = 2, Bypass = 3 }
  ```
- Lowering: Desugars in S1 frontend to `int` constants and ternary/jump chains with zero heap allocation and zero extra ELF64 bytes (`+0 B` vs hand-written integer codes).
- Compile-time check: Every `match` on an `enum` must cover all variants or declare an explicit wildcard arm `_`. Missing variant → compile error `ERR_NON_EXHAUSTIVE_MATCH`.

### 2. First-Class `law` + `witness`
- Syntax:
  ```gs
  law ru_dpi_bypass_mandatory(r: Region, dpi: bool, loss: int, t: Transport) -> bool
    = !(r == Region::RU && dpi && loss >= 15) || (t == Transport::Bypass);

  witness ru_dpi_bypass_mandatory(Region::RU, true, 20, Transport::Bypass) == true;
  ```
- Tooling contract:
  - `gs query <symbol>` automatically attaches all `law`s and `witness`es referencing `<symbol>`.
  - `gs patch <symbol>` evaluates all attached `law`s and `witness`es before committing; any failure rolls back byte-exact from `.gs-cache/` and prints `VIOLATION law:<name> counterexample=(...)`.

### 3. `topology` + `gs map` + Bidirectional `gs impact`
- Syntax:
  ```gs
  topology MyVpnCore {
    layer Ingress { allow: [Decision] deny: [Tunnel] }
    layer Decision { allow: [Transport, Telemetry] }
    layer Tunnel { effect: [net] }
  }
  ```
- Compile-time check: Static call-graph traversal rejects forbidden edges (e.g., `Ingress -> Tunnel`) with `VIOLATION topology:<name> edge=<src>-><dst>`.
- CLI contract:
  - `gs map [root]` prints layered module/law/effect topology summary.
  - `gs impact <symbol>` outputs **both** callers (upstream), callees (downstream), attached `law`s, and transitive `effect(...)` set in deterministic TSV/JSON.

### 4. `machine` / `protocol` Finite State Machines
- Syntax:
  ```gs
  machine LinkLifecycle {
    init Closed;
    terminal Failed;
    transition Closed -> Probing on start;
    transition Probing -> Active on ok;
    transition Probing -> Failed on timeout;
    transition Active -> Closed on close;
  }
  ```
- Compile-time checks:
  - Every non-terminal state has at least one outgoing transition (deadlock-free).
  - Every declared state is reachable from `init` (no orphan states).
  - Illegal transitions rejected with `VIOLATION machine:<name> edge=<from>-><to>`.

### 5. Deterministic `gs replay`
- Saves minimal canonical binary/TSV execution traces (`inputs`, `expected_output`, `law_set_sha256`, `elf_sha256`).
- `gs patch` automatically executes `gs replay --affected <symbol>` against saved traces and rolls back atomically on any divergence under `env -i PATH=""`.

## Compatibility & Non-Goals
- Does **not** alter existing S1–S5 Region ABI, `std/*.gs` signatures, or zero-libc ELF64 headers (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- Does **not** introduce any runtime reflection tables or dynamic dispatch.
- Pilot implementation lives in `selfhost-pure-gs/gates/pillar5-zero-md/` targeting live `apps/pure-gs/myvpn/main.gs` (read-only).

## Implementation Backlog (5 Concrete Tasks)
1. `GS-P5-ENUM-EXHAUSTIVE-MATCH-S1` — S1 `enum` + exhaustive `match` lowering (`+0 B` `int` parity).
2. `GS-P5-LAW-WITNESS-QUERY-PATCH` — First-class `law` + `witness` auto-attachment in `gs query` and counterexample rollback in `gs patch`.
3. `GS-P5-TOPOLOGY-MAP-IMPACT` — `topology` edge verifier + `gs map` + bidirectional `gs impact`.
4. `GS-P5-MACHINE-PROTOCOL-FSM` — `machine` / `protocol` FSM reachability and deadlock checker.
5. `GS-P5-DETERMINISTIC-REPLAY` — Deterministic `gs replay` trace store integrated into transactional `gs patch`.
