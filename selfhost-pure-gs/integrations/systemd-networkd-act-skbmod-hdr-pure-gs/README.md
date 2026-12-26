# systemd-networkd-act-skbmod-hdr-pure-gs

Standalone pure-GS zero-libc static ELF64 validator for Linux `tc-skbmod(8)` (`[Skbmod]`) Ethernet/packet modification action INI configs.

## Rules Verified
- Section header: `[Skbmod]` (duplicate section rejection)
- Allowlisted keys: `Kind`, `DMAC`, `SMAC`, `EType`, `SwapMAC`, `ECN`, `Index`, `Control`, `Bind`, `RefCount`, `SkipHW`, `SkipSW`
- Comments: `#` and `;`
- Line endings: `LF` and `CRLF` (bare `CR` rejected)
- Duplicate key rejection via staged pending key slot (`2056`) flushed into seen bitmask (`2049`)
- Control-byte (`<32` except `TAB`/`LF`/`CR`, `DEL=127`) and non-ASCII (`>127`) rejection
- Unknown sections/keys, empty keys/values, unclosed `[`, trailing text after `]`, and keys outside `[Skbmod]` rejected

## Build
```sh
env -i PATH="" ./selfhost-pure-gs/runtime/gs_driver_p3.elf \
  --det-compile systemd_networkd_act_skbmod_hdr_pure_gs_gate.gs \
  systemd_networkd_act_skbmod_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 4096,0,0,0,0,0,0,0 --region-result
```

## Result
- `MAGIC`: `0x534B424D` (`"SKBM"`)
- Self-tests: `52/52 PASS` (`OK=1`, `ERR=0`)
- Linkage: static zero-libc ELF64 (`INTERP=0 DYNAMIC=0 NEEDED=0`, `DET=true`)
