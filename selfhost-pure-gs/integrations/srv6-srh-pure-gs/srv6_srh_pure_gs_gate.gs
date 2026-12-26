// srv6_srh_pure_gs_gate.gs
// Autonomous deterministic Pure-GS zero-libc RFC 8754 SRH & RFC 8986 SRv6 SID guard gate.
// Strict linear s:ints, zero recursion, zero libc, zero bit-31 signed shifts.

fn fail_s(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 1000, 0) in
    ints_set(s1, 1001, code);

fn __reset_scratch(s: ints) -> ints =
    let s1 = ints_set(s, 1000, 1) in
    let s2 = ints_set(s1, 1001, 0) in
    let s3 = ints_set(s2, 1012, 0) in
    let s4 = ints_set(s3, 1013, 0) in
    let s5 = ints_set(s4, 1014, 0) in
    let s6 = ints_set(s5, 1015, 0) in
    let s7 = ints_set(s6, 1016, 1) in
    let s8 = ints_set(s7, 1017, 0) in
    let s9 = ints_set(s8, 1018, 1) in
    ints_set(s9, 1019, 1);

fn __sid_zero_step(s: ints, i: int) -> ints =
    let base = ints_get(s, 1035, 0) in
    let b = ints_get(s, base + i, 0) in
    let cur = ints_get(s, 1019, 0) in
    ints_set(s, 1019, b != 0 ? 0 : cur);

fn __sid_loc_zero_step(s: ints, i: int) -> ints =
    let base = ints_get(s, 1035, 0) in
    let b = ints_get(s, base + i, 0) in
    let cur = ints_get(s, 1032, 0) in
    ints_set(s, 1032, b != 0 ? 0 : cur);

fn __sid_v4map_zero_step(s: ints, i: int) -> ints =
    let base = ints_get(s, 1035, 0) in
    let b = ints_get(s, base + i, 0) in
    let cur = ints_get(s, 1033, 0) in
    ints_set(s, 1033, b != 0 ? 0 : cur);

fn __sid_eq_step(s: ints, i: int) -> ints =
    let ba = ints_get(s, 1035, 0) in
    let bb = ints_get(s, 1036, 0) in
    let a = ints_get(s, ba + i, 0) in
    let b = ints_get(s, bb + i, 0) in
    let cur = ints_get(s, 1018, 0) in
    ints_set(s, 1018, a != b ? 0 : cur);

fn __check_sid_prefix_s(s: ints) -> ints =
    let base = ints_get(s, 1035, 0) in
    let b0 = ints_get(s, base, 0) in
    let b1 = ints_get(s, base + 1, 0) in
    let b2 = ints_get(s, base + 2, 0) in
    let b3 = ints_get(s, base + 3, 0) in
    let b10 = ints_get(s, base + 10, 0) in
    let b11 = ints_get(s, base + 11, 0) in
    let s1 = ints_set(s, 1032, 1) in
    let s2 = ints_set(s1, 1034, 0) in
    let s3 = iterate(__sid_loc_zero_step, 6, s2) in
    let s4 = ints_set(s3, 1033, 1) in
    let s5 = ints_set(s4, 1034, 0) in
    let s6 = iterate(__sid_v4map_zero_step, 10, s5) in
    let loc_z = ints_get(s6, 1032, 0) in
    let v4z = ints_get(s6, 1033, 0) in
    let pmode = ints_get(s6, 259, 0) in
    let p0 = ints_get(s6, 260, 0) in
    let p1 = ints_get(s6, 261, 0) in
    let p2 = ints_get(s6, 262, 0) in
    let p3 = ints_get(s6, 263, 0) in
    let is_ll = (b0 == 254 ? ((b1 & 192) == 128 ? 1 : 0) : 0) in
    let is_v4m = (v4z == 1 ? (b10 == 255 ? (b11 == 255 ? 1 : 0) : 0) : 0) in
    let pmatch = (pmode == 0 ? 1 : (b0 == p0 ? (b1 == p1 ? (b2 == p2 ? (b3 == p3 ? 1 : 0) : 0) : 0) : 0)) in
    is_ll == 1 ? fail_s(s6, 14) : (is_v4m == 1 ? fail_s(s6, 15) : (loc_z == 1 ? fail_s(s6, 16) : (pmatch == 0 ? fail_s(s6, 16) : s6)));

fn __check_one_sid_body(s: ints, idx: int) -> ints =
    let base = 8 + idx * 16 in
    let s1 = ints_set(s, 1035, base) in
    let s2 = ints_set(s1, 1019, 1) in
    let s3 = ints_set(s2, 1034, 0) in
    let s4 = iterate(__sid_zero_step, 15, s3) in
    let z15 = ints_get(s4, 1019, 0) in
    let b0 = ints_get(s4, base, 0) in
    let b15 = ints_get(s4, base + 15, 0) in
    let strict_p = ints_get(s4, 258, 0) in
    let is_unspec = (z15 == 1 ? (b15 == 0 ? 1 : 0) : 0) in
    let is_loop = (z15 == 1 ? (b15 == 1 ? 1 : 0) : 0) in
    let s5 = is_unspec == 1 ? fail_s(s4, 10) : (is_loop == 1 ? fail_s(s4, 11) : (b0 == 255 ? fail_s(s4, 12) : s4)) in
    let ok5 = ints_get(s5, 1000, 0) in
    let do_pfx = (ok5 == 1 ? (strict_p == 1 ? 1 : 0) : 0) in
    do_pfx == 1 ? __check_sid_prefix_s(s5) : s5;

fn __check_one_sid_step(s: ints, idx: int) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let nseg = ints_get(s, 1010, 0) in
    let do_it = (ok == 1 ? (idx < nseg ? 1 : 0) : 0) in
    do_it == 1 ? __check_one_sid_body(s, idx) : s;

fn __check_consec_body(s: ints, idx: int) -> ints =
    let ba = 8 + idx * 16 in
    let bb = 8 + (idx + 1) * 16 in
    let s1 = ints_set(s, 1035, ba) in
    let s2 = ints_set(s1, 1036, bb) in
    let s3 = ints_set(s2, 1018, 1) in
    let s4 = ints_set(s3, 1034, 0) in
    let s5 = iterate(__sid_eq_step, 16, s4) in
    let eq = ints_get(s5, 1018, 0) in
    eq == 1 ? fail_s(s5, 13) : s5;

fn __check_consec_step(s: ints, idx: int) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let nseg = ints_get(s, 1010, 0) in
    let do_it = (ok == 1 ? (idx + 1 < nseg ? 1 : 0) : 0) in
    do_it == 1 ? __check_consec_body(s, idx) : s;

fn __padn_zero_step(s: ints, j: int) -> ints =
    let start = ints_get(s, 1020, 0) in
    let plen = ints_get(s, 1021, 0) in
    let b = ints_get(s, start + j, 0) in
    let bad = (j < plen ? (b != 0 ? 1 : 0) : 0) in
    let cur = ints_get(s, 1016, 0) in
    ints_set(s, 1016, bad == 1 ? 0 : cur);

fn __handle_padn_ok(s: ints, pos: int, tlen: int, endp: int) -> ints =
    let s1 = ints_set(s, 1016, 1) in
    let s2 = ints_set(s1, 1020, pos + 2) in
    let s3 = ints_set(s2, 1021, tlen) in
    let s4 = ints_set(s3, 1022, pos + 2) in
    let s5 = iterate(__padn_zero_step, 64, s4) in
    let pok = ints_get(s5, 1016, 0) in
    pok == 0 ? fail_s(s5, 21) : ints_set(s5, 1012, endp);

fn __handle_padn(s: ints, pos: int, total: int) -> ints =
    let tlen = ints_get(s, pos + 1, 0) in
    let endp = pos + 2 + tlen in
    endp > total ? fail_s(s, 20) : __handle_padn_ok(s, pos, tlen, endp);

fn __handle_hmac_ok(s: ints, endp: int) -> ints =
    let s1 = ints_set(s, 1015, 1) in
    ints_set(s1, 1012, endp);

