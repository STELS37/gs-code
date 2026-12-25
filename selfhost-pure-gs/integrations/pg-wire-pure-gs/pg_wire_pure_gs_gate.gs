// Standalone Pure-GS PG v3 Wire + RFC 5802/7677 SCRAM-SHA-256 Selftest Gate
// Zero libc, deterministic, fail-closed, compiled via gs_driver_p3.elf --det-compile.
// All `ints`-returning `let` bindings are strictly single-use (parameter-passing
// after mutation) to stay O(1) linear under gs_driver_p3.elf.
// Region ABI: --regions 1 --scalars 0 --geo 8192,0,0 --region-result
// Output summary at s[7936..7943]:
//   s[7936] = ok (1 = ALL PASS, 0 = FAIL)
//   s[7937] = checks_passed
//   s[7938] = checks_total (24)
//   s[7939] = first_fail_id (0 = none)
//   s[7940] = rfc7677_client_final_match (1/0)
//   s[7941] = rfc7677_server_final_match (1/0)
//   s[7942] = pg_wire_checks_ok (1/0)
//   s[7943] = neg_failclosed_ok (1/0)
import std/binary
import std/sha256
import std/hmac
import std/pbkdf2
import std/base64
import "./pg_wire_proto.gs"
import "./pg_wire_scram.gs"

fn g_rec(s:ints, id:int, cond:int) -> ints =
  let tot = ints_get(s, 7938, 0) + 1 in
  let pas = ints_get(s, 7937, 0) + cond in
  let ff  = ints_get(s, 7939, 0) in
  let nff = (cond == 1 || ff != 0) ? ff : id in
  ints_set(ints_set(ints_set(s, 7938, tot), 7937, pas), 7939, nff);

fn g_w(s:ints, o:int, v:int) -> ints = ints_set(s, o, v);

// ---- RFC 7677 Section 3 test vectors ----
fn g_write_user(s:ints) -> ints =
  g_w(g_w(g_w(g_w(s, 4096, 117), 4097, 115), 4098, 101), 4099, 114);

fn g_write_pw(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(s, 2048, 112), 2049, 101), 2050, 110), 2051, 99), 2052, 105), 2053, 108);

fn g_write_cnonce(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
      4112, 114), 4113, 79), 4114, 112), 4115, 114), 4116, 78),
      4117, 71), 4118, 102), 4119, 119), 4120, 69), 4121, 98),
    4122, 101), 4123, 82), 4124, 87), 4125, 103), 4126, 98),
    4127, 78), 4128, 69), 4129, 107), 4130, 113), 4131, 79);

fn g_write_exp_cf(s:ints) -> ints =
  pg_copy_bytes(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
      4400, 110), 4401, 44), 4402, 44), 4403, 110), 4404, 61),
      4405, 117), 4406, 115), 4407, 101), 4408, 114), 4409, 44),
      4410, 114), 4411, 61),
    4112, 4412, 20);

fn g_write_sf(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
      g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
        g_w(g_w(g_w(
          g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
            g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
              g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
                pg_copy_bytes(g_w(g_w(s, 4200, 114), 4201, 61), 4112, 4202, 20),
                4222, 37), 4223, 104), 4224, 118), 4225, 89), 4226, 68),
                4227, 112), 4228, 87), 4229, 85), 4230, 97), 4231, 50),
              4232, 82), 4233, 97), 4234, 84), 4235, 67), 4236, 65),
              4237, 102), 4238, 117), 4239, 120), 4240, 70), 4241, 73),
            4242, 108), 4243, 106), 4244, 41), 4245, 104), 4246, 78),
            4247, 108), 4248, 70), 4249, 36), 4250, 107), 4251, 48),
          4252, 44), 4253, 115), 4254, 61),
        4255, 87), 4256, 50), 4257, 50), 4258, 90), 4259, 97),
        4260, 74), 4261, 48), 4262, 83), 4263, 78), 4264, 89),
      4265, 55), 4266, 115), 4267, 111), 4268, 69), 4269, 115),
      4270, 85), 4271, 69), 4272, 106), 4273, 98), 4274, 54),
    4275, 103), 4276, 81), 4277, 61), 4278, 61), 4279, 44),
    4280, 105), 4281, 61), 4282, 52), 4283, 48), 4284, 57), 4285, 54);

