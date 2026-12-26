// Palm OS .prc/.pdb 78-byte Database Header & Entry Table Validator Gate
// Standalone deterministic Pure-GS zero-libc gate (44 checks).
// Strict single-use linear s:ints, zero recursion, zero nested iterate,
// zero signed i32 bit-31 shifts, no reserved keyword 'record'.
//
// Region ABI (8192 i32 words = 32768 B LE):
//   s[0..4095]    : bounded input buffer (78B header + PRC 10B / PDB 8B entries)
//   s[7000..7019] : parsed state
//     7000=err (0=OK, 1=trunc_hdr, 2=empty_name, 3=bad_name,
//               4=bad_type, 5=bad_creator, 6=zero_entries, 7=too_many_entries,
//               8=trunc_tbl, 9=off_hi_bit, 10=off_before_tbl,
//               11=off_oob, 12=off_non_mono)
//     7001=attributes, 7002=version, 7003=create_time, 7004=mod_time,
//     7005=num_entries, 7006=is_prc, 7007=entry_size, 7008=tbl_end,
//     7009=buf_len, 7010=name_len, 7011=name_ok, 7012=seen_nul,
//     7013=walk_err, 7014=prev_off, 7015=last_off, 7016=type_ok,
//     7017=creator_ok, 7018=walk_cnt
//   s[7936..7943] : (overall_ok, passed, total=44, last_fail, hdr_ok, tbl_ok, abi_ver=1, magic=0x50444231)
//   s[7944..7987] : per-check PASS(1)/FAIL(0) flags (0..43)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn u8(s:ints, i:int) -> int = r(s, i) & 255;

fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;

fn be16(s:ints, i:int) -> int = (u8(s, i) << 8) | u8(s, i + 1);
fn be32_pos(s:ints, i:int) -> int =
  ((u8(s, i) & 127) << 24) | (u8(s, i + 1) << 16) | (u8(s, i + 2) << 8) | u8(s, i + 3);

fn zero_step(s:ints, i:int, base:int) -> ints = w(s, base + i, 0);
fn zero_range(s:ints, base:int, n:int) -> ints = iterate(zero_step, n, s, base);

fn write_be32(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, (val >> 24) & 127) in
  let s2 = w(s1, pos + 1, (val >> 16) & 255) in
  let s3 = w(s2, pos + 2, (val >> 8) & 255) in
  w(s3, pos + 3, val & 255);

fn write_be16(s:ints, pos:int, val:int) -> ints =
  let s1 = w(s, pos, (val >> 8) & 255) in
  w(s1, pos + 1, val & 255);

fn write_4cc(s:ints, pos:int, a:int, b:int, c:int, d:int) -> ints =
  let s1 = w(s, pos, a) in
  let s2 = w(s1, pos + 1, b) in
  let s3 = w(s2, pos + 2, c) in
  w(s3, pos + 3, d);

fn name_step(s:ints, i:int, _d:int) -> ints =
  let cur_ok = r(s, 7011) in
  let cur_nul = r(s, 7012) in
  let cur_len = r(s, 7010) in
  let b = u8(s, i) in
  let next_nul = (cur_nul == 1 || b == 0) ? 1 : 0 in
  let next_ok = (cur_ok == 0) ? 0 :
    (cur_nul == 0 ? ((b == 0 || is_print(b) == 1) ? 1 : 0) : (b == 0 ? 1 : 0)) in
  let next_len = (cur_nul == 0 && b != 0) ? (cur_len + 1) : cur_len in
  let s1 = w(s, 7011, next_ok) in
  let s2 = w(s1, 7012, next_nul) in
  w(s2, 7010, next_len);

