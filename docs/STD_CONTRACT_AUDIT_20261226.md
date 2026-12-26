# `std/` Duplicate & Semantic-Index Contract Audit (2026-12-26)

Task: `DE3-GS-CODE-STD-DUP-AND-DOCS-CONTRACT-CLOSURE` (`de3:/srv/projects/gs-code/`).

## 1. Live `std/*.gs` Audit Summary

- Live modules: `234` (`std/*.gs`)
- Function definitions: `1,511` (`1,504` unique names)
- Cross-file duplicates: `0`
- Intra-file duplicate declarations: **`7` across `4` files** (all verbatim copy-paste duplicates; left untouched in this audit-only closeout):

| File | Function | Duplicate Lines | Declaration |
| --- | --- | --- | --- |
| `std/bindgen_unix_sock.gs` | `busock_max_frame_bytes` | `9`, `10` | `fn busock_max_frame_bytes() -> int = 4096;` |
| `std/frame-abi.gs` | `fabi_err_len_bounds` | `22`, `23` | `fn fabi_err_len_bounds() -> int = 3;` |
| `std/frame-envelope.gs` | `fenv_err_cap` | `30`, `31` | `fn fenv_err_cap() -> int = 5;` |
| `std/proc.gs` | `std_ef_proc` | `62`, `74` | `fn std_ef_proc() -> int = 256;` |
| `std/proc.gs` | `std_pipe2_flag_mask` | `63`, `75` | `fn std_pipe2_flag_mask() -> int = 526336;` |
| `std/proc.gs` | `std_proc_is_ef_proc_syscall` | `65`, `77` | `fn std_proc_is_ef_proc_syscall(nr:int) -> int = ...` |
| `std/proc.gs` | `std_proc_ef_proc_allows` | `68`, `80` | `fn std_proc_ef_proc_allows(mask:int, nr:int, pipe2_flags:int) -> int = ...` |

## 2. `evolution/std-semantic-index.tsv` Sync Check

- Total lines: `1,524` (`# canonical_sha256_16\tmodule\tfunction\treturn_type\tdup_of\tfile`)
- Indexed `std/*.gs` modules: `230` / `234` (`stale_in_index = 0`)
- Unindexed `4` modules — all pure 2-line re-export compatibility shims with `0` `fn` definitions:
  - `std/ext4_sb_hdr.gs` -> `import std/ext4_superblock`
  - `std/ntp_pkt_hdr.gs` -> `import std/ntp_packet`
  - `std/protobuf_varint_hdr.gs` -> `import std/protobuf_wire`
  - `std/quic_short_hdr.gs` -> `import std/quic_varint_pkt`
- Conclusion: `100%` (`230/230`) of function-defining `std/*.gs` modules are indexed and non-stale.

## 3. Contract Gate (`selfhost-pure-gs/gates/std-contract-gate/`)

- Source: `std_contract_gate.gs` (`11,057 B`) — pure-GS zero-libc, all functions `<= 6` args (SysV ABI compliant).
- Binary: `std_contract_gate.elf` (`27,430 B`, `sha256=bdfe669b66186eea790d8704eac04b316e38cb6e751eb139aac0ba2b590ee2ae`)
- Build: `gs_driver_p3.elf --det-compile std_contract_gate.gs std_contract_gate.elf --cli` (`det=1`, `zero_libc=1`, `INTERP=0 DYN_SEC=0 NEEDED=0`, `ELF64_ZERO_LIBC=PASS`).
- Integrity: `SHA256SUMS` `2/2 OK`.
- CLI contract (`env -i PATH=""`):
  - No args / `--selftest`: `14/14` internal contract matrix checks (`rc=0`).
  - `--check <files> <defs> <uniq> <intra> <cross> <indexed> <shims> <stale>`:
    - `rc=0`: clean contract (`files >= 230`, `defs == uniq + intra`, `intra == 0`, `cross == 0`, `indexed + shims == files && stale == 0`).
    - `rc=1`: `std_files < 230`.
    - `rc=2`: `fn_defs != unique_fns + intra_dups` or bad args/arity.
    - `rc=3`: `intra_dups > 0` (live audit `234 1511 1504 7 0 230 4 0` returns fail-closed `rc=3`).
    - `rc=4`: `cross_dups > 0`.
    - `rc=5`: semantic index drift or stale rows.
- Verification: `14/14` positive and fail-closed negative tests PASS under `env -i PATH=""`.

## 4. Deduplication Closeout (`DE3-GS-CODE-STD-DEDUP-EXACT-DUPLICATES-FIX`)

- Removed all `7` byte-exact duplicate declarations across the `4` files:
  - `std/bindgen_unix_sock.gs:10` (`busock_max_frame_bytes`)
  - `std/frame-abi.gs:23` (`fabi_err_len_bounds`)
  - `std/frame-envelope.gs:31` (`fenv_err_cap`)
  - `std/proc.gs:72-83` (blank separator + duplicate comment + `std_ef_proc`, `std_pipe2_flag_mask`, `std_proc_is_ef_proc_syscall`, `std_proc_ef_proc_allows`)
- Post-fix live contract slice: `234 1504 1504 0 0 230 4 0` (`std_contract_gate.elf --check ...` under `env -i PATH=""` -> `rc=0`).

