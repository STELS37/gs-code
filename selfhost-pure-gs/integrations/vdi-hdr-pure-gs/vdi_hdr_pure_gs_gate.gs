// Pure-GS zero-libc strict VirtualBox VDI v1.1 Disk Image Header parser
// and security/geometry verifier gate.
// Strictly linear s:ints (every let-bound ints has refcount == 1 per
// docs/PURE_GS_LINEAR_INTS_GUIDE.md), ZERO recursion, ZERO nested iterate,
// zero signed i32 bit-31 shifts, zero external imports.

fn r(s:ints, o:int) -> int = ints_get(s, o, 0);
fn w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

// Byte reader from VDI header buffer at s[2000..2511]
fn rb(s:ints, o:int) -> int = r(s, 2000 + o);

// Safe LE readers (no signed bit-31 shifts)
fn le16u(s:ints, o:int) -> int = rb(s, o) + rb(s, o + 1) * 256;
fn le32_hi_bad(s:ints, o:int) -> int = (rb(s, o + 3) >= 64) ? 1 : 0; // cap < 1 GiB
fn le32_pos(s:ints, o:int) -> int =
  rb(s, o) + rb(s, o + 1) * 256 + rb(s, o + 2) * 65536 + rb(s, o + 3) * 16777216;
fn le64_hi_nz(s:ints, o:int) -> int =
  (rb(s, o + 4) != 0 || rb(s, o + 5) != 0 || rb(s, o + 6) != 0 || rb(s, o + 7) != 0) ? 1 : 0;

// Exact power-of-2 check for block_size in 65536..67108864 (64 KiB .. 64 MiB)
fn is_valid_block_size(b:int) -> int =
  (b == 65536 || b == 131072 || b == 262144 || b == 524288
   || b == 1048576 || b == 2097152 || b == 4194304 || b == 8388608
   || b == 16777216 || b == 33554432 || b == 67108864) ? 1 : 0;

fn fail(s:ints, code:int) -> ints = w(w(s, 8, code), 0, 26);

// State slots s[0..15]:
//  0: mode
//     0 = CHECK_CORE (sig, version, header_size, image_type, sector_size, block_size)
//     1 = CHECK_GEOM (disk_size, blocks_in_hdd, blocks_allocated, offset_blocks, offset_data)
//     2 = CHECK_UUID (non-zero uuid_create at offset 392..407)
//     7 = DONE_OK
//    26 = CASE_DONE
//    27 = LOAD_CASE
//    28 = ALL_DONE
//  8: err (0=OK, 1..12)
//  9: cur_case_id

fn step_core(s:ints) -> ints =
  // LE signature 0xBEDA107F at offset 0x40 (64) = 0x7F 0x10 0xDA 0xBE = 127, 16, 218, 190
  (rb(s, 64) != 127 || rb(s, 65) != 16 || rb(s, 66) != 218 || rb(s, 67) != 190) ? fail(s, 1)
  // version 0x00010001 (minor=1, major=1) at offset 68
  : (le16u(s, 68) != 1 || le16u(s, 70) != 1) ? fail(s, 2)
  // header_size in 400..512 at offset 72
  : (le32_hi_bad(s, 72) == 1) ? fail(s, 3)
  : let hs = le32_pos(s, 72) in
    (hs < 400 || hs > 512) ? fail(s, 3)
    // image_type allowlist {1, 2, 3, 4} at offset 76
    : (le32_hi_bad(s, 76) == 1) ? fail(s, 4)
    : let it = le32_pos(s, 76) in
      (it < 1 || it > 4) ? fail(s, 4)
      // sector_size == 512 at offset 360 (0x168)
      : (le32_hi_bad(s, 360) == 1 || le32_pos(s, 360) != 512) ? fail(s, 5)
      // block_size power-of-2 in 65536..67108864 at offset 376 (0x178)
      : (le32_hi_bad(s, 376) == 1) ? fail(s, 6)
      : (is_valid_block_size(le32_pos(s, 376)) == 0) ? fail(s, 6)
      : w(s, 0, 1);

