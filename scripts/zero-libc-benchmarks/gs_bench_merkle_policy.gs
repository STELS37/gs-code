// Pure-GS zero-libc port of scripts/zero-libc-benchmarks/gs_bench_merkle_policy.c
// Schema: gs-code/merkle-benchmark-policy-v1
// Slots (8-byte aligned): 0=val, 8=cnt, 16=done, 24=arg_idx, 32=max_val, 40=count, 48=rounds, 56=ok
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
  let _s_p1 = buf_set_byte(b, 4096, 123) + buf_set_byte(b, 4097, 34) + buf_set_byte(b, 4098, 115) + buf_set_byte(b, 4099, 99) + buf_set_byte(b, 4100, 104) + buf_set_byte(b, 4101, 101) + buf_set_byte(b, 4102, 109) + buf_set_byte(b, 4103, 97) + buf_set_byte(b, 4104, 34) + buf_set_byte(b, 4105, 58) + buf_set_byte(b, 4106, 34) + buf_set_byte(b, 4107, 103) + buf_set_byte(b, 4108, 115) + buf_set_byte(b, 4109, 45) + buf_set_byte(b, 4110, 99) + buf_set_byte(b, 4111, 111) + buf_set_byte(b, 4112, 100) + buf_set_byte(b, 4113, 101) + buf_set_byte(b, 4114, 47) + buf_set_byte(b, 4115, 109) + buf_set_byte(b, 4116, 101) + buf_set_byte(b, 4117, 114) + buf_set_byte(b, 4118, 107) + buf_set_byte(b, 4119, 108) + buf_set_byte(b, 4120, 101) + buf_set_byte(b, 4121, 45) + buf_set_byte(b, 4122, 98) + buf_set_byte(b, 4123, 101) + buf_set_byte(b, 4124, 110) + buf_set_byte(b, 4125, 99) + buf_set_byte(b, 4126, 104) + buf_set_byte(b, 4127, 109) + buf_set_byte(b, 4128, 97) + buf_set_byte(b, 4129, 114) + buf_set_byte(b, 4130, 107) + buf_set_byte(b, 4131, 45) + buf_set_byte(b, 4132, 112) + buf_set_byte(b, 4133, 111) + buf_set_byte(b, 4134, 108) + buf_set_byte(b, 4135, 105) + buf_set_byte(b, 4136, 99) + buf_set_byte(b, 4137, 121) + buf_set_byte(b, 4138, 45) + buf_set_byte(b, 4139, 118) + buf_set_byte(b, 4140, 49) + buf_set_byte(b, 4141, 34) + buf_set_byte(b, 4142, 44) + buf_set_byte(b, 4143, 34) + buf_set_byte(b, 4144, 99) + buf_set_byte(b, 4145, 111) + buf_set_byte(b, 4146, 117) + buf_set_byte(b, 4147, 110) + buf_set_byte(b, 4148, 116) + buf_set_byte(b, 4149, 34) + buf_set_byte(b, 4150, 58) in
  let _s_p2 = buf_set_byte(b, 4160, 44) + buf_set_byte(b, 4161, 34) + buf_set_byte(b, 4162, 114) + buf_set_byte(b, 4163, 111) + buf_set_byte(b, 4164, 117) + buf_set_byte(b, 4165, 110) + buf_set_byte(b, 4166, 100) + buf_set_byte(b, 4167, 115) + buf_set_byte(b, 4168, 34) + buf_set_byte(b, 4169, 58) in
  let _s_p3 = buf_set_byte(b, 4176, 44) + buf_set_byte(b, 4177, 34) + buf_set_byte(b, 4178, 117) + buf_set_byte(b, 4179, 112) + buf_set_byte(b, 4180, 100) + buf_set_byte(b, 4181, 97) + buf_set_byte(b, 4182, 116) + buf_set_byte(b, 4183, 101) + buf_set_byte(b, 4184, 73) + buf_set_byte(b, 4185, 110) + buf_set_byte(b, 4186, 100) + buf_set_byte(b, 4187, 105) + buf_set_byte(b, 4188, 99) + buf_set_byte(b, 4189, 101) + buf_set_byte(b, 4190, 115) + buf_set_byte(b, 4191, 34) + buf_set_byte(b, 4192, 58) + buf_set_byte(b, 4193, 91) in
  let _s_p4 = buf_set_byte(b, 4208, 93) + buf_set_byte(b, 4209, 44) + buf_set_byte(b, 4210, 34) + buf_set_byte(b, 4211, 112) + buf_set_byte(b, 4212, 97) + buf_set_byte(b, 4213, 114) + buf_set_byte(b, 4214, 105) + buf_set_byte(b, 4215, 116) + buf_set_byte(b, 4216, 121) + buf_set_byte(b, 4217, 34) + buf_set_byte(b, 4218, 58) + buf_set_byte(b, 4219, 116) + buf_set_byte(b, 4220, 114) + buf_set_byte(b, 4221, 117) + buf_set_byte(b, 4222, 101) + buf_set_byte(b, 4223, 125) + buf_set_byte(b, 4224, 10) in
  let _s_comma = buf_set_byte(b, 4240, 44) in
  let _s_err_usage = buf_set_byte(b, 4256, 101) + buf_set_byte(b, 4257, 114) + buf_set_byte(b, 4258, 114) + buf_set_byte(b, 4259, 111) + buf_set_byte(b, 4260, 114) + buf_set_byte(b, 4261, 58) + buf_set_byte(b, 4262, 32) + buf_set_byte(b, 4263, 117) + buf_set_byte(b, 4264, 115) + buf_set_byte(b, 4265, 97) + buf_set_byte(b, 4266, 103) + buf_set_byte(b, 4267, 101) + buf_set_byte(b, 4268, 58) + buf_set_byte(b, 4269, 32) + buf_set_byte(b, 4270, 103) + buf_set_byte(b, 4271, 115) + buf_set_byte(b, 4272, 95) + buf_set_byte(b, 4273, 98) + buf_set_byte(b, 4274, 101) + buf_set_byte(b, 4275, 110) + buf_set_byte(b, 4276, 99) + buf_set_byte(b, 4277, 104) + buf_set_byte(b, 4278, 95) + buf_set_byte(b, 4279, 109) + buf_set_byte(b, 4280, 101) + buf_set_byte(b, 4281, 114) + buf_set_byte(b, 4282, 107) + buf_set_byte(b, 4283, 108) + buf_set_byte(b, 4284, 101) + buf_set_byte(b, 4285, 95) + buf_set_byte(b, 4286, 112) + buf_set_byte(b, 4287, 111) + buf_set_byte(b, 4288, 108) + buf_set_byte(b, 4289, 105) + buf_set_byte(b, 4290, 99) + buf_set_byte(b, 4291, 121) + buf_set_byte(b, 4292, 32) + buf_set_byte(b, 4293, 91) + buf_set_byte(b, 4294, 114) + buf_set_byte(b, 4295, 101) + buf_set_byte(b, 4296, 99) + buf_set_byte(b, 4297, 111) + buf_set_byte(b, 4298, 114) + buf_set_byte(b, 4299, 100) + buf_set_byte(b, 4300, 115) + buf_set_byte(b, 4301, 93) + buf_set_byte(b, 4302, 32) + buf_set_byte(b, 4303, 91) + buf_set_byte(b, 4304, 114) + buf_set_byte(b, 4305, 111) + buf_set_byte(b, 4306, 117) + buf_set_byte(b, 4307, 110) + buf_set_byte(b, 4308, 100) + buf_set_byte(b, 4309, 115) + buf_set_byte(b, 4310, 93) + buf_set_byte(b, 4311, 10) in
  let _s_err_rec = buf_set_byte(b, 4320, 101) + buf_set_byte(b, 4321, 114) + buf_set_byte(b, 4322, 114) + buf_set_byte(b, 4323, 111) + buf_set_byte(b, 4324, 114) + buf_set_byte(b, 4325, 58) + buf_set_byte(b, 4326, 32) + buf_set_byte(b, 4327, 105) + buf_set_byte(b, 4328, 110) + buf_set_byte(b, 4329, 118) + buf_set_byte(b, 4330, 97) + buf_set_byte(b, 4331, 108) + buf_set_byte(b, 4332, 105) + buf_set_byte(b, 4333, 100) + buf_set_byte(b, 4334, 32) + buf_set_byte(b, 4335, 114) + buf_set_byte(b, 4336, 101) + buf_set_byte(b, 4337, 99) + buf_set_byte(b, 4338, 111) + buf_set_byte(b, 4339, 114) + buf_set_byte(b, 4340, 100) + buf_set_byte(b, 4341, 115) + buf_set_byte(b, 4342, 32) + buf_set_byte(b, 4343, 99) + buf_set_byte(b, 4344, 111) + buf_set_byte(b, 4345, 117) + buf_set_byte(b, 4346, 110) + buf_set_byte(b, 4347, 116) + buf_set_byte(b, 4348, 10) in
  let _s_err_rnd = buf_set_byte(b, 4352, 101) + buf_set_byte(b, 4353, 114) + buf_set_byte(b, 4354, 114) + buf_set_byte(b, 4355, 111) + buf_set_byte(b, 4356, 114) + buf_set_byte(b, 4357, 58) + buf_set_byte(b, 4358, 32) + buf_set_byte(b, 4359, 105) + buf_set_byte(b, 4360, 110) + buf_set_byte(b, 4361, 118) + buf_set_byte(b, 4362, 97) + buf_set_byte(b, 4363, 108) + buf_set_byte(b, 4364, 105) + buf_set_byte(b, 4365, 100) + buf_set_byte(b, 4366, 32) + buf_set_byte(b, 4367, 114) + buf_set_byte(b, 4368, 111) + buf_set_byte(b, 4369, 117) + buf_set_byte(b, 4370, 110) + buf_set_byte(b, 4371, 100) + buf_set_byte(b, 4372, 115) + buf_set_byte(b, 4373, 32) + buf_set_byte(b, 4374, 99) + buf_set_byte(b, 4375, 111) + buf_set_byte(b, 4376, 117) + buf_set_byte(b, 4377, 110) + buf_set_byte(b, 4378, 116) + buf_set_byte(b, 4379, 32) + buf_set_byte(b, 4380, 40) + buf_set_byte(b, 4381, 49) + buf_set_byte(b, 4382, 46) + buf_set_byte(b, 4383, 46) + buf_set_byte(b, 4384, 49) + buf_set_byte(b, 4385, 48) + buf_set_byte(b, 4386, 50) + buf_set_byte(b, 4387, 52) + buf_set_byte(b, 4388, 41) + buf_set_byte(b, 4389, 10) in
  (_s_p1 + _s_p2 + _s_p3 + _s_p4 + _s_comma + _s_err_usage + _s_err_rec + _s_err_rnd) != 999999999 ? b : b;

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
fn step_emit_idx(b:int, i:int) -> int =
  let count = rd64(b, 40) in
  let rounds = rd64(b, 48) in
  let wc = i > 0 ? fx_write(1, b + 4240, 1) : 0 in
  let idx = (count * (i + 1)) / (rounds + 1) in
  let wi = wc >= 0 ? put_u64(b, idx) : -1 in
  wi >= 0 ? b : (let _e = wr64(b, 56, 0) in _e != 999999999 ? b : b);

