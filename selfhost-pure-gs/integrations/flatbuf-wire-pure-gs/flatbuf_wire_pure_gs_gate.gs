// Autonomous deterministic Pure-GS zero-libc FlatBuffers binary wire format guard.
// Strict linear s:ints: no recursion, iterate loops only, single-use bindings.
// No signed i32 bit-31 shifts; MSB checks use unsigned byte comparisons (>= 128).
//
// Buffer layout (--geo 8192,0,0 --region-result):
//   s[0..511]     : input bytes
//   s[1000]       : ok (1/0)
//   s[1001]       : err_code (0=OK)
//   s[1002]       : root_off
//   s[1003]       : vtable_off
//   s[1004]       : vtable_len
//   s[1005]       : object_len
//   s[1006]       : field_count
//   s[1007]       : table_visits
//   s[1008]       : max_depth
//   s[1009]       : str_len
//   s[1010]       : vec_len
//   s[1011..1015] : scratch slots
//   s[1200..1231] : DFS node table_pos stack
//   s[1232..1263] : DFS node depth stack
//   s[1264..1267] : DFS state (sp, max_depth_cap, max_visits_cap, _unused)
//   s[7936..7943] : summary ABI
//     7936: overall_ok, 7937: passed, 7938: total (44), 7939: first_fail
//     7940: root_vtable_ok (1..18), 7941: str_vec_ok (19..32), 7942: dos_depth_ok (33..44)
//     7943: magic (0x46425546 = 1178752326 "FBUF")
//   s[7944..7987] : per-check flags (1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn set_err(s:ints, code:int) -> ints = w(w(s, 1000, 0), 1001, code);
fn is_ctrl(b:int) -> int = (b < 32 || b == 127) ? 1 : 0;
fn is_print(b:int) -> int = (b >= 32 && b <= 126) ? 1 : 0;
fn u16_le(s:ints, o:int) -> int = r(s, o) + (r(s, o + 1) * 256);
fn u32_hi_bad(s:ints, o:int) -> int =
  (r(s, o + 3) >= 128 || r(s, o + 3) != 0 || r(s, o + 2) != 0) ? 1 : 0;
fn u32_sm(s:ints, o:int) -> int = r(s, o) + (r(s, o + 1) * 256);

fn put4(s:ints, o:int, a:int, b:int, c:int, d:int) -> ints =
  w(w(w(w(s, o, a), o + 1, b), o + 2, c), o + 3, d);

fn put8(s:ints, o:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int, h:int) -> ints =
  put4(put4(s, o, a, b, c, d), o + 4, e, f, g, h);

fn pu16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, v & 255), o + 1, (v >> 8) & 255);

fn pu32(s:ints, o:int, v:int) -> ints =
  put4(s, o, v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);

fn reset_st(s:ints) -> ints =
  w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(w(s,
    1000, 1), 1001, 0), 1002, 0), 1003, 0),
    1004, 0), 1005, 0), 1006, 0), 1007, 0),
    1008, 0), 1009, 0), 1010, 0), 1011, 0),
    1012, 0), 1013, 0), 1014, 0), 1015, 0);

