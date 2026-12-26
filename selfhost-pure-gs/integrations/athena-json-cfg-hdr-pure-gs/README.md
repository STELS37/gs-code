# athena-json-cfg-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 AWS Athena cloud OLAP database JSON configuration validator.

- Magic: `0x4154484E` (`ATHN`)
- Binary: `athena_json_cfg_hdr_pure_gs_gate.elf` (59034 bytes, static zero-libc, `INTERP=0 DYNAMIC=0 NEEDED=0`)
- Self-tests: `44/44 PASS` (header version `1`)
- 2-run `env -i PATH=""` stdout parity SHA-256: `01b9644fc7adc64eb6cd9828f4c14cf68e34aae5216618b471df111bed29d265`
- Build: `./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile athena_json_cfg_hdr_pure_gs_gate.gs athena_json_cfg_hdr_pure_gs_gate.elf --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`

## Allowlisted Top-Level Keys (12)

`workgroup`, `catalog`, `database`, `output_location`, `region`, `aws_profile`, `encryption_option`, `kms_key`, `timeout_ms`, `max_retries`, `poll_interval_ms`, `cluster_name`

## Validation Rules

- Strict RFC 8259 JSON object syntax (root must be object, proper colon/comma/string/value structure, no trailing garbage)
- Duplicate top-level key rejection via staged pending bit slot (`582`) flushed into committed seen mask (`580`)
- Trailing-comma rejection
- Control-byte and bare-CR rejection
- 30-byte key buffer (`540..569`), key length slot (`530`), input length slot (`512`)
