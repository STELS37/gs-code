# bird-bgp-conf-hdr-pure-gs

Standalone pure-GS zero-libc ELF64 validator for BIRD Internet Routing Daemon (`bird.conf`) configuration files.

## Validated Rules
- Allowlisted top-level directives/blocks: `log`, `router`, `protocol`, `filter`, `function`, `template`, `define`, `include`, `table`, `ipv4`, `ipv6`, `watchdog`
- Balanced `{` / `}` braces (maximum nesting depth 8, unmatched/unclosed rejection)
- Semicolon termination required for top-level non-block directives
- `#` comments (outside double-quoted strings)
- Double-quoted strings with `\"` and `\\` escapes (newline inside string rejected)
- `LF` and `CRLF` line endings (lone/bare `\r` rejected)
- Duplicate top-level `router id` rejection (other `router` sub-directives allowed)
- Control-byte and tab (`\t`, `0x00..0x08`, `0x0b..0x0c`, `0x0e..0x1f`, `0x7f`) rejection
- Non-empty configuration requirement (empty or comment-only rejected)

## Build
```sh
selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  bird_bgp_conf_hdr_pure_gs_gate.gs bird_bgp_conf_hdr_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
```

## Self-Test ABI
- Stdin: `<8192 LE u32, 0 LE u32> + 32768 zero bytes`
- Stdout: `32768` bytes (`8192` LE `i32`)
- Header `s[7936..7943]`: `(1, 44, 44, -1, 1, 1, 1, 1112687665)` (magic `0x42524431` `"BRD1"`)
- Per-test pass flags: `s[7944..7987]` (`44/44 PASS`)
- `DET=true`, `zero_libc=1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