fn g_write_exp_proof(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
      g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
        g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
          4500, 100), 4501, 72), 4502, 122), 4503, 98), 4504, 90),
          4505, 97), 4506, 112), 4507, 87), 4508, 73), 4509, 107), 4510, 52),
        4511, 106), 4512, 85), 4513, 104), 4514, 78), 4515, 43),
        4516, 85), 4517, 116), 4518, 101), 4519, 57), 4520, 121), 4521, 116),
      4522, 97), 4523, 103), 4524, 57), 4525, 122), 4526, 106),
      4527, 102), 4528, 77), 4529, 72), 4530, 103), 4531, 115), 4532, 113),
    4533, 109), 4534, 109), 4535, 105), 4536, 122), 4537, 55),
    4538, 65), 4539, 110), 4540, 100), 4541, 86), 4542, 81), 4543, 61);

fn g_write_server_final(s:ints) -> ints =
  g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
      g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
        g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
          g_w(g_w(s, 4600, 118), 4601, 61),
          4602, 54), 4603, 114), 4604, 114), 4605, 105), 4606, 84),
          4607, 82), 4608, 66), 4609, 105), 4610, 50), 4611, 51), 4612, 87),
        4613, 112), 4614, 82), 4615, 82), 4616, 47), 4617, 119),
        4618, 116), 4619, 117), 4620, 112), 4621, 43), 4622, 109), 4623, 77),
      4624, 104), 4625, 85), 4626, 90), 4627, 85), 4628, 110),
      4629, 47), 4630, 100), 4631, 66), 4632, 53), 4633, 110), 4634, 76),
    4635, 84), 4636, 74), 4637, 82), 4638, 115), 4639, 106),
    4640, 108), 4641, 57), 4642, 53), 4643, 71), 4644, 52), 4645, 61);

// ---- Parameter-receiving check helpers (strict single-use on ints) ----
fn g_chk_t1(s:ints) -> ints =
  g_rec(s, 1, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) == 8 &&
               pg_get_i32_be(s, 5120) == 8 && pg_get_i32_be(s, 5124) == 80877103) ? 1 : 0);

fn g_chk_t2(s:ints) -> ints =
  g_rec(s, 2, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) == 33 &&
               pg_get_i32_be(s, 5120) == 33 && pg_get_i32_be(s, 5124) == 196608 &&
               pg_get_u8(s, 5152) == 0 && pg_get_u8(s, 5151) == 0) ? 1 : 0);

fn g_chk_t3(s:ints) -> ints =
  g_rec(s, 3, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5120) == 81 &&
               pg_get_i32_be(s, 5121) == 13 && pg_get_u8(s, 5133) == 0) ? 1 : 0);

fn g_pg_t1_3(s:ints) -> ints =
  let m = 7168 in
  let a = g_chk_t1(pg_encode_ssl_request(s, 5120, 64, m)) in
  let b = g_chk_t2(pg_encode_startup(a, 4096, 4, 4096, 4, 5120, 128, m)) in
  let c = g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(b,
    5000, 83), 5001, 69), 5002, 76), 5003, 69), 5004, 67), 5005, 84), 5006, 32), 5007, 49) in
  g_chk_t3(pg_encode_query(c, 5000, 8, 5120, 64, m));

fn g_t4_save(s:ints, slot:int, cond:int) -> ints = g_w(s, slot, cond);

fn g_t4_p(s:ints) -> ints =
  g_t4_save(s, 7210, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5120) == 80 && pg_get_i32_be(s, 5121) == 20) ? 1 : 0);
fn g_t4_b(s:ints) -> ints =
  g_t4_save(s, 7211, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5200) == 66) ? 1 : 0);
fn g_t4_d(s:ints) -> ints =
  g_t4_save(s, 7212, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5280) == 68 && pg_get_u8(s, 5285) == 83) ? 1 : 0);
fn g_t4_e(s:ints) -> ints =
  g_t4_save(s, 7213, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5320) == 69 && ints_get(s, 7170, 0) == 10) ? 1 : 0);
fn g_t4_s(s:ints) -> ints =
  g_t4_save(s, 7214, (ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5360) == 83 && pg_get_i32_be(s, 5361) == 4) ? 1 : 0);
