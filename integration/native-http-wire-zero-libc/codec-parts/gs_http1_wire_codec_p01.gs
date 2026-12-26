// Pure-GS zero-libc replacement for integration/native-http-wire-zero-libc/gs_http1_wire_codec.c
// Zero direct recursion, zero forward references (iterate-only).

// State slot offsets:
//   8:   in_len      16: read_done   24: read_err
//   32:  out_pos     40: out_err     48: body_pos    56: body_err
//   64:  copy_dst    72: copy_src    80: copy_n
//   88:  eq_a        96: eq_b       104: eq_res     112: eq_n
//   120: crlf_start 128: crlf_len   136: crlf_pos   144: crlf_rc   152: crlf_done  160: crlf_i
//   168: tok_val    176: tok_vlen   184: tok_tok    192: tok_tlen 200: tok_found  208: tok_i
//   216: num_off    224: num_len    232: num_v      240: num_ok
//   248: err_code   256: err_off    264: err_len
//   272: pos        280: line_end
//   288: meth_off   296: meth_len   304: tgt_off    312: tgt_len
//   320: is_http11  328: is_http10
//   336: has_host   344: has_cl     352: cl_val     360: has_te   368: is_chunked 376: conn_close
//   384: hdr_done   392: hdr_err    400: tmp_k      408: tmp_i    416: tmp_j
//   424: ch_done    432: ch_err     440: ch_size    448: ch_dig   456: ch_k       464: ch_end
//   472: tr_done    480: tr_err     488: has_tr     496: consumed
//   504: b64_src    512: b64_len    520: b64_i      528: b64_err
//   536: json_src   544: json_len
//   552: u64_v      560: u64_cnt
//   568: wr_pos     576: wr_total   584: wr_err
//   592: arg_done   600: arg_len    608: arg_idx    616: arg_dst  624: arg_max
//   632: extra_byte

effect(mmap)
fn wr64(b:int, off:int, v:int) -> int =
  let _c0 = buf_set_byte(b, off + 0, v & 255) in
  let _c1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let _c2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let _c3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let _c4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let _c5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let _c6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let _c7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6 + _c7) != 999999999 ? 0 : 0;

effect(mmap)
fn rd64(b:int, off:int) -> int =
  buf_byte(b, off + 0)
  | (buf_byte(b, off + 1) << 8)
  | (buf_byte(b, off + 2) << 16)
  | (buf_byte(b, off + 3) << 24)
  | (buf_byte(b, off + 4) << 32)
  | (buf_byte(b, off + 5) << 40)
  | (buf_byte(b, off + 6) << 48)
  | (buf_byte(b, off + 7) << 56);

fn ascii_lower(c:int) -> int =
  (c >= 65 && c <= 90) ? (c + 32) : c;

fn is_tchar(c:int) -> int =
  ((c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)
   || c == 33 || c == 35 || c == 36 || c == 37 || c == 38 || c == 39 || c == 42
   || c == 43 || c == 45 || c == 46 || c == 94 || c == 95 || c == 96 || c == 124 || c == 126) ? 1 : 0;

fn hex_val(c:int) -> int =
  (c >= 48 && c <= 57) ? (c - 48) :
  (c >= 97 && c <= 102) ? (c - 87) :
  (c >= 65 && c <= 70) ? (c - 55) : -1;

fn b64url_val(c:int) -> int =
  (c >= 65 && c <= 90) ? (c - 65) :
  (c >= 97 && c <= 122) ? (c - 71) :
  (c >= 48 && c <= 57) ? (c + 4) :
  c == 45 ? 62 :
  c == 95 ? 63 : -1;

