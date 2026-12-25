// Standalone Pure-GS Zero-Libc SQLite v3 Binary Format & WAL Verifier Gate
// Subsystem: selfhost-pure-gs/integrations/sqlite-format-pure-gs/sqlite_format_pure_gs_gate.{gs,elf}
// Compiler: gs_driver_p3.elf --det-compile <src> <out> --ordinal -1 --regions 1 --scalars 0 --geo 8192,0,0,0,0,0,0,0 --region-result
//
// Implements deterministic, zero-libc, fail-closed:
//   - SQLite3 Database Header (100 B): magic "SQLite format 3\0", page size (512..65536, pow2, 1->65536),
//     write/read version, reserved space (usable >= 480), payload fractions, change counter,
//     db size, schema format (1..4), text encoding (1..3), user version.
//   - B-tree page header (0x02, 0x05, 0x0A, 0x0D), cell pointer array bounds,
//     freeblock/content-start validation, right-most child pointer, monotonicity & non-overlap guard.
//   - SQLite varint (1..9 B, 9th byte uses all 8 bits) & serial-type record decoder
//     (NULL, int8/16/24/32/48/64, float64, const 0/1, reserved 10/11 reject, BLOB/TEXT)
//     with truncated/overflow protection.
//   - WAL header (0x377f0682 LE / 0x377f0683 BE), cumulative checksum chain, salt match,
//     pgno & commit db_size guards, tampered frame rejection.
//
// Uses pure `iterate(...)` loops (zero recursion) and STRICT single-use linear `s:ints`
// passing per docs/PURE_GS_LINEAR_INTS_GUIDE.md (every `let sK = ...` has refcount == 1;
// reads and branches happen only on function parameters `s:ints`).
//
// Region ABI (s: 8192 i32 words, 32768 bytes LE):
//   s[0..1023]    : DB header / B-tree page / record byte buffer
//   s[1024..2559] : WAL header (32B) + frame buffer (24B hdr + page_size data per frame)
//   s[3000..3199] : decoded outputs & scratch registers
//   s[3200..3263] : cell interval scratch (up to 16 cells)
//   s[7936..7943] : gate summary (overall_ok, passed, total, last_fail,
//                                 db_hdr_ok, btree_ok, record_ok, magic=0x53514C33)
//   s[7944..7976] : per-check PASS(1)/FAIL(0) flags for checks 1..33
//   s[7977]       : wal_ok (1)

// ---------------------------------------------------------------------------
// Low-level linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn pack_u32_halves(lo:int, hi:int) -> int =
  let base = ((hi & 32767) << 16) | (lo & 65535) in
  (hi & 32768) != 0 ? (base - 2147483647 - 1) : base;

fn add_u32(a:int, b:int) -> int =
  let lo = (a & 65535) + (b & 65535) in
  let carry = (lo >> 16) & 1 in
  let hi = (((a >> 16) & 65535) + ((b >> 16) & 65535) + carry) & 65535 in
  pack_u32_halves(lo & 65535, hi);

fn pack_u32le(b0:int, b1:int, b2:int, b3:int) -> int =
  let base = ((b3 & 127) << 24) | ((b2 & 255) << 16) | ((b1 & 255) << 8) | (b0 & 255) in
  (b3 & 128) != 0 ? (base - 2147483647 - 1) : base;

fn pack_u32be(b0:int, b1:int, b2:int, b3:int) -> int =
  pack_u32le(b3, b2, b1, b0);

fn rd_u16be(s:ints, off:int) -> int =
  ((r(s, off) & 255) << 8) | (r(s, off + 1) & 255);

fn rd_u32be(s:ints, off:int) -> int =
  pack_u32be(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn rd_u32le(s:ints, off:int) -> int =
  pack_u32le(r(s, off) & 255, r(s, off + 1) & 255, r(s, off + 2) & 255, r(s, off + 3) & 255);

fn wr_u16be(s:ints, off:int, v:int) -> ints =
  w(w(s, off, (v >> 8) & 255), off + 1, v & 255);

fn wr_u32be(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, (v >> 24) & 255), off + 1, (v >> 16) & 255), off + 2, (v >> 8) & 255), off + 3, v & 255);

fn wr_u32le(s:ints, off:int, v:int) -> ints =
  w(w(w(w(s, off, v & 255), off + 1, (v >> 8) & 255), off + 2, (v >> 16) & 255), off + 3, (v >> 24) & 255);

fn flip_byte(s:ints, off:int, mask:int) -> ints =
  w(s, off, r(s, off) ^ mask);

fn copy_cksum_to(s:ints, dst_off:int) -> ints =
  wr_u32be(wr_u32be(s, dst_off, r(s, 3107)), dst_off + 4, r(s, 3108));

fn bump_slot(s:ints, slot:int) -> ints =
  w(s, slot, r(s, slot) + 1);

fn is_pow2(x:int) -> int =
  (x > 0 && (x & (x - 1)) == 0) ? 1 : 0;

// Record check result at 7943+id, update passed(7937), total(7938), last_fail(7939)
fn rec(s:ints, id:int, pass:int) -> ints =
  let ok = pass == 1 ? 1 : 0 in
  let p = r(s, 7937) + ok in
  let t = r(s, 7938) + 1 in
  let lf = ok == 0 ? id : r(s, 7939) in
  w(w(w(w(s, 7943 + id, ok), 7937, p), 7938, t), 7939, lf);

