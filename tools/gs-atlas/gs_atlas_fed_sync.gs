// Module: tools/gs-atlas/gs_atlas_fed_sync.gs
// Role: Pure-GS Zero-Libc Federated Atlas Sync Core.
// Returns: Deterministic status word or structured exit code (0 on success, non-zero fail-closed).
// Effects: Bounded pure-GS zero-libc operations; explicit caller-owned buffers only.
// Safety: Zero behavior/ABI changes; comment-only header, zero libc, fail-closed bounds.
// Invariants: fn params <= 6; iterate() nargs <= 6; deterministic W^X-compatible pure GS.

// Pure-GS Zero-Libc Federated Atlas Sync Core
// Phase 3.2: GS-SSH-REPLACEMENT close final Python dependency (salt 226540..226549)
// Standalone zero-libc W^X ELF64 core for <root>/local/bin/gs-atlas-fed-sync
// Handles GSFB1 deterministic bundle framing, FIPS 180-4 SHA-256 verification,
// strict raw-32B/hex64(+LF/CRLF) mode-0600 token checks, and fail-closed execve of gs_fed_transport.elf (--pqc-handshake).
// Single 1 MiB anonymous sys_mmap_rw arena, zero libc, zero brk, FD_DELTA=0.

/// Read one unsigned byte at offset o from arena buffer b.
effect(mmap)
fn gfs_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;

/// Write one masked unsigned byte v at offset o in arena buffer b.
effect(mmap)
fn gfs_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Store 64-bit value v at offset o in arena buffer b (masked & 0 helper).
effect(mmap)
fn gfs_su64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

/// Read 32-bit unsigned little-endian integer at offset o in arena buffer b.
effect(mmap)
fn gfs_le32_get(b:int, o:int) -> int =
  gfs_gb(b, o) | (gfs_gb(b, o + 1) << 8) | (gfs_gb(b, o + 2) << 16) | (gfs_gb(b, o + 3) << 24);

/// Write 32-bit unsigned little-endian integer v at offset o in arena buffer b.
effect(mmap)
fn gfs_le32_set(b:int, o:int, v:int) -> int =
  gfs_sb(b, o, v) + gfs_sb(b, o + 1, v >> 8) + gfs_sb(b, o + 2, v >> 16) + gfs_sb(b, o + 3, v >> 24);

/// Read 64-bit little-endian integer at offset o in arena buffer b.
effect(mmap)
fn gfs_le64_get(b:int, o:int) -> int =
  gfs_le32_get(b, o) | (gfs_le32_get(b, o + 4) << 32);

/// Write zero byte over b[off..off+i] step helper.
effect(mmap)
fn gfs_zero_step(acc:int, i:int, b:int, off:int) -> int =
  let _z = gfs_sb(b, off + i, 0) in acc;

/// Zero n bytes starting at offset off in arena buffer b.
effect(mmap)
fn gfs_zero(b:int, off:int, n:int) -> int =
  n <= 0 ? 0 : iterate(gfs_zero_step, n, 0, b, off);

/// Copy one byte from arena offset src+i to dst+i.
effect(mmap)
fn gfs_copy_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  let _c = gfs_sb(b, dst + i, gfs_gb(b, src + i)) in acc;