fn g_t4_x(s:ints) -> ints =
  let ok = (ints_get(s, 7210, 0) & ints_get(s, 7211, 0) & ints_get(s, 7212, 0) &
            ints_get(s, 7213, 0) & ints_get(s, 7214, 0) &
            ((ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5380) == 88 && pg_get_i32_be(s, 5381) == 4) ? 1 : 0)) in
  g_rec(s, 4, ok);

fn g_pg_t4(s:ints) -> ints =
  let m = 7168 in
  let a = g_t4_p(pg_encode_parse_oid1(s, 5000, 0, 5000, 8, 1, 25, 5120, 64, m)) in
  let b = g_t4_b(pg_encode_bind_text1(a, 5000, 0, 5000, 0, 1, 5000, 4, 5200, 64, m)) in
  let c = g_t4_d(pg_encode_describe(b, 83, 5000, 0, 5280, 64, m)) in
  let d = g_t4_e(pg_encode_execute(c, 5000, 0, 0, 5320, 64, m)) in
  let e = g_t4_s(pg_encode_sync(d, 5360, 16, m)) in
  g_t4_x(pg_encode_terminate(e, 5380, 16, m));

fn g_t5_sv(s:ints, slot:int, expect:int) -> ints =
  g_w(s, slot, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == expect) ? 1 : 0);

fn g_t5_end(s:ints) -> ints =
  g_rec(s, 5, (ints_get(s, 7220, 0) & ints_get(s, 7221, 0) & ints_get(s, 7222, 0)));

fn g_chk_t6(s:ints) -> ints =
  g_rec(s, 6, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 6) ? 1 : 0);

fn g_chk_t7(s:ints) -> ints =
  g_rec(s, 7, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 10 && ints_get(s, 7173, 0) == 14) ? 1 : 0);

fn g_chk_t8(s:ints) -> ints =
  g_rec(s, 8, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7173, 0) == 5 &&
               pg_get_u8(s, ints_get(s, 7172, 0)) == 52 && ints_get(s, 7175, 0) == 2) ? 1 : 0);

fn g_pg_t5_8(s:ints) -> ints =
  let m = 7168 in
  let z1 = g_t5_sv(pg_parse_ready_for_query(pg_put_u8(pg_put_i32_be(pg_put_u8(s, 6144, 90), 6145, 5), 6149, 73), 6144, 6, 1024, m), 7220, 73) in
  let z2 = g_t5_sv(pg_parse_ready_for_query(pg_put_u8(z1, 6149, 84), 6144, 6, 1024, m), 7221, 84) in
  let z3 = g_t5_sv(pg_parse_ready_for_query(pg_put_u8(z2, 6149, 69), 6144, 6, 1024, m), 7222, 69) in
  let r5 = g_t5_end(z3) in
  let r6 = g_chk_t6(pg_parse_ready_for_query(pg_put_u8(r5, 6149, 88), 6144, 6, 1024, m)) in
  let r7 = g_chk_t7(pg_parse_auth(pg_put_i32_be(pg_put_i32_be(pg_put_u8(r6, 6144, 82), 6145, 22), 6149, 10), 6144, 23, 1024, m)) in
  let e2 = g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(
    pg_put_i32_be(pg_put_u8(r7, 6144, 69), 6145, 16),
    6149, 67), 6150, 52), 6151, 50), 6152, 80), 6153, 48), 6154, 49), 6155, 0),
    6156, 77), 6157, 110), 6158, 111), 6159, 0), 6160, 0) in
  g_chk_t8(pg_parse_error_or_notice(e2, 6144, 17, 1024, 69, m));

fn g_chk_t9(s:ints) -> ints =
  g_rec(s, 9, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 1) ? 1 : 0);
fn g_chk_t10(s:ints) -> ints =
  g_rec(s, 10, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 2 && ints_get(s, 7173, 0) == 2) ? 1 : 0);
fn g_chk_t11(s:ints) -> ints =
  g_rec(s, 11, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 3) ? 1 : 0);
fn g_t12_sv(s:ints, slot:int) -> ints =
  g_w(s, slot, ints_get(s, 7168, 0) == 0 ? 1 : 0);
fn g_chk_t12(s:ints) -> ints =
  g_rec(s, 12, (ints_get(s, 7230, 0) & ints_get(s, 7231, 0) & ints_get(s, 7232, 0) & (ints_get(s, 7168, 0) == 0 ? 1 : 0)));