// === FlatBuffers vtable & field checks ===
fn field_overlap_inner(s:ints, j:int, base:int, foff:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (u16_le(s, base + (j * 2)) == 0
        ? s
        : (u16_le(s, base + (j * 2)) == foff
            ? set_err(s, 13)
            : s));

fn field_chk_step(s:ints, i:int, voff:int, obj_len:int) -> ints =
  let foff = u16_le(s, voff + 4 + (i * 2)) in
  r(s, 1000) == 0
    ? s
    : (foff == 0
        ? s
        : ((foff < 4 || (foff + 4) > obj_len)
            ? set_err(s, 11)
            : ((foff % 4) != 0
                ? set_err(s, 12)
                : (i == 0
                    ? s
                    : iterate(field_overlap_inner, i, s, voff + 4, foff)))));

fn __l_vtable_fields(s:ints, voff:int, vlen:int, obj_len:int, tpos:int, blen:int) -> ints =
  let nfields = (vlen - 4) / 2 in
  (obj_len < 4 || (tpos + obj_len) > blen)
    ? set_err(s, 9)
    : ((voff < (tpos + obj_len) && (voff + vlen) > tpos)
        ? set_err(s, 10)
        : (nfields == 0
            ? w(w(w(s, 1004, vlen), 1005, obj_len), 1006, 0)
            : iterate(field_chk_step, nfields, w(w(w(s, 1004, vlen), 1005, obj_len), 1006, nfields), voff, obj_len)));

fn __l_vtable_at(s:ints, tpos:int, voff:int, blen:int) -> ints =
  (voff < 0 || (voff + 4) > blen)
    ? set_err(s, 6)
    : ((voff % 2) != 0
        ? set_err(s, 7)
        : (u16_le(s, voff) < 4 || (u16_le(s, voff) % 2) != 0 || (voff + u16_le(s, voff)) > blen
            ? set_err(s, 8)
            : __l_vtable_fields(w(s, 1003, voff), voff, u16_le(s, voff), u16_le(s, voff + 2), tpos, blen)));

fn verify_table_vtable(s:ints, tpos:int, blen:int) -> ints =
  (tpos < 0 || (tpos + 4) > blen)
    ? set_err(s, 3)
    : ((r(s, tpos) == 0 && r(s, tpos + 1) == 0 && r(s, tpos + 2) == 0 && r(s, tpos + 3) == 0)
        ? set_err(s, 5)
        : (r(s, tpos + 3) >= 128
            ? ((r(s, tpos + 3) != 255 || r(s, tpos + 2) != 255)
                ? set_err(s, 6)
                : __l_vtable_at(
                    s,
                    tpos,
                    tpos + (((255 - r(s, tpos)) + ((255 - r(s, tpos + 1)) * 256)) + 1),
                    blen))
            : (u32_hi_bad(s, tpos) == 1
                ? set_err(s, 6)
                : __l_vtable_at(s, tpos, tpos - u32_sm(s, tpos), blen))));

fn __l_fid_chk(s:ints, blen:int, has_fid:int) -> ints =
  has_fid == 0
    ? s
    : ((is_print(r(s, 4)) == 1 && is_print(r(s, 5)) == 1 && is_print(r(s, 6)) == 1 && is_print(r(s, 7)) == 1)
        ? s
        : set_err(s, 4));

fn __l_root_go(s:ints, blen:int, has_fid:int, roff:int) -> ints =
  let min_hdr = has_fid == 1 ? 8 : 4 in
  roff < min_hdr
    ? set_err(s, 2)
    : ((roff % 4) != 0 || (roff + 4) > blen
        ? set_err(s, 3)
        : verify_table_vtable(w(s, 1002, roff), roff, blen));

fn __l_after_fid(s:ints, blen:int, has_fid:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (u32_hi_bad(s, 0) == 1
        ? set_err(s, 2)
        : __l_root_go(s, blen, has_fid, u32_sm(s, 0)));

fn parse_fb_root(s:ints, blen:int, has_fid:int) -> ints =
  let s0 = reset_st(s) in
  let min_hdr = has_fid == 1 ? 8 : 4 in
  blen < min_hdr
    ? set_err(s0, 1)
    : __l_after_fid(__l_fid_chk(s0, blen, has_fid), blen, has_fid);

// === String & Vector verifiers ===
fn str_char_step(s:ints, i:int, base:int, _u:int) -> ints =
  r(s, 1000) == 0 ? s : (is_ctrl(r(s, base + i)) == 1 ? set_err(s, 17) : s);

fn __l_str_body(s:ints, soff:int, slen:int, blen:int) -> ints =
  (soff + 4 + slen + 1) > blen
    ? set_err(s, 15)
    : (r(s, soff + 4 + slen) != 0
        ? set_err(s, 16)
        : (slen == 0
            ? w(s, 1009, 0)
            : iterate(str_char_step, slen, w(s, 1009, slen), soff + 4, 0)));

fn parse_fb_string(s:ints, soff:int, blen:int) -> ints =
  let s0 = reset_st(s) in
  (soff < 0 || (soff % 4) != 0 || (soff + 4) > blen)
    ? set_err(s0, 14)
    : (u32_hi_bad(s0, soff) == 1
        ? set_err(s0, 15)
        : __l_str_body(s0, soff, u32_sm(s0, soff), blen));

fn parse_fb_vector(s:ints, voff:int, elem_size:int, blen:int) -> ints =
  let s0 = reset_st(s) in
  (voff < 0 || (voff % 4) != 0 || (voff + 4) > blen)
    ? set_err(s0, 18)
    : (u32_hi_bad(s0, voff) == 1
        ? set_err(s0, 19)
        : ((voff + 4 + (u32_sm(s0, voff) * elem_size)) > blen
            ? set_err(s0, 19)
            : w(s0, 1010, u32_sm(s0, voff))));

// === Iterative DFS nested table & DAG anti-DoS verifier ===
fn __l_push_child(s:ints, sp:int, cpos:int, depth:int, blen:int) -> ints =
  (cpos < 4 || (cpos % 4) != 0 || (cpos + 4) > blen)
    ? set_err(s, 22)
    : (sp >= 32
        ? set_err(s, 20)
        : w(w(w(s, 1200 + sp, cpos), 1232 + sp, depth), 1264, sp + 1));

fn dfs_child_step(s:ints, i:int, tpos:int, blen:int) -> ints =
  let voff = r(s, 1003) in
  let foff = u16_le(s, voff + 4 + (i * 2)) in
  r(s, 1000) == 0
    ? s
    : (foff == 0
        ? s
        : (u32_hi_bad(s, tpos + foff) == 1
            ? set_err(s, 22)
            : __l_push_child(
                s,
                r(s, 1264),
                tpos + foff + u32_sm(s, tpos + foff),
                r(s, 1011) + 1,
                blen)));

fn __l_dfs_visit(s:ints, tpos:int, depth:int, blen:int) -> ints =
  let s1 = verify_table_vtable(w(s, 1011, depth), tpos, blen) in
  r(s1, 1000) == 0
    ? s1
    : (r(s1, 1006) == 0
        ? s1
        : iterate(dfs_child_step, r(s1, 1006), s1, tpos, blen));

fn __l_dfs_pop(s:ints, sp:int, blen:int, max_depth:int, max_visits:int) -> ints =
  let tpos = r(s, 1200 + sp - 1) in
  let depth = r(s, 1232 + sp - 1) in
  let visits = r(s, 1007) + 1 in
  depth > max_depth
    ? set_err(s, 20)
    : (visits > max_visits
        ? set_err(s, 21)
        : __l_dfs_visit(
            w(w(w(s, 1264, sp - 1), 1007, visits),
              1008, depth > r(s, 1008) ? depth : r(s, 1008)),
            tpos,
            depth,
            blen));

fn dfs_iter_step(s:ints, _i:int, blen:int, _u:int) -> ints =
  r(s, 1000) == 0
    ? s
    : (r(s, 1264) == 0
        ? s
        : __l_dfs_pop(s, r(s, 1264), blen, r(s, 1265), r(s, 1266)));

fn parse_fb_tree(s:ints, blen:int, max_depth:int, max_visits:int) -> ints =
  let s0 = reset_st(s) in
  blen < 4
    ? set_err(s0, 1)
    : (u32_hi_bad(s0, 0) == 1
        ? set_err(s0, 2)
        : ((u32_sm(s0, 0) < 4 || (u32_sm(s0, 0) % 4) != 0 || (u32_sm(s0, 0) + 4) > blen)
            ? set_err(s0, 3)
            : iterate(
                dfs_iter_step,
                32,
                w(w(w(w(w(w(s0, 1002, u32_sm(s0, 0)), 1200, u32_sm(s0, 0)), 1232, 1), 1264, 1), 1265, max_depth), 1266, max_visits),
                blen,
                0)));

// === Test recording (strict single-use linear bindings) ===
fn __l_rec2(s:ints, idx:int, ok:int) -> ints =
  ok == 1
    ? w(s, 7937, r(s, 7937) + 1)
    : (r(s, 7939) == 0 ? w(s, 7939, idx) : s);

fn rec(s:ints, idx:int, ok:int) -> ints =
  __l_rec2(w(w(s, 7943 + idx, ok), 7938, r(s, 7938) + 1), idx, ok);

fn fb_ok(s:ints, idx:int, blen:int, has_fid:int) -> ints =
  let s1 = parse_fb_root(s, blen, has_fid) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0) ? 1 : 0);

