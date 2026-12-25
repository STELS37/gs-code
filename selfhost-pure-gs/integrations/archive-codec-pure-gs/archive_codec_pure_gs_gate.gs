// Standalone Pure-GS Zero-Libc Archive Codec & Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/archive-codec-pure-gs/archive_codec_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Implements deterministic, zero-libc, fail-closed:
//   - IEEE 802.3 CRC-32 (reflected poly 0xEDB88320, matching std/crc32_ieee.gs)
//   - RFC 1951 DEFLATE (stored BTYPE=00 + fixed Huffman BTYPE=01 encode/decode + LZ77 backrefs)
//   - RFC 1952 GZIP header/trailer wrap/unwrap with CRC32 & ISIZE verification
//   - PKZIP Local File Header (0x04034B50) & Central Directory Header (0x02014B50) guard
//     with zip-slip path rejection (../, leading /, \, drive letter, NUL) and bomb/oversize limit
//
// Uses pure `iterate(...)` loops (zero recursion) and STRICT single-use linear `s:ints`
// passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md (every `let sK = ...` has refcount == 1;
// reads and branches happen only on function parameters `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..511]     : plaintext / filename input buffer
//   s[512..1023]  : DEFLATE / GZIP / ZIP wire buffer
//   s[1024..1535] : decompressed output buffer
//   s[1536..1791] : scratch registers
//   s[1792..2047] : secondary wire buffer (container assembly)
//   s[2048..2559] : test / comparison scratch buffer
//   s[7936..7943] : gate summary (overall_ok, passed, total, last_fail,
//                                 crc_deflate_ok, gzip_ok, zip_guard_ok, magic=0x4152435A)
//   s[7944..7971] : per-check PASS(1)/FAIL(0) flags for checks 1..28

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn copy_step(s:ints, i:int, src:int, dst:int) -> ints =
  w(s, dst + i, r(s, src + i) & 255);
fn copy_bytes(s:ints, src:int, dst:int, n:int) -> ints =
  iterate(copy_step, n, s, src, dst);

fn cmp_bytes_step(s:ints, i:int, a_off:int, b_off:int, acc_slot:int) -> ints =
  (r(s, a_off + i) & 255) == (r(s, b_off + i) & 255) ? s : w(s, acc_slot, 0);
fn bytes_eq(s:ints, a_off:int, b_off:int, n:int, acc_slot:int) -> ints =
  iterate(cmp_bytes_step, n, w(s, acc_slot, 1), a_off, b_off, acc_slot);

fn shr1_u32(x:int) -> int = (x >> 1) & 2147483647;

fn pack_u32le(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b3 & 127) << 24) | ((b2 & 255) << 16) | ((b1 & 255) << 8) | (b0 & 255) in
  (b3 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn rd_u16le(s:ints, off:int) -> int =
  (r(s, off) & 255) | ((r(s, off + 1) & 255) << 8);

fn rd_u32le(s:ints, off:int) -> int =
  pack_u32le(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn wr_u16le(s:ints, off:int, v:int) -> ints =
  w(w(s, off, v & 255), off + 1, (v >> 8) & 255);

fn wr_u32le(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

// ---------------------------------------------------------------------------
// Part A: IEEE 802.3 CRC-32 (reflected poly 0xEDB88320 = -306674912 i32)
// Matches std/crc32_ieee.gs constants (KAT "123456789" -> 0xCBF43926 = -873187034)
// ---------------------------------------------------------------------------
fn crc32_bit_step(s:ints, k:int) -> ints =
  let c = r(s, 1542) in
  let sh = shr1_u32(c) in
  let next = (c & 1) != 0 ? (sh ^ (0 - 306674912)) : sh in
  w(s, 1542, next);

fn crc32_byte_step(s:ints, i:int, base:int) -> ints =
  let b = r(s, base + i) & 255 in
  iterate(crc32_bit_step, 8, w(s, 1542, r(s, 1542) ^ b));

fn crc32_xor_final(s:ints) -> ints =
  w(s, 1542, r(s, 1542) ^ (0 - 1));

fn crc32_compute(s:ints, base:int, len:int) -> ints =
  crc32_xor_final(iterate(crc32_byte_step, len, w(s, 1542, 0 - 1), base));

// ---------------------------------------------------------------------------
// Part B: RFC 1951 Bit Writer & Reader (LSB-first byte packing)
// ---------------------------------------------------------------------------
// Writer state: s[1569]=byte_pos, s[1570]=bit_pos (0..7), s[1565]=err
fn bw_init(s:ints, out_base:int, max_out:int) -> ints =
  w(w(w(zero_range(s, out_base, max_out), 1569, 0), 1570, 0), 1565, 0);

fn bw_bit(s:ints, out_base:int, max_out:int, bit:int) -> ints =
  r(s, 1565) != 0 ? s :
  let bp = r(s, 1569) in
  let bi = r(s, 1570) in
  bp >= max_out ? w(s, 1565, 1) :
  let nv = (r(s, out_base + bp) & 255) | ((bit & 1) << bi) in
  let nbi = bi + 1 in
  nbi >= 8 ? w(w(w(s, out_base + bp, nv), 1569, bp + 1), 1570, 0) :
             w(w(s, out_base + bp, nv), 1570, nbi);

fn bw_msb_step(s:ints, i:int, out_base:int, max_out:int, val:int, nbits:int) -> ints =
  bw_bit(s, out_base, max_out, (val >> (nbits - 1 - i)) & 1);

fn bw_bits_msb(s:ints, out_base:int, max_out:int, val:int, nbits:int) -> ints =
  iterate(bw_msb_step, nbits, s, out_base, max_out, val, nbits);

fn bw_finish(s:ints) -> ints =
  let bp = r(s, 1569) in
  let bi = r(s, 1570) in
  w(s, 1566, bi > 0 ? (bp + 1) : bp);

// Reader state: s[1536]=bit_pos, s[1537]=total_bytes, s[1538]=err, s[1571]=last_bit
fn br_init(s:ints, total_bytes:int) -> ints =
  w(w(w(w(s, 1536, 0), 1537, total_bytes), 1538, 0), 1571, 0);

fn br_read_bit(s:ints, in_base:int) -> ints =
  r(s, 1538) != 0 ? w(s, 1571, 0) :
  let pos = r(s, 1536) in
  let by = pos >> 3 in
  by >= r(s, 1537) ? w(w(s, 1538, 1), 1571, 0) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, 1536, pos + 1), 1571, b);

fn br_lsb_step(s:ints, i:int, in_base:int, acc_slot:int) -> ints =
  r(s, 1538) != 0 ? s :
  let pos = r(s, 1536) in
  let by = pos >> 3 in
  by >= r(s, 1537) ? w(s, 1538, 1) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, acc_slot, r(s, acc_slot) | (b << i)), 1536, pos + 1);