fn g_pg_t9_12(s:ints) -> ints =
  let m = 7168 in
  let r9 = g_chk_t9(pg_parse_row_description(
    g_w(g_w(pg_put_i16_be(pg_put_i32_be(pg_put_u8(s, 6144, 84), 6145, 26), 6149, 1), 6151, 97), 6152, 0),
    6144, 27, 1024, m)) in
  let r10 = g_chk_t10(pg_parse_data_row(
    pg_put_i32_be(g_w(g_w(pg_put_i32_be(pg_put_i16_be(pg_put_i32_be(pg_put_u8(r9, 6144, 68), 6145, 16), 6149, 2), 6151, 2), 6155, 111), 6156, 107), 6157, -1),
    6144, 17, 1024, m)) in
  let r11 = g_chk_t11(pg_parse_command_complete(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(pg_put_i32_be(pg_put_u8(r10, 6144, 67), 6145, 13),
      6149, 83), 6150, 69), 6151, 76), 6152, 69), 6153, 67), 6154, 84), 6155, 32), 6156, 51), 6157, 0),
    6144, 14, 1024, m)) in
  let f1 = g_t12_sv(pg_parse_ready_for_query(r11, 6144, 3, 1024, m), 7230) in
  let f2 = g_t12_sv(pg_parse_command_complete(pg_put_i32_be(pg_put_u8(f1, 6144, 67), 6145, 2), 6144, 10, 1024, m), 7231) in
  let f3 = g_t12_sv(pg_parse_command_complete(pg_put_i32_be(pg_put_u8(f2, 6144, 67), 6145, 2048), 6144, 10, 1024, m), 7232) in
  g_chk_t12(pg_parse_data_row(pg_put_i32_be(pg_put_i16_be(pg_put_i32_be(pg_put_u8(f3, 6144, 68), 6145, 10), 6149, 1), 6151, -2), 6144, 11, 1024, m));

fn g_test_pg_wire(s:ints) -> ints =
  g_pg_t9_12(g_pg_t5_8(g_pg_t4(g_pg_t1_3(s))));

// ---- RFC 5802 / RFC 7677 SCRAM-SHA-256 Tests ----
fn g_chk_t13(s:ints) -> ints =
  let c13 = (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) == 32 && pg_bytes_eq(s, 4700, 4400, 32) == 1) ? 1 : 0 in
  let bare_off = ints_get(s, 7172, 0) in
  let bare_len = ints_get(s, 7173, 0) in
  g_rec(g_w(g_w(s, 7200, bare_off), 7201, bare_len), 13, c13);

fn g_chk_t14(s:ints) -> ints =
  g_rec(s, 14, (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) == 21 &&
                pg_get_u8(s, 4926) == 61 && pg_get_u8(s, 4927) == 51 && pg_get_u8(s, 4928) == 68 &&
                pg_get_u8(s, 4930) == 61 && pg_get_u8(s, 4931) == 50 && pg_get_u8(s, 4932) == 67) ? 1 : 0);

fn g_chk_t15(s:ints) -> ints =
  let m = 7168 in
  let salt_len = ints_get(s, m + 2, 0) in
  let iters = ints_get(s, m + 3, 0) in
  let rn_off = ints_get(s, m + 4, 0) in
  let rn_len = ints_get(s, m + 5, 0) in
  let c15 = (ints_get(s, m, 0) == 1 && salt_len == 16 && iters == 4096 && rn_len == 50) ? 1 : 0 in
  g_rec(
    g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(g_w(s,
      m + 8, 6), m + 9, salt_len), m + 10, iters),
      m + 11, ints_get(s, 7200, 0)), m + 12, ints_get(s, 7201, 0)),
      m + 13, 4200), m + 14, 86),
      m + 15, rn_off), m + 16, rn_len),
    15, c15);

fn g_scram_t13_15(s:ints) -> ints =
  let m = 7168 in
  let r13 = g_chk_t13(pg_scram_build_client_first(
    g_write_exp_cf(g_write_server_final(g_write_exp_proof(g_write_sf(g_write_cnonce(g_write_pw(g_write_user(s))))))),
    4096, 4, 4112, 20, 4700, 128, m)) in
  let r14 = g_chk_t14(pg_scram_build_client_first(
    g_w(g_w(g_w(g_w(g_w(r13, 4900, 97), 4901, 61), 4902, 98), 4903, 44), 4904, 99),
    4900, 5, 4112, 4, 4920, 128, m)) in
  g_chk_t15(pg_scram_parse_server_first(r14, 4200, 86, 4112, 20, m));

