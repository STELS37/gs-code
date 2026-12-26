// j1939_pg_pure_gs_gate.gs
// Autonomous deterministic Pure-GS zero-libc SAE J1939 29-bit ID, PGN & TP.CM/TP.DT guard.
// Strict linear s:ints, zero recursion, zero nested iterate, zero bit-31 signed shifts.

// Memory map:
//   0..3     : 29-bit CAN ID bytes (b3=MSB, b2, b1, b0=LSB)
//   4..11    : 8-byte CAN data payload
//   256      : dlc
//   257      : strict_edp (1 = reject EDP==1)
//   260      : tp_total_pkts_ctx (0 = unset/255, 1..255 = session bound)
//   261      : tp_expected_seq_ctx (0 = unchecked, 1..255 = strict monotonicity)
//   1000     : verdict (1=ACCEPT, 0=REJECT)
//   1001     : err_code (0=OK)
//   1002     : priority
//   1003     : edp
//   1004     : dp
//   1005     : pf
//   1006     : ps
//   1007     : sa
//   1008     : da (ps for PDU1, 255 for PDU2)
//   1009     : pgn (18-bit)
//   1010     : next_expected_seq (for TP.DT)
//   1026     : pass_count
//   1028..1030: group ok flags (id_pgn, tp_cm, tp_dt_extra)
//   7936..7943: summary (magic, overall_ok, pass, total, id_pgn_ok, tp_cm_ok, tp_dt_ok, reserved=1)
//   7944..7987: per-test pass flags (44 tests)

fn fail_s(s: ints, code: int) -> ints =
    let s1 = ints_set(s, 1000, 0) in
    ints_set(s1, 1001, code);

fn __validate_tp_size_pkts(s: ints, size: int, pkts: int) -> ints =
    let bad_sz = (size < 9 ? 1 : (size > 1785 ? 1 : 0)) in
    let exp_pkts = (size + 6) / 7 in
    bad_sz == 1 ? fail_s(s, 11) : (pkts != exp_pkts ? fail_s(s, 12) : s);

fn __validate_tp_pgn_field(s: ints) -> ints =
    let d7 = ints_get(s, 11, 0) in
    (d7 & 252) != 0 ? fail_s(s, 14) : s;

fn __validate_tp_rts(s: ints) -> ints =
    let size = ints_get(s, 5, 0) + ints_get(s, 6, 0) * 256 in
    let pkts = ints_get(s, 7, 0) in
    let maxp = ints_get(s, 8, 0) in
    let s1 = __validate_tp_size_pkts(s, size, pkts) in
    let ok1 = ints_get(s1, 1000, 0) in
    ok1 == 0 ? s1 : (maxp == 0 ? fail_s(s1, 13) : __validate_tp_pgn_field(s1));

fn __validate_tp_cts(s: ints) -> ints =
    let num_pkts = ints_get(s, 5, 0) in
    let next_seq = ints_get(s, 6, 0) in
    let bad_seq = (num_pkts > 0 ? (next_seq == 0 ? 1 : 0) : 0) in
    bad_seq == 1 ? fail_s(s, 21) : __validate_tp_pgn_field(s);

fn __validate_tp_eoma(s: ints) -> ints =
    let size = ints_get(s, 5, 0) + ints_get(s, 6, 0) * 256 in
    let pkts = ints_get(s, 7, 0) in
    let s1 = __validate_tp_size_pkts(s, size, pkts) in
    let ok1 = ints_get(s1, 1000, 0) in
    ok1 == 0 ? s1 : __validate_tp_pgn_field(s1);

fn __validate_tp_bam(s: ints, da: int) -> ints =
    let size = ints_get(s, 5, 0) + ints_get(s, 6, 0) * 256 in
    let pkts = ints_get(s, 7, 0) in
    da != 255 ? fail_s(s, 15) : __validate_tp_eoma(s);