fn __handle_hmac(s: ints, pos: int, total: int) -> ints =
    let tlen = ints_get(s, pos + 1, 0) in
    let seen = ints_get(s, 1015, 0) in
    let endp = pos + 2 + tlen in
    let k0 = ints_get(s, pos + 2, 0) in
    let k1 = ints_get(s, pos + 3, 0) in
    let k2 = ints_get(s, pos + 4, 0) in
    let k3 = ints_get(s, pos + 5, 0) in
    let key_nz = ((k0 | k1 | k2 | k3) != 0 ? 1 : 0) in
    let bad_len = (key_nz == 1 ? (tlen != 36 ? 1 : 0) : 0) in
    seen == 1 ? fail_s(s, 23) : (endp > total ? fail_s(s, 20) : (bad_len == 1 ? fail_s(s, 22) : __handle_hmac_ok(s, endp)));

fn __handle_unknown_tlv(s: ints, pos: int, total: int) -> ints =
    let strict_t = ints_get(s, 264, 0) in
    let tlen = ints_get(s, pos + 1, 0) in
    let endp = pos + 2 + tlen in
    strict_t == 1 ? fail_s(s, 24) : (endp > total ? fail_s(s, 20) : ints_set(s, 1012, endp));

fn __tlv_body(s: ints, pos: int, total: int) -> ints =
    let t = ints_get(s, pos, 0) in
    t == 0 ? ints_set(s, 1012, pos + 1) : (pos + 2 > total ? fail_s(s, 20) : (t == 1 ? __handle_padn(s, pos, total) : (t == 5 ? __handle_hmac(s, pos, total) : __handle_unknown_tlv(s, pos, total))));

fn __tlv_step(s: ints, _k: int) -> ints =
    let ok = ints_get(s, 1000, 0) in
    let pos = ints_get(s, 1012, 0) in
    let total = ints_get(s, 1009, 0) in
    let do_it = (ok == 1 ? (pos < total ? 1 : 0) : 0) in
    do_it == 1 ? __tlv_body(s, pos, total) : s;

fn __validate_tlv_s(s: ints) -> ints =
    let seg_end = ints_get(s, 1011, 0) in
    let total = ints_get(s, 1009, 0) in
    let tlv_total = total - seg_end in
    let s1 = ints_set(s, 1012, seg_end) in
    (tlv_total & 7) != 0 ? fail_s(s1, 25) : iterate(__tlv_step, 48, s1);

fn __validate_sids_s(s: ints) -> ints =
    let s1 = ints_set(s, 1017, 0) in
    let s2 = iterate(__check_one_sid_step, 8, s1) in
    let ok2 = ints_get(s2, 1000, 0) in
    let s3 = ok2 == 1 ? ints_set(s2, 1017, 0) : s2 in
    let s4 = ok2 == 1 ? iterate(__check_consec_step, 8, s3) : s3 in
    let ok4 = ints_get(s4, 1000, 0) in
    ok4 == 1 ? __validate_tlv_s(s4) : s4;

fn __validate_header_fields(s: ints, buf_len: int) -> ints =
    let nh = ints_get(s, 0, 0) in
    let hlen = ints_get(s, 1, 0) in
    let rt = ints_get(s, 2, 0) in
    let sl = ints_get(s, 3, 0) in
    let le = ints_get(s, 4, 0) in
    let fl = ints_get(s, 5, 0) in
    let tag_hi = ints_get(s, 6, 0) in
    let tag_lo = ints_get(s, 7, 0) in
    let sf = ints_get(s, 257, 0) in
    let total = (hlen + 1) * 8 in
    let nseg = le + 1 in
    let seg_end = 8 + nseg * 16 in
    let bad_hlen = (hlen < 2 ? 1 : ((hlen & 1) != 0 ? 1 : 0)) in
    let bad_flag = (sf == 1 ? (fl != 0 ? 1 : 0) : 0) in
    let s1 = ints_set(s, 1002, nh) in
    let s2 = ints_set(s1, 1003, hlen) in
    let s3 = ints_set(s2, 1004, rt) in
    let s4 = ints_set(s3, 1005, sl) in
    let s5 = ints_set(s4, 1006, le) in
    let s6 = ints_set(s5, 1007, fl) in
    let s7 = ints_set(s6, 1008, (tag_hi * 256) + tag_lo) in
    let s8 = ints_set(s7, 1009, total) in
    let s9 = ints_set(s8, 1010, nseg) in
    let s10 = ints_set(s9, 1011, seg_end) in
    rt != 4 ? fail_s(s10, 2) : (bad_hlen == 1 ? fail_s(s10, 3) : (total != buf_len ? fail_s(s10, 4) : (le > 7 ? fail_s(s10, 5) : ((nseg * 2) > hlen ? fail_s(s10, 6) : (sl > le ? fail_s(s10, 7) : (bad_flag == 1 ? fail_s(s10, 8) : __validate_sids_s(s10)))))));

fn validate_srh_s(s: ints) -> ints =
    let s1 = __reset_scratch(s) in
    let buf_len = ints_get(s1, 256, 0) in
    buf_len < 8 ? fail_s(s1, 1) : __validate_header_fields(s1, buf_len);

fn __record_result(s: ints, slot: int, exp_v: int, exp_e: int, grp: int) -> ints =
    let got_v = ints_get(s, 1000, 0) in
    let got_e = ints_get(s, 1001, 0) in
    let ok = (got_v == exp_v ? (got_e == exp_e ? 1 : 0) : 0) in
    let s1 = ints_set(s, 7944 + slot, ok) in
    let gslot = grp == 0 ? 1028 : (grp == 1 ? 1029 : (grp == 2 ? 1030 : 1031)) in
    let gcur = ints_get(s1, gslot, 0) in
    ints_set(s1, gslot, ok == 1 ? gcur : 0);

fn __sum_pass_step(s: ints, k: int) -> ints =
    ints_get(s, 7944 + k, 0) == 1 ? ints_set(s, 1026, ints_get(s, 1026, 0) + 1) : s;

// t01_min_1seg
fn __load_b_0_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 18) in
    let __b7 = ints_set(__b6, 7, 52) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_0_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_0(s: ints) -> ints =
    let __s0 = __load_b_0_c0(s) in
    __load_b_0_c1(__s0);
fn __run_t_0(s: ints) -> ints =
    let s1 = __load_b_0(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 0, 1, 0, 0);

// t02_3seg
fn __load_b_1_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 6) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 2) in
    let __b4 = ints_set(__b3, 4, 2) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 1) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_1_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_1_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 3) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_1_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    ints_set(__b6, 55, 3);
fn __load_b_1(s: ints) -> ints =
    let __s0 = __load_b_1_c0(s) in
    let __s1 = __load_b_1_c1(__s0) in
    let __s2 = __load_b_1_c2(__s1) in
    __load_b_1_c3(__s2);
fn __run_t_1(s: ints) -> ints =
    let s1 = __load_b_1(s) in
    let s2 = ints_set(s1, 256, 56) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 1, 1, 0, 0);

// t03_8seg_max
fn __load_b_2_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 16) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 7) in
    let __b4 = ints_set(__b3, 4, 7) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 255) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_2_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_2_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 3) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_2_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    let __b7 = ints_set(__b6, 55, 3) in
    let __b8 = ints_set(__b7, 56, 32) in
    let __b9 = ints_set(__b8, 57, 1) in
    let __b10 = ints_set(__b9, 58, 13) in
    let __b11 = ints_set(__b10, 59, 184) in
    let __b12 = ints_set(__b11, 60, 0) in
    let __b13 = ints_set(__b12, 61, 4) in
    let __b14 = ints_set(__b13, 62, 0) in
    ints_set(__b14, 63, 0);
fn __load_b_2_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 0) in
    let __b1 = ints_set(__b0, 65, 0) in
    let __b2 = ints_set(__b1, 66, 0) in
    let __b3 = ints_set(__b2, 67, 0) in
    let __b4 = ints_set(__b3, 68, 0) in
    let __b5 = ints_set(__b4, 69, 0) in
    let __b6 = ints_set(__b5, 70, 0) in
    let __b7 = ints_set(__b6, 71, 4) in
    let __b8 = ints_set(__b7, 72, 32) in
    let __b9 = ints_set(__b8, 73, 1) in
    let __b10 = ints_set(__b9, 74, 13) in
    let __b11 = ints_set(__b10, 75, 184) in
    let __b12 = ints_set(__b11, 76, 0) in
    let __b13 = ints_set(__b12, 77, 5) in
    let __b14 = ints_set(__b13, 78, 0) in
    ints_set(__b14, 79, 0);
