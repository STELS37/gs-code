// Pure-GS zero-libc strict QEMU QCOW2 v2/v3 image header, table alignment,
// and backing-file path-traversal/SSRF security verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from packet buffer at s[2000..]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe BE 32-bit readers (no signed bit-31 shifts)
fn be32_hi_bad(s:ints, o:int) -> int = (rb(s, o) >= 64) ? 1 : 0; // cap < 1 GiB
fn be32_pos(s:ints, o:int) -> int =
  rb(s, o) * 16777216 + rb(s, o + 1) * 65536 + rb(s, o + 2) * 256 + rb(s, o + 3);

fn be64_hi_nz(s:ints, o:int) -> int =
  (rb(s, o) != 0 || rb(s, o + 1) != 0 || rb(s, o + 2) != 0 || rb(s, o + 3) != 0) ? 1 : 0;

// 2^n for 9 <= n <= 21 (pure integer table, zero shifts)
fn pow2_cb(cb:int) -> int =
  (cb == 9) ? 512 : (cb == 10) ? 1024 : (cb == 11) ? 2048 : (cb == 12) ? 4096
  : (cb == 13) ? 8192 : (cb == 14) ? 16384 : (cb == 15) ? 32768 : (cb == 16) ? 65536
  : (cb == 17) ? 131072 : (cb == 18) ? 262144 : (cb == 19) ? 524288
  : (cb == 20) ? 1048576 : 2097152;

// L2 coverage span = (cluster_size / 8) * cluster_size for cluster_bits <= 16;
// for cluster_bits >= 17, span >= 2 GiB > 1 GiB cap so minimum L1 entries is 1.
fn min_l1_entries(vsize:int, cb:int, csize:int) -> int =
  (cb >= 17) ? 1
  : let l2_span = (csize / 8) * csize in
    (vsize + l2_span - 1) / l2_span;

fn is_ctrl_or_nul(c:int) -> int = (c < 32 || c == 127) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_HDR_CORE
//     1 = CHECK_V3_AND_TABLES
//     2 = CHECK_BACKING_HDR
//     3 = SCAN_BACKING_BYTES
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  1: pos (backing scan)
//  2: buf_end
//  3: version (2 or 3)
//  4: cluster_bits
//  5: cluster_size
//  6: vsize
//  7: back_end
//  8: err (0=OK, 1..11)
//  9: cur_case_id

// Mode 0: CHECK_HDR_CORE (magic, version, cluster_bits, size, crypt_method)
fn step_hdr_core(s:ints) -> ints =
  // "QFI\xFB" = 81, 70, 73, 251
  (rb(s, 0) != 81 || rb(s, 1) != 70 || rb(s, 2) != 73 || rb(s, 3) != 251) ? fail(s, 1)
  : (be32_hi_bad(s, 4) == 1) ? fail(s, 2)
  : let ver = be32_pos(s, 4) in
    (ver != 2 && ver != 3) ? fail(s, 2)
    : (be32_hi_bad(s, 20) == 1) ? fail(s, 3)
    : let cb = be32_pos(s, 20) in
      (cb < 9 || cb > 21) ? fail(s, 3)
      : (be64_hi_nz(s, 24) == 1 || be32_hi_bad(s, 28) == 1) ? fail(s, 4)
      : let vsize = be32_pos(s, 28) in
        (vsize == 0 || vsize > 1073741824) ? fail(s, 4)
        : (be32_hi_bad(s, 32) == 1 || be32_pos(s, 32) > 2) ? fail(s, 5)
        : w(w(w(w(w(s, 3, ver), 4, cb), 5, pow2_cb(cb)), 6, vsize), 0, 1);

// Mode 1: CHECK_V3_AND_TABLES
fn check_tables(s:ints) -> ints =
  let cb = r(s, 4) in
  let csize = r(s, 5) in
  let vsize = r(s, 6) in
  (be32_hi_bad(s, 36) == 1 || be32_hi_bad(s, 56) == 1) ? fail(s, 8)
  : let l1_sz = be32_pos(s, 36) in
    let rc_cl = be32_pos(s, 56) in
    let need = min_l1_entries(vsize, cb, csize) in
    (l1_sz == 0 || l1_sz > 65536 || l1_sz < need) ? fail(s, 8)
    : (rc_cl == 0 || rc_cl > 4096) ? fail(s, 8)
    : (be64_hi_nz(s, 40) == 1 || be32_hi_bad(s, 44) == 1) ? fail(s, 7)
    : (be64_hi_nz(s, 48) == 1 || be32_hi_bad(s, 52) == 1) ? fail(s, 7)
    : let l1_off = be32_pos(s, 44) in
      let rc_off = be32_pos(s, 52) in
      (l1_off == 0 || l1_off % csize != 0) ? fail(s, 7)
      : (rc_off == 0 || rc_off % csize != 0) ? fail(s, 7)
      : let l1_bytes = l1_sz * 8 in
        let rc_ok = (rc_cl <= 65536 && csize <= 65536) ? 1 : 0 in
        let rc_bytes = (rc_ok == 1) ? (rc_cl * csize) : csize in
        (l1_off < rc_off + rc_bytes && rc_off < l1_off + l1_bytes) ? fail(s, 9)
        : w(s, 0, 2);