fn walk_entry_step(s:ints, i:int, _d:int) -> ints =
  let cur_err = r(s, 7013) in
  let is_prc = r(s, 7006) in
  let esz = r(s, 7007) in
  let tbl_end = r(s, 7008) in
  let blen = r(s, 7009) in
  let prev_off = r(s, 7014) in
  let cur_cnt = r(s, 7018) in
  let off_pos = 78 + i * esz + (is_prc == 1 ? 6 : 0) in
  let hi_bad = (u8(s, off_pos) & 128) != 0 ? 1 : 0 in
  let off = be32_pos(s, off_pos) in
  let e = cur_err != 0 ? cur_err :
    hi_bad == 1 ? 9 :
    off < tbl_end ? 10 :
    off >= blen ? 11 :
    (i > 0 && off <= prev_off) ? 12 : 0 in
  let next_prev = (e == 0) ? off : prev_off in
  let next_cnt = (e == 0) ? (cur_cnt + 1) : cur_cnt in
  let s1 = w(s, 7013, e) in
  let s2 = w(s1, 7014, next_prev) in
  let s3 = w(s2, 7015, next_prev) in
  w(s3, 7018, next_cnt);

fn parse_palm(s_in:ints, buf_len:int) -> ints =
  let s0 = zero_range(s_in, 7000, 20) in
  let s1 = w(w(s0, 7009, buf_len), 7011, 1) in
  let trunc_hdr = buf_len < 78 ? 1 : 0 in
  let s2 = iterate(name_step, 32, s1, 0) in
  let name0 = u8(s2, 0) in
  let name_ok = r(s2, 7011) in
  let name_len = r(s2, 7010) in
  let attr = be16(s2, 32) in
  let ver = be16(s2, 34) in
  let ctime = be32_pos(s2, 36) in
  let mtime = be32_pos(s2, 40) in
  let t0 = u8(s2, 60) in
  let t1 = u8(s2, 61) in
  let t2 = u8(s2, 62) in
  let t3 = u8(s2, 63) in
  let type_ok = (is_print(t0) == 1 && is_print(t1) == 1 && is_print(t2) == 1 && is_print(t3) == 1) ? 1 : 0 in
  let c0 = u8(s2, 64) in
  let c1 = u8(s2, 65) in
  let c2 = u8(s2, 66) in
  let c3 = u8(s2, 67) in
  let creator_ok = (is_print(c0) == 1 && is_print(c1) == 1 && is_print(c2) == 1 && is_print(c3) == 1) ? 1 : 0 in
  let nent = be16(s2, 76) in
  let is_prc = (attr & 1) == 1 ? 1 : 0 in
  let esz = is_prc == 1 ? 10 : 8 in
  let nent_ok = (nent >= 1 && nent <= 256) ? 1 : 0 in
  let tbl_fits = (trunc_hdr == 0 && nent_ok == 1 && nent <= ((buf_len - 78) / esz)) ? 1 : 0 in
  let tbl_end = tbl_fits == 1 ? (78 + nent * esz) : 0 in
  let hdr_err = trunc_hdr == 1 ? 1 :
    name0 == 0 ? 2 :
    (name_ok == 0 || name_len == 0) ? 3 :
    type_ok == 0 ? 4 :
    creator_ok == 0 ? 5 :
    nent == 0 ? 6 :
    nent > 256 ? 7 :
    tbl_fits == 0 ? 8 : 0 in
  let s3 = w(w(w(w(s2, 7001, attr), 7002, ver), 7003, ctime), 7004, mtime) in
  let s4 = w(w(w(w(s3, 7005, nent), 7006, is_prc), 7007, esz), 7008, tbl_end) in
  let s5 = w(w(s4, 7016, type_ok), 7017, creator_ok) in
  let walk_n = hdr_err == 0 ? nent : 0 in
  let s6 = iterate(walk_entry_step, walk_n, s5, 0) in
  let walk_err = r(s6, 7013) in
  let final_err = hdr_err != 0 ? hdr_err : walk_err in
  w(s6, 7000, final_err);

// Helper to construct a valid Palm DB header ("TestDB", type "appl"/"DATA", creator "TEST")
fn mk_hdr(s0:ints, attr:int, ver:int, nent:int, is_app:int) -> ints =
  let s1 = zero_range(s0, 0, 256) in
  // db_name = "TestDB"
  let s2 = w(w(w(w(w(w(s1, 0, 84), 1, 101), 2, 115), 3, 116), 4, 68), 5, 66) in
  let s3 = write_be16(s2, 32, attr) in
  let s4 = write_be16(s3, 34, ver) in
  let s5 = write_be32(s4, 36, 1700000000) in
  let s6 = write_be32(s5, 40, 1700000100) in
  // type_id: "appl" (97,112,112,108) or "DATA" (68,65,84,65)
  let s7 = is_app == 1 ? write_4cc(s6, 60, 97, 112, 112, 108) : write_4cc(s6, 60, 68, 65, 84, 65) in
  // creator_id: "TEST"
  let s8 = write_4cc(s7, 64, 84, 69, 83, 84) in
  write_be16(s8, 76, nent);

