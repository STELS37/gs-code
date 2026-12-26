# frr-zebra-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for FRRouting `zebra.conf` / `frr.conf` routing daemon configuration files.

## Validated Rules
- Allowlisted top-level directives/blocks: `hostname`, `password`, `enable`, `log`, `service`, `interface`, `ip`, `ipv6`, `router`, `route-map`, `access-list`, `line`, `vrf`
- Indented sub-commands permitted after block directives (`interface`, `router`, `route-map`, `line`, `vrf`); rejected before any block
- Duplicate `hostname` rejection and non-empty `hostname` argument enforcement
- `!` and `#` comments (full-line and inline)
- `LF` and `CRLF` line endings (bare/lone `\r` rejected)
- Control-byte and tab (`\t`, `0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`) rejection
- Non-empty configuration requirement (empty or comment-only rejected)

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  frr_zebra_conf_hdr_pure_gs_gate.gs frr_zebra_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test ABI
- Stdin: `<8192 LE u32, 0 LE u32> + 32768 zero bytes`
- Stdout: `32768` bytes (`8192` LE `i32`)
- Header `s[7936..7943]`: `(1, 44, 44, -1, 1, 1, 1, 1179796017)` (magic `0x46525231` `"FRR1"`)
- Per-test pass flags: `s[7944..7987]` (`44/44 PASS`)
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