fn __validate_tp_abort(s: ints) -> ints =
    let reason = ints_get(s, 5, 0) in
    reason == 0 ? fail_s(s, 16) : __validate_tp_pgn_field(s);

fn __validate_tp_cm(s: ints, da: int) -> ints =
    let dlc = ints_get(s, 256, 0) in
    let ctrl = ints_get(s, 4, 0) in
    dlc != 8 ? fail_s(s, 4) :
    (ctrl == 16 ? __validate_tp_rts(s) :
    (ctrl == 17 ? __validate_tp_cts(s) :
    (ctrl == 19 ? __validate_tp_eoma(s) :
    (ctrl == 32 ? __validate_tp_bam(s, da) :
    (ctrl == 255 ? __validate_tp_abort(s) : fail_s(s, 10))))));

fn __validate_tp_dt(s: ints) -> ints =
    let dlc = ints_get(s, 256, 0) in
    let seq = ints_get(s, 4, 0) in
    let max_ctx = ints_get(s, 260, 0) in
    let max_p = max_ctx > 0 ? max_ctx : 255 in
    let exp_seq = ints_get(s, 261, 0) in
    let bad_seq = (seq == 0 ? 1 : (seq > max_p ? 1 : 0)) in
    let bad_ord = (exp_seq > 0 ? (seq != exp_seq ? 1 : 0) : 0) in
    dlc != 8 ? fail_s(s, 4) :
    (bad_seq == 1 ? fail_s(s, 21) :
    (bad_ord == 1 ? fail_s(s, 22) : ints_set(s, 1010, seq + 1)));

fn __validate_pgn_payload(s: ints, pgn: int, da: int) -> ints =
    pgn == 60416 ? __validate_tp_cm(s, da) :
    (pgn == 60160 ? __validate_tp_dt(s) : s);

fn __decode_fields(s: ints, b3: int, b2: int, b1: int, b0: int) -> ints =
    let prio = (b3 >> 2) & 7 in
    let edp = (b3 >> 1) & 1 in
    let dp = b3 & 1 in
    let pf = b2 in
    let ps = b1 in
    let sa = b0 in
    let is_pdu1 = pf < 240 ? 1 : 0 in
    let da = is_pdu1 == 1 ? ps : 255 in
    let pgn = (edp * 131072) + (dp * 65536) + (pf * 256) + (is_pdu1 == 1 ? 0 : ps) in
    let strict_edp = ints_get(s, 257, 0) in
    let s1 = ints_set(s, 1002, prio) in
    let s2 = ints_set(s1, 1003, edp) in
    let s3 = ints_set(s2, 1004, dp) in
    let s4 = ints_set(s3, 1005, pf) in
    let s5 = ints_set(s4, 1006, ps) in
    let s6 = ints_set(s5, 1007, sa) in
    let s7 = ints_set(s6, 1008, da) in
    let s8 = ints_set(s7, 1009, pgn) in
    (strict_edp == 1 ? (edp == 1 ? 1 : 0) : 0) == 1 ? fail_s(s8, 2) :
    (sa == 255 ? fail_s(s8, 3) : __validate_pgn_payload(s8, pgn, da));

fn validate_j1939_s(s: ints) -> ints =
    let s0 = ints_set(ints_set(s, 1000, 1), 1001, 0) in
    let s1 = ints_set(s0, 1010, 0) in
    let b3 = ints_get(s1, 0, 0) in
    let b2 = ints_get(s1, 1, 0) in
    let b1 = ints_get(s1, 2, 0) in
    let b0 = ints_get(s1, 3, 0) in
    (b3 & 224) != 0 ? fail_s(s1, 1) : __decode_fields(s1, b3, b2, b1, b0);