effect(write)
fn emit_json(b:int, count:int, rounds:int) -> int =
  let z0 = wr64(b, 40, count) + wr64(b, 48, rounds) + wr64(b, 56, 1) in
  let w1 = z0 != 999999999 ? fx_write(1, b + 4096, 55) : -1 in
  let w2 = w1 >= 0 ? put_u64(b, count) : -1 in
  let w3 = w2 >= 0 ? fx_write(1, b + 4160, 10) : -1 in
  let w4 = w3 >= 0 ? put_u64(b, rounds) : -1 in
  let w5 = w4 >= 0 ? fx_write(1, b + 4176, 18) : -1 in
  let z1 = w5 >= 0 ? iterate(step_emit_idx, rounds, b) : 0 in
  let w6 = (z1 != 999999999 && rd64(b, 56) == 1) ? fx_write(1, b + 4208, 17) : -1 in
  w6 >= 0 ? 0 : 1;

effect(write)
fn dispatch(b:int, argc:int) -> int =
  argc > 3 ? (let _w = fx_write(2, b + 4256, 56) in _w >= 0 ? 2 : 2) : (
    let count = argc >= 2 ? parse_pos_u64(b, 1, 1000000000) : 250000 in
    count == 0 ? (let _w = fx_write(2, b + 4320, 29) in _w >= 0 ? 2 : 2) : (
      let rounds = argc == 3 ? parse_pos_u64(b, 2, 1024) : 3 in
      rounds == 0 ? (let _w = fx_write(2, b + 4352, 38) in _w >= 0 ? 2 : 2) : emit_json(b, count, rounds)
    )
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