fn br_read_lsb(s:ints, in_base:int, nbits:int, acc_slot:int) -> ints =
  nbits <= 0 ? w(s, acc_slot, 0) :
  iterate(br_lsb_step, nbits, w(s, acc_slot, 0), in_base, acc_slot);

fn br_msb_step(s:ints, i:int, in_base:int, acc_slot:int) -> ints =
  r(s, 1538) != 0 ? s :
  let pos = r(s, 1536) in
  let by = pos >> 3 in
  by >= r(s, 1537) ? w(s, 1538, 1) :
  let b = (r(s, in_base + by) >> (pos & 7)) & 1 in
  w(w(s, acc_slot, (r(s, acc_slot) << 1) | b), 1536, pos + 1);

fn br_read_msb(s:ints, in_base:int, nbits:int, acc_slot:int) -> ints =
  nbits <= 0 ? w(s, acc_slot, 0) :
  iterate(br_msb_step, nbits, w(s, acc_slot, 0), in_base, acc_slot);

// ---------------------------------------------------------------------------
// Part C: RFC 1951 DEFLATE Stored (BTYPE=00) Encode
// ---------------------------------------------------------------------------
fn deflate_store_encode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  (in_len < 0 || in_len > 65535 || in_len + 5 > max_out) ?
    w(w(s, 1565, 1), 1566, 0) :
  let nlen = (in_len ^ 65535) & 65535 in
  w(w(copy_bytes(wr_u16le(wr_u16le(w(s, out_base, 1), out_base + 1, in_len), out_base + 3, nlen), in_base, out_base + 5, in_len), 1565, 0), 1566, in_len + 5);

// ---------------------------------------------------------------------------
// Part D: RFC 1951 DEFLATE Fixed Huffman (BTYPE=01) Encode / Decode + LZ77
// ---------------------------------------------------------------------------
fn huf_enc_sym(s:ints, out_base:int, max_out:int, sym:int) -> ints =
  sym < 144 ? bw_bits_msb(s, out_base, max_out, 48 + sym, 8) :
  sym < 256 ? bw_bits_msb(s, out_base, max_out, 400 + (sym - 144), 9) :
  sym < 280 ? bw_bits_msb(s, out_base, max_out, sym - 256, 7) :
  bw_bits_msb(s, out_base, max_out, 192 + (sym - 280), 8);

fn huf_enc_lit_step(s:ints, i:int, in_base:int, out_base:int, max_out:int) -> ints =
  huf_enc_sym(s, out_base, max_out, r(s, in_base + i) & 255);

fn deflate_fixed_encode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  bw_finish(
    huf_enc_sym(
      iterate(huf_enc_lit_step, in_len,
        bw_bit(bw_bit(bw_bit(bw_init(s, out_base, max_out), out_base, max_out, 1), out_base, max_out, 1), out_base, max_out, 0),
        in_base, out_base, max_out),
      out_base, max_out, 256));

// RFC 1951 §3.2.5 length base/extra tables (code = sym - 257, 0..28)
fn len_base(c:int) -> int =
  c < 8 ? (3 + c) :
  c < 12 ? (11 + (c - 8) * 2) :
  c < 16 ? (19 + (c - 12) * 4) :
  c < 20 ? (35 + (c - 16) * 8) :
  c < 24 ? (67 + (c - 20) * 16) :
  c < 28 ? (131 + (c - 24) * 32) : 258;

fn len_extra(c:int) -> int =
  c < 8 ? 0 :
  c < 12 ? 1 :
  c < 16 ? 2 :
  c < 20 ? 3 :
  c < 24 ? 4 :
  c < 28 ? 5 : 0;

// RFC 1951 §3.2.5 distance base/extra tables (dcode 0..29)
fn dist_base(d:int) -> int =
  d < 4 ? (1 + d) :
  d < 6 ? (5 + (d - 4) * 2) :
  d < 8 ? (9 + (d - 6) * 4) :
  d < 10 ? (17 + (d - 8) * 8) :
  d < 12 ? (33 + (d - 10) * 16) :
  d < 14 ? (65 + (d - 12) * 32) :
  d < 16 ? (129 + (d - 14) * 64) :
  d < 18 ? (257 + (d - 16) * 128) :
  d < 20 ? (513 + (d - 18) * 256) :
  d < 22 ? (1025 + (d - 20) * 512) :
  d < 24 ? (2049 + (d - 22) * 1024) :
  d < 26 ? (4097 + (d - 24) * 2048) :
  d < 28 ? (8193 + (d - 26) * 4096) :
  16385 + (d - 28) * 8192;

