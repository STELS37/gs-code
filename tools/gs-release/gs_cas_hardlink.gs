/// Pure-GS zero-libc prototype of /usr/local/bin/gs-cas-hardlink (Goal #4 Wave 2 candidate #7, salt 296460).
/// Subcommands:
///   --selftest
///   put --store <dir> --file <path> [--exec]
///   verify --store <dir> --sha256 <hex64>
///   materialize --store <dir> --sha256 <hex64> --dst <path> [--force-copy-fallback]
///   pin --store <dir> --ref <name> --entry <logical>=<sha256>
///   unpin --store <dir> --ref <name>
///   gc --store <dir> [--dry-run] [--pin-sha <hex64>]
/// Exit codes: 0=OK, 2=usage, 42=tamper, 43=safety, 44=gc_abort.
/// Zero .rodata, zero libc, zero python, fn params <= 6, iterate() nargs <= 6.

/// Read one unsigned byte at memory pointer p + off.
effect(mmap) fn rd8(p: int, off: int) -> int =
  buf_u64(p, off) & 255;

/// Read one unsigned 16-bit LE integer at memory pointer p + off.
effect(mmap) fn rd16(p: int, off: int) -> int =
  buf_u64(p, off) & 65535;

/// Read one unsigned 32-bit LE integer at memory pointer p + off.
effect(mmap) fn rd32(p: int, off: int) -> int =
  buf_u64(p, off) & 4294967295;

/// Write one byte into arena[off] via aligned 8-byte masked RMW.
effect(mmap) fn wr8(b: int, off: int, val: int) -> int =
  let a = off & (0 - 8) in
  let sh = (off & 7) << 3 in
  let m = (0 - 1) ^ (255 << sh) in
  let old = buf_u64(b, a) & m in
  let _w = buf_set_u64(b, a, old | ((val & 255) << sh)) in
  b;

/// Store 64-bit word v at arena[off] and return arena base b.
effect(mmap) fn put64(b: int, off: int, v: int) -> int =
  let _w = buf_set_u64(b, off, v) in
  b;

/// Emit one byte literal at arena[off] and return off+1.
effect(mmap) fn em1(b: int, off: int, ch: int) -> int =
  let _w = wr8(b, off, ch) in
  off + 1;

/// Append one byte to stdout buffer (arena[147456 + cur], cursor at 8).
effect(mmap) fn out_ch(b: int, ch: int) -> int =
  let c = buf_u64(b, 8) in
  let _w = wr8(b, 147456 + c, ch) in
  put64(b, 8, c + 1);

/// Append byte i of packed LE qword at arena[56] to stdout.
effect(mmap) fn out_q_step(b: int, i: int) -> int =
  out_ch(b, (buf_u64(b, 56) >> (i << 3)) & 255);

/// Append n bytes of packed LE qword qval to stdout.
effect(mmap) fn out_q(b: int, qval: int, n: int) -> int =
  let _q = put64(b, 56, qval) in
  iterate(out_q_step, n, b);

/// Copy byte i of memory ptr (arena[40] + i) to stdout.
effect(mmap) fn out_mem_step(b: int, i: int) -> int =
  out_ch(b, rd8(buf_u64(b, 40), i));

/// Append n bytes from memory pointer p to stdout.
effect(mmap) fn out_mem(b: int, p: int, n: int) -> int =
  n <= 0 ? b :
  (let _p = put64(b, 40, p) in
   iterate(out_mem_step, n, b));

/// Flush stdout buffer (fd=1) and reset cursor.
effect(write, mmap) fn out_flush(b: int) -> int =
  let n = buf_u64(b, 8) in
  n > 0 ? (let _w = sys_write(1, b + 147456, n) in put64(b, 8, 0)) : b;

/// Append one byte to stderr buffer (arena[212992 + cur], cursor at 16).
effect(mmap) fn err_ch(b: int, ch: int) -> int =
  let c = buf_u64(b, 16) in
  let _w = wr8(b, 212992 + c, ch) in
  put64(b, 16, c + 1);

/// Append byte i of packed LE qword at arena[56] to stderr.
effect(mmap) fn err_q_step(b: int, i: int) -> int =
  err_ch(b, (buf_u64(b, 56) >> (i << 3)) & 255);

/// Append n bytes of packed LE qword qval to stderr.
effect(mmap) fn err_q(b: int, qval: int, n: int) -> int =
  let _q = put64(b, 56, qval) in
  iterate(err_q_step, n, b);

/// Flush stderr buffer (fd=2) and reset cursor.
effect(write, mmap) fn err_flush(b: int) -> int =
  let n = buf_u64(b, 16) in
  n > 0 ? (let _w = sys_write(2, b + 212992, n) in put64(b, 16, 0)) : b;

/// Decimal digit extraction step (val at 96, pos at 104, done at 112).
effect(mmap) fn dec_step(b: int, _i: int) -> int =
  buf_u64(b, 112) != 0 ? b :
  (let v = buf_u64(b, 96) in
   let pos = buf_u64(b, 104) in
   let q = v / 10 in
   let r = v - (q * 10) in
   let _w = wr8(b, pos - 1, 48 + r) in
   let _p = put64(b, 104, pos - 1) in
   let _v = put64(b, 96, q) in
   q == 0 ? put64(b, 112, 1) : b);

/// Append non-negative integer val as ASCII base-10 to stdout.
effect(mmap) fn out_dec(b: int, val: int) -> int =
  let v = val < 0 ? 0 : val in
  let _p0 = put64(b, 96, v) in
  let _p1 = put64(b, 104, 5152) in
  let _p2 = put64(b, 112, 0) in
  let _it = iterate(dec_step, 20, b) in
  let start = buf_u64(b, 104) in
  out_mem(b, b + start, 5152 - start);

/// Append byte i from decimal scratch buffer to stderr.
effect(mmap) fn err_dec_step(b: int, i: int) -> int =
  err_ch(b, rd8(b + buf_u64(b, 40), i));

/// Append non-negative integer val as ASCII base-10 to stderr.
effect(mmap) fn err_dec(b: int, val: int) -> int =
  let v = val < 0 ? 0 : val in
  let _p0 = put64(b, 96, v) in
  let _p1 = put64(b, 104, 5152) in
  let _p2 = put64(b, 112, 0) in
  let _it = iterate(dec_step, 20, b) in
  let start = buf_u64(b, 104) in
  let _sp = put64(b, 40, start) in
  iterate(err_dec_step, 5152 - start, b);

/// Emit "CAS_ERR code=<code> msg=<tag>\n" to stderr and return code.
effect(write, mmap) fn emit_cas_err(b: int, code: int, msg_q: int, msg_n: int) -> int =
  let _ = err_q(b, 2329014415209480515, 8) in
  let _ = err_q(b, 263694085987, 5) in
  let _ = err_dec(b, code) in
  let _ = err_q(b, 263728622880, 5) in
  let _ = err_q(b, msg_q, msg_n) in
  let _ = err_ch(b, 10) in
  let _f = err_flush(b) in
  code;

/// One step of bounded C-string length scan (ptr at 40, len at 72, done at 64).
effect(mmap) fn cstr_step(b: int, i: int) -> int =
  buf_u64(b, 64) != 0 ? b :
  (rd8(buf_u64(b, 40), i) == 0 ?
    (let _l = put64(b, 72, i) in put64(b, 64, 1)) : b);

/// Compute NUL-terminated C-string length at pointer p up to maxn bytes.
effect(mmap) fn cas_cstr_len(b: int, p: int, maxn: int) -> int =
  let _p0 = put64(b, 40, p) in
  let _p1 = put64(b, 72, maxn) in
  let _p2 = put64(b, 64, 0) in
  let _it = iterate(cstr_step, maxn, b) in
  buf_u64(b, 72);

/// Copy byte i from ptr (arena[40]) to arena[arena[48] + i].
effect(mmap) fn cpy_step(b: int, i: int) -> int =
  wr8(b, buf_u64(b, 48) + i, rd8(buf_u64(b, 40), i));

/// Copy n bytes from pointer src into arena[dst_off..dst_off+n], returning dst_off+n.
effect(mmap) fn mem_cpy(b: int, src: int, dst_off: int, n: int) -> int =
  n <= 0 ? dst_off :
  (let _p0 = put64(b, 40, src) in
   let _p1 = put64(b, 48, dst_off) in
   let _it = iterate(cpy_step, n, b) in
   dst_off + n);

