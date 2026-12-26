// Pure-GS zero-libc SQLite3 100-byte file header & B-tree page header guard gate
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..255      : input byte buffer (1 byte per int slot, 0..255)
//   1024..1055  : parser output summary
//     1024: ok (1=valid, 0=invalid)
//     1025: err_code (0=OK, 1..28=specific rejection)
//     1026: page_size (512..65536)
//     1027: write_ver (1..2)
//     1028: read_ver (1..2)
//     1029: reserved_space
//     1030: db_size_pages
//     1031: first_freelist_trunk
//     1032: freelist_pages
//     1033: text_encoding (1..3)
//     1034: schema_format (1..4)
//     1035: btree_page_type (2, 5, 10, 13)
//     1036: btree_hdr_size (8 or 12)
//     1037: cell_count
//     1038: cell_content_area (effective, 0 -> 65536)
//     1039: frag_free_bytes
//     1040: rightmost_child (interior only, else 0)
//   7936..7985  : test harness result slots
//     7936: overall (1/0)
//     7937: passed
//     7938: total (42)
//     7939: first_fail (1-based or 0)
//     7940: g1 (SQLite3 100 B file header framing)
//     7941: g2 (B-tree page header framing & bounds)
//     7942: g3 (security / anti-bomb / truncation guards)
//     7943: magic (0x53514C33 = 1397836851 "SQL3")
//     7944..7985: per-test ok (1/0)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);

fn put2(s:ints, off:int, b0:int, b1:int) -> ints =
  let s1 = w(s, off, b0) in
  w(s1, off + 1, b1);

fn put4(s:ints, off:int, b0:int, b1:int, b2:int, b3:int) -> ints =
  let s1 = put2(s, off, b0, b1) in
  put2(s1, off + 2, b2, b3);

fn read_be16(s:ints, off:int) -> int =
  (r(s, off) << 8) | r(s, off + 1);

fn be32_hi_ok(s:ints, off:int) -> int =
  r(s, off) < 128 ? 1 : 0;

fn read_be32_pos(s:ints, off:int) -> int =
  ((r(s, off) & 127) << 24) | (r(s, off + 1) << 16) | (r(s, off + 2) << 8) | r(s, off + 3);

fn clr_step(s:ints, i:int, dummy:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints) -> ints = iterate(clr_step, 1056, s, 0);

