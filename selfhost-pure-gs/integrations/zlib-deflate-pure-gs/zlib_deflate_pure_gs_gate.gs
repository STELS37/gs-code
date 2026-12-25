// Standalone Pure-GS Zero-Libc RFC 1951 DEFLATE, RFC 1950 zlib (Adler-32) & RFC 1952 gzip (CRC-32) Gate
// Subsystem: selfhost-pure-gs/integrations/zlib-deflate-pure-gs/zlib_deflate_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Zero libc, deterministic, fail-closed. Uses pure `iterate(...)` loops (zero recursion)
// and STRICT single-use linear `s:ints` passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md
// (every `let sN = ...` binding of type `ints` has reference count == 1).

// ---------------------------------------------------------------------------
// Low-level strict-linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints = w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints = iterate(copy_step, n, s, src, dst);

fn wr_u16le(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v >> 8) & 255);
fn rd_u16le(s:ints, off:int) -> int =
  (r(s, off) & 255) | ((r(s, off + 1) & 255) << 8);

fn wr_u32be(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  w(w(w(w(s, off, b0 & 255), off + 1, b1 & 255), off + 2, b2 & 255), off + 3, b3 & 255);

fn wr_u32le_int(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);

fn rd_u32le_exact(s:ints, off:int) -> int =
  (r(s, off) & 255) | ((r(s, off + 1) & 255) << 8) | ((r(s, off + 2) & 255) << 16) | ((r(s, off + 3) & 255) << 24);

fn rec(s:ints, id:int, ok:int) -> ints =
  let pass = (ok == 1) ? 1 : 0 in
  let total = r(s, 7938) in
  let passed = r(s, 7937) in
  let last_fail = r(s, 7939) in
  let s1 = w(s, 7943 + id, pass) in
  let s2 = w(s1, 7938, total + 1) in
  let s3 = w(s2, 7937, passed + pass) in
  w(s3, 7939, pass == 1 ? last_fail : id);

// ---------------------------------------------------------------------------
// Adler-32 (RFC 1950 §8.2, MOD = 65521) -> BE bytes in s[1033..1036]
// ---------------------------------------------------------------------------
fn adler_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) & 255 in
  let s1 = (r(s, 1047) + b) % 65521 in
  let s2 = (r(s, 1048) + s1) % 65521 in
  w(w(s, 1047, s1), 1048, s2);

fn adler32_fin(s:ints) -> ints =
  let a = r(s, 1047) in
  let b = r(s, 1048) in
  w(w(w(w(s, 1033, (b >> 8) & 255), 1034, b & 255), 1035, (a >> 8) & 255), 1036, a & 255);

fn adler32_calc(s:ints, off:int, len:int) -> ints =
  let s0 = w(w(s, 1047, 1), 1048, 0) in
  adler32_fin(len > 0 ? iterate(adler_step, len, s0, off) : s0);

// ---------------------------------------------------------------------------
// CRC-32 IEEE 802.3 (RFC 1952 §8, reversed poly 0xEDB88320 = -306674912)
// -> LE bytes in s[1033..1036]
// ---------------------------------------------------------------------------
fn lsr1(v:int) -> int = (v >> 1) & 2147483647;

fn crc_bit_step(s:ints, j:int, dummy:int) -> ints =
  let c = r(s, 1049) in
  w(s, 1049, (c & 1) != 0 ? (lsr1(c) ^ (-306674912)) : lsr1(c));

fn crc_byte_step(s:ints, i:int, off:int) -> ints =
  let b = r(s, off + i) & 255 in
  let c = r(s, 1049) in
  iterate(crc_bit_step, 8, w(s, 1049, c ^ b), 0);

fn crc32_fin(s:ints) -> ints =
  let fin = r(s, 1049) ^ (-1) in
  w(w(w(w(w(s, 1049, fin), 1033, fin & 255), 1034, (fin >> 8) & 255),
      1035, (fin >> 16) & 255), 1036, (fin >> 24) & 255);

fn crc32_calc(s:ints, off:int, len:int) -> ints =
  let s0 = w(s, 1049, -1) in
  crc32_fin(len > 0 ? iterate(crc_byte_step, len, s0, off) : s0);

