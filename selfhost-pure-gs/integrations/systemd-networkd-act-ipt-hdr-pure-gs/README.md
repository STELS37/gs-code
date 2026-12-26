# systemd-networkd-act-ipt-hdr-pure-gs

Pure-GS zero-libc static ELF64 validator for Linux `tc-ipt(8)` / `[IptAct]` legacy iptables target traffic control action INI configuration.

## Allowlisted Keys (`[IptAct]`)
- `Parent` (`root`, `ingress`, `clsact`, `none`, or `maj:min` hex handle)
- `Index` (decimal integer >= 1)
- `Action` (`ok`, `pass`, `drop`, `shot`, `reclassify`, `continue`, `pipe`, `trap`, `redirect`)
- `Table` (`filter`, `nat`, `mangle`, `raw`, `security`)
- `Hook` (`prerouting`, `input`, `forward`, `output`, `postrouting`)
- `Target` (safe printable token, 1..32 bytes)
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
- Built-in deterministic self-test: `56/56 PASS`, magic `0x49505441` (`1230001217`)
