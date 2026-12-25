# ssh2-sftp-pure-gs

Standalone Pure-GS zero-libc SSH-2 `ssh-ed25519` hostkey/userauth verification, RFC 4254 channel mux, and SFTP v3 framing codec gate under `selfhost-pure-gs/integrations/ssh2-sftp-pure-gs/`.

## Scope

- **`ssh-ed25519` hostkey & userauth (RFC 8709 / RFC 4252 §7)**: reuses `../ed25519-pure-gs/ed25519_sha512.gs` and `../ed25519-pure-gs/ed25519_core.gs` (`e5bbff59`, read-only) for real `ed25519_pubkey`, `ed25519_sign`, and fail-closed `ed25519_verify` over `ssh-ed25519` wire blobs (`51` B pubkey blob, `83` B signature blob) and `MSG_USERAUTH_REQUEST` (type `50`, `"ssh-connection"`, `"publickey"`, `TRUE`, `"ssh-ed25519"`).
- **SSH-2 Connection Protocol / Channel Mux (RFC 4254)**: `CHANNEL_OPEN` (`90`), `CHANNEL_OPEN_CONFIRMATION` (`91`), `CHANNEL_WINDOW_ADJUST` (`93`), `CHANNEL_DATA` (`94`), `CHANNEL_EOF` (`96`), `CHANNEL_CLOSE` (`97`) with strict guards against window underflow (`dlen > remote_window`), `max_packet` overflow, invalid channel ID, and post-close data.
- **SFTP v3 Framing Codec**: `FXP_INIT` (`1`), `FXP_VERSION` (`2`), `FXP_OPEN` (`3`), `FXP_CLOSE` (`4`), `FXP_READ` (`5`), `FXP_WRITE` (`6`), `FXP_STATUS` (`101`), `FXP_DATA` (`103`) with path traversal guard (`..`, `../`, `/../`, `/..`), max packet size guard (`65536` B), and truncated frame rejection.

## Build & Verify

```sh
DRIVER=selfhost-pure-gs/bin/gs_driver_p3.elf
DIR=selfhost-pure-gs/integrations/ssh2-sftp-pure-gs
"$DRIVER" --det-compile "$DIR/ssh2_sftp_pure_gs_gate.gs" "$DIR/ssh2_sftp_pure_gs_gate.elf" \
  --ordinal -1 --regions 1 --scalars 0 --geo 16384,0,0 --bool-mask 0 --region-result
```

Runtime ABI: stdin `<Q 16384` + `16384 * 8` zero bytes; stdout `65536` B (`16384 * i32_le`).

- Summary words `s[16000..16007]`: `(ok=1, passed=28, total=28, first_fail=0, hostkey_auth_ok=1, chan_mux_ok=1, sftp_ok=1, neg_ok=1)`.
- Per-test flags `s[16020..16047]`:
  - `1..4`: `ssh-ed25519` key/sig wire blobs, hostkey `ed25519_verify`, RFC 4252 §7 userauth sign/verify.
  - `5..8`: negative hostkey/userauth vectors (1-bit flip in `H`, 1-bit flip in sig, wrong algo tag, truncated sig blob & non-canonical `S = 0xFF..FF`).
  - `9..14`: RFC 4254 `CHANNEL_OPEN`, `OPEN_CONFIRMATION`, `WINDOW_ADJUST`, `DATA`, `EOF`, `CLOSE`.
  - `15..18`: negative channel mux vectors (window underflow, `max_packet` overflow, invalid channel ID `999`, post-close `DATA`).
  - `19..25`: SFTP v3 `FXP_INIT`, `FXP_VERSION`, `FXP_OPEN`, `FXP_READ`, `FXP_WRITE`, `FXP_CLOSE`, `FXP_STATUS`, `FXP_DATA`.
  - `26..28`: negative SFTP vectors (`..` path traversal `/a/..` & `../x`, oversize `65537` B packet, truncated frame & `pkt_len < 5`).

## Verified Artifacts

- `ssh2_sftp_pure_gs_gate.gs`: `16,238` B, SHA-256 `be3b6a8eeef766796e94656b26a43342bd09905f53cfa02de9738a0777ea46ef`
- `ssh2_sftp_pure_gs_gate.elf`: `399,098` B, SHA-256 `7873a239828e8bf2d1a01cae7265b4d95d96d96cd5af557a9965b4721c3454ba`
- Determinism: `DET=true` (`det:1`), `zero_libc:1`, `INTERP=0 DYNAMIC=0 NEEDED=0`
- 2-run parity under `env -i PATH=""`: `77b98c2a91f9c024e3e2c79f789bf47e10a3b7f8e20a5aae0465bf1be479e3b5` (`28/28` PASS, `7.477s` / `7.403s`)
- Zero `.sh`, `.py`, `.mjs`, or `.c` files added or modified.
