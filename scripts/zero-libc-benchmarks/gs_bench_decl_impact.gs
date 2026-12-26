// Pure-GS zero-libc port of scripts/zero-libc-benchmarks/gs_bench_decl_impact.c
// Schema: gs-code/declaration-context-benchmark-v1
// Slots (8-byte aligned): 0=val, 8=cnt, 16=done, 24=idx, 32=max_val
// Output digit scratch: 2048..2079 (rev), 2080..2111 (fwd)
effect(write) fn fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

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

fn init_strings(b:int) -> int =
  let _s_p1 = buf_set_byte(b, 4096, 123) + buf_set_byte(b, 4097, 34) + buf_set_byte(b, 4098, 115) + buf_set_byte(b, 4099, 99) + buf_set_byte(b, 4100, 104) + buf_set_byte(b, 4101, 101) + buf_set_byte(b, 4102, 109) + buf_set_byte(b, 4103, 97) + buf_set_byte(b, 4104, 34) + buf_set_byte(b, 4105, 58) + buf_set_byte(b, 4106, 34) + buf_set_byte(b, 4107, 103) + buf_set_byte(b, 4108, 115) + buf_set_byte(b, 4109, 45) + buf_set_byte(b, 4110, 99) + buf_set_byte(b, 4111, 111) + buf_set_byte(b, 4112, 100) + buf_set_byte(b, 4113, 101) + buf_set_byte(b, 4114, 47) + buf_set_byte(b, 4115, 100) + buf_set_byte(b, 4116, 101) + buf_set_byte(b, 4117, 99) + buf_set_byte(b, 4118, 108) + buf_set_byte(b, 4119, 97) + buf_set_byte(b, 4120, 114) + buf_set_byte(b, 4121, 97) + buf_set_byte(b, 4122, 116) + buf_set_byte(b, 4123, 105) + buf_set_byte(b, 4124, 111) + buf_set_byte(b, 4125, 110) + buf_set_byte(b, 4126, 45) + buf_set_byte(b, 4127, 99) + buf_set_byte(b, 4128, 111) + buf_set_byte(b, 4129, 110) + buf_set_byte(b, 4130, 116) + buf_set_byte(b, 4131, 101) + buf_set_byte(b, 4132, 120) + buf_set_byte(b, 4133, 116) + buf_set_byte(b, 4134, 45) + buf_set_byte(b, 4135, 98) + buf_set_byte(b, 4136, 101) + buf_set_byte(b, 4137, 110) + buf_set_byte(b, 4138, 99) + buf_set_byte(b, 4139, 104) + buf_set_byte(b, 4140, 109) + buf_set_byte(b, 4141, 97) + buf_set_byte(b, 4142, 114) + buf_set_byte(b, 4143, 107) + buf_set_byte(b, 4144, 45) + buf_set_byte(b, 4145, 118) + buf_set_byte(b, 4146, 49) + buf_set_byte(b, 4147, 34) + buf_set_byte(b, 4148, 44) + buf_set_byte(b, 4149, 34) + buf_set_byte(b, 4150, 102) + buf_set_byte(b, 4151, 105) + buf_set_byte(b, 4152, 120) + buf_set_byte(b, 4153, 116) + buf_set_byte(b, 4154, 117) + buf_set_byte(b, 4155, 114) + buf_set_byte(b, 4156, 101) + buf_set_byte(b, 4157, 70) + buf_set_byte(b, 4158, 105) + buf_set_byte(b, 4159, 108) + buf_set_byte(b, 4160, 101) + buf_set_byte(b, 4161, 115) + buf_set_byte(b, 4162, 34) + buf_set_byte(b, 4163, 58) + buf_set_byte(b, 4164, 51) + buf_set_byte(b, 4165, 44) + buf_set_byte(b, 4166, 34) + buf_set_byte(b, 4167, 117) + buf_set_byte(b, 4168, 110) + buf_set_byte(b, 4169, 114) + buf_set_byte(b, 4170, 101) + buf_set_byte(b, 4171, 108) + buf_set_byte(b, 4172, 97) + buf_set_byte(b, 4173, 116) + buf_set_byte(b, 4174, 101) + buf_set_byte(b, 4175, 100) + buf_set_byte(b, 4176, 70) + buf_set_byte(b, 4177, 117) + buf_set_byte(b, 4178, 110) + buf_set_byte(b, 4179, 99) + buf_set_byte(b, 4180, 116) + buf_set_byte(b, 4181, 105) + buf_set_byte(b, 4182, 111) + buf_set_byte(b, 4183, 110) + buf_set_byte(b, 4184, 115) + buf_set_byte(b, 4185, 34) + buf_set_byte(b, 4186, 58) in
  let _s_p2 = buf_set_byte(b, 4192, 44) + buf_set_byte(b, 4193, 34) + buf_set_byte(b, 4194, 102) + buf_set_byte(b, 4195, 117) + buf_set_byte(b, 4196, 110) + buf_set_byte(b, 4197, 99) + buf_set_byte(b, 4198, 116) + buf_set_byte(b, 4199, 105) + buf_set_byte(b, 4200, 111) + buf_set_byte(b, 4201, 110) + buf_set_byte(b, 4202, 115) + buf_set_byte(b, 4203, 73) + buf_set_byte(b, 4204, 110) + buf_set_byte(b, 4205, 86) + buf_set_byte(b, 4206, 101) + buf_set_byte(b, 4207, 114) + buf_set_byte(b, 4208, 105) + buf_set_byte(b, 4209, 102) + buf_set_byte(b, 4210, 105) + buf_set_byte(b, 4211, 99) + buf_set_byte(b, 4212, 97) + buf_set_byte(b, 4213, 116) + buf_set_byte(b, 4214, 105) + buf_set_byte(b, 4215, 111) + buf_set_byte(b, 4216, 110) + buf_set_byte(b, 4217, 70) + buf_set_byte(b, 4218, 105) + buf_set_byte(b, 4219, 108) + buf_set_byte(b, 4220, 101) + buf_set_byte(b, 4221, 115) + buf_set_byte(b, 4222, 34) + buf_set_byte(b, 4223, 58) in
  let _s_p3 = buf_set_byte(b, 4224, 44) + buf_set_byte(b, 4225, 34) + buf_set_byte(b, 4226, 102) + buf_set_byte(b, 4227, 111) + buf_set_byte(b, 4228, 99) + buf_set_byte(b, 4229, 117) + buf_set_byte(b, 4230, 115) + buf_set_byte(b, 4231, 101) + buf_set_byte(b, 4232, 100) + buf_set_byte(b, 4233, 70) + buf_set_byte(b, 4234, 117) + buf_set_byte(b, 4235, 110) + buf_set_byte(b, 4236, 99) + buf_set_byte(b, 4237, 116) + buf_set_byte(b, 4238, 105) + buf_set_byte(b, 4239, 111) + buf_set_byte(b, 4240, 110) + buf_set_byte(b, 4241, 67) + buf_set_byte(b, 4242, 97) + buf_set_byte(b, 4243, 110) + buf_set_byte(b, 4244, 100) + buf_set_byte(b, 4245, 105) + buf_set_byte(b, 4246, 100) + buf_set_byte(b, 4247, 97) + buf_set_byte(b, 4248, 116) + buf_set_byte(b, 4249, 101) + buf_set_byte(b, 4250, 115) + buf_set_byte(b, 4251, 34) + buf_set_byte(b, 4252, 58) + buf_set_byte(b, 4253, 51) + buf_set_byte(b, 4254, 44) + buf_set_byte(b, 4255, 34) + buf_set_byte(b, 4256, 99) + buf_set_byte(b, 4257, 111) + buf_set_byte(b, 4258, 110) + buf_set_byte(b, 4259, 116) + buf_set_byte(b, 4260, 101) + buf_set_byte(b, 4261, 120) + buf_set_byte(b, 4262, 116) + buf_set_byte(b, 4263, 67) + buf_set_byte(b, 4264, 111) + buf_set_byte(b, 4265, 117) + buf_set_byte(b, 4266, 110) + buf_set_byte(b, 4267, 116) + buf_set_byte(b, 4268, 82) + buf_set_byte(b, 4269, 97) + buf_set_byte(b, 4270, 116) + buf_set_byte(b, 4271, 105) + buf_set_byte(b, 4272, 111) + buf_set_byte(b, 4273, 34) + buf_set_byte(b, 4274, 58) in
  let _s_p4 = buf_set_byte(b, 4288, 44) + buf_set_byte(b, 4289, 34) + buf_set_byte(b, 4290, 97) + buf_set_byte(b, 4291, 102) + buf_set_byte(b, 4292, 102) + buf_set_byte(b, 4293, 101) + buf_set_byte(b, 4294, 99) + buf_set_byte(b, 4295, 116) + buf_set_byte(b, 4296, 101) + buf_set_byte(b, 4297, 100) + buf_set_byte(b, 4298, 70) + buf_set_byte(b, 4299, 117) + buf_set_byte(b, 4300, 110) + buf_set_byte(b, 4301, 99) + buf_set_byte(b, 4302, 116) + buf_set_byte(b, 4303, 105) + buf_set_byte(b, 4304, 111) + buf_set_byte(b, 4305, 110) + buf_set_byte(b, 4306, 115) + buf_set_byte(b, 4307, 34) + buf_set_byte(b, 4308, 58) + buf_set_byte(b, 4309, 91) + buf_set_byte(b, 4310, 34) + buf_set_byte(b, 4311, 98) + buf_set_byte(b, 4312, 97) + buf_set_byte(b, 4313, 115) + buf_set_byte(b, 4314, 101) + buf_set_byte(b, 4315, 34) + buf_set_byte(b, 4316, 44) + buf_set_byte(b, 4317, 34) + buf_set_byte(b, 4318, 109) + buf_set_byte(b, 4319, 105) + buf_set_byte(b, 4320, 100) + buf_set_byte(b, 4321, 100) + buf_set_byte(b, 4322, 108) + buf_set_byte(b, 4323, 101) + buf_set_byte(b, 4324, 34) + buf_set_byte(b, 4325, 44) + buf_set_byte(b, 4326, 34) + buf_set_byte(b, 4327, 116) + buf_set_byte(b, 4328, 111) + buf_set_byte(b, 4329, 112) + buf_set_byte(b, 4330, 34) + buf_set_byte(b, 4331, 93) + buf_set_byte(b, 4332, 44) + buf_set_byte(b, 4333, 34) + buf_set_byte(b, 4334, 118) + buf_set_byte(b, 4335, 101) + buf_set_byte(b, 4336, 114) + buf_set_byte(b, 4337, 105) + buf_set_byte(b, 4338, 102) + buf_set_byte(b, 4339, 105) + buf_set_byte(b, 4340, 99) + buf_set_byte(b, 4341, 97) + buf_set_byte(b, 4342, 116) + buf_set_byte(b, 4343, 105) + buf_set_byte(b, 4344, 111) + buf_set_byte(b, 4345, 110) + buf_set_byte(b, 4346, 70) + buf_set_byte(b, 4347, 105) + buf_set_byte(b, 4348, 108) + buf_set_byte(b, 4349, 101) + buf_set_byte(b, 4350, 115) + buf_set_byte(b, 4351, 34) + buf_set_byte(b, 4352, 58) + buf_set_byte(b, 4353, 91) + buf_set_byte(b, 4354, 34) + buf_set_byte(b, 4355, 98) + buf_set_byte(b, 4356, 97) + buf_set_byte(b, 4357, 115) + buf_set_byte(b, 4358, 101) + buf_set_byte(b, 4359, 46) + buf_set_byte(b, 4360, 116) + buf_set_byte(b, 4361, 115) + buf_set_byte(b, 4362, 34) + buf_set_byte(b, 4363, 44) + buf_set_byte(b, 4364, 34) + buf_set_byte(b, 4365, 109) + buf_set_byte(b, 4366, 105) + buf_set_byte(b, 4367, 100) + buf_set_byte(b, 4368, 100) + buf_set_byte(b, 4369, 108) + buf_set_byte(b, 4370, 101) + buf_set_byte(b, 4371, 46) + buf_set_byte(b, 4372, 116) + buf_set_byte(b, 4373, 115) + buf_set_byte(b, 4374, 34) + buf_set_byte(b, 4375, 44) + buf_set_byte(b, 4376, 34) + buf_set_byte(b, 4377, 116) + buf_set_byte(b, 4378, 111) + buf_set_byte(b, 4379, 112) + buf_set_byte(b, 4380, 46) + buf_set_byte(b, 4381, 116) + buf_set_byte(b, 4382, 115) + buf_set_byte(b, 4383, 34) + buf_set_byte(b, 4384, 93) + buf_set_byte(b, 4385, 125) + buf_set_byte(b, 4386, 10) in
  let _s_err_usage = buf_set_byte(b, 4400, 101) + buf_set_byte(b, 4401, 114) + buf_set_byte(b, 4402, 114) + buf_set_byte(b, 4403, 111) + buf_set_byte(b, 4404, 114) + buf_set_byte(b, 4405, 58) + buf_set_byte(b, 4406, 32) + buf_set_byte(b, 4407, 117) + buf_set_byte(b, 4408, 115) + buf_set_byte(b, 4409, 97) + buf_set_byte(b, 4410, 103) + buf_set_byte(b, 4411, 101) + buf_set_byte(b, 4412, 58) + buf_set_byte(b, 4413, 32) + buf_set_byte(b, 4414, 103) + buf_set_byte(b, 4415, 115) + buf_set_byte(b, 4416, 95) + buf_set_byte(b, 4417, 98) + buf_set_byte(b, 4418, 101) + buf_set_byte(b, 4419, 110) + buf_set_byte(b, 4420, 99) + buf_set_byte(b, 4421, 104) + buf_set_byte(b, 4422, 95) + buf_set_byte(b, 4423, 100) + buf_set_byte(b, 4424, 101) + buf_set_byte(b, 4425, 99) + buf_set_byte(b, 4426, 108) + buf_set_byte(b, 4427, 95) + buf_set_byte(b, 4428, 105) + buf_set_byte(b, 4429, 109) + buf_set_byte(b, 4430, 112) + buf_set_byte(b, 4431, 97) + buf_set_byte(b, 4432, 99) + buf_set_byte(b, 4433, 116) + buf_set_byte(b, 4434, 32) + buf_set_byte(b, 4435, 91) + buf_set_byte(b, 4436, 112) + buf_set_byte(b, 4437, 111) + buf_set_byte(b, 4438, 115) + buf_set_byte(b, 4439, 105) + buf_set_byte(b, 4440, 116) + buf_set_byte(b, 4441, 105) + buf_set_byte(b, 4442, 118) + buf_set_byte(b, 4443, 101) + buf_set_byte(b, 4444, 45) + buf_set_byte(b, 4445, 99) + buf_set_byte(b, 4446, 111) + buf_set_byte(b, 4447, 117) + buf_set_byte(b, 4448, 110) + buf_set_byte(b, 4449, 116) + buf_set_byte(b, 4450, 93) + buf_set_byte(b, 4451, 10) in
  let _s_err_invalid = buf_set_byte(b, 4464, 101) + buf_set_byte(b, 4465, 114) + buf_set_byte(b, 4466, 114) + buf_set_byte(b, 4467, 111) + buf_set_byte(b, 4468, 114) + buf_set_byte(b, 4469, 58) + buf_set_byte(b, 4470, 32) + buf_set_byte(b, 4471, 105) + buf_set_byte(b, 4472, 110) + buf_set_byte(b, 4473, 118) + buf_set_byte(b, 4474, 97) + buf_set_byte(b, 4475, 108) + buf_set_byte(b, 4476, 105) + buf_set_byte(b, 4477, 100) + buf_set_byte(b, 4478, 32) + buf_set_byte(b, 4479, 112) + buf_set_byte(b, 4480, 111) + buf_set_byte(b, 4481, 115) + buf_set_byte(b, 4482, 105) + buf_set_byte(b, 4483, 116) + buf_set_byte(b, 4484, 105) + buf_set_byte(b, 4485, 118) + buf_set_byte(b, 4486, 101) + buf_set_byte(b, 4487, 32) + buf_set_byte(b, 4488, 105) + buf_set_byte(b, 4489, 110) + buf_set_byte(b, 4490, 116) + buf_set_byte(b, 4491, 101) + buf_set_byte(b, 4492, 103) + buf_set_byte(b, 4493, 101) + buf_set_byte(b, 4494, 114) + buf_set_byte(b, 4495, 32) + buf_set_byte(b, 4496, 99) + buf_set_byte(b, 4497, 111) + buf_set_byte(b, 4498, 117) + buf_set_byte(b, 4499, 110) + buf_set_byte(b, 4500, 116) + buf_set_byte(b, 4501, 10) in
  (_s_p1 + _s_p2 + _s_p3 + _s_p4 + _s_err_usage + _s_err_invalid) != 999999999 ? b : b;