/// Compare byte i of ptr1 (arena[40]) vs ptr2 (arena[80]), flag neq at 64.
effect(mmap) fn eq_step(b: int, i: int) -> int =
  buf_u64(b, 64) != 0 ? b :
  (rd8(buf_u64(b, 40), i) != rd8(buf_u64(b, 80), i) ? put64(b, 64, 1) : b);

/// Return 1 if n bytes at p1 equal n bytes at p2, else 0.
effect(mmap) fn mem_eq(b: int, p1: int, p2: int, n: int) -> int =
  let _p0 = put64(b, 40, p1) in
  let _p1 = put64(b, 80, p2) in
  let _p2 = put64(b, 64, 0) in
  let _it = iterate(eq_step, n, b) in
  buf_u64(b, 64) == 0 ? 1 : 0;

/// Return 1 if ch is lowercase hex [0-9a-f], else 0.
fn is_lhex(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) || ((ch >= 97) && (ch <= 102)) ? 1 : 0;

/// One step of 64-byte lowercase hex validation (ptr at 40, bad at 64).
effect(mmap) fn sha_chk_step(b: int, i: int) -> int =
  is_lhex(rd8(buf_u64(b, 40), i)) == 0 ? put64(b, 64, 1) : b;

/// Return 1 if ptr p (len n) is a valid 64-char lowercase SHA-256 hex digest.
effect(mmap) fn is_valid_sha(b: int, p: int, n: int) -> int =
  n != 64 ? 0 :
  (let _p0 = put64(b, 40, p) in
   let _p1 = put64(b, 64, 0) in
   let _it = iterate(sha_chk_step, 64, b) in
   buf_u64(b, 64) == 0 ? 1 : 0);

/// Return 1 if ch is allowed in ref name [A-Za-z0-9._-].
fn is_ref_ch(ch: int) -> int =
  ((ch >= 48) && (ch <= 57)) ||
  ((ch >= 65) && (ch <= 90)) ||
  ((ch >= 97) && (ch <= 122)) ||
  (ch == 46) || (ch == 95) || (ch == 45) ? 1 : 0;

/// One step of ref name character check.
effect(mmap) fn ref_chk_step(b: int, i: int) -> int =
  is_ref_ch(rd8(buf_u64(b, 40), i)) == 0 ? put64(b, 64, 1) : b;

/// Return 1 if ref name at p (len n) matches ^[A-Za-z0-9._-]+$ and is not "." or "..".
effect(mmap) fn is_valid_ref(b: int, p: int, n: int) -> int =
  (n <= 0) || (n > 128) ? 0 :
  (((n == 1) && (rd8(p, 0) == 46)) ? 0 :
   (((n == 2) && (rd8(p, 0) == 46) && (rd8(p, 1) == 46)) ? 0 :
    (let _p0 = put64(b, 40, p) in
     let _p1 = put64(b, 64, 0) in
     let _it = iterate(ref_chk_step, n, b) in
     buf_u64(b, 64) == 0 ? 1 : 0)));

/// Convert 4-bit nibble 0..15 to lowercase hex ASCII byte.
fn nib_hex(v: int) -> int =
  v < 10 ? 48 + v : 87 + v;

/// 32-bit right rotate.
fn ror32(x: int, n: int) -> int =
  let u = x & 4294967295 in
  ((u >> n) | (u << (32 - n))) & 4294967295;

/// Store SHA-256 K constant at slot idx (base 1664).
effect(mmap) fn k_set(b: int, idx: int, val: int) -> int =
  put64(b, 1664 + (idx << 3), val);

/// Initialize SHA-256 round constants K[0..31].
effect(mmap) fn sha_init_k0(b: int) -> int =
  let b = k_set(b, 0, 1116352408) in let b = k_set(b, 1, 1899447441) in
  let b = k_set(b, 2, 3049323471) in let b = k_set(b, 3, 3921009573) in
  let b = k_set(b, 4, 961987163) in  let b = k_set(b, 5, 1508970993) in
  let b = k_set(b, 6, 2453635748) in let b = k_set(b, 7, 2870763221) in
  let b = k_set(b, 8, 3624381080) in let b = k_set(b, 9, 310598401) in
  let b = k_set(b, 10, 607225278) in let b = k_set(b, 11, 1426881987) in
  let b = k_set(b, 12, 1925078388) in let b = k_set(b, 13, 2162078206) in
  let b = k_set(b, 14, 2614888103) in let b = k_set(b, 15, 3248222580) in
  let b = k_set(b, 16, 3835390401) in let b = k_set(b, 17, 4022224774) in
  let b = k_set(b, 18, 264347078) in let b = k_set(b, 19, 604807628) in
  let b = k_set(b, 20, 770255983) in let b = k_set(b, 21, 1249150122) in
  let b = k_set(b, 22, 1555081692) in let b = k_set(b, 23, 1996064986) in
  let b = k_set(b, 24, 2554220882) in let b = k_set(b, 25, 2821834349) in
  let b = k_set(b, 26, 2952996808) in let b = k_set(b, 27, 3210313671) in
  let b = k_set(b, 28, 3336571891) in let b = k_set(b, 29, 3584528711) in
  let b = k_set(b, 30, 113926993) in let b = k_set(b, 31, 338241895) in
  b;

/// Initialize SHA-256 round constants K[32..63].
effect(mmap) fn sha_init_k1(b: int) -> int =
  let b = k_set(b, 32, 666307205) in let b = k_set(b, 33, 773529912) in
  let b = k_set(b, 34, 1294757372) in let b = k_set(b, 35, 1396182291) in
  let b = k_set(b, 36, 1695183700) in let b = k_set(b, 37, 1986661051) in
  let b = k_set(b, 38, 2177026350) in let b = k_set(b, 39, 2456956037) in
  let b = k_set(b, 40, 2730485921) in let b = k_set(b, 41, 2820302411) in
  let b = k_set(b, 42, 3259730800) in let b = k_set(b, 43, 3345764771) in
  let b = k_set(b, 44, 3516065817) in let b = k_set(b, 45, 3600352804) in
  let b = k_set(b, 46, 4094571909) in let b = k_set(b, 47, 275423344) in
  let b = k_set(b, 48, 430227734) in let b = k_set(b, 49, 506948616) in
  let b = k_set(b, 50, 659060556) in let b = k_set(b, 51, 883997877) in
  let b = k_set(b, 52, 958139571) in let b = k_set(b, 53, 1322822218) in
  let b = k_set(b, 54, 1537002063) in let b = k_set(b, 55, 1747873779) in
  let b = k_set(b, 56, 1955562222) in let b = k_set(b, 57, 2024104815) in
  let b = k_set(b, 58, 2227730452) in let b = k_set(b, 59, 2361852424) in
  let b = k_set(b, 60, 2428436474) in let b = k_set(b, 61, 2756734187) in
  let b = k_set(b, 62, 3204031479) in let b = k_set(b, 63, 3329325298) in
  b;

/// Reset SHA-256 initial state H[0..7], byte count, and block index.
effect(mmap) fn sha_reset(b: int) -> int =
  let b = put64(b, 1024, 1779033703) in
  let b = put64(b, 1032, 3144134277) in
  let b = put64(b, 1040, 1013904242) in
  let b = put64(b, 1048, 2773480762) in
  let b = put64(b, 1056, 1359893119) in
  let b = put64(b, 1064, 2600822924) in
  let b = put64(b, 1072, 528734635) in
  let b = put64(b, 1080, 1541459225) in
  let b = put64(b, 24, 0) in
  put64(b, 32, 0);

/// Load big-endian u32 word i from SHA block buffer (arena[2176]) into W[i] (arena[1152]).
effect(mmap) fn sha_wload_step(b: int, i: int) -> int =
  let o = 2176 + (i << 2) in
  let w = (rd8(b, o) << 24) | (rd8(b, o + 1) << 16) | (rd8(b, o + 2) << 8) | rd8(b, o + 3) in
  put64(b, 1152 + (i << 3), w);

