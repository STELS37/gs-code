# ip-icmp-frag-pure-gs

Standalone deterministic Pure-GS zero-libc RFC 791 IPv4 / RFC 8200 IPv6 header validator (RFC 1071 checksum, extension header chain bounds), fragment guard (Ping-of-Death, Teardrop/overlap, tiny non-final fragment), and RFC 792/4443 ICMPv4/ICMPv6 policy gate.

## Files

- `ip_icmp_frag_pure_gs_gate.gs` — strict linear `s:ints` policy engine & 40-check self-verifying gate (no recursion, no linear binding reuse, zero `std/` changes).
- `ip_icmp_frag_pure_gs_gate.elf` — deterministic ELF64 zero-libc binary (`486474` bytes, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true`).
- `SHA256SUMS` — SHA-256 checksums for gate source, binary, and README.

## Deterministic Build

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ip-icmp-frag-pure-gs/ip_icmp_frag_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ip-icmp-frag-pure-gs/ip_icmp_frag_pure_gs_gate.elf \
  --regions 1 --scalars 0 --region-result --geo 8192,0,0
```

## Runtime ABI

- Input (stdin): `struct.pack("<Q", 8192) + bytes(32768)`
- Output (stdout):
  - Summary `<8i` at byte offset `31744` (`s[7936..7943]`): `(overall_ok, passed, total, last_fail, ip_ok, icmp_ok, abi_ver, magic)` where `abi_ver=1` and `magic=0x49504647` (`"IPFG"` / `1229997639`).
  - Per-check flags `<40i` at byte offset `31776` (`s[7944..7983]`).

## Policy Coverage (40/40 PASS)

- **Checks 1–10 (IPv4 RFC 791 & RFC 1071):** valid header & checksum, truncation (`err=3`), wrong version (`err=1`), `IHL < 5` (`err=2`), `total_len > pkt_len` (`err=3`), `TTL=0` (`err=4`), bad checksum (`err=5`), `hlen > total_len` (`err=3`), larger frame length, `hlen=20`.
- **Checks 11–20 (IPv6 RFC 8200 & Extension Header chain):** valid base header, truncation (`err=3`), wrong version (`err=1`), `payload_len` mismatch (`err=3`), `hop_limit=0` (`err=4`), valid Hop-by-Hop ext header, Routing Header Type 0 reject (`err=7`), ext header loop reject (`err=8`), truncated ext header (`err=3`), long chain reject (`err=8`).
- **Checks 21–30 (Fragment guards):** non-overlapping pair, Ping-of-Death `off+len > 65535` (`err=9`), overlapping/Teardrop fragment (`err=10`), duplicate fragment (`err=10`), tiny non-final fragment `<8` B (`err=11`), non-multiple-of-8 `MF=1` (`err=11`), final tiny fragment allowed, max boundary `65528+7=65535` allowed, zero-length reject (`err=9`).
- **Checks 31–40 (ICMPv4/ICMPv6 RFC 792/4443):** valid Echo Request & RFC 1071 checksum, bad checksum (`err=5`), disallowed type/code (`err=12`), length bounds `<8` / `>1500` (`err=13`), rate limit exceeded (`err=14`).

## Verification Snapshot

- Binary size: `486474` bytes
- Binary SHA-256: `9e95a96cb6d4a31c7a9172c0da38457d3d51a3c478a504d648a05219434046a2`
- Execution under `env -i PATH=""`: `SUMMARY=(1, 40, 40, 0, 1, 1, 1, 1229997639)`, `rc1=0 rc2=0`, 2-run parity `True`
- Output SHA-256: `ed07363a7fbfe56be4777779894d57754e9bf0c08247264a49679254ff0df48c`
