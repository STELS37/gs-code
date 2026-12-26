// Pure-GS zero-libc policy core for scripts/gs-anticopy-gate.sh
effect(write)
fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

fn rd64(b:int, off:int) -> int =
  let b0 = buf_byte(b, off) in
  let b1 = buf_byte(b, off + 1) in
  let b2 = buf_byte(b, off + 2) in
  let b3 = buf_byte(b, off + 3) in
  let b4 = buf_byte(b, off + 4) in
  let b5 = buf_byte(b, off + 5) in
  let b6 = buf_byte(b, off + 6) in
  let b7 = buf_byte(b, off + 7) in
  b0 | (b1 << 8) | (b2 << 16) | (b3 << 24) | (b4 << 32) | (b5 << 40) | (b6 << 48) | (b7 << 56);

fn wr64(b:int, off:int, v:int) -> int =
  let s0 = buf_set_byte(b, off, v & 255) in
  let s1 = buf_set_byte(b, off + 1, (v >> 8) & 255) in
  let s2 = buf_set_byte(b, off + 2, (v >> 16) & 255) in
  let s3 = buf_set_byte(b, off + 3, (v >> 24) & 255) in
  let s4 = buf_set_byte(b, off + 4, (v >> 32) & 255) in
  let s5 = buf_set_byte(b, off + 5, (v >> 40) & 255) in
  let s6 = buf_set_byte(b, off + 6, (v >> 48) & 255) in
  let s7 = buf_set_byte(b, off + 7, (v >> 56) & 255) in
  (s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7) != 999999999 ? b : b;

