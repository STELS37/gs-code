# STD Systemic Services Contracts (ABI v1)

Phase 2 pure-GS zero-libc contracts built alongside `std/io_contract.gs` and `std/schema.gs`.
No derived `.elf` binaries are committed to Git (Phase 0 moratorium); modules are compiled and verified into `/tmp/gs_svc_*.elf` by `scripts/test-std-services.py` and removed in `finally:`.

## Modules

| Module | Prefix | Error Range | Scope |
| --- | --- | --- | --- |
| `std/net_contract.gs` | `netc_` | `301..308`, `399` | TCP/Unix socket state machine, port/address/MTU bounds, IPv4 octet check, queue/backpressure (`0=OK`, `1=SHED_SOFT`, `2=REJECT_HARD`), timeout validation |
| `std/http_contract.gs` | `httpc_` | `401..408`, `499` | HTTP/1.1 request line, header envelope & CRLF/NUL injection protection, `Content-Length` / `Transfer-Encoding` smuggling defense, body limits, status rules |
| `std/kv_contract.gs` | `kvc_` | `501..508`, `599` | Embedded WAL/KV frame header (`GSKV` = `0x47534B56`, v1), length/truncation bounds, CRC/sequence monotonicity, `GET/PUT/DEL/SCAN`, compaction/recovery state machine |

## Verification Contract

- Strictly zero duplicate function names within each module, across the 3 modules, and vs. existing `std/*.gs` (excluding entry point `main`).
- At most `6` arguments per function (`--regions 0 --scalars 6`).
- Deterministic compilation (`DET=true`), zero-libc (`INTERP=0 DYN_SEC=0 NEEDED=0`).
- Positive and fail-closed negative tests executed under `env -i PATH=""`.

Run:
```bash
python3 scripts/test-std-services.py
```