fn step_geom(s:ints) -> ints =
  // disk_size (u64 LE) at offset 368 (0x170): > 0 and multiple of 512
  (le64_hi_nz(s, 368) == 1 || le32_hi_bad(s, 368) == 1) ? fail(s, 7)
  : let dsz = le32_pos(s, 368) in
    (dsz == 0 || dsz % 512 != 0) ? fail(s, 7)
    // blocks_in_hdd at offset 384 (0x180): > 0 and <= 134217728 (anti-overflow for *4)
    : (le32_hi_bad(s, 384) == 1) ? fail(s, 8)
    : let bih = le32_pos(s, 384) in
      (bih == 0 || bih > 134217728) ? fail(s, 8)
      // blocks_allocated at offset 388 (0x184): <= blocks_in_hdd
      : (le32_hi_bad(s, 388) == 1 || le32_pos(s, 388) > bih) ? fail(s, 9)
      // offset_blocks at offset 340 (0x154): >= 512 and 512-byte aligned
      : (le32_hi_bad(s, 340) == 1) ? fail(s, 10)
      : let ob = le32_pos(s, 340) in
        (ob < 512 || ob % 512 != 0) ? fail(s, 10)
        // offset_data at offset 344 (0x158): >= offset_blocks + blocks_in_hdd * 4
        : (le32_hi_bad(s, 344) == 1) ? fail(s, 11)
        : let od = le32_pos(s, 344) in
          let bmap_bytes = bih * 4 in
          let min_data = ob + bmap_bytes in
          (min_data < ob || od < min_data) ? fail(s, 11)
          : w(s, 0, 2);

fn step_uuid(s:ints) -> ints =
  // Non-zero uuid_create at offset 392..407 (0x188)
  let nz = rb(s, 392) + rb(s, 393) + rb(s, 394) + rb(s, 395)
         + rb(s, 396) + rb(s, 397) + rb(s, 398) + rb(s, 399)
         + rb(s, 400) + rb(s, 401) + rb(s, 402) + rb(s, 403)
         + rb(s, 404) + rb(s, 405) + rb(s, 406) + rb(s, 407) in
  (nz == 0) ? fail(s, 12) : w(s, 0, 7);

// LE writers
fn put_le32(s:ints, o:int, v:int) -> ints =
  put4(s, 2000 + o, v % 256, (v / 256) % 256, (v / 65536) % 256, (v / 16777216) % 256);

fn put_le64_lo(s:ints, o:int, v:int) -> ints =
  put_le32(put_le32(s, o, v), o + 4, 0);

// Valid base VDI v1.1 header (offsets 64..407)
fn base_vdi(s:ints) -> ints =
  let s1 = put4(s, 2064, 127, 16, 218, 190) in                       // sig 0xBEDA107F
  let s2 = put4(s1, 2068, 1, 0, 1, 0) in                             // version 0x00010001
  let s3 = put_le32(put_le32(s2, 72, 400), 76, 1) in                 // hdr_sz=400, type=1 (Dynamic)
  let s4 = put_le32(put_le32(s3, 340, 1024), 344, 2048) in           // off_blk=1024, off_data=2048
  let s5 = put_le32(s4, 360, 512) in                                 // sector_size=512
  let s6 = put_le64_lo(s5, 368, 104857600) in                        // disk_size=100 MiB
  let s7 = put_le32(s6, 376, 1048576) in                             // block_size=1 MiB
  let s8 = put_le32(put_le32(s7, 384, 100), 388, 10) in              // blocks=100, alloc=10
  let s9 = put8(s8, 2392, 1, 2, 3, 4, 5, 6, 7, 8) in                 // uuid[0..7]
  put8(s9, 2400, 9, 10, 11, 12, 13, 14, 15, 16);                     // uuid[8..15]

fn clear_uuid(s:ints) -> ints =
  put8(put8(s, 2392, 0, 0, 0, 0, 0, 0, 0, 0), 2400, 0, 0, 0, 0, 0, 0, 0, 0);