fn step_parse_nn(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 32), i) in
    c == 0 ? (let _d = wr64(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = rd64(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = wr64(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = wr64(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = wr64(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

fn parse_nn(b:int, arg_idx:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 8, 0) + wr64(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && rd64(b, 8) == 1) ? rd64(b, 0) : (0 - 1);

fn step_cmp_str(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(rd64(b, 32), i) in
    let c2 = buf_byte(b, rd64(b, 40) + i) in
    c1 != c2 ? (let _u = wr64(b, 16, 1) + wr64(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = wr64(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

fn eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = wr64(b, 8, 0) in
  let z1 = wr64(z0, 16, 0) in
  let z2 = wr64(z1, 32, arg_idx) in
  let z3 = wr64(z2, 40, soff) in
  let z4 = iterate(step_cmp_str, 64, z3) in
  (z4 != 999999999 && rd64(b, 16) == 0 && rd64(b, 8) == 1) ? 1 : 0;

fn step_pref_str(b:int, i:int) -> int =
  let done = rd64(b, 8) in
  done != 0 ? b : (
    let c2 = buf_byte(b, rd64(b, 40) + i) in
    c2 == 0 ? (let _d = wr64(b, 8, 1) in _d != 999999999 ? b : b) : (
      let c1 = cli_argv_byte(rd64(b, 32), i) in
      c1 != c2 ? (let _u = wr64(b, 16, 1) + wr64(b, 8, 1) in _u != 999999999 ? b : b) : b
    )
  );

fn pref_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = wr64(b, 8, 0) in
  let z1 = wr64(z0, 16, 0) in
  let z2 = wr64(z1, 32, arg_idx) in
  let z3 = wr64(z2, 40, soff) in
  let z4 = iterate(step_pref_str, 64, z3) in
  (z4 != 999999999 && rd64(b, 16) == 0 && rd64(b, 8) == 1) ? 1 : 0;

effect(write)
fn emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 65) + buf_set_byte(b, 4100, 78) + buf_set_byte(b, 4101, 84) + buf_set_byte(b, 4102, 73) + buf_set_byte(b, 4103, 67) + buf_set_byte(b, 4104, 79) + buf_set_byte(b, 4105, 80) + buf_set_byte(b, 4106, 89) + buf_set_byte(b, 4107, 95) + buf_set_byte(b, 4108, 80) + buf_set_byte(b, 4109, 79) + buf_set_byte(b, 4110, 76) + buf_set_byte(b, 4111, 73) + buf_set_byte(b, 4112, 67) + buf_set_byte(b, 4113, 89) + buf_set_byte(b, 4114, 95) + buf_set_byte(b, 4115, 83) + buf_set_byte(b, 4116, 69) + buf_set_byte(b, 4117, 76) + buf_set_byte(b, 4118, 70) + buf_set_byte(b, 4119, 84) + buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 84) + buf_set_byte(b, 4123, 61) + buf_set_byte(b, 4124, 80) + buf_set_byte(b, 4125, 65) + buf_set_byte(b, 4126, 83) + buf_set_byte(b, 4127, 83) + buf_set_byte(b, 4128, 32) + buf_set_byte(b, 4129, 112) + buf_set_byte(b, 4130, 97) + buf_set_byte(b, 4131, 115) + buf_set_byte(b, 4132, 115) + buf_set_byte(b, 4133, 61) + buf_set_byte(b, 4134, 49) + buf_set_byte(b, 4135, 52) + buf_set_byte(b, 4136, 32) + buf_set_byte(b, 4137, 102) + buf_set_byte(b, 4138, 97) + buf_set_byte(b, 4139, 105) + buf_set_byte(b, 4140, 108) + buf_set_byte(b, 4141, 61) + buf_set_byte(b, 4142, 48) + buf_set_byte(b, 4143, 10) in
  let _s_pass = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 65) + buf_set_byte(b, 4164, 78) + buf_set_byte(b, 4165, 84) + buf_set_byte(b, 4166, 73) + buf_set_byte(b, 4167, 67) + buf_set_byte(b, 4168, 79) + buf_set_byte(b, 4169, 80) + buf_set_byte(b, 4170, 89) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 76) + buf_set_byte(b, 4175, 73) + buf_set_byte(b, 4176, 67) + buf_set_byte(b, 4177, 89) + buf_set_byte(b, 4178, 61) + buf_set_byte(b, 4179, 80) + buf_set_byte(b, 4180, 65) + buf_set_byte(b, 4181, 83) + buf_set_byte(b, 4182, 83) + buf_set_byte(b, 4183, 10) in
  let _s_err_stray = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 65) + buf_set_byte(b, 4196, 78) + buf_set_byte(b, 4197, 84) + buf_set_byte(b, 4198, 73) + buf_set_byte(b, 4199, 67) + buf_set_byte(b, 4200, 79) + buf_set_byte(b, 4201, 80) + buf_set_byte(b, 4202, 89) + buf_set_byte(b, 4203, 95) + buf_set_byte(b, 4204, 80) + buf_set_byte(b, 4205, 79) + buf_set_byte(b, 4206, 76) + buf_set_byte(b, 4207, 73) + buf_set_byte(b, 4208, 67) + buf_set_byte(b, 4209, 89) + buf_set_byte(b, 4210, 61) + buf_set_byte(b, 4211, 70) + buf_set_byte(b, 4212, 65) + buf_set_byte(b, 4213, 73) + buf_set_byte(b, 4214, 76) + buf_set_byte(b, 4215, 32) + buf_set_byte(b, 4216, 69) + buf_set_byte(b, 4217, 82) + buf_set_byte(b, 4218, 82) + buf_set_byte(b, 4219, 95) + buf_set_byte(b, 4220, 83) + buf_set_byte(b, 4221, 84) + buf_set_byte(b, 4222, 82) + buf_set_byte(b, 4223, 65) + buf_set_byte(b, 4224, 89) + buf_set_byte(b, 4225, 10) in
  let _s_err_mjs = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 65) + buf_set_byte(b, 4244, 78) + buf_set_byte(b, 4245, 84) + buf_set_byte(b, 4246, 73) + buf_set_byte(b, 4247, 67) + buf_set_byte(b, 4248, 79) + buf_set_byte(b, 4249, 80) + buf_set_byte(b, 4250, 89) + buf_set_byte(b, 4251, 95) + buf_set_byte(b, 4252, 80) + buf_set_byte(b, 4253, 79) + buf_set_byte(b, 4254, 76) + buf_set_byte(b, 4255, 73) + buf_set_byte(b, 4256, 67) + buf_set_byte(b, 4257, 89) + buf_set_byte(b, 4258, 61) + buf_set_byte(b, 4259, 70) + buf_set_byte(b, 4260, 65) + buf_set_byte(b, 4261, 73) + buf_set_byte(b, 4262, 76) + buf_set_byte(b, 4263, 32) + buf_set_byte(b, 4264, 69) + buf_set_byte(b, 4265, 82) + buf_set_byte(b, 4266, 82) + buf_set_byte(b, 4267, 95) + buf_set_byte(b, 4268, 83) + buf_set_byte(b, 4269, 67) + buf_set_byte(b, 4270, 82) + buf_set_byte(b, 4271, 73) + buf_set_byte(b, 4272, 80) + buf_set_byte(b, 4273, 84) + buf_set_byte(b, 4274, 83) + buf_set_byte(b, 4275, 95) + buf_set_byte(b, 4276, 77) + buf_set_byte(b, 4277, 74) + buf_set_byte(b, 4278, 83) + buf_set_byte(b, 4279, 10) in
  let _s_err_dup = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 65) + buf_set_byte(b, 4292, 78) + buf_set_byte(b, 4293, 84) + buf_set_byte(b, 4294, 73) + buf_set_byte(b, 4295, 67) + buf_set_byte(b, 4296, 79) + buf_set_byte(b, 4297, 80) + buf_set_byte(b, 4298, 89) + buf_set_byte(b, 4299, 95) + buf_set_byte(b, 4300, 80) + buf_set_byte(b, 4301, 79) + buf_set_byte(b, 4302, 76) + buf_set_byte(b, 4303, 73) + buf_set_byte(b, 4304, 67) + buf_set_byte(b, 4305, 89) + buf_set_byte(b, 4306, 61) + buf_set_byte(b, 4307, 70) + buf_set_byte(b, 4308, 65) + buf_set_byte(b, 4309, 73) + buf_set_byte(b, 4310, 76) + buf_set_byte(b, 4311, 32) + buf_set_byte(b, 4312, 69) + buf_set_byte(b, 4313, 82) + buf_set_byte(b, 4314, 82) + buf_set_byte(b, 4315, 95) + buf_set_byte(b, 4316, 68) + buf_set_byte(b, 4317, 85) + buf_set_byte(b, 4318, 80) + buf_set_byte(b, 4319, 95) + buf_set_byte(b, 4320, 71) + buf_set_byte(b, 4321, 83) + buf_set_byte(b, 4322, 10) in
  let _s_err_mir = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 65) + buf_set_byte(b, 4340, 78) + buf_set_byte(b, 4341, 84) + buf_set_byte(b, 4342, 73) + buf_set_byte(b, 4343, 67) + buf_set_byte(b, 4344, 79) + buf_set_byte(b, 4345, 80) + buf_set_byte(b, 4346, 89) + buf_set_byte(b, 4347, 95) + buf_set_byte(b, 4348, 80) + buf_set_byte(b, 4349, 79) + buf_set_byte(b, 4350, 76) + buf_set_byte(b, 4351, 73) + buf_set_byte(b, 4352, 67) + buf_set_byte(b, 4353, 89) + buf_set_byte(b, 4354, 61) + buf_set_byte(b, 4355, 70) + buf_set_byte(b, 4356, 65) + buf_set_byte(b, 4357, 73) + buf_set_byte(b, 4358, 76) + buf_set_byte(b, 4359, 32) + buf_set_byte(b, 4360, 69) + buf_set_byte(b, 4361, 82) + buf_set_byte(b, 4362, 82) + buf_set_byte(b, 4363, 95) + buf_set_byte(b, 4364, 77) + buf_set_byte(b, 4365, 73) + buf_set_byte(b, 4366, 82) + buf_set_byte(b, 4367, 82) + buf_set_byte(b, 4368, 79) + buf_set_byte(b, 4369, 82) + buf_set_byte(b, 4370, 95) + buf_set_byte(b, 4371, 68) + buf_set_byte(b, 4372, 82) + buf_set_byte(b, 4373, 73) + buf_set_byte(b, 4374, 70) + buf_set_byte(b, 4375, 84) + buf_set_byte(b, 4376, 10) in
  let _s_err_sums = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 65) + buf_set_byte(b, 4388, 78) + buf_set_byte(b, 4389, 84) + buf_set_byte(b, 4390, 73) + buf_set_byte(b, 4391, 67) + buf_set_byte(b, 4392, 79) + buf_set_byte(b, 4393, 80) + buf_set_byte(b, 4394, 89) + buf_set_byte(b, 4395, 95) + buf_set_byte(b, 4396, 80) + buf_set_byte(b, 4397, 79) + buf_set_byte(b, 4398, 76) + buf_set_byte(b, 4399, 73) + buf_set_byte(b, 4400, 67) + buf_set_byte(b, 4401, 89) + buf_set_byte(b, 4402, 61) + buf_set_byte(b, 4403, 70) + buf_set_byte(b, 4404, 65) + buf_set_byte(b, 4405, 73) + buf_set_byte(b, 4406, 76) + buf_set_byte(b, 4407, 32) + buf_set_byte(b, 4408, 69) + buf_set_byte(b, 4409, 82) + buf_set_byte(b, 4410, 82) + buf_set_byte(b, 4411, 95) + buf_set_byte(b, 4412, 83) + buf_set_byte(b, 4413, 85) + buf_set_byte(b, 4414, 77) + buf_set_byte(b, 4415, 83) + buf_set_byte(b, 4416, 10) in
  let _s_err_sem = buf_set_byte(b, 4432, 71) + buf_set_byte(b, 4433, 83) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 65) + buf_set_byte(b, 4436, 78) + buf_set_byte(b, 4437, 84) + buf_set_byte(b, 4438, 73) + buf_set_byte(b, 4439, 67) + buf_set_byte(b, 4440, 79) + buf_set_byte(b, 4441, 80) + buf_set_byte(b, 4442, 89) + buf_set_byte(b, 4443, 95) + buf_set_byte(b, 4444, 80) + buf_set_byte(b, 4445, 79) + buf_set_byte(b, 4446, 76) + buf_set_byte(b, 4447, 73) + buf_set_byte(b, 4448, 67) + buf_set_byte(b, 4449, 89) + buf_set_byte(b, 4450, 61) + buf_set_byte(b, 4451, 70) + buf_set_byte(b, 4452, 65) + buf_set_byte(b, 4453, 73) + buf_set_byte(b, 4454, 76) + buf_set_byte(b, 4455, 32) + buf_set_byte(b, 4456, 69) + buf_set_byte(b, 4457, 82) + buf_set_byte(b, 4458, 82) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 83) + buf_set_byte(b, 4461, 69) + buf_set_byte(b, 4462, 77) + buf_set_byte(b, 4463, 95) + buf_set_byte(b, 4464, 68) + buf_set_byte(b, 4465, 85) + buf_set_byte(b, 4466, 80) + buf_set_byte(b, 4467, 83) + buf_set_byte(b, 4468, 10) in
  let _s_err_arg = buf_set_byte(b, 4480, 69) + buf_set_byte(b, 4481, 82) + buf_set_byte(b, 4482, 82) + buf_set_byte(b, 4483, 95) + buf_set_byte(b, 4484, 73) + buf_set_byte(b, 4485, 78) + buf_set_byte(b, 4486, 86) + buf_set_byte(b, 4487, 65) + buf_set_byte(b, 4488, 76) + buf_set_byte(b, 4489, 73) + buf_set_byte(b, 4490, 68) + buf_set_byte(b, 4491, 95) + buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 82) + buf_set_byte(b, 4494, 71) + buf_set_byte(b, 4495, 10) in
  let _s_flag_st = buf_set_byte(b, 4512, 45) + buf_set_byte(b, 4513, 45) + buf_set_byte(b, 4514, 115) + buf_set_byte(b, 4515, 101) + buf_set_byte(b, 4516, 108) + buf_set_byte(b, 4517, 102) + buf_set_byte(b, 4518, 116) + buf_set_byte(b, 4519, 101) + buf_set_byte(b, 4520, 115) + buf_set_byte(b, 4521, 116) + buf_set_byte(b, 4522, 0) in
  let _s_flag_gate = buf_set_byte(b, 4528, 45) + buf_set_byte(b, 4529, 45) + buf_set_byte(b, 4530, 103) + buf_set_byte(b, 4531, 97) + buf_set_byte(b, 4532, 116) + buf_set_byte(b, 4533, 101) + buf_set_byte(b, 4534, 0) in
  (_s_selftest_ok + _s_pass + _s_err_stray + _s_err_mjs + _s_err_dup + _s_err_mir + _s_err_sums + _s_err_sem + _s_err_arg + _s_flag_st + _s_flag_gate) != 999999999 ? b : b;