/// Expand SHA-256 schedule word W[16 + k].
effect(mmap) fn sha_wexp_step(b: int, k: int) -> int =
  let i = k + 16 in
  let w15 = buf_u64(b, 1152 + ((i - 15) << 3)) in
  let w2 = buf_u64(b, 1152 + ((i - 2) << 3)) in
  let w16 = buf_u64(b, 1152 + ((i - 16) << 3)) in
  let w7 = buf_u64(b, 1152 + ((i - 7) << 3)) in
  let s0 = ror32(w15, 7) ^ ror32(w15, 18) ^ ((w15 & 4294967295) >> 3) in
  let s1 = ror32(w2, 17) ^ ror32(w2, 19) ^ ((w2 & 4294967295) >> 10) in
  put64(b, 1152 + (i << 3), (w16 + s0 + w7 + s1) & 4294967295);

/// Perform one SHA-256 compression round i (working vars at arena[1088..1144]).
effect(mmap) fn sha_rnd_step(b: int, i: int) -> int =
  let va = buf_u64(b, 1088) in
  let vb = buf_u64(b, 1096) in
  let vc = buf_u64(b, 1104) in
  let vd = buf_u64(b, 1112) in
  let ve = buf_u64(b, 1120) in
  let vf = buf_u64(b, 1128) in
  let vg = buf_u64(b, 1136) in
  let vh = buf_u64(b, 1144) in
  let big_s1 = ror32(ve, 6) ^ ror32(ve, 11) ^ ror32(ve, 25) in
  let ch = (ve & vf) ^ (((ve ^ 4294967295) & 4294967295) & vg) in
  let t1 = (vh + big_s1 + ch + buf_u64(b, 1664 + (i << 3)) + buf_u64(b, 1152 + (i << 3))) & 4294967295 in
  let big_s0 = ror32(va, 2) ^ ror32(va, 13) ^ ror32(va, 22) in
  let maj = (va & vb) ^ (va & vc) ^ (vb & vc) in
  let t2 = (big_s0 + maj) & 4294967295 in
  let _h = put64(b, 1144, vg) in
  let _g = put64(b, 1136, vf) in
  let _f = put64(b, 1128, ve) in
  let _e = put64(b, 1120, (vd + t1) & 4294967295) in
  let _d = put64(b, 1112, vc) in
  let _c = put64(b, 1104, vb) in
  let _b = put64(b, 1096, va) in
  put64(b, 1088, (t1 + t2) & 4294967295);

/// Compress the 64-byte block in arena[2176..2239] into H[0..7].
effect(mmap) fn sha_compress(b: int) -> int =
  let b = iterate(sha_wload_step, 16, b) in
  let b = iterate(sha_wexp_step, 48, b) in
  let b = put64(b, 1088, buf_u64(b, 1024)) in
  let b = put64(b, 1096, buf_u64(b, 1032)) in
  let b = put64(b, 1104, buf_u64(b, 1040)) in
  let b = put64(b, 1112, buf_u64(b, 1048)) in
  let b = put64(b, 1120, buf_u64(b, 1056)) in
  let b = put64(b, 1128, buf_u64(b, 1064)) in
  let b = put64(b, 1136, buf_u64(b, 1072)) in
  let b = put64(b, 1144, buf_u64(b, 1080)) in
  let b = iterate(sha_rnd_step, 64, b) in
  let b = put64(b, 1024, (buf_u64(b, 1024) + buf_u64(b, 1088)) & 4294967295) in
  let b = put64(b, 1032, (buf_u64(b, 1032) + buf_u64(b, 1096)) & 4294967295) in
  let b = put64(b, 1040, (buf_u64(b, 1040) + buf_u64(b, 1104)) & 4294967295) in
  let b = put64(b, 1048, (buf_u64(b, 1048) + buf_u64(b, 1112)) & 4294967295) in
  let b = put64(b, 1056, (buf_u64(b, 1056) + buf_u64(b, 1120)) & 4294967295) in
  let b = put64(b, 1064, (buf_u64(b, 1064) + buf_u64(b, 1128)) & 4294967295) in
  let b = put64(b, 1072, (buf_u64(b, 1072) + buf_u64(b, 1136)) & 4294967295) in
  put64(b, 1080, (buf_u64(b, 1080) + buf_u64(b, 1144)) & 4294967295);

/// Feed one byte into SHA-256 streaming state.
effect(mmap) fn sha_feed_byte(b: int, ch: int) -> int =
  let pos = buf_u64(b, 32) in
  let _w = wr8(b, 2176 + pos, ch) in
  let _l = put64(b, 24, buf_u64(b, 24) + 1) in
  let npos = pos + 1 in
  npos == 64 ?
    (let _p = put64(b, 32, 0) in sha_compress(b)) :
    put64(b, 32, npos);

/// Feed byte i from pointer (arena[40] + i) into SHA-256.
effect(mmap) fn sha_feed_step(b: int, i: int) -> int =
  sha_feed_byte(b, rd8(buf_u64(b, 40), i));

/// Feed n bytes from memory pointer p into SHA-256.
effect(mmap) fn sha_update(b: int, p: int, n: int) -> int =
  n <= 0 ? b :
  (let _p = put64(b, 40, p) in
   iterate(sha_feed_step, n, b));

/// Feed one zero padding byte into SHA-256 block buffer (done flag at arena[64]).
effect(mmap) fn sha_pad_zero(b: int, _i: int) -> int =
  buf_u64(b, 64) != 0 ? b :
  (let pos = buf_u64(b, 32) in
   pos == 56 ? put64(b, 64, 1) :
   (let _w = wr8(b, 2176 + pos, 0) in
    let npos = pos + 1 in
    npos == 64 ? (let _p = put64(b, 32, 0) in sha_compress(b)) : put64(b, 32, npos)));

/// Format H[i] as 8 lowercase hex bytes into arena[2240 + i*8].
effect(mmap) fn sha_hex_word(b: int, i: int) -> int =
  let w = buf_u64(b, 1024 + (i << 3)) & 4294967295 in
  let o = 2240 + (i << 3) in
  let _0 = wr8(b, o, nib_hex((w >> 28) & 15)) in
  let _1 = wr8(b, o + 1, nib_hex((w >> 24) & 15)) in
  let _2 = wr8(b, o + 2, nib_hex((w >> 20) & 15)) in
  let _3 = wr8(b, o + 3, nib_hex((w >> 16) & 15)) in
  let _4 = wr8(b, o + 4, nib_hex((w >> 12) & 15)) in
  let _5 = wr8(b, o + 5, nib_hex((w >> 8) & 15)) in
  let _6 = wr8(b, o + 6, nib_hex((w >> 4) & 15)) in
  wr8(b, o + 7, nib_hex(w & 15));

/// Finalize SHA-256 digest and write 64-byte lowercase hex to arena[2240..2303].
effect(mmap) fn sha_final(b: int) -> int =
  let bit_len = buf_u64(b, 24) << 3 in
  let pos = buf_u64(b, 32) in
  let _w = wr8(b, 2176 + pos, 128) in
  let npos = pos + 1 in
  let b = npos == 64 ? (let _p = put64(b, 32, 0) in sha_compress(b)) : put64(b, 32, npos) in
  let b = put64(b, 64, 0) in
  let b = iterate(sha_pad_zero, 65, b) in
  let _b0 = wr8(b, 2232, (bit_len >> 56) & 255) in
  let _b1 = wr8(b, 2233, (bit_len >> 48) & 255) in
  let _b2 = wr8(b, 2234, (bit_len >> 40) & 255) in
  let _b3 = wr8(b, 2235, (bit_len >> 32) & 255) in
  let _b4 = wr8(b, 2236, (bit_len >> 24) & 255) in
  let _b5 = wr8(b, 2237, (bit_len >> 16) & 255) in
  let _b6 = wr8(b, 2238, (bit_len >> 8) & 255) in
  let _b7 = wr8(b, 2239, bit_len & 255) in
  let b = sha_compress(b) in
  iterate(sha_hex_word, 8, b);