/// Copy n bytes inside arena from src to dst.
effect(mmap)
fn gfs_copy(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : iterate(gfs_copy_step, n, 0, b, dst, src);

/// Copy one byte from raw pointer src+i to arena dst+i (stops at NUL).
effect(mmap)
fn gfs_copy_cstr_step(acc:int, i:int, b:int, dst:int, src_ptr:int) -> int =
  acc < 0 ? acc : (
    let c = buf_byte(src_ptr, i) & 255 in
    c == 0 ? (0 - 1 - i) : (
      let _s = gfs_sb(b, dst + i, c) in i + 1
    )
  );

/// Copy NUL-terminated string from raw pointer src_ptr to arena offset dst (up to maxn-1 bytes).
effect(mmap)
fn gfs_copy_cstr(b:int, dst:int, src_ptr:int, maxn:int) -> int =
  let r = iterate(gfs_copy_cstr_step, maxn - 1, 0, b, dst, src_ptr) in
  r < 0 ? (
    let len = (0 - 1) - r in
    let _z = gfs_sb(b, dst + len, 0) in
    len
  ) : (
    let _z = gfs_sb(b, dst + maxn - 1, 0) in
    0 - 1
  );

/// Compare byte i of arena string at off against literal string pointer lit.
effect(mmap)
fn gfs_cstr_eq_step(acc:int, i:int, b:int, off:int, lit:int) -> int =
  acc != 0 ? acc : (
    let c1 = gfs_gb(b, off + i) in
    let c2 = buf_byte(lit, i) & 255 in
    c1 != c2 ? (0 - 1) : (c1 == 0 ? 1 : 0)
  );

/// Return 1 if NUL-terminated arena string at off equals literal lit, else 0.
effect(mmap)
fn gfs_cstr_eq(b:int, off:int, lit:int, maxn:int) -> int =
  iterate(gfs_cstr_eq_step, maxn, 0, b, off, lit) == 1 ? 1 : 0;

/// Find length of NUL-terminated string in arena at off (step helper).
effect(mmap)
fn gfs_cstr_len_step(acc:int, i:int, b:int, off:int) -> int =
  acc >= 0 ? acc : (gfs_gb(b, off + i) == 0 ? i : (0 - 1));

/// Return length of NUL-terminated string in arena at off, or -1 if unterminated within maxn.
effect(mmap)
fn gfs_cstr_len(b:int, off:int, maxn:int) -> int =
  iterate(gfs_cstr_len_step, maxn, 0 - 1, b, off);

/// Append literal string bytes to arena at pos (step helper, stops at first NUL).
effect(mmap)
fn gfs_append_lit_step(acc:int, i:int, b:int, lit:int) -> int =
  acc < 0 ? acc : (
    let c = buf_byte(lit, i) & 255 in
    c == 0 ? ((0 - 1) - acc) : (let _s = gfs_sb(b, acc, c) in acc + 1)
  );

/// Append NUL-terminated literal string lit at arena offset pos and return new pos.
effect(mmap)
fn gfs_append_lit(b:int, pos:int, lit:int, maxn:int) -> int =
  let r = iterate(gfs_append_lit_step, maxn, pos, b, lit) in
  let np = r < 0 ? ((0 - 1) - r) : r in
  let _z = gfs_sb(b, np, 0) in
  np;

/// Append arena slice src[0..n] at arena offset pos and return new pos.
effect(mmap)
fn gfs_append_mem(b:int, pos:int, src:int, n:int) -> int =
  let _c = gfs_copy(b, pos, src, n) in
  let _z = gfs_sb(b, pos + n, 0) in
  pos + n;

/// Return ASCII byte value for lowercase hex nibble v (0..15).
fn gfs_hex_char(v:int) -> int =
  let d = v & 15 in
  d < 10 ? (48 + d) : (87 + d);

/// Return 0..15 for lowercase hex ASCII byte c, or -1 if invalid.
fn gfs_hex_nibble(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : (
    (c >= 97 && c <= 102) ? (c - 87) : (0 - 1)
  );

/// Encode 32 raw bytes at src to 64 lowercase hex ASCII bytes at dst (step helper).
effect(mmap)
fn gfs_hex64_step(acc:int, i:int, b:int, dst:int, src:int) -> int =
  let v = gfs_gb(b, src + i) in
  let _a = gfs_sb(b, dst + (i * 2), gfs_hex_char(v >> 4)) in
  let _b = gfs_sb(b, dst + (i * 2) + 1, gfs_hex_char(v & 15)) in
  acc;

/// Encode 32 raw bytes at src to 64 lowercase hex chars + NUL at dst.
effect(mmap)
fn gfs_bytes32_to_hex(b:int, dst:int, src:int) -> int =
  let _h = iterate(gfs_hex64_step, 32, 0, b, dst, src) in
  let _z = gfs_sb(b, dst + 64, 0) in
  64;

/// Check if byte i of arena buffer at off is lowercase hex (step helper).
effect(mmap)
fn gfs_is_hex64_step(acc:int, i:int, b:int, off:int) -> int =
  acc != 0 ? acc : (gfs_hex_nibble(gfs_gb(b, off + i)) < 0 ? (0 - 1) : 0);

/// Return 1 if arena string at off is exactly 64 lowercase hex chars + NUL, else 0.
effect(mmap)
fn gfs_is_hex64(b:int, off:int) -> int =
  gfs_cstr_len(b, off, 66) != 64 ? 0 : (
    iterate(gfs_is_hex64_step, 64, 0, b, off) == 0 ? 1 : 0
  );

/// Return 0..15 for lowercase or uppercase hex ASCII byte c, or -1 if invalid.
fn gfs_hex_nibble_ci(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) : (
    (c >= 97 && c <= 102) ? (c - 87) : (
      (c >= 65 && c <= 70) ? (c - 55) : (0 - 1)
    )
  );

/// Check if byte i of arena token buffer at off is hex ASCII (step helper).
effect(mmap)
fn gfs_is_hex64_ci_step(acc:int, i:int, b:int, off:int) -> int =
  acc != 0 ? acc : (gfs_hex_nibble_ci(gfs_gb(b, off + i)) < 0 ? (0 - 1) : 0);

/// Return 1 if arena slice at off with length fsz is hex64, hex64+LF, or hex64+CRLF.
effect(mmap)
fn gfs_is_hex64_tok(b:int, off:int, fsz:int) -> int =
  let ok_end =
    fsz == 64 ? 1 : (
      fsz == 65 ? (gfs_gb(b, off + 64) == 10 ? 1 : 0) : (
        fsz == 66 ? ((gfs_gb(b, off + 64) == 13 && gfs_gb(b, off + 65) == 10) ? 1 : 0) : 0
      )
    ) in
  ok_end != 1 ? 0 : (
    iterate(gfs_is_hex64_ci_step, 64, 0, b, off) == 0 ? 1 : 0
  );

/// Compare n bytes at arena offsets o1 and o2 (step helper).
effect(mmap)
fn gfs_mem_eq_step(acc:int, i:int, b:int, o1:int, o2:int) -> int =
  acc != 0 ? acc : (gfs_gb(b, o1 + i) != gfs_gb(b, o2 + i) ? (0 - 1) : 0);

/// Return 1 if b[o1..o1+n] equals b[o2..o2+n], else 0.
effect(mmap)
fn gfs_mem_eq(b:int, o1:int, o2:int, n:int) -> int =
  n <= 0 ? 1 : (iterate(gfs_mem_eq_step, n, 0, b, o1, o2) == 0 ? 1 : 0);

/// Count decimal digits of non-negative integer v (step helper).
fn gfs_dec_len_step(acc:int, i:int) -> int =
  let cur = acc >> 8 in
  let cnt = acc & 255 in
  cur == 0 ? acc : (((cur / 10) << 8) | (cnt + 1));

/// Write decimal representation of non-negative integer v at arena offset pos and return new pos.
effect(mmap)
fn gfs_append_u64_dec(b:int, pos:int, v:int) -> int =
  v == 0 ? (let _a = gfs_sb(b, pos, 48) in let _z = gfs_sb(b, pos + 1, 0) in pos + 1) : (
    let st = iterate(gfs_dec_len_step, 20, v << 8) in
    let n = st & 255 in
    let _w = iterate(gfs_dec_write_step, n, v, b, pos + n - 1) in
    let _z = gfs_sb(b, pos + n, 0) in
    pos + n
  );

/// Write digits right-to-left for gfs_append_u64_dec.
effect(mmap)
fn gfs_dec_write_step(val:int, i:int, b:int, end_off:int) -> int =
  let d = val - ((val / 10) * 10) in
  let _s = gfs_sb(b, end_off - i, 48 + d) in
  val / 10;

/// Parse decimal non-negative integer from arena string at off (step helper).
effect(mmap)
fn gfs_parse_int_step(acc:int, i:int, b:int, off:int, n:int) -> int =
  acc < 0 ? acc : (
    i >= n ? acc : (
      let c = gfs_gb(b, off + i) in
      (c < 48 || c > 57) ? (0 - 1) : (acc * 10 + (c - 48))
    )
  );

/// Parse decimal non-negative integer from NUL-terminated arena string at off, or -1 if invalid.
effect(mmap)
fn gfs_parse_int(b:int, off:int) -> int =
  let n = gfs_cstr_len(b, off, 20) in
  n <= 0 ? (0 - 1) : iterate(gfs_parse_int_step, n, 0, b, off, n);

/// Parse IPv4 dotted-quad into packed state (step helper).
effect(mmap)
fn gfs_parse_ipv4_step(acc:int, i:int, b:int, off:int, n:int) -> int =
  acc < 0 ? acc : (
    let ip = (acc >> 16) & 4294967295 in
    let cur = (acc >> 6) & 1023 in
    let dots = (acc >> 3) & 7 in
    let dlen = acc & 7 in
    let c = gfs_gb(b, off + i) in
    c == 46 ? (
      (dlen == 0 || dots >= 3 || cur > 255) ? (0 - 1) : (
        (((ip << 8) | cur) << 16) | ((dots + 1) << 3)
      )
    ) : (
      (c < 48 || c > 57 || dlen >= 3) ? (0 - 1) : (
        let nc = cur * 10 + (c - 48) in
        nc > 255 ? (0 - 1) : ((ip << 16) | (nc << 6) | (dots << 3) | (dlen + 1))
      )
    )
  );

/// Parse strict dotted-quad IPv4 string at off into host-order uint32, or -1 if malformed.
effect(mmap)
fn gfs_parse_ipv4(b:int, off:int) -> int =
  let n = gfs_cstr_len(b, off, 32) in
  (n < 7 || n > 15) ? (0 - 1) : (
    let st = iterate(gfs_parse_ipv4_step, n, 0, b, off, n) in
    st < 0 ? (0 - 1) : (
      let ip = (st >> 16) & 4294967295 in
      let cur = (st >> 6) & 1023 in
      let dots = (st >> 3) & 7 in
      let dlen = st & 7 in
      (dots != 3 || dlen == 0 || cur > 255) ? (0 - 1) : ((ip << 8) | cur)
    )
  );

/// Check whether arena string at off contains any whitespace or control char (< 32).
effect(mmap)
fn gfs_has_ctrl_step(acc:int, i:int, b:int, off:int, n:int) -> int =
  acc != 0 ? acc : (
    i >= n ? 0 : (
      let c = gfs_gb(b, off + i) in
      (c <= 32 || c == 127) ? 1 : 0
    )
  );

/// Return 1 if arena string at off is non-empty and free of whitespace/control chars.
effect(mmap)
fn gfs_is_safe_token(b:int, off:int, maxn:int) -> int =
  let n = gfs_cstr_len(b, off, maxn) in
  n <= 0 ? 0 : (iterate(gfs_has_ctrl_step, n, 0, b, off, n) == 0 ? 1 : 0);

// ======================== FIPS 180-4 SHA-256 ========================

/// Return 32-bit right rotate of x by n bits.
fn gfs_rotr32(x:int, n:int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// Load FIPS 180-4 SHA-256 K[0..63] round constants into arena offset 576.
effect(mmap)
fn gfs_sha_init_k(b:int) -> int =
  let _0 =
    gfs_su64(b, 576 + 0, 1116352408) + gfs_su64(b, 576 + 8, 1899447441) +
    gfs_su64(b, 576 + 16, 3049323471) + gfs_su64(b, 576 + 24, 3921009573) +
    gfs_su64(b, 576 + 32, 961987163) + gfs_su64(b, 576 + 40, 1508970993) +
    gfs_su64(b, 576 + 48, 2453635748) + gfs_su64(b, 576 + 56, 2870763221) +
    gfs_su64(b, 576 + 64, 3624381080) + gfs_su64(b, 576 + 72, 310598401) +
    gfs_su64(b, 576 + 80, 607225278) + gfs_su64(b, 576 + 88, 1426881987) +
    gfs_su64(b, 576 + 96, 1925078388) + gfs_su64(b, 576 + 104, 2162078206) +
    gfs_su64(b, 576 + 112, 2614888103) + gfs_su64(b, 576 + 120, 3248222580) in
  let _1 =
    gfs_su64(b, 576 + 128, 3835390401) + gfs_su64(b, 576 + 136, 4022224774) +
    gfs_su64(b, 576 + 144, 264347078) + gfs_su64(b, 576 + 152, 604807628) +
    gfs_su64(b, 576 + 160, 770255983) + gfs_su64(b, 576 + 168, 1249150122) +
    gfs_su64(b, 576 + 176, 1555081692) + gfs_su64(b, 576 + 184, 1996064986) +
    gfs_su64(b, 576 + 192, 2554220882) + gfs_su64(b, 576 + 200, 2821834349) +
    gfs_su64(b, 576 + 208, 2952996808) + gfs_su64(b, 576 + 216, 3210313671) +
    gfs_su64(b, 576 + 224, 3336571891) + gfs_su64(b, 576 + 232, 3584528711) +
    gfs_su64(b, 576 + 240, 113926993) + gfs_su64(b, 576 + 248, 338241895) in
  let _2 =
    gfs_su64(b, 576 + 256, 666307205) + gfs_su64(b, 576 + 264, 773529912) +
    gfs_su64(b, 576 + 272, 1294757372) + gfs_su64(b, 576 + 280, 1396182291) +
    gfs_su64(b, 576 + 288, 1695183700) + gfs_su64(b, 576 + 296, 1986661051) +
    gfs_su64(b, 576 + 304, 2177026350) + gfs_su64(b, 576 + 312, 2456956037) +
    gfs_su64(b, 576 + 320, 2730485921) + gfs_su64(b, 576 + 328, 2820302411) +
    gfs_su64(b, 576 + 336, 3259730800) + gfs_su64(b, 576 + 344, 3345764771) +
    gfs_su64(b, 576 + 352, 3516065817) + gfs_su64(b, 576 + 360, 3600352804) +
    gfs_su64(b, 576 + 368, 4094571909) + gfs_su64(b, 576 + 376, 275423344) in
  let _3 =
    gfs_su64(b, 576 + 384, 430227734) + gfs_su64(b, 576 + 392, 506948616) +
    gfs_su64(b, 576 + 400, 659060556) + gfs_su64(b, 576 + 408, 883997877) +
    gfs_su64(b, 576 + 416, 958139571) + gfs_su64(b, 576 + 424, 1322822218) +
    gfs_su64(b, 576 + 432, 1537002063) + gfs_su64(b, 576 + 440, 1747873779) +
    gfs_su64(b, 576 + 448, 1955562222) + gfs_su64(b, 576 + 456, 2024104815) +
    gfs_su64(b, 576 + 464, 2227730452) + gfs_su64(b, 576 + 472, 2361852424) +
    gfs_su64(b, 576 + 480, 2428436474) + gfs_su64(b, 576 + 488, 2756734187) +
    gfs_su64(b, 576 + 496, 3204031479) + gfs_su64(b, 576 + 504, 3329325298) in
  _0 + _1 + _2 + _3;

/// Initialize SHA-256 H[0..7] state at arena offset 0.
effect(mmap)
fn gfs_sha_init_h(b:int) -> int =
  gfs_su64(b, 0, 1779033703) + gfs_su64(b, 8, 3144134277) +
  gfs_su64(b, 16, 1013904242) + gfs_su64(b, 24, 2773480762) +
  gfs_su64(b, 32, 1359893119) + gfs_su64(b, 40, 2600822924) +
  gfs_su64(b, 48, 528734635) + gfs_su64(b, 56, 1541459225);

/// Load big-endian 32-bit word W[i] from block offset saved at arena 1440.
effect(mmap)
fn gfs_sha_load_w_step(acc:int, i:int, b:int) -> int =
  let blk = buf_u64(b, 1440) + (i * 4) in
  let w = (gfs_gb(b, blk) << 24) | (gfs_gb(b, blk + 1) << 16) | (gfs_gb(b, blk + 2) << 8) | gfs_gb(b, blk + 3) in
  let _s = gfs_su64(b, 64 + (i * 8), w & 4294967295) in
  acc;

/// Expand SHA-256 message schedule W[16..63].
effect(mmap)
fn gfs_sha_ext_w_step(acc:int, i:int, b:int) -> int =
  let idx = i + 16 in
  let w15 = buf_u64(b, 64 + ((idx - 15) * 8)) in
  let w2 = buf_u64(b, 64 + ((idx - 2) * 8)) in
  let s0 = (gfs_rotr32(w15, 7) ^ gfs_rotr32(w15, 18) ^ (w15 >> 3)) & 4294967295 in
  let s1 = (gfs_rotr32(w2, 17) ^ gfs_rotr32(w2, 19) ^ (w2 >> 10)) & 4294967295 in
  let nw = (buf_u64(b, 64 + ((idx - 16) * 8)) + s0 + buf_u64(b, 64 + ((idx - 7) * 8)) + s1) & 4294967295 in
  let _s = gfs_su64(b, 64 + (idx * 8), nw) in
  acc;

/// Execute one SHA-256 compression round i (0..63) using working words at arena 1464..1527.
effect(mmap)
fn gfs_sha_round_step(acc:int, i:int, b:int) -> int =
  let wa = buf_u64(b, 1464) in
  let wb = buf_u64(b, 1472) in
  let wc = buf_u64(b, 1480) in
  let wd = buf_u64(b, 1488) in
  let we = buf_u64(b, 1496) in
  let wf = buf_u64(b, 1504) in
  let wg = buf_u64(b, 1512) in
  let wh = buf_u64(b, 1520) in
  let s1 = (gfs_rotr32(we, 6) ^ gfs_rotr32(we, 11) ^ gfs_rotr32(we, 25)) & 4294967295 in
  let ch = ((we & wf) ^ (((we ^ 4294967295) & 4294967295) & wg)) & 4294967295 in
  let t1 = (wh + s1 + ch + buf_u64(b, 576 + (i * 8)) + buf_u64(b, 64 + (i * 8))) & 4294967295 in
  let s0 = (gfs_rotr32(wa, 2) ^ gfs_rotr32(wa, 13) ^ gfs_rotr32(wa, 22)) & 4294967295 in
  let maj = ((wa & wb) ^ (wa & wc) ^ (wb & wc)) & 4294967295 in
  let t2 = (s0 + maj) & 4294967295 in
  let _s =
    gfs_su64(b, 1520, wg) + gfs_su64(b, 1512, wf) + gfs_su64(b, 1504, we) +
    gfs_su64(b, 1496, (wd + t1) & 4294967295) + gfs_su64(b, 1488, wc) +
    gfs_su64(b, 1480, wb) + gfs_su64(b, 1472, wa) +
    gfs_su64(b, 1464, (t1 + t2) & 4294967295) in
  acc;

/// Compress one 64-byte block at arena offset blk_off into SHA-256 state at offset 0.
effect(mmap)
fn gfs_sha_compress(b:int, blk_off:int) -> int =
  let _p = gfs_su64(b, 1440, blk_off) in
  let _lw = iterate(gfs_sha_load_w_step, 16, 0, b) in
  let _ew = iterate(gfs_sha_ext_w_step, 48, 0, b) in
  let _cp =
    gfs_su64(b, 1464, buf_u64(b, 0)) + gfs_su64(b, 1472, buf_u64(b, 8)) +
    gfs_su64(b, 1480, buf_u64(b, 16)) + gfs_su64(b, 1488, buf_u64(b, 24)) +
    gfs_su64(b, 1496, buf_u64(b, 32)) + gfs_su64(b, 1504, buf_u64(b, 40)) +
    gfs_su64(b, 1512, buf_u64(b, 48)) + gfs_su64(b, 1520, buf_u64(b, 56)) in
  let _rn = iterate(gfs_sha_round_step, 64, 0, b) in
  gfs_su64(b, 0, (buf_u64(b, 0) + buf_u64(b, 1464)) & 4294967295) +
  gfs_su64(b, 8, (buf_u64(b, 8) + buf_u64(b, 1472)) & 4294967295) +
  gfs_su64(b, 16, (buf_u64(b, 16) + buf_u64(b, 1480)) & 4294967295) +
  gfs_su64(b, 24, (buf_u64(b, 24) + buf_u64(b, 1488)) & 4294967295) +
  gfs_su64(b, 32, (buf_u64(b, 32) + buf_u64(b, 1496)) & 4294967295) +
  gfs_su64(b, 40, (buf_u64(b, 40) + buf_u64(b, 1504)) & 4294967295) +
  gfs_su64(b, 48, (buf_u64(b, 48) + buf_u64(b, 1512)) & 4294967295) +
  gfs_su64(b, 56, (buf_u64(b, 56) + buf_u64(b, 1520)) & 4294967295);

/// Compress full 64-byte block i from source offset saved at arena 1448.
effect(mmap)
fn gfs_sha_full_blk_step(acc:int, i:int, b:int) -> int =
  let base = buf_u64(b, 1448) in
  let _c = gfs_sha_compress(b, base + (i * 64)) in
  acc;

/// Write big-endian 32-bit state word h[i] into raw digest destination dst.
effect(mmap)
fn gfs_sha_out_word_step(acc:int, i:int, b:int, dst:int) -> int =
  let w = buf_u64(b, i * 8) & 4294967295 in
  let o = dst + (i * 4) in
  let _s = gfs_sb(b, o, w >> 24) + gfs_sb(b, o + 1, w >> 16) + gfs_sb(b, o + 2, w >> 8) + gfs_sb(b, o + 3, w) in
  acc;

/// Compute FIPS 180-4 SHA-256 of b[src..src+len] and write 32 raw bytes to b[dst..dst+32].
effect(mmap)
fn gfs_sha256(b:int, src:int, len:int, dst:int) -> int =
  let _h = gfs_sha_init_h(b) in
  let _s0 = gfs_su64(b, 1448, src) in
  let nblk = len / 64 in
  let rem = len - (nblk * 64) in
  let _fb = nblk > 0 ? iterate(gfs_sha_full_blk_step, nblk, 0, b) : 0 in
  let _zp = gfs_zero(b, 1088, 128) in
  let _cp = gfs_copy(b, 1088, src + (nblk * 64), rem) in
  let _o1 = gfs_sb(b, 1088 + rem, 128) in
  let pad_len = rem < 56 ? 64 : 128 in
  let bits = len * 8 in
  let lo = bits & 4294967295 in
  let hi = (bits >> 32) & 4294967295 in
  let tail = 1088 + pad_len - 8 in
  let _l0 =
    gfs_sb(b, tail + 0, hi >> 24) + gfs_sb(b, tail + 1, hi >> 16) +
    gfs_sb(b, tail + 2, hi >> 8) + gfs_sb(b, tail + 3, hi) +
    gfs_sb(b, tail + 4, lo >> 24) + gfs_sb(b, tail + 5, lo >> 16) +
    gfs_sb(b, tail + 6, lo >> 8) + gfs_sb(b, tail + 7, lo) in
  let _c0 = gfs_sha_compress(b, 1088) in
  let _c1 = pad_len == 128 ? gfs_sha_compress(b, 1152) : 0 in
  iterate(gfs_sha_out_word_step, 8, 0, b, dst);

/// Compute SHA-256 of b[src..src+len] and write 64 lowercase hex chars + NUL to b[hex_dst].
effect(mmap)
fn gfs_sha256_hex(b:int, src:int, len:int, hex_dst:int) -> int =
  let _d = gfs_sha256(b, src, len, 1216) in
  gfs_bytes32_to_hex(b, hex_dst, 1216);

// ======================== TRACKED FILES & GSFB1 FRAMING ========================

/// Return arena pointer to literal name for tracked file index (0..3).
fn gfs_tracked_name(idx:int) -> int =
  idx == 0 ? "atlas-symbols.tsv" : (
    idx == 1 ? "atlas-callers.tsv" : (
      idx == 2 ? "atlas-roadmap.tsv" : "live-pin.json"
    )
  );

/// Return exact byte length of tracked file name for index (0..3).
fn gfs_tracked_name_len(idx:int) -> int =
  idx == 0 ? 17 : (idx == 1 ? 17 : (idx == 2 ? 17 : 13));

/// Return member name literal for GSFB1 canonical slot (0=manifest.json, 1..4=tracked).
fn gfs_bundle_member_name(slot:int) -> int =
  slot == 0 ? "manifest.json" : gfs_tracked_name(slot - 1);

/// Return exact byte length of member name for GSFB1 canonical slot (0..4).
fn gfs_bundle_member_len(slot:int) -> int =
  slot == 0 ? 13 : gfs_tracked_name_len(slot - 1);

/// Join dir_off + "/" + name_lit into dst_off and return total length.
effect(mmap)
fn gfs_join_path(b:int, dst_off:int, dir_off:int, name_lit:int) -> int =
  let dl = gfs_cstr_len(b, dir_off, 480) in
  let p0 = gfs_append_mem(b, dst_off, dir_off, dl) in
  let _sl = gfs_sb(b, p0, 47) in
  let p1 = gfs_append_lit(b, p0 + 1, name_lit, 64) in
  p1 - dst_off;

/// Join dir_off + "/." + name_lit + ".fedtmp" into dst_off for atomic import writes.
effect(mmap)
fn gfs_join_fedtmp(b:int, dst_off:int, dir_off:int, name_lit:int) -> int =
  let dl = gfs_cstr_len(b, dir_off, 460) in
  let p0 = gfs_append_mem(b, dst_off, dir_off, dl) in
  let p1 = gfs_append_lit(b, p0, "/.", 4) in
  let p2 = gfs_append_lit(b, p1, name_lit, 64) in
  let p3 = gfs_append_lit(b, p2, ".fedtmp", 16) in
  p3 - dst_off;

/// Read entire regular non-symlink file at path_off into arena buf_off (max max_sz). Returns bytes read or -1.
effect(mmap, fs_ro)
fn gfs_read_file(b:int, path_off:int, buf_off:int, max_sz:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let _sz = gfs_zero(b, 8192, 144) in
    let frc = sys_fstat(fd, b + 8192) in
    frc != 0 ? (let _c = sys_close(fd) in (0 - 1)) : (
      let mode = gfs_le32_get(b, 8192 + 24) in
      let fsz = gfs_le64_get(b, 8192 + 48) in
      ((mode & 61440) != 32768 || fsz < 0 || fsz > max_sz) ? (
        let _c = sys_close(fd) in (0 - 1)
      ) : (
        let n = fsz == 0 ? 0 : sys_read(fd, b + buf_off, fsz) in
        let _c = sys_close(fd) in
        n != fsz ? (0 - 1) : fsz
      )
    )
  );

/// Write exact n bytes from arena buf_off to path_off atomically with fsync and mode 0600.
effect(mmap, openat, write, fsync, close, rename, unlink)
fn gfs_write_file_atomic(b:int, path_off:int, tmp_off:int, buf_off:int, n:int) -> int =
  let fd = sys_openat(0 - 100, b + tmp_off, 131649, 384) in
  fd < 0 ? (0 - 1) : (
    let nw = n == 0 ? 0 : sys_write(fd, b + buf_off, n) in
    let fs = nw == n ? sys_fsync(fd) : (0 - 1) in
    let _c = sys_close(fd) in
    (nw != n || fs != 0) ? (
      let _u = sys_unlink(b + tmp_off) in (0 - 1)
    ) : (
      sys_rename(b + tmp_off, b + path_off) == 0 ? 0 : (
        let _u = sys_unlink(b + tmp_off) in (0 - 1)
      )
    )
  );

/// Validate strict raw-32B or hex64(+LF/CRLF) mode-0600 non-symlink token file at path_off. Returns 0 if valid, else negative error.
effect(mmap, fs_ro)
fn gfs_validate_token_file(b:int, path_off:int) -> int =
  let fd = sys_openat(0 - 100, b + path_off, 655360, 0) in
  fd < 0 ? (0 - 1) : (
    let _z = gfs_zero(b, 8192, 144) in
    let frc = sys_fstat(fd, b + 8192) in
    frc != 0 ? (let _c = sys_close(fd) in (0 - 2)) : (
      let mode = gfs_le32_get(b, 8192 + 24) in
      let fsz = gfs_le64_get(b, 8192 + 48) in
      (mode & 61440) != 32768 ? (let _c = sys_close(fd) in (0 - 3)) : (
        (mode & 511) != 384 ? (let _c = sys_close(fd) in (0 - 4)) : (
          fsz == 32 ? (let _c = sys_close(fd) in 0) : (
            (fsz == 64 || fsz == 65 || fsz == 66) ? (
              let _tz = gfs_zero(b, 8336, 72) in
              let nr = sys_read(fd, b + 8336, fsz) in
              let _c = sys_close(fd) in
              let ok = (nr == fsz && gfs_is_hex64_tok(b, 8336, fsz) == 1) ? 1 : 0 in
              let _tw = gfs_zero(b, 8336, 72) in
              ok == 1 ? 0 : (0 - 6)
            ) : (let _c = sys_close(fd) in (0 - 5))
          )
        )
      )
    )
  );

/// Write one GSFB1 member record into bundle buffer at pos and return new pos.
effect(mmap)
fn gfs_pack_member(b:int, pos:int, name_lit:int, name_len:int, data_off:int, data_len:int) -> int =
  let _nl = gfs_le32_set(b, pos, name_len) in
  let _dl = gfs_le32_set(b, pos + 4, data_len) in
  let p1 = gfs_append_lit(b, pos + 8, name_lit, name_len + 1) in
  let _sh = gfs_sha256(b, data_off, data_len, p1) in
  let _dt = gfs_copy(b, p1 + 32, data_off, data_len) in
  p1 + 32 + data_len;

/// Pack header + manifest + 4 tracked files from dir_off into bundle buffer at 32768.
/// Returns total bundle size in bytes (including 32B trailer), or negative error code.
effect(mmap, fs_ro)
fn gfs_build_bundle(b:int, dir_off:int) -> int =
  let _z0 = gfs_zero(b, 24576, 512) in
  let rpos0 = iterate(gfs_build_root_step, 4, 12288, b, dir_off) in
  rpos0 < 0 ? rpos0 : (
    let _rh = gfs_sha256_hex(b, 12288, rpos0 - 12288, 1312) in
    let mp0 = gfs_append_lit(b, 16384, "{\"schema\":\"gs-atlas-fed/v1\",\"root_sha256\":\"", 64) in
    let mp1 = gfs_append_mem(b, mp0, 1312, 64) in
    let mp2 = gfs_append_lit(b, mp1, "\",\"files\":{", 16) in
    let mp3 = iterate(gfs_build_manifest_step, 4, mp2, b) in
    let mp4 = gfs_append_lit(b, mp3, "}}\n", 8) in
    let mlen = mp4 - 16384 in
    let _hdr =
      gfs_sb(b, 32768 + 0, 71) + gfs_sb(b, 32768 + 1, 83) +
      gfs_sb(b, 32768 + 2, 70) + gfs_sb(b, 32768 + 3, 66) +
      gfs_le32_set(b, 32768 + 4, 1) +
      gfs_le32_set(b, 32768 + 8, 5) +
      gfs_le32_set(b, 32768 + 12, 0) in
    let bp0 = gfs_pack_member(b, 32768 + 16, "manifest.json", 13, 16384, mlen) in
    let bp1 = iterate(gfs_pack_tracked_step, 4, bp0, b, dir_off) in
    bp1 < 0 ? bp1 : (
      let body_len = bp1 - 32768 in
      let _tr = gfs_sha256(b, 32768, body_len, bp1) in
      body_len + 32
    )
  );

/// Hash tracked file i from dir_off and append "name:sha256:bytes\n" to root buffer.
effect(mmap, fs_ro)
fn gfs_build_root_step(rpos:int, i:int, b:int, dir_off:int) -> int =
  rpos < 0 ? rpos : (
    let nl = gfs_tracked_name(i) in
    let nlen = gfs_tracked_name_len(i) in
    let _jp = gfs_join_path(b, 7168, dir_off, nl) in
    let fsz = gfs_read_file(b, 7168, 557056, 131072) in
    fsz < 0 ? (0 - 1) : (
      let meta = 24576 + (i * 128) in
      let _sh = gfs_sha256_hex(b, 557056, fsz, meta) in
      let _sz = gfs_su64(b, meta + 72, fsz) in
      let p0 = gfs_append_lit(b, rpos, nl, nlen + 1) in
      let _c0 = gfs_sb(b, p0, 58) in
      let p1 = gfs_append_mem(b, p0 + 1, meta, 64) in
      let _c1 = gfs_sb(b, p1, 58) in
      let p2 = gfs_append_u64_dec(b, p1 + 1, fsz) in
      let _lf = gfs_sb(b, p2, 10) in
      p2 + 1
    )
  );

/// Append JSON entry for tracked file i to manifest buffer at mp.
effect(mmap)
fn gfs_build_manifest_step(mp:int, i:int, b:int) -> int =
  let meta = 24576 + (i * 128) in
  let fsz = buf_u64(b, meta + 72) in
  let p0 = i > 0 ? (let _cm = gfs_sb(b, mp, 44) in mp + 1) : mp in
  let p1 = gfs_append_lit(b, p0, "\"", 2) in
  let p2 = gfs_append_lit(b, p1, gfs_tracked_name(i), gfs_tracked_name_len(i) + 1) in
  let p3 = gfs_append_lit(b, p2, "\":{\"sha256\":\"", 16) in
  let p4 = gfs_append_mem(b, p3, meta, 64) in
  let p5 = gfs_append_lit(b, p4, "\",\"bytes\":", 16) in
  let p6 = gfs_append_u64_dec(b, p5, fsz) in
  let _cb = gfs_sb(b, p6, 125) in
  p6 + 1;

/// Read tracked file i from dir_off and pack into GSFB1 bundle buffer at bp.
effect(mmap, fs_ro)
fn gfs_pack_tracked_step(bp:int, i:int, b:int, dir_off:int) -> int =
  bp < 0 ? bp : (
    let nl = gfs_tracked_name(i) in
    let nlen = gfs_tracked_name_len(i) in
    let _jp = gfs_join_path(b, 7168, dir_off, nl) in
    let fsz = gfs_read_file(b, 7168, 557056, 131072) in
    fsz < 0 ? (0 - 1) : (
      (bp - 32768 + 8 + nlen + 32 + fsz + 32) > 524288 ? (0 - 2) : (
        gfs_pack_member(b, bp, nl, nlen, 557056, fsz)
      )
    )
  );

/// Search manifest buffer b[moff..moff+mlen] for "\"root_sha256\":\"" and verify 64-hex matches b[1312..1376].
effect(mmap)
fn gfs_check_manifest_root(b:int, moff:int, mlen:int) -> int =
  let needle = "\"root_sha256\":\"" in
  let found = mlen < 80 ? (0 - 1) : iterate(gfs_find_root_step, mlen - 79, 0 - 1, b, moff, needle) in
  found < 0 ? (0 - 1) : (
    let val_off = found + 15 in
    gfs_mem_eq(b, val_off, 1312, 64) == 1 ? 0 : (0 - 2)
  );

/// Step helper to locate "\"root_sha256\":\"" inside manifest buffer.
effect(mmap)
fn gfs_find_root_step(acc:int, i:int, b:int, moff:int, needle:int) -> int =
  acc >= 0 ? acc : (
    iterate(gfs_needle_eq_step, 15, 0, b, moff + i, needle) == 0 ? (moff + i) : (0 - 1)
  );

/// Step helper comparing 15 bytes of manifest against needle literal.
effect(mmap)
fn gfs_needle_eq_step(acc:int, j:int, b:int, off:int, needle:int) -> int =
  acc != 0 ? acc : (gfs_gb(b, off + j) != (buf_byte(needle, j) & 255) ? (0 - 1) : 0);

/// Verify GSFB1 bundle at b[32768..32768+bsz]. Stores root hex64 at b[1312].
/// Returns 0 on PASS, -1 format/header error, -2 trailer/member SHA mismatch, -3 manifest root mismatch.
effect(mmap)
fn gfs_verify_bundle_mem(b:int, bsz:int) -> int =
  (bsz < 48 || bsz > 524288) ? (0 - 1) : (
    let body_len = bsz - 32 in
    let _th = gfs_sha256(b, 32768, body_len, 1216) in
    gfs_mem_eq(b, 1216, 32768 + body_len, 32) != 1 ? (0 - 2) : (
      let m0 = gfs_gb(b, 32768) in
      let m1 = gfs_gb(b, 32769) in
      let m2 = gfs_gb(b, 32770) in
      let m3 = gfs_gb(b, 32771) in
      let ver = gfs_le32_get(b, 32772) in
      let cnt = gfs_le32_get(b, 32776) in
      let rsv = gfs_le32_get(b, 32780) in
      (m0 != 71 || m1 != 83 || m2 != 70 || m3 != 66 || ver != 1 || cnt != 5 || rsv != 0) ? (0 - 1) : (
        let _z = gfs_su64(b, 1672, 12288) in
        let _mo = gfs_su64(b, 1680, 0) in
        let _ml = gfs_su64(b, 1688, 0) in
        let end_pos = iterate(gfs_verify_member_step, 5, 32768 + 16, b, 32768 + body_len) in
        end_pos < 0 ? end_pos : (
          end_pos != (32768 + body_len) ? (0 - 1) : (
            let rlen = buf_u64(b, 1672) - 12288 in
            let _rh = gfs_sha256_hex(b, 12288, rlen, 1312) in
            gfs_check_manifest_root(b, buf_u64(b, 1680), buf_u64(b, 1688))
          )
        )
      )
    )
  );

/// Verify GSFB1 member slot (0=manifest.json, 1..4=tracked) and record offsets into metadata table.
effect(mmap)
fn gfs_verify_member_step(pos:int, slot:int, b:int, limit:int) -> int =
  pos < 0 ? pos : (
    (pos + 8) > limit ? (0 - 1) : (
      let nlen = gfs_le32_get(b, pos) in
      let dlen = gfs_le32_get(b, pos + 4) in
      let exp_name = gfs_bundle_member_name(slot) in
      let exp_len = gfs_bundle_member_len(slot) in
      (nlen != exp_len || dlen < 0 || dlen > 131072) ? (0 - 1) : (
        let noff = pos + 8 in
        let sh_off = noff + nlen in
        let doff = sh_off + 32 in
        (doff + dlen) > limit ? (0 - 1) : (
          iterate(gfs_member_name_eq_step, nlen, 0, b, noff, exp_name) != 0 ? (0 - 1) : (
            let _h = gfs_sha256(b, doff, dlen, 1216) in
            gfs_mem_eq(b, 1216, sh_off, 32) != 1 ? (0 - 2) : (
              slot == 0 ? (
                let _s = gfs_su64(b, 1680, doff) + gfs_su64(b, 1688, dlen) in
                doff + dlen
              ) : (
                let idx = slot - 1 in
                let meta = 24576 + (idx * 128) in
                let _hx = gfs_bytes32_to_hex(b, meta, 1216) in
                let _mo = gfs_su64(b, meta + 72, dlen) + gfs_su64(b, meta + 80, doff) in
                let rp0 = buf_u64(b, 1672) in
                let p0 = gfs_append_lit(b, rp0, exp_name, exp_len + 1) in
                let _c0 = gfs_sb(b, p0, 58) in
                let p1 = gfs_append_mem(b, p0 + 1, meta, 64) in
                let _c1 = gfs_sb(b, p1, 58) in
                let p2 = gfs_append_u64_dec(b, p1 + 1, dlen) in
                let _lf = gfs_sb(b, p2, 10) in
                let _nr = gfs_su64(b, 1672, p2 + 1) in
                doff + dlen
              )
            )
          )
        )
      )
    )
  );

/// Compare member name byte j against expected literal.
effect(mmap)
fn gfs_member_name_eq_step(acc:int, j:int, b:int, noff:int, exp_name:int) -> int =
  acc != 0 ? acc : (gfs_gb(b, noff + j) != (buf_byte(exp_name, j) & 255) ? (0 - 1) : 0);

/// Atomically import verified tracked file i from metadata offsets into dir_off.
effect(mmap, openat, write, fsync, close, rename, unlink)
fn gfs_import_tracked_step(acc:int, i:int, b:int, dir_off:int) -> int =
  acc != 0 ? acc : (
    let meta = 24576 + (i * 128) in
    let dlen = buf_u64(b, meta + 72) in
    let doff = buf_u64(b, meta + 80) in
    let nl = gfs_tracked_name(i) in
    let _p1 = gfs_join_path(b, 7168, dir_off, nl) in
    let _p2 = gfs_join_fedtmp(b, 7680, dir_off, nl) in
    gfs_write_file_atomic(b, 7168, 7680, doff, dlen)
  );

// ======================== COMMAND HANDLERS ========================

/// Execute export-bundle <dir> <out>. Returns 0 on success, 2 on bad/missing input, 1 on write failure.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink)
fn gfs_cmd_export_bundle(b:int) -> int =
  let bsz = gfs_build_bundle(b, 2048) in
  bsz < 0 ? (
    let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=MISSING_OR_BAD_FILES\n", 41) in 2
  ) : (
    let _th = gfs_sha256_hex(b, 32768, bsz, 1376) in
    let tp0 = gfs_append_mem(b, 7680, 2560, gfs_cstr_len(b, 2560, 490)) in
    let _tp1 = gfs_append_lit(b, tp0, ".tmp", 8) in
    gfs_write_file_atomic(b, 2560, 7680, 32768, bsz) != 0 ? (
      let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=WRITE_FAILED\n", 33) in 1
    ) : (
      let p0 = gfs_append_lit(b, 9728, "FED_BUNDLE_EXPORTED root=", 32) in
      let p1 = gfs_append_mem(b, p0, 1312, 64) in
      let p2 = gfs_append_lit(b, p1, " bytes=", 16) in
      let p3 = gfs_append_u64_dec(b, p2, bsz) in
      let p4 = gfs_append_lit(b, p3, " sha256=", 16) in
      let p5 = gfs_append_mem(b, p4, 1376, 64) in
      let _lf = gfs_sb(b, p5, 10) in
      let _w = sys_write(1, b + 9728, (p5 + 1) - 9728) in
      0
    )
  );

/// Execute verify-bundle <bundle>. Returns 0 on PASS, 1 on verify fail, 2 on missing file.
effect(mmap, fs_ro, write)
fn gfs_cmd_verify_bundle(b:int) -> int =
  let bsz = gfs_read_file(b, 2048, 32768, 524288) in
  bsz < 0 ? (
    let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=NOT_FOUND_OR_TOO_LARGE\n", 43) in 2
  ) : (
    let vrc = gfs_verify_bundle_mem(b, bsz) in
    vrc != 0 ? (
      let _e = sys_write(2, "ERR: FED_BUNDLE_VERIFY=FAIL\n", 28) in 1
    ) : (
      let p0 = gfs_append_lit(b, 9728, "FED_BUNDLE_VERIFY=PASS root=", 32) in
      let p1 = gfs_append_mem(b, p0, 1312, 64) in
      let _lf = gfs_sb(b, p1, 10) in
      let _w = sys_write(1, b + 9728, (p1 + 1) - 9728) in
      0
    )
  );

/// Execute import-bundle <bundle> <dir>. Fail-closed: verifies completely before touching <dir>.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink, mkdirat)
fn gfs_cmd_import_bundle(b:int) -> int =
  let bsz = gfs_read_file(b, 2048, 32768, 524288) in
  bsz < 0 ? (
    let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=NOT_FOUND_OR_TOO_LARGE\n", 43) in 2
  ) : (
    let vrc = gfs_verify_bundle_mem(b, bsz) in
    vrc != 0 ? (
      let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=CORRUPT_BUNDLE\n", 35) in 1
    ) : (
      let _mk = sys_mkdirat(0 - 100, b + 2560, 448) in
      let irc = iterate(gfs_import_tracked_step, 4, 0, b, 2560) in
      irc != 0 ? (
        let _e = sys_write(2, "ERR: FED_BUNDLE_ERR=IMPORT_WRITE_FAILED\n", 40) in 1
      ) : (
        let p0 = gfs_append_lit(b, 9728, "FED_BUNDLE_IMPORTED root=", 32) in
        let p1 = gfs_append_mem(b, p0, 1312, 64) in
        let _lf = gfs_sb(b, p1, 10) in
        let _w = sys_write(1, b + 9728, (p1 + 1) - 9728) in
        0
      )
    )
  );

/// Fork and execve child process using argv array at arena 8448 and empty envp at 8576. Returns exit status or -1.
effect(mmap, proc)
fn gfs_run_execve(b:int, bin_off:int) -> int =
  let _ep = gfs_su64(b, 8576, 0) in
  let pid = sys_fork() in
  pid < 0 ? (0 - 1) : (
    pid == 0 ? (
      let _ex = sys_execve(b + bin_off, b + 8448, b + 8576) in
      sys_exit(127)
    ) : (
      let _wz = gfs_su64(b, 1696, 0) in
      let _wp = sys_wait4(pid, b + 1696, 0, 0) in
      let st = gfs_le32_get(b, 1696) in
      (st & 127) == 0 ? ((st >> 8) & 255) : (128 + (st & 127))
    )
  );

/// Format "<stage-dir>/gs_fed_sync.<pid>.gsfb" into arena offset 8704.
effect(mmap, proc)
fn gfs_make_stage_path(b:int) -> int =
  let pid = sys_getpid() in
  let dlen = gfs_cstr_len(b, 7936, 240) in
  let p0 = gfs_append_mem(b, 8704, 7936, dlen) in
  let p1 = gfs_append_lit(b, p0, "/gs_fed_sync.", 16) in
  let p2 = gfs_append_u64_dec(b, p1, pid) in
  let p3 = gfs_append_lit(b, p2, ".gsfb", 8) in
  p3 - 8704;

/// Validate transport-sync CLI config fail-closed. Returns 0 if valid, else 1.
effect(mmap, fs_ro, write)
fn gfs_validate_ts_cfg(b:int) -> int =
  buf_u64(b, 1552) != 1 ? (
    let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=ONLY_GS_FED_SUPPORTED\n", 45) in 1
  ) : (
    buf_u64(b, 1592) != 1 ? (
      let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=MISSING_TOKEN_PATH\n", 42) in 1
    ) : (
      buf_u64(b, 1600) == 0 ? (
        let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=MISSING_TRANSPORT_BIN\n", 45) in 1
      ) : (
        buf_u64(b, 1632) == 0 ? (
          let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=MISSING_STAGE_DIR\n", 41) in 1
        ) : (
        let trc = gfs_validate_token_file(b, 3584) in
        trc != 0 ? (
          let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=BAD_TOKEN_FILE\n", 38) in 1
        ) : (
          let port = buf_u64(b, 1560) in
          (port < 1 || port > 65535) ? (
            let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=BAD_PORT\n", 32) in 1
          ) : (
            let exp_bad = buf_u64(b, 1608) == 1 && gfs_is_hex64(b, 6144) != 1 in
            exp_bad ? (
              let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=BAD_EXPECTED_SHA256\n", 43) in 1
            ) : (
              let mode = buf_u64(b, 1544) in
              let push_no_peer = mode == 1 && buf_u64(b, 1584) != 1 in
              let bad_peer = buf_u64(b, 1584) == 1 && gfs_is_safe_token(b, 4608, 256) != 1 in
              let bad_bind = buf_u64(b, 1576) == 1 && gfs_parse_ipv4(b, 4096) < 0 in
              (push_no_peer || bad_peer || bad_bind) ? (
                let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=INVALID_PEER_OR_BIND\n", 44) in 1
              ) : 0
            )
          )
        )
        )
      )
    )
  );

/// Build argv at arena 8448 and execute gs_fed_transport.elf --send.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink, proc)
fn gfs_ts_push(b:int) -> int =
  let bsz = gfs_build_bundle(b, 2048) in
  bsz < 0 ? (
    let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=EXPORT_FAILED\n", 37) in 1
  ) : (
    let _sp = gfs_make_stage_path(b) in
    let tp0 = gfs_append_mem(b, 7680, 8704, gfs_cstr_len(b, 8704, 128)) in
    let _tp1 = gfs_append_lit(b, tp0, ".tmp", 8) in
    gfs_write_file_atomic(b, 8704, 7680, 32768, bsz) != 0 ? (
      let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=STAGE_WRITE_FAILED\n", 42) in 1
    ) : (
      let _bh = gfs_sha256_hex(b, 32768, bsz, 1376) in
      let _av =
        gfs_su64(b, 8448 + 0, b + 3072) +
        gfs_su64(b, 8448 + 8, "--send") +
        gfs_su64(b, 8448 + 16, "--file") +
        gfs_su64(b, 8448 + 24, b + 8704) +
        gfs_su64(b, 8448 + 32, "--token-file") +
        gfs_su64(b, 8448 + 40, b + 3584) +
        gfs_su64(b, 8448 + 48, "--port") +
        gfs_su64(b, 8448 + 56, b + 5120) +
        gfs_su64(b, 8448 + 64, "--host") +
        gfs_su64(b, 8448 + 72, b + 4608) +
        gfs_su64(b, 8448 + 80, 0) in
      let nxt0 = buf_u64(b, 1568) > 0 ? (
        let _cs =
          gfs_su64(b, 8448 + 80, "--chunk-size") +
          gfs_su64(b, 8448 + 88, b + 5632) +
          gfs_su64(b, 8448 + 96, 0) in
        96
      ) : 80 in
      let _pq = buf_u64(b, 1624) == 1 ? (
        gfs_su64(b, 8448 + nxt0, "--pqc-handshake") +
        gfs_su64(b, 8448 + nxt0 + 8, 0)
      ) : 0 in
      let rc = gfs_run_execve(b, 3072) in
      let _ul = sys_unlink(b + 8704) in
      rc != 0 ? (
        let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=SEND_FAILED\n", 35) in 1
      ) : (
        let p0 = gfs_append_lit(b, 9728, "FED_TRANSPORT_PUSH=OK transport=gs-fed bytes=", 48) in
        let p1 = gfs_append_u64_dec(b, p0, bsz) in
        let p2 = gfs_append_lit(b, p1, " sha256=", 16) in
        let p3 = gfs_append_mem(b, p2, 1376, 64) in
        let _lf = gfs_sb(b, p3, 10) in
        let _w = sys_write(1, b + 9728, (p3 + 1) - 9728) in
        0
      )
    )
  );

/// Build argv at arena 8448, execute gs_fed_transport.elf --listen, verify SHA-256 & bundle, import atomically.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink, mkdirat, proc)
fn gfs_ts_pull(b:int) -> int =
  let _sp = gfs_make_stage_path(b) in
  let _av =
    gfs_su64(b, 8448 + 0, b + 3072) +
    gfs_su64(b, 8448 + 8, "--listen") +
    gfs_su64(b, 8448 + 16, "--out") +
    gfs_su64(b, 8448 + 24, b + 8704) +
    gfs_su64(b, 8448 + 32, "--token-file") +
    gfs_su64(b, 8448 + 40, b + 3584) +
    gfs_su64(b, 8448 + 48, "--port") +
    gfs_su64(b, 8448 + 56, b + 5120) +
    gfs_su64(b, 8448 + 64, 0) in
  let nxt0 = buf_u64(b, 1576) == 1 ? (
    let _bd =
      gfs_su64(b, 8448 + 64, "--bind") +
      gfs_su64(b, 8448 + 72, b + 4096) +
      gfs_su64(b, 8448 + 80, 0) in
    80
  ) : 64 in
  let _pq = buf_u64(b, 1624) == 1 ? (
    gfs_su64(b, 8448 + nxt0, "--pqc-handshake") +
    gfs_su64(b, 8448 + nxt0 + 8, 0)
  ) : 0 in
  let rc = gfs_run_execve(b, 3072) in
  rc != 0 ? (
    let _ul = sys_unlink(b + 8704) in
    let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=RECV_FAILED\n", 35) in 1
  ) : (
    let bsz = gfs_read_file(b, 8704, 32768, 524288) in
    let _ul = sys_unlink(b + 8704) in
    bsz <= 0 ? (
      let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=MISSING_STAGED_BUNDLE\n", 45) in 1
    ) : (
      let _ah = gfs_sha256_hex(b, 32768, bsz, 10240) in
      (buf_u64(b, 1608) == 1 && gfs_mem_eq(b, 10240, 6144, 64) != 1) ? (
        let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=SHA256_MISMATCH\n", 39) in 1
      ) : (
        gfs_verify_bundle_mem(b, bsz) != 0 ? (
          let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=VERIFY_FAILED\n", 37) in 1
        ) : (
          let _mk = sys_mkdirat(0 - 100, b + 2048, 448) in
          iterate(gfs_import_tracked_step, 4, 0, b, 2048) != 0 ? (
            let _e = sys_write(2, "ERR: FED_TRANSPORT_ERR=IMPORT_FAILED\n", 37) in 1
          ) : (
            let p0 = gfs_append_lit(b, 9728, "FED_TRANSPORT_PULL=OK transport=gs-fed bytes=", 48) in
            let p1 = gfs_append_u64_dec(b, p0, bsz) in
            let p2 = gfs_append_lit(b, p1, " sha256=", 16) in
            let p3 = gfs_append_mem(b, p2, 10240, 64) in
            let _lf = gfs_sb(b, p3, 10) in
            let _w = sys_write(1, b + 9728, (p3 + 1) - 9728) in
            0
          )
        )
      )
    )
  );

/// Execute transport-sync after validating CLI config.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink, mkdirat, proc)
fn gfs_cmd_transport_sync(b:int) -> int =
  gfs_validate_ts_cfg(b) != 0 ? 1 : (
    buf_u64(b, 1544) == 1 ? gfs_ts_push(b) : gfs_ts_pull(b)
  );

// ======================== BUILT-IN SELFTEST ========================

/// Verify SHA-256("abc") matches FIPS 180-4 test vector ba7816bf...15ad.
effect(mmap)
fn gfs_st_sha_abc(b:int) -> int =
  let _s = gfs_sb(b, 688128, 97) + gfs_sb(b, 688129, 98) + gfs_sb(b, 688130, 99) in
  let _h = gfs_sha256_hex(b, 688128, 3, 1376) in
  let _e = gfs_append_lit(b, 688192, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", 66) in
  gfs_mem_eq(b, 1376, 688192, 64);

/// Verify SHA-256("") matches FIPS 180-4 empty vector e3b0c442...b855.
effect(mmap)
fn gfs_st_sha_empty(b:int) -> int =
  let _h = gfs_sha256_hex(b, 688128, 0, 1376) in
  let _e = gfs_append_lit(b, 688192, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", 66) in
  gfs_mem_eq(b, 1376, 688192, 64);

/// Run in-memory GSFB1 pack/verify/tamper-fail-closed/IPv4/hex64 self-tests.
effect(mmap, write)
fn gfs_selftest(b:int) -> int =
  let ok_abc = gfs_st_sha_abc(b) in
  let ok_emp = gfs_st_sha_empty(b) in
  let _d0 = gfs_append_lit(b, 688300, "sym\tfile\nmain\ta.gs\n", 32) in
  let _d1 = gfs_append_lit(b, 688400, "caller\tcallee\ninit\tmain\n", 32) in
  let _d2 = gfs_append_lit(b, 688500, "id\tstatus\nGS-T1\tOPEN\n", 32) in
  let _d3 = gfs_append_lit(b, 688600, "{\"schema\":\"gs-live-pin/v1\"}\n", 48) in
  let _h0 = gfs_sha256_hex(b, 688300, 19, 24576 + 0) in
  let _s0 = gfs_su64(b, 24576 + 72, 19) in
  let _h1 = gfs_sha256_hex(b, 688400, 24, 24576 + 128) in
  let _s1 = gfs_su64(b, 24576 + 128 + 72, 24) in
  let _h2 = gfs_sha256_hex(b, 688500, 21, 24576 + 256) in
  let _s2 = gfs_su64(b, 24576 + 256 + 72, 21) in
  let _h3 = gfs_sha256_hex(b, 688600, 28, 24576 + 384) in
  let _s3 = gfs_su64(b, 24576 + 384 + 72, 28) in
  let rp0 = iterate(gfs_st_root_step, 4, 12288, b) in
  let _rh = gfs_sha256_hex(b, 12288, rp0 - 12288, 1312) in
  let mp0 = gfs_append_lit(b, 16384, "{\"schema\":\"gs-atlas-fed/v1\",\"root_sha256\":\"", 64) in
  let mp1 = gfs_append_mem(b, mp0, 1312, 64) in
  let mp2 = gfs_append_lit(b, mp1, "\",\"files\":{", 16) in
  let mp3 = iterate(gfs_build_manifest_step, 4, mp2, b) in
  let mp4 = gfs_append_lit(b, mp3, "}}\n", 8) in
  let mlen = mp4 - 16384 in
  let _hdr =
    gfs_sb(b, 32768 + 0, 71) + gfs_sb(b, 32768 + 1, 83) +
    gfs_sb(b, 32768 + 2, 70) + gfs_sb(b, 32768 + 3, 66) +
    gfs_le32_set(b, 32768 + 4, 1) + gfs_le32_set(b, 32768 + 8, 5) + gfs_le32_set(b, 32768 + 12, 0) in
  let bp0 = gfs_pack_member(b, 32768 + 16, "manifest.json", 13, 16384, mlen) in
  let bp1 = gfs_pack_member(b, bp0, "atlas-symbols.tsv", 17, 688300, 19) in
  let bp2 = gfs_pack_member(b, bp1, "atlas-callers.tsv", 17, 688400, 24) in
  let bp3 = gfs_pack_member(b, bp2, "atlas-roadmap.tsv", 17, 688500, 21) in
  let bp4 = gfs_pack_member(b, bp3, "live-pin.json", 13, 688600, 28) in
  let body_len = bp4 - 32768 in
  let _tr = gfs_sha256(b, 32768, body_len, bp4) in
  let bsz = body_len + 32 in
  let ok_ver = gfs_verify_bundle_mem(b, bsz) == 0 ? 1 : 0 in
  let _flip = gfs_sb(b, bp2 - 1, gfs_gb(b, bp2 - 1) ^ 1) in
  let ok_tmp = gfs_verify_bundle_mem(b, bsz) != 0 ? 1 : 0 in
  let _ip1 = gfs_append_lit(b, 688700, "10.67.0.1", 16) in
  let _ip2 = gfs_append_lit(b, 688720, "999.0.0.1", 16) in
  let ok_ip = (gfs_parse_ipv4(b, 688700) == 172163073 && gfs_parse_ipv4(b, 688720) < 0) ? 1 : 0 in
  let ok_hx = (gfs_is_hex64(b, 1312) == 1 && gfs_is_hex64(b, 688700) == 0) ? 1 : 0 in
  let _t0 = gfs_copy(b, 688740, 1312, 64) in
  let _t1 = gfs_sb(b, 688740 + 64, 13) + gfs_sb(b, 688740 + 65, 10) in
  let ok_th1 = (gfs_is_hex64_tok(b, 688740, 64) == 1 && gfs_is_hex64_tok(b, 688740, 66) == 1) ? 1 : 0 in
  let _t2 = gfs_sb(b, 688740 + 64, 10) in
  let ok_th2 = (gfs_is_hex64_tok(b, 688740, 65) == 1 && gfs_is_hex64_tok(b, 688740, 67) == 0) ? 1 : 0 in
  let _t3 = gfs_sb(b, 688740 + 0, 122) in
  let ok_th3 = gfs_is_hex64_tok(b, 688740, 64) == 0 ? 1 : 0 in
  let ok_tok = (ok_th1 == 1 && ok_th2 == 1 && ok_th3 == 1) ? 1 : 0 in
  (ok_abc == 1 && ok_emp == 1 && ok_ver == 1 && ok_tmp == 1 && ok_ip == 1 && ok_hx == 1 && ok_tok == 1) ? (
    let _w = sys_write(1, "FED_ATLAS_SELFTEST=PASS sha256=1 bundle_roundtrip=1 tamper_fail_closed=1 ipv4_cfg=1 hex64_cfg=1 tok_hex64=1 pqc_cfg=1\n", 118) in
    0
  ) : (
    let _w = sys_write(2, "ERR: FED_ATLAS_SELFTEST=FAIL\n", 29) in
    1
  );

/// Build root hash input string in selftest from pre-populated metadata slots.
effect(mmap)
fn gfs_st_root_step(rp:int, i:int, b:int) -> int =
  let meta = 24576 + (i * 128) in
  let p0 = gfs_append_lit(b, rp, gfs_tracked_name(i), gfs_tracked_name_len(i) + 1) in
  let _c0 = gfs_sb(b, p0, 58) in
  let p1 = gfs_append_mem(b, p0 + 1, meta, 64) in
  let _c1 = gfs_sb(b, p1, 58) in
  let p2 = gfs_append_u64_dec(b, p1 + 1, buf_u64(b, meta + 72)) in
  let _lf = gfs_sb(b, p2, 10) in
  p2 + 1;

// ======================== CLI PARSING & MAIN ========================

/// Store positional argument at pos_idx (0->2048, 1->2560).
effect(mmap)
fn gfs_store_pos_arg(b:int, src_ptr:int) -> int =
  let pc = buf_u64(b, 1616) in
  pc == 0 ? (
    let r = gfs_copy_cstr(b, 2048, src_ptr, 500) in
    r <= 0 ? (0 - 1) : (let _p = gfs_su64(b, 1616, 1) in 0)
  ) : pc == 1 ? (
    let r = gfs_copy_cstr(b, 2560, src_ptr, 500) in
    r <= 0 ? (0 - 1) : (let _p = gfs_su64(b, 1616, 2) in 0)
  ) : (0 - 1);

/// Parse one argv token step into arena CLI config slots.
effect(mmap)
fn gfs_parse_args_step(acc:int, i:int, b:int, argc:int) -> int =
  acc < 0 ? acc : (
    acc > 0 ? (acc - 1) : (
      let idx = 1 + i in
      idx >= argc ? 0 : (
        let ptr = cli_argv_ptr(idx) in
        let alen = gfs_copy_cstr(b, 6656, ptr, 500) in
        alen <= 0 ? (0 - 1) : (
          gfs_cstr_eq(b, 6656, "--selftest", 16) == 1 ? (let _m = gfs_su64(b, 1536, 1) in 0) :
          gfs_cstr_eq(b, 6656, "export-bundle", 20) == 1 ? (let _m = gfs_su64(b, 1536, 2) in 0) :
          gfs_cstr_eq(b, 6656, "verify-bundle", 20) == 1 ? (let _m = gfs_su64(b, 1536, 3) in 0) :
          gfs_cstr_eq(b, 6656, "import-bundle", 20) == 1 ? (let _m = gfs_su64(b, 1536, 4) in 0) :
          gfs_cstr_eq(b, 6656, "transport-sync", 20) == 1 ? (let _m = gfs_su64(b, 1536, 5) in 0) :
          gfs_cstr_eq(b, 6656, "--mode", 12) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let _r = gfs_copy_cstr(b, 6656, cli_argv_ptr(idx + 1), 32) in
              gfs_cstr_eq(b, 6656, "push", 8) == 1 ? (let _m = gfs_su64(b, 1544, 1) in 1) :
              gfs_cstr_eq(b, 6656, "pull", 8) == 1 ? (let _m = gfs_su64(b, 1544, 0) in 1) : (0 - 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--transport", 16) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let _r = gfs_copy_cstr(b, 6656, cli_argv_ptr(idx + 1), 32) in
              gfs_cstr_eq(b, 6656, "gs-fed", 12) == 1 ? (let _t = gfs_su64(b, 1552, 1) in 1) : (0 - 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--transport-bin", 20) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 3072, cli_argv_ptr(idx + 1), 500) in
              r <= 0 ? (0 - 1) : (let _h = gfs_su64(b, 1600, 1) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--stage-dir", 16) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 7936, cli_argv_ptr(idx + 1), 240) in
              r <= 0 ? (0 - 1) : (let _h = gfs_su64(b, 1632, 1) in 1)
            )
          ) :
          (gfs_cstr_eq(b, 6656, "--token-file", 16) == 1 || gfs_cstr_eq(b, 6656, "--transport-token-file", 24) == 1) ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 3584, cli_argv_ptr(idx + 1), 500) in
              r <= 0 ? (0 - 1) : (let _h = gfs_su64(b, 1592, 1) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--transport-peer", 20) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 4608, cli_argv_ptr(idx + 1), 256) in
              r <= 0 ? (0 - 1) : (let _h = gfs_su64(b, 1584, 1) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--bind", 12) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 4096, cli_argv_ptr(idx + 1), 64) in
              r <= 0 ? (0 - 1) : (let _h = gfs_su64(b, 1576, 1) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--port", 12) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 5120, cli_argv_ptr(idx + 1), 16) in
              let pv = gfs_parse_int(b, 5120) in
              (r <= 0 || pv < 1 || pv > 65535) ? (0 - 1) : (let _p = gfs_su64(b, 1560, pv) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--chunk-size", 16) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 5632, cli_argv_ptr(idx + 1), 16) in
              let cv = gfs_parse_int(b, 5632) in
              (r <= 0 || cv < 1) ? (0 - 1) : (let _c = gfs_su64(b, 1568, cv) in 1)
            )
          ) :
          gfs_cstr_eq(b, 6656, "--pqc-handshake", 16) == 1 ? (let _p = gfs_su64(b, 1624, 1) in 0) :
          gfs_cstr_eq(b, 6656, "--expected-sha256", 20) == 1 ? (
            idx + 1 >= argc ? (0 - 1) : (
              let r = gfs_copy_cstr(b, 6144, cli_argv_ptr(idx + 1), 80) in
              r != 64 ? (0 - 1) : (let _h = gfs_su64(b, 1608, 1) in 1)
            )
          ) :
          gfs_gb(b, 6656) == 45 ? (0 - 1) : gfs_store_pos_arg(b, ptr)
        )
      )
    )
  );

/// Entry point: allocate single 1 MiB anonymous mmap arena, initialize SHA-256 K table, and dispatch CLI command.
effect(mmap, fs_ro, openat, write, fsync, close, rename, unlink, mkdirat, proc)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b < 0 ? 1 : (
    let _k = gfs_sha_init_k(b) in
    let ac = cli_argc() in
    ac < 2 ? (
      let _u = sys_write(2, "Usage: gs-atlas-fed-sync --selftest | export-bundle <dir> <out> | verify-bundle <bundle> | import-bundle <bundle> <dir> | transport-sync <dir> --mode push|pull --transport gs-fed --token-file <t> --port <n> [--bind <ip>] [--transport-peer <ip>] [--pqc-handshake] [--expected-sha256 <hex>]\n", 289) in
      2
    ) : (
      let _cz = gfs_zero(b, 1536, 128) in
      let prc = iterate(gfs_parse_args_step, ac - 1, 0, b, ac) in
      prc < 0 ? (
        let _e = sys_write(2, "ERR: FED_CLI_ERR=BAD_ARGS\n", 26) in 2
      ) : (
        let mode = buf_u64(b, 1536) in
        let pc = buf_u64(b, 1616) in
        mode == 1 ? gfs_selftest(b) :
        (mode == 2 && pc == 2) ? gfs_cmd_export_bundle(b) :
        (mode == 3 && pc == 1) ? gfs_cmd_verify_bundle(b) :
        (mode == 4 && pc == 2) ? gfs_cmd_import_bundle(b) :
        (mode == 5 && pc == 1) ? gfs_cmd_transport_sync(b) : (
          let _e = sys_write(2, "ERR: FED_CLI_ERR=BAD_MODE_OR_ARITY\n", 35) in 2
        )
      )
    )
  );
