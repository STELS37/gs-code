# fluentbit-ini-cfg-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator gate for **Fluent Bit** `.conf` INI telemetry pipeline configurations.

## Validated Rules
- ASCII `LF`/`CRLF` framing, `#` comments, and blank lines; rejects disallowed control bytes (`< 0x20` except `HT`/`LF`/`CR`, and `DEL`).
- Allowed sections: `[SERVICE]`, `[INPUT]`, `[FILTER]`, `[OUTPUT]`; rejects unknown sections, unclosed `[`, trailing garbage after `]`, and directives before the first section.
- Requires at least one `[INPUT]` and at least one `[OUTPUT]`.
- Requires non-empty `Name` in every `[INPUT]`, `[FILTER]`, and `[OUTPUT]`, and non-empty `Match` in every `[FILTER]` and `[OUTPUT]`.
- Validates `Log_Level` in `{off, error, warn, info, debug, trace}` in `[SERVICE]`.
- Validates numeric `Port` in `1..65535`.
- Rejects keys without values and invalid key characters.

## Build & Verification
- Compiler: `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result`
- Binary: `fluentbit_ini_cfg_hdr_pure_gs_gate.elf` (`` B, `INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
- SHA-256: ``
- Self-test: `44/44 PASS` (`MAGIC=0x46424954`, `OK=1`, `ERR=0`)
- 2-run deterministic stdout SHA-256 under `env -i PATH=""`: ``