fn ac_gate(stray:int, mjs:int, dup:int, mir:int, sok:int, stot:int, sem:int, smax:int) -> int =
  stray != 0 ? 1 :
  (mjs != 0 ? 2 :
  (dup != 0 ? 3 :
  (mir != 0 ? 4 :
  ((stot <= 0 || sok != stot) ? 5 :
  (sem > smax ? 6 : 0)))));

fn ac_selftest() -> int =
  (ac_gate(0, 0, 0, 0, 4, 4, 23, 23) == 0 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 4, 4, 20, 23) == 0 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 4, 4, 0, 23) == 0 ? 1 : 0) +
  (ac_gate(1, 0, 0, 0, 4, 4, 23, 23) == 1 ? 1 : 0) +
  (ac_gate(0, 1, 0, 0, 4, 4, 23, 23) == 2 ? 1 : 0) +
  (ac_gate(0, 0, 1, 0, 4, 4, 23, 23) == 3 ? 1 : 0) +
  (ac_gate(0, 0, 0, 1, 4, 4, 23, 23) == 4 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 3, 4, 23, 23) == 5 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 0, 0, 23, 23) == 5 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 4, 4, 24, 23) == 6 ? 1 : 0) +
  (ac_gate(2, 1, 0, 0, 4, 4, 23, 23) == 1 ? 1 : 0) +
  (ac_gate(0, 2, 1, 0, 4, 4, 23, 23) == 2 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 5, 5, 10, 10) == 0 ? 1 : 0) +
  (ac_gate(0, 0, 0, 0, 5, 5, 11, 10) == 6 ? 1 : 0);

