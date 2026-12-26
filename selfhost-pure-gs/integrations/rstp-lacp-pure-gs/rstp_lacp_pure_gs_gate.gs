// Standalone Pure-GS Zero-Libc IEEE 802.1D/802.1w STP/RSTP & 802.3ad/802.1AX LACPDU Security Guard Gate
//
// Standards:
//   - IEEE 802.1D / 802.1w STP / RSTP BPDU (Config, TCN, RSTP)
//   - IEEE 802.3ad / 802.1AX LACPDU (exact 110 bytes, Actor/Partner/Collector/Terminator TLVs)
//
// Region ABI: --geo 16384,0,0 --region-result
// Strict linear single-use s:ints (no recursion, iterate only, no bit-31 shifts).
// Does not modify std/, src/selfhost/, selfhost-pure-gs/gen/*.elf,
// lldp-cdp-pure-gs/, or l2-arp-vlan-pure-gs/.
//
// Summary at s[16000..16006]:
//   s[16000] = overall_ok (1 = ALL PASS, 0 = FAIL)
//   s[16001] = checks_passed (42)
//   s[16002] = checks_total (42)
//   s[16003] = first_fail_id (0 = none)
//   s[16004] = stp_rstp_ok (1 = checks 1..21 PASS)
//   s[16005] = lacp_ok (1 = checks 22..42 PASS)
//   s[16006] = magic (1381192753 = 0x52535431 "RST1")
//   s[4096..4137] = per-check PASS(1)/FAIL(0) flags (checks 1..42)
//
// Parser error codes in s[2]:
//   0  = OK
//   1  = BPDU_TRUNCATED
//   2  = BPDU_BAD_PROTOCOL_ID
//   3  = BPDU_BAD_VERSION
//   4  = BPDU_CONFIG_TRUNCATED
//   5  = BPDU_CONFIG_BAD_FLAGS
//   6  = BPDU_TCN_BAD_LEN
//   7  = BPDU_BAD_TYPE
//   8  = BPDU_RSTP_TRUNCATED
//   9  = BPDU_RSTP_UNKNOWN_ROLE
//   10 = BPDU_RSTP_BAD_V1_LEN
//   11 = BPDU_BAD_AGE
//   12 = BPDU_BAD_HELLO_TIME
//   13 = BPDU_BAD_FORWARD_DELAY
//   21 = LACP_BAD_LEN
//   22 = LACP_BAD_SUBTYPE
//   23 = LACP_BAD_VERSION
//   24 = LACP_BAD_ACTOR_TLV
//   25 = LACP_ACTOR_RESERVED_NONZERO
//   26 = LACP_BAD_PARTNER_TLV
//   27 = LACP_PARTNER_RESERVED_NONZERO
//   28 = LACP_BAD_COLLECTOR_TLV
//   29 = LACP_COLLECTOR_RESERVED_NONZERO
//   30 = LACP_BAD_TERMINATOR_TLV
//   31 = LACP_TRAILING_RESERVED_NONZERO
//
// Layout:
//   s[2]        = last parser error code (0 = OK)
//   s[3]        = extracted root_pri / actor_sys_pri
//   s[4]        = extracted bridge_pri / partner_sys_pri
//   s[5]        = extracted message_age / collector_max_delay
//   s[6]        = extracted max_age / actor_port
//   s[7]        = extracted hello_time
//   s[8]        = extracted forward_delay
//   s[9]        = extracted port_role (RSTP) or flags
//   s[50]       = scratch zero-range check flag (0 = all zero, 1 = nonzero found)
//   s[51]       = scratch group pass accumulator
//   s[100..249] = packet buffer (150 bytes max)

// ---- Core linear packet helpers (base 100) ----

fn pget(s:ints, off:int) -> int =
  ints_get(s, 100 + off, 0);

fn pset(s:ints, off:int, v:int) -> ints =
  ints_set(s, 100 + off, v);

fn clr_buf_step(s:ints, i:int) -> ints =
  ints_set(s, 100 + i, 0);

fn clear_buf(s:ints) -> ints =
  iterate(clr_buf_step, 150, s);

fn set_res(s:ints, err:int) -> ints =
  ints_set(s, 2, err);

fn zchk_step(s:ints, i:int, start:int) -> ints =
  ints_get(s, 100 + start + i, 0) != 0 ? ints_set(s, 50, 1) : s;

fn check_zero_range(s:ints, start:int, count:int) -> ints =
  iterate(zchk_step, count, ints_set(s, 50, 0), start);

// ---- IEEE 802.1D / 802.1w STP / RSTP BPDU Verifier ----

fn bpdu_timers_ok(msg_age:int, max_age:int, hello:int, fwd:int) -> int =
  max_age == 0 ? 11 :
  (msg_age >= max_age ? 11 :
  (hello < 256 ? 12 :
  (fwd < 1024 ? 13 : 0)));