// PRC 10-byte entry: type(4) + id(2) + offset(4)
fn put_prc_ent(s0:ints, idx:int, off:int) -> ints =
  let base = 78 + idx * 10 in
  let s1 = write_4cc(s0, base, 99, 111, 100, 101) in
  let s2 = write_be16(s1, base + 4, idx) in
  write_be32(s2, base + 6, off);

// PDB 8-byte entry: offset(4) + attrs(1) + uid(3)
fn put_pdb_ent(s0:ints, idx:int, off:int) -> ints =
  let base = 78 + idx * 8 in
  let s1 = write_be32(s0, base, off) in
  let s2 = w(s1, base + 4, 0) in
  w(w(w(s2, base + 5, 0), base + 6, 0), base + 7, idx + 1);

fn rec_chk(s:ints, idx:int, ok:int) -> ints =
  let p = r(s, 7937) in
  let lf = r(s, 7939) in
  let s1 = w(s, 7944 + idx, ok) in
  let s2 = w(s1, 7937, ok == 1 ? (p + 1) : p) in
  w(s2, 7939, ok == 1 ? lf : (idx + 1));

// Group A (0..9): Valid PRC & PDB headers and parsed metadata
fn tests_a(s0:ints) -> ints =
  let s1 = mk_hdr(s0, 1, 2, 2, 1) in
  let s2 = put_prc_ent(put_prc_ent(s1, 0, 100), 1, 150) in
  let s3 = parse_palm(s2, 200) in
  let c0 = r(s3, 7000) == 0 ? 1 : 0 in
  let c1 = r(s3, 7006) == 1 ? 1 : 0 in
  let c2 = r(s3, 7007) == 10 ? 1 : 0 in
  let c3 = r(s3, 7008) == 98 ? 1 : 0 in
  let c4 = r(s3, 7010) == 6 ? 1 : 0 in
  let c5 = r(s3, 7002) == 2 ? 1 : 0 in
  let c6 = r(s3, 7003) == 1700000000 ? 1 : 0 in
  let c7 = r(s3, 7004) == 1700000100 ? 1 : 0 in
  let c8 = r(s3, 7015) == 150 ? 1 : 0 in
  let c9 = r(s3, 7018) == 2 ? 1 : 0 in
  let sa = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s3, 0, c0), 1, c1), 2, c2), 3, c3), 4, c4) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sa, 5, c5), 6, c6), 7, c7), 8, c8), 9, c9);

// Group B (10..19): Valid PDB 8-byte entries & attributes flags
fn tests_b(s0:ints) -> ints =
  let s1 = mk_hdr(s0, 0, 1, 3, 0) in
  let s2 = put_pdb_ent(put_pdb_ent(put_pdb_ent(s1, 0, 102), 1, 140), 2, 199) in
  let s3 = parse_palm(s2, 200) in
  let c10 = r(s3, 7000) == 0 ? 1 : 0 in
  let c11 = r(s3, 7006) == 0 ? 1 : 0 in
  let c12 = r(s3, 7007) == 8 ? 1 : 0 in
  let c13 = r(s3, 7008) == 102 ? 1 : 0 in
  let c14 = r(s3, 7015) == 199 ? 1 : 0 in
  let c15 = r(s3, 7018) == 3 ? 1 : 0 in
  // PRC with extra attribute bits (0x0009 = resource | backup)
  let s4 = mk_hdr(s3, 9, 3, 1, 1) in
  let s5 = put_prc_ent(s4, 0, 88) in
  let s6 = parse_palm(s5, 89) in
  let c16 = r(s6, 7000) == 0 ? 1 : 0 in
  let c17 = r(s6, 7001) == 9 ? 1 : 0 in
  let c18 = r(s6, 7006) == 1 ? 1 : 0 in
  let c19 = r(s6, 7008) == 88 ? 1 : 0 in
  let sb = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s6, 10, c10), 11, c11), 12, c12), 13, c13), 14, c14) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sb, 15, c15), 16, c16), 17, c17), 18, c18), 19, c19);

