# Pillar 5 Standalone Law Witness & Topology Impact Engines (Pure-GS Zero-Libc)

Deterministic zero-libc pure-GS ELF64 engines under `integration/pillar5-law-topology/` with distinct SHA-256 hashes and real graph/invariant logic (zero edits to `src/selfhost/*.gs`, C-FREEZE preserved):
- Compiler: `/srv/projects/gs-code/scripts/gs-build.sh --ordinal -1 --regions 0 --scalars <N> --scalar-result`
- Invariants: `DET=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`, `env -i PATH=""`

## Engines

| File | Size (B) | SHA-256 | Scalars | Synthetic + Fail-Closed | Real `apps/pure-gs/` |
|---|---:|---|---:|---:|---|
| `gs_law_witness_engine.elf` | 6867 | `79f16116b1663b33a02915ef3880219dba506b0cff7686fdb4ae8b1bcd5adda3` | 6 | 16/16 (`rc=3` fail-closed) | 7/7 (`tender`, `office-managers-os`, `ledger`) |
| `gs_topology_impact_engine.elf` | 11891 | `b135fcc85fa15baeaf76f7c58a4edee0eb0863d671716b19ff34184118d4c7e0` | 5 | 12/12 (`rc=3` fail-closed) | 4/4 (`MyVpnCore` cycle/impact/rev-map) |

## Real `apps/pure-gs/` Verification
- **`apps/pure-gs/myvpn/main.gs:38-53` (`topology MyVpnCore`, 4 nodes `Ingress=0, RelaySelect=1, Transport=2, Dispatch=3`)**:
  - Packed matrix with `Dispatch -> Dispatch` self-loop (`adj=2097166`): `gs_topology_impact_engine.elf` mode 1 returns **`3`** (cycle detected fail-closed).
  - Acyclic without `3->3` (`adj=14`): mode 1 returns **`0`**, forward `impact(Ingress=1)` returns **`15`** (`0b1111`), reverse `map(Dispatch=8)` returns **`9`** (`0b1001`).
- **`apps/pure-gs/myvpn/main.gs:18-36` (`machine MyVpnSessionFsm`, 6 states `adj=584812322`)** cross-checked against `integration/pillar5-replay-fsm/gs_fsm_reachability_engine.elf`: `analyze=0`, `fwd_reach=63`, `rev_reach=63`.
- **`apps/pure-gs/{tender,office-managers-os,ledger}/main.gs`**:
  - `tender` `ensures [90310..100313]`: `95000 -> 0`, `90309 -> 3`, inverted bounds `-> 3`.
  - `office-managers-os` `ensures [-1..4]`: `2 -> 0`, `5 -> 3`.
  - `ledger` `seq_must_be_strictly_monotonic`: `(1,5,9) -> 0`, `(7,3,9) -> 3`.

## Honest `ABI v2` Blocker
These engines verify **packed scalar encodings** extracted from `apps/pure-gs/*.gs` rather than reading and lexing arbitrary `.gs` source files directly at runtime. Runtime `.gs` AST/text parsing from disk requires `ABI v2` (`.rodata` string literal pools + dynamic variable-length `sys_openat`/`sys_read` buffer scanning), which is NOT yet unblocked in the pure-GS scalar ABI.
- Note: `--scalar-result` emits the fail-closed status (`3`) as the `i64` scalar output on stdout under `env -i PATH=""` (read via `gs_od_read.elf i64`).

## Verification
```sh
sha256sum -c SHA256SUMS
```
