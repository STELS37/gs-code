# Pillar 5 — Zero-MD Semantic Layer Specification

Status: **Canonical v1.1 (Approved 2026-12-25 ~22:22 MSK; Pilot Gate `8afb9f71` Landed)**
Repository: `STELS37/gs-code`
Related Roadmap: [`docs/ROADMAP.md`](ROADMAP.md)
Sibling Pilot Gate: `selfhost-pure-gs/gates/pillar5-zero-md/p5_law_witness_gate.gs` (`.elf` `10,058 B`, SHA-256 `1c5bbbec60f08f945b5c974e8997a72900ebf0a515128f4d9912b24d1e248250`, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `12/12 PASS` under `env -i PATH=""`)
Pilot Target (read-only audit): `apps/pure-gs/myvpn/main.gs` (`336` lines)

## Motivation

Technical gates (`INTERP=0`, `DET=true`, `SHA256SUMS`, `env -i PATH=""`) guarantee memory safety, determinism, and binary integrity, but they cannot stop **semantic erasure**: an agent or refactor can pass every low-level check while silently inverting a business invariant (for example, returning `Direct` or `QUIC` instead of `DPI_BYPASS` for `RU` traffic in MyVPN).

Prose documents (`ARCHITECTURE.md`, `AGENTS.md`, magic-integer comments) decay as code evolves. Pillar 5 moves domain vocabulary, invariants, topology edges, protocol automata, and replay traces **directly into compilable `.gs` declarations** with `+0 B` runtime overhead in the emitted zero-libc ELF64 binary.

## Hard Constraints

- **Zero-`.sh` / Pure-GS Mandate**: All Pillar 5 gates, mirrors, and tooling extensions are pure `.gs` -> zero-libc ELF64 (`DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`). No new `.sh` wrappers, `.py`, `.mjs`, or standalone `.c` utilities.
- **S1–S5 ABI Preservation**: Existing Region ABI, `std/*.gs` signatures, and zero-libc ELF64 headers are unchanged.
- **Zero Runtime Reflection**: No vtables, string tables, or dynamic dispatch are emitted into ELF64 binaries.
- **C-Layer Freeze Compatibility**: Pilot verification runs directly via `gs_driver_p3.elf --det-compile` and direct ELF64 execution under `env -i PATH=""`.

---

## 1. `enum` + Exhaustive `match` in S1 (`+0 B` `int` Lowering)

Eliminates opaque magic integers (`1`/`2`/`3`, `350000`, 19-digit decimal bitmasks).

### Syntax
```gs
enum Region {
  GLOBAL = 0,
  RU     = 1,
  EU     = 2,
  US     = 3
}

enum Transport {
  Direct     = 1,
  QUIC       = 2,
  DPI_BYPASS = 3
}

enum RelayPick {
  None = 0,
  A    = 1,
  B    = 2
}

enum Node {
  Ingress = 1,
  Policy  = 2,
  Tunnel  = 3,
  Egress  = 4
}

fn transport_cost(t: Transport) -> int =
  match t {
    Transport::Direct     => 10,
    Transport::QUIC       => 20,
    Transport::DPI_BYPASS => 35
  };
```

### `+0 B` Lowering Semantics
1. S1 resolves every `EnumName::Variant` to its declared integer literal constant (`i64` / `i32` per Region ABI word width).
2. `match scrut { Enum::V1 => e1, Enum::V2 => e2, ... }` lowers to a flat ternary/branch ladder identical to hand-written `s == 1 ? e1 : (s == 2 ? e2 : ...)`.
3. No enum metadata table, tag string, or wrapper struct is emitted in `.text`, `.rodata`, or `.data`.
4. **Binary parity invariant**: `sizeof(enum_elf) == sizeof(manual_int_elf)` and identical SHA-256 for equivalent logic (`+0 B` overhead).

### Compile-Time Verification
- Every `match` over an `enum` must cover **all** declared variants or include an explicit wildcard arm `_ => ...`.
- Duplicate variant values or unknown variants fail closed with `ERR_ENUM_VALUE_CONFLICT` / `ERR_ENUM_UNKNOWN_VARIANT`.
- Missing variant without wildcard fails closed with `ERR_NON_EXHAUSTIVE_MATCH enum=<Name> missing=[<V>...]`.

---

## 2. Compile-Time `law` + `witness`

Domain invariants are declared beside the symbols they govern and verified statically and transactionally inside the agent loop.

### Syntax
```gs
law ru_dpi_bypass_mandatory {
  binds:   [mvpn_v326_transport, mvpn_unified_migration_v326_decide];
  when:    region == Region::RU;
  must:    transport == Transport::DPI_BYPASS;
  forbid:  [transport == Transport::Direct, transport == Transport::QUIC];
  witness: (region: Region::RU, transport: Transport::DPI_BYPASS) => PASS(0);
  witness: (region: Region::RU, transport: Transport::Direct)     => FAIL(5101);
  witness: (region: Region::RU, transport: Transport::QUIC)       => FAIL(5102);
}
```