// Group C (20..29): Header truncation & db_name validation
fn tests_c(s0:ints) -> ints =
  let s1 = parse_palm(mk_hdr(s0, 1, 1, 1, 1), 77) in
  let c20 = r(s1, 7000) == 1 ? 1 : 0 in
  let s2 = parse_palm(mk_hdr(s1, 1, 1, 1, 1), 0) in
  let c21 = r(s2, 7000) == 1 ? 1 : 0 in
  // Empty db_name
  let s3 = parse_palm(w(mk_hdr(s2, 1, 1, 1, 1), 0, 0), 120) in
  let c22 = r(s3, 7000) == 2 ? 1 : 0 in
  // Non-printable control char in db_name
  let s4 = parse_palm(w(mk_hdr(s3, 1, 1, 1, 1), 2, 10), 120) in
  let c23 = r(s4, 7000) == 3 ? 1 : 0 in
  // High byte (0x80) in db_name
  let s5 = parse_palm(w(mk_hdr(s4, 1, 1, 1, 1), 1, 128), 120) in
  let c24 = r(s5, 7000) == 3 ? 1 : 0 in
  // Non-zero byte after NUL terminator in db_name
  let s6 = parse_palm(w(mk_hdr(s5, 1, 1, 1, 1), 10, 65), 120) in
  let c25 = r(s6, 7000) == 3 ? 1 : 0 in
  // DEL (127) in db_name
  let s7 = parse_palm(w(mk_hdr(s6, 1, 1, 1, 1), 3, 127), 120) in
  let c26 = r(s7, 7000) == 3 ? 1 : 0 in
  // Bad type_id byte
  let s8 = parse_palm(w(mk_hdr(s7, 1, 1, 1, 1), 61, 0), 120) in
  let c27 = r(s8, 7000) == 4 ? 1 : 0 in
  // Bad creator_id byte
  let s9 = parse_palm(w(mk_hdr(s8, 1, 1, 1, 1), 67, 31), 120) in
  let c28 = r(s9, 7000) == 5 ? 1 : 0 in
  // High byte in creator_id
  let s10 = parse_palm(w(mk_hdr(s9, 1, 1, 1, 1), 64, 200), 120) in
  let c29 = r(s10, 7000) == 5 ? 1 : 0 in
  let sc = rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(s10, 20, c20), 21, c21), 22, c22), 23, c23), 24, c24) in
  rec_chk(rec_chk(rec_chk(rec_chk(rec_chk(sc, 25, c25), 26, c26), 27, c27), 28, c28), 29, c29);

// Group D (30..37): num_records bounds & table truncation
fn tests_d(s0:ints) -> ints =
  // zero entries
  let s1 = parse_palm(mk_hdr(s0, 1, 1, 0, 1), 120) in
  let c30 = r(s1, 7000) == 6 ? 1 : 0 in
  // 257 entries (>256)
  let s2 = parse_palm(mk_hdr(s1, 1, 1, 257, 1), 4000) in
  let c31 = r(s2, 7000) == 7 ? 1 : 0 in
  // 65535 entries
  let s3 = parse_palm(mk_hdr(s2, 0, 1, 65535, 0), 4000) in
  let c32 = r(s3, 7000) == 7 ? 1 : 0 in
  // PRC table truncated by 1 byte (78 + 2*10 = 98, len=97)
  let s4 = parse_palm(mk_hdr(s3, 1, 1, 2, 1), 97) in
  let c33 = r(s4, 7000) == 8 ? 1 : 0 in
  // PDB table truncated by 1 byte (78 + 2*8 = 94, len=93)
  let s5 = parse_palm(mk_hdr(s4, 0, 1, 2, 0), 93) in
  let c34 = r(s5, 7000) == 8 ? 1 : 0 in
  // Exact 1-byte header + entry table with no payload room (offset == tbl_end == buf_len) -> OOB
  let s6 = put_prc_ent(mk_hdr(s5, 1, 1, 1, 1), 0, 88) in
  let s7 = parse_palm(s6, 88) in
  let c35 = r(s7, 7000) == 11 ? 1 : 0 in
  // 1-entry PDB offset = tbl_end-1 (85 < 86)
  let s8 = put_pdb_ent(mk_hdr(s7, 0, 1, 1, 0), 0, 85) in
  let s9 = parse_palm(s8, 100) in
  let c36 = r(s9, 7000) == 10 ? 1 : 0 in
  // 1-entry PRC offset = 0
  let s10 = put_prc_ent(mk_hdr(s9, 1, 1, 1, 1), 0, 0) in
  let s11 = parse_palm(s10, 100) in
  let c37 = r(s11, 7000) == 10 ? 1 : 0 in
  let sd = rec_chk(rec_chk(rec_chk(rec_chk(s11, 30, c30), 31, c31), 32, c32), 33, c33) in
  rec_chk(rec_chk(rec_chk(rec_chk(sd, 34, c34), 35, c35), 36, c36), 37, c37);