fn __load_b_2_c5(s: ints) -> ints =
    let __b0 = ints_set(s, 80, 0) in
    let __b1 = ints_set(__b0, 81, 0) in
    let __b2 = ints_set(__b1, 82, 0) in
    let __b3 = ints_set(__b2, 83, 0) in
    let __b4 = ints_set(__b3, 84, 0) in
    let __b5 = ints_set(__b4, 85, 0) in
    let __b6 = ints_set(__b5, 86, 0) in
    let __b7 = ints_set(__b6, 87, 5) in
    let __b8 = ints_set(__b7, 88, 32) in
    let __b9 = ints_set(__b8, 89, 1) in
    let __b10 = ints_set(__b9, 90, 13) in
    let __b11 = ints_set(__b10, 91, 184) in
    let __b12 = ints_set(__b11, 92, 0) in
    let __b13 = ints_set(__b12, 93, 6) in
    let __b14 = ints_set(__b13, 94, 0) in
    ints_set(__b14, 95, 0);
fn __load_b_2_c6(s: ints) -> ints =
    let __b0 = ints_set(s, 96, 0) in
    let __b1 = ints_set(__b0, 97, 0) in
    let __b2 = ints_set(__b1, 98, 0) in
    let __b3 = ints_set(__b2, 99, 0) in
    let __b4 = ints_set(__b3, 100, 0) in
    let __b5 = ints_set(__b4, 101, 0) in
    let __b6 = ints_set(__b5, 102, 0) in
    let __b7 = ints_set(__b6, 103, 6) in
    let __b8 = ints_set(__b7, 104, 32) in
    let __b9 = ints_set(__b8, 105, 1) in
    let __b10 = ints_set(__b9, 106, 13) in
    let __b11 = ints_set(__b10, 107, 184) in
    let __b12 = ints_set(__b11, 108, 0) in
    let __b13 = ints_set(__b12, 109, 7) in
    let __b14 = ints_set(__b13, 110, 0) in
    ints_set(__b14, 111, 0);
fn __load_b_2_c7(s: ints) -> ints =
    let __b0 = ints_set(s, 112, 0) in
    let __b1 = ints_set(__b0, 113, 0) in
    let __b2 = ints_set(__b1, 114, 0) in
    let __b3 = ints_set(__b2, 115, 0) in
    let __b4 = ints_set(__b3, 116, 0) in
    let __b5 = ints_set(__b4, 117, 0) in
    let __b6 = ints_set(__b5, 118, 0) in
    let __b7 = ints_set(__b6, 119, 7) in
    let __b8 = ints_set(__b7, 120, 32) in
    let __b9 = ints_set(__b8, 121, 1) in
    let __b10 = ints_set(__b9, 122, 13) in
    let __b11 = ints_set(__b10, 123, 184) in
    let __b12 = ints_set(__b11, 124, 0) in
    let __b13 = ints_set(__b12, 125, 8) in
    let __b14 = ints_set(__b13, 126, 0) in
    ints_set(__b14, 127, 0);
fn __load_b_2_c8(s: ints) -> ints =
    let __b0 = ints_set(s, 128, 0) in
    let __b1 = ints_set(__b0, 129, 0) in
    let __b2 = ints_set(__b1, 130, 0) in
    let __b3 = ints_set(__b2, 131, 0) in
    let __b4 = ints_set(__b3, 132, 0) in
    let __b5 = ints_set(__b4, 133, 0) in
    let __b6 = ints_set(__b5, 134, 0) in
    ints_set(__b6, 135, 8);
fn __load_b_2(s: ints) -> ints =
    let __s0 = __load_b_2_c0(s) in
    let __s1 = __load_b_2_c1(__s0) in
    let __s2 = __load_b_2_c2(__s1) in
    let __s3 = __load_b_2_c3(__s2) in
    let __s4 = __load_b_2_c4(__s3) in
    let __s5 = __load_b_2_c5(__s4) in
    let __s6 = __load_b_2_c6(__s5) in
    let __s7 = __load_b_2_c7(__s6) in
    __load_b_2_c8(__s7);
fn __run_t_2(s: ints) -> ints =
    let s1 = __load_b_2(s) in
    let s2 = ints_set(s1, 256, 136) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 2, 1, 0, 0);

// t04_flags_nonstrict
fn __load_b_3_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 2) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_3_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_3_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 2);
fn __load_b_3(s: ints) -> ints =
    let __s0 = __load_b_3_c0(s) in
    let __s1 = __load_b_3_c1(__s0) in
    __load_b_3_c2(__s1);
fn __run_t_3(s: ints) -> ints =
    let s1 = __load_b_3(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 0) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 3, 1, 0, 0);

// t05_trunc_7b
fn __load_b_4(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    ints_set(__b5, 6, 0);
fn __run_t_4(s: ints) -> ints =
    let s1 = __load_b_4(s) in
    let s2 = ints_set(s1, 256, 7) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 4, 0, 1, 0);

// t06_empty
fn __load_b_5(s: ints) -> ints =
    s;
fn __run_t_5(s: ints) -> ints =
    let s1 = __load_b_5(s) in
    let s2 = ints_set(s1, 256, 0) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 5, 0, 1, 0);

// t07_bad_rt_0
fn __load_b_6_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 0) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_6_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_6(s: ints) -> ints =
    let __s0 = __load_b_6_c0(s) in
    __load_b_6_c1(__s0);
fn __run_t_6(s: ints) -> ints =
    let s1 = __load_b_6(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 6, 0, 2, 0);

// t08_bad_rt_2
fn __load_b_7_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 2) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_7_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_7(s: ints) -> ints =
    let __s0 = __load_b_7_c0(s) in
    __load_b_7_c1(__s0);
fn __run_t_7(s: ints) -> ints =
    let s1 = __load_b_7(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 7, 0, 2, 0);

// t09_odd_hdr_ext_len
fn __load_b_8_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 3) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_8_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_8(s: ints) -> ints =
    let __s0 = __load_b_8_c0(s) in
    __load_b_8_c1(__s0);
fn __run_t_8(s: ints) -> ints =
    let s1 = __load_b_8(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 8, 0, 3, 0);

// t10_hdr_ext_len_0
fn __load_b_9(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 0) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    ints_set(__b6, 7, 0);
fn __run_t_9(s: ints) -> ints =
    let s1 = __load_b_9(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 9, 0, 3, 0);

// t11_trunc_seglist
fn __load_b_10_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_10_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_10(s: ints) -> ints =
    let __s0 = __load_b_10_c0(s) in
    __load_b_10_c1(__s0);
fn __run_t_10(s: ints) -> ints =
    let s1 = __load_b_10(s) in
    let s2 = ints_set(s1, 256, 32) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 10, 0, 4, 0);

// t12_trailing_garbage
fn __load_b_11_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_11_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    ints_set(__b7, 24, 153);
fn __load_b_11(s: ints) -> ints =
    let __s0 = __load_b_11_c0(s) in
    __load_b_11_c1(__s0);
fn __run_t_11(s: ints) -> ints =
    let s1 = __load_b_11(s) in
    let s2 = ints_set(s1, 256, 25) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 11, 0, 4, 0);

// t13_9seg_cap
fn __load_b_12_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 18) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 8) in
    let __b4 = ints_set(__b3, 4, 8) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_12_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_12_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 3) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_12_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    let __b7 = ints_set(__b6, 55, 3) in
    let __b8 = ints_set(__b7, 56, 32) in
    let __b9 = ints_set(__b8, 57, 1) in
    let __b10 = ints_set(__b9, 58, 13) in
    let __b11 = ints_set(__b10, 59, 184) in
    let __b12 = ints_set(__b11, 60, 0) in
    let __b13 = ints_set(__b12, 61, 4) in
    let __b14 = ints_set(__b13, 62, 0) in
    ints_set(__b14, 63, 0);