/// Ensure prefix dir at arena[dst_off] by creating intermediate '/' directories.
effect(mkdir, mmap) fn mkdir_p_step(b: int, i: int) -> int =
  let off = buf_u64(b, 48) in
  let n = buf_u64(b, 72) in
  (i <= 0) || (i > n) ? b :
  (let is_sep = (i == n) || (rd8(b, off + i) == 47) ? 1 : 0 in
   is_sep == 0 ? b :
   (let old = rd8(b, off + i) in
    let _z = wr8(b, off + i, 0) in
    let _m = sys_mkdir(b + off, 493) in
    wr8(b, off + i, old)));

/// Create directory path at arena[off..off+n] (mkdir -p semantics).
effect(mkdir, mmap) fn mkdir_p(b: int, off: int, n: int) -> int =
  let _o = put64(b, 48, off) in
  let _n = put64(b, 72, n) in
  let _it = iterate(mkdir_p_step, n + 1, b) in
  b;

/// Append byte i of packed LE qword qval (arena[56]) at arena[arena[48]+i].
effect(mmap) fn em_q_step(b: int, i: int) -> int =
  wr8(b, buf_u64(b, 48) + i, (buf_u64(b, 56) >> (i << 3)) & 255);

/// Append n bytes of packed LE qword qval at arena[off], return off+n.
effect(mmap) fn em_q(b: int, off: int, qval: int, n: int) -> int =
  let _o = put64(b, 48, off) in
  let _q = put64(b, 56, qval) in
  let _it = iterate(em_q_step, n, b) in
  off + n;

/// Build "<store>/objects" into arena[dst_off], return len (NUL-terminated).
effect(mmap) fn build_objects_dir(b: int, sp: int, slen: int, dst_off: int) -> int =
  let o = mem_cpy(b, sp, dst_off, slen) in
  let o = em_q(b, o, 8319383698887831343, 8) in
  let _z = wr8(b, o, 0) in
  o - dst_off;

/// Build "<store>/refs" into arena[dst_off], return len (NUL-terminated).
effect(mmap) fn build_refs_dir(b: int, sp: int, slen: int, dst_off: int) -> int =
  let o = mem_cpy(b, sp, dst_off, slen) in
  let o = em_q(b, o, 495639163439, 5) in
  let _z = wr8(b, o, 0) in
  o - dst_off;

/// Build "<store>/tmp" into arena[dst_off], return len (NUL-terminated).
effect(mmap) fn build_tmp_dir(b: int, sp: int, slen: int, dst_off: int) -> int =
  let o = mem_cpy(b, sp, dst_off, slen) in
  let o = em_q(b, o, 1886221359, 4) in
  let _z = wr8(b, o, 0) in
  o - dst_off;

/// Build "<store>/objects/<hh>/<sha256>" into arena[dst_off], return len (NUL-terminated).
effect(mmap) fn build_obj_path(b: int, sp: int, slen: int, shap: int, dst_off: int) -> int =
  let o = mem_cpy(b, sp, dst_off, slen) in
  let o = em_q(b, o, 8319383698887831343, 8) in
  let o = em_q(b, o, 47, 1) in
  let o = em1(b, o, rd8(shap, 0)) in
  let o = em1(b, o, rd8(shap, 1)) in
  let o = em1(b, o, 47) in
  let o = mem_cpy(b, shap, o, 64) in
  let _z = wr8(b, o, 0) in
  o - dst_off;

/// Build "<store>/refs/<name>.ref" into arena[3584], return len (NUL-terminated).
effect(mmap) fn build_ref_path(b: int, sp: int, slen: int, rp: int, rlen: int) -> int =
  let o = mem_cpy(b, sp, 3584, slen) in
  let o = em_q(b, o, 52172685668911, 6) in
  let o = mem_cpy(b, rp, o, rlen) in
  let o = em_q(b, o, 1717924398, 4) in
  let _z = wr8(b, o, 0) in
  o - 3584;

/// Build "<store>/tmp/obj.<pid>.<cnt>" into arena[dst_off], return len (NUL-terminated).
effect(getpid, mmap) fn build_tmp_path(b: int, sp: int, slen: int, dst_off: int) -> int =
  let cnt = buf_u64(b, 448) in
  let _c = put64(b, 448, cnt + 1) in
  let pid = sys_getpid() in
  let o = mem_cpy(b, sp, dst_off, slen) in
  let o = em_q(b, o, 7665811765278372911, 8) in
  let o = em_q(b, o, 46, 1) in
  let _p0 = put64(b, 96, pid) in
  let _p1 = put64(b, 104, 5152) in
  let _p2 = put64(b, 112, 0) in
  let _it1 = iterate(dec_step, 20, b) in
  let st1 = buf_u64(b, 104) in
  let o = mem_cpy(b, b + st1, o, 5152 - st1) in
  let o = em1(b, o, 46) in
  let _p3 = put64(b, 96, cnt) in
  let _p4 = put64(b, 104, 5152) in
  let _p5 = put64(b, 112, 0) in
  let _it2 = iterate(dec_step, 20, b) in
  let st2 = buf_u64(b, 104) in
  let o = mem_cpy(b, b + st2, o, 5152 - st2) in
  let _z = wr8(b, o, 0) in
  o - dst_off;

/// Ensure <store>/objects, <store>/refs, <store>/tmp exist.
effect(mkdir, mmap) fn ensure_store_dirs(b: int, sp: int, slen: int) -> int =
  let l1 = build_objects_dir(b, sp, slen, 3072) in
  let _m1 = mkdir_p(b, 3072, l1) in
  let l2 = build_refs_dir(b, sp, slen, 3072) in
  let _m2 = mkdir_p(b, 3072, l2) in
  let l3 = build_tmp_dir(b, sp, slen, 3072) in
  let _m3 = mkdir_p(b, 3072, l3) in
  0;

/// Find last '/' in path at arena[40] (len n).
effect(mmap) fn rfind_slash_step(b: int, i: int) -> int =
  rd8(buf_u64(b, 40), i) == 47 ? put64(b, 72, i) : b;

/// Ensure parent directory of NUL-terminated path at p (len n) exists.
effect(mkdir, mmap) fn ensure_parent_dir(b: int, p: int, n: int) -> int =
  let _p0 = put64(b, 40, p) in
  let _p1 = put64(b, 72, 0 - 1) in
  let _it = iterate(rfind_slash_step, n, b) in
  let idx = buf_u64(b, 72) in
  idx <= 0 ? 0 :
  (let _c = mem_cpy(b, p, 4608, idx) in
   let _z = wr8(b, 4608 + idx, 0) in
   let _m = mkdir_p(b, 4608, idx) in
   0);

/// Streaming read+hash(+optional write) chunk step (src_fd=480, tmp_fd=488, done=496, err=504).
effect(read, write, mmap) fn stream_chunk_step(b: int, _i: int) -> int =
  (buf_u64(b, 496) != 0) || (buf_u64(b, 504) != 0) ? b :
  (let rfd = buf_u64(b, 480) in
   let n = sys_read(rfd, b + 81920, 65536) in
   n < 0 ? put64(b, 504, 1) :
   (n == 0 ? put64(b, 496, 1) :
    (let _sh = sha_update(b, b + 81920, n) in
     let wfd = buf_u64(b, 488) in
     wfd >= 0 ?
       (let wn = sys_write(wfd, b + 81920, n) in
        wn != n ? put64(b, 504, 1) : b) : b)));

/// Return 1 if st_mode (arena[2560+24]) is regular file (S_IFREG=32768).
effect(mmap) fn stat_is_reg(b: int) -> int =
  (rd32(b, 2560 + 24) & 61440) == 32768 ? 1 : 0;

/// Return permission bits (07777) from stat buffer at arena[2560].
effect(mmap) fn stat_mode(b: int) -> int =
  rd32(b, 2560 + 24) & 4095;

/// Return st_size (i64) from stat buffer at arena[2560].
effect(mmap) fn stat_size(b: int) -> int =
  buf_u64(b, 2560 + 48);

/// Return st_blocks (i64) from stat buffer at arena[2560].
effect(mmap) fn stat_blocks(b: int) -> int =
  buf_u64(b, 2560 + 64);

