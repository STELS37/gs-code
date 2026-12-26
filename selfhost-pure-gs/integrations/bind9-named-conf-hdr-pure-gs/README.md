# bind9-named-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for BIND 9 `named.conf` configuration files.

## Scope
- **Allowlisted blocks**: `options`, `logging`, `zone`, `acl`, `controls`, `include`
- **Allowlisted directives**: `directory`, `listen-on`, `listen-on-v6`, `allow-query`, `allow-recursion`, `recursion` (`yes|no`), `dnssec-validation` (`yes|no|auto`), `forwarders`, `forward` (`first|only`), `type` (`primary|secondary|master|slave|hint|forward`), `file`
- **Syntax & safety checks**: balanced `{ ... };` braces, `;` statement terminators, `//` / `/* */` / `#` comments, `LF`/`CRLF` line endings, control-byte rejection

## Deterministic Build & Verification
- Compiler: `./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile bind9_named_conf_hdr_pure_gs_gate.gs bind9_named_conf_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- ELF size: `28266` bytes
- ELF SHA-256: `a1238afcd13addad51f8f0344b427e4578efbf36377c3507e88415f7f2512b28`
- Determinism: `DET=true`, `zero_libc=1`, `INTERP=0`, `DYN=0`, `NEEDED=0`
- Runtime ABI: stdin `<Q(8192) + 32768 zero bytes`, stdout `32768` bytes (`8192 x int32 LE`), executed under `env -i PATH=""`
- Self-test: `MAGIC=0x42394e43 PASS=44 FAIL=0 TOTAL=44 ALL_OK=1` (20 valid / 24 invalid cases)
- 2-run stdout SHA-256 parity: `b64ed22dbada3c70b5efc640a846a29720e68617cf19ccc60fdeb403676d6f16`
