# SSH-2 Unified Transport, Auth & SFTP Session Gate (Pure-GS, Zero-libc)

Deterministic Pure-GS zero-libc ELF64 end-to-end gate uniting the full SSH-2 stack under `selfhost-pure-gs/integrations/ssh2-unified-session-pure-gs/`:

- **Transport & KEX**: RFC 4253 banner exchange, `MSG_KEXINIT` (20), `curve25519-sha256` (RFC 7748 X25519), `H = SHA-256(Q_C || Q_S || K)`, `MSG_NEWKEYS` (21), and `chacha20-poly1305@openssh.com` sealed transport.
- **Hostkey & Userauth**: Real `ssh-ed25519` (RFC 8032 / RFC 8709) hostkey verification over `H` and `USERAUTH_REQUEST` (RFC 4252 §7, `ssh-ed25519`, 146 B).
- **Channel Mux & SFTP v3**: RFC 4254 `CHANNEL_OPEN` (90), SFTP `FXP_INIT`/`FXP_VERSION`, `FXP_OPEN`, `FXP_WRITE`, `FXP_READ`/`FXP_DATA`, `FXP_CLOSE`/`FXP_STATUS`, `CHANNEL_EOF` (96), `CHANNEL_CLOSE` (97), and `MSG_DISCONNECT` (1, reason=11).
- **Fail-Closed Negatives & Seccomp**: Pre-KEX / pre-hostkey userauth, substituted hostkey, tampered hostkey signature, tampered AEAD tag (`err=6`), sequence mismatch (`err=6`), SFTP path traversal (`../x`, `/a/..`), channel window underflow, post-close `CHANNEL_DATA`, and seccomp contract (`EF_NET_TCP|EF_TIME=72` allowed; `EF_PROC=256`, `EF_FS_RW=32`, `320` denied).

## Reused Subsystems (Untouched)

- `../tls13-pure-gs/x25519-1rtt/tls13_x25519.gs`
- `../ed25519-pure-gs/ed25519_sha512.gs`
- `../ed25519-pure-gs/ed25519_core.gs`
- `std/binary`, `std/sha256`, `std/chacha20`, `std/poly1305`

## Build & Run

```bash
./selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile \
  selfhost-pure-gs/integrations/ssh2-unified-session-pure-gs/ssh2_unified_session_gate.gs \
  selfhost-pure-gs/integrations/ssh2-unified-session-pure-gs/ssh2_unified_session_gate.elf \
  --ordinal -1 --regions 1 --scalars 0 --geo 20480,0,0 --bool-mask 0 --region-result
```

Input ABI: `<uint64_le 20480>` followed by `20480 * 4` zero bytes on stdin. Output: `80,192 B` (`20,048` little-endian `int32` words).

## Verification Summary

| Metric | Value |
| --- | --- |
| `ssh2_unified_session_gate.gs` | `31,816 B`, SHA-256 `af53af6ba5a5c1a3f2e1bf0bddd00bd7583e8556dc9c2d4a0974c41157387ee2` |
| `ssh2_unified_session_gate.elf` | `478,458 B`, SHA-256 `56714ed667d50a5044c01403db55caa0c33b263aca82d5ea8ca9f3df11ee0b54` |
| Compile flags | `DET=true` (`det=1`, `zero_libc=1`, `903 ms`) |
| ELF64 linkage | `INTERP=0`, `DYNAMIC=0`, `NEEDED=0` |
| Test result (`env -i PATH=""`) | `ok=1 passed=28 total=28 first_fail=0 ef_mask=72 e2e=1 crypto=1 sftp=1 neg=1` |
| Final state | `phase=12 eof=1 closed=1 tx=324 rwin=32444` |
| Per-test mask (`1..28`) | `1111111111111111111111111111` (`fails=[]`) |
| 2-run SHA-256 parity | `PASS` (`80,192 B`, `7.332s` / `7.327s`, `583b07dd9b06eb81f1638f9f9ec999039597faf55e655b28c87d0ca4b844896d`) |

## Output Word Layout

- `20000..20008`: `(ok, passed, total, first_fail, ef_mask, e2e_ok, crypto_ok, sftp_ok, neg_ok)`
- `20020..20047`: per-test PASS flags (`1..28`)
- `14200`: session phase (`12` after `MSG_DISCONNECT`)
- `14246` / `14248` / `14250` / `14244`: channel `eof`, `closed`, `tx`, `rwin`

## Constraints

- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified.
- `ssh2-pure-gs/`, `ssh2-sftp-pure-gs/`, `ed25519-pure-gs/`, `std/`, `src/selfhost/`, and `selfhost-pure-gs/gen/*.elf` left untouched.
