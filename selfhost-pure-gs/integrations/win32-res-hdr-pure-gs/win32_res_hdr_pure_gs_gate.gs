// Win32 / PE (.RES) Binary Resource Stream Security Verifier Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword `record`.
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..511]     : input .RES wire bytes (32-byte sentinel + entries)
//   s[1024..1034] : parser state & outputs
//     1024=err, 1025=done, 1026=pos, 1027=entries_seen, 1028=last_type,
//     1029=last_name, 1030=last_lang, 1031=last_data_sz, 1032=last_hdr_sz,
//     1033=total_data_bytes, 1034=in_len
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, sec_ok, abi_ver=1, magic=0x52455331)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

// ---------------------------------------------------------------------------
// Low-level strictly linear helpers
// ---------------------------------------------------------------------------
fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn rlu16(s:ints, o:int) -> int = u8(s, o) + u8(s, o + 1) * 256;
fn rlu32_hi(s:ints, o:int) -> int = u8(s, o + 3);
fn rlu32_pos(s:ints, o:int) -> int =
  u8(s, o) + u8(s, o + 1) * 256 + u8(s, o + 2) * 65536 + u8(s, o + 3) * 16777216;

fn wb1(s:ints, i:int, a:int) -> ints = w(s, i, a & 255);
fn wb4(s:ints, i:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, i, a & 255), i + 1, b & 255), i + 2, c & 255), i + 3, d & 255);
fn wlu16(s:ints, i:int, v:int) -> ints =
  w(w(s, i, v & 255), i + 1, (v >> 8) & 255);
fn wlu32(s:ints, i:int, v:int) -> ints =
  w(w(w(w(s, i, v & 255), i + 1, (v >> 8) & 255), i + 2, (v >> 16) & 255), i + 3, (v >> 24) & 255);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

// ---------------------------------------------------------------------------
// Win32 .RES Header & Entry Stream Validator
// Error codes:
//   0  = OK
//   1  = truncated sentinel (in_len < 32)
//   2  = invalid leading 32-byte null/marker entry
//   3  = truncated resource entry header (0 < in_len - pos < 32)
//   4  = DataSize bit-31 overflow
//   5  = invalid HeaderSize (< 32, misaligned, or bit-31 overflow)
//   6  = OOB HeaderSize or DataSize (pos + HeaderSize + DataSize > in_len)
//   7  = invalid Type numeric marker (!= 0xFFFF) or type_id outside 1..24
//   8  = invalid Name numeric marker (!= 0xFFFF)
//   9  = truncated DWORD alignment padding after resource data
//   10 = entry cap exceeded / unconsumed trailing bytes (pos != in_len)
// ---------------------------------------------------------------------------
fn __l_fail(s:ints, code:int) -> ints = w(w(s, 1024, code), 1025, 1);

fn __l_commit(s:ints, dsz:int, hsz:int, tid:int, nid:int, lang:int, nxt:int) -> ints =
  let cnt = r(s, 1027) + 1 in
  let tot = r(s, 1033) + dsz in
  let s1 = w(w(w(w(s, 1026, nxt), 1027, cnt), 1028, tid), 1029, nid) in
  w(w(w(w(s1, 1030, lang), 1031, dsz), 1032, hsz), 1033, tot);

fn __l_chk_ids(s:ints, pos:int, in_len:int, dsz:int, hsz:int) -> ints =
  rlu16(s, pos + 8) != 65535 ? __l_fail(s, 7) :
  let tid = rlu16(s, pos + 10) in
  (tid == 0 || tid > 24) ? __l_fail(s, 7) :
  rlu16(s, pos + 12) != 65535 ? __l_fail(s, 8) :
  let nid = rlu16(s, pos + 14) in
  let lang = rlu16(s, pos + 22) in
  let pad = (4 - (dsz & 3)) & 3 in
  (in_len - pos - hsz - dsz < pad) ? __l_fail(s, 9) :
  __l_commit(s, dsz, hsz, tid, nid, lang, pos + hsz + dsz + pad);