### Field Contract
- `binds:` — list of `.gs` function symbols covered by the law.
- `when:` — boolean precondition predicate over parameters, `record` fields, or `enum` values.
- `must:` — required postcondition/invariant predicate when `when:` holds.
- `forbid:` — explicit forbidden predicates mapped to deterministic counterexample codes.
- `witness:` — concrete positive (`PASS(0)`) and negative (`FAIL(<code>)`) test vectors executed at compile/patch time.

### Tooling Contract (`gs query` / `gs patch`)
- **`gs query <symbol>`** MUST automatically attach all `law` definitions and `witness` vectors whose `binds:` list includes `<symbol>` (directly or via `topology` layer binding), plus transitive `effect(...)` masks.
- **`gs patch <symbol>`** executes a transactional commit:
  1. Snapshot target file/region into `.gs-cache/`.
  2. Compile via `gs_driver_p3.elf --det-compile`.
  3. Verify every attached `law` and `witness` against the compiled pure-GS artifact under `env -i PATH=""`.
  4. On any violation, restore byte-exact snapshot from `.gs-cache/`, exit non-zero, and emit:
     ```
     VIOLATION law:<name> code=<code> counterexample=(<field>=<val>, ...) rollback=BYTE_EXACT
     ```

---

## 3. `topology` + Bidirectional `gs map` / `gs impact`

Replaces drifting `ARCHITECTURE.md` diagrams with a compiled, checkable architecture graph.

### Syntax
```gs
topology MyVpnCore {
  node Ingress  { frame: MigrationFrame; effect: []; }
  node Policy   { frame: MigrationFrame; effect: []; }
  node Tunnel   { frame: TransportFrame; effect: [EF_NET_TCP]; }
  node Egress   { frame: TransportFrame; effect: [EF_NET_TCP]; }

  allow  Ingress -> Policy;
  allow  Policy  -> Tunnel;
  allow  Tunnel  -> Egress;

  forbid Ingress !-> Tunnel;
  forbid Ingress !-> Egress; // strict_topology mode
}
```

### Compile-Time Verification
- Static call-graph traversal verifies every cross-node edge `(src -> dst)`.
- Any forbidden edge fails closed with `VIOLATION topology:<name> edge=<src>-><dst> code=<code>`.
- Any call from a node with effect mask `E_src` into a node requiring `E_dst` where `(E_dst & ~E_src) != 0` fails closed with `VIOLATION effect_envelope:<src>-><dst>`.
- Invalid node identifiers outside declared enum bounds fail closed (`5202`).

### CLI Contracts
- **`gs map [root]`**:
  - Prints deterministic layered graph of `node`, `frame`, `effect(...)`, `allow`/`forbid` edges, and attached `law`s.
  - Supports `--tsv` and `--json` output with zero dynamic dependencies.
- **`gs impact <symbol>`**:
  - Outputs **both** directions:
    - `callers` (upstream blast radius)
    - `callees` (downstream dependencies)
    - `laws` (directly and transitively bound invariants)
    - `effects` (transitive `effect(...)` bitmask)
    - `replays` (affected trace IDs)
  - Format matches existing TSV canon (`symbol\tlayer\tcallers\tcallees\tlaws\teffects`).

---

## 4. `machine` / `protocol` Finite-State Automata

Encodes lifecycle rules for VPN tunnels, daemons, billing flows, and game loops as statically verified automata.

### Syntax
```gs
machine LinkLifecycle {
  init     Closed;
  terminal Failed;

  transition Closed  -> Probing  on start  when relay_ok == 1;
  transition Probing -> Active   on ok     when dpd_missed == 0;
  transition Probing -> Failed   on timeout when dpd_missed >= 3;
  transition Active  -> Probing  on flap   when flap_count >= 2;
  transition Active  -> Closed   on close;
}
```

### Static Verification Rules
1. **Reachability**: Every declared state must be reachable from `init` via directed transitions (`ERR_MACHINE_UNREACHABLE_STATE`).
2. **Deadlock freedom**: Every non-`terminal` state must have at least one outgoing transition (`ERR_MACHINE_DEADLOCK_STATE`).
3. **Closed alphabet**: Every `transition` endpoint must be a declared state (`ERR_MACHINE_UNKNOWN_STATE`).
4. **Illegal edge rejection**: Any runtime/static transition violating declared edges emits `VIOLATION machine:<name> edge=<from>-><to>`.

---

## 5. Deterministic `gs replay`

