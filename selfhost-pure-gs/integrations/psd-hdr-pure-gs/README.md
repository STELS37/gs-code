# psd-hdr-pure-gs

Standalone deterministic Pure-GS zero-libc strict parser and security verifier gate for the Adobe Photoshop PSD file header and section framing (`BL-051`).

## Scope & Guarantees
- **Header framing (`26` bytes):**
  - Exact BE signature `"8BPS"` (`0x38 0x42 0x50 0x53`).
  - Version strictly `== 1` (rejects PSB `2` and `0`).
  - Reserved bytes `6..11` strictly all `0x00`.
  - Channels in `1..56`, height and width in `1..30000` (anti-bomb, overflow-safe BE32 reader avoiding signed `i32` bit-31 shifts).
  - Depth allowlist `{1, 8, 16, 32}`.
  - Color mode allowlist `{0, 1, 2, 3, 4, 7, 8, 9}`.
- **Section framing & anti-bomb guards:**
  - Exact BE32 lengths for **Color Mode Data**, **Image Resources**, and **Layer & Mask Info**.
  - Indexed color mode (`color_mode == 2`) strictly requires `Color Mode Data length == 768`; modes other than `{2, 8}` require `length == 0`.
  - Anti-bomb cap (`<= 1,048,576` B per section and total), overflow-safe bounds checks against input length, and rejection of truncated headers/lengths/bodies.
  - Image Data compression marker (`BE16` in `0..3`: Raw/RLE/ZIP/ZIP+pred) validation and exact trailing-garbage rejection when `exp_img_len >= 0`.
- **Implementation:** strict single-use linear `s:ints` (zero recursion, zero nested `iterate`, zero signed `i32` bit-31 shifts, zero libc).

## Gate & ABI
- Source: `psd_hdr_pure_gs_gate.gs`
- Binary: `psd_hdr_pure_gs_gate.elf` (compiled with `gs_driver_p3.elf --det-compile --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result`)
- Checks: `42/42` (`s[7936..7943] = (overall_ok, passed, total, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x38425053)`)