fn __l_chk_entry(s:ints, pos:int, in_len:int) -> ints =
  rlu32_hi(s, pos) >= 128 ? __l_fail(s, 4) :
  rlu32_hi(s, pos + 4) >= 128 ? __l_fail(s, 5) :
  let dsz = rlu32_pos(s, pos) in
  let hsz = rlu32_pos(s, pos + 4) in
  (hsz < 32 || (hsz & 3) != 0) ? __l_fail(s, 5) :
  (in_len - pos < hsz) ? __l_fail(s, 6) :
  (in_len - pos - hsz < dsz) ? __l_fail(s, 6) :
  __l_chk_ids(s, pos, in_len, dsz, hsz);

fn entry_step(s:ints, _i:int, in_len:int) -> ints =
  (r(s, 1024) != 0 || r(s, 1025) != 0) ? s :
  let pos = r(s, 1026) in
  pos == in_len ? w(s, 1025, 1) :
  (in_len - pos < 32) ? __l_fail(s, 3) :
  __l_chk_entry(s, pos, in_len);

fn __l_post(s:ints, in_len:int) -> ints =
  r(s, 1024) != 0 ? s :
  r(s, 1026) != in_len ? __l_fail(s, 10) : s;

fn __l_sentinel_ok(s:ints) -> int =
  (rlu32_hi(s, 0) == 0 && rlu32_pos(s, 0) == 0 &&
   rlu32_hi(s, 4) == 0 && rlu32_pos(s, 4) == 32 &&
   rlu16(s, 8) == 65535 && rlu16(s, 10) == 0 &&
   rlu16(s, 12) == 65535 && rlu16(s, 14) == 0) ? 1 : 0;

fn parse_res(s:ints, in_len:int) -> ints =
  let s0 = w(zero_range(s, 1024, 11), 1034, in_len) in
  in_len < 32 ? __l_fail(s0, 1) :
  __l_sentinel_ok(s0) == 0 ? __l_fail(s0, 2) :
  __l_post(iterate(entry_step, 16, w(s0, 1026, 32), in_len), in_len);

// ---------------------------------------------------------------------------
// Test-vector builders
// ---------------------------------------------------------------------------
fn put_sentinel(s:ints) -> ints =
  let s0 = wlu32(wlu32(s, 0, 0), 4, 32) in
  wlu16(wlu16(wlu16(wlu16(s0, 8, 65535), 10, 0), 12, 65535), 14, 0);

fn put_entry(s:ints, off:int, dsz:int, hsz:int, tid:int, nid:int, lang:int) -> ints =
  let s0 = wlu32(wlu32(s, off, dsz), off + 4, hsz) in
  let s1 = wlu16(wlu16(wlu16(wlu16(s0, off + 8, 65535), off + 10, tid), off + 12, 65535), off + 14, nid) in
  wlu16(s1, off + 22, lang);

// Canonical valid .RES stream (72 B):
//   0..31  : sentinel (dsz=0, hsz=32, Type=0xFFFF/0, Name=0xFFFF/0)
//   32..71 : entry (dsz=8, hsz=32, tid=3 RT_ICON, nid=101, lang=1033)
fn put_ok(s:ints) -> ints =
  put_entry(put_sentinel(zero_range(s, 0, 160)), 32, 8, 32, 3, 101, 1033);

// 17-entry stream (32 + 17*32 = 576 B -> cap exceeded at 16)
fn _put17_step(s:ints, i:int, _d:int) -> ints =
  put_entry(s, 32 + i * 32, 0, 32, 6, i + 1, 1033);
fn put_17_entries(s:ints) -> ints =
  iterate(_put17_step, 17, put_sentinel(zero_range(s, 0, 600)), 0);

fn chk_eq(s:ints, idx:int, slot:int, want:int) -> ints =
  w(s, 7944 + idx, r(s, slot) == want ? 1 : 0);