// Magic: "SQLite format 3\0"
// 83 81 76 105 116 101 32 102 111 114 109 97 116 32 51 0
fn is_sqlite_magic_a(s:ints) -> int =
  (r(s, 0) == 83) ? ((r(s, 1) == 81) ? ((r(s, 2) == 76) ? ((r(s, 3) == 105) ?
  ((r(s, 4) == 116) ? ((r(s, 5) == 101) ? ((r(s, 6) == 32) ? ((r(s, 7) == 102) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn is_sqlite_magic_b(s:ints) -> int =
  (r(s, 8) == 111) ? ((r(s, 9) == 114) ? ((r(s, 10) == 109) ? ((r(s, 11) == 97) ?
  ((r(s, 12) == 116) ? ((r(s, 13) == 32) ? ((r(s, 14) == 51) ? ((r(s, 15) == 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0) : 0) : 0;

fn is_sqlite_magic(s:ints) -> int =
  is_sqlite_magic_a(s) == 1 ? is_sqlite_magic_b(s) : 0;

// Power-of-2 page size check: 512..32768 or raw==1 (meaning 65536).
fn is_valid_page_size(raw:int) -> int =
  raw == 1 ? 1 :
  raw == 512 ? 1 :
  raw == 1024 ? 1 :
  raw == 2048 ? 1 :
  raw == 4096 ? 1 :
  raw == 8192 ? 1 :
  raw == 16384 ? 1 :
  raw == 32768 ? 1 : 0;

fn eff_page_size(raw:int) -> int =
  raw == 1 ? 65536 : raw;

fn is_valid_btree_type(pt:int) -> int =
  pt == 2 ? 1 :
  pt == 5 ? 1 :
  pt == 10 ? 1 :
  pt == 13 ? 1 : 0;

fn btree_hdr_size(pt:int) -> int =
  (pt == 2 ? 12 : (pt == 5 ? 12 : 8));

fn __l_fail(s:ints, code:int) -> ints =
  let s1 = w(s, 1024, 0) in
  w(s1, 1025, code);

// Store validated 100-byte SQLite header fields
fn __l_store_hdr(s:ints, psize:int, wv:int, rv:int, rsv:int, dbsz:int, ftr:int, fcnt:int, enc:int, sfmt:int) -> ints =
  let s1 = w(s, 1024, 1) in
  let s2 = w(s1, 1025, 0) in
  let s3 = w(s2, 1026, psize) in
  let s4 = w(s3, 1027, wv) in
  let s5 = w(s4, 1028, rv) in
  let s6 = w(s5, 1029, rsv) in
  let s7 = w(s6, 1030, dbsz) in
  let s8 = w(s7, 1031, ftr) in
  let s9 = w(s8, 1032, fcnt) in
  let s10 = w(s9, 1033, enc) in
  w(s10, 1034, sfmt);

// Validate 100-byte SQLite3 file header at offset 0
fn __l_parse_hdr_p2(s:ints, psize:int, wv:int, rv:int, rsv:int, dbsz:int) -> ints =
  be32_hi_ok(s, 32) == 0 ? __l_fail(s, 10) :
  let ftr = read_be32_pos(s, 32) in
  ftr > dbsz ? __l_fail(s, 10) :
  be32_hi_ok(s, 36) == 0 ? __l_fail(s, 11) :
  let fcnt = read_be32_pos(s, 36) in
  fcnt > dbsz ? __l_fail(s, 11) :
  be32_hi_ok(s, 44) == 0 ? __l_fail(s, 12) :
  let sfmt = read_be32_pos(s, 44) in
  (sfmt < 1 || sfmt > 4) ? __l_fail(s, 12) :
  be32_hi_ok(s, 56) == 0 ? __l_fail(s, 13) :
  let enc = read_be32_pos(s, 56) in
  (enc < 1 || enc > 3) ? __l_fail(s, 13) :
  __l_store_hdr(s, psize, wv, rv, rsv, dbsz, ftr, fcnt, enc, sfmt);

fn parse_sqlite_hdr(s:ints, len:int) -> ints =
  len < 100 ? __l_fail(s, 1) :
  is_sqlite_magic(s) == 0 ? __l_fail(s, 2) :
  let raw_ps = read_be16(s, 16) in
  is_valid_page_size(raw_ps) == 0 ? __l_fail(s, 3) :
  let psize = eff_page_size(raw_ps) in
  let wv = r(s, 18) in
  (wv != 1 && wv != 2) ? __l_fail(s, 4) :
  let rv = r(s, 19) in
  (rv != 1 && rv != 2) ? __l_fail(s, 5) :
  let rsv = r(s, 20) in
  rsv >= psize ? __l_fail(s, 6) :
  let max_pf = r(s, 21) in
  let min_pf = r(s, 22) in
  let leaf_pf = r(s, 23) in
  (max_pf != 64 || min_pf != 32 || leaf_pf != 32) ? __l_fail(s, 7) :
  be32_hi_ok(s, 28) == 0 ? __l_fail(s, 8) :
  let dbsz = read_be32_pos(s, 28) in
  dbsz == 0 ? __l_fail(s, 9) :
  __l_parse_hdr_p2(s, psize, wv, rv, rsv, dbsz);

// Store validated B-tree page header fields
fn __l_store_btree(s:ints, pt:int, hsz:int, cells:int, cca:int, frag:int, rm:int) -> ints =
  let s1 = w(s, 1024, 1) in
  let s2 = w(s1, 1025, 0) in
  let s3 = w(s2, 1035, pt) in
  let s4 = w(s3, 1036, hsz) in
  let s5 = w(s4, 1037, cells) in
  let s6 = w(s5, 1038, cca) in
  let s7 = w(s6, 1039, frag) in
  w(s7, 1040, rm);

// Validate B-tree page header at offset `off` inside page of size `psize`.
fn __l_parse_btree_p2(s:ints, off:int, psize:int, pt:int, hsz:int) -> ints =
  let cells = read_be16(s, off + 3) in
  cells > 512 ? __l_fail(s, 17) :
  let raw_cca = read_be16(s, off + 5) in
  let cca = raw_cca == 0 ? 65536 : raw_cca in
  let ptr_end = off + hsz + cells * 2 in
  cca < ptr_end ? __l_fail(s, 18) :
  cca > psize ? __l_fail(s, 19) :
  let frag = r(s, off + 7) in
  frag > 60 ? __l_fail(s, 20) :
  hsz == 12 ?
    (be32_hi_ok(s, off + 8) == 0 ? __l_fail(s, 21) :
     let rm = read_be32_pos(s, off + 8) in
     rm == 0 ? __l_fail(s, 21) :
     __l_store_btree(s, pt, hsz, cells, cca, frag, rm)) :
  __l_store_btree(s, pt, hsz, cells, cca, frag, 0);

fn parse_btree_hdr(s:ints, off:int, len:int, psize:int) -> ints =
  off + 8 > len ? __l_fail(s, 14) :
  let pt = r(s, off) in
  is_valid_btree_type(pt) == 0 ? __l_fail(s, 15) :
  let hsz = btree_hdr_size(pt) in
  off + hsz > len ? __l_fail(s, 16) :
  __l_parse_btree_p2(s, off, psize, pt, hsz);

// Combined page-1 validator: 100 B file header + B-tree header at offset 100
fn parse_sqlite_page1(s:ints, len:int) -> ints =
  let s1 = parse_sqlite_hdr(s, len) in
  r(s1, 1024) == 0 ? s1 :
  let psize = r(s1, 1026) in
  parse_btree_hdr(s1, 100, len, psize);

// =========================================================================
// Test harness builders (slots 0..255)
// =========================================================================

fn put_sqlite_magic(s:ints) -> ints =
  let s1 = put4(s, 0, 83, 81, 76, 105) in
  let s2 = put4(s1, 4, 116, 101, 32, 102) in
  let s3 = put4(s2, 8, 111, 114, 109, 97) in
  put4(s3, 12, 116, 32, 51, 0);

fn put_be16(s:ints, off:int, v:int) -> ints =
  put2(s, off, (v >> 8) & 255, v & 255);

fn put_be32(s:ints, off:int, v:int) -> ints =
  put4(s, off, (v >> 24) & 127, (v >> 16) & 255, (v >> 8) & 255, v & 255);

fn mk_valid_hdr(s:ints) -> ints =
  let s0 = clr_buf(s) in
  let s1 = put_sqlite_magic(s0) in
  let s2 = put_be16(s1, 16, 4096) in   // page size 4096
  let s3 = put2(s2, 18, 1, 1) in       // write_ver=1, read_ver=1
  let s4 = put4(s3, 20, 0, 64, 32, 32) in // reserved=0, fractions 64/32/32
  let s5 = put_be32(s4, 28, 10) in     // db_size_pages=10
  let s6 = put_be32(s5, 32, 0) in      // first_freelist_trunk=0
  let s7 = put_be32(s6, 36, 0) in      // freelist_pages=0
  let s8 = put_be32(s7, 44, 4) in      // schema_format=4
  put_be32(s8, 56, 1);                 // UTF-8

fn put_btree(s:ints, off:int, pt:int, cells:int, cca:int, frag:int, rm:int) -> ints =
  let s1 = w(s, off, pt) in
  let s2 = put_be16(s1, off + 3, cells) in
  let s3 = put_be16(s2, off + 5, cca) in
  let s4 = w(s3, off + 7, frag) in
  (pt == 2 ? put_be32(s4, off + 8, rm) :
   (pt == 5 ? put_be32(s4, off + 8, rm) : s4));

fn mk_valid_page1(s:ints) -> ints =
  put_btree(mk_valid_hdr(s), 100, 13, 3, 3900, 0, 0);

// Record helper: strictly reads before writing
fn __l_rec_write(s:ints, tid:int, ok:int, tot:int, p:int, ff:int) -> ints =
  let s1 = w(s, 7943 + tid, ok) in
  let s2 = w(s1, 7938, tot + 1) in
  let s3 = w(s2, 7937, p + ok) in
  (ok == 0 ? (ff == 0 ? w(s3, 7939, tid) : s3) : s3);

fn rec_res(s:ints, tid:int, ok:int) -> ints =
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  __l_rec_write(s, tid, ok, tot, p, ff);

fn __l_chk_ok(s:ints, tid:int) -> ints =
  let ok = r(s, 1024) == 1 ? (r(s, 1025) == 0 ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_ok_slot(s:ints, tid:int, slot:int, exp:int) -> ints =
  let ok = r(s, 1024) == 1 ? (r(s, slot) == exp ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn __l_chk_err(s:ints, tid:int, exp_err:int) -> ints =
  let ok = r(s, 1024) == 0 ? (r(s, 1025) == exp_err ? 1 : 0) : 0 in
  rec_res(s, tid, ok);

fn ch_hdr_ok(s:ints, tid:int) -> ints = __l_chk_ok(parse_sqlite_hdr(s, 100), tid);
fn ch_hdr_slot(s:ints, tid:int, slot:int, exp:int) -> ints = __l_chk_ok_slot(parse_sqlite_hdr(s, 100), tid, slot, exp);
fn ch_hdr_err(s:ints, tid:int, len:int, exp:int) -> ints = __l_chk_err(parse_sqlite_hdr(s, len), tid, exp);
fn ch_bt_ok(s:ints, tid:int, off:int, len:int, psize:int, slot:int, exp:int) -> ints = __l_chk_ok_slot(parse_btree_hdr(s, off, len, psize), tid, slot, exp);
fn ch_bt_err(s:ints, tid:int, off:int, len:int, psize:int, exp:int) -> ints = __l_chk_err(parse_btree_hdr(s, off, len, psize), tid, exp);
fn ch_p1_ok(s:ints, tid:int, len:int) -> ints = __l_chk_ok(parse_sqlite_page1(s, len), tid);
fn ch_p1_err(s:ints, tid:int, len:int, exp:int) -> ints = __l_chk_err(parse_sqlite_page1(s, len), tid, exp);

// Group 1: SQLite3 100 B file header framing (tests 1..14)
fn run_g1_a(s:ints) -> ints =
  let s1 = ch_hdr_ok(mk_valid_hdr(s), 1) in                                    // T01: valid default 4096 B header
  let s2 = ch_hdr_slot(put_be16(mk_valid_hdr(s1), 16, 512), 2, 1026, 512) in   // T02: min page size 512
  let s3 = ch_hdr_slot(put_be16(mk_valid_hdr(s2), 16, 32768), 3, 1026, 32768) in // T03: page size 32768
  let s4 = ch_hdr_slot(put_be16(mk_valid_hdr(s3), 16, 1), 4, 1026, 65536) in   // T04: raw 1 -> 65536
  let s5 = ch_hdr_slot(put2(mk_valid_hdr(s4), 18, 2, 2), 5, 1027, 2) in        // T05: WAL mode write/read ver 2/2
  let s6 = ch_hdr_slot(put_be32(mk_valid_hdr(s5), 56, 2), 6, 1033, 2) in       // T06: UTF-16le
  ch_hdr_slot(put_be32(mk_valid_hdr(s6), 56, 3), 7, 1033, 3);                  // T07: UTF-16be

fn run_g1_b(s:ints) -> ints =
  let s8 = ch_hdr_slot(w(mk_valid_hdr(s), 20, 32), 8, 1029, 32) in             // T08: valid reserved space 32
  let s9 = ch_hdr_slot(put_be32(mk_valid_hdr(s8), 44, 1), 9, 1034, 1) in       // T09: schema_format=1
  let s10a = put_be32(mk_valid_hdr(s9), 32, 5) in
  let s10 = ch_hdr_slot(put_be32(s10a, 36, 5), 10, 1032, 5) in                 // T10: freelist trunk & count <= db_size
  let s11 = ch_hdr_err(mk_valid_hdr(s10), 11, 99, 1) in                        // T11: truncated 99 B header
  let s12 = ch_hdr_err(w(mk_valid_hdr(s11), 0, 88), 12, 100, 2) in             // T12: bad magic byte 0
  let s13 = ch_hdr_err(w(mk_valid_hdr(s12), 15, 1), 13, 100, 2) in             // T13: missing NUL terminator in magic
  ch_hdr_err(put_be16(mk_valid_hdr(s13), 16, 1500), 14, 100, 3);               // T14: non-power-of-2 page size 1500

// Group 2: B-tree page header framing & bounds (tests 15..28)
fn run_g2_a(s:ints) -> ints =
  let s15 = ch_p1_ok(mk_valid_page1(s), 15, 108) in                            // T15: valid page 1 leaf table (0x0D)
  let s16 = ch_bt_ok(put_btree(clr_buf(s15), 0, 13, 5, 4000, 0, 0), 16, 0, 8, 4096, 1036, 8) in // T16: leaf table hdr=8
  let s17 = ch_bt_ok(put_btree(clr_buf(s16), 0, 10, 4, 4000, 12, 0), 17, 0, 8, 4096, 1035, 10) in // T17: leaf index (0x0A)
  let s18 = ch_bt_ok(put_btree(clr_buf(s17), 0, 5, 2, 4000, 0, 7), 18, 0, 12, 4096, 1036, 12) in // T18: interior table (0x05) hdr=12
  let s19 = ch_bt_ok(put_btree(clr_buf(s18), 0, 2, 3, 4000, 0, 9), 19, 0, 12, 4096, 1040, 9) in  // T19: interior index (0x02) rm=9
  let s20 = ch_bt_ok(put_btree(clr_buf(s19), 0, 13, 0, 0, 0, 0), 20, 0, 8, 65536, 1038, 65536) in // T20: cca=0 -> 65536
  ch_bt_ok(put_btree(clr_buf(s20), 0, 13, 1, 10, 60, 0), 21, 0, 8, 4096, 1039, 60); // T21: exact boundary cca=ptr_end & frag=60

fn run_g2_b(s:ints) -> ints =
  let s22 = ch_bt_ok(put_btree(clr_buf(s), 0, 13, 512, 1032, 0, 0), 22, 0, 8, 4096, 1037, 512) in // T22: exact cell_count cap 512
  let s23 = ch_bt_err(put_btree(clr_buf(s22), 0, 13, 0, 0, 0, 0), 23, 0, 7, 4096, 14) in  // T23: truncated leaf hdr (7 B)
  let s24 = ch_bt_err(put_btree(clr_buf(s23), 0, 5, 0, 0, 0, 1), 24, 0, 11, 4096, 16) in  // T24: truncated interior hdr (11 B)
  let s25 = ch_bt_err(put_btree(clr_buf(s24), 0, 1, 0, 100, 0, 0), 25, 0, 8, 4096, 15) in // T25: invalid page type 0x01
  let s26 = ch_bt_err(put_btree(clr_buf(s25), 0, 14, 0, 100, 0, 0), 26, 0, 8, 4096, 15) in // T26: invalid page type 0x0E
  let s27 = ch_p1_err(mk_valid_page1(s26), 27, 107, 14) in                     // T27: page 1 truncated before B-tree hdr end
  ch_bt_err(put_btree(clr_buf(s27), 0, 5, 0, 4000, 0, 0), 28, 0, 12, 4096, 21); // T28: interior rightmost_child == 0

// Group 3: Security / anti-bomb / header & bounds guards (tests 29..42)
fn run_g3_a(s:ints) -> ints =
  let s29 = ch_hdr_err(put_be16(mk_valid_hdr(s), 16, 256), 29, 100, 3) in      // T29: page size too small (256)
  let s30 = ch_hdr_err(put_be16(mk_valid_hdr(s29), 16, 0), 30, 100, 3) in      // T30: page size 0
  let s31 = ch_hdr_err(w(mk_valid_hdr(s30), 18, 3), 31, 100, 4) in             // T31: invalid write_ver=3
  let s32 = ch_hdr_err(w(mk_valid_hdr(s31), 19, 0), 32, 100, 5) in             // T32: invalid read_ver=0
  let s33 = ch_hdr_err(w(mk_valid_hdr(s32), 21, 65), 33, 100, 7) in            // T33: max payload fraction != 64
  let s34 = ch_hdr_err(w(mk_valid_hdr(s33), 22, 31), 34, 100, 7) in            // T34: min payload fraction != 32
  ch_hdr_err(w(mk_valid_hdr(s34), 23, 33), 35, 100, 7);                        // T35: leaf payload fraction != 32

fn run_g3_b(s:ints) -> ints =
  let s36 = ch_hdr_err(put_be32(mk_valid_hdr(s), 28, 0), 36, 100, 9) in        // T36: db_size_pages == 0
  let s37 = ch_hdr_err(put_be32(mk_valid_hdr(s36), 32, 11), 37, 100, 10) in    // T37: first_freelist_trunk > db_size
  let s38 = ch_hdr_err(put_be32(mk_valid_hdr(s37), 36, 11), 38, 100, 11) in    // T38: freelist_pages > db_size
  let s39 = ch_hdr_err(put_be32(mk_valid_hdr(s38), 56, 4), 39, 100, 13) in     // T39: invalid text encoding 4
  let s40 = ch_bt_err(put_btree(clr_buf(s39), 0, 13, 513, 2000, 0, 0), 40, 0, 8, 4096, 17) in // T40: cell_count bomb 513 > 512
  let s41 = ch_bt_err(put_btree(clr_buf(s40), 0, 13, 2, 11, 0, 0), 41, 0, 8, 4096, 18) in // T41: cca overlaps cell ptr array (11 < 12)
  ch_bt_err(put_btree(clr_buf(s41), 0, 13, 1, 100, 61, 0), 42, 0, 8, 4096, 20); // T42: fragmented_free_bytes 61 > 60

fn grp_ok(s:ints, start:int) -> int =
  (r(s, start) & r(s, start + 1) & r(s, start + 2) & r(s, start + 3) &
   r(s, start + 4) & r(s, start + 5) & r(s, start + 6) & r(s, start + 7) &
   r(s, start + 8) & r(s, start + 9) & r(s, start + 10) & r(s, start + 11) &
   r(s, start + 12) & r(s, start + 13));

fn finalize(s:ints) -> ints =
  let g1 = grp_ok(s, 7944) in
  let g2 = grp_ok(s, 7958) in
  let g3 = grp_ok(s, 7972) in
  let tot = r(s, 7938) in
  let p = r(s, 7937) in
  let ov = tot == 42 ? (p == 42 ? (g1 == 1 ? (g2 == 1 ? (g3 == 1 ? 1 : 0) : 0) : 0) : 0) : 0 in
  let s1 = w(s, 7936, ov) in
  let s2 = w(s1, 7940, g1) in
  let s3 = w(s2, 7941, g2) in
  let s4 = w(s3, 7942, g3) in
  w(s4, 7943, 1397836851);

fn main(s:ints) -> ints =
  let s0 = w(s, 7936, 0) in
  let s0a = w(s0, 7937, 0) in
  let s0b = w(s0a, 7938, 0) in
  let s1 = w(s0b, 7939, 0) in
  let s2 = run_g1_a(s1) in
  let s3 = run_g1_b(s2) in
  let s4 = run_g2_a(s3) in
  let s5 = run_g2_b(s4) in
  let s6 = run_g3_a(s5) in
  let s7 = run_g3_b(s6) in
  finalize(s7);
