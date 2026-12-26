# ethers-etc-linux-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for Linux `/etc/ethers` (`ethers(5)`) Ethernet MAC-to-hostname/IPv4 mapping tables.

## Rules
- Line format: `<mac> <hostname|ipv4> [# comment]`
- MAC address: strict IEEE 802 6-octet colon-separated hex (`xx:xx:xx:xx:xx:xx`, exact length `17`, `[0-9A-Fa-f]`)
- Target: hostname (`1..63` chars `[A-Za-z0-9.-]`, no leading/trailing `-` or `.`, no `..`, no label starting/ending with `-`) or valid IPv4 dotted-quad (`0..255` per octet, no leading zeros)
- Duplicate MAC rejection and case-insensitive duplicate target rejection (up to 16 entries per document, O(1) generation-stamped)
- Full-line and inline `#` comments, `LF`/`CRLF` line endings, control-byte/DEL/bare-CR rejection, document length `1..512`

## Build & Verify
Compiled deterministically via `selfhost-pure-gs/bin/gs_driver_p3.elf`:
```
gs_driver_p3.elf --det-compile ethers_etc_linux_hdr_pure_gs_gate.gs ethers_etc_linux_hdr_pure_gs_gate.elf --geo 16384,0,0 --region-result
```
- `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`
- 44 deterministic self-tests (`20` positive + `24` negative), magic `1163151442` (`"ETHR"`)
- Checksums verified via `sha256sum -c SHA256SUMS`
