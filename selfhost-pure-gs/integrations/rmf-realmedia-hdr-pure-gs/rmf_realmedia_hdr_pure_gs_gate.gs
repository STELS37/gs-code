// GS-CODE-PURE-GS-RMF-REALMEDIA-HDR-GUARD-CLOSURE
// Standalone deterministic Pure-GS zero-libc RealMedia (.rm/.rmvb) .RMF header & chunk stream verifier.
// Strict linear s:ints, zero recursion, zero nested iterate, no signed i32 bit-31 shifts.
// Single-use __l_N helpers, branchless commits, avoids reserved keyword `record`.
//
// Memory map (geo=8192):
//   0..4095    : input byte buffer (1 byte per int slot, 0..255)
//   7800       : valid (1=PASS, 0=REJECT)
//   7801       : err_code
//                0=OK
//                1=ERR_TRUNC_HDR (buf_len < 18)
//                2=ERR_MAGIC (!= ".RMF")
//                3=ERR_HDR_SIZE_OVF (BE32 size bit-31 set)
//                4=ERR_HDR_SIZE (size != 18)
//                5=ERR_OBJ_VER (object_version not in {0, 1})
//                6=ERR_FILE_VER_OVF (BE32 file_version bit-31 set)
//                7=ERR_NUM_HDR_OVF (BE32 num_headers bit-31 set)
//                8=ERR_NUM_HDR_BOUNDS (num_headers < 1 || num_headers > 16)
//                9=ERR_CHUNK_HDR_TRUNC (pos + 10 > buf_len)
//                10=ERR_CHUNK_ID_NOT_UPPER (chunk ID contains non-A..Z byte)
//                11=ERR_CHUNK_ID_UNKNOWN (chunk ID not in {PROP,MDPR,CONT,DATA,INDX})
//                12=ERR_CHUNK_SIZE_OVF (BE32 chunk_size bit-31 set)
//                13=ERR_CHUNK_SIZE_MIN (chunk_size < 10)
//                14=ERR_CHUNK_BOUNDS (pos + chunk_size > buf_len)
//                15=ERR_MISSING_PROP (no PROP chunk seen)
//   7802       : object_version
//   7803       : file_version
//   7804       : num_headers
//   7805       : chunks_walked
//   7806       : has_prop
//   7807       : cnt_mdpr
//   7808       : cnt_cont
//   7809       : cnt_data
//   7810       : cnt_indx
//   7811       : cur_pos
//   7812       : buf_len
//   7813       : stop_err
//   7814       : done
//   7936..7987 : ABI result slots (overall, passed, total, first_fail, g1, g2, g3, magic, per-test 1..44)

fn r(s:ints, i:int) -> int = ints_get(s, i, 0);
fn w(s:ints, i:int, v:int) -> ints = ints_set(s, i, v);
fn b(s:ints, i:int) -> int = (i >= 0 && i < 4096) ? r(s, i) : 0;

fn be16(s:ints, o:int) -> int = b(s, o) * 256 + b(s, o + 1);

// Safe unsigned-31-bit BE32 (returns -1 if MSB bit 31 is set)
fn be32_u31(s:ints, o:int) -> int =
  let b0 = b(s, o) in
  b0 >= 128 ? -1 : (b0 * 16777216 + b(s, o + 1) * 65536 + b(s, o + 2) * 256 + b(s, o + 3));

fn is_upper(c:int) -> int = (c >= 65 && c <= 90) ? 1 : 0;

// ".RMF" = 46, 82, 77, 70
fn is_rmf_magic(s:ints) -> int =
  (b(s, 0) == 46 && b(s, 1) == 82 && b(s, 2) == 77 && b(s, 3) == 70) ? 1 : 0;

// Returns: 1=PROP, 2=MDPR, 3=CONT, 4=DATA, 5=INDX, 0=unknown
fn chunk_id_kind(s:ints, o:int) -> int =
  let c0 = b(s, o) in
  let c1 = b(s, o + 1) in
  let c2 = b(s, o + 2) in
  let c3 = b(s, o + 3) in
  (c0 == 80 && c1 == 82 && c2 == 79 && c3 == 80) ? 1 : // PROP
  ((c0 == 77 && c1 == 68 && c2 == 80 && c3 == 82) ? 2 : // MDPR
  ((c0 == 67 && c1 == 79 && c2 == 78 && c3 == 84) ? 3 : // CONT
  ((c0 == 68 && c1 == 65 && c2 == 84 && c3 == 65) ? 4 : // DATA
  ((c0 == 73 && c1 == 78 && c2 == 68 && c3 == 88) ? 5 : 0)))); // INDX