fn __load_b_12_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 0) in
    let __b1 = ints_set(__b0, 65, 0) in
    let __b2 = ints_set(__b1, 66, 0) in
    let __b3 = ints_set(__b2, 67, 0) in
    let __b4 = ints_set(__b3, 68, 0) in
    let __b5 = ints_set(__b4, 69, 0) in
    let __b6 = ints_set(__b5, 70, 0) in
    let __b7 = ints_set(__b6, 71, 4) in
    let __b8 = ints_set(__b7, 72, 32) in
    let __b9 = ints_set(__b8, 73, 1) in
    let __b10 = ints_set(__b9, 74, 13) in
    let __b11 = ints_set(__b10, 75, 184) in
    let __b12 = ints_set(__b11, 76, 0) in
    let __b13 = ints_set(__b12, 77, 5) in
    let __b14 = ints_set(__b13, 78, 0) in
    ints_set(__b14, 79, 0);
fn __load_b_12_c5(s: ints) -> ints =
    let __b0 = ints_set(s, 80, 0) in
    let __b1 = ints_set(__b0, 81, 0) in
    let __b2 = ints_set(__b1, 82, 0) in
    let __b3 = ints_set(__b2, 83, 0) in
    let __b4 = ints_set(__b3, 84, 0) in
    let __b5 = ints_set(__b4, 85, 0) in
    let __b6 = ints_set(__b5, 86, 0) in
    let __b7 = ints_set(__b6, 87, 5) in
    let __b8 = ints_set(__b7, 88, 32) in
    let __b9 = ints_set(__b8, 89, 1) in
    let __b10 = ints_set(__b9, 90, 13) in
    let __b11 = ints_set(__b10, 91, 184) in
    let __b12 = ints_set(__b11, 92, 0) in
    let __b13 = ints_set(__b12, 93, 6) in
    let __b14 = ints_set(__b13, 94, 0) in
    ints_set(__b14, 95, 0);
fn __load_b_12_c6(s: ints) -> ints =
    let __b0 = ints_set(s, 96, 0) in
    let __b1 = ints_set(__b0, 97, 0) in
    let __b2 = ints_set(__b1, 98, 0) in
    let __b3 = ints_set(__b2, 99, 0) in
    let __b4 = ints_set(__b3, 100, 0) in
    let __b5 = ints_set(__b4, 101, 0) in
    let __b6 = ints_set(__b5, 102, 0) in
    let __b7 = ints_set(__b6, 103, 6) in
    let __b8 = ints_set(__b7, 104, 32) in
    let __b9 = ints_set(__b8, 105, 1) in
    let __b10 = ints_set(__b9, 106, 13) in
    let __b11 = ints_set(__b10, 107, 184) in
    let __b12 = ints_set(__b11, 108, 0) in
    let __b13 = ints_set(__b12, 109, 7) in
    let __b14 = ints_set(__b13, 110, 0) in
    ints_set(__b14, 111, 0);
fn __load_b_12_c7(s: ints) -> ints =
    let __b0 = ints_set(s, 112, 0) in
    let __b1 = ints_set(__b0, 113, 0) in
    let __b2 = ints_set(__b1, 114, 0) in
    let __b3 = ints_set(__b2, 115, 0) in
    let __b4 = ints_set(__b3, 116, 0) in
    let __b5 = ints_set(__b4, 117, 0) in
    let __b6 = ints_set(__b5, 118, 0) in
    let __b7 = ints_set(__b6, 119, 7) in
    let __b8 = ints_set(__b7, 120, 32) in
    let __b9 = ints_set(__b8, 121, 1) in
    let __b10 = ints_set(__b9, 122, 13) in
    let __b11 = ints_set(__b10, 123, 184) in
    let __b12 = ints_set(__b11, 124, 0) in
    let __b13 = ints_set(__b12, 125, 8) in
    let __b14 = ints_set(__b13, 126, 0) in
    ints_set(__b14, 127, 0);
fn __load_b_12_c8(s: ints) -> ints =
    let __b0 = ints_set(s, 128, 0) in
    let __b1 = ints_set(__b0, 129, 0) in
    let __b2 = ints_set(__b1, 130, 0) in
    let __b3 = ints_set(__b2, 131, 0) in
    let __b4 = ints_set(__b3, 132, 0) in
    let __b5 = ints_set(__b4, 133, 0) in
    let __b6 = ints_set(__b5, 134, 0) in
    let __b7 = ints_set(__b6, 135, 8) in
    let __b8 = ints_set(__b7, 136, 32) in
    let __b9 = ints_set(__b8, 137, 1) in
    let __b10 = ints_set(__b9, 138, 13) in
    let __b11 = ints_set(__b10, 139, 184) in
    let __b12 = ints_set(__b11, 140, 0) in
    let __b13 = ints_set(__b12, 141, 9) in
    let __b14 = ints_set(__b13, 142, 0) in
    ints_set(__b14, 143, 0);
fn __load_b_12_c9(s: ints) -> ints =
    let __b0 = ints_set(s, 144, 0) in
    let __b1 = ints_set(__b0, 145, 0) in
    let __b2 = ints_set(__b1, 146, 0) in
    let __b3 = ints_set(__b2, 147, 0) in
    let __b4 = ints_set(__b3, 148, 0) in
    let __b5 = ints_set(__b4, 149, 0) in
    let __b6 = ints_set(__b5, 150, 0) in
    ints_set(__b6, 151, 9);
fn __load_b_12(s: ints) -> ints =
    let __s0 = __load_b_12_c0(s) in
    let __s1 = __load_b_12_c1(__s0) in
    let __s2 = __load_b_12_c2(__s1) in
    let __s3 = __load_b_12_c3(__s2) in
    let __s4 = __load_b_12_c4(__s3) in
    let __s5 = __load_b_12_c5(__s4) in
    let __s6 = __load_b_12_c6(__s5) in
    let __s7 = __load_b_12_c7(__s6) in
    let __s8 = __load_b_12_c8(__s7) in
    __load_b_12_c9(__s8);
fn __run_t_12(s: ints) -> ints =
    let s1 = __load_b_12(s) in
    let s2 = ints_set(s1, 256, 152) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 12, 0, 5, 0);

// t14_le_overflow_hlen
fn __load_b_13_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 2) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_13_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_13_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 2);
fn __load_b_13(s: ints) -> ints =
    let __s0 = __load_b_13_c0(s) in
    let __s1 = __load_b_13_c1(__s0) in
    __load_b_13_c2(__s1);
fn __run_t_13(s: ints) -> ints =
    let s1 = __load_b_13(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 13, 0, 6, 0);

// t15_sl_gt_le_1
fn __load_b_14_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_14_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_14(s: ints) -> ints =
    let __s0 = __load_b_14_c0(s) in
    __load_b_14_c1(__s0);
fn __run_t_14(s: ints) -> ints =
    let s1 = __load_b_14(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 14, 0, 7, 0);

// t16_sl_gt_le_3
fn __load_b_15_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 6) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 3) in
    let __b4 = ints_set(__b3, 4, 2) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_15_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_15_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 3) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_15_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    ints_set(__b6, 55, 3);
fn __load_b_15(s: ints) -> ints =
    let __s0 = __load_b_15_c0(s) in
    let __s1 = __load_b_15_c1(__s0) in
    let __s2 = __load_b_15_c2(__s1) in
    __load_b_15_c3(__s2);
fn __run_t_15(s: ints) -> ints =
    let s1 = __load_b_15(s) in
    let s2 = ints_set(s1, 256, 56) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 15, 0, 7, 0);

// t17_strict_flags_01
fn __load_b_16_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 1) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_16_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_16(s: ints) -> ints =
    let __s0 = __load_b_16_c0(s) in
    __load_b_16_c1(__s0);
fn __run_t_16(s: ints) -> ints =
    let s1 = __load_b_16(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 16, 0, 8, 0);

// t18_strict_flags_80
fn __load_b_17_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 128) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_17_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_17(s: ints) -> ints =
    let __s0 = __load_b_17_c0(s) in
    __load_b_17_c1(__s0);
fn __run_t_17(s: ints) -> ints =
    let s1 = __load_b_17(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 17, 0, 8, 0);