fn __record_result(s: ints, slot: int, exp_v: int, exp_e: int, exp_pgn: int, grp: int) -> ints =
    let got_v = ints_get(s, 1000, 0) in
    let got_e = ints_get(s, 1001, 0) in
    let got_pgn = ints_get(s, 1009, 0) in
    let pgn_ok = (exp_pgn < 0 ? 1 : (got_pgn == exp_pgn ? 1 : 0)) in
    let ok = (got_v == exp_v ? (got_e == exp_e ? (pgn_ok == 1 ? 1 : 0) : 0) : 0) in
    let s1 = ints_set(s, 7944 + slot, ok) in
    let gslot = grp == 0 ? 1028 : (grp == 1 ? 1029 : 1030) in
    let gcur = ints_get(s1, gslot, 0) in
    ints_set(s1, gslot, ok == 1 ? gcur : 0);

fn __sum_pass_step(s: ints, k: int) -> ints =
    ints_get(s, 7944 + k, 0) == 1 ? ints_set(s, 1026, ints_get(s, 1026, 0) + 1) : s;

// t01_pdu1_ea00
fn __load_f_0(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 234) in
    let __v2 = ints_set(__v1, 2, 255) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 238) in
    let __v5 = ints_set(__v4, 5, 254) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_0(s: ints) -> ints =
    let s1 = __load_f_0(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 0, 1, 0, 59904, 0);

// t02_pdu1_ec00
fn __load_f_1(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 12) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_1(s: ints) -> ints =
    let s1 = __load_f_1(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 1, 1, 0, 60416, 0);

// t03_pdu2_feef
fn __load_f_2(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 254) in
    let __v2 = ints_set(__v1, 2, 239) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 17) in
    let __v5 = ints_set(__v4, 5, 34) in
    let __v6 = ints_set(__v5, 6, 51) in
    let __v7 = ints_set(__v6, 7, 68) in
    let __v8 = ints_set(__v7, 8, 85) in
    let __v9 = ints_set(__v8, 9, 102) in
    let __v10 = ints_set(__v9, 10, 119) in
    ints_set(__v10, 11, 136);
fn __run_t_2(s: ints) -> ints =
    let s1 = __load_f_2(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 2, 1, 0, 65263, 0);

// t04_pdu2_dp1
fn __load_f_3(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 25) in
    let __v1 = ints_set(__v0, 1, 240) in
    let __v2 = ints_set(__v1, 2, 4) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_3(s: ints) -> ints =
    let s1 = __load_f_3(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 3, 1, 0, 126980, 0);

// t05_edp1_nonstrict
fn __load_f_4(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 26) in
    let __v1 = ints_set(__v0, 1, 0) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_4(s: ints) -> ints =
    let s1 = __load_f_4(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 0) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 4, 1, 0, 131072, 0);

// t06_max_29b_ok
fn __load_f_5(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 29) in
    let __v1 = ints_set(__v0, 1, 254) in
    let __v2 = ints_set(__v1, 2, 254) in
    let __v3 = ints_set(__v2, 3, 225) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_5(s: ints) -> ints =
    let s1 = __load_f_5(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 5, 1, 0, 130814, 0);

// t07_id_over_20000000
fn __load_f_6(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 32) in
    let __v1 = ints_set(__v0, 1, 0) in
    let __v2 = ints_set(__v1, 2, 0) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_6(s: ints) -> ints =
    let s1 = __load_f_6(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 6, 0, 1, -1, 0);

// t08_id_bit31_80000000
fn __load_f_7(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 128) in
    let __v1 = ints_set(__v0, 1, 0) in
    let __v2 = ints_set(__v1, 2, 0) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_7(s: ints) -> ints =
    let s1 = __load_f_7(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 7, 0, 1, -1, 0);

// t09_id_ffffffff
fn __load_f_8(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 255) in
    let __v1 = ints_set(__v0, 1, 255) in
    let __v2 = ints_set(__v1, 2, 255) in
    let __v3 = ints_set(__v2, 3, 255) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_8(s: ints) -> ints =
    let s1 = __load_f_8(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 8, 0, 1, -1, 0);