fn __l_clr_step(s:ints, i:int, ctx:int) -> ints = w(s, i, 0);
fn clr_buf(s:ints, n:int) -> ints = iterate(__l_clr_step, n, s, 0);

fn __l_finish(s:ints, err:int) -> ints =
  let s1 = w(s, 7801, err) in
  w(s1, 7800, err == 0 ? 1 : 0);

fn __l_hdr_commit(s:ints, ov:int, fv:int, nh:int, n:int) -> ints =
  let s1 = w(s, 7802, ov) in
  let s2 = w(s1, 7803, fv) in
  let s3 = w(s2, 7804, nh) in
  let s4 = w(s3, 7805, 0) in
  let s5 = w(s4, 7806, 0) in
  let s6 = w(s5, 7807, 0) in
  let s7 = w(s6, 7808, 0) in
  let s8 = w(s7, 7809, 0) in
  let s9 = w(s8, 7810, 0) in
  let s10 = w(s9, 7811, 18) in
  let s11 = w(s10, 7812, n) in
  let s12 = w(s11, 7813, 0) in
  w(s12, 7814, 0);

fn __l_chunk_commit_a(s:ints, pos:int, walked:int, has_p:int, err:int) -> ints =
  let s1 = w(s, 7811, pos) in
  let s2 = w(s1, 7805, walked) in
  let s3 = w(s2, 7806, has_p) in
  w(s3, 7813, err);

fn __l_chunk_commit_b(s:ints, md:int, ct:int, dt:int, ix:int) -> ints =
  let s1 = w(s, 7807, md) in
  let s2 = w(s1, 7808, ct) in
  let s3 = w(s2, 7809, dt) in
  w(s3, 7810, ix);

fn __l_chunk_step(s:ints, i:int, ctx:int) -> ints =
  let err0 = r(s, 7813) in
  let pos = r(s, 7811) in
  let n = r(s, 7812) in
  let nh = r(s, 7804) in
  let walked = r(s, 7805) in
  let has_p = r(s, 7806) in
  let md = r(s, 7807) in
  let ct = r(s, 7808) in
  let dt = r(s, 7809) in
  let ix = r(s, 7810) in
  let act = (err0 == 0 && walked < nh) ? 1 : 0 in
  let tr_hdr = (act == 1 && pos + 10 > n) ? 1 : 0 in
  let ok_hdr = (act == 1 && tr_hdr == 0) ? 1 : 0 in
  let all_up = (ok_hdr == 1 &&
                is_upper(b(s, pos)) == 1 && is_upper(b(s, pos + 1)) == 1 &&
                is_upper(b(s, pos + 2)) == 1 && is_upper(b(s, pos + 3)) == 1) ? 1 : 0 in
  let bad_up = (ok_hdr == 1 && all_up == 0) ? 1 : 0 in
  let cid = all_up == 1 ? chunk_id_kind(s, pos) : 0 in
  let bad_id = (all_up == 1 && cid == 0) ? 1 : 0 in
  let csz = (all_up == 1 && bad_id == 0) ? be32_u31(s, pos + 4) : 0 in
  let bad_ovf = (all_up == 1 && bad_id == 0 && csz < 0) ? 1 : 0 in
  let bad_min = (all_up == 1 && bad_id == 0 && bad_ovf == 0 && csz < 10) ? 1 : 0 in
  let bad_bnd = (all_up == 1 && bad_id == 0 && bad_ovf == 0 && bad_min == 0 && csz > n - pos) ? 1 : 0 in
  let se = tr_hdr == 1 ? 9 :
           (bad_up == 1 ? 10 :
           (bad_id == 1 ? 11 :
           (bad_ovf == 1 ? 12 :
           (bad_min == 1 ? 13 :
           (bad_bnd == 1 ? 14 : 0))))) in
  let n_err = err0 != 0 ? err0 : se in
  let ok_adv = (act == 1 && n_err == 0) ? 1 : 0 in
  let n_pos = ok_adv == 1 ? (pos + csz) : pos in
  let n_walked = ok_adv == 1 ? (walked + 1) : walked in
  let n_hp = (ok_adv == 1 && cid == 1) ? 1 : has_p in
  let n_md = (ok_adv == 1 && cid == 2) ? (md + 1) : md in
  let n_ct = (ok_adv == 1 && cid == 3) ? (ct + 1) : ct in
  let n_dt = (ok_adv == 1 && cid == 4) ? (dt + 1) : dt in
  let n_ix = (ok_adv == 1 && cid == 5) ? (ix + 1) : ix in
  let s1 = __l_chunk_commit_a(s, n_pos, n_walked, n_hp, n_err) in
  __l_chunk_commit_b(s1, n_md, n_ct, n_dt, n_ix);