// t19_unspec_sid0
fn __load_b_18_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 0) in
    let __b9 = ints_set(__b8, 9, 0) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_18_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 0);
fn __load_b_18(s: ints) -> ints =
    let __s0 = __load_b_18_c0(s) in
    __load_b_18_c1(__s0);
fn __run_t_18(s: ints) -> ints =
    let s1 = __load_b_18(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 18, 0, 10, 1);

// t20_unspec_sid1
fn __load_b_19_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_19_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 0) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_19_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_19(s: ints) -> ints =
    let __s0 = __load_b_19_c0(s) in
    let __s1 = __load_b_19_c1(__s0) in
    __load_b_19_c2(__s1);
fn __run_t_19(s: ints) -> ints =
    let s1 = __load_b_19(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 19, 0, 10, 1);

// t21_loop_sid0
fn __load_b_20_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 0) in
    let __b9 = ints_set(__b8, 9, 0) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_20_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_20(s: ints) -> ints =
    let __s0 = __load_b_20_c0(s) in
    __load_b_20_c1(__s0);
fn __run_t_20(s: ints) -> ints =
    let s1 = __load_b_20(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 20, 0, 11, 1);

// t22_loop_sid1
fn __load_b_21_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_21_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 0) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_21_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 1);
fn __load_b_21(s: ints) -> ints =
    let __s0 = __load_b_21_c0(s) in
    let __s1 = __load_b_21_c1(__s0) in
    __load_b_21_c2(__s1);
fn __run_t_21(s: ints) -> ints =
    let s1 = __load_b_21(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 21, 0, 11, 1);

// t23_mcast_ff02
fn __load_b_22_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 255) in
    let __b9 = ints_set(__b8, 9, 2) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_22_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_22(s: ints) -> ints =
    let __s0 = __load_b_22_c0(s) in
    __load_b_22_c1(__s0);
fn __run_t_22(s: ints) -> ints =
    let s1 = __load_b_22(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 22, 0, 12, 1);

// t24_mcast_ff00
fn __load_b_23_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_23_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 255) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_23_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_23(s: ints) -> ints =
    let __s0 = __load_b_23_c0(s) in
    let __s1 = __load_b_23_c1(__s0) in
    __load_b_23_c2(__s1);
fn __run_t_23(s: ints) -> ints =
    let s1 = __load_b_23(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 23, 0, 12, 1);

// t25_dup_consec_01
fn __load_b_24_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_24_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_24_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 1);
fn __load_b_24(s: ints) -> ints =
    let __s0 = __load_b_24_c0(s) in
    let __s1 = __load_b_24_c1(__s0) in
    __load_b_24_c2(__s1);
fn __run_t_24(s: ints) -> ints =
    let s1 = __load_b_24(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 24, 0, 13, 1);

// t26_dup_consec_12
fn __load_b_25_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 6) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 2) in
    let __b4 = ints_set(__b3, 4, 2) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_25_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_25_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 2) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_25_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    ints_set(__b6, 55, 2);
fn __load_b_25(s: ints) -> ints =
    let __s0 = __load_b_25_c0(s) in
    let __s1 = __load_b_25_c1(__s0) in
    let __s2 = __load_b_25_c2(__s1) in
    __load_b_25_c3(__s2);
fn __run_t_25(s: ints) -> ints =
    let s1 = __load_b_25(s) in
    let s2 = ints_set(s1, 256, 56) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 25, 0, 13, 1);

// t27_nonconsec_ok
fn __load_b_26_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 6) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 2) in
    let __b4 = ints_set(__b3, 4, 2) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_26_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_26_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    let __b7 = ints_set(__b6, 39, 2) in
    let __b8 = ints_set(__b7, 40, 32) in
    let __b9 = ints_set(__b8, 41, 1) in
    let __b10 = ints_set(__b9, 42, 13) in
    let __b11 = ints_set(__b10, 43, 184) in
    let __b12 = ints_set(__b11, 44, 0) in
    let __b13 = ints_set(__b12, 45, 1) in
    let __b14 = ints_set(__b13, 46, 0) in
    ints_set(__b14, 47, 0);
fn __load_b_26_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 0) in
    let __b1 = ints_set(__b0, 49, 0) in
    let __b2 = ints_set(__b1, 50, 0) in
    let __b3 = ints_set(__b2, 51, 0) in
    let __b4 = ints_set(__b3, 52, 0) in
    let __b5 = ints_set(__b4, 53, 0) in
    let __b6 = ints_set(__b5, 54, 0) in
    ints_set(__b6, 55, 1);
fn __load_b_26(s: ints) -> ints =
    let __s0 = __load_b_26_c0(s) in
    let __s1 = __load_b_26_c1(__s0) in
    let __s2 = __load_b_26_c2(__s1) in
    __load_b_26_c3(__s2);
fn __run_t_26(s: ints) -> ints =
    let s1 = __load_b_26(s) in
    let s2 = ints_set(s1, 256, 56) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 26, 1, 0, 1);

// t28_tag_ffff_ok
fn __load_b_27_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 255) in
    let __b7 = ints_set(__b6, 7, 255) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_27_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_27_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 2);
fn __load_b_27(s: ints) -> ints =
    let __s0 = __load_b_27_c0(s) in
    let __s1 = __load_b_27_c1(__s0) in
    __load_b_27_c2(__s1);
fn __run_t_27(s: ints) -> ints =
    let s1 = __load_b_27(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 27, 1, 0, 1);

// t29_pad1_x16_ok
fn __load_b_28_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_28_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 0) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_28_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_28(s: ints) -> ints =
    let __s0 = __load_b_28_c0(s) in
    let __s1 = __load_b_28_c1(__s0) in
    __load_b_28_c2(__s1);
fn __run_t_28(s: ints) -> ints =
    let s1 = __load_b_28(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 28, 1, 0, 2);

// t30_padn_6_ok
fn __load_b_29_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_29_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 1) in
    let __b9 = ints_set(__b8, 25, 6) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_29_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_29(s: ints) -> ints =
    let __s0 = __load_b_29_c0(s) in
    let __s1 = __load_b_29_c1(__s0) in
    __load_b_29_c2(__s1);
fn __run_t_29(s: ints) -> ints =
    let s1 = __load_b_29(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 29, 1, 0, 2);

// t31_padn_0_ok
fn __load_b_30_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_30_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 1) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_30_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_30(s: ints) -> ints =
    let __s0 = __load_b_30_c0(s) in
    let __s1 = __load_b_30_c1(__s0) in
    __load_b_30_c2(__s1);
fn __run_t_30(s: ints) -> ints =
    let s1 = __load_b_30(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 30, 1, 0, 2);

// t32_padn_nonzero
fn __load_b_31_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_31_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 1) in
    let __b9 = ints_set(__b8, 25, 6) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 66) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_31_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_31(s: ints) -> ints =
    let __s0 = __load_b_31_c0(s) in
    let __s1 = __load_b_31_c1(__s0) in
    __load_b_31_c2(__s1);
fn __run_t_31(s: ints) -> ints =
    let s1 = __load_b_31(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 31, 0, 21, 2);

// t33_padn_trunc
fn __load_b_32_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_32_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 0) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_32_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 1) in
    let __b1 = ints_set(__b0, 33, 7) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_32(s: ints) -> ints =
    let __s0 = __load_b_32_c0(s) in
    let __s1 = __load_b_32_c1(__s0) in
    __load_b_32_c2(__s1);
fn __run_t_32(s: ints) -> ints =
    let s1 = __load_b_32(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 32, 0, 20, 2);

// t34_hmac_36_ok
fn __load_b_33_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 8) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_33_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 5) in
    let __b9 = ints_set(__b8, 25, 36) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 171) in
    ints_set(__b14, 31, 171);
