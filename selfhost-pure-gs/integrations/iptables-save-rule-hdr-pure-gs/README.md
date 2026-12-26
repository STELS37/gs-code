# iptables-save-rule-hdr-pure-gs

Pure-GS zero-libc ELF64 Linux Netfilter `iptables-save` table, chain policy, and rule syntax validator.

## Validated Rules
- ASCII `LF` / `CRLF` input with `#` comment lines and blank lines; rejects empty input and disallowed control bytes.
- Requires at least one table block opened by `*filter`, `*nat`, `*mangle`, or `*raw` and closed by `COMMIT`.
- Rejects unclosed tables, `COMMIT` outside a table, nested tables, unknown table names, and lines outside a table.
- Inside a table, accepts:
  - Chain declarations `:CHAIN POLICY [pkts:bytes]` with `CHAIN` matching `[A-Za-z_][A-Za-z0-9_-]*`, `POLICY` in `{ACCEPT, DROP, RETURN, -}`, and non-negative integer counters `[digits:digits]`.
  - Append rules `-A CHAIN ... -j TARGET` with valid `CHAIN` and `TARGET` names.

## Build & Artifacts
- `iptables_save_rule_hdr_pure_gs_gate.gs` — pure-GS source (strict linear `s:ints`, flat `iterate`, no nested `iterate`).
- `iptables_save_rule_hdr_pure_gs_gate.elf` — deterministic static zero-libc ELF64 (`40138` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, SHA-256 `b8888f10727edb1f47688c87b4df02ff9cbcee03898be622308deef5aae1f182`).
- Self-test: `44/44 PASS` (12 valid, 16 table/structure/commit/control rejections, 16 chain/policy/counter/rule rejections), magic `0x49505454` (`IPTT`).