fn __l_walk_chunks(s:ints, nh:int) -> ints =
  let s1 = iterate(__l_chunk_step, nh, s, 0) in
  let e1 = r(s1, 7813) in
  let hp = r(s1, 7806) in
  let ef = (e1 == 0 && hp == 0) ? 15 : e1 in
  __l_finish(s1, ef);

fn __l_parse_body(s:ints, n:int) -> ints =
  let mg_ok = is_rmf_magic(s) in
  let hsz = be32_u31(s, 4) in
  let ov = be16(s, 8) in
  let fv = be32_u31(s, 10) in
  let nh = be32_u31(s, 14) in
  let s1 = __l_hdr_commit(s, ov, fv >= 0 ? fv : 0, nh >= 0 ? nh : 0, n) in
  let e1 = mg_ok == 0 ? 2 : 0 in
  let e2 = (e1 == 0 && hsz < 0) ? 3 : e1 in
  let e3 = (e2 == 0 && hsz != 18) ? 4 : e2 in
  let e4 = (e3 == 0 && ov != 0 && ov != 1) ? 5 : e3 in
  let e5 = (e4 == 0 && fv < 0) ? 6 : e4 in
  let e6 = (e5 == 0 && nh < 0) ? 7 : e5 in
  let e7 = (e6 == 0 && (nh < 1 || nh > 16)) ? 8 : e6 in
  e7 != 0 ? __l_finish(s1, e7) : __l_walk_chunks(s1, nh);

fn parse_rmf(s:ints, n:int) -> ints =
  let s0 = w(w(s, 7800, 0), 7801, 0) in
  let s1 = __l_hdr_commit(s0, 0, 0, 0, n) in
  n < 18 ? __l_finish(s1, 1) : __l_parse_body(s1, n);

// ---- Test buffer builders ----

fn put_be16(s:ints, o:int, v:int) -> ints =
  w(w(s, o, (v / 256) & 255), o + 1, v & 255);

fn put_be32(s:ints, o:int, v:int) -> ints =
  let s1 = w(s, o, (v / 16777216) & 255) in
  let s2 = w(s1, o + 1, (v / 65536) & 255) in
  let s3 = w(s2, o + 2, (v / 256) & 255) in
  w(s3, o + 3, v & 255);

fn put4(s:ints, o:int, a:int, b0:int, c:int, d:int) -> ints =
  let s1 = w(s, o, a) in
  let s2 = w(s1, o + 1, b0) in
  let s3 = w(s2, o + 2, c) in
  w(s3, o + 3, d);

fn put_rmf_hdr(s:ints, ov:int, fv:int, nh:int) -> ints =
  let s1 = put4(s, 0, 46, 82, 77, 70) in // ".RMF"
  let s2 = put_be32(s1, 4, 18) in
  let s3 = put_be16(s2, 8, ov) in
  let s4 = put_be32(s3, 10, fv) in
  put_be32(s4, 14, nh);

fn put_chunk(s:ints, o:int, c0:int, c1:int, c2:int, c3:int, sz:int) -> ints =
  let s1 = put4(s, o, c0, c1, c2, c3) in
  let s2 = put_be32(s1, o + 4, sz) in
  put_be16(s2, o + 8, 0);

