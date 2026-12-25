# redis-resp3-pure-gs

Deterministic Pure-GS zero-libc Redis RESP2/RESP3 wire codec, command framer, client state machine, and `seccomp-BPF` contract gate (`redis_resp3_pure_gs_gate.{gs,elf}`).

## Guarantees

- **Zero libc / pure static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`55,466` bytes, SHA-256 `620aadee39005ace86efd91124d0bcf244d9cf7a287dbcfcf995e076f1436370`).
- **Pure-GS / zero `.sh`**: only `.gs`, `.elf`, `SHA256SUMS`, and `README.md`.
- **Linear `ints` & `iterate`**: strictly single-use `ints` bindings and explicit nesting stack (`MAX_DEPTH = 8`) without recursion.
- **Seccomp-BPF contract**: aligned with `effect_seccomp_plan.gs` (`7ec15ad` / unified `4f712df7` lattice) for `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`, `77` BPF instructions).

## Protocol Coverage

- **RESP2/RESP3 wire decoding**: simple strings (`+`), errors (`-`), integers (`:`), bulk strings (`$`, empty `$0`, null `$-1`), arrays (`*`, empty `*0`, null `*-1`), RESP3 null (`_`), booleans (`#t`/`#f`), maps (`%`), pushes (`>`).
- **Command framing**: `PING`, `AUTH`, `HELLO 3`, `GET`, `SET`, `DEL`, `LPUSH`, `BRPOP` with fail-closed bare-LF (`\n`), bare-CR (`\r`), and CRLF (`\r\n`) injection defense (`-10`).
- **Fail-closed guards**: truncated frame (`-1`), missing CRLF (`-2`), invalid type prefix (`-3`), bad integer (`-4`), negative bulk/array length `< -1` (`-5`), oversized bulk `> 512` (`-6`), oversized aggregate `> 64` (`-7`), nesting depth `> 8` (`-8`), trailing garbage (`-9`), CRLF injection (`-10`), bad boolean (`-11`), bad null (`-12`), output buffer overflow (`-14`), invalid client SM transition (`-15`).

## Verification

Compiled with `gs_driver_p3.elf --det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result`:

- **Gate summary (`s[7936..7947]`)**: `ok=1`, `32/32` PASS, `first_fail_id=0`, `seccomp_mask=72`, `seccomp_bpf_insns=77`, `max_depth_limit=8`.
- **2-run output parity under `env -i PATH=""`**: SHA-256 `7590e7afd5a735980125d350532248604d8d3e1c2321e2bb0a3c9ac0a924b0ee` (identical across both runs).