// ---------------------------------------------------------------------------
// LSB-first Bit Reader (RFC 1951 §3.1.1) - STRICT single-use linear
// ---------------------------------------------------------------------------
fn br_read1(s:ints) -> ints =
  let err = r(s, 1024) in
  let bp = r(s, 1026) in
  let end = r(s, 1028) in
  let bitp = r(s, 1027) in
  let byte_val = r(s, bp) in
  err != 0 ? s :
  bp >= end ? w(s, 1024, 1) :
  let bit = (byte_val >> bitp) & 1 in
  let nbitp = bitp + 1 in
  let nbp = nbitp == 8 ? bp + 1 : bp in
  let fbitp = nbitp == 8 ? 0 : nbitp in
  w(w(w(s, 1041, bit), 1026, nbp), 1027, fbitp);

fn br_lsb_acc(s:ints, i:int, acc_slot:int) -> ints =
  let err = r(s, 1024) in
  let bit = r(s, 1041) in
  let acc = r(s, acc_slot) in
  err != 0 ? s : w(s, acc_slot, acc | (bit << i));

fn br_read_lsb_step(s:ints, i:int, acc_slot:int) -> ints =
  br_lsb_acc(br_read1(s), i, acc_slot);

fn br_store_acc(s:ints) -> ints =
  let v = r(s, 1042) in
  w(s, 1041, v);

fn br_read_lsb(s:ints, n:int) -> ints =
  n == 0 ? w(s, 1041, 0) :
  br_store_acc(iterate(br_read_lsb_step, n, w(s, 1042, 0), 1042));

fn br_msb_acc(s:ints, acc_slot:int) -> ints =
  let err = r(s, 1024) in
  let bit = r(s, 1041) in
  let acc = r(s, acc_slot) in
  err != 0 ? s : w(s, acc_slot, (acc << 1) | bit);

fn br_read_msb_step(s:ints, i:int, acc_slot:int) -> ints =
  br_msb_acc(br_read1(s), acc_slot);

fn br_read_msb(s:ints, n:int) -> ints =
  n == 0 ? w(s, 1041, 0) :
  br_store_acc(iterate(br_read_msb_step, n, w(s, 1042, 0), 1042));

fn br_align_check(s:ints) -> ints =
  let err = r(s, 1024) in
  let v = r(s, 1041) in
  err != 0 ? s :
  v != 0 ? w(s, 1024, 13) : s;

fn br_align(s:ints) -> ints =
  let bitp = r(s, 1027) in
  bitp == 0 ? s : br_align_check(br_read_lsb(s, 8 - bitp));

// ---------------------------------------------------------------------------
// Bit Writer (LSB-first) for Stored & Fixed-Huffman Encode Tests
// ---------------------------------------------------------------------------
fn bw_init(s:ints, off:int, nbytes:int) -> ints =
  w(w(zero_range(s, off, nbytes), 1026, off), 1027, 0);

fn bw_write1(s:ints, bit:int) -> ints =
  let bp = r(s, 1026) in
  let bitp = r(s, 1027) in
  let cur = r(s, bp) & 255 in
  let ncur = (bit & 1) == 1 ? (cur | (1 << bitp)) : cur in
  let nbitp = bitp + 1 in
  let nbp = nbitp == 8 ? bp + 1 : bp in
  let fbitp = nbitp == 8 ? 0 : nbitp in
  w(w(w(s, bp, ncur), 1026, nbp), 1027, fbitp);

fn bw_write_lsb_step(s:ints, i:int, val:int) -> ints = bw_write1(s, (val >> i) & 1);
fn bw_write_lsb(s:ints, val:int, n:int) -> ints = iterate(bw_write_lsb_step, n, s, val);

fn bw_write_msb_step(s:ints, i:int, val:int, n:int) -> ints = bw_write1(s, (val >> (n - 1 - i)) & 1);
fn bw_write_msb(s:ints, val:int, n:int) -> ints = iterate(bw_write_msb_step, n, s, val, n);

fn bw_finish_bytes(s:ints, start_off:int) -> ints =
  let bp = r(s, 1026) in
  let bitp = r(s, 1027) in
  w(s, 1050, (bitp > 0 ? bp + 1 : bp) - start_off);