fn step_v3_and_tables(s:ints) -> ints =
  (r(s, 3) == 2) ? check_tables(s)
  : (be32_hi_bad(s, 96) == 1 || be32_pos(s, 96) > 6) ? fail(s, 6)
  : (be32_hi_bad(s, 100) == 1) ? fail(s, 6)
  : let hlen = be32_pos(s, 100) in
    (hlen < 104 || hlen % 8 != 0 || hlen > 4096) ? fail(s, 6)
    : check_tables(s);

// Mode 2: CHECK_BACKING_HDR
fn step_backing_hdr(s:ints) -> ints =
  let b_hi = be64_hi_nz(s, 8) in
  let b_bad = be32_hi_bad(s, 12) in
  let b_off = (b_hi == 0 && b_bad == 0) ? be32_pos(s, 12) : -1 in
  let b_sz_bad = be32_hi_bad(s, 16) in
  let b_sz = (b_sz_bad == 0) ? be32_pos(s, 16) : -1 in
  (b_hi == 1 || b_bad == 1 || b_sz_bad == 1) ? fail(s, 10)
  : (b_off == 0 && b_sz == 0) ? w(s, 0, 7)
  : (b_off == 0 || b_sz == 0 || b_sz > 1023) ? fail(s, 10)
  : let hmin = (r(s, 3) == 3) ? 104 : 72 in
    (b_off < hmin || b_off + b_sz > r(s, 2)) ? fail(s, 10)
    : w(w(w(s, 1, b_off), 7, b_off + b_sz), 0, 3);

// Mode 3: SCAN_BACKING_BYTES (no NUL/ctrl, no "..", no "://")
fn step_scan_backing(s:ints) -> ints =
  let pos = r(s, 1) in
  let bend = r(s, 7) in
  (pos == bend) ? w(s, 0, 7)
  : let c = rb(s, pos) in
    (is_ctrl_or_nul(c) == 1) ? fail(s, 11)
    : (c == 46 && pos + 1 < bend && rb(s, pos + 1) == 46) ? fail(s, 11) // ".."
    : (c == 58 && pos + 2 < bend && rb(s, pos + 1) == 47 && rb(s, pos + 2) == 47) ? fail(s, 11) // "://"
    : w(s, 1, pos + 1);

// BE32 writer helper
fn put_be32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, (v / 16777216) % 256, (v / 65536) % 256, (v / 256) % 256, v % 256);

fn put_be64_lo(s:ints, o:int, v:int) -> ints =
  put_be32(put_be32(s, o, 0), o + 4, v);

// Valid base QCOW2 v3 header (104 B, extended backing slot at [128..]):
//  version=3, cb=16 (64 KiB), vsize=64 MiB (67108864), crypt=0,
//  l1_size=1, l1_off=196608 (3*64K), rc_off=65536 (1*64K), rc_cl=1,
//  refcount_order=4, header_length=104
fn base_v3(s:ints) -> ints =
  let s1 = put4(s, 2000, 81, 70, 73, 251) in              // "QFI\xFB"
  let s2 = put_be32(s1, 4, 3) in                          // version=3
  let s3 = put_be32(put_be64_lo(s2, 8, 0), 16, 0) in      // no backing
  let s4 = put_be32(put_be64_lo(s3, 24, 67108864), 20, 16) in // cb=16, vsize=64M
  let s5 = put_be32(put_be32(s4, 32, 0), 36, 1) in        // crypt=0, l1_sz=1
  let s6 = put_be64_lo(put_be64_lo(s5, 40, 196608), 48, 65536) in // l1=3*64K, rc=1*64K
  let s7 = put_be32(put_be32(s6, 56, 1), 60, 0) in        // rc_cl=1, nb_snaps=0
  let s8 = put_be64_lo(put_be64_lo(s7, 64, 0), 72, 0) in  // snap=0, incompat=0
  let s9 = put_be64_lo(put_be64_lo(s8, 80, 0), 88, 0) in  // compat=0, autoclear=0
  put_be32(put_be32(s9, 96, 4), 100, 104);                // rc_order=4, hlen=104