fn dist_extra(d:int) -> int =
  d < 4 ? 0 : (d - 2) / 2;

// Strictly linear Fixed Huffman symbol decoder (each stage reads only parameter `s`)
fn huf_dec_sym_9(s:ints, c8:int) -> ints =
  r(s, 1538) != 0 ? s :
  let c9 = (c8 << 1) | (r(s, 1571) & 1) in
  (c9 >= 400 && c9 <= 511) ? w(s, 1543, 144 + (c9 - 400)) :
  w(s, 1538, 4);

fn huf_dec_sym_8(s:ints, in_base:int, c7:int) -> ints =
  r(s, 1538) != 0 ? s :
  let c8 = (c7 << 1) | (r(s, 1571) & 1) in
  (c8 >= 48 && c8 <= 191) ? w(s, 1543, c8 - 48) :
  (c8 >= 192 && c8 <= 199) ? w(s, 1543, 280 + (c8 - 192)) :
  huf_dec_sym_9(br_read_bit(s, in_base), c8);

fn huf_dec_sym_after7(s:ints, in_base:int) -> ints =
  r(s, 1538) != 0 ? s :
  let c7 = r(s, 1545) in
  c7 <= 23 ? w(s, 1543, 256 + c7) :
  huf_dec_sym_8(br_read_bit(s, in_base), in_base, c7);

fn huf_dec_sym(s:ints, in_base:int) -> ints =
  huf_dec_sym_after7(br_read_msb(s, in_base, 7, 1545), in_base);

fn lz_copy_step(s:ints, i:int, out_base:int, max_out:int, dist:int) -> ints =
  (r(s, 1538) != 0 || r(s, 1541) != 0) ? s :
  let op = r(s, 1539) in
  op >= max_out ? w(w(s, 1541, 2), 1564, 1) :
  let v = r(s, out_base + op - dist) & 255 in
  w(w(s, out_base + op, v), 1539, op + 1);

fn huf_dec_lz_copy(s:ints, out_base:int, max_out:int, mlen:int, db:int) -> ints =
  r(s, 1538) != 0 ? s :
  let mdist = db + r(s, 1574) in
  (mdist < 1 || mdist > r(s, 1539)) ? w(s, 1538, 7) :
  iterate(lz_copy_step, mlen, s, out_base, max_out, mdist);

fn huf_dec_lz_dist(s:ints, in_base:int, out_base:int, max_out:int, mlen:int) -> ints =
  r(s, 1538) != 0 ? s :
  let dc = r(s, 1573) in
  dc >= 30 ? w(s, 1538, 6) :
  huf_dec_lz_copy(br_read_lsb(s, in_base, dist_extra(dc), 1574), out_base, max_out, mlen, dist_base(dc));

fn huf_dec_lz_after_len(s:ints, in_base:int, out_base:int, max_out:int, lb:int) -> ints =
  r(s, 1538) != 0 ? s :
  huf_dec_lz_dist(br_read_msb(s, in_base, 5, 1573), in_base, out_base, max_out, lb + r(s, 1572));

fn huf_dec_lz(s:ints, in_base:int, out_base:int, max_out:int, sym:int) -> ints =
  let lc = sym - 257 in
  lc > 28 ? w(s, 1538, 5) :
  huf_dec_lz_after_len(br_read_lsb(s, in_base, len_extra(lc), 1572), in_base, out_base, max_out, len_base(lc));

fn huf_dec_dispatch(s:ints, in_base:int, out_base:int, max_out:int) -> ints =
  r(s, 1538) != 0 ? s :
  let sym = r(s, 1543) in
  sym < 256 ?
    (r(s, 1539) >= max_out ? w(w(s, 1541, 2), 1564, 1) :
     w(w(s, out_base + r(s, 1539), sym & 255), 1539, r(s, 1539) + 1)) :
  sym == 256 ? w(s, 1544, 1) :
  huf_dec_lz(s, in_base, out_base, max_out, sym);

fn huf_dec_step(s:ints, i:int, in_base:int, out_base:int, max_out:int) -> ints =
  (r(s, 1544) != 0 || r(s, 1538) != 0 || r(s, 1541) != 0) ? s :
  huf_dec_dispatch(huf_dec_sym(s, in_base), in_base, out_base, max_out);