fn put_prop(s:ints, o:int, sz:int) -> ints = put_chunk(s, o, 80, 82, 79, 80, sz);
fn put_mdpr(s:ints, o:int, sz:int) -> ints = put_chunk(s, o, 77, 68, 80, 82, sz);
fn put_cont(s:ints, o:int, sz:int) -> ints = put_chunk(s, o, 67, 79, 78, 84, sz);
fn put_data(s:ints, o:int, sz:int) -> ints = put_chunk(s, o, 68, 65, 84, 65, sz);
fn put_indx(s:ints, o:int, sz:int) -> ints = put_chunk(s, o, 73, 78, 68, 88, sz);

fn build_rmf_1prop(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = put_rmf_hdr(s0, 0, 1, 1) in
  put_prop(s1, 18, 14);

fn build_rmf_full5(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = put_rmf_hdr(s0, 1, 2, 5) in
  let s2 = put_prop(s1, 18, 12) in
  let s3 = put_mdpr(s2, 30, 12) in
  let s4 = put_cont(s3, 42, 12) in
  let s5 = put_data(s4, 54, 12) in
  put_indx(s5, 66, 12);

fn __l_put_prop10(s:ints, i:int, base:int) -> ints =
  put_prop(s, base + i * 10, 10);

fn rec(s:ints, tid:int, ok:int) -> ints = w(s, 7943 + tid, ok);

// Compact 5-arg chk_valid: exp_cnts = md*1000 + ct*100 + dt*10 + ix
fn chk_valid(s:ints, tid:int, n:int, exp_nh:int, exp_cnts:int) -> ints =
  let s1 = parse_rmf(s, n) in
  let got_cnts = r(s1, 7807) * 1000 + r(s1, 7808) * 100 + r(s1, 7809) * 10 + r(s1, 7810) in
  let ok = (r(s1, 7800) == 1 &&
            r(s1, 7801) == 0 &&
            r(s1, 7804) == exp_nh &&
            r(s1, 7805) == exp_nh &&
            r(s1, 7806) == 1 &&
            got_cnts == exp_cnts) ? 1 : 0 in
  rec(s1, tid, ok);

fn chk_err(s:ints, tid:int, n:int, exp_e:int) -> ints =
  let s1 = parse_rmf(s, n) in
  let ok = (r(s1, 7800) == 0 && r(s1, 7801) == exp_e) ? 1 : 0 in
  rec(s1, tid, ok);

// ---- Group 1: Header Framing & Magic (Tests 1..15) ----
fn t01(s:ints) -> ints = chk_valid(build_rmf_1prop(s), 1, 32, 1, 0);
fn t02(s:ints) -> ints = chk_valid(build_rmf_full5(s), 2, 78, 5, 1111);
fn t03(s:ints) -> ints = chk_err(clr_buf(s, 32), 3, 0, 1);
fn t04(s:ints) -> ints = chk_err(build_rmf_1prop(s), 4, 17, 1);
fn t05(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 0, 65), 5, 32, 2); // "ARMF"
fn t06(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 1, 114), 6, 32, 2); // ".rMF"
fn t07(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 2, 88), 7, 32, 2); // ".RXF"
fn t08(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 3, 88), 8, 32, 2); // ".RMX"
fn t09(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 4, 128), 9, 32, 3); // size bit-31
fn t10(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 4, 17), 10, 32, 4);
fn t11(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 4, 19), 11, 32, 4);
fn t12(s:ints) -> ints = chk_err(put_be16(build_rmf_1prop(s), 8, 2), 12, 32, 5); // obj_ver=2
fn t13(s:ints) -> ints = chk_err(put_be16(build_rmf_1prop(s), 8, 255), 13, 32, 5);
fn t14(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 10, 128), 14, 32, 6); // file_ver bit-31
fn t15(s:ints) -> ints = chk_valid(put_be16(build_rmf_1prop(s), 8, 1), 15, 32, 1, 0);

