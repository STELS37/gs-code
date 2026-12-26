# vacuum-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Vacuum OpenAPI linter JSON configuration (`vacuum.conf.json` / `.vacuum.json`).

## Validation Rules
- Strict RFC 8259 JSON root object with `LF`/`CRLF`/space/tab whitespace handling.
- 12 allowlisted top-level keys: `$schema`, `ruleset`, `extends`, `severity`, `functions`, `formats`, `ignore`, `output`, `details`, `hardMode`, `allResults`, `silent`.
- Duplicate top-level key rejection via 12-bit seen mask (staged pending slot `572 -> 560`).
- Trailing-comma rejection (objects and arrays), unquoted-key rejection, and control-byte rejection.

## Build & Verification
- Compiler: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile vacuum_json_cfg_hdr_pure_gs_gate.gs vacuum_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`
- Binary: `vacuum_json_cfg_hdr_pure_gs_gate.elf` (56474 B, SHA-256 `b6b06edad96fe1fddd537bd29823cb87b3b04ca8ce86748fa014761a0aecf915`, `DET=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-test: `44/44 PASS` (22 valid + 22 invalid), magic `0x5641434D` (`VACM`), version `1`.
- 2-run `env -i PATH=""` stdout parity SHA-256: `eb11e49ebec953011d95c38a0485b08e49d0bdb1c0a08b8feef8014636b3b034`.