// t10_edp1_strict
fn __load_f_9(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 26) in
    let __v1 = ints_set(__v0, 1, 0) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_9(s: ints) -> ints =
    let s1 = __load_f_9(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 9, 0, 2, -1, 0);

// t11_edp1_dp1_strict
fn __load_f_10(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 27) in
    let __v1 = ints_set(__v0, 1, 0) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_10(s: ints) -> ints =
    let s1 = __load_f_10(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 10, 0, 2, -1, 0);

// t12_sa_null_data
fn __load_f_11(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 254) in
    let __v2 = ints_set(__v1, 2, 239) in
    let __v3 = ints_set(__v2, 3, 255) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_11(s: ints) -> ints =
    let s1 = __load_f_11(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 11, 0, 3, -1, 0);

// t13_sa_null_tpcm
fn __load_f_12(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 255) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_12(s: ints) -> ints =
    let s1 = __load_f_12(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 12, 0, 3, -1, 0);

// t14_sa_null_tpdt
fn __load_f_13(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 255) in
    let __v4 = ints_set(__v3, 4, 1) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 0) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_13(s: ints) -> ints =
    let s1 = __load_f_13(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 1) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 13, 0, 3, -1, 0);

// t15_rts_min9
fn __load_f_14(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_14(s: ints) -> ints =
    let s1 = __load_f_14(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 14, 1, 0, 60416, 1);

// t16_rts_max1785
fn __load_f_15(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 249) in
    let __v6 = ints_set(__v5, 6, 6) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_15(s: ints) -> ints =
    let s1 = __load_f_15(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 15, 1, 0, 60416, 1);

// t17_cts_ok
fn __load_f_16(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 17) in
    let __v5 = ints_set(__v4, 5, 2) in
    let __v6 = ints_set(__v5, 6, 1) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_16(s: ints) -> ints =
    let s1 = __load_f_16(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 16, 1, 0, 60416, 1);

// t18_cts_pause
fn __load_f_17(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 17) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_17(s: ints) -> ints =
    let s1 = __load_f_17(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 17, 1, 0, 60416, 1);

// t19_eoma_ok
fn __load_f_18(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 19) in
    let __v5 = ints_set(__v4, 5, 20) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_18(s: ints) -> ints =
    let s1 = __load_f_18(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 18, 1, 0, 60416, 1);

// t20_bam_ok
fn __load_f_19(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 255) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 32) in
    let __v5 = ints_set(__v4, 5, 14) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 202) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_19(s: ints) -> ints =
    let s1 = __load_f_19(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 19, 1, 0, 60416, 1);

// t21_abort_ok
fn __load_f_20(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 255) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 255) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_20(s: ints) -> ints =
    let s1 = __load_f_20(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 20, 1, 0, 60416, 1);

// t22_tpcm_dlc7
fn __load_f_21(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_21(s: ints) -> ints =
    let s1 = __load_f_21(s) in
    let s2 = ints_set(s1, 256, 7) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 21, 0, 4, -1, 1);

// t23_tpcm_dlc9
fn __load_f_22(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_22(s: ints) -> ints =
    let s1 = __load_f_22(s) in
    let s2 = ints_set(s1, 256, 9) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 22, 0, 4, -1, 1);

// t24_ctrl_0
fn __load_f_23(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_23(s: ints) -> ints =
    let s1 = __load_f_23(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 23, 0, 10, -1, 1);

// t25_ctrl_18
fn __load_f_24(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 18) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_24(s: ints) -> ints =
    let s1 = __load_f_24(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 24, 0, 10, -1, 1);

// t26_ctrl_33
fn __load_f_25(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 33) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_25(s: ints) -> ints =
    let s1 = __load_f_25(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 25, 0, 10, -1, 1);

// t27_rts_size8
fn __load_f_26(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 8) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_26(s: ints) -> ints =
    let s1 = __load_f_26(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 26, 0, 11, -1, 1);

// t28_rts_size1786
fn __load_f_27(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 250) in
    let __v6 = ints_set(__v5, 6, 6) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_27(s: ints) -> ints =
    let s1 = __load_f_27(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 27, 0, 11, -1, 1);

// t29_rts_pkt_mismatch
fn __load_f_28(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 15) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_28(s: ints) -> ints =
    let s1 = __load_f_28(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 28, 0, 12, -1, 1);

// t30_rts_pkt_zero
fn __load_f_29(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 14) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 0) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_29(s: ints) -> ints =
    let s1 = __load_f_29(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 29, 0, 12, -1, 1);