fn stp_config_check(s:ints, len:int, flags:int, root_pri:int, br_pri:int, msg_age:int, max_age:int, hello:int, fwd:int) -> ints =
  len < 35 ? set_res(s, 4) :
  (((flags / 2) % 64) != 0 ? set_res(s, 5) :
  let t_err = bpdu_timers_ok(msg_age, max_age, hello, fwd) in
  t_err != 0 ? set_res(s, t_err) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, root_pri), 4, br_pri), 5, msg_age), 6, max_age), 7, hello), 8, fwd), 9, flags));

fn stp_rstp_check(s:ints, len:int, flags:int, v1_len:int, root_pri:int, br_pri:int, msg_age:int, max_age:int, hello:int, fwd:int) -> ints =
  len < 36 ? set_res(s, 8) :
  (((flags / 4) % 4) == 0 ? set_res(s, 9) :
  (v1_len != 0 ? set_res(s, 10) :
  let t_err = bpdu_timers_ok(msg_age, max_age, hello, fwd) in
  t_err != 0 ? set_res(s, t_err) :
  ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, root_pri), 4, br_pri), 5, msg_age), 6, max_age), 7, hello), 8, fwd), 9, (flags / 4) % 4)));

fn verify_bpdu(s:ints, len:int) -> ints =
  let proto = pget(s, 0) * 256 + pget(s, 1) in
  let ver = pget(s, 2) in
  let btype = pget(s, 3) in
  let flags = pget(s, 4) in
  let root_pri = pget(s, 5) * 256 + pget(s, 6) in
  let br_pri = pget(s, 17) * 256 + pget(s, 18) in
  let msg_age = pget(s, 27) * 256 + pget(s, 28) in
  let max_age = pget(s, 29) * 256 + pget(s, 30) in
  let hello = pget(s, 31) * 256 + pget(s, 32) in
  let fwd = pget(s, 33) * 256 + pget(s, 34) in
  let v1_len = pget(s, 35) in
  len < 4 ? set_res(s, 1) :
  (proto != 0 ? set_res(s, 2) :
  (ver == 0 ?
    (btype == 0 ? stp_config_check(s, len, flags, root_pri, br_pri, msg_age, max_age, hello, fwd) :
    (btype == 128 ? (len == 4 ? ints_set(s, 2, 0) : set_res(s, 6)) :
    set_res(s, 7))) :
  (ver == 2 ?
    (btype == 2 ? stp_rstp_check(s, len, flags, v1_len, root_pri, br_pri, msg_age, max_age, hello, fwd) :
    set_res(s, 7)) :
  set_res(s, 3))));

// ---- IEEE 802.3ad / 802.1AX LACPDU Verifier (exact 110 B) ----

fn lacp_after_trail(s:ints, actor_pri:int, partner_pri:int, col_delay:int, actor_port:int) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 31) :
  ints_set(ints_set(ints_set(ints_set(ints_set(s, 2, 0), 3, actor_pri), 4, partner_pri), 5, col_delay), 6, actor_port);

fn lacp_after_col_res(s:ints, actor_pri:int, partner_pri:int, col_delay:int, actor_port:int) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 29) :
  (pget(s, 58) != 0 ? set_res(s, 30) :
  (pget(s, 59) != 0 ? set_res(s, 30) :
  lacp_after_trail(check_zero_range(s, 60, 50), actor_pri, partner_pri, col_delay, actor_port)));

fn lacp_after_partner_res(s:ints, actor_pri:int, partner_pri:int, col_delay:int, actor_port:int) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 27) :
  (pget(s, 42) != 3 ? set_res(s, 28) :
  (pget(s, 43) != 16 ? set_res(s, 28) :
  lacp_after_col_res(check_zero_range(s, 46, 12), actor_pri, partner_pri, col_delay, actor_port)));

fn lacp_after_actor_res(s:ints, actor_pri:int, partner_pri:int, col_delay:int, actor_port:int) -> ints =
  ints_get(s, 50, 0) != 0 ? set_res(s, 25) :
  (pget(s, 22) != 2 ? set_res(s, 26) :
  (pget(s, 23) != 20 ? set_res(s, 26) :
  lacp_after_partner_res(check_zero_range(s, 39, 3), actor_pri, partner_pri, col_delay, actor_port)));

