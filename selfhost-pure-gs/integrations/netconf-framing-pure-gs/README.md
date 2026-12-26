# netconf-framing-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 6242 NETCONF framing and RPC security verifier gate (`GS-CODE-PURE-GS-NETCONF-FRAMING-GUARD-CLOSURE`).

## Guarantees
- Strict single-use linear `s:ints` (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`): zero recursion, zero nested `iterate`, zero reuse of linear bindings, zero signed `i32` bit-31 shifts.
- Zero libc (`INTERP=0`, `DYNAMIC=0`, `NEEDED=0`), deterministic compilation (`gs_driver_p3.elf --det-compile`), 2-run SHA-256 output parity under `env -i PATH=""`.
- RFC 6242 chunked framing (`\n#<size>\n<bytes>\n##\n`): canonical non-zero decimal ASCII size without leading zeros, `1 <= size <= 4096`, chunk count cap `<= 16`, exact byte count, reject trailing garbage and embedded EOM smuggling.
- Legacy EOM (`]]>]]>`) guard: rejected when `strict_1_1=1`, accepted when `strict_1_1=0` (with matching security checks).
- Security guards: reject control bytes (`< 0x20` except `\t`/`\n`/`\r`) and `NUL`/`0x7F`, reject `<!DOCTYPE` / `<!ENTITY` (anti-XXE), validate `<rpc message-id="...">` header, enforce operation allowlist (`get`, `get-config`, `get-schema`, `edit-config`, `delete-config`, `copy-config`, `kill-session`), and enforce `ro_mode=1` anti-edit policy rejecting mutating operations (`edit-config`, `delete-config`, `copy-config`, `kill-session`, `commit`, `lock`).

## Artifacts
- `netconf_framing_pure_gs_gate.gs`: Pure-GS source (42 checks, magic `0x4E434647` / `"NCFG"`).
- `netconf_framing_pure_gs_gate.elf`: Deterministic zero-libc ELF64 gate binary.
- `SHA256SUMS`: SHA-256 manifest for `README.md`, `netconf_framing_pure_gs_gate.gs`, `netconf_framing_pure_gs_gate.elf`.

## ABI
- `--ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Stdin: `struct.pack('<II', 8192, 0) + b'\x00' * 32768`
- Stdout: `32768` B LE (`s[7936..7943]` summary tuple, `s[7944..7985]` 42 per-check flags).
