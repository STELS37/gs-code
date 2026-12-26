# Pure-GS Edge-Proxy Daemon Core (`apps/pure-gs/edge-proxy/`)

Compact pure-GS zero-libc edge-proxy policy core (`mcp-webagents` / `myvpn` bridge) composing `std/io_contract`, `std/net_contract`, `std/http_contract`, `std/http_service`, `std/kv_wal`, and `std/schema` with bounded buffers, zero dynamic allocations, and fail-closed kernel seccomp-BPF sandboxing.

## Build (Never Commit Derived `.elf`)

```sh
mkdir -p .gs-cache/cas
GS_LAUNCHER_PATH="$PWD/bootstrap/stages/gs_launcher_p2.elf" \
GS_SELFHOST_GEN_DIR="$PWD/bootstrap/stages" \
  ./bootstrap/gs-seed.x86_64.elf --det-compile \
  apps/pure-gs/edge-proxy/main.gs .gs-cache/cas/edge_proxy.elf
```

Verified deterministic output:
- Size: `41463` bytes
- SHA-256: `26741e180e4faae4d31dfdf0cab89602a4c175c5453661a4b8a7a982ce81a4b3`
- Flags: `DET=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`

## Invocation Protocol (Stage-1 `--scalar-result` ABI)

The Stage-1 entry stub enables `prctl(PR_SET_NO_NEW_PRIVS, 1)` and `seccomp(SECCOMP_SET_MODE_FILTER, len=57)`, then reads an **8-byte little-endian `i64` scalar** (`x`) from `stdin`:

- Passing fewer than 8 bytes on `stdin` (including empty `/dev/null`) exits with `exit(2)` (short read).
- Passing 8 bytes runs `ep_selftest()` (44 deterministic checks) and writes an 8-byte little-endian `i64` result to `stdout` (`0000000000000000` = `44/44 PASS`, exit code `0`):

```sh
printf '\0\0\0\0\0\0\0\0' | env -i PATH="" .gs-cache/cas/edge_proxy.elf | od -An -tx1
# -> 00 00 00 00 00 00 00 00   (exit 0, 44/44 PASS)
```

Verified 2-run stdout SHA-256 parity: `af5570f5a1810b7af78caf4bc70a660f0df51e42baf91d4de5b2328de0e83dfc`.
Standalone peak RSS (`/usr/bin/time -v`): `N/A` KB.

## Self-Test Coverage (44/44)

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
