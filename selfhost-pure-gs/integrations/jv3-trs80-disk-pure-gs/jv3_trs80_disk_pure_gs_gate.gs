// TRS-80 .jv3 Floppy Disk Image Sector Header Table & Write-Protect Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..1023]    : input bounded JV3 prefix (3*n_entries bytes + 1 write-protect byte)
//   s[1024..1039] : parsed state
//     1024=err, 1025=wp, 1026=used_count, 1027=free_count, 1028=total_data,
//     1029=side1_count, 1030=dden_count, 1031=last_track, 1032=last_sector,
//     1033=last_sec_size, 1034=n_entries, 1035=buf_len, 1036=fail_idx
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x4A563331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn wb1(s:ints, i:int, v:int) -> ints = w(s, i, v & 255);
fn wb3(s:ints, i:int, a:int, b:int, c:int) -> ints =
  w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn fail_at(s:ints, code:int, idx:int) -> ints = w(w(s, 1024, code), 1036, idx);

fn sec_size_of(flags:int) -> int =
  let sc = flags & 3 in
  sc == 0 ? 256 :
  sc == 1 ? 128 :
  sc == 2 ? 1024 : 512;

fn entry_step(s:ints, idx:int, n_entries:int) -> ints =
  let cur_err = r(s, 1024) in
  let cur_idx = r(s, 1036) in
  let cur_free = r(s, 1027) in
  let cur_used = r(s, 1026) in
  let cur_tot = r(s, 1028) in
  let cur_s1 = r(s, 1029) in
  let cur_dd = r(s, 1030) in
  let cur_trk = r(s, 1031) in
  let cur_sec = r(s, 1032) in
  let cur_ssz = r(s, 1033) in
  let halted = (cur_err != 0 || idx >= n_entries) ? 1 : 0 in
  let o = idx * 3 in
  let trk = u8(s, o) in
  let sec = u8(s, o + 1) in
  let fl = u8(s, o + 2) in
  let all_ff = (trk == 255 && sec == 255 && fl == 255) ? 1 : 0 in
  let any_ff = (trk == 255 || sec == 255 || fl == 255) ? 1 : 0 in
  let ssz = sec_size_of(fl) in
  let err = (halted == 1 || all_ff == 1) ? 0 :
    any_ff == 1 ? 3 :
    trk > 99 ? 4 :
    sec > 35 ? 5 :
    cur_tot > (1073741823 - ssz) ? 6 : 0 in
  let f = (halted == 0 && all_ff == 1) ? 1 : 0 in
  let u = (halted == 0 && all_ff == 0 && err == 0) ? 1 : 0 in
  let s1 = w(s, 1024, err != 0 ? err : cur_err) in
  let s2 = w(s1, 1036, err != 0 ? idx : cur_idx) in
  let s3 = w(s2, 1027, cur_free + f) in
  let s4 = w(s3, 1026, cur_used + u) in
  let s5 = w(s4, 1028, cur_tot + (u == 1 ? ssz : 0)) in
  let s6 = w(s5, 1029, cur_s1 + (u == 1 ? ((fl >> 4) & 1) : 0)) in
  let s7 = w(s6, 1030, cur_dd + (u == 1 ? ((fl >> 7) & 1) : 0)) in
  let s8 = w(s7, 1031, u == 1 ? trk : cur_trk) in
  let s9 = w(s8, 1032, u == 1 ? sec : cur_sec) in
  w(s9, 1033, u == 1 ? ssz : cur_ssz);