effect(mmap)
fn init_l_0(b:int) -> int =
  let _s0 = buf_set_byte(b, 4096, 65) in
  let _s1 = buf_set_byte(b, 4097, 66) in
  let _s2 = buf_set_byte(b, 4098, 67) in
  let _s3 = buf_set_byte(b, 4099, 68) in
  let _s4 = buf_set_byte(b, 4100, 69) in
  let _s5 = buf_set_byte(b, 4101, 70) in
  let _s6 = buf_set_byte(b, 4102, 71) in
  let _s7 = buf_set_byte(b, 4103, 72) in
  let _s8 = buf_set_byte(b, 4104, 73) in
  let _s9 = buf_set_byte(b, 4105, 74) in
  let _s10 = buf_set_byte(b, 4106, 75) in
  let _s11 = buf_set_byte(b, 4107, 76) in
  let _s12 = buf_set_byte(b, 4108, 77) in
  let _s13 = buf_set_byte(b, 4109, 78) in
  let _s14 = buf_set_byte(b, 4110, 79) in
  let _s15 = buf_set_byte(b, 4111, 80) in
  let _s16 = buf_set_byte(b, 4112, 81) in
  let _s17 = buf_set_byte(b, 4113, 82) in
  let _s18 = buf_set_byte(b, 4114, 83) in
  let _s19 = buf_set_byte(b, 4115, 84) in
  let _s20 = buf_set_byte(b, 4116, 85) in
  let _s21 = buf_set_byte(b, 4117, 86) in
  let _s22 = buf_set_byte(b, 4118, 87) in
  let _s23 = buf_set_byte(b, 4119, 88) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_1(b:int) -> int =
  let _s0 = buf_set_byte(b, 4120, 89) in
  let _s1 = buf_set_byte(b, 4121, 90) in
  let _s2 = buf_set_byte(b, 4122, 97) in
  let _s3 = buf_set_byte(b, 4123, 98) in
  let _s4 = buf_set_byte(b, 4124, 99) in
  let _s5 = buf_set_byte(b, 4125, 100) in
  let _s6 = buf_set_byte(b, 4126, 101) in
  let _s7 = buf_set_byte(b, 4127, 102) in
  let _s8 = buf_set_byte(b, 4128, 103) in
  let _s9 = buf_set_byte(b, 4129, 104) in
  let _s10 = buf_set_byte(b, 4130, 105) in
  let _s11 = buf_set_byte(b, 4131, 106) in
  let _s12 = buf_set_byte(b, 4132, 107) in
  let _s13 = buf_set_byte(b, 4133, 108) in
  let _s14 = buf_set_byte(b, 4134, 109) in
  let _s15 = buf_set_byte(b, 4135, 110) in
  let _s16 = buf_set_byte(b, 4136, 111) in
  let _s17 = buf_set_byte(b, 4137, 112) in
  let _s18 = buf_set_byte(b, 4138, 113) in
  let _s19 = buf_set_byte(b, 4139, 114) in
  let _s20 = buf_set_byte(b, 4140, 115) in
  let _s21 = buf_set_byte(b, 4141, 116) in
  let _s22 = buf_set_byte(b, 4142, 117) in
  let _s23 = buf_set_byte(b, 4143, 118) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_2(b:int) -> int =
  let _s0 = buf_set_byte(b, 4144, 119) in
  let _s1 = buf_set_byte(b, 4145, 120) in
  let _s2 = buf_set_byte(b, 4146, 121) in
  let _s3 = buf_set_byte(b, 4147, 122) in
  let _s4 = buf_set_byte(b, 4148, 48) in
  let _s5 = buf_set_byte(b, 4149, 49) in
  let _s6 = buf_set_byte(b, 4150, 50) in
  let _s7 = buf_set_byte(b, 4151, 51) in
  let _s8 = buf_set_byte(b, 4152, 52) in
  let _s9 = buf_set_byte(b, 4153, 53) in
  let _s10 = buf_set_byte(b, 4154, 54) in
  let _s11 = buf_set_byte(b, 4155, 55) in
  let _s12 = buf_set_byte(b, 4156, 56) in
  let _s13 = buf_set_byte(b, 4157, 57) in
  let _s14 = buf_set_byte(b, 4158, 45) in
  let _s15 = buf_set_byte(b, 4159, 95) in
  let _s16 = buf_set_byte(b, 4168, 48) in
  let _s17 = buf_set_byte(b, 4169, 49) in
  let _s18 = buf_set_byte(b, 4170, 50) in
  let _s19 = buf_set_byte(b, 4171, 51) in
  let _s20 = buf_set_byte(b, 4172, 52) in
  let _s21 = buf_set_byte(b, 4173, 53) in
  let _s22 = buf_set_byte(b, 4174, 54) in
  let _s23 = buf_set_byte(b, 4175, 55) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_3(b:int) -> int =
  let _s0 = buf_set_byte(b, 4176, 56) in
  let _s1 = buf_set_byte(b, 4177, 57) in
  let _s2 = buf_set_byte(b, 4178, 97) in
  let _s3 = buf_set_byte(b, 4179, 98) in
  let _s4 = buf_set_byte(b, 4180, 99) in
  let _s5 = buf_set_byte(b, 4181, 100) in
  let _s6 = buf_set_byte(b, 4182, 101) in
  let _s7 = buf_set_byte(b, 4183, 102) in
  let _s8 = buf_set_byte(b, 4192, 112) in
  let _s9 = buf_set_byte(b, 4193, 97) in
  let _s10 = buf_set_byte(b, 4194, 114) in
  let _s11 = buf_set_byte(b, 4195, 115) in
  let _s12 = buf_set_byte(b, 4196, 101) in
  let _s13 = buf_set_byte(b, 4197, 45) in
  let _s14 = buf_set_byte(b, 4198, 104) in
  let _s15 = buf_set_byte(b, 4199, 116) in
  let _s16 = buf_set_byte(b, 4200, 116) in
  let _s17 = buf_set_byte(b, 4201, 112) in
  let _s18 = buf_set_byte(b, 4202, 49) in
  let _s19 = buf_set_byte(b, 4208, 98) in
  let _s20 = buf_set_byte(b, 4209, 54) in
  let _s21 = buf_set_byte(b, 4210, 52) in
  let _s22 = buf_set_byte(b, 4211, 117) in
  let _s23 = buf_set_byte(b, 4212, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_4(b:int) -> int =
  let _s0 = buf_set_byte(b, 4213, 108) in
  let _s1 = buf_set_byte(b, 4214, 45) in
  let _s2 = buf_set_byte(b, 4215, 101) in
  let _s3 = buf_set_byte(b, 4216, 110) in
  let _s4 = buf_set_byte(b, 4217, 99) in
  let _s5 = buf_set_byte(b, 4218, 111) in
  let _s6 = buf_set_byte(b, 4219, 100) in
  let _s7 = buf_set_byte(b, 4220, 101) in
  let _s8 = buf_set_byte(b, 4224, 98) in
  let _s9 = buf_set_byte(b, 4225, 54) in
  let _s10 = buf_set_byte(b, 4226, 52) in
  let _s11 = buf_set_byte(b, 4227, 117) in
  let _s12 = buf_set_byte(b, 4228, 114) in
  let _s13 = buf_set_byte(b, 4229, 108) in
  let _s14 = buf_set_byte(b, 4230, 45) in
  let _s15 = buf_set_byte(b, 4231, 100) in
  let _s16 = buf_set_byte(b, 4232, 101) in
  let _s17 = buf_set_byte(b, 4233, 99) in
  let _s18 = buf_set_byte(b, 4234, 111) in
  let _s19 = buf_set_byte(b, 4235, 100) in
  let _s20 = buf_set_byte(b, 4236, 101) in
  let _s21 = buf_set_byte(b, 4240, 72) in
  let _s22 = buf_set_byte(b, 4241, 84) in
  let _s23 = buf_set_byte(b, 4242, 84) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_5(b:int) -> int =
  let _s0 = buf_set_byte(b, 4243, 80) in
  let _s1 = buf_set_byte(b, 4244, 47) in
  let _s2 = buf_set_byte(b, 4245, 49) in
  let _s3 = buf_set_byte(b, 4246, 46) in
  let _s4 = buf_set_byte(b, 4247, 49) in
  let _s5 = buf_set_byte(b, 4256, 72) in
  let _s6 = buf_set_byte(b, 4257, 84) in
  let _s7 = buf_set_byte(b, 4258, 84) in
  let _s8 = buf_set_byte(b, 4259, 80) in
  let _s9 = buf_set_byte(b, 4260, 47) in
  let _s10 = buf_set_byte(b, 4261, 49) in
  let _s11 = buf_set_byte(b, 4262, 46) in
  let _s12 = buf_set_byte(b, 4263, 48) in
  let _s13 = buf_set_byte(b, 4272, 104) in
  let _s14 = buf_set_byte(b, 4273, 111) in
  let _s15 = buf_set_byte(b, 4274, 115) in
  let _s16 = buf_set_byte(b, 4275, 116) in
  let _s17 = buf_set_byte(b, 4280, 99) in
  let _s18 = buf_set_byte(b, 4281, 111) in
  let _s19 = buf_set_byte(b, 4282, 110) in
  let _s20 = buf_set_byte(b, 4283, 116) in
  let _s21 = buf_set_byte(b, 4284, 101) in
  let _s22 = buf_set_byte(b, 4285, 110) in
  let _s23 = buf_set_byte(b, 4286, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_6(b:int) -> int =
  let _s0 = buf_set_byte(b, 4287, 45) in
  let _s1 = buf_set_byte(b, 4288, 108) in
  let _s2 = buf_set_byte(b, 4289, 101) in
  let _s3 = buf_set_byte(b, 4290, 110) in
  let _s4 = buf_set_byte(b, 4291, 103) in
  let _s5 = buf_set_byte(b, 4292, 116) in
  let _s6 = buf_set_byte(b, 4293, 104) in
  let _s7 = buf_set_byte(b, 4296, 116) in
  let _s8 = buf_set_byte(b, 4297, 114) in
  let _s9 = buf_set_byte(b, 4298, 97) in
  let _s10 = buf_set_byte(b, 4299, 110) in
  let _s11 = buf_set_byte(b, 4300, 115) in
  let _s12 = buf_set_byte(b, 4301, 102) in
  let _s13 = buf_set_byte(b, 4302, 101) in
  let _s14 = buf_set_byte(b, 4303, 114) in
  let _s15 = buf_set_byte(b, 4304, 45) in
  let _s16 = buf_set_byte(b, 4305, 101) in
  let _s17 = buf_set_byte(b, 4306, 110) in
  let _s18 = buf_set_byte(b, 4307, 99) in
  let _s19 = buf_set_byte(b, 4308, 111) in
  let _s20 = buf_set_byte(b, 4309, 100) in
  let _s21 = buf_set_byte(b, 4310, 105) in
  let _s22 = buf_set_byte(b, 4311, 110) in
  let _s23 = buf_set_byte(b, 4312, 103) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_7(b:int) -> int =
  let _s0 = buf_set_byte(b, 4320, 99) in
  let _s1 = buf_set_byte(b, 4321, 111) in
  let _s2 = buf_set_byte(b, 4322, 110) in
  let _s3 = buf_set_byte(b, 4323, 110) in
  let _s4 = buf_set_byte(b, 4324, 101) in
  let _s5 = buf_set_byte(b, 4325, 99) in
  let _s6 = buf_set_byte(b, 4326, 116) in
  let _s7 = buf_set_byte(b, 4327, 105) in
  let _s8 = buf_set_byte(b, 4328, 111) in
  let _s9 = buf_set_byte(b, 4329, 110) in
  let _s10 = buf_set_byte(b, 4336, 99) in
  let _s11 = buf_set_byte(b, 4337, 104) in
  let _s12 = buf_set_byte(b, 4338, 117) in
  let _s13 = buf_set_byte(b, 4339, 110) in
  let _s14 = buf_set_byte(b, 4340, 107) in
  let _s15 = buf_set_byte(b, 4341, 101) in
  let _s16 = buf_set_byte(b, 4342, 100) in
  let _s17 = buf_set_byte(b, 4344, 99) in
  let _s18 = buf_set_byte(b, 4345, 108) in
  let _s19 = buf_set_byte(b, 4346, 111) in
  let _s20 = buf_set_byte(b, 4347, 115) in
  let _s21 = buf_set_byte(b, 4348, 101) in
  let _s22 = buf_set_byte(b, 4352, 107) in
  let _s23 = buf_set_byte(b, 4353, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_8(b:int) -> int =
  let _s0 = buf_set_byte(b, 4354, 101) in
  let _s1 = buf_set_byte(b, 4355, 112) in
  let _s2 = buf_set_byte(b, 4356, 45) in
  let _s3 = buf_set_byte(b, 4357, 97) in
  let _s4 = buf_set_byte(b, 4358, 108) in
  let _s5 = buf_set_byte(b, 4359, 105) in
  let _s6 = buf_set_byte(b, 4360, 118) in
  let _s7 = buf_set_byte(b, 4361, 101) in
  let _s8 = buf_set_byte(b, 4368, 123) in
  let _s9 = buf_set_byte(b, 4369, 34) in
  let _s10 = buf_set_byte(b, 4370, 115) in
  let _s11 = buf_set_byte(b, 4371, 116) in
  let _s12 = buf_set_byte(b, 4372, 97) in
  let _s13 = buf_set_byte(b, 4373, 116) in
  let _s14 = buf_set_byte(b, 4374, 117) in
  let _s15 = buf_set_byte(b, 4375, 115) in
  let _s16 = buf_set_byte(b, 4376, 34) in
  let _s17 = buf_set_byte(b, 4377, 58) in
  let _s18 = buf_set_byte(b, 4378, 34) in
  let _s19 = buf_set_byte(b, 4379, 101) in
  let _s20 = buf_set_byte(b, 4380, 114) in
  let _s21 = buf_set_byte(b, 4381, 114) in
  let _s22 = buf_set_byte(b, 4382, 111) in
  let _s23 = buf_set_byte(b, 4383, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_9(b:int) -> int =
  let _s0 = buf_set_byte(b, 4384, 34) in
  let _s1 = buf_set_byte(b, 4385, 44) in
  let _s2 = buf_set_byte(b, 4386, 34) in
  let _s3 = buf_set_byte(b, 4387, 99) in
  let _s4 = buf_set_byte(b, 4388, 111) in
  let _s5 = buf_set_byte(b, 4389, 100) in
  let _s6 = buf_set_byte(b, 4390, 101) in
  let _s7 = buf_set_byte(b, 4391, 34) in
  let _s8 = buf_set_byte(b, 4392, 58) in
  let _s9 = buf_set_byte(b, 4400, 44) in
  let _s10 = buf_set_byte(b, 4401, 34) in
  let _s11 = buf_set_byte(b, 4402, 114) in
  let _s12 = buf_set_byte(b, 4403, 101) in
  let _s13 = buf_set_byte(b, 4404, 97) in
  let _s14 = buf_set_byte(b, 4405, 115) in
  let _s15 = buf_set_byte(b, 4406, 111) in
  let _s16 = buf_set_byte(b, 4407, 110) in
  let _s17 = buf_set_byte(b, 4408, 34) in
  let _s18 = buf_set_byte(b, 4409, 58) in
  let _s19 = buf_set_byte(b, 4410, 34) in
  let _s20 = buf_set_byte(b, 4416, 34) in
  let _s21 = buf_set_byte(b, 4417, 125) in
  let _s22 = buf_set_byte(b, 4418, 10) in
  let _s23 = buf_set_byte(b, 4424, 123) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_10(b:int) -> int =
  let _s0 = buf_set_byte(b, 4425, 34) in
  let _s1 = buf_set_byte(b, 4426, 115) in
  let _s2 = buf_set_byte(b, 4427, 116) in
  let _s3 = buf_set_byte(b, 4428, 97) in
  let _s4 = buf_set_byte(b, 4429, 116) in
  let _s5 = buf_set_byte(b, 4430, 117) in
  let _s6 = buf_set_byte(b, 4431, 115) in
  let _s7 = buf_set_byte(b, 4432, 34) in
  let _s8 = buf_set_byte(b, 4433, 58) in
  let _s9 = buf_set_byte(b, 4434, 34) in
  let _s10 = buf_set_byte(b, 4435, 111) in
  let _s11 = buf_set_byte(b, 4436, 107) in
  let _s12 = buf_set_byte(b, 4437, 34) in
  let _s13 = buf_set_byte(b, 4438, 44) in
  let _s14 = buf_set_byte(b, 4439, 34) in
  let _s15 = buf_set_byte(b, 4440, 109) in
  let _s16 = buf_set_byte(b, 4441, 101) in
  let _s17 = buf_set_byte(b, 4442, 116) in
  let _s18 = buf_set_byte(b, 4443, 104) in
  let _s19 = buf_set_byte(b, 4444, 111) in
  let _s20 = buf_set_byte(b, 4445, 100) in
  let _s21 = buf_set_byte(b, 4446, 34) in
  let _s22 = buf_set_byte(b, 4447, 58) in
  let _s23 = buf_set_byte(b, 4448, 34) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_11(b:int) -> int =
  let _s0 = buf_set_byte(b, 4456, 34) in
  let _s1 = buf_set_byte(b, 4457, 44) in
  let _s2 = buf_set_byte(b, 4458, 34) in
  let _s3 = buf_set_byte(b, 4459, 116) in
  let _s4 = buf_set_byte(b, 4460, 97) in
  let _s5 = buf_set_byte(b, 4461, 114) in
  let _s6 = buf_set_byte(b, 4462, 103) in
  let _s7 = buf_set_byte(b, 4463, 101) in
  let _s8 = buf_set_byte(b, 4464, 116) in
  let _s9 = buf_set_byte(b, 4465, 34) in
  let _s10 = buf_set_byte(b, 4466, 58) in
  let _s11 = buf_set_byte(b, 4467, 34) in
  let _s12 = buf_set_byte(b, 4472, 34) in
  let _s13 = buf_set_byte(b, 4473, 44) in
  let _s14 = buf_set_byte(b, 4474, 34) in
  let _s15 = buf_set_byte(b, 4475, 99) in
  let _s16 = buf_set_byte(b, 4476, 108) in
  let _s17 = buf_set_byte(b, 4477, 111) in
  let _s18 = buf_set_byte(b, 4478, 115) in
  let _s19 = buf_set_byte(b, 4479, 101) in
  let _s20 = buf_set_byte(b, 4480, 34) in
  let _s21 = buf_set_byte(b, 4481, 58) in
  let _s22 = buf_set_byte(b, 4488, 44) in
  let _s23 = buf_set_byte(b, 4489, 34) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_12(b:int) -> int =
  let _s0 = buf_set_byte(b, 4490, 99) in
  let _s1 = buf_set_byte(b, 4491, 104) in
  let _s2 = buf_set_byte(b, 4492, 117) in
  let _s3 = buf_set_byte(b, 4493, 110) in
  let _s4 = buf_set_byte(b, 4494, 107) in
  let _s5 = buf_set_byte(b, 4495, 101) in
  let _s6 = buf_set_byte(b, 4496, 100) in
  let _s7 = buf_set_byte(b, 4497, 34) in
  let _s8 = buf_set_byte(b, 4498, 58) in
  let _s9 = buf_set_byte(b, 4504, 44) in
  let _s10 = buf_set_byte(b, 4505, 34) in
  let _s11 = buf_set_byte(b, 4506, 116) in
  let _s12 = buf_set_byte(b, 4507, 114) in
  let _s13 = buf_set_byte(b, 4508, 97) in
  let _s14 = buf_set_byte(b, 4509, 105) in
  let _s15 = buf_set_byte(b, 4510, 108) in
  let _s16 = buf_set_byte(b, 4511, 101) in
  let _s17 = buf_set_byte(b, 4512, 114) in
  let _s18 = buf_set_byte(b, 4513, 115) in
  let _s19 = buf_set_byte(b, 4514, 34) in
  let _s20 = buf_set_byte(b, 4515, 58) in
  let _s21 = buf_set_byte(b, 4520, 44) in
  let _s22 = buf_set_byte(b, 4521, 34) in
  let _s23 = buf_set_byte(b, 4522, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_13(b:int) -> int =
  let _s0 = buf_set_byte(b, 4523, 111) in
  let _s1 = buf_set_byte(b, 4524, 110) in
  let _s2 = buf_set_byte(b, 4525, 115) in
  let _s3 = buf_set_byte(b, 4526, 117) in
  let _s4 = buf_set_byte(b, 4527, 109) in
  let _s5 = buf_set_byte(b, 4528, 101) in
  let _s6 = buf_set_byte(b, 4529, 100) in
  let _s7 = buf_set_byte(b, 4530, 34) in
  let _s8 = buf_set_byte(b, 4531, 58) in
  let _s9 = buf_set_byte(b, 4536, 44) in
  let _s10 = buf_set_byte(b, 4537, 34) in
  let _s11 = buf_set_byte(b, 4538, 98) in
  let _s12 = buf_set_byte(b, 4539, 111) in
  let _s13 = buf_set_byte(b, 4540, 100) in
  let _s14 = buf_set_byte(b, 4541, 121) in
  let _s15 = buf_set_byte(b, 4542, 95) in
  let _s16 = buf_set_byte(b, 4543, 98) in
  let _s17 = buf_set_byte(b, 4544, 121) in
  let _s18 = buf_set_byte(b, 4545, 116) in
  let _s19 = buf_set_byte(b, 4546, 101) in
  let _s20 = buf_set_byte(b, 4547, 115) in
  let _s21 = buf_set_byte(b, 4548, 34) in
  let _s22 = buf_set_byte(b, 4549, 58) in
  let _s23 = buf_set_byte(b, 4552, 44) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_14(b:int) -> int =
  let _s0 = buf_set_byte(b, 4553, 34) in
  let _s1 = buf_set_byte(b, 4554, 98) in
  let _s2 = buf_set_byte(b, 4555, 111) in
  let _s3 = buf_set_byte(b, 4556, 100) in
  let _s4 = buf_set_byte(b, 4557, 121) in
  let _s5 = buf_set_byte(b, 4558, 95) in
  let _s6 = buf_set_byte(b, 4559, 98) in
  let _s7 = buf_set_byte(b, 4560, 54) in
  let _s8 = buf_set_byte(b, 4561, 52) in
  let _s9 = buf_set_byte(b, 4562, 117) in
  let _s10 = buf_set_byte(b, 4563, 114) in
  let _s11 = buf_set_byte(b, 4564, 108) in
  let _s12 = buf_set_byte(b, 4565, 34) in
  let _s13 = buf_set_byte(b, 4566, 58) in
  let _s14 = buf_set_byte(b, 4567, 34) in
  let _s15 = buf_set_byte(b, 4576, 117) in
  let _s16 = buf_set_byte(b, 4577, 115) in
  let _s17 = buf_set_byte(b, 4578, 97) in
  let _s18 = buf_set_byte(b, 4579, 103) in
  let _s19 = buf_set_byte(b, 4580, 101) in
  let _s20 = buf_set_byte(b, 4581, 95) in
  let _s21 = buf_set_byte(b, 4582, 112) in
  let _s22 = buf_set_byte(b, 4583, 97) in
  let _s23 = buf_set_byte(b, 4584, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_15(b:int) -> int =
  let _s0 = buf_set_byte(b, 4585, 115) in
  let _s1 = buf_set_byte(b, 4586, 101) in
  let _s2 = buf_set_byte(b, 4587, 45) in
  let _s3 = buf_set_byte(b, 4588, 104) in
  let _s4 = buf_set_byte(b, 4589, 116) in
  let _s5 = buf_set_byte(b, 4590, 116) in
  let _s6 = buf_set_byte(b, 4591, 112) in
  let _s7 = buf_set_byte(b, 4592, 49) in
  let _s8 = buf_set_byte(b, 4593, 95) in
  let _s9 = buf_set_byte(b, 4594, 98) in
  let _s10 = buf_set_byte(b, 4595, 54) in
  let _s11 = buf_set_byte(b, 4596, 52) in
  let _s12 = buf_set_byte(b, 4597, 117) in
  let _s13 = buf_set_byte(b, 4598, 114) in
  let _s14 = buf_set_byte(b, 4599, 108) in
  let _s15 = buf_set_byte(b, 4600, 45) in
  let _s16 = buf_set_byte(b, 4601, 101) in
  let _s17 = buf_set_byte(b, 4602, 110) in
  let _s18 = buf_set_byte(b, 4603, 99) in
  let _s19 = buf_set_byte(b, 4604, 111) in
  let _s20 = buf_set_byte(b, 4605, 100) in
  let _s21 = buf_set_byte(b, 4606, 101) in
  let _s22 = buf_set_byte(b, 4607, 95) in
  let _s23 = buf_set_byte(b, 4608, 98) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_16(b:int) -> int =
  let _s0 = buf_set_byte(b, 4609, 54) in
  let _s1 = buf_set_byte(b, 4610, 52) in
  let _s2 = buf_set_byte(b, 4611, 117) in
  let _s3 = buf_set_byte(b, 4612, 114) in
  let _s4 = buf_set_byte(b, 4613, 108) in
  let _s5 = buf_set_byte(b, 4614, 45) in
  let _s6 = buf_set_byte(b, 4615, 100) in
  let _s7 = buf_set_byte(b, 4616, 101) in
  let _s8 = buf_set_byte(b, 4617, 99) in
  let _s9 = buf_set_byte(b, 4618, 111) in
  let _s10 = buf_set_byte(b, 4619, 100) in
  let _s11 = buf_set_byte(b, 4620, 101) in
  let _s12 = buf_set_byte(b, 4624, 117) in
  let _s13 = buf_set_byte(b, 4625, 110) in
  let _s14 = buf_set_byte(b, 4626, 107) in
  let _s15 = buf_set_byte(b, 4627, 110) in
  let _s16 = buf_set_byte(b, 4628, 111) in
  let _s17 = buf_set_byte(b, 4629, 119) in
  let _s18 = buf_set_byte(b, 4630, 110) in
  let _s19 = buf_set_byte(b, 4631, 95) in
  let _s20 = buf_set_byte(b, 4632, 115) in
  let _s21 = buf_set_byte(b, 4633, 117) in
  let _s22 = buf_set_byte(b, 4634, 98) in
  let _s23 = buf_set_byte(b, 4635, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_17(b:int) -> int =
  let _s0 = buf_set_byte(b, 4636, 111) in
  let _s1 = buf_set_byte(b, 4637, 109) in
  let _s2 = buf_set_byte(b, 4638, 109) in
  let _s3 = buf_set_byte(b, 4639, 97) in
  let _s4 = buf_set_byte(b, 4640, 110) in
  let _s5 = buf_set_byte(b, 4641, 100) in
  let _s6 = buf_set_byte(b, 4648, 105) in
  let _s7 = buf_set_byte(b, 4649, 110) in
  let _s8 = buf_set_byte(b, 4650, 112) in
  let _s9 = buf_set_byte(b, 4651, 117) in
  let _s10 = buf_set_byte(b, 4652, 116) in
  let _s11 = buf_set_byte(b, 4653, 95) in
  let _s12 = buf_set_byte(b, 4654, 116) in
  let _s13 = buf_set_byte(b, 4655, 111) in
  let _s14 = buf_set_byte(b, 4656, 111) in
  let _s15 = buf_set_byte(b, 4657, 95) in
  let _s16 = buf_set_byte(b, 4658, 108) in
  let _s17 = buf_set_byte(b, 4659, 97) in
  let _s18 = buf_set_byte(b, 4660, 114) in
  let _s19 = buf_set_byte(b, 4661, 103) in
  let _s20 = buf_set_byte(b, 4662, 101) in
  let _s21 = buf_set_byte(b, 4664, 105) in
  let _s22 = buf_set_byte(b, 4665, 110) in
  let _s23 = buf_set_byte(b, 4666, 99) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_18(b:int) -> int =
  let _s0 = buf_set_byte(b, 4667, 111) in
  let _s1 = buf_set_byte(b, 4668, 109) in
  let _s2 = buf_set_byte(b, 4669, 112) in
  let _s3 = buf_set_byte(b, 4670, 108) in
  let _s4 = buf_set_byte(b, 4671, 101) in
  let _s5 = buf_set_byte(b, 4672, 116) in
  let _s6 = buf_set_byte(b, 4673, 101) in
  let _s7 = buf_set_byte(b, 4680, 105) in
  let _s8 = buf_set_byte(b, 4681, 110) in
  let _s9 = buf_set_byte(b, 4682, 99) in
  let _s10 = buf_set_byte(b, 4683, 111) in
  let _s11 = buf_set_byte(b, 4684, 109) in
  let _s12 = buf_set_byte(b, 4685, 112) in
  let _s13 = buf_set_byte(b, 4686, 108) in
  let _s14 = buf_set_byte(b, 4687, 101) in
  let _s15 = buf_set_byte(b, 4688, 116) in
  let _s16 = buf_set_byte(b, 4689, 101) in
  let _s17 = buf_set_byte(b, 4690, 95) in
  let _s18 = buf_set_byte(b, 4691, 114) in
  let _s19 = buf_set_byte(b, 4692, 101) in
  let _s20 = buf_set_byte(b, 4693, 113) in
  let _s21 = buf_set_byte(b, 4694, 117) in
  let _s22 = buf_set_byte(b, 4695, 101) in
  let _s23 = buf_set_byte(b, 4696, 115) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_19(b:int) -> int =
  let _s0 = buf_set_byte(b, 4697, 116) in
  let _s1 = buf_set_byte(b, 4698, 95) in
  let _s2 = buf_set_byte(b, 4699, 108) in
  let _s3 = buf_set_byte(b, 4700, 105) in
  let _s4 = buf_set_byte(b, 4701, 110) in
  let _s5 = buf_set_byte(b, 4702, 101) in
  let _s6 = buf_set_byte(b, 4704, 98) in
  let _s7 = buf_set_byte(b, 4705, 97) in
  let _s8 = buf_set_byte(b, 4706, 114) in
  let _s9 = buf_set_byte(b, 4707, 101) in
  let _s10 = buf_set_byte(b, 4708, 95) in
  let _s11 = buf_set_byte(b, 4709, 99) in
  let _s12 = buf_set_byte(b, 4710, 114) in
  let _s13 = buf_set_byte(b, 4711, 95) in
  let _s14 = buf_set_byte(b, 4712, 111) in
  let _s15 = buf_set_byte(b, 4713, 114) in
  let _s16 = buf_set_byte(b, 4714, 95) in
  let _s17 = buf_set_byte(b, 4715, 108) in
  let _s18 = buf_set_byte(b, 4716, 102) in
  let _s19 = buf_set_byte(b, 4717, 95) in
  let _s20 = buf_set_byte(b, 4718, 105) in
  let _s21 = buf_set_byte(b, 4719, 110) in
  let _s22 = buf_set_byte(b, 4720, 95) in
  let _s23 = buf_set_byte(b, 4721, 114) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_20(b:int) -> int =
  let _s0 = buf_set_byte(b, 4722, 101) in
  let _s1 = buf_set_byte(b, 4723, 113) in
  let _s2 = buf_set_byte(b, 4724, 117) in
  let _s3 = buf_set_byte(b, 4725, 101) in
  let _s4 = buf_set_byte(b, 4726, 115) in
  let _s5 = buf_set_byte(b, 4727, 116) in
  let _s6 = buf_set_byte(b, 4728, 95) in
  let _s7 = buf_set_byte(b, 4729, 108) in
  let _s8 = buf_set_byte(b, 4730, 105) in
  let _s9 = buf_set_byte(b, 4731, 110) in
  let _s10 = buf_set_byte(b, 4732, 101) in
  let _s11 = buf_set_byte(b, 4736, 105) in
  let _s12 = buf_set_byte(b, 4737, 110) in
  let _s13 = buf_set_byte(b, 4738, 118) in
  let _s14 = buf_set_byte(b, 4739, 97) in
  let _s15 = buf_set_byte(b, 4740, 108) in
  let _s16 = buf_set_byte(b, 4741, 105) in
  let _s17 = buf_set_byte(b, 4742, 100) in
  let _s18 = buf_set_byte(b, 4743, 95) in
  let _s19 = buf_set_byte(b, 4744, 109) in
  let _s20 = buf_set_byte(b, 4745, 101) in
  let _s21 = buf_set_byte(b, 4746, 116) in
  let _s22 = buf_set_byte(b, 4747, 104) in
  let _s23 = buf_set_byte(b, 4748, 111) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_21(b:int) -> int =
  let _s0 = buf_set_byte(b, 4749, 100) in
  let _s1 = buf_set_byte(b, 4752, 105) in
  let _s2 = buf_set_byte(b, 4753, 110) in
  let _s3 = buf_set_byte(b, 4754, 118) in
  let _s4 = buf_set_byte(b, 4755, 97) in
  let _s5 = buf_set_byte(b, 4756, 108) in
  let _s6 = buf_set_byte(b, 4757, 105) in
  let _s7 = buf_set_byte(b, 4758, 100) in
  let _s8 = buf_set_byte(b, 4759, 95) in
  let _s9 = buf_set_byte(b, 4760, 114) in
  let _s10 = buf_set_byte(b, 4761, 101) in
  let _s11 = buf_set_byte(b, 4762, 113) in
  let _s12 = buf_set_byte(b, 4763, 117) in
  let _s13 = buf_set_byte(b, 4764, 101) in
  let _s14 = buf_set_byte(b, 4765, 115) in
  let _s15 = buf_set_byte(b, 4766, 116) in
  let _s16 = buf_set_byte(b, 4767, 95) in
  let _s17 = buf_set_byte(b, 4768, 108) in
  let _s18 = buf_set_byte(b, 4769, 105) in
  let _s19 = buf_set_byte(b, 4770, 110) in
  let _s20 = buf_set_byte(b, 4771, 101) in
  let _s21 = buf_set_byte(b, 4776, 105) in
  let _s22 = buf_set_byte(b, 4777, 110) in
  let _s23 = buf_set_byte(b, 4778, 118) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_22(b:int) -> int =
  let _s0 = buf_set_byte(b, 4779, 97) in
  let _s1 = buf_set_byte(b, 4780, 108) in
  let _s2 = buf_set_byte(b, 4781, 105) in
  let _s3 = buf_set_byte(b, 4782, 100) in
  let _s4 = buf_set_byte(b, 4783, 95) in
  let _s5 = buf_set_byte(b, 4784, 116) in
  let _s6 = buf_set_byte(b, 4785, 97) in
  let _s7 = buf_set_byte(b, 4786, 114) in
  let _s8 = buf_set_byte(b, 4787, 103) in
  let _s9 = buf_set_byte(b, 4788, 101) in
  let _s10 = buf_set_byte(b, 4789, 116) in
  let _s11 = buf_set_byte(b, 4792, 117) in
  let _s12 = buf_set_byte(b, 4793, 110) in
  let _s13 = buf_set_byte(b, 4794, 115) in
  let _s14 = buf_set_byte(b, 4795, 117) in
  let _s15 = buf_set_byte(b, 4796, 112) in
  let _s16 = buf_set_byte(b, 4797, 112) in
  let _s17 = buf_set_byte(b, 4798, 111) in
  let _s18 = buf_set_byte(b, 4799, 114) in
  let _s19 = buf_set_byte(b, 4800, 116) in
  let _s20 = buf_set_byte(b, 4801, 101) in
  let _s21 = buf_set_byte(b, 4802, 100) in
  let _s22 = buf_set_byte(b, 4803, 95) in
  let _s23 = buf_set_byte(b, 4804, 104) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_23(b:int) -> int =
  let _s0 = buf_set_byte(b, 4805, 116) in
  let _s1 = buf_set_byte(b, 4806, 116) in
  let _s2 = buf_set_byte(b, 4807, 112) in
  let _s3 = buf_set_byte(b, 4808, 95) in
  let _s4 = buf_set_byte(b, 4809, 118) in
  let _s5 = buf_set_byte(b, 4810, 101) in
  let _s6 = buf_set_byte(b, 4811, 114) in
  let _s7 = buf_set_byte(b, 4812, 115) in
  let _s8 = buf_set_byte(b, 4813, 105) in
  let _s9 = buf_set_byte(b, 4814, 111) in
  let _s10 = buf_set_byte(b, 4815, 110) in
  let _s11 = buf_set_byte(b, 4824, 105) in
  let _s12 = buf_set_byte(b, 4825, 110) in
  let _s13 = buf_set_byte(b, 4826, 99) in
  let _s14 = buf_set_byte(b, 4827, 111) in
  let _s15 = buf_set_byte(b, 4828, 109) in
  let _s16 = buf_set_byte(b, 4829, 112) in
  let _s17 = buf_set_byte(b, 4830, 108) in
  let _s18 = buf_set_byte(b, 4831, 101) in
  let _s19 = buf_set_byte(b, 4832, 116) in
  let _s20 = buf_set_byte(b, 4833, 101) in
  let _s21 = buf_set_byte(b, 4834, 95) in
  let _s22 = buf_set_byte(b, 4835, 104) in
  let _s23 = buf_set_byte(b, 4836, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_24(b:int) -> int =
  let _s0 = buf_set_byte(b, 4837, 97) in
  let _s1 = buf_set_byte(b, 4838, 100) in
  let _s2 = buf_set_byte(b, 4839, 101) in
  let _s3 = buf_set_byte(b, 4840, 114) in
  let _s4 = buf_set_byte(b, 4841, 115) in
  let _s5 = buf_set_byte(b, 4848, 98) in
  let _s6 = buf_set_byte(b, 4849, 97) in
  let _s7 = buf_set_byte(b, 4850, 114) in
  let _s8 = buf_set_byte(b, 4851, 101) in
  let _s9 = buf_set_byte(b, 4852, 95) in
  let _s10 = buf_set_byte(b, 4853, 99) in
  let _s11 = buf_set_byte(b, 4854, 114) in
  let _s12 = buf_set_byte(b, 4855, 95) in
  let _s13 = buf_set_byte(b, 4856, 111) in
  let _s14 = buf_set_byte(b, 4857, 114) in
  let _s15 = buf_set_byte(b, 4858, 95) in
  let _s16 = buf_set_byte(b, 4859, 108) in
  let _s17 = buf_set_byte(b, 4860, 102) in
  let _s18 = buf_set_byte(b, 4861, 95) in
  let _s19 = buf_set_byte(b, 4862, 105) in
  let _s20 = buf_set_byte(b, 4863, 110) in
  let _s21 = buf_set_byte(b, 4864, 95) in
  let _s22 = buf_set_byte(b, 4865, 104) in
  let _s23 = buf_set_byte(b, 4866, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_25(b:int) -> int =
  let _s0 = buf_set_byte(b, 4867, 97) in
  let _s1 = buf_set_byte(b, 4868, 100) in
  let _s2 = buf_set_byte(b, 4869, 101) in
  let _s3 = buf_set_byte(b, 4870, 114) in
  let _s4 = buf_set_byte(b, 4871, 115) in
  let _s5 = buf_set_byte(b, 4880, 105) in
  let _s6 = buf_set_byte(b, 4881, 110) in
  let _s7 = buf_set_byte(b, 4882, 118) in
  let _s8 = buf_set_byte(b, 4883, 97) in
  let _s9 = buf_set_byte(b, 4884, 108) in
  let _s10 = buf_set_byte(b, 4885, 105) in
  let _s11 = buf_set_byte(b, 4886, 100) in
  let _s12 = buf_set_byte(b, 4887, 95) in
  let _s13 = buf_set_byte(b, 4888, 104) in
  let _s14 = buf_set_byte(b, 4889, 101) in
  let _s15 = buf_set_byte(b, 4890, 97) in
  let _s16 = buf_set_byte(b, 4891, 100) in
  let _s17 = buf_set_byte(b, 4892, 101) in
  let _s18 = buf_set_byte(b, 4893, 114) in
  let _s19 = buf_set_byte(b, 4894, 95) in
  let _s20 = buf_set_byte(b, 4895, 110) in
  let _s21 = buf_set_byte(b, 4896, 97) in
  let _s22 = buf_set_byte(b, 4897, 109) in
  let _s23 = buf_set_byte(b, 4898, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_26(b:int) -> int =
  let _s0 = buf_set_byte(b, 4904, 105) in
  let _s1 = buf_set_byte(b, 4905, 110) in
  let _s2 = buf_set_byte(b, 4906, 118) in
  let _s3 = buf_set_byte(b, 4907, 97) in
  let _s4 = buf_set_byte(b, 4908, 108) in
  let _s5 = buf_set_byte(b, 4909, 105) in
  let _s6 = buf_set_byte(b, 4910, 100) in
  let _s7 = buf_set_byte(b, 4911, 95) in
  let _s8 = buf_set_byte(b, 4912, 104) in
  let _s9 = buf_set_byte(b, 4913, 101) in
  let _s10 = buf_set_byte(b, 4914, 97) in
  let _s11 = buf_set_byte(b, 4915, 100) in
  let _s12 = buf_set_byte(b, 4916, 101) in
  let _s13 = buf_set_byte(b, 4917, 114) in
  let _s14 = buf_set_byte(b, 4918, 95) in
  let _s15 = buf_set_byte(b, 4919, 108) in
  let _s16 = buf_set_byte(b, 4920, 105) in
  let _s17 = buf_set_byte(b, 4921, 110) in
  let _s18 = buf_set_byte(b, 4922, 101) in
  let _s19 = buf_set_byte(b, 4928, 105) in
  let _s20 = buf_set_byte(b, 4929, 110) in
  let _s21 = buf_set_byte(b, 4930, 118) in
  let _s22 = buf_set_byte(b, 4931, 97) in
  let _s23 = buf_set_byte(b, 4932, 108) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_27(b:int) -> int =
  let _s0 = buf_set_byte(b, 4933, 105) in
  let _s1 = buf_set_byte(b, 4934, 100) in
  let _s2 = buf_set_byte(b, 4935, 95) in
  let _s3 = buf_set_byte(b, 4936, 104) in
  let _s4 = buf_set_byte(b, 4937, 101) in
  let _s5 = buf_set_byte(b, 4938, 97) in
  let _s6 = buf_set_byte(b, 4939, 100) in
  let _s7 = buf_set_byte(b, 4940, 101) in
  let _s8 = buf_set_byte(b, 4941, 114) in
  let _s9 = buf_set_byte(b, 4942, 95) in
  let _s10 = buf_set_byte(b, 4943, 118) in
  let _s11 = buf_set_byte(b, 4944, 97) in
  let _s12 = buf_set_byte(b, 4945, 108) in
  let _s13 = buf_set_byte(b, 4946, 117) in
  let _s14 = buf_set_byte(b, 4947, 101) in
  let _s15 = buf_set_byte(b, 4952, 105) in
  let _s16 = buf_set_byte(b, 4953, 110) in
  let _s17 = buf_set_byte(b, 4954, 118) in
  let _s18 = buf_set_byte(b, 4955, 97) in
  let _s19 = buf_set_byte(b, 4956, 108) in
  let _s20 = buf_set_byte(b, 4957, 105) in
  let _s21 = buf_set_byte(b, 4958, 100) in
  let _s22 = buf_set_byte(b, 4959, 95) in
  let _s23 = buf_set_byte(b, 4960, 104) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_28(b:int) -> int =
  let _s0 = buf_set_byte(b, 4961, 111) in
  let _s1 = buf_set_byte(b, 4962, 115) in
  let _s2 = buf_set_byte(b, 4963, 116) in
  let _s3 = buf_set_byte(b, 4964, 95) in
  let _s4 = buf_set_byte(b, 4965, 104) in
  let _s5 = buf_set_byte(b, 4966, 101) in
  let _s6 = buf_set_byte(b, 4967, 97) in
  let _s7 = buf_set_byte(b, 4968, 100) in
  let _s8 = buf_set_byte(b, 4969, 101) in
  let _s9 = buf_set_byte(b, 4970, 114) in
  let _s10 = buf_set_byte(b, 4976, 105) in
  let _s11 = buf_set_byte(b, 4977, 110) in
  let _s12 = buf_set_byte(b, 4978, 118) in
  let _s13 = buf_set_byte(b, 4979, 97) in
  let _s14 = buf_set_byte(b, 4980, 108) in
  let _s15 = buf_set_byte(b, 4981, 105) in
  let _s16 = buf_set_byte(b, 4982, 100) in
  let _s17 = buf_set_byte(b, 4983, 95) in
  let _s18 = buf_set_byte(b, 4984, 99) in
  let _s19 = buf_set_byte(b, 4985, 111) in
  let _s20 = buf_set_byte(b, 4986, 110) in
  let _s21 = buf_set_byte(b, 4987, 116) in
  let _s22 = buf_set_byte(b, 4988, 101) in
  let _s23 = buf_set_byte(b, 4989, 110) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_29(b:int) -> int =
  let _s0 = buf_set_byte(b, 4990, 116) in
  let _s1 = buf_set_byte(b, 4991, 95) in
  let _s2 = buf_set_byte(b, 4992, 108) in
  let _s3 = buf_set_byte(b, 4993, 101) in
  let _s4 = buf_set_byte(b, 4994, 110) in
  let _s5 = buf_set_byte(b, 4995, 103) in
  let _s6 = buf_set_byte(b, 4996, 116) in
  let _s7 = buf_set_byte(b, 4997, 104) in
  let _s8 = buf_set_byte(b, 5000, 99) in
  let _s9 = buf_set_byte(b, 5001, 111) in
  let _s10 = buf_set_byte(b, 5002, 110) in
  let _s11 = buf_set_byte(b, 5003, 102) in
  let _s12 = buf_set_byte(b, 5004, 108) in
  let _s13 = buf_set_byte(b, 5005, 105) in
  let _s14 = buf_set_byte(b, 5006, 99) in
  let _s15 = buf_set_byte(b, 5007, 116) in
  let _s16 = buf_set_byte(b, 5008, 105) in
  let _s17 = buf_set_byte(b, 5009, 110) in
  let _s18 = buf_set_byte(b, 5010, 103) in
  let _s19 = buf_set_byte(b, 5011, 95) in
  let _s20 = buf_set_byte(b, 5012, 99) in
  let _s21 = buf_set_byte(b, 5013, 111) in
  let _s22 = buf_set_byte(b, 5014, 110) in
  let _s23 = buf_set_byte(b, 5015, 116) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_30(b:int) -> int =
  let _s0 = buf_set_byte(b, 5016, 101) in
  let _s1 = buf_set_byte(b, 5017, 110) in
  let _s2 = buf_set_byte(b, 5018, 116) in
  let _s3 = buf_set_byte(b, 5019, 95) in
  let _s4 = buf_set_byte(b, 5020, 108) in
  let _s5 = buf_set_byte(b, 5021, 101) in
  let _s6 = buf_set_byte(b, 5022, 110) in
  let _s7 = buf_set_byte(b, 5023, 103) in
  let _s8 = buf_set_byte(b, 5024, 116) in
  let _s9 = buf_set_byte(b, 5025, 104) in
  let _s10 = buf_set_byte(b, 5032, 97) in
  let _s11 = buf_set_byte(b, 5033, 109) in
  let _s12 = buf_set_byte(b, 5034, 98) in
  let _s13 = buf_set_byte(b, 5035, 105) in
  let _s14 = buf_set_byte(b, 5036, 103) in
  let _s15 = buf_set_byte(b, 5037, 117) in
  let _s16 = buf_set_byte(b, 5038, 111) in
  let _s17 = buf_set_byte(b, 5039, 117) in
  let _s18 = buf_set_byte(b, 5040, 115) in
  let _s19 = buf_set_byte(b, 5041, 95) in
  let _s20 = buf_set_byte(b, 5042, 99) in
  let _s21 = buf_set_byte(b, 5043, 108) in
  let _s22 = buf_set_byte(b, 5044, 95) in
  let _s23 = buf_set_byte(b, 5045, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_31(b:int) -> int =
  let _s0 = buf_set_byte(b, 5046, 110) in
  let _s1 = buf_set_byte(b, 5047, 100) in
  let _s2 = buf_set_byte(b, 5048, 95) in
  let _s3 = buf_set_byte(b, 5049, 116) in
  let _s4 = buf_set_byte(b, 5050, 101) in
  let _s5 = buf_set_byte(b, 5056, 117) in
  let _s6 = buf_set_byte(b, 5057, 110) in
  let _s7 = buf_set_byte(b, 5058, 115) in
  let _s8 = buf_set_byte(b, 5059, 117) in
  let _s9 = buf_set_byte(b, 5060, 112) in
  let _s10 = buf_set_byte(b, 5061, 112) in
  let _s11 = buf_set_byte(b, 5062, 111) in
  let _s12 = buf_set_byte(b, 5063, 114) in
  let _s13 = buf_set_byte(b, 5064, 116) in
  let _s14 = buf_set_byte(b, 5065, 101) in
  let _s15 = buf_set_byte(b, 5066, 100) in
  let _s16 = buf_set_byte(b, 5067, 95) in
  let _s17 = buf_set_byte(b, 5068, 116) in
  let _s18 = buf_set_byte(b, 5069, 114) in
  let _s19 = buf_set_byte(b, 5070, 97) in
  let _s20 = buf_set_byte(b, 5071, 110) in
  let _s21 = buf_set_byte(b, 5072, 115) in
  let _s22 = buf_set_byte(b, 5073, 102) in
  let _s23 = buf_set_byte(b, 5074, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_32(b:int) -> int =
  let _s0 = buf_set_byte(b, 5075, 114) in
  let _s1 = buf_set_byte(b, 5076, 95) in
  let _s2 = buf_set_byte(b, 5077, 101) in
  let _s3 = buf_set_byte(b, 5078, 110) in
  let _s4 = buf_set_byte(b, 5079, 99) in
  let _s5 = buf_set_byte(b, 5080, 111) in
  let _s6 = buf_set_byte(b, 5081, 100) in
  let _s7 = buf_set_byte(b, 5082, 105) in
  let _s8 = buf_set_byte(b, 5083, 110) in
  let _s9 = buf_set_byte(b, 5084, 103) in
  let _s10 = buf_set_byte(b, 5088, 109) in
  let _s11 = buf_set_byte(b, 5089, 105) in
  let _s12 = buf_set_byte(b, 5090, 115) in
  let _s13 = buf_set_byte(b, 5091, 115) in
  let _s14 = buf_set_byte(b, 5092, 105) in
  let _s15 = buf_set_byte(b, 5093, 110) in
  let _s16 = buf_set_byte(b, 5094, 103) in
  let _s17 = buf_set_byte(b, 5095, 95) in
  let _s18 = buf_set_byte(b, 5096, 104) in
  let _s19 = buf_set_byte(b, 5097, 111) in
  let _s20 = buf_set_byte(b, 5098, 115) in
  let _s21 = buf_set_byte(b, 5099, 116) in
  let _s22 = buf_set_byte(b, 5100, 95) in
  let _s23 = buf_set_byte(b, 5101, 104) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_33(b:int) -> int =
  let _s0 = buf_set_byte(b, 5102, 101) in
  let _s1 = buf_set_byte(b, 5103, 97) in
  let _s2 = buf_set_byte(b, 5104, 100) in
  let _s3 = buf_set_byte(b, 5105, 101) in
  let _s4 = buf_set_byte(b, 5106, 114) in
  let _s5 = buf_set_byte(b, 5112, 105) in
  let _s6 = buf_set_byte(b, 5113, 110) in
  let _s7 = buf_set_byte(b, 5114, 99) in
  let _s8 = buf_set_byte(b, 5115, 111) in
  let _s9 = buf_set_byte(b, 5116, 109) in
  let _s10 = buf_set_byte(b, 5117, 112) in
  let _s11 = buf_set_byte(b, 5118, 108) in
  let _s12 = buf_set_byte(b, 5119, 101) in
  let _s13 = buf_set_byte(b, 5120, 116) in
  let _s14 = buf_set_byte(b, 5121, 101) in
  let _s15 = buf_set_byte(b, 5122, 95) in
  let _s16 = buf_set_byte(b, 5123, 99) in
  let _s17 = buf_set_byte(b, 5124, 104) in
  let _s18 = buf_set_byte(b, 5125, 117) in
  let _s19 = buf_set_byte(b, 5126, 110) in
  let _s20 = buf_set_byte(b, 5127, 107) in
  let _s21 = buf_set_byte(b, 5128, 95) in
  let _s22 = buf_set_byte(b, 5129, 115) in
  let _s23 = buf_set_byte(b, 5130, 105) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_34(b:int) -> int =
  let _s0 = buf_set_byte(b, 5131, 122) in
  let _s1 = buf_set_byte(b, 5132, 101) in
  let _s2 = buf_set_byte(b, 5136, 105) in
  let _s3 = buf_set_byte(b, 5137, 110) in
  let _s4 = buf_set_byte(b, 5138, 118) in
  let _s5 = buf_set_byte(b, 5139, 97) in
  let _s6 = buf_set_byte(b, 5140, 108) in
  let _s7 = buf_set_byte(b, 5141, 105) in
  let _s8 = buf_set_byte(b, 5142, 100) in
  let _s9 = buf_set_byte(b, 5143, 95) in
  let _s10 = buf_set_byte(b, 5144, 99) in
  let _s11 = buf_set_byte(b, 5145, 104) in
  let _s12 = buf_set_byte(b, 5146, 117) in
  let _s13 = buf_set_byte(b, 5147, 110) in
  let _s14 = buf_set_byte(b, 5148, 107) in
  let _s15 = buf_set_byte(b, 5149, 95) in
  let _s16 = buf_set_byte(b, 5150, 99) in
  let _s17 = buf_set_byte(b, 5151, 114) in
  let _s18 = buf_set_byte(b, 5152, 108) in
  let _s19 = buf_set_byte(b, 5153, 102) in
  let _s20 = buf_set_byte(b, 5160, 105) in
  let _s21 = buf_set_byte(b, 5161, 110) in
  let _s22 = buf_set_byte(b, 5162, 118) in
  let _s23 = buf_set_byte(b, 5163, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_35(b:int) -> int =
  let _s0 = buf_set_byte(b, 5164, 108) in
  let _s1 = buf_set_byte(b, 5165, 105) in
  let _s2 = buf_set_byte(b, 5166, 100) in
  let _s3 = buf_set_byte(b, 5167, 95) in
  let _s4 = buf_set_byte(b, 5168, 99) in
  let _s5 = buf_set_byte(b, 5169, 104) in
  let _s6 = buf_set_byte(b, 5170, 117) in
  let _s7 = buf_set_byte(b, 5171, 110) in
  let _s8 = buf_set_byte(b, 5172, 107) in
  let _s9 = buf_set_byte(b, 5173, 95) in
  let _s10 = buf_set_byte(b, 5174, 115) in
  let _s11 = buf_set_byte(b, 5175, 105) in
  let _s12 = buf_set_byte(b, 5176, 122) in
  let _s13 = buf_set_byte(b, 5177, 101) in
  let _s14 = buf_set_byte(b, 5184, 99) in
  let _s15 = buf_set_byte(b, 5185, 104) in
  let _s16 = buf_set_byte(b, 5186, 117) in
  let _s17 = buf_set_byte(b, 5187, 110) in
  let _s18 = buf_set_byte(b, 5188, 107) in
  let _s19 = buf_set_byte(b, 5189, 95) in
  let _s20 = buf_set_byte(b, 5190, 115) in
  let _s21 = buf_set_byte(b, 5191, 105) in
  let _s22 = buf_set_byte(b, 5192, 122) in
  let _s23 = buf_set_byte(b, 5193, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_36(b:int) -> int =
  let _s0 = buf_set_byte(b, 5194, 95) in
  let _s1 = buf_set_byte(b, 5195, 111) in
  let _s2 = buf_set_byte(b, 5196, 118) in
  let _s3 = buf_set_byte(b, 5197, 101) in
  let _s4 = buf_set_byte(b, 5198, 114) in
  let _s5 = buf_set_byte(b, 5199, 102) in
  let _s6 = buf_set_byte(b, 5200, 108) in
  let _s7 = buf_set_byte(b, 5201, 111) in
  let _s8 = buf_set_byte(b, 5202, 119) in
  let _s9 = buf_set_byte(b, 5208, 101) in
  let _s10 = buf_set_byte(b, 5209, 109) in
  let _s11 = buf_set_byte(b, 5210, 112) in
  let _s12 = buf_set_byte(b, 5211, 116) in
  let _s13 = buf_set_byte(b, 5212, 121) in
  let _s14 = buf_set_byte(b, 5213, 95) in
  let _s15 = buf_set_byte(b, 5214, 99) in
  let _s16 = buf_set_byte(b, 5215, 104) in
  let _s17 = buf_set_byte(b, 5216, 117) in
  let _s18 = buf_set_byte(b, 5217, 110) in
  let _s19 = buf_set_byte(b, 5218, 107) in
  let _s20 = buf_set_byte(b, 5219, 95) in
  let _s21 = buf_set_byte(b, 5220, 115) in
  let _s22 = buf_set_byte(b, 5221, 105) in
  let _s23 = buf_set_byte(b, 5222, 122) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_37(b:int) -> int =
  let _s0 = buf_set_byte(b, 5223, 101) in
  let _s1 = buf_set_byte(b, 5232, 105) in
  let _s2 = buf_set_byte(b, 5233, 110) in
  let _s3 = buf_set_byte(b, 5234, 99) in
  let _s4 = buf_set_byte(b, 5235, 111) in
  let _s5 = buf_set_byte(b, 5236, 109) in
  let _s6 = buf_set_byte(b, 5237, 112) in
  let _s7 = buf_set_byte(b, 5238, 108) in
  let _s8 = buf_set_byte(b, 5239, 101) in
  let _s9 = buf_set_byte(b, 5240, 116) in
  let _s10 = buf_set_byte(b, 5241, 101) in
  let _s11 = buf_set_byte(b, 5242, 95) in
  let _s12 = buf_set_byte(b, 5243, 116) in
  let _s13 = buf_set_byte(b, 5244, 114) in
  let _s14 = buf_set_byte(b, 5245, 97) in
  let _s15 = buf_set_byte(b, 5246, 105) in
  let _s16 = buf_set_byte(b, 5247, 108) in
  let _s17 = buf_set_byte(b, 5248, 101) in
  let _s18 = buf_set_byte(b, 5249, 114) in
  let _s19 = buf_set_byte(b, 5250, 115) in
  let _s20 = buf_set_byte(b, 5256, 105) in
  let _s21 = buf_set_byte(b, 5257, 110) in
  let _s22 = buf_set_byte(b, 5258, 118) in
  let _s23 = buf_set_byte(b, 5259, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_38(b:int) -> int =
  let _s0 = buf_set_byte(b, 5260, 108) in
  let _s1 = buf_set_byte(b, 5261, 105) in
  let _s2 = buf_set_byte(b, 5262, 100) in
  let _s3 = buf_set_byte(b, 5263, 95) in
  let _s4 = buf_set_byte(b, 5264, 116) in
  let _s5 = buf_set_byte(b, 5265, 114) in
  let _s6 = buf_set_byte(b, 5266, 97) in
  let _s7 = buf_set_byte(b, 5267, 105) in
  let _s8 = buf_set_byte(b, 5268, 108) in
  let _s9 = buf_set_byte(b, 5269, 101) in
  let _s10 = buf_set_byte(b, 5270, 114) in
  let _s11 = buf_set_byte(b, 5271, 95) in
  let _s12 = buf_set_byte(b, 5272, 99) in
  let _s13 = buf_set_byte(b, 5273, 114) in
  let _s14 = buf_set_byte(b, 5274, 108) in
  let _s15 = buf_set_byte(b, 5275, 102) in
  let _s16 = buf_set_byte(b, 5280, 105) in
  let _s17 = buf_set_byte(b, 5281, 110) in
  let _s18 = buf_set_byte(b, 5282, 99) in
  let _s19 = buf_set_byte(b, 5283, 111) in
  let _s20 = buf_set_byte(b, 5284, 109) in
  let _s21 = buf_set_byte(b, 5285, 112) in
  let _s22 = buf_set_byte(b, 5286, 108) in
  let _s23 = buf_set_byte(b, 5287, 101) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_39(b:int) -> int =
  let _s0 = buf_set_byte(b, 5288, 116) in
  let _s1 = buf_set_byte(b, 5289, 101) in
  let _s2 = buf_set_byte(b, 5290, 95) in
  let _s3 = buf_set_byte(b, 5291, 99) in
  let _s4 = buf_set_byte(b, 5292, 104) in
  let _s5 = buf_set_byte(b, 5293, 117) in
  let _s6 = buf_set_byte(b, 5294, 110) in
  let _s7 = buf_set_byte(b, 5295, 107) in
  let _s8 = buf_set_byte(b, 5296, 95) in
  let _s9 = buf_set_byte(b, 5297, 100) in
  let _s10 = buf_set_byte(b, 5298, 97) in
  let _s11 = buf_set_byte(b, 5299, 116) in
  let _s12 = buf_set_byte(b, 5300, 97) in
  let _s13 = buf_set_byte(b, 5304, 98) in
  let _s14 = buf_set_byte(b, 5305, 111) in
  let _s15 = buf_set_byte(b, 5306, 100) in
  let _s16 = buf_set_byte(b, 5307, 121) in
  let _s17 = buf_set_byte(b, 5308, 95) in
  let _s18 = buf_set_byte(b, 5309, 116) in
  let _s19 = buf_set_byte(b, 5310, 111) in
  let _s20 = buf_set_byte(b, 5311, 111) in
  let _s21 = buf_set_byte(b, 5312, 95) in
  let _s22 = buf_set_byte(b, 5313, 108) in
  let _s23 = buf_set_byte(b, 5314, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_40(b:int) -> int =
  let _s0 = buf_set_byte(b, 5315, 114) in
  let _s1 = buf_set_byte(b, 5316, 103) in
  let _s2 = buf_set_byte(b, 5317, 101) in
  let _s3 = buf_set_byte(b, 5320, 109) in
  let _s4 = buf_set_byte(b, 5321, 105) in
  let _s5 = buf_set_byte(b, 5322, 115) in
  let _s6 = buf_set_byte(b, 5323, 115) in
  let _s7 = buf_set_byte(b, 5324, 105) in
  let _s8 = buf_set_byte(b, 5325, 110) in
  let _s9 = buf_set_byte(b, 5326, 103) in
  let _s10 = buf_set_byte(b, 5327, 95) in
  let _s11 = buf_set_byte(b, 5328, 99) in
  let _s12 = buf_set_byte(b, 5329, 104) in
  let _s13 = buf_set_byte(b, 5330, 117) in
  let _s14 = buf_set_byte(b, 5331, 110) in
  let _s15 = buf_set_byte(b, 5332, 107) in
  let _s16 = buf_set_byte(b, 5333, 95) in
  let _s17 = buf_set_byte(b, 5334, 116) in
  let _s18 = buf_set_byte(b, 5335, 101) in
  let _s19 = buf_set_byte(b, 5336, 114) in
  let _s20 = buf_set_byte(b, 5337, 109) in
  let _s21 = buf_set_byte(b, 5338, 105) in
  let _s22 = buf_set_byte(b, 5339, 110) in
  let _s23 = buf_set_byte(b, 5340, 97) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_41(b:int) -> int =
  let _s0 = buf_set_byte(b, 5341, 116) in
  let _s1 = buf_set_byte(b, 5342, 111) in
  let _s2 = buf_set_byte(b, 5343, 114) in
  let _s3 = buf_set_byte(b, 5352, 105) in
  let _s4 = buf_set_byte(b, 5353, 110) in
  let _s5 = buf_set_byte(b, 5354, 99) in
  let _s6 = buf_set_byte(b, 5355, 111) in
  let _s7 = buf_set_byte(b, 5356, 109) in
  let _s8 = buf_set_byte(b, 5357, 112) in
  let _s9 = buf_set_byte(b, 5358, 108) in
  let _s10 = buf_set_byte(b, 5359, 101) in
  let _s11 = buf_set_byte(b, 5360, 116) in
  let _s12 = buf_set_byte(b, 5361, 101) in
  let _s13 = buf_set_byte(b, 5362, 95) in
  let _s14 = buf_set_byte(b, 5363, 98) in
  let _s15 = buf_set_byte(b, 5364, 111) in
  let _s16 = buf_set_byte(b, 5365, 100) in
  let _s17 = buf_set_byte(b, 5366, 121) in
  let _s18 = buf_set_byte(b, 5368, 111) in
  let _s19 = buf_set_byte(b, 5369, 117) in
  let _s20 = buf_set_byte(b, 5370, 116) in
  let _s21 = buf_set_byte(b, 5371, 95) in
  let _s22 = buf_set_byte(b, 5372, 111) in
  let _s23 = buf_set_byte(b, 5373, 118) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5 + _s6 + _s7 + _s8 + _s9 + _s10 + _s11 + _s12 + _s13 + _s14 + _s15 + _s16 + _s17 + _s18 + _s19 + _s20 + _s21 + _s22 + _s23) != 999999999 ? b : b;

effect(mmap)
fn init_l_42(b:int) -> int =
  let _s0 = buf_set_byte(b, 5374, 101) in
  let _s1 = buf_set_byte(b, 5375, 114) in
  let _s2 = buf_set_byte(b, 5376, 102) in
  let _s3 = buf_set_byte(b, 5377, 108) in
  let _s4 = buf_set_byte(b, 5378, 111) in
  let _s5 = buf_set_byte(b, 5379, 119) in
  (_s0 + _s1 + _s2 + _s3 + _s4 + _s5) != 999999999 ? b : b;

effect(mmap)
fn init_all_lits(b:int) -> int =
  let b0 = init_l_0(b) in
  let b1 = init_l_1(b0) in
  let b2 = init_l_2(b1) in
  let b3 = init_l_3(b2) in
  let b4 = init_l_4(b3) in
  let b5 = init_l_5(b4) in
  let b6 = init_l_6(b5) in
  let b7 = init_l_7(b6) in
  let b8 = init_l_8(b7) in
  let b9 = init_l_9(b8) in
  let b10 = init_l_10(b9) in
  let b11 = init_l_11(b10) in
  let b12 = init_l_12(b11) in
  let b13 = init_l_13(b12) in
  let b14 = init_l_14(b13) in
  let b15 = init_l_15(b14) in
  let b16 = init_l_16(b15) in
  let b17 = init_l_17(b16) in
  let b18 = init_l_18(b17) in
  let b19 = init_l_19(b18) in
  let b20 = init_l_20(b19) in
  let b21 = init_l_21(b20) in
  let b22 = init_l_22(b21) in
  let b23 = init_l_23(b22) in
  let b24 = init_l_24(b23) in
  let b25 = init_l_25(b24) in
  let b26 = init_l_26(b25) in
  let b27 = init_l_27(b26) in
  let b28 = init_l_28(b27) in
  let b29 = init_l_29(b28) in
  let b30 = init_l_30(b29) in
  let b31 = init_l_31(b30) in
  let b32 = init_l_32(b31) in
  let b33 = init_l_33(b32) in
  let b34 = init_l_34(b33) in
  let b35 = init_l_35(b34) in
  let b36 = init_l_36(b35) in
  let b37 = init_l_37(b36) in
  let b38 = init_l_38(b37) in
  let b39 = init_l_39(b38) in
  let b40 = init_l_40(b39) in
  let b41 = init_l_41(b40) in
  let b42 = init_l_42(b41) in
  b42;

// --- Memory copy & equality ---
effect(mmap)
fn mem_copy_step(b:int, i:int) -> int =
  buf_set_byte(b, rd64(b, 64) + i, buf_byte(b, rd64(b, 72) + i)) != 999999999 ? b : b;

effect(mmap)
fn mem_copy(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? b : (
    let z = wr64(b, 64, dst) + wr64(b, 72, src) in
    z != 999999999 ? iterate(mem_copy_step, n, b) : b
  );

effect(mmap)
fn mem_eq_step(b:int, i:int) -> int =
  rd64(b, 104) == 0 ? b : (
    buf_byte(b, rd64(b, 88) + i) != buf_byte(b, rd64(b, 96) + i) ? (
      wr64(b, 104, 0) != 999999999 ? b : b
    ) : b
  );

effect(mmap)
fn mem_eq_n(b:int, a_off:int, a_len:int, b_off:int, b_len:int) -> int =
  a_len != b_len ? 0 : (
    let z = wr64(b, 88, a_off) + wr64(b, 96, b_off) + wr64(b, 104, 1) in
    let b1 = z != 999999999 ? iterate(mem_eq_step, a_len, b) : b in
    rd64(b1, 104)
  );

effect(mmap)
fn ci_eq_step(b:int, i:int) -> int =
  rd64(b, 104) == 0 ? b : (
    ascii_lower(buf_byte(b, rd64(b, 88) + i)) != ascii_lower(buf_byte(b, rd64(b, 96) + i)) ? (
      wr64(b, 104, 0) != 999999999 ? b : b
    ) : b
  );

effect(mmap)