fn fx_enc_sym(s:ints, sym:int) -> ints =
  sym <= 143 ? bw_write_msb(s, 48 + sym, 8) :
  sym <= 255 ? bw_write_msb(s, 400 + (sym - 144), 9) :
  sym == 256 ? bw_write_msb(s, 0, 7) :
  (sym >= 257 && sym <= 279) ? bw_write_msb(s, sym - 256, 7) :
  bw_write_msb(s, 192 + (sym - 280), 8);

// ---------------------------------------------------------------------------
// RFC 1951 Fixed Huffman Decoder (Literals, EOB, Length/Distance LZ77)
// ---------------------------------------------------------------------------
fn fx_len_base(code:int) -> int =
  code <= 264 ? 3 + (code - 257) :
  code <= 268 ? 11 + (code - 265) * 2 :
  code <= 272 ? 19 + (code - 269) * 4 :
  code <= 276 ? 35 + (code - 273) * 8 :
  code <= 280 ? 67 + (code - 277) * 16 :
  code <= 284 ? 131 + (code - 281) * 32 : 258;

fn fx_len_extra(code:int) -> int =
  code <= 264 ? 0 :
  code <= 268 ? 1 :
  code <= 272 ? 2 :
  code <= 276 ? 3 :
  code <= 280 ? 4 :
  code <= 284 ? 5 : 0;

fn fx_dist_base(code:int) -> int =
  code <= 3 ? code + 1 :
  code == 4 ? 5 : code == 5 ? 7 : code == 6 ? 9 : code == 7 ? 13 :
  code == 8 ? 17 : code == 9 ? 25 : code == 10 ? 33 : code == 11 ? 49 :
  code == 12 ? 65 : code == 13 ? 97 : code == 14 ? 129 : code == 15 ? 193 :
  code == 16 ? 257 : code == 17 ? 385 : 513;

fn fx_dist_extra(code:int) -> int =
  code <= 3 ? 0 :
  code <= 5 ? 1 :
  code <= 7 ? 2 :
  code <= 9 ? 3 :
  code <= 11 ? 4 :
  code <= 13 ? 5 :
  code <= 15 ? 6 : 7;

fn fx_dec_c9(s:ints, c8:int) -> ints =
  let err = r(s, 1024) in
  let b = r(s, 1041) in
  let c9 = (c8 << 1) | b in
  err != 0 ? s :
  (c9 >= 400 && c9 <= 511) ? w(s, 1038, 144 + (c9 - 400)) :
  w(s, 1024, 4);

fn fx_dec_c8(s:ints, c7:int) -> ints =
  let err = r(s, 1024) in
  let b = r(s, 1041) in
  let c8 = (c7 << 1) | b in
  err != 0 ? s :
  (c8 >= 48 && c8 <= 191) ? w(s, 1038, c8 - 48) :
  (c8 >= 192 && c8 <= 199) ? w(s, 1038, 280 + (c8 - 192)) :
  fx_dec_c9(br_read1(s), c8);

fn fx_dec_c7(s:ints) -> ints =
  let err = r(s, 1024) in
  let c7 = r(s, 1041) in
  err != 0 ? s :
  c7 <= 23 ? w(s, 1038, 256 + c7) :
  fx_dec_c8(br_read1(s), c7);

fn fx_dec_sym(s:ints) -> ints =
  fx_dec_c7(br_read_msb(s, 7));

fn lz77_copy_step(s:ints, i:int, dist:int) -> ints =
  let err = r(s, 1024) in
  let outp = r(s, 1025) in
  let maxo = r(s, 1030) in
  let b = r(s, 512 + outp - dist) & 255 in
  err != 0 ? s :
  outp >= maxo ? w(s, 1024, 6) :
  w(w(s, 512 + outp, b), 1025, outp + 1);

fn fx_after_dextra(s:ints, dbase:int) -> ints =
  let err = r(s, 1024) in
  let ex = r(s, 1041) in
  let mlen = r(s, 1039) in
  let outp = r(s, 1025) in
  let maxo = r(s, 1030) in
  let dist = dbase + ex in
  err != 0 ? s :
  (dist <= 0 || dist > outp) ? w(s, 1024, 5) :
  (outp + mlen > maxo) ? w(s, 1024, 6) :
  iterate(lz77_copy_step, mlen, s, dist);

