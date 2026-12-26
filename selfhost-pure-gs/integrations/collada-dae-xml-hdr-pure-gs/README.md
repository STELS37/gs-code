# collada-dae-xml-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator gate for **COLLADA 1.4/1.5 (`.DAE`)** XML document framing.

## Scope

Validates ASCII/UTF-8 COLLADA `.DAE` headers using strict linear `s:ints` (zero recursion, zero nested `iterate`):

- Optional `<?xml ...?>` declaration
- Root `<COLLADA ...>` with `xmlns=` referencing `collada.org/` and `version="1.4.0"`, `"1.4.1"`, or `"1.5.0"`
- Required `<asset>...</asset>` containing `<up_axis>` (`X_UP`, `Y_UP`, or `Z_UP`)
- Optional `<library_geometries>` detection
- Balanced tag depth check (`depth <= 16`)
- Closing `</COLLADA>` required
- Rejects control bytes (`< 32` except tab/LF/CR, or `0x7F`), truncation, bad root/closing tag, bad version, missing `<asset>`, invalid `<up_axis>`, and unbalanced or overly nested tags

## Memory Map (`--geo 16384,0,0 --region-result`)

- `0..255`: raw `.DAE` XML buffer
- `1024`: parser error code (`0=OK`, `1..12=reject`)
- `1025`: version code (`1=1.4.0`, `2=1.4.1`, `3=1.5.0`)
- `1026`: `up_axis` code (`1=X_UP`, `2=Y_UP`, `3=Z_UP`)
- `1027`: `library_geometries` seen flag
- `4096..4139`: per-test pass flags (`tid 0..43`)
- `4200..4243`: per-test actual values
- `16000..16006`: summary tuple `(all_ok, passed, 44, first_fail, group_a_passed, group_b_ok, 0x444145)`

## Build & Verify

```sh
env -i PATH="" ./selfhost-pure-gs/bin/gs_driver_p3.elf \
  --det-compile \
  selfhost-pure-gs/integrations/collada-dae-xml-hdr-pure-gs/collada_dae_xml_hdr_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/collada-dae-xml-hdr-pure-gs/collada_dae_xml_hdr_pure_gs_gate.elf \
  --geo 16384,0,0 --region-result
```

Run under `env -i PATH=""` with stdin `struct.pack("<Q", 16384) + bytes(16384 * 4)`. Expected result: `44/44 PASS` (`s[16000]==1`, `s[16001]==44`, `s[16002]==44`, `s[16003]==0`, `s[16004]==22`, `s[16005]==1`, `s[16006]==0x444145`).