effect(write)
fn emit_ac(b:int, code:int) -> int =
  code == 0 ? emit_str(b, 4160, 24, 0) :
  (code == 1 ? emit_str(b, 4192, 34, 1) :
  (code == 2 ? emit_str(b, 4240, 40, 1) :
  (code == 3 ? emit_str(b, 4288, 35, 1) :
  (code == 4 ? emit_str(b, 4336, 41, 1) :
  (code == 5 ? emit_str(b, 4384, 33, 1) :
  emit_str(b, 4432, 37, 1))))));

effect(write)
fn run_ac_gate(b:int) -> int =
  let stray = parse_nn(b, 2) in
  let mjs = parse_nn(b, 3) in
  let dup = parse_nn(b, 4) in
  let mir = parse_nn(b, 5) in
  let sok = parse_nn(b, 6) in
  let stot = parse_nn(b, 7) in
  let sem = parse_nn(b, 8) in
  let smax = parse_nn(b, 9) in
  (stray < 0 || mjs < 0 || dup < 0 || mir < 0 || sok < 0 || stot < 0 || sem < 0 || smax < 0)
    ? emit_str(b, 4480, 16, 2)
    : emit_ac(b, ac_gate(stray, mjs, dup, mir, sok, stot, sem, smax));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4480, 16, 2) : (
    eq_arg(b, 1, 4512) == 1
      ? (ac_selftest() == 14 ? emit_str(b, 4096, 48, 0) : 1)
      : (eq_arg(b, 1, 4528) == 1 && ac == 10
        ? run_ac_gate(b)
        : emit_str(b, 4480, 16, 2))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