fn fx_after_dcode(s:ints) -> ints =
  let err = r(s, 1024) in
  let dcode = r(s, 1041) in
  err != 0 ? s :
  dcode >= 30 ? w(s, 1024, 5) :
  fx_after_dextra(br_read_lsb(s, fx_dist_extra(dcode)), fx_dist_base(dcode));

fn fx_after_lextra(s:ints, lbase:int) -> ints =
  let err = r(s, 1024) in
  let ex = r(s, 1041) in
  err != 0 ? s :
  fx_after_dcode(br_read_msb(w(s, 1039, lbase + ex), 5));

fn fx_after_sym(s:ints) -> ints =
  let err = r(s, 1024) in
  let sym = r(s, 1038) in
  let outp = r(s, 1025) in
  let maxo = r(s, 1030) in
  err != 0 ? s :
  sym < 256 ? (outp >= maxo ? w(s, 1024, 6) : w(w(s, 512 + outp, sym), 1025, outp + 1)) :
  sym == 256 ? w(s, 1037, 1) :
  (sym == 286 || sym == 287) ? w(s, 1024, 4) :
  fx_after_lextra(br_read_lsb(s, fx_len_extra(sym)), fx_len_base(sym));

fn fx_sym_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1037) in
  (err != 0 || done == 1) ? s : fx_after_sym(fx_dec_sym(s));

// ---------------------------------------------------------------------------
// RFC 1951 Stored Block Decode (BTYPE=00) & Multi-block DEFLATE Decoder
// ---------------------------------------------------------------------------
fn deflate_stored_body(s:ints) -> ints =
  let err = r(s, 1024) in
  let bp = r(s, 1026) in
  let end = r(s, 1028) in
  let outp = r(s, 1025) in
  let maxo = r(s, 1030) in
  let blen = rd_u16le(s, bp) in
  let bnlen = rd_u16le(s, bp + 2) in
  err != 0 ? s :
  (bp + 4) > end ? w(s, 1024, 1) :
  (blen ^ bnlen) != 65535 ? w(s, 1024, 3) :
  (bp + 4 + blen) > end ? w(s, 1024, 1) :
  (outp + blen) > maxo ? w(s, 1024, 6) :
  let s1 = blen > 0 ? copy_bytes(s, bp + 4, 512 + outp, blen) : s in
  w(w(w(s1, 1025, outp + blen), 1026, bp + 4 + blen), 1027, 0);

fn deflate_dec_stored(s:ints) -> ints =
  deflate_stored_body(br_align(s));

fn deflate_after_fx(s:ints) -> ints =
  let err = r(s, 1024) in
  let done = r(s, 1037) in
  err != 0 ? s :
  done == 0 ? w(s, 1024, 1) : s;

fn deflate_after_btype(s:ints) -> ints =
  let err = r(s, 1024) in
  let btype = r(s, 1041) in
  err != 0 ? s :
  btype == 0 ? deflate_dec_stored(s) :
  btype == 1 ? deflate_after_fx(iterate(fx_sym_step, 256, w(s, 1037, 0), 0)) :
  w(s, 1024, 2);

fn deflate_after_bfinal(s:ints) -> ints =
  let err = r(s, 1024) in
  let bfinal = r(s, 1041) in
  err != 0 ? s :
  deflate_after_btype(br_read_lsb(w(s, 1029, bfinal), 2));

fn deflate_block_step(s:ints, i:int, dummy:int) -> ints =
  let err = r(s, 1024) in
  let bfinal = r(s, 1029) in
  (err != 0 || bfinal == 1) ? s : deflate_after_bfinal(br_read1(s));

fn deflate_fin_pad(s:ints, strict_pad:int) -> ints =
  let err = r(s, 1024) in
  let bfinal = r(s, 1029) in
  let bitp = r(s, 1027) in
  let bp = r(s, 1026) in
  err != 0 ? s :
  bfinal == 0 ? w(s, 1024, 1) :
  strict_pad == 1 ? br_align(s) :
  bitp == 0 ? s : w(w(s, 1026, bp + 1), 1027, 0);