fn __load_b_33_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 171) in
    let __b1 = ints_set(__b0, 33, 171) in
    let __b2 = ints_set(__b1, 34, 171) in
    let __b3 = ints_set(__b2, 35, 171) in
    let __b4 = ints_set(__b3, 36, 171) in
    let __b5 = ints_set(__b4, 37, 171) in
    let __b6 = ints_set(__b5, 38, 171) in
    let __b7 = ints_set(__b6, 39, 171) in
    let __b8 = ints_set(__b7, 40, 171) in
    let __b9 = ints_set(__b8, 41, 171) in
    let __b10 = ints_set(__b9, 42, 171) in
    let __b11 = ints_set(__b10, 43, 171) in
    let __b12 = ints_set(__b11, 44, 171) in
    let __b13 = ints_set(__b12, 45, 171) in
    let __b14 = ints_set(__b13, 46, 171) in
    ints_set(__b14, 47, 171);
fn __load_b_33_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 171) in
    let __b1 = ints_set(__b0, 49, 171) in
    let __b2 = ints_set(__b1, 50, 171) in
    let __b3 = ints_set(__b2, 51, 171) in
    let __b4 = ints_set(__b3, 52, 171) in
    let __b5 = ints_set(__b4, 53, 171) in
    let __b6 = ints_set(__b5, 54, 171) in
    let __b7 = ints_set(__b6, 55, 171) in
    let __b8 = ints_set(__b7, 56, 171) in
    let __b9 = ints_set(__b8, 57, 171) in
    let __b10 = ints_set(__b9, 58, 171) in
    let __b11 = ints_set(__b10, 59, 171) in
    let __b12 = ints_set(__b11, 60, 171) in
    let __b13 = ints_set(__b12, 61, 171) in
    let __b14 = ints_set(__b13, 62, 1) in
    ints_set(__b14, 63, 0);
fn __load_b_33_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 0) in
    let __b1 = ints_set(__b0, 65, 0) in
    let __b2 = ints_set(__b1, 66, 0) in
    let __b3 = ints_set(__b2, 67, 0) in
    let __b4 = ints_set(__b3, 68, 0) in
    let __b5 = ints_set(__b4, 69, 0) in
    let __b6 = ints_set(__b5, 70, 0) in
    ints_set(__b6, 71, 0);
fn __load_b_33(s: ints) -> ints =
    let __s0 = __load_b_33_c0(s) in
    let __s1 = __load_b_33_c1(__s0) in
    let __s2 = __load_b_33_c2(__s1) in
    let __s3 = __load_b_33_c3(__s2) in
    __load_b_33_c4(__s3);
fn __run_t_33(s: ints) -> ints =
    let s1 = __load_b_33(s) in
    let s2 = ints_set(s1, 256, 72) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 33, 1, 0, 2);

// t35_hmac_len32
fn __load_b_34_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 8) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_34_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 5) in
    let __b9 = ints_set(__b8, 25, 32) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 171) in
    ints_set(__b14, 31, 171);
fn __load_b_34_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 171) in
    let __b1 = ints_set(__b0, 33, 171) in
    let __b2 = ints_set(__b1, 34, 171) in
    let __b3 = ints_set(__b2, 35, 171) in
    let __b4 = ints_set(__b3, 36, 171) in
    let __b5 = ints_set(__b4, 37, 171) in
    let __b6 = ints_set(__b5, 38, 171) in
    let __b7 = ints_set(__b6, 39, 171) in
    let __b8 = ints_set(__b7, 40, 171) in
    let __b9 = ints_set(__b8, 41, 171) in
    let __b10 = ints_set(__b9, 42, 171) in
    let __b11 = ints_set(__b10, 43, 171) in
    let __b12 = ints_set(__b11, 44, 171) in
    let __b13 = ints_set(__b12, 45, 171) in
    let __b14 = ints_set(__b13, 46, 171) in
    ints_set(__b14, 47, 171);
fn __load_b_34_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 171) in
    let __b1 = ints_set(__b0, 49, 171) in
    let __b2 = ints_set(__b1, 50, 171) in
    let __b3 = ints_set(__b2, 51, 171) in
    let __b4 = ints_set(__b3, 52, 171) in
    let __b5 = ints_set(__b4, 53, 171) in
    let __b6 = ints_set(__b5, 54, 171) in
    let __b7 = ints_set(__b6, 55, 171) in
    let __b8 = ints_set(__b7, 56, 171) in
    let __b9 = ints_set(__b8, 57, 171) in
    let __b10 = ints_set(__b9, 58, 1) in
    let __b11 = ints_set(__b10, 59, 4) in
    let __b12 = ints_set(__b11, 60, 0) in
    let __b13 = ints_set(__b12, 61, 0) in
    let __b14 = ints_set(__b13, 62, 0) in
    ints_set(__b14, 63, 0);
fn __load_b_34_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 0) in
    let __b1 = ints_set(__b0, 65, 0) in
    let __b2 = ints_set(__b1, 66, 0) in
    let __b3 = ints_set(__b2, 67, 0) in
    let __b4 = ints_set(__b3, 68, 0) in
    let __b5 = ints_set(__b4, 69, 0) in
    let __b6 = ints_set(__b5, 70, 0) in
    ints_set(__b6, 71, 0);
fn __load_b_34(s: ints) -> ints =
    let __s0 = __load_b_34_c0(s) in
    let __s1 = __load_b_34_c1(__s0) in
    let __s2 = __load_b_34_c2(__s1) in
    let __s3 = __load_b_34_c3(__s2) in
    __load_b_34_c4(__s3);
fn __run_t_34(s: ints) -> ints =
    let s1 = __load_b_34(s) in
    let s2 = ints_set(s1, 256, 72) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 34, 0, 22, 2);

// t36_hmac_len40
fn __load_b_35_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 8) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_35_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 5) in
    let __b9 = ints_set(__b8, 25, 40) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 171) in
    ints_set(__b14, 31, 171);
fn __load_b_35_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 171) in
    let __b1 = ints_set(__b0, 33, 171) in
    let __b2 = ints_set(__b1, 34, 171) in
    let __b3 = ints_set(__b2, 35, 171) in
    let __b4 = ints_set(__b3, 36, 171) in
    let __b5 = ints_set(__b4, 37, 171) in
    let __b6 = ints_set(__b5, 38, 171) in
    let __b7 = ints_set(__b6, 39, 171) in
    let __b8 = ints_set(__b7, 40, 171) in
    let __b9 = ints_set(__b8, 41, 171) in
    let __b10 = ints_set(__b9, 42, 171) in
    let __b11 = ints_set(__b10, 43, 171) in
    let __b12 = ints_set(__b11, 44, 171) in
    let __b13 = ints_set(__b12, 45, 171) in
    let __b14 = ints_set(__b13, 46, 171) in
    ints_set(__b14, 47, 171);
fn __load_b_35_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 171) in
    let __b1 = ints_set(__b0, 49, 171) in
    let __b2 = ints_set(__b1, 50, 171) in
    let __b3 = ints_set(__b2, 51, 171) in
    let __b4 = ints_set(__b3, 52, 171) in
    let __b5 = ints_set(__b4, 53, 171) in
    let __b6 = ints_set(__b5, 54, 171) in
    let __b7 = ints_set(__b6, 55, 171) in
    let __b8 = ints_set(__b7, 56, 171) in
    let __b9 = ints_set(__b8, 57, 171) in
    let __b10 = ints_set(__b9, 58, 171) in
    let __b11 = ints_set(__b10, 59, 171) in
    let __b12 = ints_set(__b11, 60, 171) in
    let __b13 = ints_set(__b12, 61, 171) in
    let __b14 = ints_set(__b13, 62, 171) in
    ints_set(__b14, 63, 171);
fn __load_b_35_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 171) in
    let __b1 = ints_set(__b0, 65, 171) in
    let __b2 = ints_set(__b1, 66, 1) in
    let __b3 = ints_set(__b2, 67, 4) in
    let __b4 = ints_set(__b3, 68, 0) in
    let __b5 = ints_set(__b4, 69, 0) in
    let __b6 = ints_set(__b5, 70, 0) in
    ints_set(__b6, 71, 0);
fn __load_b_35(s: ints) -> ints =
    let __s0 = __load_b_35_c0(s) in
    let __s1 = __load_b_35_c1(__s0) in
    let __s2 = __load_b_35_c2(__s1) in
    let __s3 = __load_b_35_c3(__s2) in
    __load_b_35_c4(__s3);