fn with_backing(s:ints, off:int, sz:int) -> ints =
  put_be32(put_be64_lo(s, 8, off), 16, sz);

fn load_good_backing(s:ints) -> ints =
  // "base.qcow2" (10B) at offset 128
  let s1 = with_backing(base_v3(s), 128, 10) in
  put4(put8(s1, 2128, 98, 97, 115, 101, 46, 113, 99, 111), 2136, 119, 50, 0, 0);

fn load_trav_backing(s:ints) -> ints =
  // "../evil" (7B) at offset 128
  let s1 = with_backing(base_v3(s), 128, 7) in
  put8(s1, 2128, 46, 46, 47, 101, 118, 105, 108, 0);

fn load_nul_backing(s:ints) -> ints =
  // "a\x00b" (3B) at offset 128
  let s1 = with_backing(base_v3(s), 128, 3) in
  put4(s1, 2128, 97, 0, 98, 0);

fn load_ssrf_backing(s:ints) -> ints =
  // "http://x" (8B) at offset 128
  let s1 = with_backing(base_v3(s), 128, 8) in
  put8(s1, 2128, 104, 116, 116, 112, 58, 47, 47, 120);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_v3(s)
  : (id == 1) ? put_be32(base_v3(s), 4, 2)                           // version=2
  : (id == 2) ? put_be32(put_be64_lo(base_v3(s), 24, 1048576), 20, 9)// cb=9, sz=1M, l1_sz=32? -> set l1_sz=32
  : (id == 3) ? put_be32(base_v3(s), 20, 16)                         // cb=16
  : (id == 4) ? put_be64_lo(put_be64_lo(put_be32(base_v3(s), 20, 21), 40, 4194304), 48, 2097152) // cb=21
  : (id == 5) ? put_be32(base_v3(s), 32, 0)                          // crypt=0
  : (id == 6) ? put_be32(base_v3(s), 32, 1)                          // crypt=1
  : (id == 7) ? put_be32(base_v3(s), 32, 2)                          // crypt=2
  : (id == 8) ? put_be32(base_v3(s), 96, 0)                          // rc_order=0
  : (id == 9) ? put_be32(base_v3(s), 96, 4)                          // rc_order=4
  : (id == 10) ? put_be32(base_v3(s), 96, 6)                         // rc_order=6
  : (id == 11) ? put_be32(base_v3(s), 100, 104)                      // hlen=104
  : (id == 12) ? put_be32(base_v3(s), 100, 112)                      // hlen=112
  : (id == 13) ? load_good_backing(s)                                // "base.qcow2"
  : (id == 14) ? w(base_v3(s), 2000, 82)                             // wrong magic byte 0
  : (id == 15) ? w(base_v3(s), 2003, 250)                            // wrong magic byte 3
  : (id == 16) ? put_be32(base_v3(s), 4, 1)                          // version=1
  : (id == 17) ? put_be32(base_v3(s), 4, 4)                          // version=4
  : (id == 18) ? put_be32(base_v3(s), 20, 8)                         // cb=8
  : (id == 19) ? put_be32(base_v3(s), 20, 22)                        // cb=22
  : (id == 20) ? put_be64_lo(base_v3(s), 24, 0)                      // vsize=0
  : (id == 21) ? put_be32(base_v3(s), 24, 1)                         // vsize_hi=1
  : (id == 22) ? put_be64_lo(base_v3(s), 24, 1073741825)             // vsize > 1 GiB
  : (id == 23) ? put_be32(base_v3(s), 32, 3)                         // crypt=3
  : (id == 24) ? put_be32(base_v3(s), 96, 7)                         // rc_order=7
  : (id == 25) ? put_be32(base_v3(s), 100, 103)                      // hlen=103
  : (id == 26) ? put_be32(base_v3(s), 100, 105)                      // hlen=105 unaligned
  : (id == 27) ? put_be32(base_v3(s), 100, 100)                      // hlen=100 < 104
  : (id == 28) ? put_be64_lo(base_v3(s), 40, 0)                      // l1_off=0
  : (id == 29) ? put_be64_lo(base_v3(s), 40, 196609)                 // l1_off unaligned
  : (id == 30) ? put_be64_lo(base_v3(s), 48, 0)                      // rc_off=0
  : (id == 31) ? put_be64_lo(base_v3(s), 48, 65537)                  // rc_off unaligned
  : (id == 32) ? put_be32(base_v3(s), 36, 0)                         // l1_sz=0
  : (id == 33) ? put_be32(put_be32(base_v3(s), 20, 12), 36, 1) // cb=12, 64M => need 32 L1, got 1
  : (id == 34) ? put_be32(base_v3(s), 56, 0)                         // rc_cl=0
  : (id == 35) ? put_be64_lo(put_be64_lo(base_v3(s), 40, 65536), 48, 65536) // l1==rc overlap
  : (id == 36) ? with_backing(base_v3(s), 128, 0)                    // off!=0, sz=0
  : (id == 37) ? with_backing(base_v3(s), 128, 1024)                 // sz=1024 > 1023
  : (id == 38) ? with_backing(base_v3(s), 200, 10)                   // out of buf (160)
  : (id == 39) ? load_trav_backing(s)                                // "../evil"
  : (id == 40) ? load_nul_backing(s)                                 // "a\x00b"
  : load_ssrf_backing(s);                                            // "http://x"