fn deflate_fin_consumed(s:ints, in_off:int) -> ints =
  let endp = r(s, 1026) in
  w(s, 1050, endp - in_off);

fn deflate_decode(s:ints, in_off:int, in_len:int, max_out:int, strict_pad:int) -> ints =
  let s0 = w(w(w(w(w(w(w(s, 1024, 0), 1025, 0), 1026, in_off), 1027, 0), 1028, in_off + in_len), 1029, 0), 1030, max_out) in
  deflate_fin_consumed(deflate_fin_pad(iterate(deflate_block_step, 16, s0, 0), strict_pad), in_off);

fn deflate_enc_stored(s:ints, src:int, len:int, dst:int, bfinal:int) -> ints =
  let nlen = len ^ 65535 in
  let s1 = wr_u16le(wr_u16le(w(s, dst, bfinal & 1), dst + 1, len), dst + 3, nlen) in
  w(len > 0 ? copy_bytes(s1, src, dst + 5, len) : s1, 1050, 5 + len);

// ---------------------------------------------------------------------------
// RFC 1950 zlib Frame Decode (CMF/FLG mod-31, reject FDICT, Adler-32 check)
// ---------------------------------------------------------------------------
fn zlib_check_adler(s:ints, tr:int) -> ints =
  let ok = (r(s, 1033) == (r(s, tr) & 255) &&
            r(s, 1034) == (r(s, tr + 1) & 255) &&
            r(s, 1035) == (r(s, tr + 2) & 255) &&
            r(s, 1036) == (r(s, tr + 3) & 255)) ? 1 : 0 in
  ok == 1 ? w(s, 1024, 0) : w(s, 1024, 9);

fn zlib_after_def(s:ints, tr:int) -> ints =
  let err = r(s, 1024) in
  let olen = r(s, 1025) in
  err != 0 ? s : zlib_check_adler(adler32_calc(s, 512, olen), tr);

fn zlib_decode(s:ints, in_off:int, in_len:int, max_out:int) -> ints =
  let cmf = r(s, in_off) & 255 in
  let flg = r(s, in_off + 1) & 255 in
  let cm = cmf & 15 in
  let cinfo = (cmf >> 4) & 15 in
  in_len < 6 ? w(s, 1024, 1) :
  cm != 8 ? w(s, 1024, 14) :
  cinfo > 7 ? w(s, 1024, 7) :
  ((cmf * 256 + flg) % 31) != 0 ? w(s, 1024, 7) :
  (flg & 32) != 0 ? w(s, 1024, 8) :
  zlib_after_def(deflate_decode(s, in_off + 2, in_len - 6, max_out, 0), in_off + in_len - 4);

// ---------------------------------------------------------------------------
// RFC 1952 gzip Frame Decode (magic 1f 8b, CM=8, flags, CRC-32 + ISIZE)
// ---------------------------------------------------------------------------
fn gzip_check_trailer(s:ints, tr:int) -> ints =
  let olen = r(s, 1025) in
  let isize = rd_u32le_exact(s, tr + 4) in
  let crc_ok = (r(s, 1033) == (r(s, tr) & 255) &&
                r(s, 1034) == (r(s, tr + 1) & 255) &&
                r(s, 1035) == (r(s, tr + 2) & 255) &&
                r(s, 1036) == (r(s, tr + 3) & 255)) ? 1 : 0 in
  crc_ok != 1 ? w(s, 1024, 11) :
  isize != olen ? w(s, 1024, 12) :
  w(s, 1024, 0);

fn gzip_after_def(s:ints, tr:int) -> ints =
  let err = r(s, 1024) in
  let olen = r(s, 1025) in
  err != 0 ? s : gzip_check_trailer(crc32_calc(s, 512, olen), tr);