fn verify_lacp(s:ints, len:int) -> ints =
  let actor_pri = pget(s, 4) * 256 + pget(s, 5) in
  let actor_port = pget(s, 16) * 256 + pget(s, 17) in
  let partner_pri = pget(s, 24) * 256 + pget(s, 25) in
  let col_delay = pget(s, 44) * 256 + pget(s, 45) in
  len != 110 ? set_res(s, 21) :
  (pget(s, 0) != 1 ? set_res(s, 22) :
  (pget(s, 1) != 1 ? set_res(s, 23) :
  (pget(s, 2) != 1 ? set_res(s, 24) :
  (pget(s, 3) != 20 ? set_res(s, 24) :
  lacp_after_actor_res(check_zero_range(s, 19, 3), actor_pri, partner_pri, col_delay, actor_port)))));

// ---- Packet builders for deterministic self-tests ----

fn build_valid_stp_config(s:ints) -> ints =
  pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, 0), 1, 0), 2, 0), 3, 0), 4, 0),
    5, 128), 6, 0), 17, 128), 18, 0),
    27, 1), 29, 20), 31, 2), 33, 15), 34, 0);

fn build_valid_rstp(s:ints) -> ints =
  pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, 0), 1, 0), 2, 2), 3, 2), 4, 12),
    5, 128), 6, 0), 17, 128), 18, 0),
    27, 1), 29, 20), 31, 2), 33, 15), 35, 0);

fn build_valid_tcn(s:ints) -> ints =
  pset(pset(pset(pset(clear_buf(s), 0, 0), 1, 0), 2, 0), 3, 128);

fn build_valid_lacp(s:ints) -> ints =
  pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(pset(
    clear_buf(s),
    0, 1), 1, 1),
    2, 1), 3, 20), 4, 128), 15, 128), 17, 1), 18, 63),
    22, 2), 23, 20), 24, 128), 35, 128), 37, 2), 38, 63),
    42, 3), 43, 16);

// ---- Test recording helpers (strict single-use s:ints) ----

fn rec_check(s:ints, id:int, expected_err:int) -> ints =
  let ok = ints_get(s, 2, 0) == expected_err ? 1 : 0 in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

fn rec_slot_eq(s:ints, id:int, slot:int, expected:int) -> ints =
  let ok = (ints_get(s, 2, 0) == 0 ? (ints_get(s, slot, 0) == expected ? 1 : 0) : 0) in
  let prev_pass = ints_get(s, 16001, 0) in
  let prev_first = ints_get(s, 16003, 0) in
  let new_first = ok == 1 ? prev_first : (prev_first == 0 ? id : prev_first) in
  ints_set(ints_set(ints_set(s, 4095 + id, ok), 16001, prev_pass + ok), 16003, new_first);

// ---- Checks 1..21: IEEE 802.1D / 802.1w STP / RSTP BPDU ----

fn run_stp_checks_1(s:ints) -> ints =
  let s1 = rec_check(verify_bpdu(build_valid_stp_config(s), 35), 1, 0) in
  let s2 = rec_check(verify_bpdu(pset(build_valid_stp_config(s1), 4, 129), 35), 2, 0) in
  let s3 = rec_check(verify_bpdu(build_valid_stp_config(s2), 42), 3, 0) in
  let s4 = rec_check(verify_bpdu(build_valid_tcn(s3), 4), 4, 0) in
  let s5 = rec_check(verify_bpdu(build_valid_rstp(s4), 36), 5, 0) in
  let s6 = rec_check(verify_bpdu(pset(build_valid_rstp(s5), 4, 8), 36), 6, 0) in
  rec_check(verify_bpdu(pset(build_valid_rstp(s6), 4, 4), 36), 7, 0);

fn run_stp_checks_2(s:ints) -> ints =
  let s1 = rec_check(verify_bpdu(build_valid_rstp(s), 40), 8, 0) in
  let s2 = rec_check(verify_bpdu(build_valid_stp_config(s1), 3), 9, 1) in
  let s3 = rec_check(verify_bpdu(pset(build_valid_stp_config(s2), 1, 1), 35), 10, 2) in
  let s4 = rec_check(verify_bpdu(pset(build_valid_stp_config(s3), 2, 1), 35), 11, 3) in
  let s5 = rec_check(verify_bpdu(pset(build_valid_stp_config(s4), 2, 3), 35), 12, 3) in
  let s6 = rec_check(verify_bpdu(build_valid_stp_config(s5), 34), 13, 4) in
  rec_check(verify_bpdu(pset(build_valid_stp_config(s6), 4, 2), 35), 14, 5);

fn run_stp_checks_3(s:ints) -> ints =
  let s1 = rec_check(verify_bpdu(build_valid_tcn(s), 5), 15, 6) in
  let s2 = rec_check(verify_bpdu(pset(build_valid_stp_config(s1), 3, 2), 35), 16, 7) in
  let s3 = rec_check(verify_bpdu(build_valid_rstp(s2), 35), 17, 8) in
  let s4 = rec_check(verify_bpdu(pset(build_valid_rstp(s3), 4, 1), 36), 18, 9) in
  let s5 = rec_check(verify_bpdu(pset(build_valid_rstp(s4), 35, 1), 36), 19, 10) in
  let s6 = rec_check(verify_bpdu(pset(build_valid_stp_config(s5), 27, 20), 35), 20, 11) in
  rec_check(verify_bpdu(pset(pset(build_valid_stp_config(s6), 33, 3), 34, 255), 35), 21, 13);