Leverages `DET=true` zero-libc ELF64 binaries and the fixed-layout Region ABI to replay real production/game traces inside `gs patch` in milliseconds.

### Trace Record Format (Canonical TSV / Binary Frame)
Each trace entry records:
- `trace_id` — unique deterministic identifier
- `symbol` — target entry function
- `input_hex` — exact Region ABI input frame bytes (`LE`)
- `expected_output_hex` — exact expected Region ABI output frame bytes (`LE`)
- `law_set_sha256` — SHA-256 of bound `law` set at capture time
- `elf_sha256` — SHA-256 of reference ELF64 at capture time

### CLI Contract
- **`gs replay --affected <symbol> [--trace-dir <dir>]`**:
  1. Selects all traces bound to `<symbol>` or its upstream callers from `gs impact`.
  2. Executes the candidate zero-libc ELF64 under `env -i PATH=""` on each `input_hex`.
  3. Compares output bytes bit-for-bit against `expected_output_hex`.
  4. On any divergence, emits `VIOLATION replay:<trace_id> expected=<hex> observed=<hex>` and triggers byte-exact rollback inside `gs patch`.

---

## 6. CLI Contract Summary

| Command | Input | Output / Guarantee | Failure Mode |
|---|---|---|---|
| `gs query <symbol>` | symbol name | Source + attached `law`s + `witness`es + `effect(...)` mask + `machine` state role | `ERR_SYMBOL_NOT_FOUND` |
| `gs patch <symbol>` | symbol + replacement | Transactional edit: snapshot -> compile -> `law`/`witness` -> `topology` -> `gs replay --affected` | Byte-exact rollback + `VIOLATION ...` |
| `gs map [root]` | module/dir | Layered architecture graph (`node`, `frame`, `effect`, `allow`/`forbid`, `law`) | `ERR_TOPO_INVALID` |
| `gs impact <symbol>` | symbol name | Bidirectional `callers`, `callees`, `laws`, `effects`, `replays` (TSV/JSON) | `ERR_SYMBOL_NOT_FOUND` |
| `gs replay --affected <symbol>` | symbol + traces | Bit-exact Region ABI replay under `env -i PATH=""` | `VIOLATION replay:<id>` |

---

## 7. Migration Plan from Decaying `.md` Prose

1. **Freeze prose duplication**: Stop encoding invariants, bit layouts, or forbidden call edges only in `ARCHITECTURE.md` / `AGENTS.md` / top-of-file comments.
2. **Shadow pure-GS gate (Done for MyVPN)**: Add zero-libc invariant verifier under `selfhost-pure-gs/gates/pillar5-zero-md/` (`p5_law_witness_gate.gs`) proving `12/12` positive/negative checks against live constants without altering existing app binaries.
3. **S1 syntax lowering**: Land `enum` + exhaustive `match` (`+0 B` parity) and compile-time `law`/`witness`/`topology`/`machine` parsing in S1–S5 without new `.c` utilities.
4. **Driver/CLI integration**: Auto-attach `law`/`witness` in `gs query` and execute `law`/`topology`/`gs replay` gates inside transactional `gs patch`.
5. **App-by-app cutover**: Replace magic ints and decimal bitmask ladders in `apps/pure-gs/*` (`myvpn/main.gs` first) with `enum`/`match`/`record`/`law` while keeping bit-exact output parity and deleting superseded `.md` notes in the same commit.

---

## 8. Concrete Pilot Audit & Contract: `apps/pure-gs/myvpn/main.gs`

Read-only audit of live `apps/pure-gs/myvpn/main.gs` (`336` lines, untouched in this commit) and cross-reference to sibling gate `selfhost-pure-gs/gates/pillar5-zero-md/p5_law_witness_gate.gs`:

### Live Symbol Inventory (`apps/pure-gs/myvpn/main.gs`)
- `mvpn_v326_pick` (line 4) — selects relay `0` (None), `1` (A), `2` (B) from RTT, load, quota (`< 100`, `>= 85` penalty `+25`), `drain_a`/`drain_b`, `cb_a_open`/`cb_b_open`, `flap_count` (`>= 2` hysteresis `+20`).
- `mvpn_v326_transport` (line 30) — **primary Pillar 5 pilot symbol**:
  ```gs
  fn mvpn_v326_transport(pick:int, rtt_a:int, rtt_b:int, quic_ok:int, loss_pct:int) -> int =
    let rtt = pick == 2 ? rtt_b : rtt_a in
    quic_ok == 1 && loss_pct <= 5 && rtt <= 200 ? 2 :
    (quic_ok == 0 || loss_pct >= 15 ? 3 : 1);
  ```
  Magic constants identified: `1` (`Direct`), `2` (`QUIC`), `3` (`DPI_BYPASS`), `quic_ok` (`0`/`1`), `loss_pct <= 5` (QUIC ceiling), `rtt <= 200` (QUIC RTT ceiling), `loss_pct >= 15` (mandatory DPI bypass threshold).