fn deflate_decode_stored(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 5 ? w(s, 1538, 1) :
  let slen = rd_u16le(s, in_base + 1) in
  let snlen = rd_u16le(s, in_base + 3) in
  (snlen != ((slen ^ 65535) & 65535)) ? w(s, 1538, 2) :
  slen > max_out ? w(w(s, 1541, 2), 1564, 1) :
  (5 + slen > in_len) ? w(s, 1538, 1) :
  w(w(copy_bytes(s, in_base + 5, out_base, slen), 1539, slen), 1538, 0);

fn deflate_fixed_finish(s:ints) -> ints =
  (r(s, 1538) != 0 || r(s, 1541) != 0) ? s :
  r(s, 1544) == 0 ? w(s, 1538, 8) : s;

fn deflate_decode_fixed(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  deflate_fixed_finish(iterate(huf_dec_step, max_out + 64, w(w(s, 1539, 0), 1544, 0), in_base, out_base, max_out));

fn deflate_dispatch(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  let btype = r(s, 1568) in
  btype == 0 ? deflate_decode_stored(s, in_base, in_len, out_base, max_out) :
  btype == 1 ? deflate_decode_fixed(s, in_base, in_len, out_base, max_out) :
  w(s, 1538, 3);

fn deflate_read_btype(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  deflate_dispatch(br_read_lsb(w(s, 1567, r(s, 1571)), in_base, 2, 1568), in_base, in_len, out_base, max_out);

fn deflate_decode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 1 ? w(w(w(w(s, 1538, 1), 1539, 0), 1541, 0), 1564, 0) :
  deflate_read_btype(br_read_bit(br_init(w(w(w(w(s, 1538, 0), 1539, 0), 1541, 0), 1564, 0), in_len), in_base), in_base, in_len, out_base, max_out);

// ---------------------------------------------------------------------------
// Part E: RFC 1952 GZIP wrap / unwrap with CRC-32 & ISIZE verification
// ---------------------------------------------------------------------------
fn gzip_write_frame(s:ints, in_len:int, out_base:int, crc:int) -> ints =
  let dlen = r(s, 1566) in
  let err = r(s, 1565) in
  w(w(
    wr_u32le(
      wr_u32le(
        w(w(w(w(w(w(w(w(w(w(s, out_base, 31), out_base + 1, 139), out_base + 2, 8), out_base + 3, 0), out_base + 4, 0), out_base + 5, 0), out_base + 6, 0), out_base + 7, 0), out_base + 8, 0), out_base + 9, 255),
        out_base + 10 + dlen, crc),
      out_base + 14 + dlen, in_len),
    1553, 18 + dlen),
    1550, err != 0 ? 5 : 0);

fn gzip_wrap_after_crc(s:ints, in_base:int, in_len:int, out_base:int, max_out:int, use_fixed:int) -> ints =
  let crc = r(s, 1542) in
  gzip_write_frame(
    use_fixed == 1 ?
      deflate_fixed_encode(s, in_base, in_len, out_base + 10, max_out - 18) :
      deflate_store_encode(s, in_base, in_len, out_base + 10, max_out - 18),
    in_len, out_base, crc);

fn gzip_wrap_mode(s:ints, in_base:int, in_len:int, out_base:int, max_out:int, use_fixed:int) -> ints =
  gzip_wrap_after_crc(crc32_compute(s, in_base, in_len), in_base, in_len, out_base, max_out, use_fixed);

fn gzip_check_trailer(s:ints, want_crc:int, want_isize:int, olen:int) -> ints =
  let got_crc = r(s, 1542) in
  let err = got_crc != want_crc ? 6 : (olen != want_isize ? 7 : 0) in
  w(w(w(s, 1551, got_crc), 1552, olen), 1550, err);

fn gzip_after_deflate(s:ints, in_base:int, in_len:int, out_base:int) -> ints =
  r(s, 1564) != 0 ? w(s, 1550, 8) :
  r(s, 1538) != 0 ? w(s, 1550, 5) :
  let olen = r(s, 1539) in
  let want_crc = rd_u32le(s, in_base + in_len - 8) in
  let want_isize = rd_u32le(s, in_base + in_len - 4) in
  gzip_check_trailer(crc32_compute(s, out_base, olen), want_crc, want_isize, olen);

fn gzip_unwrap(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 18 ? w(s, 1550, 1) :
  (r(s, in_base) & 255) != 31 ? w(s, 1550, 2) :
  (r(s, in_base + 1) & 255) != 139 ? w(s, 1550, 2) :
  (r(s, in_base + 2) & 255) != 8 ? w(s, 1550, 3) :
  ((r(s, in_base + 3) & 255) & 224) != 0 ? w(s, 1550, 4) :
  gzip_after_deflate(deflate_decode(w(w(s, 1550, 0), 1549, 10), in_base + 10, in_len - 18, out_base, max_out), in_base, in_len, out_base);

// ---------------------------------------------------------------------------
// Part F: PKZIP Zip-Slip Path Guard & Bomb / Oversize Guard
// ---------------------------------------------------------------------------
fn is_sep(b:int) -> int = (b == 47 || b == 92) ? 1 : 0;

fn path_scan_step(s:ints, i:int, base:int, len:int) -> ints =
  r(s, 1563) != 0 ? s :
  let b = r(s, base + i) & 255 in
  b == 0 ? w(s, 1563, 2) :
  is_sep(b) == 1 ?
    ((r(s, 1571) == 2 && r(s, 1572) == 2) ? w(s, 1563, 5) :
     w(w(s, 1571, 0), 1572, 0)) :
  w(w(s, 1571, r(s, 1571) + 1), 1572, r(s, 1572) + (b == 46 ? 1 : 0));

fn zip_path_finish(s:ints) -> ints =
  r(s, 1563) != 0 ? s :
  (r(s, 1571) == 2 && r(s, 1572) == 2) ? w(s, 1563, 5) : s;

fn zip_path_guard(s:ints, base:int, len:int) -> ints =
  len <= 0 ? w(s, 1563, 1) :
  is_sep(r(s, base) & 255) == 1 ? w(s, 1563, 3) :
  (len >= 2 && (r(s, base + 1) & 255) == 58) ? w(s, 1563, 4) :
  zip_path_finish(iterate(path_scan_step, len, w(w(w(s, 1563, 0), 1571, 0), 1572, 0), base, len));

fn zip_bomb_guard(s:ints, comp_size:int, uncomp_size:int) -> ints =
  (uncomp_size < 0 || uncomp_size > 4096 || comp_size < 0) ? w(s, 1564, 1) :
  (comp_size > 0 && uncomp_size > comp_size * 10) ? w(s, 1564, 2) :
  (comp_size == 0 && uncomp_size > 0) ? w(s, 1564, 2) :
  w(s, 1564, 0);

// ---------------------------------------------------------------------------
// Part G: PKZIP Local File Header (0x04034B50) & Central Directory (0x02014B50)
// ---------------------------------------------------------------------------
fn zip_write_lfh_hdr(s:ints, name_base:int, name_len:int, data_len:int, out_base:int, method:int, crc:int) -> ints =
  let comp_len = method == 8 ? r(s, 1566) : data_len in
  w(
    copy_bytes(
      wr_u16le(wr_u16le(
        wr_u32le(wr_u32le(wr_u32le(
          wr_u16le(wr_u16le(
            wr_u16le(wr_u16le(wr_u16le(
              w(w(w(w(s, out_base, 80), out_base + 1, 75), out_base + 2, 3), out_base + 3, 4),
              out_base + 4, 20), out_base + 6, 0), out_base + 8, method),
            out_base + 10, 0), out_base + 12, 0),
          out_base + 14, crc), out_base + 18, comp_len), out_base + 22, data_len),
        out_base + 26, name_len), out_base + 28, 0),
      name_base, out_base + 30, name_len),
    1562, 30 + name_len + comp_len);

fn zip_build_after_crc(s:ints, name_base:int, name_len:int, data_base:int, data_len:int, out_base:int, method:int) -> ints =
  let crc = r(s, 1542) in
  let payload_off = out_base + 30 + name_len in
  zip_write_lfh_hdr(
    method == 8 ?
      deflate_fixed_encode(s, data_base, data_len, payload_off, 256) :
      copy_bytes(s, data_base, payload_off, data_len),
    name_base, name_len, data_len, out_base, method, crc);

fn zip_build_lfh(s:ints, name_base:int, name_len:int, data_base:int, data_len:int, out_base:int, method:int) -> ints =
  zip_build_after_crc(crc32_compute(s, data_base, data_len), name_base, name_len, data_base, data_len, out_base, method);

fn zip_check_crc(s:ints, want_crc:int) -> ints =
  r(s, 1542) != want_crc ? w(s, 1554, 7) : w(s, 1554, 0);

fn zip_after_payload(s:ints, out_base:int, method:int, crc:int, uncomp_sz:int) -> ints =
  r(s, 1554) != 0 ? s :
  (method == 8 && (r(s, 1538) != 0 || r(s, 1541) != 0)) ? w(s, 1554, 6) :
  r(s, 1539) != uncomp_sz ? w(s, 1554, 8) :
  zip_check_crc(crc32_compute(s, out_base, r(s, 1539)), crc);

fn zip_after_bomb(s:ints, doff:int, out_base:int, max_out:int, method:int, crc:int, comp_sz:int, uncomp_sz:int) -> ints =
  r(s, 1564) != 0 ? w(s, 1554, 5) :
  zip_after_payload(
    method == 0 ?
      (uncomp_sz > max_out ? w(s, 1554, 5) : w(copy_bytes(w(s, 1561, doff), doff, out_base, comp_sz), 1539, comp_sz)) :
      deflate_decode(w(s, 1561, doff), doff, comp_sz, out_base, max_out),
    out_base, method, crc, uncomp_sz);

fn zip_after_path(s:ints, doff:int, out_base:int, max_out:int, method:int, crc:int, comp_sz:int, uncomp_sz:int) -> ints =
  r(s, 1563) != 0 ? w(s, 1554, 4) :
  zip_after_bomb(zip_bomb_guard(s, comp_sz, uncomp_sz), doff, out_base, max_out, method, crc, comp_sz, uncomp_sz);

fn zip_parse_lfh(s:ints, in_base:int, in_len:int, out_base:int, max_out:int) -> ints =
  in_len < 30 ? w(s, 1554, 1) :
  rd_u32le(s, in_base) != 67324752 ? w(s, 1554, 2) :
  let method = rd_u16le(s, in_base + 8) in
  let crc = rd_u32le(s, in_base + 14) in
  let comp_sz = rd_u32le(s, in_base + 18) in
  let uncomp_sz = rd_u32le(s, in_base + 22) in
  let name_len = rd_u16le(s, in_base + 26) in
  let extra_len = rd_u16le(s, in_base + 28) in
  (method != 0 && method != 8) ? w(s, 1554, 3) :
  (30 + name_len + extra_len + comp_sz > in_len) ? w(s, 1554, 1) :
  zip_after_path(
    zip_path_guard(
      w(w(w(w(w(w(w(s, 1554, 0), 1555, method), 1556, crc), 1557, comp_sz), 1558, uncomp_sz), 1559, name_len), 1560, extra_len),
      in_base + 30, name_len),
    in_base + 30 + name_len + extra_len, out_base, max_out, method, crc, comp_sz, uncomp_sz);

// CDH (0x02014B50 = 33639248) builder & cross-checker against parsed LFH state
fn zip_build_cdh(s:ints, name_base:int, name_len:int, out_base:int, method:int, crc:int, comp_sz:int, uncomp_sz:int, lfh_off:int) -> ints =
  w(
    copy_bytes(
      wr_u32le(wr_u32le(
        wr_u16le(wr_u16le(
          wr_u16le(wr_u16le(wr_u16le(
            wr_u32le(wr_u32le(wr_u32le(
              wr_u16le(wr_u16le(
                wr_u16le(wr_u16le(wr_u16le(wr_u16le(
                  w(w(w(w(s, out_base, 80), out_base + 1, 75), out_base + 2, 1), out_base + 3, 2),
                  out_base + 4, 20), out_base + 6, 20), out_base + 8, 0), out_base + 10, method),
                out_base + 12, 0), out_base + 14, 0),
              out_base + 16, crc), out_base + 20, comp_sz), out_base + 24, uncomp_sz),
            out_base + 28, name_len), out_base + 30, 0), out_base + 32, 0),
          out_base + 34, 0), out_base + 36, 0),
        out_base + 38, 0), out_base + 42, lfh_off),
      name_base, out_base + 46, name_len),
    1584, 46 + name_len);

fn zip_cdh_match(s:ints, method:int, crc:int, comp_sz:int, uncomp_sz:int, name_len:int) -> ints =
  r(s, 1564) != 0 ? w(s, 1577, 4) :
  (method != r(s, 1555) || crc != r(s, 1556) || comp_sz != r(s, 1557) || uncomp_sz != r(s, 1558) || name_len != r(s, 1559)) ?
    w(s, 1577, 5) : w(s, 1577, 0);

fn zip_cdh_after_path(s:ints, method:int, crc:int, comp_sz:int, uncomp_sz:int, name_len:int) -> ints =
  r(s, 1563) != 0 ? w(s, 1577, 3) :
  zip_cdh_match(zip_bomb_guard(s, comp_sz, uncomp_sz), method, crc, comp_sz, uncomp_sz, name_len);

fn zip_verify_cdh(s:ints, in_base:int, in_len:int) -> ints =
  in_len < 46 ? w(s, 1577, 1) :
  rd_u32le(s, in_base) != 33639248 ? w(s, 1577, 2) :
  let method = rd_u16le(s, in_base + 10) in
  let crc = rd_u32le(s, in_base + 16) in
  let comp_sz = rd_u32le(s, in_base + 20) in
  let uncomp_sz = rd_u32le(s, in_base + 24) in
  let name_len = rd_u16le(s, in_base + 28) in
  (46 + name_len > in_len) ? w(s, 1577, 1) :
  zip_cdh_after_path(zip_path_guard(w(s, 1577, 0), in_base + 46, name_len), method, crc, comp_sz, uncomp_sz, name_len);

// ---------------------------------------------------------------------------
// Test fixture loaders
// ---------------------------------------------------------------------------
fn load_123456789(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(s, base, 49), base+1, 50), base+2, 51), base+3, 52), base+4, 53), base+5, 54), base+6, 55), base+7, 56), base+8, 57);

