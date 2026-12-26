# redis-cluster-pure-gs

Standalone Pure-GS zero-libc Redis Cluster CRC16-CCITT/XMODEM (`poly=0x1021`, `init=0`) hash-slot router (`mod 16384`, `{hash_tag}`) and `MOVED`/`ASK`/`CLUSTERDOWN`/`TRYAGAIN` redirect & cross-slot security guard.

## Files
- `redis_cluster_pure_gs_gate.gs` — strict single-use linear `s:ints` source (`iterate(...)`, zero recursion, does not modify `std/`, `src/selfhost/`, `selfhost-pure-gs/gen/*.elf`, or duplicate `resp3-pure-gs/`).
- `redis_cluster_pure_gs_gate.elf` — deterministic static zero-libc ELF64 binary (`66154` bytes, `sha256: c8672cd006dca3792ed63f879304882324350c4708f9eb522b1e4a504d039505`, `DET=true`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`).
- `SHA256SUMS` — checksum manifest for source, ELF64 binary, and README.

## Coverage (40/40 PASS)
- **Checks 1–12**: CRC16-CCITT/XMODEM (`"123456789" -> 0x31C3 (12739)`, `"" -> 0`, `"foo" -> 12182`, `"bar" -> 5061`, `"a" -> 15495`, `"user1000" -> 3443`) and `{...}` hash-tag extraction rules (first `{` + first `}` after it; empty `{}` hashes full key; unclosed `{` hashes full key).
- **Checks 13–20**: Multi-key `CROSSSLOT` guard for `MGET`/`MSET` (2-key and 3-key same/different slots, empty tag mismatch).
- **Checks 21–30**: Valid `MOVED`/`ASK`/`CLUSTERDOWN`/`TRYAGAIN` parsing, max redirect hops cap (`<= 5`), strict loopback/SSRF guard (`127.0.0.1`, `localhost`).
- **Checks 31–40**: Reject slot `>= 16384`, non-digit slot, port `0`/`65536`, missing colon, empty host, CRLF/NUL smuggling, unknown verb; accept max valid port `65535`.

## Build & Verify
```sh
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/redis-cluster-pure-gs/redis_cluster_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/redis-cluster-pure-gs/redis_cluster_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
sha256sum -c SHA256SUMS
```
Executed under `env -i PATH=""` with `struct.pack("<Q", 8192) + b"\x00" * 32768`:
- `PASS=40/40`, `magic=0x52434C53` (`"RCLS"`), `abi_ver=1`
- 2-run SHA-256 parity: `00a1234e321d28a7811a5e48b1e7e77b0a630b8417c3487791f8fab7145229f6`
