# nftables-conf-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux `nftables.conf` declarative rulesets.

## Validation Scope
- ASCII `nftables.conf` with `LF`/`CRLF` line endings and `#` comments.
- Optional `flush ruleset` (with optional trailing `;`).
- Requires at least one `table <family> <name> { ... }` block where `<family>` is in `{ip, ip6, inet, arp, bridge}` and `<name>` matches `[A-Za-z_][A-Za-z0-9_-]*`.
- Inside tables, requires at least one `chain <name> { ... }` block with balanced `{}` (depth `<= 16`).
- Validates optional `type <filter|nat|route> hook <input|output|forward|prerouting|postrouting> priority <-300..300>;`, `policy <accept|drop>;`, and rule lines.
- Rejects unbalanced braces, unknown address family, invalid hook/type/policy, out-of-range priority, `chain` outside `table`, empty ruleset, missing semicolons on `type`/`policy`, bare `CR`, and control bytes.

## Deterministic Build & Verification
- Compiler: `selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile --geo 16384,0,0 --region-result`
- Binary: `nftables_conf_hdr_pure_gs_gate.elf` (`` bytes, `DET=true`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- SHA-256: ``
- Self-tests: `44/44 PASS` (`20` positive + `24` negative, magic `0x4e4654`)
- 2-run runtime parity (`env -i PATH=""`, `65,536` bytes stdout): ``

## Repro
```sh
env -i PATH="" ./nftables_conf_hdr_pure_gs_gate.elf < input_16384.bin | sha256sum
sha256sum -c SHA256SUMS
```