fn load_hello(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(s, base, 104), base+1, 101), base+2, 108), base+3, 108), base+4, 111), base+5, 32), base+6, 119), base+7, 111), base+8, 114), base+9, 108), base+10, 100), base+11, 33);

fn load_pure_gs_16(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s, base, 80), base+1, 117), base+2, 114), base+3, 101), base+4, 45), base+5, 71), base+6, 83), base+7, 45), base+8, 65), base+9, 114), base+10, 99), base+11, 104), base+12, 105), base+13, 118), base+14, 101), base+15, 33);

fn load_safe_name(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s, base, 115), base+1, 97), base+2, 102), base+3, 101), base+4, 47), base+5, 102), base+6, 105), base+7, 108), base+8, 101), base+9, 46), base+10, 116), base+11, 120), base+12, 116);

fn load_dir_hello(s:ints, base:int) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(s, base, 100), base+1, 105), base+2, 114), base+3, 47), base+4, 104), base+5, 101), base+6, 108), base+7, 108), base+8, 111), base+9, 46), base+10, 116), base+11, 120), base+12, 116);

fn load_seq16_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 65 + i);

// Linear test helpers (never bind `sK` and use it twice!)
fn rec_crc(s:ints, id:int, want:int) -> ints = rec(s, id, r(s, 1542) == want ? 1 : 0);
fn rec_err(s:ints, id:int, slot:int, want:int) -> ints = rec(s, id, r(s, slot) == want ? 1 : 0);
fn rec_err_nz(s:ints, id:int, slot:int) -> ints = rec(s, id, r(s, slot) != 0 ? 1 : 0);
fn rec_rt(s:ints, id:int, err_slot:int, len_slot:int, want_len:int) -> ints =
  rec(s, id, (r(s, err_slot) == 0 && r(s, len_slot) == want_len && r(s, 1576) == 1) ? 1 : 0);