// ---- Group 2: num_headers & Chunk ID Allowlist (Tests 16..30) ----
fn t16(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 14, 128), 16, 32, 7); // num_hdr bit-31
fn t17(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 14, 0), 17, 32, 8);
fn t18(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 14, 17), 18, 32, 8); // > 16 cap
fn t19(s:ints) -> ints =
  let s0 = clr_buf(s, 256) in
  let s1 = put_rmf_hdr(s0, 0, 0, 16) in
  let s2 = iterate(__l_put_prop10, 16, s1, 18) in
  chk_valid(s2, 19, 178, 16, 0); // max cap 16 OK
fn t20(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 18, 112), 20, 32, 10); // "pROP"
fn t21(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 19, 48), 21, 32, 10); // "P0OP"
fn t22(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 20, 32), 22, 32, 10); // "PR P"
fn t23(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 21, 122), 23, 32, 10); // "PROz"
fn t24(s:ints) -> ints = chk_err(put_chunk(build_rmf_1prop(s), 18, 74, 85, 78, 75, 14), 24, 32, 11); // "JUNK"
fn t25(s:ints) -> ints = chk_err(put_chunk(build_rmf_full5(s), 30, 70, 79, 79, 66, 12), 25, 78, 11); // "FOOB"
fn t26(s:ints) -> ints = chk_err(put_chunk(build_rmf_full5(s), 42, 65, 66, 67, 68, 12), 26, 78, 11); // "ABCD"
fn t27(s:ints) -> ints = chk_err(put_chunk(build_rmf_full5(s), 54, 88, 88, 88, 88, 12), 27, 78, 11); // "XXXX"
fn t28(s:ints) -> ints = chk_err(put_chunk(build_rmf_full5(s), 66, 90, 90, 90, 90, 12), 28, 78, 11); // "ZZZZ"
fn t29(s:ints) -> ints =
  let s0 = clr_buf(s, 128) in
  let s1 = put_rmf_hdr(s0, 0, 1, 2) in
  let s2 = put_mdpr(s1, 18, 10) in
  let s3 = put_prop(s2, 28, 10) in
  chk_valid(s3, 29, 38, 2, 1000); // PROP second is valid
fn t30(s:ints) -> ints =
  let s0 = clr_buf(s, 128) in
  let s1 = put_rmf_hdr(s0, 0, 1, 2) in
  let s2 = put_prop(s1, 18, 10) in
  let s3 = put_data(s2, 28, 10) in
  chk_valid(s3, 30, 38, 2, 10);

// ---- Group 3: Chunk Size, Overflow, Truncation & PROP Presence (Tests 31..44) ----
fn t31(s:ints) -> ints = chk_err(build_rmf_1prop(s), 31, 27, 9); // chunk hdr truncated (<10)
fn t32(s:ints) -> ints = chk_err(build_rmf_full5(s), 32, 39, 9); // 2nd chunk hdr truncated
fn t33(s:ints) -> ints = chk_err(w(build_rmf_1prop(s), 22, 128), 33, 32, 12); // chunk_size bit-31
fn t34(s:ints) -> ints = chk_err(w(build_rmf_full5(s), 34, 255), 34, 78, 12); // 2nd chunk_size bit-31
fn t35(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 22, 9), 35, 32, 13); // chunk_size < 10
fn t36(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 22, 0), 36, 32, 13);
fn t37(s:ints) -> ints = chk_err(put_be32(build_rmf_full5(s), 34, 8), 37, 78, 13);
fn t38(s:ints) -> ints = chk_err(put_be32(build_rmf_1prop(s), 22, 15), 38, 32, 14); // 18 + 15 > 32
fn t39(s:ints) -> ints = chk_err(put_be32(build_rmf_full5(s), 70, 13), 39, 78, 14); // last chunk 66+13 > 78
fn t40(s:ints) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = put_rmf_hdr(s0, 0, 1, 1) in
  let s2 = put_data(s1, 18, 10) in
  chk_err(s2, 40, 28, 15); // missing PROP
fn t41(s:ints) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = put_rmf_hdr(s0, 0, 1, 2) in
  let s2 = put_mdpr(s1, 18, 10) in
  let s3 = put_cont(s2, 28, 10) in
  chk_err(s3, 41, 38, 15); // missing PROP
fn t42(s:ints) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = put_rmf_hdr(s0, 0, 1, 1) in
  let s2 = put_prop(s1, 18, 10) in
  chk_valid(s2, 42, 28, 1, 0); // minimal exact 10B PROP
