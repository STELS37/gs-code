# blackbox-exporter-yaml-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Prometheus Blackbox Exporter `blackbox.yml` configuration files.

- **Top-level key**: `modules:` (required, unique, only allowlisted top-level key)
- **Nested syntax**: module names and prober mappings (`prober`, `timeout`, `http`, `tcp`, `dns`, `icmp`, `grpc`) or list items (`- ...`); requires at least one entry under `modules:`
- **Hardening**: `#` comments, `LF`/`CRLF`, duplicate top-level key rejection, tab-indentation rejection, orphan nested line rejection, bare CR rejection, control-byte rejection
- **ABI**: Magic `1111641554` (`0x42425852` `"BBXR"`), `HDR=(1111641554, 46, 0, 46, 1)`
- **Build**: `gs_driver_p3.elf --det-compile --geo 1024,0,0,0,0,0,0,0 --region-result`
- **ELF**: `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`, `29082` bytes, SHA-256 `5ff0d640c2ab7fe759d6d019563ad6a6ce21c1f13f707f4face0ad2a031d039a`
- **Verification**: `46/46 PASS`, 2-run `env -i PATH=""` parity verified, `SHA256SUMS 3/3 OK`