// t31_rts_maxpkt_zero
fn __load_f_30(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 14) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 0) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_30(s: ints) -> ints =
    let s1 = __load_f_30(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 30, 0, 13, -1, 1);

// t32_bam_not_bcast
fn __load_f_31(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 0) in
    let __v4 = ints_set(__v3, 4, 32) in
    let __v5 = ints_set(__v4, 5, 14) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 202) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_31(s: ints) -> ints =
    let s1 = __load_f_31(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 31, 0, 15, -1, 1);

// t33_eoma_size2000
fn __load_f_32(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 19) in
    let __v5 = ints_set(__v4, 5, 208) in
    let __v6 = ints_set(__v5, 6, 7) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_32(s: ints) -> ints =
    let s1 = __load_f_32(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 32, 0, 11, -1, 2);

// t34_eoma_pkt_mismatch
fn __load_f_33(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 19) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 1) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_33(s: ints) -> ints =
    let s1 = __load_f_33(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 33, 0, 12, -1, 2);

// t35_rts_bad_pgn_bits
fn __load_f_34(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 16) in
    let __v5 = ints_set(__v4, 5, 9) in
    let __v6 = ints_set(__v5, 6, 0) in
    let __v7 = ints_set(__v6, 7, 2) in
    let __v8 = ints_set(__v7, 8, 2) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 4);
fn __run_t_34(s: ints) -> ints =
    let s1 = __load_f_34(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 34, 0, 14, -1, 2);

// t36_abort_reason_0
fn __load_f_35(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 236) in
    let __v2 = ints_set(__v1, 2, 1) in
    let __v3 = ints_set(__v2, 3, 16) in
    let __v4 = ints_set(__v3, 4, 255) in
    let __v5 = ints_set(__v4, 5, 0) in
    let __v6 = ints_set(__v5, 6, 255) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 239) in
    let __v10 = ints_set(__v9, 10, 254) in
    ints_set(__v10, 11, 0);
fn __run_t_35(s: ints) -> ints =
    let s1 = __load_f_35(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 0) in
    let s5 = ints_set(s4, 261, 0) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 35, 0, 16, -1, 2);

// t37_dt_seq1_ok
fn __load_f_36(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 1) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 6) in
    ints_set(__v10, 11, 7);
fn __run_t_36(s: ints) -> ints =
    let s1 = __load_f_36(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 1) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 36, 1, 0, 60160, 2);

// t38_dt_seq2_ok
fn __load_f_37(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 2) in
    let __v5 = ints_set(__v4, 5, 8) in
    let __v6 = ints_set(__v5, 6, 9) in
    let __v7 = ints_set(__v6, 7, 10) in
    let __v8 = ints_set(__v7, 8, 11) in
    let __v9 = ints_set(__v8, 9, 12) in
    let __v10 = ints_set(__v9, 10, 13) in
    ints_set(__v10, 11, 14);
fn __run_t_37(s: ints) -> ints =
    let s1 = __load_f_37(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 2) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 37, 1, 0, 60160, 2);

// t39_dt_seq3_ok
fn __load_f_38(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 3) in
    let __v5 = ints_set(__v4, 5, 15) in
    let __v6 = ints_set(__v5, 6, 16) in
    let __v7 = ints_set(__v6, 7, 255) in
    let __v8 = ints_set(__v7, 8, 255) in
    let __v9 = ints_set(__v8, 9, 255) in
    let __v10 = ints_set(__v9, 10, 255) in
    ints_set(__v10, 11, 255);