fn t43(s:ints) -> ints =
  let s0 = clr_buf(s, 64) in
  let s1 = put_rmf_hdr(s0, 0, 1, 1) in
  let s2 = put_prop(s1, 18, 10) in
  chk_valid(s2, 43, 64, 1, 0); // trailing payload beyond num_headers allowed
fn t44(s:ints) -> ints =
  let s0 = clr_buf(s, 128) in
  let s1 = put_rmf_hdr(s0, 0, 1, 3) in
  let s2 = put_prop(s1, 18, 12) in
  let s3 = put_indx(s2, 30, 12) in
  let s4 = put_indx(s3, 42, 12) in
  chk_valid(s4, 44, 54, 3, 2); // multiple INDX chunks

// ---- Suite runner ----
fn __l_sum_g(s:ints, i:int, ctx:int) -> ints =
  let start = ctx / 256 in
  let dst = ctx - start * 256 in
  let prev = r(s, 7936 + dst) in
  let v = r(s, 7943 + start + i) in
  w(s, 7936 + dst, (prev == 1 && v == 1) ? 1 : 0);

fn __l_sum_passed(s:ints, i:int, ctx:int) -> ints =
  let v = r(s, 7944 + i) in
  let p = r(s, 7937) in
  let ff = r(s, 7939) in
  let s1 = w(s, 7937, p + v) in
  w(s1, 7939, (ff == 0 && v == 0) ? (i + 1) : ff);

fn run_g1(s:ints) -> ints =
  let s1 = t01(s) in let s2 = t02(s1) in let s3 = t03(s2) in let s4 = t04(s3) in let s5 = t05(s4) in
  let s6 = t06(s5) in let s7 = t07(s6) in let s8 = t08(s7) in let s9 = t09(s8) in let s10 = t10(s9) in
  let s11 = t11(s10) in let s12 = t12(s11) in let s13 = t13(s12) in let s14 = t14(s13) in t15(s14);

fn run_g2(s:ints) -> ints =
  let s16 = t16(s) in let s17 = t17(s16) in let s18 = t18(s17) in let s19 = t19(s18) in let s20 = t20(s19) in
  let s21 = t21(s20) in let s22 = t22(s21) in let s23 = t23(s22) in let s24 = t24(s23) in let s25 = t25(s24) in
  let s26 = t26(s25) in let s27 = t27(s26) in let s28 = t28(s27) in let s29 = t29(s28) in t30(s29);

fn run_g3(s:ints) -> ints =
  let s31 = t31(s) in let s32 = t32(s31) in let s33 = t33(s32) in let s34 = t34(s33) in let s35 = t35(s34) in
  let s36 = t36(s35) in let s37 = t37(s36) in let s38 = t38(s37) in let s39 = t39(s38) in let s40 = t40(s39) in
  let s41 = t41(s40) in let s42 = t42(s41) in let s43 = t43(s42) in t44(s43);

fn finalize(s:ints) -> ints =
  let a1 = w(s, 7937, 0) in
  let a2 = w(a1, 7938, 44) in
  let a3 = w(a2, 7939, 0) in
  let a4 = w(a3, 7940, 1) in
  let a5 = w(a4, 7941, 1) in
  let a6 = w(a5, 7942, 1) in
  let a7 = w(a6, 7943, 777145670) in // 0x2E524D46 ".RMF"
  let b1 = iterate(__l_sum_passed, 44, a7, 0) in
  let b2 = iterate(__l_sum_g, 15, b1, 1 * 256 + 4) in
  let b3 = iterate(__l_sum_g, 15, b2, 16 * 256 + 5) in
  let b4 = iterate(__l_sum_g, 14, b3, 31 * 256 + 6) in
  let overall = (r(b4, 7937) == 44 && r(b4, 7940) == 1 && r(b4, 7941) == 1 && r(b4, 7942) == 1) ? 1 : 0 in
  w(b4, 7936, overall);

fn main(s:ints) -> ints =
  let s1 = run_g1(s) in
  let s2 = run_g2(s1) in
  let s3 = run_g3(s2) in
  finalize(s3);