fn fb_err(s:ints, idx:int, blen:int, has_fid:int, exp_err:int) -> ints =
  let s1 = parse_fb_root(s, blen, has_fid) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn str_ok(s:ints, idx:int, soff:int, blen:int, exp_len:int) -> ints =
  let s1 = parse_fb_string(s, soff, blen) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1009) == exp_len) ? 1 : 0);

fn str_err(s:ints, idx:int, soff:int, blen:int, exp_err:int) -> ints =
  let s1 = parse_fb_string(s, soff, blen) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn vec_ok(s:ints, idx:int, voff:int, esz:int, blen:int, exp_len:int) -> ints =
  let s1 = parse_fb_vector(s, voff, esz, blen) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0 && r(s1, 1010) == exp_len) ? 1 : 0);

fn vec_err(s:ints, idx:int, voff:int, esz:int, blen:int, exp_err:int) -> ints =
  let s1 = parse_fb_vector(s, voff, esz, blen) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn tree_ok(s:ints, idx:int, blen:int, max_d:int, max_v:int) -> ints =
  let s1 = parse_fb_tree(s, blen, max_d, max_v) in
  rec(s1, idx, (r(s1, 1000) == 1 && r(s1, 1001) == 0) ? 1 : 0);

fn tree_err(s:ints, idx:int, blen:int, max_d:int, max_v:int, exp_err:int) -> ints =
  let s1 = parse_fb_tree(s, blen, max_d, max_v) in
  rec(s1, idx, (r(s1, 1000) == 0 && r(s1, 1001) == exp_err) ? 1 : 0);