fn rec_rt0(s:ints, id:int, err_slot:int, len_slot:int) -> ints =
  rec(s, id, (r(s, err_slot) == 0 && r(s, len_slot) == 0) ? 1 : 0);

fn def_dec_from_len(s:ints, in_base:int, out_base:int, max_out:int) -> ints =
  deflate_decode(s, in_base, r(s, 1566), out_base, max_out);

fn gz_unw_from_len(s:ints, in_base:int, out_base:int, max_out:int) -> ints =
  gzip_unwrap(s, in_base, r(s, 1553), out_base, max_out);

fn zip_parse_from_len(s:ints, in_base:int, out_base:int, max_out:int) -> ints =
  zip_parse_lfh(s, in_base, r(s, 1562), out_base, max_out);

fn zip_cdh_from_lfh(s:ints, name_base:int, name_len:int, out_base:int) -> ints =
  zip_build_cdh(s, name_base, name_len, out_base, r(s, 1555), r(s, 1556), r(s, 1557), r(s, 1558), 0);

fn zip_verify_from_len(s:ints, in_base:int) -> ints =
  zip_verify_cdh(s, in_base, r(s, 1584));

fn flip_byte(s:ints, off:int, mask:int) -> ints =
  w(s, off, r(s, off) ^ mask);

fn flip_gz_crc(s:ints, gz_base:int) -> ints =
  flip_byte(s, gz_base + r(s, 1553) - 8, 1);