// ---------------------------------------------------------------------------
// Checks 0..11: Positive canonical stream & field extraction
// ---------------------------------------------------------------------------
fn run_p0(s:ints) -> ints =
  let s0  = chk_eq(parse_res(put_ok(s), 72), 0, 1024, 0) in
  let s1  = chk_eq(s0, 1, 1027, 1) in
  let s2  = chk_eq(s1, 2, 1028, 3) in
  let s3  = chk_eq(s2, 3, 1029, 101) in
  let s4  = chk_eq(s3, 4, 1030, 1033) in
  let s5  = chk_eq(s4, 5, 1031, 8) in
  let s6  = chk_eq(s5, 6, 1032, 32) in
  let s7  = chk_eq(s6, 7, 1033, 8) in
  let s8  = chk_eq(s7, 8, 1026, 72) in
  // 9: sentinel-only 32 B accepted
  let s9  = chk_eq(parse_res(put_sentinel(zero_range(s8, 0, 64)), 32), 9, 1024, 0) in
  // 10: unaligned DataSize=5 with 3 bytes DWORD padding (32+32+5+3=72 B)
  let s10 = chk_eq(parse_res(put_entry(put_sentinel(zero_range(s9, 0, 96)), 32, 5, 32, 6, 1, 1033), 72), 10, 1024, 0) in
  // 11: unaligned DataSize=1 with 3 bytes DWORD padding (32+32+1+3=68 B)
  chk_eq(parse_res(put_entry(put_sentinel(zero_range(s10, 0, 96)), 32, 1, 32, 10, 2, 0), 68), 11, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 12..21: Positive boundaries & multi-entry walk
// ---------------------------------------------------------------------------
fn run_p1(s:ints) -> ints =
  // 12: type_id=1 lower bound (RT_CURSOR)
  let s12 = chk_eq(parse_res(wlu16(put_ok(s), 42, 1), 72), 12, 1024, 0) in
  // 13: type_id=24 upper bound (RT_MANIFEST)
  let s13 = chk_eq(parse_res(wlu16(put_ok(s12), 42, 24), 72), 13, 1024, 0) in
  // 14: HeaderSize=36 (DWORD aligned > 32), dsz=4 -> 32+36+4=72 B
  let s14 = chk_eq(parse_res(put_entry(put_sentinel(zero_range(s13, 0, 96)), 32, 4, 36, 16, 1, 1033), 72), 14, 1024, 0) in
  // 15: DataSize=0 entry (32+32=64 B)
  let s15 = chk_eq(parse_res(put_entry(put_sentinel(zero_range(s14, 0, 96)), 32, 0, 32, 5, 1, 1033), 64), 15, 1024, 0) in
  // 16: Name ID=0 accepted
  let s16 = chk_eq(parse_res(wlu16(put_ok(s15), 46, 0), 72), 16, 1024, 0) in
  // 17: Name ID=65535 accepted
  let s17 = chk_eq(parse_res(wlu16(put_ok(s16), 46, 65535), 72), 17, 1024, 0) in
  // 18: 2-entry stream (32 + 40 + 36 = 108 B)
  let s18 = chk_eq(parse_res(put_entry(put_ok(s17), 72, 4, 32, 24, 1, 1033), 108), 18, 1024, 0) in
  // 19: verify entries_seen=2
  let s19 = chk_eq(s18, 19, 1027, 2) in
  // 20: verify total_data_bytes=12
  let s20 = chk_eq(s19, 20, 1033, 12) in
  // 21: DataSize=3 with 1 byte padding (32+32+3+1=68 B)
  chk_eq(parse_res(put_entry(put_sentinel(zero_range(s20, 0, 96)), 32, 3, 32, 14, 7, 1049), 68), 21, 1024, 0);

// ---------------------------------------------------------------------------
// Checks 22..32: Negative sentinel & truncation checks
// ---------------------------------------------------------------------------
fn run_n0(s:ints) -> ints =
  // 22: empty buffer (0 B)
  let s22 = chk_eq(parse_res(put_ok(s), 0), 22, 1024, 1) in
  // 23: truncated sentinel (31 B)
  let s23 = chk_eq(parse_res(put_ok(s22), 31), 23, 1024, 1) in
  // 24: sentinel DataSize != 0
  let s24 = chk_eq(parse_res(wlu32(put_ok(s23), 0, 4), 72), 24, 1024, 2) in
  // 25: sentinel HeaderSize != 32 (36)
  let s25 = chk_eq(parse_res(wlu32(put_ok(s24), 4, 36), 72), 25, 1024, 2) in
  // 26: sentinel Type marker != 0xFFFF
  let s26 = chk_eq(parse_res(wlu16(put_ok(s25), 8, 0), 72), 26, 1024, 2) in
  // 27: sentinel Type id != 0
  let s27 = chk_eq(parse_res(wlu16(put_ok(s26), 10, 1), 72), 27, 1024, 2) in
  // 28: sentinel Name marker != 0xFFFF
  let s28 = chk_eq(parse_res(wlu16(put_ok(s27), 12, 0), 72), 28, 1024, 2) in
  // 29: sentinel Name id != 0
  let s29 = chk_eq(parse_res(wlu16(put_ok(s28), 14, 1), 72), 29, 1024, 2) in
  // 30: truncated entry header (63 B)
  let s30 = chk_eq(parse_res(put_ok(s29), 63), 30, 1024, 3) in
  // 31: trailing 1 byte after valid stream (73 B)
  let s31 = chk_eq(parse_res(put_ok(s30), 73), 31, 1024, 3) in
  // 32: entry DataSize bit-31 set
  chk_eq(parse_res(wb4(put_ok(s31), 32, 0, 0, 0, 128), 72), 32, 1024, 4);

// ---------------------------------------------------------------------------
// Checks 33..43: Negative header size, OOB, type/name markers, pad & cap
// ---------------------------------------------------------------------------
fn run_n1(s:ints) -> ints =
  // 33: entry HeaderSize bit-31 set
  let s33 = chk_eq(parse_res(wb4(put_ok(s), 36, 0, 0, 0, 128), 72), 33, 1024, 5) in
  // 34: entry HeaderSize < 32 (28)
  let s34 = chk_eq(parse_res(wlu32(put_ok(s33), 36, 28), 72), 34, 1024, 5) in
  // 35: entry HeaderSize misaligned (34 % 4 != 0)
  let s35 = chk_eq(parse_res(wlu32(put_ok(s34), 36, 34), 72), 35, 1024, 5) in
  // 36: entry HeaderSize OOB (44 > 72 - 32)
  let s36 = chk_eq(parse_res(wlu32(put_ok(s35), 36, 44), 72), 36, 1024, 6) in
  // 37: entry DataSize OOB (9 > 72 - 64)
  let s37 = chk_eq(parse_res(wlu32(put_ok(s36), 32, 9), 72), 37, 1024, 6) in
  // 38: entry Type marker != 0xFFFF
  let s38 = chk_eq(parse_res(wlu16(put_ok(s37), 40, 1234), 72), 38, 1024, 7) in
  // 39: entry type_id == 0
  let s39 = chk_eq(parse_res(wlu16(put_ok(s38), 42, 0), 72), 39, 1024, 7) in
  // 40: entry type_id == 25 (> 24)
  let s40 = chk_eq(parse_res(wlu16(put_ok(s39), 42, 25), 72), 40, 1024, 7) in
  // 41: entry Name marker != 0xFFFF
  let s41 = chk_eq(parse_res(wlu16(put_ok(s40), 44, 0), 72), 41, 1024, 8) in
  // 42: truncated DWORD padding (dsz=5, hsz=32 at off=32, in_len=69 < 72)
  let s42 = chk_eq(parse_res(put_entry(put_sentinel(zero_range(s41, 0, 96)), 32, 5, 32, 6, 1, 1033), 69), 42, 1024, 9) in
  // 43: entry cap exceeded (17 entries = 576 B > 16 step limit)
  chk_eq(parse_res(put_17_entries(s42), 576), 43, 1024, 10);

// ---------------------------------------------------------------------------
// Summary aggregation over s[7944..7987] (44 checks)
// ---------------------------------------------------------------------------
fn sum_step(s:ints, i:int, _d:int) -> ints =
  let ok = r(s, 7944 + i) in
  ok == 1 ? w(w(s, 7937, r(s, 7937) + 1), 7938, r(s, 7938) + 1)
          : w(w(s, 7939, i + 1), 7938, r(s, 7938) + 1);

fn finalize_sum(s:ints) -> ints =
  let ok = (r(s, 7937) == 44 && r(s, 7938) == 44 && r(s, 7939) == 0) ? 1 : 0 in
  w(w(w(w(w(s, 7936, ok), 7940, ok), 7941, ok), 7942, 1), 7943, 1380274993);

fn main(s:ints) -> ints =
  finalize_sum(iterate(sum_step, 44,
    run_n1(run_n0(run_p1(run_p0(zero_range(s, 7936, 52))))), 0));
