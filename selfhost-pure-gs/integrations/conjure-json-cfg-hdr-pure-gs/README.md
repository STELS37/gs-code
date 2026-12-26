# conjure-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Tor Conjure pluggable transport RFC 8259 JSON configuration objects.

- **Allowlisted top-level keys (12):** `url`, `front`, `fronts`, `transport`, `registrar`, `utls`, `register_timeout`, `max_conns`, `listen`, `state_dir`, `log_file`, `flags`.
- **Checks:** strict root object framing, `LF`/`CRLF` line endings with bare-CR rejection (`prev_cr` slot `4`), staged pending key-bit slot (`7`) flushed into seen-key bitmask (`6`) on `:` to reject duplicate top-level keys, trailing-comma rejection, control-byte rejection (`< 0x20` and `0x7f`), escape validation, and non-empty object enforcement.
- **Deterministic build:** compiled with `gs_driver_p3.elf --det-compile conjure_json_cfg_hdr_pure_gs_gate.gs conjure_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- **Verification:** `44/44` deterministic self-test cases (`MAGIC=0x434f4e4a`), zero-libc static ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`), 2-run SHA-256 parity under `timeout 3s env -i PATH=""`.