fn corrupt_gz_isize(s:ints, gz_base:int) -> ints =
  wr_u32le(s, gz_base + r(s, 1553) - 4, 99);

// ---------------------------------------------------------------------------
// Checks 1..10: CRC-32 & RFC 1951 DEFLATE
// ---------------------------------------------------------------------------
fn chk_01(s:ints) -> ints =
  rec_crc(crc32_compute(load_123456789(s, 0), 0, 9), 1, 0 - 873187034);

fn chk_02(s:ints) -> ints =
  rec_crc(crc32_compute(s, 0, 0), 2, 0);

fn chk_03(s:ints) -> ints =
  rec_rt(bytes_eq(def_dec_from_len(deflate_store_encode(iterate(load_seq16_step, 16, s, 0), 0, 16, 512, 64), 512, 1024, 64), 0, 1024, 16, 1576), 3, 1538, 1539, 16);

fn chk_04(s:ints) -> ints =
  rec_rt0(def_dec_from_len(deflate_store_encode(s, 0, 0, 512, 64), 512, 1024, 64), 4, 1538, 1539);

fn chk_05(s:ints) -> ints =
  rec_rt(bytes_eq(def_dec_from_len(deflate_fixed_encode(load_hello(s, 0), 0, 12, 512, 64), 512, 1024, 64), 0, 1024, 12, 1576), 5, 1538, 1539, 12);

fn chk_06(s:ints) -> ints =
  rec_rt(bytes_eq(def_dec_from_len(deflate_fixed_encode(w(w(w(w(w(w(s, 0, 0), 1, 127), 2, 128), 3, 143), 4, 144), 5, 255), 0, 6, 512, 64), 512, 1024, 64), 0, 1024, 6, 1576), 6, 1538, 1539, 6);

// Craft fixed-Huffman LZ77 stream: BFINAL=1, BTYPE=01, 'A'(65), 'B'(66), len=6(sym 260), dist=2(code 1), EOB(256)
// Expected output: "ABABABAB" (8 bytes)
fn chk_07_stream(s:ints) -> ints =
  bw_finish(
    huf_enc_sym(
      bw_bits_msb(
        huf_enc_sym(
          huf_enc_sym(huf_enc_sym(bw_bit(bw_bit(bw_bit(bw_init(s, 512, 64), 512, 64, 1), 512, 64, 1), 512, 64, 0), 512, 64, 65), 512, 64, 66),
          512, 64, 260),
        512, 64, 1, 5),
      512, 64, 256));

fn chk_07(s:ints) -> ints =
  rec_rt(
    bytes_eq(
      w(w(w(w(w(w(w(w(def_dec_from_len(chk_07_stream(s), 512, 1024, 64), 2048, 65), 2049, 66), 2050, 65), 2051, 66), 2052, 65), 2053, 66), 2054, 65), 2055, 66),
      2048, 1024, 8, 1576),
    7, 1538, 1539, 8);

// NEG: invalid DEFLATE block type 3 (bits 111 = 0x07)
fn chk_08(s:ints) -> ints =
  rec_err(deflate_decode(w(s, 512, 7), 512, 1, 1024, 64), 8, 1538, 3);

// NEG: truncated DEFLATE stored header (only 3 bytes)
fn chk_09(s:ints) -> ints =
  rec_err(deflate_decode(w(w(w(s, 512, 1), 513, 10), 514, 0), 512, 3, 1024, 64), 9, 1538, 1);

// NEG: truncated DEFLATE fixed Huffman stream (no EOB)
fn chk_10(s:ints) -> ints =
  rec_err_nz(def_dec_from_len(bw_finish(huf_enc_sym(bw_bit(bw_bit(bw_bit(bw_init(s, 512, 64), 512, 64, 1), 512, 64, 1), 512, 64, 0), 512, 64, 65)), 512, 1024, 64), 10, 1538);

// ---------------------------------------------------------------------------
// Checks 11..18: RFC 1952 GZIP wrap/unwrap & fail-closed negative vectors
// ---------------------------------------------------------------------------
fn chk_11(s:ints) -> ints =
  rec_rt(bytes_eq(gz_unw_from_len(gzip_wrap_mode(load_pure_gs_16(s, 0), 0, 16, 1792, 128, 0), 1792, 1024, 64), 0, 1024, 16, 1576), 11, 1550, 1552, 16);

fn chk_12(s:ints) -> ints =
  rec_rt(bytes_eq(gz_unw_from_len(gzip_wrap_mode(load_hello(s, 0), 0, 12, 1792, 128, 1), 1792, 1024, 64), 0, 1024, 12, 1576), 12, 1550, 1552, 12);

fn chk_13(s:ints) -> ints =
  rec_rt0(gz_unw_from_len(gzip_wrap_mode(s, 0, 0, 1792, 128, 1), 1792, 1024, 64), 13, 1550, 1552);

// NEG: 1-bit flip in stored payload -> CRC32 mismatch (err=6)
fn chk_14(s:ints) -> ints =
  rec_err(gz_unw_from_len(flip_byte(gzip_wrap_mode(load_pure_gs_16(s, 0), 0, 16, 1792, 128, 0), 1792 + 15, 1), 1792, 1024, 64), 14, 1550, 6);

