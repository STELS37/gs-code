# MyVPN Zero-Copy Frame ABI v1 Parity Contract

**Status:** Verified (`examples/zero-copy-frame-abi/test_myvpn_parity.sh`, `120/120` parity vectors, `zero_libc=1`)  
**Builds on:** `docs/ZERO_COPY_FRAME_ABI_SPEC.md` (`616c95a7`)

## 1. Objective

Demonstrate practical migration of real `apps/pure-gs/myvpn/` decision logic (`mvpn_v326_pick` + `mvpn_v326_transport`) onto Zero-Copy Frame/Slice ABI v1 (`--regions 1 --scalars 0 --geo 64,0,0`) with:

- **Zero bit-packing** into `i64` flags (each logical parameter occupies its own frame slot).
- **16 unpacked logical input fields** (exceeding the direct `--scalars 15` ABI ceiling).
- **Exact parity** against the scalar ELF64 reference compiled directly from `apps/pure-gs/myvpn/main.gs`.
- **Zero libc / dynamic linking** (`readelf -d` contains no `NEEDED` entries).

## 2. Wire Format (`--regions 1`, confirmed on `selfhost-pure-gs/gen`)

On stdin, a single-region zero-libc ELF64 expects:

```
[u64 LE: element_count] [i32 LE: elem_0] [i32 LE: elem_1] ... [i32 LE: elem_{N-1}]
```

In `test_myvpn_parity.sh`, elements are packed with pure POSIX `printf '\\%03o'` (no Node/Python/awk/perl/ruby) and `selfhost-pure-gs/bin/gs_pack_le.elf u64 <N>`.

## 3. MyVPN Frame Layout (20 `i32` slots, capacity = `64`)

### Header (slots `0..3`)
| Slot | Field | Value |
|---:|---|---|
| `0` | `magic` | `1196639793` (`"GSF1"` = `0x47534631`) |
| `1` | `version` | `1` |
| `2` | `opcode` | `1` (`decide_pick_and_transport`) |
| `3` | `payload_len` | `16` (valid range `14..60`) |

### Unpacked Payload (slots `4..19`)
| Slot | Field | Domain / Note |
|---:|---|---|
| `4` | `rtt_a` | Relay A RTT (ms) |
| `5` | `load_a` | Relay A load score |
| `6` | `rtt_b` | Relay B RTT (ms) |
| `7` | `load_b` | Relay B load score |
| `8` | `quota_a` | Relay A quota utilization (`0..100+`) |
| `9` | `quota_b` | Relay B quota utilization (`0..100+`) |
| `10` | `relay_mask` | Available relays bitmask (`0..3`) |
| `11` | `drain_a` | `0`/`1` |
| `12` | `drain_b` | `0`/`1` |
| `13` | `cb_a_open` | Circuit breaker A open (`0`/`1`) |
| `14` | `cb_b_open` | Circuit breaker B open (`0`/`1`) |
| `15` | `flap_count` | Recent flap count (`>= 2` adds hysteresis `20`) |
| `16` | `quic_ok` | QUIC health (`0`/`1`) |
| `17` | `loss_pct` | Packet loss % (`0..100`) |
| `18` | `mode_flag` | Reserved for transport policy extensions |
| `19` | `reserved` | Reserved (`0`) |

### Output Contract
- **Scalar-result (`myvpn_frame_decide_scalar`):** returns `pick * 10 + mode` on valid frame, or negative error code (`-1` bad magic, `-2` bad version, `-3` payload_len bounds, `-4` bad opcode).
- **Region-result (`myvpn_frame_decide`):** writes response frame in-place: `[0]=magic, [1]=status, [2]=out_len(2), [3]=checksum, [4]=pick, [5]=mode`.

## 4. Verification Commands

```sh
# 120-vector parity + 4 negative header tests + zero-libc + determinism
sh examples/zero-copy-frame-abi/test_myvpn_parity.sh

# Symbol-level edit-rebuild loop (gs-query + gs-patch + gs build --incremental)
sh scripts/test-symbol-edit-rebuild.sh
```