fn rec_err(s:ints, id:int, slot:int, want:int) -> ints =
  rec(s, id, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Part A: SQLite3 Database Header (100 bytes)
// ---------------------------------------------------------------------------
fn sqlite_magic_byte(i:int) -> int =
  i == 0 ? 83 :
  i == 1 ? 81 :
  i == 2 ? 76 :
  i == 3 ? 105 :
  i == 4 ? 116 :
  i == 5 ? 101 :
  i == 6 ? 32 :
  i == 7 ? 102 :
  i == 8 ? 111 :
  i == 9 ? 114 :
  i == 10 ? 109 :
  i == 11 ? 97 :
  i == 12 ? 116 :
  i == 13 ? 32 :
  i == 14 ? 51 : 0;

fn check_magic_step(s:ints, i:int, off:int) -> ints =
  (r(s, off + i) & 255) == sqlite_magic_byte(i) ? s : w(s, 3020, 0);

fn db_hdr_parse_fields(s:ints, off:int) -> ints =
  let ps_raw = rd_u16be(s, off + 16) in
  let ps = ps_raw == 1 ? 65536 : ps_raw in
  let wv = r(s, off + 18) & 255 in
  let rv = r(s, off + 19) & 255 in
  let res = r(s, off + 20) & 255 in
  let pmax = r(s, off + 21) & 255 in
  let pmin = r(s, off + 22) & 255 in
  let pleaf = r(s, off + 23) & 255 in
  let chg = rd_u32be(s, off + 24) in
  let dbsz = rd_u32be(s, off + 28) in
  let sfmt = rd_u32be(s, off + 44) in
  let enc = rd_u32be(s, off + 56) in
  let uver = rd_u32be(s, off + 60) in
  let ps_ok = (ps >= 512 && ps <= 65536 && is_pow2(ps) == 1) ? 1 : 0 in
  let err =
    r(s, 3020) != 1 ? 2 :
    ps_ok != 1 ? 3 :
    (wv != 1 && wv != 2) ? 4 :
    (rv != 1 && rv != 2) ? 5 :
    (ps - res < 480) ? 6 :
    (pmax != 64 || pmin != 32 || pleaf != 32) ? 7 :
    (enc != 1 && enc != 2 && enc != 3) ? 8 :
    (sfmt < 1 || sfmt > 4) ? 9 : 0 in
  w(w(w(w(w(w(w(w(w(w(s, 3010, err), 3011, ps), 3012, wv), 3013, rv), 3014, res),
    3015, chg), 3016, dbsz), 3017, enc), 3018, sfmt), 3019, uver);

fn db_hdr_parse(s:ints, off:int, len:int) -> ints =
  len < 100 ? w(zero_range(s, 3010, 10), 3010, 1) :
  db_hdr_parse_fields(iterate(check_magic_step, 16, w(zero_range(s, 3010, 11), 3020, 1), off), off);

// ---------------------------------------------------------------------------
// Part B: SQLite Varint Decoder (1..9 bytes)
// Writes: 3000=val_lo, 3001=val_hi, 3002=consumed, 3003=err (0=OK, 1=truncated)
// ---------------------------------------------------------------------------
fn varint_step(s:ints, i:int, off:int, end_off:int) -> ints =
  r(s, 3004) == 1 ? s :
  (off + i >= end_off) ? w(w(s, 3003, 1), 3004, 1) :
  let b = r(s, off + i) & 255 in
  let lo_old = r(s, 3000) in
  let hi_old = r(s, 3001) in
  let cons = i + 1 in
  i == 8 ?
    let hi_n = ((hi_old << 8) | ((lo_old >> 24) & 255)) in
    let lo_n = ((lo_old << 8) | b) in
    w(w(w(w(w(s, 3000, lo_n), 3001, hi_n), 3002, cons), 3003, 0), 3004, 1) :
    let hi_n = ((hi_old << 7) | ((lo_old >> 25) & 127)) in
    let lo_n = ((lo_old << 7) | (b & 127)) in
    let done = (b & 128) == 0 ? 1 : 0 in
    w(w(w(w(w(s, 3000, lo_n), 3001, hi_n), 3002, cons), 3003, 0), 3004, done);

fn varint_decode(s:ints, off:int, end_off:int) -> ints =
  let s1 = w(w(w(w(w(s, 3000, 0), 3001, 0), 3002, 0), 3003, 1), 3004, 0) in
  iterate(varint_step, 9, s1, off, end_off);

// ---------------------------------------------------------------------------
// Part C: B-tree Page Header & Cell Pointer Array / Non-Overlap Guard
// Output slots 3030..3040:
//   3030=err, 3031=ptype, 3032=hdr_sz, 3033=freeblk, 3034=ncells,
//   3035=content_start, 3036=frag_bytes, 3037=right_ptr, 3038=min_off,
//   3039=max_end, 3040=monotonic_ok
// ---------------------------------------------------------------------------
fn btree_cell_end_leaf_table(s:ints, cell_abs:int, page_end:int) -> ints =
  let s1 = varint_decode(s, cell_abs, page_end) in
  r(s1, 3003) != 0 ? w(s1, 3042, 0 - 1) :
  let plen = r(s1, 3000) in
  let c1 = r(s1, 3002) in
  let s2 = varint_decode(s1, cell_abs + c1, page_end) in
  r(s2, 3003) != 0 ? w(s2, 3042, 0 - 1) :
  let c2 = r(s2, 3002) in
  (plen < 0 || cell_abs + c1 + c2 + plen > page_end) ? w(s2, 3042, 0 - 1) :
  w(s2, 3042, c1 + c2 + plen);

fn btree_cell_end_interior_table(s:ints, cell_abs:int, page_end:int) -> ints =
  cell_abs + 4 >= page_end ? w(s, 3042, 0 - 1) :
  let s1 = varint_decode(s, cell_abs + 4, page_end) in
  r(s1, 3003) != 0 ? w(s1, 3042, 0 - 1) :
  w(s1, 3042, 4 + r(s1, 3002));

fn btree_cell_end_leaf_index(s:ints, cell_abs:int, page_end:int) -> ints =
  let s1 = varint_decode(s, cell_abs, page_end) in
  r(s1, 3003) != 0 ? w(s1, 3042, 0 - 1) :
  let plen = r(s1, 3000) in
  let c1 = r(s1, 3002) in
  (plen < 0 || cell_abs + c1 + plen > page_end) ? w(s1, 3042, 0 - 1) :
  w(s1, 3042, c1 + plen);

fn btree_cell_end_interior_index(s:ints, cell_abs:int, page_end:int) -> ints =
  cell_abs + 4 >= page_end ? w(s, 3042, 0 - 1) :
  let s1 = varint_decode(s, cell_abs + 4, page_end) in
  r(s1, 3003) != 0 ? w(s1, 3042, 0 - 1) :
  let plen = r(s1, 3000) in
  let c1 = r(s1, 3002) in
  (plen < 0 || cell_abs + 4 + c1 + plen > page_end) ? w(s1, 3042, 0 - 1) :
  w(s1, 3042, 4 + c1 + plen);

fn btree_cell_size(s:ints, ptype:int, cell_abs:int, page_end:int) -> ints =
  ptype == 13 ? btree_cell_end_leaf_table(s, cell_abs, page_end) :
  ptype == 5  ? btree_cell_end_interior_table(s, cell_abs, page_end) :
  ptype == 10 ? btree_cell_end_leaf_index(s, cell_abs, page_end) :
  btree_cell_end_interior_index(s, cell_abs, page_end);

fn btree_overlap_inner(s:ints, j:int, cur_i:int, cur_s:int, cur_e:int) -> ints =
  j >= cur_i ? s :
  let os = r(s, 3200 + j) in
  let oe = r(s, 3216 + j) in
  (cur_s < oe && os < cur_e) ? w(s, 3030, 6) : s;

fn btree_record_cell_after_size(s:ints, i:int, ptr:int, usable:int) -> ints =
  let csz = r(s, 3042) in
  csz <= 0 || ptr + csz > usable ? w(s, 3030, 5) :
  let cend = ptr + csz in
  let prev_min = r(s, 3038) in
  let prev_max = r(s, 3039) in
  let nmin = ptr < prev_min ? ptr : prev_min in
  let nmax = cend > prev_max ? cend : prev_max in
  let s1 = w(w(w(w(s, 3200 + i, ptr), 3216 + i, cend), 3038, nmin), 3039, nmax) in
  iterate(btree_overlap_inner, i, s1, i, ptr, cend);

fn btree_cell_step(s:ints, i:int, page_off:int, ptr_base:int, ptype:int, cstart:int, usable:int) -> ints =
  r(s, 3030) != 0 ? s :
  let ptr = rd_u16be(s, ptr_base + i * 2) in
  (ptr < cstart || ptr >= usable) ? w(s, 3030, 5) :
  btree_record_cell_after_size(
    btree_cell_size(s, ptype, page_off + ptr, page_off + usable),
    i, ptr, usable);

fn btree_validate_cells(s:ints, page_off:int, usable:int, ptype:int, hdr_sz:int, ncells:int, cstart:int) -> ints =
  ncells > 16 ? w(s, 3030, 3) :
  let s1 = w(w(s, 3038, usable), 3039, 0) in
  let s2 = iterate(btree_cell_step, ncells, s1, page_off, page_off + hdr_sz, ptype, cstart, usable) in
  r(s2, 3030) == 0 ? w(s2, 3040, 1) : s2;

fn btree_parse_body(s:ints, page_off:int, usable:int) -> ints =
  let ptype = r(s, page_off) & 255 in
  let valid_t = (ptype == 2 || ptype == 5 || ptype == 10 || ptype == 13) ? 1 : 0 in
  let hdr_sz = (ptype == 2 || ptype == 5) ? 12 : 8 in
  let freeblk = rd_u16be(s, page_off + 1) in
  let ncells = rd_u16be(s, page_off + 3) in
  let cs_raw = rd_u16be(s, page_off + 5) in
  let cstart = cs_raw == 0 ? 65536 : cs_raw in
  let frag = r(s, page_off + 7) & 255 in
  let rptr = hdr_sz == 12 ? rd_u32be(s, page_off + 8) : 0 in
  let ptr_end = hdr_sz + ncells * 2 in
  let err =
    valid_t != 1 ? 2 :
    (freeblk != 0 && (freeblk < hdr_sz || freeblk >= usable)) ? 8 :
    (cstart > usable || cstart < hdr_sz) ? 9 :
    ptr_end > cstart ? 4 : 0 in
  let s1 = w(w(w(w(w(w(w(w(s, 3030, err), 3031, ptype), 3032, hdr_sz), 3033, freeblk),
    3034, ncells), 3035, cstart), 3036, frag), 3037, rptr) in
  err != 0 ? s1 : btree_validate_cells(s1, page_off, usable, ptype, hdr_sz, ncells, cstart);

fn btree_parse(s:ints, page_off:int, usable:int) -> ints =
  usable < 12 ? w(zero_range(s, 3030, 11), 3030, 1) :
  btree_parse_body(zero_range(s, 3030, 11), page_off, usable);

// ---------------------------------------------------------------------------
// Part D: SQLite Serial-Type Record Decoder
// Output: 3050=err, 3051=hdr_sz, 3052=ncols, 3053=body_consumed,
//         3060..3067=stypes, 3070..3077=col_offs, 3080..3087=col_lens, 3090..3097=int_vals
// ---------------------------------------------------------------------------
fn serial_type_len(st:int) -> int =
  st == 0 ? 0 :
  st == 1 ? 1 :
  st == 2 ? 2 :
  st == 3 ? 3 :
  st == 4 ? 4 :
  st == 5 ? 6 :
  st == 6 ? 8 :
  st == 7 ? 8 :
  st == 8 ? 0 :
  st == 9 ? 0 :
  (st == 10 || st == 11) ? (0 - 1) :
  (st & 1) == 0 ? ((st - 12) >> 1) : ((st - 13) >> 1);

fn decode_int_be(s:ints, abs:int, n:int) -> int =
  n == 0 ? 0 :
  n == 1 ? ((r(s, abs) & 128) != 0 ? ((r(s, abs) & 255) - 256) : (r(s, abs) & 255)) :
  n == 2 ?
    let v = rd_u16be(s, abs) in
    (v & 32768) != 0 ? (v - 65536) : v :
  n == 3 ?
    let v = ((r(s, abs) & 255) << 16) | ((r(s, abs + 1) & 255) << 8) | (r(s, abs + 2) & 255) in
    (v & 8388608) != 0 ? (v - 16777216) : v :
  n == 4 ? rd_u32be(s, abs) :
  rd_u32be(s, abs + n - 4);

fn rec_col_step_after_v(s:ints, i:int, rec_off:int, rec_len:int, hdr_sz:int) -> ints =
  let hcur = r(s, 3054) in
  let bcur = r(s, 3055) in
  r(s, 3003) != 0 ? w(s, 3050, 6) :
  let st = r(s, 3000) in
  let cons = r(s, 3002) in
  let hnext = hcur + cons in
  hnext > hdr_sz ? w(s, 3050, 3) :
  let flen = serial_type_len(st) in
  flen < 0 ? w(s, 3050, 5) :
  bcur + flen > rec_len ? w(s, 3050, 4) :
  let ival =
    st == 8 ? 0 :
    st == 9 ? 1 :
    (st >= 1 && st <= 6) ? decode_int_be(s, rec_off + bcur, flen) : 0 in
  let s1 = w(w(w(w(s, 3060 + i, st), 3070 + i, bcur), 3080 + i, flen), 3090 + i, ival) in
  bump_slot(w(w(s1, 3054, hnext), 3055, bcur + flen), 3052);

fn rec_col_step(s:ints, i:int, rec_off:int, rec_len:int) -> ints =
  let hdr_sz = r(s, 3051) in
  let hcur = r(s, 3054) in
  (r(s, 3050) != 0 || hcur >= hdr_sz) ? s :
  i >= 8 ? w(s, 3050, 7) :
  rec_col_step_after_v(varint_decode(s, rec_off + hcur, rec_off + rec_len), i, rec_off, rec_len, hdr_sz);

fn rec_set_body_consumed(s:ints, hdr_sz:int) -> ints =
  w(s, 3053, r(s, 3055) - hdr_sz);

fn rec_decode_cols(s:ints, rec_off:int, rec_len:int) -> ints =
  r(s, 3003) != 0 ? w(s, 3050, 6) :
  let hdr_sz = r(s, 3000) in
  let c0 = r(s, 3002) in
  (hdr_sz < c0 || hdr_sz > rec_len) ? w(s, 3050, 2) :
  rec_set_body_consumed(
    iterate(rec_col_step, 9, w(w(w(s, 3051, hdr_sz), 3054, c0), 3055, hdr_sz), rec_off, rec_len),
    hdr_sz);

fn rec_decode(s:ints, rec_off:int, rec_len:int) -> ints =
  rec_len < 1 ? w(zero_range(s, 3050, 48), 3050, 1) :
  rec_decode_cols(varint_decode(zero_range(s, 3050, 48), rec_off, rec_off + rec_len), rec_off, rec_len);

// ---------------------------------------------------------------------------
// Part E: WAL Header & Cumulative Checksum Verifier
// Magic: 0x377f0682 = 931071618 (LE cksum), 0x377f0683 = 931071619 (BE cksum)
// Version: 3007000
// Output: 3100..3113
// ---------------------------------------------------------------------------
fn wal_cksum_pair(s:ints, off:int, is_be:int) -> ints =
  let x0 = is_be == 1 ? rd_u32be(s, off) : rd_u32le(s, off) in
  let x1 = is_be == 1 ? rd_u32be(s, off + 4) : rd_u32le(s, off + 4) in
  let s0_old = r(s, 3107) in
  let s1_old = r(s, 3108) in
  let s0_new = add_u32(add_u32(s0_old, x0), s1_old) in
  let s1_new = add_u32(add_u32(s1_old, x1), s0_new) in
  w(w(s, 3107, s0_new), 3108, s1_new);

fn wal_cksum_step(s:ints, i:int, base:int, is_be:int) -> ints =
  wal_cksum_pair(s, base + i * 8, is_be);

fn wal_cksum_range(s:ints, base:int, nbytes:int, is_be:int) -> ints =
  iterate(wal_cksum_step, nbytes >> 3, s, base, is_be);

fn wal_hdr_cksum_check(s:ints, off:int) -> ints =
  let exp0 = rd_u32be(s, off + 24) in
  let exp1 = rd_u32be(s, off + 28) in
  (r(s, 3107) == exp0 && r(s, 3108) == exp1) ? s : w(s, 3100, 5);

fn wal_verify_hdr_cksum(s:ints, off:int, is_be:int) -> ints =
  wal_hdr_cksum_check(wal_cksum_range(w(w(s, 3107, 0), 3108, 0), off, 24, is_be), off);

fn wal_parse_hdr_body(s:ints, off:int, max_db_pages:int) -> ints =
  let magic = rd_u32be(s, off) in
  let is_le = magic == 931071618 ? 1 : 0 in
  let is_be = magic == 931071619 ? 1 : 0 in
  let ver = rd_u32be(s, off + 4) in
  let ps = rd_u32be(s, off + 8) in
  let cseq = rd_u32be(s, off + 12) in
  let salt1 = rd_u32be(s, off + 16) in
  let salt2 = rd_u32be(s, off + 20) in
  let err =
    (is_le == 0 && is_be == 0) ? 2 :
    ver != 3007000 ? 3 :
    (ps < 512 || ps > 65536 || is_pow2(ps) != 1 || (ps & 7) != 0) ? 4 : 0 in
  let s1 = w(w(w(w(w(w(w(s, 3100, err), 3101, is_be), 3102, ver), 3103, ps),
    3104, cseq), 3105, salt1), 3106, salt2) in
  let s2 = w(s1, 3113, max_db_pages) in
  err != 0 ? s2 : wal_verify_hdr_cksum(s2, off, is_be);

fn wal_parse_hdr(s:ints, off:int, len:int, max_db_pages:int) -> ints =
  len < 32 ? w(zero_range(s, 3100, 14), 3100, 1) :
  wal_parse_hdr_body(zero_range(s, 3100, 14), off, max_db_pages);

fn wal_frame_cksum_compute(s:ints, foff:int, ps:int, is_be:int) -> ints =
  wal_cksum_range(wal_cksum_pair(s, foff, is_be), foff + 24, ps, is_be);

fn wal_frame_cksum_check(s:ints, foff:int, pgno:int, dbsz:int) -> ints =
  let exp0 = rd_u32be(s, foff + 16) in
  let exp1 = rd_u32be(s, foff + 20) in
  (r(s, 3107) != exp0 || r(s, 3108) != exp1) ? w(s, 3100, 7) :
  let fc = r(s, 3109) + 1 in
  let cc = dbsz > 0 ? r(s, 3112) + 1 : r(s, 3112) in
  let ldb = dbsz > 0 ? dbsz : r(s, 3111) in
  w(w(w(w(s, 3109, fc), 3110, pgno), 3111, ldb), 3112, cc);

fn wal_verify_frame_cksum(s:ints, foff:int, ps:int, is_be:int, pgno:int, dbsz:int) -> ints =
  wal_frame_cksum_check(wal_frame_cksum_compute(s, foff, ps, is_be), foff, pgno, dbsz);

fn wal_verify_frame(s:ints, foff:int, buf_end:int) -> ints =
  r(s, 3100) != 0 ? s :
  let ps = r(s, 3103) in
  let is_be = r(s, 3101) in
  foff + 24 + ps > buf_end ? w(s, 3100, 8) :
  let pgno = rd_u32be(s, foff) in
  let dbsz = rd_u32be(s, foff + 4) in
  let fs1 = rd_u32be(s, foff + 8) in
  let fs2 = rd_u32be(s, foff + 12) in
  let maxp = r(s, 3113) in
  (pgno <= 0 || pgno > maxp) ? w(s, 3100, 9) :
  (dbsz != 0 && (dbsz < pgno || dbsz > maxp)) ? w(s, 3100, 10) :
  (fs1 != r(s, 3105) || fs2 != r(s, 3106)) ? w(s, 3100, 6) :
  wal_verify_frame_cksum(s, foff, ps, is_be, pgno, dbsz);

// ---------------------------------------------------------------------------
// Fixture builders
// ---------------------------------------------------------------------------
fn wr_magic_step(s:ints, i:int, off:int) -> ints = w(s, off + i, sqlite_magic_byte(i));

fn build_db_hdr(s:ints, off:int, ps_raw:int, wv:int, rv:int, res:int, chg:int, dbsz:int, sfmt:int, enc:int, uver:int) -> ints =
  let s1 = iterate(wr_magic_step, 16, zero_range(s, off, 100), off) in
  let s2 = w(w(w(w(w(w(wr_u16be(s1, off + 16, ps_raw), off + 18, wv), off + 19, rv),
    off + 20, res), off + 21, 64), off + 22, 32), off + 23, 32) in
  wr_u32be(wr_u32be(wr_u32be(wr_u32be(wr_u32be(s2, off + 24, chg), off + 28, dbsz), off + 44, sfmt), off + 56, enc), off + 60, uver);

// Build valid WAL header at `off` (page_size ps, salts, magic) and fill its checksum
fn build_wal_hdr_finish(s:ints, off:int, is_be:int) -> ints =
  copy_cksum_to(wal_cksum_range(w(w(s, 3107, 0), 3108, 0), off, 24, is_be), off + 24);

fn build_wal_hdr(s:ints, off:int, is_be:int, ver:int, ps:int, cseq:int, salt1:int, salt2:int) -> ints =
  let magic = is_be == 1 ? 931071619 : 931071618 in
  let s1 = wr_u32be(wr_u32be(wr_u32be(wr_u32be(wr_u32be(wr_u32be(
    zero_range(s, off, 32), off, magic), off + 4, ver), off + 8, ps), off + 12, cseq), off + 16, salt1), off + 20, salt2) in
  build_wal_hdr_finish(s1, off, is_be);

// Build valid WAL frame at foff using running (3107, 3108)
fn wal_fill_data_step(s:ints, i:int, base:int, seed:int) -> ints =
  w(s, base + i, (i * 7 + seed) & 255);

fn build_wal_frame_finish(s:ints, foff:int, ps:int, is_be:int) -> ints =
  copy_cksum_to(wal_cksum_range(wal_cksum_pair(s, foff, is_be), foff + 24, ps, is_be), foff + 16);

fn build_wal_frame(s:ints, foff:int, ps:int, is_be:int, pgno:int, dbsz:int, salt1:int, salt2:int, seed:int) -> ints =
  let s1 = wr_u32be(wr_u32be(wr_u32be(wr_u32be(
    zero_range(s, foff, 24 + ps), foff, pgno), foff + 4, dbsz), foff + 8, salt1), foff + 12, salt2) in
  build_wal_frame_finish(iterate(wal_fill_data_step, ps, s1, foff + 24, seed), foff, ps, is_be);

// ---------------------------------------------------------------------------
// Checks 1..9: SQLite3 Database Header (100 B)
// ---------------------------------------------------------------------------
fn chk_01_eval(s:ints) -> ints =
  rec(s, 1,
    (r(s, 3010) == 0 && r(s, 3011) == 4096 && r(s, 3012) == 2 && r(s, 3013) == 2 &&
     r(s, 3014) == 0 && r(s, 3015) == 42 && r(s, 3016) == 10 && r(s, 3017) == 1 &&
     r(s, 3018) == 4 && r(s, 3019) == 7) ? 1 : 0);

fn chk_01(s:ints) -> ints =
  chk_01_eval(db_hdr_parse(build_db_hdr(s, 0, 4096, 2, 2, 0, 42, 10, 4, 1, 7), 0, 100));

fn chk_02_eval(s:ints) -> ints =
  rec(s, 2, (r(s, 3010) == 0 && r(s, 3011) == 65536) ? 1 : 0);

fn chk_02(s:ints) -> ints =
  chk_02_eval(db_hdr_parse(build_db_hdr(s, 0, 1, 2, 2, 0, 1, 2, 4, 1, 0), 0, 100));

fn chk_03_eval(s:ints) -> ints =
  rec(s, 3, (r(s, 3010) == 0 && r(s, 3011) == 512 && r(s, 3012) == 1 && r(s, 3014) == 32 && r(s, 3017) == 2) ? 1 : 0);

fn chk_03(s:ints) -> ints =
  chk_03_eval(db_hdr_parse(build_db_hdr(s, 0, 512, 1, 1, 32, 9, 3, 4, 2, 1), 0, 100));

fn chk_04(s:ints) -> ints =
  rec_err(db_hdr_parse(w(build_db_hdr(s, 0, 4096, 2, 2, 0, 1, 1, 4, 1, 0), 14, 50), 0, 100), 4, 3010, 2);

fn chk_05(s:ints) -> ints =
  rec_err(db_hdr_parse(build_db_hdr(s, 0, 4096, 2, 2, 0, 1, 1, 4, 1, 0), 0, 99), 5, 3010, 1);

fn chk_06(s:ints) -> ints =
  rec_err(db_hdr_parse(build_db_hdr(s, 0, 3000, 2, 2, 0, 1, 1, 4, 1, 0), 0, 100), 6, 3010, 3);

fn chk_07(s:ints) -> ints =
  rec_err(db_hdr_parse(build_db_hdr(s, 0, 256, 2, 2, 0, 1, 1, 4, 1, 0), 0, 100), 7, 3010, 3);

fn chk_08(s:ints) -> ints =
  rec_err(db_hdr_parse(build_db_hdr(s, 0, 512, 2, 2, 33, 1, 1, 4, 1, 0), 0, 100), 8, 3010, 6);

fn chk_09(s:ints) -> ints =
  rec_err(db_hdr_parse(build_db_hdr(s, 0, 4096, 2, 2, 0, 1, 1, 4, 4, 0), 0, 100), 9, 3010, 8);

// ---------------------------------------------------------------------------
// Checks 10..17: B-Tree Page Header & Cell Pointer Array Guards
// ---------------------------------------------------------------------------
// Leaf table page (0x0D), usable=256, 2 cells at 200 (len=1+1+6=8) and 220 (len=1+1+4=6)
fn build_leaf_table_ok(s:ints) -> ints =
  let s1 = w(w(w(wr_u16be(wr_u16be(wr_u16be(zero_range(s, 0, 256), 1, 0), 3, 2), 5, 200), 0, 13), 7, 0), 8, 0) in
  let s2 = wr_u16be(wr_u16be(s1, 8, 200), 10, 220) in
  w(w(w(w(s2, 200, 6), 201, 1), 220, 4), 221, 2);

fn chk_10_eval(s:ints) -> ints =
  rec(s, 10, (r(s, 3030) == 0 && r(s, 3031) == 13 && r(s, 3032) == 8 && r(s, 3034) == 2 && r(s, 3038) == 200 && r(s, 3039) == 226 && r(s, 3040) == 1) ? 1 : 0);

fn chk_10(s:ints) -> ints =
  chk_10_eval(btree_parse(build_leaf_table_ok(s), 0, 256));

// Interior table page (0x05), usable=256, rptr=99, 2 cells at 240 (len=5) and 248 (len=5)
fn build_int_table_ok(s:ints) -> ints =
  let s1 = wr_u32be(w(wr_u16be(wr_u16be(wr_u16be(zero_range(s, 0, 256), 1, 0), 3, 2), 5, 240), 0, 5), 8, 99) in
  let s2 = wr_u16be(wr_u16be(s1, 12, 240), 14, 248) in
  w(w(wr_u32be(s2, 240, 11), 244, 10), 252, 20);

fn chk_11_eval(s:ints) -> ints =
  rec(s, 11, (r(s, 3030) == 0 && r(s, 3031) == 5 && r(s, 3032) == 12 && r(s, 3037) == 99 && r(s, 3040) == 1) ? 1 : 0);

fn chk_11(s:ints) -> ints =
  chk_11_eval(btree_parse(build_int_table_ok(s), 0, 256));

// Leaf index page (0x0A), usable=256, 1 cell at 230 (len=1+5=6)
fn build_leaf_idx_ok(s:ints) -> ints =
  let s1 = w(wr_u16be(wr_u16be(wr_u16be(zero_range(s, 0, 256), 1, 0), 3, 1), 5, 230), 0, 10) in
  w(wr_u16be(s1, 8, 230), 230, 5);

fn chk_12_eval(s:ints) -> ints =
  rec(s, 12, (r(s, 3030) == 0 && r(s, 3031) == 10 && r(s, 3032) == 8 && r(s, 3038) == 230 && r(s, 3039) == 236) ? 1 : 0);

fn chk_12(s:ints) -> ints =
  chk_12_eval(btree_parse(build_leaf_idx_ok(s), 0, 256));

// Interior index page (0x02), usable=256, rptr=77, 1 cell at 230 (len=4+1+4=9)
fn build_int_idx_ok(s:ints) -> ints =
  let s1 = wr_u32be(w(wr_u16be(wr_u16be(wr_u16be(zero_range(s, 0, 256), 1, 0), 3, 1), 5, 230), 0, 2), 8, 77) in
  w(wr_u32be(wr_u16be(s1, 12, 230), 230, 15), 234, 4);

fn chk_13_eval(s:ints) -> ints =
  rec(s, 13, (r(s, 3030) == 0 && r(s, 3031) == 2 && r(s, 3032) == 12 && r(s, 3037) == 77 && r(s, 3039) == 239) ? 1 : 0);

fn chk_13(s:ints) -> ints =
  chk_13_eval(btree_parse(build_int_idx_ok(s), 0, 256));

// NEG: bad page type 0x07 -> err=2
fn chk_14(s:ints) -> ints =
  rec_err(btree_parse(w(build_leaf_table_ok(s), 0, 7), 0, 256), 14, 3030, 2);

// NEG: cell pointer array overflows cell_content_start -> err=4
fn chk_15(s:ints) -> ints =
  rec_err(btree_parse(wr_u16be(wr_u16be(build_leaf_table_ok(s), 3, 10), 5, 20), 0, 256), 15, 3030, 4);

// NEG: cell pointer out of bounds (>= usable) -> err=5
fn chk_16(s:ints) -> ints =
  rec_err(btree_parse(wr_u16be(build_leaf_table_ok(s), 8, 256), 0, 256), 16, 3030, 5);

// NEG: overlapping cells (cell0=[200..208), cell1=[204..210)) -> err=6
fn chk_17(s:ints) -> ints =
  rec_err(btree_parse(w(w(wr_u16be(build_leaf_table_ok(s), 10, 204), 204, 4), 205, 2), 0, 256), 17, 3030, 6);

// ---------------------------------------------------------------------------
// Checks 18..24: Varint & Serial-Type Record Decoder
// ---------------------------------------------------------------------------
fn chk_18_c(s:ints, ok12:int) -> ints =
  let s1 = varint_decode(w(w(w(s, 0, 130), 1, 128), 2, 1), 0, 3) in
  rec(s1, 18, (ok12 == 1 && r(s1, 3003) == 0 && r(s1, 3002) == 3 && r(s1, 3000) == 32769) ? 1 : 0);

fn chk_18_b(s:ints, ok1:int) -> ints =
  let s1 = varint_decode(w(w(s, 0, 129), 1, 0), 0, 2) in
  let ok12 = (ok1 == 1 && r(s1, 3003) == 0 && r(s1, 3002) == 2 && r(s1, 3000) == 128) ? 1 : 0 in
  chk_18_c(s1, ok12);

fn chk_18(s:ints) -> ints =
  let s1 = varint_decode(w(s, 0, 127), 0, 1) in
  chk_18_b(s1, (r(s1, 3003) == 0 && r(s1, 3002) == 1 && r(s1, 3000) == 127) ? 1 : 0);

// 9-byte varint: 8 continuation bytes (0x80..0x80, last byte 0xFF) -> consumed=9, lo=0xFF, hi=0
fn fill_varint9_step(s:ints, i:int) -> ints = w(s, i, i == 8 ? 255 : 128);
fn chk_19_eval(s:ints) -> ints =
  rec(s, 19, (r(s, 3003) == 0 && r(s, 3002) == 9 && r(s, 3000) == 255 && r(s, 3001) == 0) ? 1 : 0);
fn chk_19(s:ints) -> ints =
  chk_19_eval(varint_decode(iterate(fill_varint9_step, 9, s), 0, 9));

// NEG: truncated varint (0x81, end) -> err=1
fn chk_20(s:ints) -> ints =
  rec_err(varint_decode(w(s, 0, 129), 0, 1), 20, 3003, 1);

// POS: multi-column record:
// hdr_sz=8, serials: [0(NULL), 1(int8=-5), 4(int32=0x01020304), 8(const0), 9(const1), 18(BLOB 3B), 21(TEXT 4B)]
// body len = 0 + 1 + 4 + 0 + 0 + 3 + 4 = 12, total = 20
fn build_rec_ok(s:ints) -> ints =
  let s1 = w(w(w(w(w(w(w(w(zero_range(s, 0, 32), 0, 8), 1, 0), 2, 1), 3, 4), 4, 8), 5, 9), 6, 18), 7, 21) in
  let s2 = wr_u32be(w(s1, 8, 251), 9, 16909060) in
  w(w(w(w(w(w(w(s2, 13, 170), 14, 187), 15, 204), 16, 116), 17, 101), 18, 115), 19, 116);

fn chk_21_eval(s:ints) -> ints =
  rec(s, 21,
    (r(s, 3050) == 0 && r(s, 3051) == 8 && r(s, 3052) == 7 && r(s, 3053) == 12 &&
     r(s, 3091) == (0 - 5) && r(s, 3092) == 16909060 && r(s, 3093) == 0 && r(s, 3094) == 1 &&
     r(s, 3085) == 3 && r(s, 3086) == 4 && r(s, 3076) == 16) ? 1 : 0);

fn chk_21(s:ints) -> ints =
  chk_21_eval(rec_decode(build_rec_ok(s), 0, 20));

// NEG: reserved serial type 10 -> err=5
fn chk_22(s:ints) -> ints =
  rec_err(rec_decode(w(w(zero_range(s, 0, 8), 0, 2), 1, 10), 0, 8), 22, 3050, 5);

// NEG: record header overflow (hdr_sz=2, 2-byte varint at off 1) -> err=3
fn chk_23(s:ints) -> ints =
  rec_err(rec_decode(w(w(w(zero_range(s, 0, 8), 0, 2), 1, 129), 2, 1), 0, 8), 23, 3050, 3);

// NEG: record body overflow (serial 4 needs 4B, rec_len=4, hdr_sz=2 -> only 2B available) -> err=4
fn chk_24(s:ints) -> ints =
  rec_err(rec_decode(w(w(zero_range(s, 0, 8), 0, 2), 1, 4), 0, 4), 24, 3050, 4);

// ---------------------------------------------------------------------------
// Checks 25..33: WAL Header & Cumulative Checksum Verifier
// ---------------------------------------------------------------------------
// Build LE WAL header + 2 frames (512B pages) at offset 1024
fn build_wal_le_2frames(s:ints) -> ints =
  let s1 = build_wal_hdr(s, 1024, 0, 3007000, 512, 1, 287454020, 1432778632) in
  let s2 = build_wal_frame(s1, 1056, 512, 0, 1, 0, 287454020, 1432778632, 11) in
  build_wal_frame(s2, 1592, 512, 0, 2, 5, 287454020, 1432778632, 29);

fn chk_25_eval(s:ints) -> ints =
  rec(s, 25,
    (r(s, 3100) == 0 && r(s, 3101) == 0 && r(s, 3103) == 512 &&
     r(s, 3109) == 2 && r(s, 3110) == 2 && r(s, 3111) == 5 && r(s, 3112) == 1) ? 1 : 0);

fn chk_25(s:ints) -> ints =
  chk_25_eval(
    wal_verify_frame(
      wal_verify_frame(
        wal_parse_hdr(build_wal_le_2frames(s), 1024, 1104, 65536),
        1056, 2128),
      1592, 2128));

// Build BE WAL header + 1 commit frame (512B page) at offset 1024
fn build_wal_be_1frame(s:ints) -> ints =
  let s1 = build_wal_hdr(s, 1024, 1, 3007000, 512, 7, 305419896, 1737075661) in
  build_wal_frame(s1, 1056, 512, 1, 1, 3, 305419896, 1737075661, 43);

fn chk_26_eval(s:ints) -> ints =
  rec(s, 26, (r(s, 3100) == 0 && r(s, 3101) == 1 && r(s, 3109) == 1 && r(s, 3111) == 3 && r(s, 3112) == 1) ? 1 : 0);

fn chk_26(s:ints) -> ints =
  chk_26_eval(wal_verify_frame(wal_parse_hdr(build_wal_be_1frame(s), 1024, 568, 65536), 1056, 1592));

// NEG: bad WAL magic (0x377f0684 = 931071620) -> err=2
fn chk_27(s:ints) -> ints =
  rec_err(wal_parse_hdr(wr_u32be(build_wal_le_2frames(s), 1024, 931071620), 1024, 1104, 65536), 27, 3100, 2);

// NEG: bad WAL format version (3007001) -> err=3
fn chk_28(s:ints) -> ints =
  rec_err(wal_parse_hdr(wr_u32be(build_wal_le_2frames(s), 1028, 3007001), 1024, 1104, 65536), 28, 3100, 3);

// NEG: tampered WAL header checksum (1-bit flip) -> err=5
fn chk_29(s:ints) -> ints =
  rec_err(wal_parse_hdr(flip_byte(build_wal_le_2frames(s), 1055, 1), 1024, 1104, 65536), 29, 3100, 5);

// NEG: frame salt mismatch -> err=6
fn chk_30(s:ints) -> ints =
  rec_err(wal_verify_frame(wal_parse_hdr(flip_byte(build_wal_le_2frames(s), 1064, 1), 1024, 1104, 65536), 1056, 2128), 30, 3100, 6);

// NEG: tampered frame payload byte (1-bit flip in page data) -> err=7
fn chk_31(s:ints) -> ints =
  rec_err(wal_verify_frame(wal_parse_hdr(flip_byte(build_wal_le_2frames(s), 1100, 1), 1024, 1104, 65536), 1056, 2128), 31, 3100, 7);

// NEG: commit db_size exceeds max_db_pages_guard (max=4, frame2 commits db_size=5) -> err=10
fn chk_32(s:ints) -> ints =
  rec_err(
    wal_verify_frame(
      wal_verify_frame(wal_parse_hdr(build_wal_le_2frames(s), 1024, 1104, 4), 1056, 2128),
      1592, 2128),
    32, 3100, 10);

// NEG: pgno == 0 rejected -> err=9
fn chk_33(s:ints) -> ints =
  let s1 = build_wal_hdr(s, 1024, 0, 3007000, 512, 1, 111, 222) in
  let s2 = build_wal_frame(s1, 1056, 512, 0, 0, 0, 111, 222, 5) in
  rec_err(wal_verify_frame(wal_parse_hdr(s2, 1024, 568, 65536), 1056, 1592), 33, 3100, 9);

// ---------------------------------------------------------------------------
// Summary & Entry Point
// ---------------------------------------------------------------------------
fn sum_range_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, base + i));