- `mvpn_v326_mid` (line 34), `mvpn_v326_hi` (line 77), `mvpn_v326_hi2` (line 93), `mvpn_v326_hi3` (line 110) — decision ladders using raw decimal bitmasks (`4611686018427387904`..`4294967296`) and action offsets (`630000`..`640000`+).
- `mvpn_v326_rm_hi` (line 173), `mvpn_v326_fc_q` (line 214), `mvpn_v326_fc_q8` (line 220), `mvpn_v326_fc_q16` (line 224), `mvpn_v326_ext_lo` (line 228), `mvpn_v326_fc_disp` (line 234), `mvpn_v326_lp_disp` (line 243), `mvpn_v326_rm_disp` (line 253).
- `mvpn_unified_migration_v326_decide` (line 278) — top-level ingress orchestrator (`effect: pure`), calling all 13 decision helpers.

### Pilot Contract (Aligned with Live `p5_law_witness_gate.gs` at `8afb9f71`)
No breaking edits are made to `apps/pure-gs/myvpn/main.gs` or `selfhost-pure-gs/gates/pillar5-zero-md/`. The live contract enforced by `p5_law_witness_gate.elf` (16 x `i32 LE` Region ABI frame) is:

| Code | Verdict / Law | Trigger Condition |
|---|---|---|
| `0` | `PASS` | All 5 invariant checks pass (`witness_magic == 55005`) |
| `5001` | `REGION_INVALID` | `region < 0 \|\| region > 3` (`0=GLOBAL, 1=RU, 2=EU, 3=US`) |
| `5002` | `TRANSPORT_INVALID` | `transport < 1 \|\| transport > 3` (`1=Direct, 2=QUIC, 3=DPI_BYPASS`) |
| `5101` | `law:ru_dpi_bypass_mandatory` | `region == RU(1) && transport == Direct(1)` (must `DPI_BYPASS(3)`) |
| `5102` | `law:ru_dpi_bypass_mandatory` | `region == RU(1) && transport == QUIC(2)` (must `DPI_BYPASS(3)`) |
| `5201` | `topology:ingress_forbid_tunnel` | `edge_src == Ingress(1) && edge_dst == Tunnel(3)` |
| `5202` | `topology:node_invalid` | `edge_src` or `edge_dst` outside `1..4` |
| `5203` | `topology:strict_ingress_forbid_egress` | `strict_topo == 1 && edge_src == Ingress(1) && edge_dst == Egress(4)` |
| `5301` | `witness:mvpn_transport_drift` | `enforce_mvpn_match == 1 && transport != mvpn_v326_transport(...)` |

### Key Semantic Gap Identified for S1 Implementation
In live `apps/pure-gs/myvpn/main.gs`, `mvpn_v326_transport` does **not** currently accept a `region` parameter: RU DPI bypass enforcement is therefore enforced outside `mvpn_v326_transport` via `p5_law_witness_gate.gs` (`5101`/`5102`) rather than inside the function signature itself. When S1 `enum` + `law` lands, the pilot refactor will:
1. Introduce `enum Region`, `enum Transport`, `enum RelayPick`, `enum Node` (`+0 B`).
2. Add region-aware dispatch or keep a compatibility shim preserving existing 5-arg parity while binding `law ru_dpi_bypass_mandatory`.
3. Replace raw decimal masks in `mvpn_v326_hi3` with closed-form `bit_k` projection as demonstrated in `myvpn_zero_md_mirror.gs` (`-57` lines, `100%` parity).

---

## Implementation Backlog (5 Concrete Tasks)

1. `GS-P5-ENUM-EXHAUSTIVE-MATCH-S1` — S1 `enum` + exhaustive `match` lowering (`+0 B` `int` parity, `ERR_NON_EXHAUSTIVE_MATCH`).
2. `GS-P5-LAW-WITNESS-QUERY-PATCH` — First-class `law` + `witness` auto-attachment in `gs query` and counterexample rollback in `gs patch` (pilot verifier gate landed at `8afb9f71`).
3. `GS-P5-TOPOLOGY-MAP-IMPACT` — `topology` edge verifier + `gs map` + bidirectional `gs impact` (pilot topology verifier landed at `8afb9f71`; `myvpn_impact_graph.tsv` baseline present).
4. `GS-P5-MACHINE-PROTOCOL-FSM` — `machine` / `protocol` FSM reachability and deadlock checker.
5. `GS-P5-DETERMINISTIC-REPLAY` — Deterministic `gs replay` trace store integrated into transactional `gs patch` under `env -i PATH=""`.
