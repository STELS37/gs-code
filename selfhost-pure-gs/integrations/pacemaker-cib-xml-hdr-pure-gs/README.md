# pacemaker-cib-xml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for Pacemaker Cluster Information Base (`cib.xml`) headers and XML structure.

## Validated Rules
- Required single `<cib>` root element (paired `<cib>...</cib>` or self-closing `<cib .../>`); rejects empty, comment-only, duplicate `<cib>`, or non-`<cib>` root
- Allowlisted `<cib>` attributes with duplicate-attribute rejection: `validate-with`, `crm_feature_set`, `epoch`, `admin_epoch`, `num_updates`, `have-quorum` (double-quoted values required)
- Allowlisted child sections: `configuration`, `crm_config`, `nodes`, `resources`, `constraints`, `status`
- Balanced tag nesting stack (depth <= 8) with exact opening/closing tag-ID match and unclosed/mismatched tag rejection
- XML comments (`<!-- ... -->`) with unclosed comment rejection
- `LF` and `CRLF` line endings (bare/lone `\r` rejected)
- Control-byte rejection (`0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`)

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  pacemaker_cib_xml_hdr_pure_gs_gate.gs pacemaker_cib_xml_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test ABI
- Stdin: `<8192 LE u32, 0 LE u32> + 32768 zero bytes`
- Stdout: `32768` bytes (`8192` LE `i32`)
- Header `s[7936..7943]`: `(1, 44, 44, -1, 1, 1, 1, 1346585137)` (magic `0x50434231` `"PCB1"`)
- Per-test pass flags: `s[7944..7987]` (`44/44 PASS`)
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