fn g_chk_t16_17(s:ints) -> ints =
  let c16 = (ints_get(s, 7168, 0) == 1 && ints_get(s, 7170, 0) == 106) ? 1 : 0 in
  let c17 = (c16 == 1 && pg_bytes_eq(s, 4862, 4500, 44) == 1) ? 1 : 0 in
  g_rec(g_rec(g_w(s, 7940, c17), 16, c16), 17, c17);

fn g_chk_t18(s:ints) -> ints =
  let c18 = (ints_get(s, 7168, 0) == 1 && ints_get(s, 7171, 0) == 1) ? 1 : 0 in
  g_rec(g_w(s, 7941, c18), 18, c18);

fn g_scram_t16_18(s:ints) -> ints =
  let m = 7168 in
  g_chk_t18(pg_scram_verify_server_final(g_chk_t16_17(pg_scram_compute_final(s, 4800, 160, m)), 4600, 46, 2752, m));

fn g_chk_t19(s:ints) -> ints =
  g_rec(g_w(s, 4602, 54), 19, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 6) ? 1 : 0);
fn g_chk_t20(s:ints) -> ints =
  g_rec(g_w(s, 4600, 118), 20, ints_get(s, 7168, 0) == 0 ? 1 : 0);
fn g_chk_t21(s:ints) -> ints =
  g_rec(g_w(s, 4202, 114), 21, (ints_get(s, 7168, 0) == 0 && ints_get(s, 7169, 0) == 6) ? 1 : 0);
fn g_chk_t22(s:ints) -> ints =
  g_rec(g_w(s, 4282, 52), 22, ints_get(s, 7168, 0) == 0 ? 1 : 0);
fn g_chk_t23(s:ints) -> ints =
  g_rec(g_w(s, 4255, 87), 23, ints_get(s, 7168, 0) == 0 ? 1 : 0);
fn g_t24_sv(s:ints) -> ints =
  g_w(s, 7240, ints_get(s, 7168, 0) == 1 ? 1 : 0);
fn g_chk_t24(s:ints) -> ints =
  g_rec(s, 24, (ints_get(s, 7240, 0) & ((ints_get(s, 7168, 0) == 1 && pg_get_u8(s, 5500) == 112) ? 1 : 0)));

fn g_scram_t19_24(s:ints) -> ints =
  let m = 7168 in
  let r19 = g_chk_t19(pg_scram_verify_server_final(g_w(s, 4602, 65), 4600, 46, 2752, m)) in
  let r20 = g_chk_t20(pg_scram_verify_server_final(g_w(g_w(r19, 4600, 101), 4601, 61), 4600, 46, 2752, m)) in
  let r21 = g_chk_t21(pg_scram_parse_server_first(g_w(r20, 4202, 88), 4200, 86, 4112, 20, m)) in
  let r22 = g_chk_t22(pg_scram_parse_server_first(g_w(r21, 4282, 48), 4200, 83, 4112, 20, m)) in
  let r23 = g_chk_t23(pg_scram_parse_server_first(g_w(r22, 4255, 33), 4200, 86, 4112, 20, m)) in
  let r24a = g_t24_sv(pg_encode_sasl_initial(r23, 4096, 4, 4700, 32, 5400, 64, m)) in
  g_chk_t24(pg_encode_sasl_response(r24a, 4800, 106, 5500, 128, m));

fn g_test_scram(s:ints) -> ints =
  g_scram_t19_24(g_scram_t16_18(g_scram_t13_15(s)));

fn g_finish(s:ints) -> ints =
  let passed = ints_get(s, 7937, 0) in
  let total = ints_get(s, 7938, 0) in
  let ok = (passed == total && total == 24) ? 1 : 0 in
  g_w(g_w(g_w(s, 7936, ok), 7942, ok), 7943, ok);

fn main(s:ints) -> ints =
  g_finish(g_test_scram(g_test_pg_wire(g_w(g_w(g_w(g_w(s, 7936, 0), 7937, 0), 7938, 0), 7939, 0))));
