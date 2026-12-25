# amqp091-pure-gs

Deterministic Pure-GS zero-libc AMQP 0-9-1 wire frame codec, field table encoder/decoder, connection/channel state machine, and `seccomp-BPF` contract gate (`amqp091_pure_gs_gate.{gs,elf}`).

## Guarantees

- **Zero libc / pure static ELF64**: `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`, `DET=true` (`38,842` bytes, SHA-256 `8f1bbf07eed0836234958d80793ee3c1954ea51f5d8eb457b2b50744bbbdf2db`).
- **Pure-GS / zero `.sh`**: only `.gs`, `.elf`, `SHA256SUMS`, and `README.md`.
- **Linear `ints` & `iterate`**: strictly single-use `ints` bindings (`docs/PURE_GS_LINEAR_INTS_GUIDE.md`), zero recursion, bounded field-table nesting (`MAX_TBL_DEPTH = 4`).
- **Seccomp-BPF contract**: aligned read-only with `effect_seccomp_plan.gs` (`7ec15ad` / unified `4f712df7` lattice) for `EF_NET_TCP | EF_TIME` (`64 | 8 = 72`, `77` BPF instructions). `std/` untouched.

## Protocol Coverage

- **Protocol header**: `AMQP\0\0\9\1` encode/decode with fail-closed validation on version mismatch (`-6`) and truncation (`-1`).
- **Wire frame codec**: frame types `1` (Method), `2` (ContentHeader), `3` (ContentBody), `8` (Heartbeat), big-endian `channel` (u16) and `payload_len` (u32), mandatory frame-end octet `0xCE` (`206`).
- **Field table codec**: length-prefixed tables with short-string keys and `'S'` (long-string), `'I'` (i32 BE), `'t'` (bool 0/1), `'F'` (nested table with depth bound), and `'V'` (void) tags.
- **Connection/Channel SM**: `Connection.Start/StartOk/Tune/TuneOk/Open/OpenOk/Close/CloseOk` (channel `0` only), `Channel.Open/OpenOk/Close/CloseOk`, `Queue.Declare/DeclareOk`, `Basic.Consume/ConsumeOk/Publish/Ack/Reject`.
- **Fail-closed guards**: truncated frame (`-1`), invalid `0xCE` (`-2`), invalid frame type (`-3`), `frame_max` overflow (`-4`), heartbeat on non-zero channel or non-zero payload (`-5`), bad protocol header (`-6`), invalid class/method ID (`-7`), out-of-order method / closed-channel op (`-8`), invalid field table (`-9`), output overflow (`-10`), content header mismatch (`-11`), trailing garbage (`-12`).

## Verification

Compiled with `gs_driver_p3.elf --det-compile --regions 1 --scalars 0 --geo 8192,0,0 --region-result`:

- **Gate summary (`s[7936..7947]`)**: `ok=1`, `32/32` PASS, `first_fail_id=0`, `marks=(1, 1, 1, 1, 1)`, `seccomp_mask=72`, `seccomp_bpf_insns=77`, `default_frame_max=4096`.
- **2-run output parity under `env -i PATH=""`**: SHA-256 `9dc909a918597b92f05512562388afc8ffbe5c392f59204761534592408a41c1` (identical across both runs, `32,768` bytes).