// NEG: 1-bit flip in CRC32 trailer -> CRC32 mismatch (err=6)
fn chk_15(s:ints) -> ints =
  rec_err(gz_unw_from_len(flip_gz_crc(gzip_wrap_mode(load_hello(s, 0), 0, 12, 1792, 128, 1), 1792), 1792, 1024, 64), 15, 1550, 6);

// NEG: ISIZE mismatch (err=7)
fn chk_16(s:ints) -> ints =
  rec_err(gz_unw_from_len(corrupt_gz_isize(gzip_wrap_mode(load_hello(s, 0), 0, 12, 1792, 128, 1), 1792), 1792, 1024, 64), 16, 1550, 7);

// NEG: truncated GZIP trailer (err=1)
fn chk_17(s:ints) -> ints =
  rec_err(gzip_unwrap(gzip_wrap_mode(load_pure_gs_16(s, 0), 0, 16, 1792, 128, 0), 1792, 12, 1024, 64), 17, 1550, 1);

// NEG: bad GZIP magic byte (err=2)
fn chk_18(s:ints) -> ints =
  rec_err(gz_unw_from_len(w(gzip_wrap_mode(load_hello(s, 0), 0, 12, 1792, 128, 1), 1792, 32), 1792, 1024, 64), 18, 1550, 2);

// ---------------------------------------------------------------------------
// Checks 19..28: PKZIP LFH / CDH & Security Guards
// ---------------------------------------------------------------------------
fn chk_19(s:ints) -> ints =
  rec_rt(bytes_eq(zip_parse_from_len(zip_build_lfh(load_pure_gs_16(load_safe_name(s, 0), 64), 0, 13, 64, 16, 1792, 0), 1792, 1024, 64), 64, 1024, 16, 1576), 19, 1554, 1539, 16);

fn chk_20(s:ints) -> ints =
  rec_rt(bytes_eq(zip_parse_from_len(zip_build_lfh(load_hello(load_dir_hello(s, 0), 64), 0, 13, 64, 12, 1792, 8), 1792, 1024, 64), 64, 1024, 12, 1576), 20, 1554, 1539, 12);

fn chk_21(s:ints) -> ints =
  rec_err(zip_verify_from_len(zip_cdh_from_lfh(zip_parse_from_len(zip_build_lfh(load_hello(load_dir_hello(s, 0), 64), 0, 13, 64, 12, 1792, 8), 1792, 1024, 64), 0, 13, 2048), 2048), 21, 1577, 0);

// NEG: zip-slip "../etc"
fn chk_22(s:ints) -> ints =
  rec_err(zip_path_guard(w(w(w(w(w(w(s, 0, 46), 1, 46), 2, 47), 3, 101), 4, 116), 5, 99), 0, 6), 22, 1563, 5);

// NEG: zip-slip "sub/../xa"
fn chk_23(s:ints) -> ints =
  rec_err(zip_path_guard(w(w(w(w(w(w(w(w(w(s, 0, 115), 1, 117), 2, 98), 3, 47), 4, 46), 5, 46), 6, 47), 7, 120), 8, 97), 0, 9), 23, 1563, 5);

// NEG: absolute path "/etc"
fn chk_24(s:ints) -> ints =
  rec_err(zip_path_guard(w(w(w(w(s, 0, 47), 1, 101), 2, 116), 3, 99), 0, 4), 24, 1563, 3);

// NEG: NUL byte in filename "a\0bc"
fn chk_25(s:ints) -> ints =
  rec_err(zip_path_guard(w(w(w(w(s, 0, 97), 1, 0), 2, 98), 3, 99), 0, 4), 25, 1563, 2);

// NEG: compression-ratio bomb (comp=10, uncomp=1000, ratio 100x > 10x)
fn chk_26(s:ints) -> ints =
  rec_err(zip_bomb_guard(s, 10, 1000), 26, 1564, 2);

// NEG: oversize uncompressed limit (uncomp=65536 > 4096)
fn chk_27(s:ints) -> ints =
  rec_err(zip_bomb_guard(s, 10000, 65536), 27, 1564, 1);

// NEG: DEFLATE stored NLEN != ~LEN mismatch (err=2)
fn chk_28(s:ints) -> ints =
  rec_err(def_dec_from_len(flip_byte(deflate_store_encode(load_hello(s, 0), 0, 12, 512, 64), 515, 255), 512, 1024, 64), 28, 1538, 2);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_deflate(s:ints) -> ints =
  chk_10(chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s))))))))));

fn run_gzip(s:ints) -> ints =
  chk_18(chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(s))))))));

fn run_zip(s:ints) -> ints =
  chk_28(chk_27(chk_26(chk_25(chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(s))))))))));

fn finish(s:ints) -> ints =
  let d_ok = r(s, 1599) == 10 ? 1 : 0 in
  let g_ok = r(s, 1598) == 8 ? 1 : 0 in
  let z_ok = r(s, 1597) == 10 ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 28 && total == 28 && d_ok == 1 && g_ok == 1 && z_ok == 1) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, d_ok), 7941, g_ok), 7942, z_ok), 7943, 1095909978);

fn summarize(s:ints) -> ints =
  finish(
    iterate(sum_range_step, 10,
      w(iterate(sum_range_step, 8,
          w(iterate(sum_range_step, 10, w(s, 1599, 0), 7944, 1599), 1598, 0),
          7954, 1598),
        1597, 0),
      7962, 1597));

fn main(s:ints) -> ints =
  summarize(run_zip(run_gzip(run_deflate(zero_range(s, 7936, 48)))));