/// Verify CAS object integrity at obj_path (arena[3072]) against expected SHA-256 (shap).
/// Returns 0 on success (mode->408, size->416, blocks->424), 42 tamper, 43 safety.
effect(openat, fstat, read, close, write, mmap) fn verify_object_at(b: int, shap: int) -> int =
  let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
  fd < 0 ? 43 :
  (let st_rc = sys_fstat(fd, b + 2560) in
   st_rc != 0 ? (let _c = sys_close(fd) in 43) :
   (stat_is_reg(b) == 0 ? (let _c = sys_close(fd) in 43) :
    (let mode = stat_mode(b) in
     (mode != 292) && (mode != 365) ? (let _c = sys_close(fd) in 42) :
     (let sz = stat_size(b) in
      let blk = stat_blocks(b) in
      let _r = sha_reset(b) in
      let _p0 = put64(b, 480, fd) in
      let _p1 = put64(b, 488, 0 - 1) in
      let _p2 = put64(b, 496, 0) in
      let _p3 = put64(b, 504, 0) in
      let _it = iterate(stream_chunk_step, 4096, b) in
      let _c = sys_close(fd) in
      buf_u64(b, 504) != 0 ? 42 :
      (let _f = sha_final(b) in
       mem_eq(b, b + 2240, shap, 64) == 0 ? 42 :
       (let _m = put64(b, 408, mode) in
        let _s = put64(b, 416, sz) in
        let _bl = put64(b, 424, blk) in
        0))))));

/// Emit JSON for verify command.
effect(write, mmap) fn emit_verify_json(b: int, shap: int, path_off: int, path_len: int) -> int =
  let mode = buf_u64(b, 408) in
  let _ = out_q(b, 9681631248720507, 7) in
  let _ = out_q(b, 8762, 2) in
  let _ = mode == 365 ? out_q(b, 228525961008, 5) : out_q(b, 224214150960, 5) in
  let _ = out_q(b, 2479359556709395490, 8) in
  let _ = out_q(b, 8762, 2) in
  let _ = out_mem(b, b + path_off, path_len) in
  let _ = out_q(b, 3833233334081825826, 8) in
  let _ = out_q(b, 574235190, 4) in
  let _ = out_mem(b, shap, 64) in
  let _ = out_q(b, 2478521763259100194, 8) in
  let _ = out_q(b, 58, 1) in
  let _ = out_dec(b, buf_u64(b, 416)) in
  let _ = out_q(b, 2685, 2) in
  let _f = out_flush(b) in
  0;