fn gzip_decode(s:ints, in_off:int, in_len:int, max_out:int) -> ints =
  let id1 = r(s, in_off) & 255 in
  let id2 = r(s, in_off + 1) & 255 in
  let cm = r(s, in_off + 2) & 255 in
  let flg = r(s, in_off + 3) & 255 in
  in_len < 18 ? w(s, 1024, 1) :
  (id1 != 31 || id2 != 139) ? w(s, 1024, 10) :
  cm != 8 ? w(s, 1024, 14) :
  (flg & 224) != 0 ? w(s, 1024, 10) :
  (flg & 28) != 0 ? w(s, 1024, 10) :
  gzip_after_def(deflate_decode(s, in_off + 10, in_len - 18, max_out, 0), in_off + in_len - 8);

// ---------------------------------------------------------------------------
// Test helpers (strict single-use linear)
// ---------------------------------------------------------------------------
fn write_hello(s:ints, off:int) -> ints =
  w(w(w(w(w(s, off, 104), off + 1, 101), off + 2, 108), off + 3, 108), off + 4, 111);

fn write_gzip_hdr(s:ints) -> ints =
  w(w(w(zero_range(s, 0, 10), 0, 31), 1, 139), 2, 8);

fn rec_err(s:ints, id:int, want:int) -> ints =
  let got = r(s, 1024) in
  rec(s, id, got == want ? 1 : 0);

fn rec_hello(s:ints, id:int) -> ints =
  let ok = (r(s, 1024) == 0 && r(s, 1025) == 5 && r(s, 512) == 104 && r(s, 516) == 111) ? 1 : 0 in
  rec(s, id, ok);

fn dec_and_rec_err(s:ints, id:int, want:int, in_len:int, max_out:int, strict_pad:int) -> ints =
  rec_err(deflate_decode(s, 0, in_len, max_out, strict_pad), id, want);

fn build_zlib_hello(s:ints, xor_last:int) -> ints =
  let s1 = adler32_calc(write_hello(s, 1200), 1200, 5) in
  let a0 = r(s1, 1033) in
  let a1 = r(s1, 1034) in
  let a2 = r(s1, 1035) in
  let a3 = r(s1, 1036) ^ xor_last in
  wr_u32be(deflate_enc_stored(w(w(s1, 0, 120), 1, 156), 1200, 5, 2, 1), 12, a0, a1, a2, a3);

fn build_gzip_hello(s:ints, xor_first:int, isize:int) -> ints =
  let s1 = crc32_calc(write_hello(s, 1200), 1200, 5) in
  let c0 = r(s1, 1033) ^ xor_first in
  let c1 = r(s1, 1034) in
  let c2 = r(s1, 1035) in
  let c3 = r(s1, 1036) in
  wr_u32le_int(wr_u32be(deflate_enc_stored(write_gzip_hdr(s1), 1200, 5, 10, 1), 20, c0, c1, c2, c3), 24, isize);

fn run_fx_dec(s:ints, max_out:int, strict_pad:int) -> ints =
  let len = r(s, 1050) in
  deflate_decode(s, 0, len, max_out, strict_pad);

// ---------------------------------------------------------------------------
// 18 DEFLATE Checks (1..18)
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  let s1 = deflate_decode(deflate_enc_stored(s, 1200, 0, 0, 1), 0, 5, 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 0 && r(s1, 1050) == 5) ? 1 : 0 in
  rec(s1, 1, ok);

fn chk_02(s:ints) -> ints =
  rec_hello(deflate_decode(deflate_enc_stored(write_hello(s, 1200), 1200, 5, 0, 1), 0, 10, 64, 1), 2);

fn chk_03(s:ints) -> ints =
  rec_hello(deflate_decode(deflate_enc_stored(deflate_enc_stored(write_hello(s, 1200), 1200, 3, 0, 0), 1203, 2, 8, 1), 0, 15, 64, 1), 3);

fn chk_04(s:ints) -> ints =
  let s1 = deflate_enc_stored(write_hello(s, 1200), 1200, 5, 0, 1) in
  let b3 = r(s1, 3) ^ 1 in
  dec_and_rec_err(w(s1, 3, b3), 4, 3, 10, 64, 1);

fn chk_05(s:ints) -> ints =
  dec_and_rec_err(deflate_enc_stored(write_hello(s, 1200), 1200, 5, 0, 1), 5, 1, 8, 64, 1);