// Group E (38..43): Offset bit-31, OOB, non-monotonic, and 256-entry max boundary
fn fill_pdb_step(s:ints, i:int, base_off:int) -> ints =
  put_pdb_ent(s, i, base_off + i * 2);

fn tests_e(s0:ints) -> ints =
  // bit-31 set on PRC offset
  let s1 = put_prc_ent(mk_hdr(s0, 1, 1, 1, 1), 0, 100) in
  let s2 = w(s1, 78 + 6, 128) in
  let s3 = parse_palm(s2, 200) in
  let c38 = r(s3, 7000) == 9 ? 1 : 0 in
  // bit-31 set on PDB offset
  let s4 = put_pdb_ent(mk_hdr(s3, 0, 1, 1, 0), 0, 100) in
  let s5 = w(s4, 78, 129) in
  let s6 = parse_palm(s5, 200) in
  let c39 = r(s6, 7000) == 9 ? 1 : 0 in
  // equal consecutive offsets (non-strictly monotonic)
  let s7 = put_prc_ent(put_prc_ent(mk_hdr(s6, 1, 1, 2, 1), 0, 100), 1, 100) in
  let s8 = parse_palm(s7, 200) in
  let c40 = r(s8, 7000) == 12 ? 1 : 0 in
  // decreasing offsets
  let s9 = put_pdb_ent(put_pdb_ent(mk_hdr(s8, 0, 1, 2, 0), 0, 150), 1, 120) in
  let s10 = parse_palm(s9, 200) in
  let c41 = r(s10, 7000) == 12 ? 1 : 0 in
  // OOB offset (== buf_len)
  let s11 = put_pdb_ent(put_pdb_ent(mk_hdr(s10, 0, 1, 2, 0), 0, 100), 1, 200) in
  let s12 = parse_palm(s11, 200) in
  let c42 = r(s12, 7000) == 11 ? 1 : 0 in
  // Max valid 256 PDB entries (tbl_end = 78 + 256*8 = 2126, offsets 2126..2636, buf_len=3000)
  let s13 = mk_hdr(s12, 0, 1, 256, 0) in
  let s14 = iterate(fill_pdb_step, 256, s13, 2126) in
  let s15 = parse_palm(s14, 3000) in
  let c43 = (r(s15, 7000) == 0 && r(s15, 7018) == 256 && r(s15, 7015) == 2636) ? 1 : 0 in
  let se = rec_chk(rec_chk(rec_chk(s15, 38, c38), 39, c39), 40, c40) in
  rec_chk(rec_chk(rec_chk(se, 41, c41), 42, c42), 43, c43);

fn main(s_in:ints) -> ints =
  let s0 = zero_range(s_in, 7936, 56) in
  let s1 = tests_a(s0) in
  let s2 = tests_b(s1) in
  let s3 = tests_c(s2) in
  let s4 = tests_d(s3) in
  let s5 = tests_e(s4) in
  let passed = r(s5, 7937) in
  let overall = passed == 44 ? 1 : 0 in
  let s6 = w(w(w(s5, 7936, overall), 7938, 44), 7940, 1) in
  w(w(w(s6, 7941, 1), 7942, 1), 7943, 1346650673);