fn parse_jv3(s:ints, n_entries:int, buf_len:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(w(s0, 1034, n_entries), 1035, buf_len) in
  (n_entries < 1 || n_entries > 64 || buf_len < (n_entries * 3 + 1)) ? fail_at(s1, 1, 0) :
  let wp = u8(s1, n_entries * 3) in
  (wp != 0 && wp != 255) ? fail_at(s1, 2, n_entries) :
  let s2 = w(s1, 1025, wp) in
  iterate(entry_step, n_entries, s2, n_entries);

// Helper to parse with an explicit simulated cumulative byte count pre-seed (for overflow vector)
fn parse_jv3_pre(s:ints, n_entries:int, buf_len:int, pre_tot:int) -> ints =
  let s0 = zero_range(s, 1024, 16) in
  let s1 = w(w(w(s0, 1034, n_entries), 1035, buf_len), 1028, pre_tot) in
  (n_entries < 1 || n_entries > 64 || buf_len < (n_entries * 3 + 1)) ? fail_at(s1, 1, 0) :
  let wp = u8(s1, n_entries * 3) in
  (wp != 0 && wp != 255) ? fail_at(s1, 2, n_entries) :
  let s2 = w(s1, 1025, wp) in
  iterate(entry_step, n_entries, s2, n_entries);

// Helper to fill n free (FF, FF, FF) entries starting at s[0]
fn fill_free_step(s:ints, i:int, _d:int) -> ints = wb3(s, i * 3, 255, 255, 255);
fn mk_free_tbl(s:ints, n:int, wp:int) -> ints =
  wb1(iterate(fill_free_step, n, zero_range(s, 0, n * 3 + 4), 0), n * 3, wp);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  w(s, 7944 + idx, ok != 0 ? 1 : 0);

fn check_err(s:ints, idx:int, want:int) -> ints =
  rec_chk(s, idx, r(s, 1024) == want ? 1 : 0);

fn run_t1a(s_in:ints) -> ints =
  let z0 = zero_range(s_in, 7936, 64) in
  let z1 = zero_range(z0, 1024, 16) in
  // 0: single valid entry (trk=0, sec=0, fl=0 -> 256B, wp=0)
  let t0 = wb1(wb3(zero_range(z1, 0, 16), 0, 0, 0, 0), 3, 0) in
  let a0 = check_err(parse_jv3(t0, 1, 4), 0, 0) in
  // 1: verify wp=0, used=1, free=0, total_data=256
  let a1 = rec_chk(a0, 1, (r(a0, 1025) == 0 && r(a0, 1026) == 1 && r(a0, 1027) == 0 && r(a0, 1028) == 256) ? 1 : 0) in
  // 2: all 4 size codes (0->256, 1->128, 2->1024, 3->512) -> total=1920, wp=255
  let t2a = wb3(zero_range(a1, 0, 20), 0, 0, 0, 0) in
  let t2b = wb3(t2a, 3, 1, 1, 1) in
  let t2c = wb3(t2b, 6, 2, 2, 2) in
  let t2d = wb1(wb3(t2c, 9, 3, 3, 3), 12, 255) in
  let a2 = check_err(parse_jv3(t2d, 4, 13), 2, 0) in
  // 3: verify wp=255, used=4, total_data=1920, last_sec_size=512
  let a3 = rec_chk(a2, 3, (r(a2, 1025) == 255 && r(a2, 1026) == 4 && r(a2, 1028) == 1920 && r(a2, 1033) == 512) ? 1 : 0) in
  // 4: side bit (16) and density bit (128) counting
  let t4a = wb3(zero_range(a3, 0, 16), 0, 10, 5, 16) in
  let t4b = wb3(t4a, 3, 20, 10, 128) in
  let t4c = wb1(wb3(t4b, 6, 30, 15, 144), 9, 0) in
  let a4 = check_err(parse_jv3(t4c, 3, 10), 4, 0) in
  // 5: verify side1_count=2, dden_count=2, last_track=30, last_sector=15
  rec_chk(a4, 5, (r(a4, 1029) == 2 && r(a4, 1030) == 2 && r(a4, 1031) == 30 && r(a4, 1032) == 15) ? 1 : 0);

fn run_t1b(b0:ints) -> ints =
  // 6: max track=99, max sector=35 accepted
  let t6 = wb1(wb3(zero_range(b0, 0, 16), 0, 99, 35, 0), 3, 0) in
  let b1 = check_err(parse_jv3(t6, 1, 4), 6, 0) in
  // 7: all-free table (4 entries) accepted
  let b2 = check_err(parse_jv3(mk_free_tbl(b1, 4, 0), 4, 13), 7, 0) in
  // 8: verify free=4, used=0, total_data=0
  let b3 = rec_chk(b2, 8, (r(b2, 1027) == 4 && r(b2, 1026) == 0 && r(b2, 1028) == 0) ? 1 : 0) in
  // 9: mixed used + free entries
  let t9 = wb1(wb3(mk_free_tbl(b3, 3, 255), 3, 40, 17, 131), 9, 255) in
  let b4 = check_err(parse_jv3(t9, 3, 10), 9, 0) in
  // 10: verify used=1, free=2, total_data=512
  let b5 = rec_chk(b4, 10, (r(b4, 1026) == 1 && r(b4, 1027) == 2 && r(b4, 1028) == 512) ? 1 : 0) in
  // 11: size_code=1 (128B) exact
  let t11 = wb1(wb3(zero_range(b5, 0, 8), 0, 0, 0, 1), 3, 0) in
  let b6 = check_err(parse_jv3(t11, 1, 4), 11, 0) in
  // 12: verify total_data=128
  let b7 = rec_chk(b6, 12, r(b6, 1028) == 128 ? 1 : 0) in
  // 13: size_code=2 (1024B) exact
  let t13 = wb1(wb3(zero_range(b7, 0, 8), 0, 0, 0, 2), 3, 0) in
  let b8 = check_err(parse_jv3(t13, 1, 4), 13, 0) in
  // 14: verify total_data=1024
  rec_chk(b8, 14, r(b8, 1028) == 1024 ? 1 : 0);

fn run_t2a(c0:ints) -> ints =
  // 15..16: max 64-entry free table accepted, free_count=64
  let c1 = check_err(parse_jv3(mk_free_tbl(c0, 64, 0), 64, 193), 15, 0) in
  let c2 = rec_chk(c1, 16, r(c1, 1027) == 64 ? 1 : 0) in
  // 17: extra trailing data bytes after wp byte allowed
  let t17 = wb1(wb3(zero_range(c2, 0, 16), 0, 0, 0, 0), 3, 0) in
  let c3 = check_err(parse_jv3(t17, 1, 260), 17, 0) in
  // 18..20: bad n_entries (0, 65) and truncated buf_len
  let c4 = check_err(parse_jv3(c3, 0, 1), 18, 1) in
  let c5 = check_err(parse_jv3(c4, 65, 196), 19, 1) in
  let c6 = check_err(parse_jv3(c5, 1, 3), 20, 1) in
  // 21: truncated multi-entry table (4 entries needs 13B, got 12B)
  let c7 = check_err(parse_jv3(c6, 4, 12), 21, 1) in
  // 22..24: invalid write-protect byte (1, 127, 254)
  let t22 = wb1(wb3(zero_range(c7, 0, 8), 0, 0, 0, 0), 3, 1) in
  let c8 = check_err(parse_jv3(t22, 1, 4), 22, 2) in
  let t23 = wb1(wb3(zero_range(c8, 0, 8), 0, 0, 0, 0), 3, 127) in
  let c9 = check_err(parse_jv3(t23, 1, 4), 23, 2) in
  let t24 = wb1(wb3(zero_range(c9, 0, 8), 0, 0, 0, 0), 3, 254) in
  check_err(parse_jv3(t24, 1, 4), 24, 2);

fn run_t2b(d0:ints) -> ints =
  // 25..30: malformed free entries (partial 0xFF)
  let d1 = check_err(parse_jv3(wb1(wb3(zero_range(d0, 0, 8), 0, 255, 0, 0), 3, 0), 1, 4), 25, 3) in
  let d2 = check_err(parse_jv3(wb1(wb3(zero_range(d1, 0, 8), 0, 0, 255, 0), 3, 0), 1, 4), 26, 3) in
  let d3 = check_err(parse_jv3(wb1(wb3(zero_range(d2, 0, 8), 0, 0, 0, 255), 3, 0), 1, 4), 27, 3) in
  let d4 = check_err(parse_jv3(wb1(wb3(zero_range(d3, 0, 8), 0, 255, 255, 0), 3, 0), 1, 4), 28, 3) in
  let d5 = check_err(parse_jv3(wb1(wb3(zero_range(d4, 0, 8), 0, 255, 0, 255), 3, 0), 1, 4), 29, 3) in
  let d6 = check_err(parse_jv3(wb1(wb3(zero_range(d5, 0, 8), 0, 0, 255, 255), 3, 0), 1, 4), 30, 3) in
  // 31..33: out-of-range track (100, 127, 254)
  let d7 = check_err(parse_jv3(wb1(wb3(zero_range(d6, 0, 8), 0, 100, 0, 0), 3, 0), 1, 4), 31, 4) in
  let d8 = check_err(parse_jv3(wb1(wb3(zero_range(d7, 0, 8), 0, 127, 0, 0), 3, 0), 1, 4), 32, 4) in
  let d9 = check_err(parse_jv3(wb1(wb3(zero_range(d8, 0, 8), 0, 254, 0, 0), 3, 0), 1, 4), 33, 4) in
  // 34..36: out-of-range sector (36, 127, 254)
  let d10 = check_err(parse_jv3(wb1(wb3(zero_range(d9, 0, 8), 0, 0, 36, 0), 3, 0), 1, 4), 34, 5) in
  let d11 = check_err(parse_jv3(wb1(wb3(zero_range(d10, 0, 8), 0, 0, 127, 0), 3, 0), 1, 4), 35, 5) in
  check_err(parse_jv3(wb1(wb3(zero_range(d11, 0, 8), 0, 0, 254, 0), 3, 0), 1, 4), 36, 5);

fn run_t3(e0:ints) -> ints =
  // 37: bit-31 overflow guard on cumulative data size (pre=1073741823-255, sec=256)
  let t37 = wb1(wb3(zero_range(e0, 0, 8), 0, 0, 0, 0), 3, 0) in
  let e1 = check_err(parse_jv3_pre(t37, 1, 4, 1073741568), 37, 6) in
  // 38: exact boundary fit (pre=1073741823-256, sec=256 -> OK)
  let t38 = wb1(wb3(zero_range(e1, 0, 8), 0, 0, 0, 0), 3, 0) in
  let e2 = check_err(parse_jv3_pre(t38, 1, 4, 1073741567), 38, 0) in
  // 39: verify fail_idx recorded on entry 2 bad track
  let t39a = wb3(zero_range(e2, 0, 16), 0, 0, 0, 0) in
  let t39b = wb3(t39a, 3, 1, 1, 0) in
  let t39c = wb1(wb3(t39b, 6, 100, 0, 0), 9, 0) in
  let e3 = check_err(parse_jv3(t39c, 3, 10), 39, 4) in
  let e4 = rec_chk(e3, 40, r(e3, 1036) == 2 ? 1 : 0) in
  // 41: non-zero reserved/DAM bits in flags allowed when track/sector valid
  let t41 = wb1(wb3(zero_range(e4, 0, 8), 0, 5, 5, 252), 3, 0) in
  let e5 = check_err(parse_jv3(t41, 1, 4), 41, 0) in
  // 42: verify flags=252 -> dden=1, side1=1, size_code=0 -> 256B
  let e6 = rec_chk(e5, 42, (r(e5, 1029) == 1 && r(e5, 1030) == 1 && r(e5, 1028) == 256) ? 1 : 0) in
  // 43: malformed free entry at entry 1 records fail_idx=1
  let t43a = wb3(zero_range(e6, 0, 12), 0, 0, 0, 0) in
  let t43b = wb1(wb3(t43a, 3, 255, 1, 0), 6, 0) in
  let e7 = parse_jv3(t43b, 2, 7) in
  rec_chk(e7, 43, (r(e7, 1024) == 3 && r(e7, 1036) == 1) ? 1 : 0);

fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1247163185);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_t3(run_t2b(run_t2a(run_t1b(run_t1a(s))))), 0));