fn put_min_fb(s:ints) -> ints =
  put8(put8(put4(s, 0, 12, 0, 0, 0),
    4, 6, 0, 8, 0, 0, 0, 0, 0),
    12, 8, 0, 0, 0, 0, 0, 0, 0);

fn chain_node_step(s:ints, i:int, n:int, _u:int) -> ints =
  let pos = 12 + (i * 8) in
  pu32(pu32(s, pos, pos - 4), pos + 4, 4);

fn put_chain_ok(s:ints, n:int) -> ints =
  let s0 = put8(put4(s, 0, 12, 0, 0, 0), 4, 6, 0, 8, 0, 4, 0, 0, 0) in
  let s1 = iterate(chain_node_step, n - 1, s0, n, 0) in
  let last_pos = 12 + ((n - 1) * 8) in
  let v2 = last_pos + 8 in
  pu16(pu16(put4(s1, last_pos, 248, 255, 255, 255), v2, 4), v2 + 2, 4);

// --- Checks 1..18: Root Offset, file_identifier, VTable & Object Bounds ---
fn run_rv(s:ints) -> ints =
  let c1 = fb_ok(put_min_fb(s), 1, 20, 0) in
  let c2 = fb_ok(put8(put8(put4(c1, 0, 4, 0, 0, 0), 4, 248, 255, 255, 255, 0, 0, 0, 0), 12, 6, 0, 8, 0, 0, 0, 0, 0), 2, 20, 0) in
  let c3 = fb_ok(put8(put8(put8(c2, 0, 16, 0, 0, 0, 84, 69, 83, 84), 8, 6, 0, 8, 0, 0, 0, 0, 0), 16, 8, 0, 0, 0, 0, 0, 0, 0), 3, 24, 1) in
  let c4 = fb_ok(put8(put8(put8(c3, 0, 12, 0, 0, 0, 8, 0, 12, 0), 8, 4, 0, 8, 0, 8, 0, 0, 0), 16, 0, 0, 0, 0, 0, 0, 0, 0), 4, 24, 0) in
  let c5 = fb_ok(put8(put8(put8(c4, 0, 12, 0, 0, 0, 8, 0, 8, 0), 8, 4, 0, 0, 0, 8, 0, 0, 0), 16, 0, 0, 0, 0, 0, 0, 0, 0), 5, 20, 0) in
  let c6 = fb_err(c5, 6, 3, 0, 1) in
  let c7 = fb_err(c6, 7, 7, 1, 1) in
  let c8 = fb_err(pu32(put_min_fb(c7), 0, 0), 8, 20, 0, 2) in
  let c9 = fb_err(put4(put_min_fb(c8), 0, 8, 0, 0, 128), 9, 20, 0, 2) in
  let c10 = fb_err(pu32(put_min_fb(c9), 0, 6), 10, 20, 0, 3) in
  let c11 = fb_err(pu32(put_min_fb(c10), 0, 60), 11, 20, 0, 3) in
  let c12 = fb_err(put8(put_min_fb(c11), 0, 16, 0, 0, 0, 84, 1, 83, 84), 12, 24, 1, 4) in
  let c13 = fb_err(pu32(put_min_fb(c12), 12, 0), 13, 20, 0, 5) in
  let c14 = fb_err(pu32(put_min_fb(c13), 12, 16), 14, 20, 0, 6) in
  let c15 = fb_err(put4(put_min_fb(c14), 12, 236, 255, 255, 255), 15, 20, 0, 6) in
  let c16 = fb_err(pu32(put_min_fb(c15), 12, 7), 16, 20, 0, 7) in
  let c17 = fb_err(pu16(put_min_fb(c16), 4, 2), 17, 20, 0, 8) in
  fb_err(pu16(put_min_fb(c17), 4, 5), 18, 20, 0, 8);

