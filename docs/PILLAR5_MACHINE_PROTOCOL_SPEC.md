# Pillar 5: First-Class `machine` / `protocol` Finite-State Spec

Status: **Normative Spec v1** (`GS-ABI-V2-CONFORMANCE-AND-MACHINE-SPEC`)
Composes with: `docs/ABI_V2_WIDE_RPC_SPEC.md` (`80cff8b4`), `selfhost-pure-gs/gates/pillar5-enum-corpus/` (`8a5acd69`).

## 1. Purpose
Lift ad-hoc state-machine integer conventions (billing lifecycles, transport links, consensus/lease protocols) into a first-class, statically verified `machine` / `protocol` declaration that lowers to **`+0 B` flat `int` dispatch** compatible with `enum`/`match`, Frame ABI v1/v2, and `gs replay`.

## 2. Grammar
```ebnf
machine_decl := ("machine" | "protocol") ident "{"
                  "states"   "{" ident ("," ident)* "}"
                  "initial"  ident
                  ("terminal" "{" ident ("," ident)* "}")?
                  "events"   "{" ident ("," ident)* "}"
                  transition+
                "}"

transition   := "on" ident "from" ident ("when" expr)? "->" ident (";" | "emit" expr ";")
```
- `states` defines a closed `enum` mapped deterministically in declaration order to `0 .. N-1`.
- `events` defines a closed `enum` mapped deterministically in declaration order to `0 .. M-1`.
- Any `ident` outside `states` or `events` is a compile-time error (`E_P5_MACH_UNKNOWN_SYM`).
- Duplicate `(state, event)` rules without disjoint `when` guards fail at compile time (`E_P5_MACH_AMBIGUOUS_EDGE`).

## 3. Static Verification Rules (Compile-Time, Zero Runtime Cost)
1. **Unique Initial State**: `initial` must be a member of `states` (`E_P5_MACH_BAD_INITIAL`).
2. **Reachability**: BFS from `initial` over declared transitions must visit every state in `states`. Any unreachable state fails compilation (`E_P5_MACH_UNREACHABLE`).
3. **Deadlock Freedom**: Every non-terminal state `s ∈ states \ terminal` must have at least one outgoing transition (and at least one unguarded fallback or provably covering guard set). States with zero outgoing transitions that are not listed in `terminal` fail compilation (`E_P5_MACH_DEADLOCK`).
4. **Terminal Purity**: States in `terminal` must have zero outgoing transitions (`E_P5_MACH_TERMINAL_OUT`).
5. **Exhaustive `(state, event)` Coverage**: For every `(s, e) ∈ states × events`, the compiler synthesizes an explicit branch—either a declared transition or an explicit fail-closed `-1` rejection (never silent fallthrough or UB).
6. **Determinism for `gs replay`**: Guards must be `pure` (`effect = 0`); emitted side effects are returned as typed descriptor words so identical event logs always produce byte-identical state traces.

## 4. `+0 B` `int` Lowering & ABI Compatibility
A validated `machine M` lowers directly to a pure function identical in size and layout to the `pillar5-enum-corpus` reference kernels:
```gs
fn M_step(st: int, ev: int) -> int   // returns next_state in 0..N-1 or -1 (fail-closed)
```
- Unknown state (`st < 0 || st >= N`) or unknown event (`ev < 0 || ev >= M`) immediately returns `-1`.
- Compatible with Frame ABI v1 (`<qqq> + <8i> + <8i> -> <8i>`) and ABI v2 `--wide-rpc` (`cmd_u64 = step`, `payload = (st, ev)`).
- Replay trace format: sequence of `(step_idx: u64, st: i32, ev: i32, next_st: i32)` verified deterministically by `gs replay`.

## 5. Error Codes
| Code | Meaning |
| --- | --- |
| `E_P5_MACH_UNKNOWN_SYM` | Transition references undeclared state or event |
| `E_P5_MACH_BAD_INITIAL` | `initial` state not in `states` |
| `E_P5_MACH_AMBIGUOUS_EDGE` | Duplicate `(state, event)` transition without disjoint guard |
| `E_P5_MACH_UNREACHABLE` | State unreachable from `initial` |
| `E_P5_MACH_DEADLOCK` | Non-terminal state has no outgoing transition |
| `E_P5_MACH_TERMINAL_OUT` | Terminal state has an outgoing transition |
| `E_P5_MACH_IMPURE_GUARD` | Transition guard declares nonzero `effect` mask |