fn __run_t_38(s: ints) -> ints =
    let s1 = __load_f_38(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 3) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 38, 1, 0, 60160, 2);

// t40_dt_dlc6
fn __load_f_39(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 1) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 0) in
    ints_set(__v10, 11, 0);
fn __run_t_39(s: ints) -> ints =
    let s1 = __load_f_39(s) in
    let s2 = ints_set(s1, 256, 6) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 1) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 39, 0, 4, -1, 2);

// t41_dt_seq0
fn __load_f_40(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 0) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 6) in
    ints_set(__v10, 11, 7);
fn __run_t_40(s: ints) -> ints =
    let s1 = __load_f_40(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 1) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 40, 0, 21, -1, 2);

// t42_dt_seq4_over
fn __load_f_41(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 4) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 6) in
    ints_set(__v10, 11, 7);
fn __run_t_41(s: ints) -> ints =
    let s1 = __load_f_41(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 4) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 41, 0, 21, -1, 2);

// t43_dt_ooo_3_exp2
fn __load_f_42(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 3) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 6) in
    ints_set(__v10, 11, 7);
fn __run_t_42(s: ints) -> ints =
    let s1 = __load_f_42(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 2) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 42, 0, 22, -1, 2);

// t44_dt_dup_1_exp2
fn __load_f_43(s: ints) -> ints =
    let __v0 = ints_set(s, 0, 24) in
    let __v1 = ints_set(__v0, 1, 235) in
    let __v2 = ints_set(__v1, 2, 16) in
    let __v3 = ints_set(__v2, 3, 1) in
    let __v4 = ints_set(__v3, 4, 1) in
    let __v5 = ints_set(__v4, 5, 1) in
    let __v6 = ints_set(__v5, 6, 2) in
    let __v7 = ints_set(__v6, 7, 3) in
    let __v8 = ints_set(__v7, 8, 4) in
    let __v9 = ints_set(__v8, 9, 5) in
    let __v10 = ints_set(__v9, 10, 6) in
    ints_set(__v10, 11, 7);
fn __run_t_43(s: ints) -> ints =
    let s1 = __load_f_43(s) in
    let s2 = ints_set(s1, 256, 8) in
    let s3 = ints_set(s2, 257, 1) in
    let s4 = ints_set(s3, 260, 3) in
    let s5 = ints_set(s4, 261, 2) in
    let s6 = validate_j1939_s(s5) in
    __record_result(s6, 43, 0, 22, -1, 2);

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
    let id_ok = ints_get(s0, 1028, 0) in
    let cm_ok = ints_get(s0, 1029, 0) in
    let dt_ok = ints_get(s0, 1030, 0) in
    let all_ok = (pc == tc ? (id_ok == 1 ? (cm_ok == 1 ? (dt_ok == 1 ? 1 : 0) : 0) : 0) : 0) in
    let s1 = ints_set(s0, 7936, 1244739909) in
    let s2 = ints_set(s1, 7937, all_ok) in
    let s3 = ints_set(s2, 7938, pc) in
    let s4 = ints_set(s3, 7939, tc) in
    let s5 = ints_set(s4, 7940, id_ok) in
    let s6 = ints_set(s5, 7941, cm_ok) in
    let s7 = ints_set(s6, 7942, dt_ok) in
    ints_set(s7, 7943, 1);

fn main(s: ints) -> ints =
    let s1 = ints_set(s, 1026, 0) in
    let s2 = ints_set(s1, 1028, 1) in
    let s3 = ints_set(s2, 1029, 1) in
    let s4 = ints_set(s3, 1030, 1) in
    let s5 = __batch_0(s4) in
    let s6 = __batch_1(s5) in
    let s7 = __batch_2(s6) in
    let s8 = __batch_3(s7) in
    __finalize(s8);
