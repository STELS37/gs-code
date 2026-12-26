# systemd-networkd-act-simple-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux `tc-simple(8)` / `[SimpleAct]` traffic control simple debug message action INI configuration.

## Allowlisted Keys (`[SimpleAct]`)
- `Parent` (`root`, `ingress`, `clsact`, `none`, or `maj:min` hex handle)
- `Index` (decimal integer >= 1)
- `Action` (`ok`, `pass`, `drop`, `shot`, `reclassify`, `continue`, `pipe`, `trap`, `redirect`)
- `Data` (safe printable token, 1..32 bytes)
- `SkipHW` (`yes`, `no`, `true`, `false`, `1`, `0`)
- `SkipSW` (`yes`, `no`, `true`, `false`, `1`, `0`)
- `Cookie` (even-length hex string, 2..32 hex digits)
- `Control` (`ok`, `pass`, `drop`, `shot`, `reclassify`, `continue`, `pipe`, `trap`, `goto`)
- `Flags` (hex `0x...` or decimal uint32)
- `Bind` (decimal integer >= 1)

## Guarantees
- Supports `#`/`;` comments and `LF`/`CRLF` line endings
- Rejects control bytes, bare CR, missing/duplicate/unknown/malformed sections, key-value pairs outside section, unknown keys, duplicate keys (via staged pending slot `2072` flushed into seen mask `2053`), empty keys/values, whitespace inside keys, invalid values, and empty sections
- Compiled deterministically via `gs_driver_p3.elf --det-compile --region-result` (`DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `zero_libc=1`)
- Built-in deterministic self-test: `56/56 PASS`, magic `0x53494D50` (`1397312848`)