fn __run_t_35(s: ints) -> ints =
    let s1 = __load_b_35(s) in
    let s2 = ints_set(s1, 256, 72) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 35, 0, 22, 2);

// t37_hmac_dup
fn __load_b_36_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 12) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_36_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 5) in
    let __b9 = ints_set(__b8, 25, 36) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 170) in
    ints_set(__b14, 31, 170);
fn __load_b_36_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 170) in
    let __b1 = ints_set(__b0, 33, 170) in
    let __b2 = ints_set(__b1, 34, 170) in
    let __b3 = ints_set(__b2, 35, 170) in
    let __b4 = ints_set(__b3, 36, 170) in
    let __b5 = ints_set(__b4, 37, 170) in
    let __b6 = ints_set(__b5, 38, 170) in
    let __b7 = ints_set(__b6, 39, 170) in
    let __b8 = ints_set(__b7, 40, 170) in
    let __b9 = ints_set(__b8, 41, 170) in
    let __b10 = ints_set(__b9, 42, 170) in
    let __b11 = ints_set(__b10, 43, 170) in
    let __b12 = ints_set(__b11, 44, 170) in
    let __b13 = ints_set(__b12, 45, 170) in
    let __b14 = ints_set(__b13, 46, 170) in
    ints_set(__b14, 47, 170);
fn __load_b_36_c3(s: ints) -> ints =
    let __b0 = ints_set(s, 48, 170) in
    let __b1 = ints_set(__b0, 49, 170) in
    let __b2 = ints_set(__b1, 50, 170) in
    let __b3 = ints_set(__b2, 51, 170) in
    let __b4 = ints_set(__b3, 52, 170) in
    let __b5 = ints_set(__b4, 53, 170) in
    let __b6 = ints_set(__b5, 54, 170) in
    let __b7 = ints_set(__b6, 55, 170) in
    let __b8 = ints_set(__b7, 56, 170) in
    let __b9 = ints_set(__b8, 57, 170) in
    let __b10 = ints_set(__b9, 58, 170) in
    let __b11 = ints_set(__b10, 59, 170) in
    let __b12 = ints_set(__b11, 60, 170) in
    let __b13 = ints_set(__b12, 61, 170) in
    let __b14 = ints_set(__b13, 62, 5) in
    ints_set(__b14, 63, 36);
fn __load_b_36_c4(s: ints) -> ints =
    let __b0 = ints_set(s, 64, 0) in
    let __b1 = ints_set(__b0, 65, 0) in
    let __b2 = ints_set(__b1, 66, 0) in
    let __b3 = ints_set(__b2, 67, 1) in
    let __b4 = ints_set(__b3, 68, 170) in
    let __b5 = ints_set(__b4, 69, 170) in
    let __b6 = ints_set(__b5, 70, 170) in
    let __b7 = ints_set(__b6, 71, 170) in
    let __b8 = ints_set(__b7, 72, 170) in
    let __b9 = ints_set(__b8, 73, 170) in
    let __b10 = ints_set(__b9, 74, 170) in
    let __b11 = ints_set(__b10, 75, 170) in
    let __b12 = ints_set(__b11, 76, 170) in
    let __b13 = ints_set(__b12, 77, 170) in
    let __b14 = ints_set(__b13, 78, 170) in
    ints_set(__b14, 79, 170);
fn __load_b_36_c5(s: ints) -> ints =
    let __b0 = ints_set(s, 80, 170) in
    let __b1 = ints_set(__b0, 81, 170) in
    let __b2 = ints_set(__b1, 82, 170) in
    let __b3 = ints_set(__b2, 83, 170) in
    let __b4 = ints_set(__b3, 84, 170) in
    let __b5 = ints_set(__b4, 85, 170) in
    let __b6 = ints_set(__b5, 86, 170) in
    let __b7 = ints_set(__b6, 87, 170) in
    let __b8 = ints_set(__b7, 88, 170) in
    let __b9 = ints_set(__b8, 89, 170) in
    let __b10 = ints_set(__b9, 90, 170) in
    let __b11 = ints_set(__b10, 91, 170) in
    let __b12 = ints_set(__b11, 92, 170) in
    let __b13 = ints_set(__b12, 93, 170) in
    let __b14 = ints_set(__b13, 94, 170) in
    ints_set(__b14, 95, 170);
fn __load_b_36_c6(s: ints) -> ints =
    let __b0 = ints_set(s, 96, 170) in
    let __b1 = ints_set(__b0, 97, 170) in
    let __b2 = ints_set(__b1, 98, 170) in
    let __b3 = ints_set(__b2, 99, 170) in
    let __b4 = ints_set(__b3, 100, 1) in
    let __b5 = ints_set(__b4, 101, 2) in
    let __b6 = ints_set(__b5, 102, 0) in
    ints_set(__b6, 103, 0);
fn __load_b_36(s: ints) -> ints =
    let __s0 = __load_b_36_c0(s) in
    let __s1 = __load_b_36_c1(__s0) in
    let __s2 = __load_b_36_c2(__s1) in
    let __s3 = __load_b_36_c3(__s2) in
    let __s4 = __load_b_36_c4(__s3) in
    let __s5 = __load_b_36_c5(__s4) in
    __load_b_36_c6(__s5);
fn __run_t_36(s: ints) -> ints =
    let s1 = __load_b_36(s) in
    let s2 = ints_set(s1, 256, 104) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 36, 0, 23, 2);

// t38_unknown_tlv
fn __load_b_37_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_37_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 7) in
    let __b9 = ints_set(__b8, 25, 6) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 0) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 0) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_37_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 0);
fn __load_b_37(s: ints) -> ints =
    let __s0 = __load_b_37_c0(s) in
    let __s1 = __load_b_37_c1(__s0) in
    __load_b_37_c2(__s1);
fn __run_t_37(s: ints) -> ints =
    let s1 = __load_b_37(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 0) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 37, 0, 24, 2);

// t39_prefix_match_ok
fn __load_b_38_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_38_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 32) in
    let __b9 = ints_set(__b8, 25, 1) in
    let __b10 = ints_set(__b9, 26, 13) in
    let __b11 = ints_set(__b10, 27, 184) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 2) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_38_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 2);
fn __load_b_38(s: ints) -> ints =
    let __s0 = __load_b_38_c0(s) in
    let __s1 = __load_b_38_c1(__s0) in
    __load_b_38_c2(__s1);
fn __run_t_38(s: ints) -> ints =
    let s1 = __load_b_38(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 1) in
    let s6 = ints_set(s5, 260, 32) in
    let s7 = ints_set(s6, 261, 1) in
    let s8 = ints_set(s7, 262, 13) in
    let s9 = ints_set(s8, 263, 184) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 38, 1, 0, 3);

// t40_unicast_ok
fn __load_b_39_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 4) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 1) in
    let __b4 = ints_set(__b3, 4, 1) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 32) in
    let __b9 = ints_set(__b8, 9, 1) in
    let __b10 = ints_set(__b9, 10, 13) in
    let __b11 = ints_set(__b10, 11, 184) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_39_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    let __b7 = ints_set(__b6, 23, 1) in
    let __b8 = ints_set(__b7, 24, 253) in
    let __b9 = ints_set(__b8, 25, 0) in
    let __b10 = ints_set(__b9, 26, 0) in
    let __b11 = ints_set(__b10, 27, 1) in
    let __b12 = ints_set(__b11, 28, 0) in
    let __b13 = ints_set(__b12, 29, 1) in
    let __b14 = ints_set(__b13, 30, 0) in
    ints_set(__b14, 31, 0);
fn __load_b_39_c2(s: ints) -> ints =
    let __b0 = ints_set(s, 32, 0) in
    let __b1 = ints_set(__b0, 33, 0) in
    let __b2 = ints_set(__b1, 34, 0) in
    let __b3 = ints_set(__b2, 35, 0) in
    let __b4 = ints_set(__b3, 36, 0) in
    let __b5 = ints_set(__b4, 37, 0) in
    let __b6 = ints_set(__b5, 38, 0) in
    ints_set(__b6, 39, 16);
fn __load_b_39(s: ints) -> ints =
    let __s0 = __load_b_39_c0(s) in
    let __s1 = __load_b_39_c1(__s0) in
    __load_b_39_c2(__s1);