fn chk_06(s:ints) -> ints =
  dec_and_rec_err(w(s, 0, 7), 6, 2, 1, 64, 0);

fn chk_07(s:ints) -> ints =
  dec_and_rec_err(w(s, 0, 5), 7, 2, 1, 64, 0);

fn chk_08(s:ints) -> ints =
  let s1 = run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 256), 0), 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 0) ? 1 : 0 in
  rec(s1, 8, ok);

fn chk_09(s:ints) -> ints =
  let s1 = run_fx_dec(bw_finish_bytes(fx_enc_sym(fx_enc_sym(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 98), 99), 256), 0), 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 3 &&
            r(s1, 512) == 97 && r(s1, 513) == 98 && r(s1, 514) == 99) ? 1 : 0 in
  rec(s1, 9, ok);

fn chk_10(s:ints) -> ints =
  let s1 = run_fx_dec(bw_finish_bytes(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 200), 256), 0), 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 1 && r(s1, 512) == 200) ? 1 : 0 in
  rec(s1, 10, ok);

fn chk_11(s:ints) -> ints =
  let s1 = run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_msb(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 259), 0, 5), 256), 0), 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 6 && r(s1, 512) == 97 && r(s1, 517) == 97) ? 1 : 0 in
  rec(s1, 11, ok);

fn chk_12(s:ints) -> ints =
  let s1 = run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_msb(fx_enc_sym(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 98), 260), 1, 5), 256), 0), 64, 1) in
  let ok = (r(s1, 1024) == 0 && r(s1, 1025) == 8 && r(s1, 518) == 97 && r(s1, 519) == 98) ? 1 : 0 in
  rec(s1, 12, ok);

fn chk_13(s:ints) -> ints =
  rec_err(run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_msb(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 257), 2, 5), 256), 0), 64, 1), 13, 5);

fn chk_14(s:ints) -> ints =
  rec_err(run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_msb(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 257), 30, 5), 256), 0), 64, 1), 14, 5);

fn chk_15(s:ints) -> ints =
  rec_err(run_fx_dec(bw_finish_bytes(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 286), 0), 64, 0), 15, 4);

fn chk_16(s:ints) -> ints =
  rec_err(run_fx_dec(bw_finish_bytes(bw_write1(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 256), 1), 0), 64, 1), 16, 13);

fn chk_17(s:ints) -> ints =
  dec_and_rec_err(deflate_enc_stored(write_hello(s, 1200), 1200, 5, 0, 1), 17, 6, 10, 4, 1);

fn chk_18(s:ints) -> ints =
  rec_err(run_fx_dec(bw_finish_bytes(fx_enc_sym(bw_write_msb(fx_enc_sym(fx_enc_sym(
    bw_write_lsb(bw_write1(bw_init(s, 0, 16), 1), 1, 2), 97), 264), 0, 5), 256), 0), 10, 1), 18, 6);

// ---------------------------------------------------------------------------
// 18 zlib / Adler-32 / gzip / CRC-32 / Bomb Checks (19..36)
// ---------------------------------------------------------------------------
fn chk_19(s:ints) -> ints =
  let s1 = adler32_calc(s, 1200, 0) in
  let ok = (r(s1, 1033) == 0 && r(s1, 1034) == 0 && r(s1, 1035) == 0 && r(s1, 1036) == 1) ? 1 : 0 in
  rec(s1, 19, ok);

fn chk_20(s:ints) -> ints =
  let s1 = adler32_calc(w(w(w(w(w(w(w(w(w(s, 1200, 87), 1201, 105), 1202, 107), 1203, 105), 1204, 112),
             1205, 101), 1206, 100), 1207, 105), 1208, 97), 1200, 9) in
  let ok = (r(s1, 1033) == 17 && r(s1, 1034) == 230 && r(s1, 1035) == 3 && r(s1, 1036) == 152) ? 1 : 0 in
  rec(s1, 20, ok);