fn step_parse(b:int, i:int) -> int =
  let done = rd64(b, 16) in
  done != 0 ? b : (
    let c = cli_argv_byte(rd64(b, 24), i) in
    c == 0 ? (let _d = wr64(b, 16, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      let ok = (c >= 48 && c <= 57) ? 1 : 0 in
      ok == 0 ? (let _d = wr64(b, 16, 2) in _d != 999999999 ? b : b) : (
        let v = rd64(b, 0) in
        let d = c - 48 in
        let mv = rd64(b, 32) in
        let ovf = v > (mv - d) / 10 ? 1 : 0 in
        ovf == 1 ? (let _d = wr64(b, 16, 2) in _d != 999999999 ? b : b) : (
          let _u = wr64(b, 0, v * 10 + d) in
          _u != 999999999 ? b : b
        )
      )
    )
  );

fn parse_pos_u64(b:int, arg_idx:int, max_val:int) -> int =
  let z = wr64(b, 0, 0) + wr64(b, 16, 0) + wr64(b, 24, arg_idx) + wr64(b, 32, max_val) in
  let z1 = z != 999999999 ? iterate(step_parse, 32, b) : 0 in
  let done = z1 != 999999999 ? rd64(b, 16) : 2 in
  let v = z1 != 999999999 ? rd64(b, 0) : 0 in
  (done == 1 && v >= 1 && v <= max_val) ? v : 0;

fn step_u64_fmt(b:int, i:int) -> int =
  let v = rd64(b, 0) in
  v == 0 ? b : (
    let cnt = rd64(b, 8) in
    let q = v / 10 in
    let d = v - q * 10 in
    let _s = buf_set_byte(b, 2048 + cnt, 48 + d) + wr64(b, 8, cnt + 1) + wr64(b, 0, q) in
    _s != 999999999 ? b : b
  );

fn step_u64_rev(b:int, i:int) -> int =
  let cnt = rd64(b, 8) in
  i >= cnt ? b : (
    let _s = buf_set_byte(b, 2080 + i, buf_byte(b, 2048 + cnt - 1 - i)) in
    _s != 999999999 ? b : b
  );

effect(write)
fn put_u64(b:int, v:int) -> int =
  v == 0 ? (let _s = buf_set_byte(b, 2080, 48) in _s != 999999999 ? fx_write(1, b + 2080, 1) : 0) : (
    let z = wr64(b, 0, v) + wr64(b, 8, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? rd64(b, 8) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(1, b + 2080, cnt) : 0
  );

effect(write)
fn emit_json(b:int, count:int) -> int =
  let w1 = fx_write(1, b + 4096, 91) in
  let w2 = w1 >= 0 ? put_u64(b, 3 * count) : -1 in
  let w3 = w2 >= 0 ? fx_write(1, b + 4192, 32) : -1 in
  let w4 = w3 >= 0 ? put_u64(b, 3 * (count + 1)) : -1 in
  let w5 = w4 >= 0 ? fx_write(1, b + 4224, 51) : -1 in
  let w6 = w5 >= 0 ? put_u64(b, count + 1) : -1 in
  let w7 = w6 >= 0 ? fx_write(1, b + 4288, 99) : -1 in
  w7 >= 0 ? 0 : 1;

effect(write)
fn dispatch(b:int, argc:int) -> int =
  argc > 2 ? (let _w = fx_write(2, b + 4400, 52) in _w >= 0 ? 2 : 2) : (
    argc == 1 ? emit_json(b, 100) : (
      let count = parse_pos_u64(b, 1, 100000000) in
      count == 0 ? (let _w = fx_write(2, b + 4464, 38) in _w >= 0 ? 2 : 2) : emit_json(b, count)
    )
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