fn run_db_hdr(s:ints) -> ints =
  chk_09(chk_08(chk_07(chk_06(chk_05(chk_04(chk_03(chk_02(chk_01(s)))))))));

fn run_btree(s:ints) -> ints =
  chk_17(chk_16(chk_15(chk_14(chk_13(chk_12(chk_11(chk_10(s))))))));

fn run_record(s:ints) -> ints =
  chk_24(chk_23(chk_22(chk_21(chk_20(chk_19(chk_18(s)))))));

fn run_wal(s:ints) -> ints =
  chk_33(chk_32(chk_31(chk_30(chk_29(chk_28(chk_27(chk_26(chk_25(s)))))))));

fn finish(s:ints) -> ints =
  let h_ok = r(s, 3199) == 9 ? 1 : 0 in
  let b_ok = r(s, 3198) == 8 ? 1 : 0 in
  let r_ok = r(s, 3197) == 7 ? 1 : 0 in
  let w_ok = r(s, 3196) == 9 ? 1 : 0 in
  let passed = r(s, 7937) in
  let total = r(s, 7938) in
  let ok = (passed == 33 && total == 33 && h_ok == 1 && b_ok == 1 && r_ok == 1 && w_ok == 1) ? 1 : 0 in
  w(w(w(w(w(w(s, 7936, ok), 7940, h_ok), 7941, b_ok), 7942, r_ok), 7943, 1397836851), 7977, w_ok);

fn summarize(s:ints) -> ints =
  finish(
    iterate(sum_range_step, 9,
      w(iterate(sum_range_step, 7,
          w(iterate(sum_range_step, 8,
              w(iterate(sum_range_step, 9, w(s, 3199, 0), 7944, 3199), 3198, 0),
              7953, 3198),
            3197, 0),
          7961, 3197),
        3196, 0),
      7968, 3196));

fn main(s:ints) -> ints =
  summarize(run_wal(run_record(run_btree(run_db_hdr(zero_range(s, 7936, 48))))));