/// Execute verify subcommand.
effect(openat, fstat, read, close, write, mmap) fn cmd_verify(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let shap = buf_u64(b, 320) in
  let shalen = buf_u64(b, 328) in
  is_valid_sha(b, shap, shalen) == 0 ? emit_cas_err(b, 43, 27417917471875426, 7) :
  (let plen = build_obj_path(b, sp, slen, shap, 3072) in
   let rc = verify_object_at(b, shap) in
   rc != 0 ? emit_cas_err(b, rc, 29944578012635490, 7) :
   emit_verify_json(b, shap, 3072, plen));

/// Emit JSON for put command.
effect(write, mmap) fn emit_put_json(b: int, path_off: int, path_len: int) -> int =
  let dedup = buf_u64(b, 248) in
  let _ = out_q(b, 31654271449834107, 7) in
  let _ = out_q(b, 2478217245485132140, 8) in
  let _ = out_q(b, 58, 1) in
  let _ = dedup != 0 ? out_q(b, 1702195828, 4) : out_q(b, 435728179558, 5) in
  let _ = out_q(b, 4189022085448540716, 8) in
  let _ = out_dec(b, buf_u64(b, 264)) in
  let _ = out_q(b, 8386658438686384684, 8) in
  let _ = out_q(b, 2466321577963253855, 8) in
  let _ = out_mem(b, b + path_off, path_len) in
  let _ = out_q(b, 3833233334081825826, 8) in
  let _ = out_q(b, 574235190, 4) in
  let _ = out_mem(b, b + 2240, 64) in
  let _ = out_q(b, 2478521763259100194, 8) in
  let _ = out_q(b, 58, 1) in
  let _ = out_dec(b, buf_u64(b, 256)) in
  let _ = out_q(b, 2685, 2) in
  let _f = out_flush(b) in
  0;

/// Execute put subcommand (store file into immutable CAS).
effect(openat, fstat, read, write, fsync, mkdir, rename, unlink, close, getpid, mmap)
fn cmd_put(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let fp = buf_u64(b, 304) in
  let flen = buf_u64(b, 312) in
  let exec_f = buf_u64(b, 240) in
  let mode = exec_f != 0 ? 365 : 292 in
  let _es = ensure_store_dirs(b, sp, slen) in
  let _fc = mem_cpy(b, fp, 3584, flen) in
  let _fz = wr8(b, 3584 + flen, 0) in
  let rfd = sys_openat(0 - 100, b + 3584, 131072, 0) in
  rfd < 0 ? emit_cas_err(b, 43, 7165916810811109487, 8) :
  (let st_rc = sys_fstat(rfd, b + 2560) in
   st_rc != 0 ? (let _c = sys_close(rfd) in emit_cas_err(b, 43, 499851228006, 5)) :
   (stat_is_reg(b) == 0 ? (let _c = sys_close(rfd) in emit_cas_err(b, 43, 29103464503340910, 7)) :
    (let sz = stat_size(b) in
     let _tlen = build_tmp_path(b, sp, slen, 4096) in
     let wfd = sys_openat(0 - 100, b + 4096, 131265, mode) in
     wfd < 0 ? (let _c = sys_close(rfd) in emit_cas_err(b, 43, 8101259257932247151, 8)) :
     (let _r = sha_reset(b) in
      let _p0 = put64(b, 480, rfd) in
      let _p1 = put64(b, 488, wfd) in
      let _p2 = put64(b, 496, 0) in
      let _p3 = put64(b, 504, 0) in
      let _it = iterate(stream_chunk_step, 4096, b) in
      let _fs = sys_fsync(wfd) in
      let _cw = sys_close(wfd) in
      let _cr = sys_close(rfd) in
      buf_u64(b, 504) != 0 ?
        (let _u = sys_unlink(b + 4096) in emit_cas_err(b, 43, 125835652591465, 6)) :
      (let _f = sha_final(b) in
       let olen = build_obj_path(b, sp, slen, b + 2240, 3072) in
       let _ep = ensure_parent_dir(b, b + 3072, olen) in
       let vrc = verify_object_at(b, b + 2240) in
       let dedup = vrc == 0 ? 1 : 0 in
       let _mv = dedup != 0 ? sys_unlink(b + 4096) : sys_rename(b + 4096, b + 3072) in
       let _d = put64(b, 248, dedup) in
       let _sz = put64(b, 256, sz) in
       let _md = put64(b, 264, dedup != 0 ? buf_u64(b, 408) : mode) in
       emit_put_json(b, 3072, olen))))));

/// Emit JSON for materialize command (copy_nofollow fallback).
effect(write, mmap) fn emit_mat_json(b: int, shap: int, dp_off: int, dp_len: int) -> int =
  let _ = out_q(b, 31630151148380795, 7) in
  let _ = out_q(b, 37633080718433, 6) in
  let _ = out_mem(b, b + dp_off, dp_len) in
  let _ = out_q(b, 7021802829465660450, 8) in
  let _ = out_q(b, 2482445894426583647, 8) in
  let _ = out_q(b, 58, 1) in
  let _ = out_dec(b, buf_u64(b, 424)) in
  let _ = out_q(b, 7237117975334822444, 8) in
  let _ = out_q(b, 6879653529492011554, 8) in
  let _ = out_q(b, 8606216625909559150, 8) in
  let _ = out_q(b, 2478497599672429602, 8) in
  let _ = out_q(b, 58, 1) in
  let _ = out_dec(b, buf_u64(b, 408)) in
  let _ = out_q(b, 7592899017230721580, 8) in
  let _ = out_q(b, 7018360988707876718, 8) in
  let _ = out_q(b, 7018986609867846508, 8) in
  let _ = out_q(b, 37633077425458, 6) in
  let _ = out_mem(b, shap, 64) in
  let _ = out_q(b, 687394, 3) in
  let _f = out_flush(b) in
  0;

/// Execute materialize subcommand using verified O_NOFOLLOW copy + atomic rename.
effect(openat, fstat, read, write, fsync, mkdir, rename, unlink, close, getpid, mmap)
fn cmd_materialize(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let shap = buf_u64(b, 320) in
  let shalen = buf_u64(b, 328) in
  let dp = buf_u64(b, 336) in
  let dlen = buf_u64(b, 344) in
  is_valid_sha(b, shap, shalen) == 0 ? emit_cas_err(b, 43, 27417917471875426, 7) :
  (let _olen = build_obj_path(b, sp, slen, shap, 3072) in
   let vrc = verify_object_at(b, shap) in
   vrc != 0 ? emit_cas_err(b, vrc, 29944578012635490, 7) :
   (let mode = buf_u64(b, 408) in
    let _dc = mem_cpy(b, dp, 3584, dlen) in
    let _dz = wr8(b, 3584 + dlen, 0) in
    let _ep = ensure_parent_dir(b, b + 3584, dlen) in
    let _tc = mem_cpy(b, dp, 4096, dlen) in
    let _ts = em_q(b, 4096 + dlen, 1886221358, 4) in
    let _tz = wr8(b, 4096 + dlen + 4, 0) in
    let rfd = sys_openat(0 - 100, b + 3072, 131072, 0) in
    rfd < 0 ? emit_cas_err(b, 43, 7665811971402723439, 8) :
    (let wfd = sys_openat(0 - 100, b + 4096, 131649, mode) in
     wfd < 0 ? (let _c = sys_close(rfd) in emit_cas_err(b, 43, 8391160891758178415, 8)) :
     (let _r = sha_reset(b) in
      let _p0 = put64(b, 480, rfd) in
      let _p1 = put64(b, 488, wfd) in
      let _p2 = put64(b, 496, 0) in
      let _p3 = put64(b, 504, 0) in
      let _it = iterate(stream_chunk_step, 4096, b) in
      let _fs = sys_fsync(wfd) in
      let _cw = sys_close(wfd) in
      let _cr = sys_close(rfd) in
      buf_u64(b, 504) != 0 ?
        (let _u = sys_unlink(b + 4096) in emit_cas_err(b, 43, 125835652591465, 6)) :
      (let _f = sha_final(b) in
       mem_eq(b, b + 2240, shap, 64) == 0 ?
         (let _u = sys_unlink(b + 4096) in emit_cas_err(b, 42, 125780003479924, 6)) :
       (let _mv = sys_rename(b + 4096, b + 3584) in
        emit_mat_json(b, shap, 3584, dlen)))))));

/// Find '=' index in entry string (ptr at 40, idx at 72, done at 64).
effect(mmap) fn find_eq_step(b: int, i: int) -> int =
  buf_u64(b, 64) != 0 ? b :
  (rd8(buf_u64(b, 40), i) == 61 ?
    (let _l = put64(b, 72, i) in put64(b, 64, 1)) : b);

/// Execute pin subcommand (single --entry logical=sha256).
effect(openat, write, fsync, mkdir, rename, unlink, close, getpid, clock_gettime, mmap)
fn cmd_pin(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let rp = buf_u64(b, 352) in
  let rlen = buf_u64(b, 360) in
  let ep = buf_u64(b, 368) in
  let elen = buf_u64(b, 376) in
  is_valid_ref(b, rp, rlen) == 0 ? emit_cas_err(b, 43, 28821989525578082, 7) :
  (let _p0 = put64(b, 40, ep) in
   let _p1 = put64(b, 72, 0 - 1) in
   let _p2 = put64(b, 64, 0) in
   let _it = iterate(find_eq_step, elen, b) in
   let eqi = buf_u64(b, 72) in
   eqi <= 0 ? emit_cas_err(b, 43, 32772478969602402, 7) :
   (let shap = ep + eqi + 1 in
    let shalen = elen - eqi - 1 in
    is_valid_sha(b, shap, shalen) == 0 ? emit_cas_err(b, 43, 27417917471875426, 7) :
    (let _es = ensure_store_dirs(b, sp, slen) in
     let rplen = build_ref_path(b, sp, slen, rp, rlen) in
     let _ts = sys_clock_gettime(0, b + 8192) in
     let now = buf_u64(b, 8192) in
     let _c0 = put64(b, 8, 0) in
  let _ = out_q(b, 29680716948513403, 7) in
  let _ = out_q(b, 37912651658085, 6) in
     let _ = out_mem(b, ep, eqi) in
  let _ = out_q(b, 2243106, 3) in
     let _ = out_mem(b, shap, 64) in
  let _ = out_q(b, 30787898109099298, 7) in
  let _ = out_q(b, 574235237, 4) in
     let _ = out_mem(b, rp, rlen) in
  let _ = out_q(b, 7882821499124591650, 8) in
  let _ = out_q(b, 7146776545476616801, 8) in
  let _ = out_q(b, 8515856531297563489, 8) in
  let _ = out_q(b, 7017857767736877617, 8) in
  let _ = out_q(b, 4189038564969047412, 8) in
     let _ = out_dec(b, now) in
  let _ = out_q(b, 2685, 2) in
     let _tlen = build_tmp_path(b, sp, slen, 4096) in
     let wfd = sys_openat(0 - 100, b + 4096, 131265, 420) in
     wfd < 0 ? (let _r = put64(b, 8, 0) in emit_cas_err(b, 43, 8101259257932247151, 8)) :
     (let mlen = buf_u64(b, 8) in
      let _w = sys_write(wfd, b + 147456, mlen) in
      let _fs = sys_fsync(wfd) in
      let _cw = sys_close(wfd) in
      let _mv = sys_rename(b + 4096, b + 3584) in
      let _r = put64(b, 8, 0) in
  let _ = out_q(b, 29680716948513403, 7) in
  let _ = out_q(b, 8080069271396447077, 8) in
  let _ = out_q(b, 37633080718433, 6) in
      let _ = out_mem(b, b + 3584, rplen) in
  let _ = out_q(b, 4189023189300554786, 8) in
  let _ = out_q(b, 34, 1) in
      let _ = out_mem(b, rp, rlen) in
  let _ = out_q(b, 687394, 3) in
      let _fl = out_flush(b) in
      0))));

/// Execute unpin subcommand.
effect(unlink, write, mmap) fn cmd_unpin(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let rp = buf_u64(b, 352) in
  let rlen = buf_u64(b, 360) in
  is_valid_ref(b, rp, rlen) == 0 ? emit_cas_err(b, 43, 28821989525578082, 7) :
  (let _rplen = build_ref_path(b, sp, slen, rp, rlen) in
   let urc = sys_unlink(b + 3584) in
   let rem = urc == 0 ? 1 : 0 in
  let _ = out_q(b, 16363371833205371, 7) in
  let _ = out_q(b, 34, 1) in
   let _ = out_mem(b, rp, rlen) in
  let _ = out_q(b, 8534160101364345890, 8) in
  let _ = out_q(b, 975332453, 4) in
   let _ = rem != 0 ? out_q(b, 1702195828, 4) : out_q(b, 435728179558, 5) in
  let _ = out_q(b, 2685, 2) in
   let _fl = out_flush(b) in
   0);

/// Add a 64-byte SHA-256 key at p into GC reachable table (arena[294912]).
effect(mmap) fn gc_reach_add(b: int, p: int) -> int =
  let cnt = buf_u64(b, 160) in
  cnt >= 4096 ? b :
  (let _c = mem_cpy(b, p, 294912 + (cnt << 6), 64) in
   put64(b, 160, cnt + 1));

/// Search GC reachable table for 64-byte SHA-256 key at arena[512] (found flag at 520).
effect(mmap) fn gc_reach_has_step(b: int, i: int) -> int =
  buf_u64(b, 520) != 0 ? b :
  (mem_eq(b, b + 294912 + (i << 6), buf_u64(b, 512), 64) != 0 ? put64(b, 520, 1) : b);

/// Return 1 if 64-byte key at p is in GC reachable table.
effect(mmap) fn gc_reach_has(b: int, p: int) -> int =
  let cnt = buf_u64(b, 160) in
  cnt == 0 ? 0 :
  (let _p0 = put64(b, 512, p) in
   let _p1 = put64(b, 520, 0) in
   let _it = iterate(gc_reach_has_step, cnt, b) in
   buf_u64(b, 520));

/// Scan ref manifest bytes at arena[229376..229376+mlen] for quoted 64-hex SHA-256 tokens.
effect(mmap) fn gc_scan_ref_step(b: int, i: int) -> int =
  let mlen = buf_u64(b, 72) in
  (i <= 0) || ((i + 64) >= mlen) ? b :
  (let p = b + 229376 + i in
   (rd8(b, 229376 + i - 1) == 34) && (rd8(b, 229376 + i + 64) == 34) && (is_valid_sha(b, p, 64) != 0) ?
     gc_reach_add(b, p) : b);

/// Parse one .ref dirent during GC phase 1 (fail-closed: bad/corrupt ref -> gc_err=44).
effect(openat, fstat, read, close, write, mmap) fn gc_ref_dirent_step(b: int, _i: int) -> int =
  let pos = buf_u64(b, 128) in
  let nread = buf_u64(b, 136) in
  (pos >= nread) || (buf_u64(b, 208) != 0) ? b :
  (let rec = b + 16384 + pos in
   let reclen = rd16(rec, 16) in
   reclen <= 19 ? put64(b, 128, nread) :
   (let np = rec + 19 in
    let nlen = cas_cstr_len(b, np, reclen - 19) in
    let is_ref = (nlen > 4) && (rd32(np, nlen - 4) == 1717924398) ? 1 : 0 in
    let _do = is_ref == 0 ? b :
      (let sp = buf_u64(b, 288) in
       let slen = buf_u64(b, 296) in
       let o = mem_cpy(b, sp, 3584, slen) in
  let o = em_q(b, o, 52172685668911, 6) in
       let o = mem_cpy(b, np, o, nlen) in
       let _z = wr8(b, o, 0) in
       let fd = sys_openat(0 - 100, b + 3584, 131072, 0) in
       fd < 0 ? put64(b, 208, 44) :
       (let rn = sys_read(fd, b + 229376, 65536) in
        let _cl = sys_close(fd) in
        rn <= 0 ? put64(b, 208, 44) :
        (let is_json = (rd8(b, 229376) == 123) ? 1 : 0 in
         is_json == 0 ? put64(b, 208, 44) :
         (let prev_r = buf_u64(b, 160) in
          let _lr = put64(b, 152, buf_u64(b, 152) + 1) in
          let _ml = put64(b, 72, rn) in
          let _sc = iterate(gc_scan_ref_step, rn, b) in
          buf_u64(b, 160) == prev_r ? put64(b, 208, 44) : b)))) in
    put64(b, 128, pos + reclen)));

/// Walk one object shard directory during GC phase 2.
effect(openat, fstat, read, getdents64, unlink, unlinkat, close, write, mmap)
fn gc_obj_dirent_step(b: int, _i: int) -> int =
  let pos = buf_u64(b, 128) in
  let nread = buf_u64(b, 136) in
  pos >= nread ? b :
  (let rec = b + 49152 + pos in
   let reclen = rd16(rec, 16) in
   reclen <= 19 ? put64(b, 128, nread) :
   (let np = rec + 19 in
    let nlen = cas_cstr_len(b, np, reclen - 19) in
    let is_obj = is_valid_sha(b, np, nlen) in
    let _do = is_obj == 0 ? b :
      (let reach = gc_reach_has(b, np) in
       reach != 0 ? put64(b, 168, buf_u64(b, 168) + 1) :
       (let sp = buf_u64(b, 288) in
        let slen = buf_u64(b, 296) in
        let _op = build_obj_path(b, sp, slen, np, 3072) in
        let dry = buf_u64(b, 216) in
        let fd = sys_openat(0 - 100, b + 3072, 131072, 0) in
        let _st = fd >= 0 ? (let _s = sys_fstat(fd, b + 2560) in sys_close(fd)) : 0 in
        let sz = fd >= 0 ? stat_size(b) : 0 in
        let blk = fd >= 0 ? stat_blocks(b) : 0 in
        let _u = dry == 0 ? sys_unlink(b + 3072) : 0 in
        let _rm = put64(b, 176, buf_u64(b, 176) + 1) in
        let _by = put64(b, 184, buf_u64(b, 184) + sz) in
        put64(b, 192, buf_u64(b, 192) + blk))) in
    put64(b, 128, pos + reclen)));

/// Iterate shard directory entries under <store>/objects/.
effect(openat, fstat, read, getdents64, unlink, unlinkat, close, write, mmap)
fn gc_shard_dirent_step(b: int, _i: int) -> int =
  let pos = buf_u64(b, 128) in
  let nread = buf_u64(b, 136) in
  pos >= nread ? b :
  (let rec = b + 16384 + pos in
   let reclen = rd16(rec, 16) in
   reclen <= 19 ? put64(b, 128, nread) :
   (let np = rec + 19 in
    let nlen = cas_cstr_len(b, np, reclen - 19) in
    let is_shard = (nlen == 2) && (is_lhex(rd8(np, 0)) != 0) && (is_lhex(rd8(np, 1)) != 0) ? 1 : 0 in
    let _do = is_shard == 0 ? b :
      (let sp = buf_u64(b, 288) in
       let slen = buf_u64(b, 296) in
       let o = mem_cpy(b, sp, 4096, slen) in
  let o = em_q(b, o, 8319383698887831343, 8) in
  let o = em_q(b, o, 47, 1) in
       let o = mem_cpy(b, np, o, 2) in
       let _z = wr8(b, o, 0) in
       let sfd = sys_openat(0 - 100, b + 4096, 65536, 0) in
       sfd < 0 ? b :
       (let nr = sys_getdents64(sfd, b + 49152, 32768) in
        let _cl = sys_close(sfd) in
        nr <= 0 ? b :
        (let _sp = put64(b, 128, 0) in
         let _sn = put64(b, 136, nr) in
         let _it = iterate(gc_obj_dirent_step, 1024, b) in
         let _rm = buf_u64(b, 216) == 0 ? sys_unlinkat(0 - 100, b + 4096, 512) : 0 in
         let _rp = put64(b, 128, pos) in
         put64(b, 136, nread)))) in
    put64(b, 128, pos + reclen)));

/// Execute fail-closed gc subcommand.
effect(openat, fstat, read, getdents64, unlink, unlinkat, close, write, mmap)
fn cmd_gc(b: int) -> int =
  let sp = buf_u64(b, 288) in
  let slen = buf_u64(b, 296) in
  let _r0 = put64(b, 152, 0) in
  let _r1 = put64(b, 168, 0) in
  let _r2 = put64(b, 176, 0) in
  let _r3 = put64(b, 184, 0) in
  let _r4 = put64(b, 192, 0) in
  let _r5 = put64(b, 200, 0) in
  let _r6 = put64(b, 208, 0) in
  let _rlen = build_refs_dir(b, sp, slen, 3072) in
  let rfd = sys_openat(0 - 100, b + 3072, 65536, 0) in
  let _p1 = rfd < 0 ? b :
    (let nr = sys_getdents64(rfd, b + 16384, 32768) in
     let _cl = sys_close(rfd) in
     nr <= 0 ? b :
     (let _sp = put64(b, 128, 0) in
      let _sn = put64(b, 136, nr) in
      iterate(gc_ref_dirent_step, 1024, b))) in
  buf_u64(b, 208) != 0 ? emit_cas_err(b, 44, 28821989525578082, 7) :
  (let _olen = build_objects_dir(b, sp, slen, 3072) in
   let ofd = sys_openat(0 - 100, b + 3072, 65536, 0) in
   let _p2 = ofd < 0 ? b :
     (let nr = sys_getdents64(ofd, b + 16384, 32768) in
      let _cl = sys_close(ofd) in
      nr <= 0 ? b :
      (let _sp = put64(b, 128, 0) in
       let _sn = put64(b, 136, nr) in
       iterate(gc_shard_dirent_step, 256, b))) in
  let _ = out_q(b, 30227152718930555, 7) in
  let _ = out_q(b, 7593469620882923379, 8) in
  let _ = out_q(b, 249685108077, 5) in
   let _ = out_dec(b, buf_u64(b, 192)) in
  let _ = out_q(b, 6877952606851965484, 8) in
  let _ = out_q(b, 7308613637443380594, 8) in
  let _ = out_q(b, 3809892, 3) in
   let _ = out_dec(b, buf_u64(b, 184)) in
  let _ = out_q(b, 8462931624997429804, 8) in
  let _ = out_q(b, 3809902, 3) in
   let _ = buf_u64(b, 216) != 0 ? out_q(b, 1702195828, 4) : out_q(b, 435728179558, 5) in
  let _ = out_q(b, 8025261087084192300, 8) in
  let _ = out_q(b, 4189037547128973922, 8) in
   let _ = out_dec(b, buf_u64(b, 168)) in
  let _ = out_q(b, 8241417402360537644, 8) in
  let _ = out_q(b, 249686091365, 5) in
   let _ = out_dec(b, buf_u64(b, 152)) in
  let _ = out_q(b, 7018969289221874220, 8) in
  let _ = out_q(b, 7307761575843425378, 8) in
  let _ = out_q(b, 249686094947, 5) in
   let _ = out_dec(b, buf_u64(b, 160)) in
  let _ = out_q(b, 7311153560726676012, 8) in
  let _ = out_q(b, 8386658438686400356, 8) in
  let _ = out_q(b, 3809907, 3) in
   let _ = out_dec(b, buf_u64(b, 176)) in
  let _ = out_q(b, 7310010081653039660, 8) in
  let _ = out_q(b, 16363363243552621, 7) in
   let _ = out_dec(b, buf_u64(b, 200)) in
  let _ = out_q(b, 2685, 2) in
   let _fl = out_flush(b) in
   0);

/// Self-contained selftest verifying SHA-256("abc") + key/ref validation.
effect(write, mmap) fn cmd_selftest(b: int) -> int =
  let _w = em_q(b, 5120, 6513249, 3) in
  let _r = sha_reset(b) in
  let _u = sha_update(b, b + 5120, 3) in
  let _f = sha_final(b) in
  let ok1 = buf_u64(b, 2240) == 7377518724610744674 ? 1 : 0 in
  let ok2 = buf_u64(b, 2248) == 7018128170539836984 ? 1 : 0 in
  let ok3 = is_valid_sha(b, b + 2240, 64) in
  let _bref = em_q(b, 5128, 11822, 2) in
  let ok4 = is_valid_ref(b, b + 5128, 2) == 0 ? 1 : 0 in
  let _gref = em_q(b, 5136, 1702259052, 4) in
  let ok5 = is_valid_ref(b, b + 5136, 4) in
  (ok1 + ok2 + ok3 + ok4 + ok5) != 5 ? 1 :
  (
  let _ = out_q(b, 5214978433286624071, 8) in
  let _ = out_q(b, 6866668133575578177, 8) in
  let _ = out_q(b, 6076276550511904083, 8) in
  let _ = out_q(b, 7526394944517394493, 8) in
  let _ = out_q(b, 262902461025, 5) in
   let _ = out_mem(b, b + 2240, 16) in
  let _ = out_q(b, 8026326466590371104, 8) in
  let _ = out_q(b, 7813576507290253680, 8) in
  let _ = out_q(b, 175599468, 4) in
   let _fl = out_flush(b) in
   0);

/// Parse one CLI flag/value step starting at index buf_u64(b, 392).
effect(mmap) fn parse_cli_step(b: int, _i: int) -> int =
  let idx = buf_u64(b, 392) in
  let argc = buf_u64(b, 384) in
  (idx >= argc) || (buf_u64(b, 400) != 0) ? b :
  (let ap = cli_argv_ptr(idx) in
   let al = cas_cstr_len(b, ap, 1024) in
   ((al == 7) && (rd32(ap, 0) == 1953705261) && (rd16(ap, 4) == 29295) && (rd8(ap, 6) == 101)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 400) in
       let _1 = put64(b, 288, vp) in
       let _2 = put64(b, 296, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 6) && (rd32(ap, 0) == 1768303917) && (rd16(ap, 4) == 25964)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 400) in
       let _1 = put64(b, 304, vp) in
       let _2 = put64(b, 312, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 6) && (rd32(ap, 0) == 2019896621) && (rd16(ap, 4) == 25445)) ?
     (let _1 = put64(b, 240, 1) in put64(b, 392, idx + 1)) :
   (((al == 8) && (buf_u64(ap, 0) == 3906083645759368493)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 128) in
       let _1 = put64(b, 320, vp) in
       let _2 = put64(b, 328, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 5) && (rd32(ap, 0) == 1935945005) && (rd8(ap, 4) == 116)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 400) in
       let _1 = put64(b, 336, vp) in
       let _2 = put64(b, 344, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 5) && (rd32(ap, 0) == 1701981485) && (rd8(ap, 4) == 102)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 128) in
       let _1 = put64(b, 352, vp) in
       let _2 = put64(b, 360, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 7) && (rd32(ap, 0) == 1852124461) && (rd16(ap, 4) == 29300) && (rd8(ap, 6) == 121)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 256) in
       let _1 = put64(b, 368, vp) in
       let _2 = put64(b, 376, vl) in
       put64(b, 392, idx + 2))) :
   (((al == 9) && (buf_u64(ap, 0) == 8462876649416043821) && (rd8(ap, 8) == 110)) ?
     (let _1 = put64(b, 216, 1) in put64(b, 392, idx + 1)) :
   (((al == 9) && (buf_u64(ap, 0) == 7526409354504842541) && (rd8(ap, 8) == 97)) ?
     (idx + 1 >= argc ? put64(b, 400, 2) :
      (let vp = cli_argv_ptr(idx + 1) in
       let vl = cas_cstr_len(b, vp, 128) in
       let _g = is_valid_sha(b, vp, vl) != 0 ? gc_reach_add(b, vp) : b in
       put64(b, 392, idx + 2))) :
   (((al == 21) && (buf_u64(ap, 0) == 3271130047500922157) && (buf_u64(ap, 8) == 7809635574334123875) && (rd32(ap, 16) == 1667326572) && (rd8(ap, 20) == 107)) ?
     (let _1 = put64(b, 272, 1) in put64(b, 392, idx + 1)) :
   put64(b, 400, 2)))))))))));

