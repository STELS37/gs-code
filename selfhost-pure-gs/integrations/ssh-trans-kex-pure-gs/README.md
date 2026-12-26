# ssh-trans-kex-pure-gs

Autonomous deterministic Pure-GS zero-libc RFC 4253 SSH Binary Packet Protocol and `SSH_MSG_KEXINIT` (`msg=20`) weak-algorithm security verifier gate.

## Scope & Guarantees

- **Strict linear `s:ints`**: single-use linear bindings per `docs/PURE_GS_LINEAR_INTS_GUIDE.md`, zero recursion, single flat `iterate(harness_tick, 1400, s1)` state machine (zero nested `iterate`), zero signed i32 bit-31 shifts, zero modifications to `std/`, `src/selfhost/`, or `selfhost-pure-gs/gen/*.elf`.
- **RFC 4253 Binary Packet Framing**:
  - `4 + packet_length == buf_len`, rejects truncation and trailing garbage.
  - `(4 + packet_length) % 8 == 0` block alignment.
  - `padding_length >= 4`, `payload_len = packet_length - padding_length - 1 >= 1`.
  - Max packet cap `<= 35000` bytes.
- **`SSH_MSG_KEXINIT` (`msg=20`) & Weak-Algorithm Guards**:
  - Exact 16-byte cookie and exact 10 BE32 length-prefixed `name-list`s.
  - `first_kex_packet_follows` boolean `0/1` and `reserved == 0`.
  - Printable ASCII (`0x21..0x7E`) comma-separated tokens; rejects empty tokens (leading/trailing comma or `,,`), spaces, and control bytes.
  - Strict rejection of weak/deprecated algorithms: `diffie-hellman-group1-sha1`, `group1-sha1`, `ssh-dss`, `arcfour`, `hmac-md5`, `3des-cbc` / any `*-cbc` suffix, and `none`.
- **Zero-libc deterministic ELF64**: compiled with `gs_driver_p3.elf --det-compile`, `det=1`, `zero_libc=1`, `INTERP=0`, `DYNAMIC=0`, `NEEDED=0`.

## Build & Verify

```sh
./selfhost-pure-gs/runtime/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ssh-trans-kex-pure-gs/ssh_trans_kex_pure_gs_gate.gs \
  selfhost-pure-gs/integrations/ssh-trans-kex-pure-gs/ssh_trans_kex_pure_gs_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
cd selfhost-pure-gs/integrations/ssh-trans-kex-pure-gs && sha256sum -c SHA256SUMS
```

## Gate Summary ABI

- `stdin`: `u64_le(8192)` + `32768` zero bytes.
- `stdout`: `32768` bytes (`8192` signed `i32_le`).
- `s[7936..7943]`: `(overall_ok=1, passed=42, total=42, first_fail=0, g1_ok=1, g2_ok=1, g3_ok=1, magic=1262835762)` (`"KEX2"`).
- `s[7944..7985]`: per-check pass flags (`42/42`).