fn fix_case2(s:ints, id:int) -> ints =
  (id == 2) ? put_be32(load_case(s, id), 36, 32) : load_case(s, id);

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id == 16 || id == 17) ? 2
  : (id == 18 || id == 19) ? 3
  : (id >= 20 && id <= 22) ? 4
  : (id == 23) ? 5
  : (id >= 24 && id <= 27) ? 6
  : (id >= 28 && id <= 31) ? 7
  : (id >= 32 && id <= 34) ? 8
  : (id == 35) ? 9
  : (id >= 36 && id <= 38) ? 10
  : 11;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = fix_case2(s, id) in
  w(w(put8(s1, 0, 0, 0, 160, 0, 0, 0, 0, 0), 8, 0), 9, id);

fn record_and_next(s:ints) -> ints =
  let id = r(s, 9) in
  let got = r(s, 8) in
  let ok = (got == case_exp(id)) ? 1 : 0 in
  let s1 = w(w(s, 7944 + id, ok), 7986 + id, got) in
  (id + 1 >= 42) ? w(s1, 0, 28) : w(w(s1, 9, id + 1), 0, 27);

// Single flat state-machine loop across all 42 test cases (zero nested iterate)
fn harness_tick(s:ints, i:int) -> ints =
  let m = r(s, 0) in
  (m == 28) ? s
  : (m == 27) ? init_case_state(s, r(s, 9))
  : (m == 26) ? record_and_next(s)
  : (m == 7) ? w(s, 0, 26)
  : (m == 0) ? step_hdr_core(s)
  : (m == 1) ? step_v3_and_tables(s)
  : (m == 2) ? step_backing_hdr(s)
  : (m == 3) ? step_scan_backing(s)
  : s;

fn zero_step(s:ints, i:int, o:int) -> ints = w(s, o + i, 0);
fn sum_flag_step(s:ints, i:int, base:int, dst:int) -> ints =
  w(s, dst, r(s, dst) + r(s, 7944 + base + i));
fn first_fail_step(s:ints, i:int) -> ints =
  (r(s, 7939) == 0 && r(s, 7944 + i) == 0) ? w(s, 7939, i + 1) : s;

fn __l_emit_hdr(s:ints) -> ints =
  let passed = r(s, 7937) in
  let ff = r(s, 7939) in
  let g1 = (r(s, 7940) == 14) ? 1 : 0 in
  let g2 = (r(s, 7941) == 14) ? 1 : 0 in
  let g3 = (r(s, 7942) == 14) ? 1 : 0 in
  let all = (passed == 42 && ff == 0) ? 1 : 0 in
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1363365682); // "QCW2"

fn summarize(s:ints) -> ints =
  let s1 = iterate(sum_flag_step, 42, s, 0, 7937) in
  let s2 = iterate(sum_flag_step, 14, s1, 0, 7940) in
  let s3 = iterate(sum_flag_step, 14, s2, 14, 7941) in
  let s4 = iterate(sum_flag_step, 14, s3, 28, 7942) in
  __l_emit_hdr(iterate(first_fail_step, 42, s4));

fn main(s:ints) -> ints =
  let s0 = iterate(zero_step, 96, s, 7936) in
  let s1 = w(w(s0, 0, 27), 9, 0) in
  summarize(iterate(harness_tick, 800, s1));
