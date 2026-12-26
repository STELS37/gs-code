# coredns-corefile-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for CoreDNS `Corefile` configuration files.

## Scope
- **Server blocks**: top-level `<zone[:port]> { ... }` blocks (e.g., `.:53 { ... }`)
- **Allowlisted plugins**: `errors`, `health`, `ready`, `kubernetes`, `prometheus`, `forward`, `cache`, `loop`, `reload`, `loadbalance`, `hosts`, `file`, `log`, `rewrite`
- **Syntax & safety checks**: balanced `{ }` braces (max depth 4), rejection of unknown plugins and top-level tokens without `{`, `#` comments, `LF`/`CRLF` line endings, bare CR and control-byte rejection

## Deterministic Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile coredns_corefile_hdr_pure_gs_gate.gs coredns_corefile_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF size: `16618` bytes
- ELF SHA-256: `722af769021f11495437498a3e8ee9bde89460746a0d24880ebb37ef81d1846b`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYN=0`, `NEEDED=0`
- Runtime ABI: stdin `<Q(8192) + 32768 zero bytes`, stdout `32768` bytes (`8192 x int32 LE`), executed under `env -i PATH=""`
- Self-test: `MAGIC=0x43444e53 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1 VSUM=44` (20 valid / 24 invalid cases)
- 2-run stdout SHA-256 parity: `78921b14e9bd89b586031c98c7045a66782edc73e5ee4b407c30f67b624343d4`
