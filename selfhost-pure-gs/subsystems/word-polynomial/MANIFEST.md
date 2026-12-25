# Subsystem: `word-polynomial` (Exact Polynomial Functions in $\mathbb{Z}/2^{32}\mathbb{Z}$)

Standalone zero-libc ELF64 binaries compiled from `src/selfhost/word-polynomial.gs` (`4,351 B`) with subsystem-local `fn wp_i32(x:int)->int=x>2147483647?x-4294967296:x;` signed-32-bit wrap helper for `record-emitter.gs`'s `ints_set` range check (`[-2147483648, 2147483647]`). Zero modifications to `src/selfhost/*.gs`.

## Binaries (`43,437 B` total, 4 ELF64s)

| Binary | Entry (ord) | Size | Flags | SHA-256 |
|---|---|---:|---|---|
| `bin/wp_canonical.elf` | `wp_canonical` (`26`) | `8,955 B` | `--regions 1 --scalars 0 --geo 256,0,0 --region-result` | `263024f9613ff1da6a57cbde9f6ea7a0f2fccac243bede07bd7be1c60ce72bc3` |
| `bin/wp_compose.elf` | `wp_compose` (`29`) | `9,789 B` | `--regions 1 --scalars 0 --geo 256,0,0 --region-result` | `d7a239cbf66182b29b6c767816414d0025fdba1c9481afea1f72b1224e163860` |
| `bin/wp_power.elf` | `wp_power` (`32`) | `11,785 B` | `--regions 1 --scalars 1 --geo 256,0,0 --region-result` | `1e4ff3d753860c5e091d612f671feeac7a0a98e0704173589679323c518fc47e` |
| `bin/wp_transform.elf` | `wp_transform` (`36`) | `12,908 B` | `--regions 1 --scalars 1 --geo 512,0,0 --region-result` | `9d52d07a8cbe3f91ff36d5fef04ae76b78bd10f5f2e62508b231978eb3424f23` |

## Verification & Hardening

- **Parity & Algebraic Identities**: **`16/16 PASS`** (`wp_canonical [3,5,2]`, high-bit `u32` `[0xdeadbeef, 0x80000001]`, `wp_compose (2x+1)o(3x+5)=6x+11`, nonlinear `(x^2+1)o(x+2)`, `wp_power` for `n ∈ {0,1,3}`, `wp_transform` lane vector evaluation, `p50=1.58ms`).
- **Determinism**: `DET=true` (`4/4` identical double-run SHA-256 outputs under `env -i PATH=""`).
- **Fail-closed negative guards**: `4/4 PASS` (empty and truncated headers return `rc=2`).
- **ELF64 Hardening**: `INTERP=0 DYN_SEC=0 NEEDED=0` on all 4 binaries.
- **Hygiene**: `SHA256SUMS 4/4 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