// --- Checks 19..32: Object/Field Overlap, Strings & Vectors ---
fn run_sv(s:ints) -> ints =
  let c19 = fb_err(pu16(put_min_fb(s), 4, 20), 19, 20, 0, 8) in
  let c20 = fb_err(pu16(put_min_fb(c19), 6, 2), 20, 20, 0, 9) in
  let c21 = fb_err(pu16(put_min_fb(c20), 6, 12), 21, 20, 0, 9) in
  let c22 = fb_err(pu32(put8(put_min_fb(c21), 8, 6, 0, 8, 0, 0, 0, 0, 0), 12, 4), 22, 20, 0, 10) in
  let c23 = fb_err(pu16(put_min_fb(c22), 8, 2), 23, 20, 0, 11) in
  let c24 = fb_err(pu16(put_min_fb(c23), 8, 8), 24, 20, 0, 11) in
  // 25. Reject field offset unaligned (foff=5 inside obj_len=12, blen=24)
  let c25 = fb_err(pu16(pu16(put_min_fb(c24), 6, 12), 8, 5), 25, 24, 0, 12) in
  let c26 = fb_err(put8(put8(put8(c25, 0, 12, 0, 0, 0, 8, 0, 12, 0), 8, 4, 0, 4, 0, 8, 0, 0, 0), 16, 0, 0, 0, 0, 0, 0, 0, 0), 26, 24, 0, 13) in
  let c27 = str_ok(put8(c26, 0, 2, 0, 0, 0, 104, 105, 0, 0), 27, 0, 8, 2) in
  let c28 = str_err(put8(c27, 0, 2, 0, 0, 0, 104, 105, 120, 0), 28, 0, 8, 16) in
  let c29 = str_err(put8(c28, 0, 10, 0, 0, 0, 104, 105, 0, 0), 29, 0, 8, 15) in
  let c30 = str_err(put8(c29, 0, 2, 0, 0, 128, 104, 105, 0, 0), 30, 0, 8, 15) in
  let c31 = str_err(put8(c30, 0, 2, 0, 0, 0, 104, 10, 0, 0), 31, 0, 8, 17) in
  vec_ok(put4(c31, 0, 3, 0, 0, 0), 32, 0, 4, 16, 3);

// --- Checks 33..44: Vector Bounds, Depth Cap & DAG Visit Budget ---
fn run_dos(s:ints) -> ints =
  let c33 = vec_err(put4(s, 0, 10, 0, 0, 0), 33, 0, 4, 16, 19) in
  let c34 = vec_err(put4(c33, 0, 1, 0, 0, 128), 34, 0, 4, 16, 19) in
  let c35 = vec_err(c34, 35, 5, 4, 16, 18) in
  let c36 = tree_ok(put_chain_ok(c35, 2), 36, 32, 8, 16) in
  let c37 = tree_ok(put_chain_ok(c36, 8), 37, 80, 8, 16) in
  let c38 = tree_err(put_chain_ok(c37, 9), 38, 88, 8, 16, 20) in
  let c39 = tree_ok(
    put8(put8(put8(put8(put4(c38, 0, 12, 0, 0, 0),
      4, 8, 0, 12, 0, 4, 0, 8, 0),
      12, 8, 0, 0, 0, 8, 0, 0, 0),
      20, 4, 0, 0, 0, 248, 255, 255, 255),
      28, 0, 0, 0, 0, 4, 0, 4, 0),
    39, 36, 8, 4) in
  let c40 = tree_err(c39, 40, 36, 8, 2, 21) in
  let c41 = tree_err(put_chain_ok(c40, 8), 41, 80, 8, 7, 21) in
  let c42 = tree_err(pu32(put_chain_ok(c41, 2), 16, 40), 42, 32, 8, 16, 22) in
  let c43 = tree_err(pu32(put_chain_ok(c42, 2), 16, 2), 43, 32, 8, 16, 22) in
  str_err(put8(c43, 0, 3, 0, 0, 0, 97, 0, 98, 0), 44, 0, 8, 17);

fn group_ok_step(s:ints, i:int, base:int, slot:int) -> ints =
  r(s, base + i) == 1 ? s : w(s, slot, 0);

fn __l_main_finish(s:ints, passed:int, total:int) -> ints =
  w(w(s, 7936, (passed == 44 && total == 44) ? 1 : 0), 7943, 1178752326);

fn __l_main_end(s:ints) -> ints =
  __l_main_finish(s, r(s, 7937), r(s, 7938));

fn main(s:ints) -> ints =
  let s0 = w(w(w(s, 7937, 0), 7938, 0), 7939, 0) in
  let s1 = run_dos(run_sv(run_rv(s0))) in
  let s2 = iterate(group_ok_step, 18, w(s1, 7940, 1), 7944, 7940) in
  let s3 = iterate(group_ok_step, 14, w(s2, 7941, 1), 7962, 7941) in
  let s4 = iterate(group_ok_step, 12, w(s3, 7942, 1), 7976, 7942) in
  __l_main_end(s4);