/// Program entry point dispatching CAS subcommands.
effect(openat, fstat, read, write, fsync, mkdir, rename, unlink, unlinkat, getdents64, getpid, clock_gettime, close, mmap, exit_group)
fn main(argc_dummy: int) -> int =
  let b = sys_mmap_rw(1048576) in
  let b = sha_init_k0(b) in
  let b = sha_init_k1(b) in
  let argc = cli_argc() in
  argc < 2 ? 2 :
  (let a1 = cli_argv_ptr(1) in
   let l1 = cas_cstr_len(b, a1, 64) in
   ((l1 == 10) && (buf_u64(a1, 0) == 7310580710873705773) && (rd16(a1, 8) == 29811)) ? cmd_selftest(b) :
   (let cmd =
      ((l1 == 3) && (rd16(a1, 0) == 30064) && (rd8(a1, 2) == 116)) ? 1 :
      (((l1 == 11) && (buf_u64(a1, 0) == 7809639168886464877) && (rd16(a1, 8) == 31337) && (rd8(a1, 10) == 101)) ? 2 :
      (((l1 == 3) && (rd16(a1, 0) == 26992) && (rd8(a1, 2) == 110)) ? 3 :
      (((l1 == 5) && (rd32(a1, 0) == 1768975989) && (rd8(a1, 4) == 110)) ? 4 :
      (((l1 == 6) && (rd32(a1, 0) == 1769104758) && (rd16(a1, 4) == 31078)) ? 5 :
      (((l1 == 2) && (rd16(a1, 0) == 25447)) ? 6 : 0))))) in
    cmd == 0 ? 2 :
    (let _a = put64(b, 384, argc) in
     let _i = put64(b, 392, 2) in
     let _e = put64(b, 400, 0) in
     let _it = iterate(parse_cli_step, 32, b) in
     buf_u64(b, 400) != 0 ? 2 :
     (buf_u64(b, 296) == 0 ? 2 :
      (cmd == 1 ? cmd_put(b) :
      (cmd == 2 ? cmd_materialize(b) :
      (cmd == 3 ? cmd_pin(b) :
      (cmd == 4 ? cmd_unpin(b) :
      (cmd == 5 ? cmd_verify(b) : cmd_gc(b))))))))));