fn load_case(s:ints, id:int) -> ints =
  (id == 0) ? base_vdi(s)
  : (id == 1) ? put_le32(base_vdi(s), 76, 2)                                     // Fixed
  : (id == 2) ? put_le32(base_vdi(s), 76, 3)                                     // Undo
  : (id == 3) ? put_le32(base_vdi(s), 76, 4)                                     // Diff
  : (id == 4) ? put_le32(base_vdi(s), 72, 400)                                   // hdr_sz min
  : (id == 5) ? put_le32(base_vdi(s), 72, 512)                                   // hdr_sz max
  : (id == 6) ? put_le32(base_vdi(s), 376, 65536)                                // block_sz 64 KiB
  : (id == 7) ? put_le32(base_vdi(s), 376, 67108864)                             // block_sz 64 MiB
  : (id == 8) ? put_le32(base_vdi(s), 388, 0)                                    // alloc=0
  : (id == 9) ? put_le32(base_vdi(s), 388, 100)                                  // alloc==blocks
  : (id == 10) ? put_le32(base_vdi(s), 340, 512)                                 // off_blk=512
  : (id == 11) ? put_le32(put_le32(base_vdi(s), 340, 4096), 344, 4608)           // 4096/4608
  : (id == 12) ? put_le32(base_vdi(s), 344, 1424)                                // exact boundary 1024+400
  : (id == 13) ? w(clear_uuid(base_vdi(s)), 2407, 1)                             // uuid last byte=1
  : (id == 14) ? w(base_vdi(s), 2064, 126)                                       // bad sig byte 0
  : (id == 15) ? w(base_vdi(s), 2067, 191)                                       // bad sig byte 3
  : (id == 16) ? put4(base_vdi(s), 2068, 2, 0, 1, 0)                             // minor=2
  : (id == 17) ? put4(base_vdi(s), 2068, 1, 0, 2, 0)                             // major=2
  : (id == 18) ? put_le32(base_vdi(s), 72, 399)                                  // hdr_sz=399
  : (id == 19) ? put_le32(base_vdi(s), 72, 513)                                  // hdr_sz=513
  : (id == 20) ? put_le32(base_vdi(s), 76, 0)                                    // image_type=0
  : (id == 21) ? put_le32(base_vdi(s), 76, 5)                                    // image_type=5
  : (id == 22) ? put_le32(base_vdi(s), 360, 1024)                                // sector_size=1024
  : (id == 23) ? put_le32(base_vdi(s), 360, 0)                                   // sector_size=0
  : (id == 24) ? put_le32(base_vdi(s), 376, 32768)                               // block_sz < 64K
  : (id == 25) ? put_le32(base_vdi(s), 376, 134217728)                           // block_sz > 64M
  : (id == 26) ? put_le32(base_vdi(s), 376, 100000)                              // block_sz not pow2
  : (id == 27) ? put_le32(base_vdi(s), 376, 131073)                              // block_sz not pow2
  : (id == 28) ? put_le64_lo(base_vdi(s), 368, 0)                                // disk_size=0
  : (id == 29) ? put_le32(base_vdi(s), 372, 1)                                   // disk_size hi!=0
  : (id == 30) ? put_le64_lo(base_vdi(s), 368, 104857601)                        // disk_size % 512 != 0
  : (id == 31) ? put_le32(base_vdi(s), 384, 0)                                   // blocks_in_hdd=0
  : (id == 32) ? put_le32(base_vdi(s), 384, 134217729)                           // blocks overflow cap
  : (id == 33) ? put_le32(base_vdi(s), 388, 101)                                 // alloc > blocks
  : (id == 34) ? put_le32(base_vdi(s), 340, 0)                                   // off_blk=0
  : (id == 35) ? put_le32(base_vdi(s), 340, 511)                                 // off_blk=511
  : (id == 36) ? put_le32(base_vdi(s), 340, 1000)                                // off_blk unaligned
  : (id == 37) ? put_le32(base_vdi(s), 344, 1423)                                // off_data < min
  : (id == 38) ? put_le32(base_vdi(s), 344, 512)                                 // off_data overlaps
  : (id == 39) ? w(base_vdi(s), 2343, 64)                                        // off_blk hi >= 64
  : (id == 40) ? w(base_vdi(s), 2347, 64)                                        // off_data hi >= 64
  : clear_uuid(base_vdi(s));                                                     // zero uuid_create

fn case_exp(id:int) -> int =
  (id <= 13) ? 0
  : (id == 14 || id == 15) ? 1
  : (id == 16 || id == 17) ? 2
  : (id == 18 || id == 19) ? 3
  : (id == 20 || id == 21) ? 4
  : (id == 22 || id == 23) ? 5
  : (id >= 24 && id <= 27) ? 6
  : (id >= 28 && id <= 30) ? 7
  : (id == 31 || id == 32) ? 8
  : (id == 33) ? 9
  : (id >= 34 && id <= 36) ? 10
  : (id == 37 || id == 38) ? 11
  : (id == 39) ? 10
  : (id == 40) ? 11
  : 12;

fn init_case_state(s:ints, id:int) -> ints =
  let s1 = load_case(s, id) in
  w(w(put8(s1, 0, 0, 0, 0, 0, 0, 0, 0, 0), 8, 0), 9, id);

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
  : (m == 0) ? step_core(s)
  : (m == 1) ? step_geom(s)
  : (m == 2) ? step_uuid(s)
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
  put4(put4(s, 7936, all, passed, 42, ff), 7940, g1, g2, g3, 1447315761); // "VDI1"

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
