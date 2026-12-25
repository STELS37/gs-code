# Pure-GS Subsystem: `x25519` (RFC 7748 Curve25519 ECDH)

- **Source**: `x25519_protocol.gs` (16-limb $\mathbb{F}_{2^{255}-19}$ arithmetic, constant-time Montgomery ladder, Fermat inversion $z^{p-2}$, canonical reduction mod $2^{255}-19$, RFC 7748 scalar clamping & low-order all-zero detection).
- **Use Cases**: Completes TLS 1.3 (`x25519` + `aes-gcm` + `sha256-protocol` HKDF) and WireGuard/Noise_IK cryptographic core in 100% Pure-GS zero-libc.
- **Binary**: `bin/x25519_protocol.elf` (`22,773 B`, `DET=true`, `ZERO_LIBC=true`, SHA-256 `bd0c61b97cc6bd3d17abc1a0f8f3dcb93cf412b6e139231b7f1486ebc34f8146`).
- **ABI**: `--ordinal -1 --regions 1 --geo 2048,0,0 --scalars 5 --bool-mask 0 --region-result` (`mode: 0=scalarmult(k,u), 1=scalarmult_base(k,u=9)`; `s[0..31]=k`, `s[32..63]=u`, output `s[64..95]=u_out`, `s[96]=ok`, `s[97]=all_zero`, `s[98]=err`).
- **Verification (`env -i PATH=""`)**: `8/8 PASS` (RFC 7748 Section 5.2 vectors 1 & 2, Section 6.1 Alice/Bob keygen + shared secret, low-order all-zero detection, fail-closed invalid mode).