// ---- Checks 22..42: IEEE 802.3ad / 802.1AX LACPDU ----

fn run_lacp_checks_1(s:ints) -> ints =
  let s1 = rec_check(verify_lacp(build_valid_lacp(s), 110), 22, 0) in
  let s2 = rec_check(verify_lacp(pset(pset(build_valid_lacp(s1), 44, 255), 45, 255), 110), 23, 0) in
  let s3 = rec_slot_eq(verify_lacp(pset(pset(build_valid_lacp(s2), 16, 4), 17, 0), 110), 24, 6, 1024) in
  let s4 = rec_slot_eq(verify_lacp(pset(build_valid_lacp(s3), 4, 16), 110), 25, 3, 4096) in
  let s5 = rec_check(verify_lacp(build_valid_lacp(s4), 109), 26, 21) in
  let s6 = rec_check(verify_lacp(build_valid_lacp(s5), 111), 27, 21) in
  rec_check(verify_lacp(pset(build_valid_lacp(s6), 0, 2), 110), 28, 22);

fn run_lacp_checks_2(s:ints) -> ints =
  let s1 = rec_check(verify_lacp(pset(build_valid_lacp(s), 1, 2), 110), 29, 23) in
  let s2 = rec_check(verify_lacp(pset(build_valid_lacp(s1), 2, 2), 110), 30, 24) in
  let s3 = rec_check(verify_lacp(pset(build_valid_lacp(s2), 3, 19), 110), 31, 24) in
  let s4 = rec_check(verify_lacp(pset(build_valid_lacp(s3), 19, 1), 110), 32, 25) in
  let s5 = rec_check(verify_lacp(pset(build_valid_lacp(s4), 21, 1), 110), 33, 25) in
  let s6 = rec_check(verify_lacp(pset(build_valid_lacp(s5), 22, 1), 110), 34, 26) in
  rec_check(verify_lacp(pset(build_valid_lacp(s6), 23, 21), 110), 35, 26);

fn run_lacp_checks_3(s:ints) -> ints =
  let s1 = rec_check(verify_lacp(pset(build_valid_lacp(s), 40, 1), 110), 36, 27) in
  let s2 = rec_check(verify_lacp(pset(build_valid_lacp(s1), 42, 4), 110), 37, 28) in
  let s3 = rec_check(verify_lacp(pset(build_valid_lacp(s2), 43, 15), 110), 38, 28) in
  let s4 = rec_check(verify_lacp(pset(build_valid_lacp(s3), 46, 1), 110), 39, 29) in
  let s5 = rec_check(verify_lacp(pset(build_valid_lacp(s4), 57, 1), 110), 40, 29) in
  let s6 = rec_check(verify_lacp(pset(build_valid_lacp(s5), 58, 1), 110), 41, 30) in
  rec_check(verify_lacp(pset(build_valid_lacp(s6), 109, 1), 110), 42, 31);

// ---- Summary finalizer ----

fn sum_group(s:ints, i:int, base:int) -> ints =
  ints_set(s, 51, ints_get(s, 51, 0) + ints_get(s, base + i, 0));

fn finalize_after_lacp(s:ints, stp_ok:int) -> ints =
  let lacp_ok = ints_get(s, 51, 0) == 21 ? 1 : 0 in
  let passed = ints_get(s, 16001, 0) in
  let overall = passed == 42 ? 1 : 0 in
  ints_set(ints_set(ints_set(ints_set(ints_set(
    s,
    16000, overall),
    16002, 42),
    16004, stp_ok),
    16005, lacp_ok),
    16006, 1381192753);

fn finalize_after_stp(s:ints) -> ints =
  let stp_ok = ints_get(s, 51, 0) == 21 ? 1 : 0 in
  finalize_after_lacp(iterate(sum_group, 21, ints_set(s, 51, 0), 4117), stp_ok);

fn finalize(s:ints) -> ints =
  finalize_after_stp(iterate(sum_group, 21, ints_set(s, 51, 0), 4096));

fn main(s:ints) -> ints =
  finalize(
    run_lacp_checks_3(
      run_lacp_checks_2(
        run_lacp_checks_1(
          run_stp_checks_3(
            run_stp_checks_2(
              run_stp_checks_1(
                ints_set(ints_set(ints_set(s, 16001, 0), 16002, 42), 16003, 0)
              )
            )
          )
        )
      )
    )
  );
