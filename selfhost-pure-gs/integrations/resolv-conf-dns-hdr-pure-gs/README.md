# resolv-conf-dns-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for Linux **`/etc/resolv.conf`** DNS resolver configuration files.

## Validated Rules
- ASCII `LF`/`CRLF` framing, blank lines, and `#`/`;` comments; rejects disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `DEL`).
- Requires `1..3` valid `nameserver <IPv4>` entries (strict 4-octet `0..255`, no leading zeros except `0`).
- Allows `domain <dns_name>` (single valid DNS name) and `search <dns_name>...` (`1..6` valid DNS names; labels `[a-zA-Z0-9-]`, no leading/trailing `-`).
- Allows `options` flags (`rotate`, `edns0`, `trust-ad`) and bounded key:value options (`ndots:<0..15>`, `timeout:<1..30>`, `attempts:<1..5>`).
- Rejects invalid IPv4 octets, `> 3` nameservers, missing/extra arguments, unknown directives or options, out-of-range option values, empty input, and control bytes.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `resolv_conf_dns_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x52534c56`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
