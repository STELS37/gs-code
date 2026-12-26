# couchbase-toml-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Couchbase `[tool.couchbase]` TOML configuration.

- Allowlisted keys: `tls`, `compression`, `connection_string`, `username`, `password`, `bucket`, `scope`, `collection`, `kv_timeout`, `query_timeout`, `max_retries`, `app_name`.
- Rejects control bytes (`err=1`), bare CR (`err=2`), syntax errors (`err=3`), disallowed sections (`err=4`), duplicate sections (`err=5`), duplicate keys via staged pending slot (`err=6`), unknown keys (`err=7`), empty values (`err=8`), and invalid booleans (`err=9`).
- `MAGIC`: `1128415571` (`0x43424153` / `CBAS`).
- Deterministic build: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Self-tests: `48/48 PASS` under `timeout 3s env -i PATH=""` with verified 2-run SHA-256 parity.
