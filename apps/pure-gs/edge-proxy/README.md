# Pure-GS Edge-Proxy Daemon Core (`apps/pure-gs/edge-proxy/`)

Compact pure-GS zero-libc edge-proxy policy core (`mcp-webagents` / `myvpn` bridge) composing `std/io_contract`, `std/net_contract`, `std/http_contract`, `std/http_service`, `std/kv_wal`, `std/schema`, `std/dns`, `std/tls_record`, `std/tls13`, `std/tls13_key_schedule`, `std/hmac_tag_cmp`, and `std/x509_tbs` into a unified 7-stage fail-closed ingress decision matrix (`ep_ingress_decide_full`) with bounded buffers, zero dynamic allocations, and kernel seccomp-BPF sandboxing.

## Build (Never Commit Derived `.elf`)

```sh
mkdir -p .gs-cache/cas
GS_LAUNCHER_PATH="$PWD/bootstrap/stages/gs_launcher_p2.elf" \
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" \
  ./bootstrap/gs-seed.x86_64.elf --det-compile \
  apps/pure-gs/edge-proxy/main.gs .gs-cache/cas/edge_proxy.elf
```

Verified deterministic output:
- Size: `81351` bytes
- SHA-256: `d9d5ce0afd555331dffb7b5deb89b1824cb7ff218cb2fa62294e79ed146298e3`
- Flags: `DET=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`

## Invocation Protocol (Stage-1 `--scalar-result` ABI)

The Stage-1 entry stub enables `prctl(PR_SET_NO_NEW_PRIVS, 1)` and `seccomp(SECCOMP_SET_MODE_FILTER, len=57)`, then reads an **8-byte little-endian `i64` scalar** (`x`) from `stdin`:

- Passing fewer than 8 bytes on `stdin` (including empty `/dev/null`) exits with `exit(2)` (short read).
- Passing 8 bytes runs `ep_selftest()` (100 deterministic checks) and writes an 8-byte little-endian `i64` result to `stdout` (`0000000000000000` = `100/100 PASS`, exit code `0`):

```sh
printf '\0\0\0\0\0\0\0\0' | env -i PATH="" .gs-cache/cas/edge_proxy.elf | od -An -tx1
# -> 00 00 00 00 00 00 00 00   (exit 0, 100/100 PASS)
```

Verified 2-run stdout SHA-256 parity: `af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc`.

## Self-Test Coverage (100/100)

- `1..6`: route dispatch & method gating (`/healthz`, `/v1/frame`, `/v1/config/check`, `405`, `404`)
- `7..11`: frame envelope validation (magic `"EDGP"`, version, length/truncation, flags)
- `12..16`: `std/schema` config validation (YAML/JSON pass, invalid format/keys/depth)
- `17..20`: `std/http_contract` ingress, `CL+TE` smuggling rejection, body-limit enforcement
- `21..24`: `std/net_contract` backpressure shedding (`OK`/`SHED_SOFT`/`REJECT_HARD`) & socket FSM
- `25..26`: `std/io_contract` buffer/timeout/events & `io_classify_rw` (`EAGAIN`/`EOF`/`ETIMEDOUT`)
- `27..28`: fail-closed effect mask (`15` allowed; `EF_PROC=256` and negative masks rejected `501`)
- `29..34`: `std/http_service` HTTP/1.1 keep-alive lifecycle & typed error status mapping
- `35..41`: `std/kv_wal` aligned record sizing, `mmap` bounds, checksum, crash-safe replay, checkpoint trigger
- `42..44`: graceful drain/shutdown transitions & bounded queue drain
- `45..50`: `std/dns` RFC 1035 upstream header, section count, qtype/qclass validation
- `51..54`: `std/dns` compression-pointer loop/jump-limit guard (`611`) & A/AAAA RDATA bounds
- `55..61`: `std/tls_record` RFC 8446 record framing, monotonic epoch guard (`621`), nonce sequence ceiling
- `62..64`: `std/tls_record` alert-to-action mapping (`close_notify` `200`, fatal `502`, unknown `400`) & epoch transitions
- `65..74`: `std/x509_tbs` RFC 5280/6125 cert TBSCertificate, DER TLV, validity window (`631`), forbidden v1 extensions, serial length, SAN wildcard rules (`632`), Gregorian leap day
- `75..82`: 6-stage `ep_ingress_decide` DNS -> TLS -> X.509 -> HTTP -> KV WAL -> Schema pipeline (`0` / `701..706`)
- `83..88`: TLS 1.3 handshake/cipher-suite/key-schedule HKDF-Label validation (`641..644`)
- `89..94`: anti-replay sequence guard (`645`), nonce collision (`646`), constant-time AEAD/Finished tag verification via `std/hmac_tag_cmp` (`647`)
- `95..96`: KeyUpdate epoch bump enforcement at sequence ceiling (`648`)
- `97..100`: 7-stage `ep_ingress_decide_full` end-to-end decision matrix (`701..707`, fail-closed precedence)