fn chk_21(s:ints) -> ints = rec_hello(zlib_decode(build_zlib_hello(s, 0), 0, 16, 64), 21);
fn chk_22(s:ints) -> ints = rec_err(zlib_decode(build_zlib_hello(s, 1), 0, 16, 64), 22, 9);
fn chk_23(s:ints) -> ints = rec_err(zlib_decode(w(w(s, 0, 120), 1, 157), 0, 16, 64), 23, 7);
fn chk_24(s:ints) -> ints = rec_err(zlib_decode(w(w(s, 0, 120), 1, 187), 0, 16, 64), 24, 8);
fn chk_25(s:ints) -> ints = rec_err(zlib_decode(w(w(s, 0, 121), 1, 156), 0, 16, 64), 25, 14);
fn chk_26(s:ints) -> ints = rec_err(zlib_decode(w(w(s, 0, 136), 1, 0), 0, 16, 64), 26, 7);
fn chk_27(s:ints) -> ints = rec_err(zlib_decode(s, 0, 5, 64), 27, 1);
fn chk_28(s:ints) -> ints = rec_err(zlib_decode(build_zlib_hello(s, 0), 0, 16, 3), 28, 6);

fn chk_29(s:ints) -> ints =
  let s1 = crc32_calc(s, 1200, 0) in
  let ok = (r(s1, 1033) == 0 && r(s1, 1034) == 0 && r(s1, 1035) == 0 && r(s1, 1036) == 0) ? 1 : 0 in
  rec(s1, 29, ok);

fn chk_30(s:ints) -> ints =
  let s1 = crc32_calc(w(w(w(w(w(w(w(w(w(s, 1200, 49), 1201, 50), 1202, 51), 1203, 52), 1204, 53),
             1205, 54), 1206, 55), 1207, 56), 1208, 57), 1200, 9) in
  let ok = (r(s1, 1033) == 38 && r(s1, 1034) == 57 && r(s1, 1035) == 244 && r(s1, 1036) == 203) ? 1 : 0 in
  rec(s1, 30, ok);

fn chk_31(s:ints) -> ints = rec_hello(gzip_decode(build_gzip_hello(s, 0, 5), 0, 28, 64), 31);
fn chk_32(s:ints) -> ints = rec_err(gzip_decode(build_gzip_hello(s, 255, 5), 0, 28, 64), 32, 11);
fn chk_33(s:ints) -> ints = rec_err(gzip_decode(build_gzip_hello(s, 0, 6), 0, 28, 64), 33, 12);
fn chk_34(s:ints) -> ints = rec_err(gzip_decode(w(write_gzip_hdr(s), 1, 140), 0, 28, 64), 34, 10);
fn chk_35(s:ints) -> ints = rec_err(gzip_decode(w(write_gzip_hdr(s), 3, 32), 0, 28, 64), 35, 10);

fn chk_36_part2(s:ints, e1:int) -> ints =
  let e2 = r(s, 1024) in
  rec(s, 36, (e1 == 1 && e2 == 6) ? 1 : 0);

fn chk_36_part1(s:ints) -> ints =
  let e1 = r(s, 1024) in
  chk_36_part2(gzip_decode(build_gzip_hello(s, 0, 5), 0, 28, 4), e1);

fn chk_36(s:ints) -> ints =
  chk_36_part1(gzip_decode(s, 0, 17, 64));

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_d_a(s:ints) -> ints =
  chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))));

fn run_d_b(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s)))))))));

fn run_w_a(s:ints) -> ints =
  chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s)))))))));

fn run_w_b(s:ints) -> ints =
  chk_36(chk_35(chk_34(chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(s)))))))));

fn finish(s:ints) -> ints =
  let s1 = iterate(sum_step, 18, w(s, 1051, 0), 7944, 1051) in
  let s2 = iterate(sum_step, 18, w(s1, 1052, 0), 7962, 1052) in
  let d_ok = r(s2, 1051) == 18 ? 1 : 0 in
  let w_ok = r(s2, 1052) == 18 ? 1 : 0 in
  let passed = r(s2, 7937) in
  let total = r(s2, 7938) in
  let ok = (passed == 36 && total == 36 && d_ok == 1 && w_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s2, 7936, ok), 7940, d_ok), 7941, w_ok), 7942, 1), 7943, 1514948930);

fn main(s:ints) -> ints =
  finish(run_w_b(run_w_a(run_d_b(run_d_a(zero_range(s, 7936, 48))))));
