# dgraph-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Dgraph `[tool.dgraph]` TOML configuration (pivoted from existing `neo4j-toml-hdr-pure-gs/`).

- Allowlisted keys: `tls`, `compression`, `alpha`, `zero`, `namespace`, `user`, `password`, `timeout`, `max_retries`, `pool_size`, `auth_header`, `app_name`.
- Rejects control bytes (`err=1`), bare CR (`err=2`), syntax errors (`err=3`), disallowed sections (`err=4`), duplicate sections (`err=5`), duplicate keys via staged pending slot (`err=6`), unknown keys (`err=7`), empty values (`err=8`), and invalid booleans (`err=9`).
- `MAGIC`: `1145524816` (`0x44475250` / `DGRP`).
- Deterministic build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""` with verified 2-run SHA-256 parity.
