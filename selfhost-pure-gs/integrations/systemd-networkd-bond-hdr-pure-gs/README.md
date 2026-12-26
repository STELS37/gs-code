# systemd-networkd-bond-hdr-pure-gs

Standalone Pure-GS zero-libc static ELF64 validator for `systemd.netdev(5)` `[NetDev]` + `[Bond]` virtual link bonding configuration files.

## Supported Syntax & Policy Rules
- Sections: `[NetDev]` (required, single instance), `[Bond]` (optional, single instance)
- Comments (`#`, `;`), blank lines, `LF`/`CRLF`
- Allowlisted keys (15 total, duplicate rejection via 15-bit mask, strict section ownership):
  - `[NetDev]`: `Name` (`1..15` chars `[A-Za-z0-9_.-]`), `Kind=bond`
  - `[Bond]`:
    - `Mode`: `balance-rr|active-backup|balance-xor|broadcast|802.3ad|balance-tlb|balance-alb`
    - `TransmitHashPolicy`: `layer2|layer3+4|layer2+3|encap2+3|encap3+4`
    - `LACPTransmitRate`: `fast|slow`
    - `MIIMonitorSec`, `UpDelaySec`, `DownDelaySec`: unsigned integer + optional `s|ms|us`
    - `MinLinks`, `PacketsPerSlave`: `0..65535`
    - `ResendIGMP`, `GratuitousARP`: `0..255`
    - `AdSelect`: `stable|bandwidth|count`
    - `AllSlavesActive`: `yes|no|true|false`
    - `FailOverMACPolicy`: `none|active|follow`
- Error codes: 1=control byte, 2=empty/missing `[NetDev]`/`Name`/`Kind=bond`, 3=bad/unknown/duplicate section, 4=key before/wrong section, 5=missing `=`/malformed line, 6=unknown key, 7=duplicate key, 8=bad `Name`, 9=bad `Kind`, 10=bad enum value, 11=bad numeric/duration value.

## Build & Self-Test ABI
Compiled deterministically via `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`.
- Output header at `s[7936..7943]`: `(overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x424e4431)`
- Per-test flags at `s[7944..7987]` (44 deterministic self-tests)