fn __run_t_39(s: ints) -> ints =
    let s1 = __load_b_39(s) in
    let s2 = ints_set(s1, 256, 40) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 39, 1, 0, 3);

// t41_linklocal_rej
fn __load_b_40_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 254) in
    let __b9 = ints_set(__b8, 9, 128) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_40_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_40(s: ints) -> ints =
    let __s0 = __load_b_40_c0(s) in
    __load_b_40_c1(__s0);
fn __run_t_40(s: ints) -> ints =
    let s1 = __load_b_40(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 40, 0, 14, 3);

// t42_v4mapped_rej
fn __load_b_41_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 0) in
    let __b9 = ints_set(__b8, 9, 0) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_41_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 255) in
    let __b3 = ints_set(__b2, 19, 255) in
    let __b4 = ints_set(__b3, 20, 192) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 2) in
    ints_set(__b6, 23, 1);
fn __load_b_41(s: ints) -> ints =
    let __s0 = __load_b_41_c0(s) in
    __load_b_41_c1(__s0);
fn __run_t_41(s: ints) -> ints =
    let s1 = __load_b_41(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 41, 0, 15, 3);

// t43_prefix_mismatch
fn __load_b_42_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 253) in
    let __b9 = ints_set(__b8, 9, 0) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 2) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 1) in
    let __b14 = ints_set(__b13, 14, 0) in
    ints_set(__b14, 15, 0);
fn __load_b_42_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 32);
fn __load_b_42(s: ints) -> ints =
    let __s0 = __load_b_42_c0(s) in
    __load_b_42_c1(__s0);
fn __run_t_42(s: ints) -> ints =
    let s1 = __load_b_42(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 1) in
    let s6 = ints_set(s5, 260, 253) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 1) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 42, 0, 16, 3);

// t44_zero_locator
fn __load_b_43_c0(s: ints) -> ints =
    let __b0 = ints_set(s, 0, 41) in
    let __b1 = ints_set(__b0, 1, 2) in
    let __b2 = ints_set(__b1, 2, 4) in
    let __b3 = ints_set(__b2, 3, 0) in
    let __b4 = ints_set(__b3, 4, 0) in
    let __b5 = ints_set(__b4, 5, 0) in
    let __b6 = ints_set(__b5, 6, 0) in
    let __b7 = ints_set(__b6, 7, 0) in
    let __b8 = ints_set(__b7, 8, 0) in
    let __b9 = ints_set(__b8, 9, 0) in
    let __b10 = ints_set(__b9, 10, 0) in
    let __b11 = ints_set(__b10, 11, 0) in
    let __b12 = ints_set(__b11, 12, 0) in
    let __b13 = ints_set(__b12, 13, 0) in
    let __b14 = ints_set(__b13, 14, 1) in
    ints_set(__b14, 15, 2);
fn __load_b_43_c1(s: ints) -> ints =
    let __b0 = ints_set(s, 16, 0) in
    let __b1 = ints_set(__b0, 17, 0) in
    let __b2 = ints_set(__b1, 18, 0) in
    let __b3 = ints_set(__b2, 19, 0) in
    let __b4 = ints_set(__b3, 20, 0) in
    let __b5 = ints_set(__b4, 21, 0) in
    let __b6 = ints_set(__b5, 22, 0) in
    ints_set(__b6, 23, 1);
fn __load_b_43(s: ints) -> ints =
    let __s0 = __load_b_43_c0(s) in
    __load_b_43_c1(__s0);
fn __run_t_43(s: ints) -> ints =
    let s1 = __load_b_43(s) in
    let s2 = ints_set(s1, 256, 24) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 258, 1) in
    let s5 = ints_set(s4, 259, 0) in
    let s6 = ints_set(s5, 260, 0) in
    let s7 = ints_set(s6, 261, 0) in
    let s8 = ints_set(s7, 262, 0) in
    let s9 = ints_set(s8, 263, 0) in
    let s10 = ints_set(s9, 264, 1) in
    let s11 = validate_srh_s(s10) in
    __record_result(s11, 43, 0, 16, 3);

fn __batch_0(s: ints) -> ints =
    let __c0 = __run_t_0(s) in
    let __c1 = __run_t_1(__c0) in
    let __c2 = __run_t_2(__c1) in
    let __c3 = __run_t_3(__c2) in
    let __c4 = __run_t_4(__c3) in
    let __c5 = __run_t_5(__c4) in
    let __c6 = __run_t_6(__c5) in
    let __c7 = __run_t_7(__c6) in
    let __c8 = __run_t_8(__c7) in
    let __c9 = __run_t_9(__c8) in
    __run_t_10(__c9);

fn __batch_1(s: ints) -> ints =
    let __c11 = __run_t_11(s) in
    let __c12 = __run_t_12(__c11) in
    let __c13 = __run_t_13(__c12) in
    let __c14 = __run_t_14(__c13) in
    let __c15 = __run_t_15(__c14) in
    let __c16 = __run_t_16(__c15) in
    let __c17 = __run_t_17(__c16) in
    let __c18 = __run_t_18(__c17) in
    let __c19 = __run_t_19(__c18) in
    let __c20 = __run_t_20(__c19) in
    __run_t_21(__c20);

fn __batch_2(s: ints) -> ints =
    let __c22 = __run_t_22(s) in
    let __c23 = __run_t_23(__c22) in
    let __c24 = __run_t_24(__c23) in
    let __c25 = __run_t_25(__c24) in
    let __c26 = __run_t_26(__c25) in
    let __c27 = __run_t_27(__c26) in
    let __c28 = __run_t_28(__c27) in
    let __c29 = __run_t_29(__c28) in
    let __c30 = __run_t_30(__c29) in
    let __c31 = __run_t_31(__c30) in
    __run_t_32(__c31);

fn __batch_3(s: ints) -> ints =
    let __c33 = __run_t_33(s) in
    let __c34 = __run_t_34(__c33) in
    let __c35 = __run_t_35(__c34) in
    let __c36 = __run_t_36(__c35) in
    let __c37 = __run_t_37(__c36) in
    let __c38 = __run_t_38(__c37) in
    let __c39 = __run_t_39(__c38) in
    let __c40 = __run_t_40(__c39) in
    let __c41 = __run_t_41(__c40) in
    let __c42 = __run_t_42(__c41) in
    __run_t_43(__c42);

fn __finalize(s: ints) -> ints =
    let s0 = iterate(__sum_pass_step, 44, ints_set(s, 1026, 0)) in
    let pc = ints_get(s0, 1026, 0) in
    let tc = 44 in
    let srh_ok = ints_get(s0, 1028, 0) in
    let sec_ok = ints_get(s0, 1029, 0) in
    let tlv_ok = ints_get(s0, 1030, 0) in
    let pfx_ok = ints_get(s0, 1031, 0) in
    let all_ok = (pc == tc ? (srh_ok == 1 ? (sec_ok == 1 ? (tlv_ok == 1 ? (pfx_ok == 1 ? 1 : 0) : 0) : 0) : 0) : 0) in
    let s1 = ints_set(s0, 7936, 1397904950) in
    let s2 = ints_set(s1, 7937, all_ok) in
    let s3 = ints_set(s2, 7938, pc) in
    let s4 = ints_set(s3, 7939, tc) in
    let s5 = ints_set(s4, 7940, srh_ok) in
    let s6 = ints_set(s5, 7941, sec_ok) in
    let s7 = ints_set(s6, 7942, tlv_ok) in
    ints_set(s7, 7943, pfx_ok);

fn main(s: ints) -> ints =
    let s1 = ints_set(s, 1026, 0) in
    let s2 = ints_set(s1, 1027, 0) in
    let s3 = ints_set(s2, 1028, 1) in
    let s4 = ints_set(s3, 1029, 1) in
    let s5 = ints_set(s4, 1030, 1) in
    let s6 = ints_set(s5, 1031, 1) in
    let s7 = __batch_0(s6) in
    let s8 = __batch_1(s7) in
    let s9 = __batch_2(s8) in
    let s10 = __batch_3(s9) in
    __finalize(s10);
