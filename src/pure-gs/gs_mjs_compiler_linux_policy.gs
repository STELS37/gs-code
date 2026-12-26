// Pure-GS zero-libc policy core for src/native-{codegen,language,machine-linux-frontend,machine-linux}.mjs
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

effect(write)
fn emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

fn init_strings(b:int) -> int =
  let _s_st = buf_set_byte(b, 4096, 77) + buf_set_byte(b, 4097, 74) + buf_set_byte(b, 4098, 83) + buf_set_byte(b, 4099, 95) + buf_set_byte(b, 4100, 67) + buf_set_byte(b, 4101, 79) + buf_set_byte(b, 4102, 77) + buf_set_byte(b, 4103, 80) + buf_set_byte(b, 4104, 73) + buf_set_byte(b, 4105, 76) + buf_set_byte(b, 4106, 69) + buf_set_byte(b, 4107, 82) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 76) + buf_set_byte(b, 4110, 73) + buf_set_byte(b, 4111, 78) + buf_set_byte(b, 4112, 85) + buf_set_byte(b, 4113, 88) + buf_set_byte(b, 4114, 95) + buf_set_byte(b, 4115, 80) + buf_set_byte(b, 4116, 79) + buf_set_byte(b, 4117, 76) + buf_set_byte(b, 4118, 73) + buf_set_byte(b, 4119, 67) + buf_set_byte(b, 4120, 89) + buf_set_byte(b, 4121, 95) + buf_set_byte(b, 4122, 83) + buf_set_byte(b, 4123, 69) + buf_set_byte(b, 4124, 76) + buf_set_byte(b, 4125, 70) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 69) + buf_set_byte(b, 4128, 83) + buf_set_byte(b, 4129, 84) + buf_set_byte(b, 4130, 61) + buf_set_byte(b, 4131, 80) + buf_set_byte(b, 4132, 65) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 83) + buf_set_byte(b, 4135, 32) + buf_set_byte(b, 4136, 112) + buf_set_byte(b, 4137, 97) + buf_set_byte(b, 4138, 115) + buf_set_byte(b, 4139, 115) + buf_set_byte(b, 4140, 61) + buf_set_byte(b, 4141, 49) + buf_set_byte(b, 4142, 52) + buf_set_byte(b, 4143, 32) + buf_set_byte(b, 4144, 102) + buf_set_byte(b, 4145, 97) + buf_set_byte(b, 4146, 105) + buf_set_byte(b, 4147, 108) + buf_set_byte(b, 4148, 61) + buf_set_byte(b, 4149, 48) + buf_set_byte(b, 4150, 10) in
  let _s_ok = buf_set_byte(b, 4168, 77) + buf_set_byte(b, 4169, 74) + buf_set_byte(b, 4170, 83) + buf_set_byte(b, 4171, 95) + buf_set_byte(b, 4172, 67) + buf_set_byte(b, 4173, 79) + buf_set_byte(b, 4174, 77) + buf_set_byte(b, 4175, 80) + buf_set_byte(b, 4176, 73) + buf_set_byte(b, 4177, 76) + buf_set_byte(b, 4178, 69) + buf_set_byte(b, 4179, 82) + buf_set_byte(b, 4180, 95) + buf_set_byte(b, 4181, 76) + buf_set_byte(b, 4182, 73) + buf_set_byte(b, 4183, 78) + buf_set_byte(b, 4184, 85) + buf_set_byte(b, 4185, 88) + buf_set_byte(b, 4186, 95) + buf_set_byte(b, 4187, 80) + buf_set_byte(b, 4188, 79) + buf_set_byte(b, 4189, 76) + buf_set_byte(b, 4190, 73) + buf_set_byte(b, 4191, 67) + buf_set_byte(b, 4192, 89) + buf_set_byte(b, 4193, 61) + buf_set_byte(b, 4194, 80) + buf_set_byte(b, 4195, 65) + buf_set_byte(b, 4196, 83) + buf_set_byte(b, 4197, 83) + buf_set_byte(b, 4198, 10) in
  let _s_fail = buf_set_byte(b, 4208, 77) + buf_set_byte(b, 4209, 74) + buf_set_byte(b, 4210, 83) + buf_set_byte(b, 4211, 95) + buf_set_byte(b, 4212, 67) + buf_set_byte(b, 4213, 79) + buf_set_byte(b, 4214, 77) + buf_set_byte(b, 4215, 80) + buf_set_byte(b, 4216, 73) + buf_set_byte(b, 4217, 76) + buf_set_byte(b, 4218, 69) + buf_set_byte(b, 4219, 82) + buf_set_byte(b, 4220, 95) + buf_set_byte(b, 4221, 76) + buf_set_byte(b, 4222, 73) + buf_set_byte(b, 4223, 78) + buf_set_byte(b, 4224, 85) + buf_set_byte(b, 4225, 88) + buf_set_byte(b, 4226, 95) + buf_set_byte(b, 4227, 80) + buf_set_byte(b, 4228, 79) + buf_set_byte(b, 4229, 76) + buf_set_byte(b, 4230, 73) + buf_set_byte(b, 4231, 67) + buf_set_byte(b, 4232, 89) + buf_set_byte(b, 4233, 61) + buf_set_byte(b, 4234, 70) + buf_set_byte(b, 4235, 65) + buf_set_byte(b, 4236, 73) + buf_set_byte(b, 4237, 76) + buf_set_byte(b, 4238, 10) in
  let _s_arg = buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 82) + buf_set_byte(b, 4250, 82) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 82) + buf_set_byte(b, 4253, 58) + buf_set_byte(b, 4254, 66) + buf_set_byte(b, 4255, 65) + buf_set_byte(b, 4256, 68) + buf_set_byte(b, 4257, 95) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 82) + buf_set_byte(b, 4260, 71) + buf_set_byte(b, 4261, 83) + buf_set_byte(b, 4262, 10) in
  let _s_fst = buf_set_byte(b, 4280, 45) + buf_set_byte(b, 4281, 45) + buf_set_byte(b, 4282, 115) + buf_set_byte(b, 4283, 101) + buf_set_byte(b, 4284, 108) + buf_set_byte(b, 4285, 102) + buf_set_byte(b, 4286, 116) + buf_set_byte(b, 4287, 101) + buf_set_byte(b, 4288, 115) + buf_set_byte(b, 4289, 116) + buf_set_byte(b, 4290, 0) in
  let _s_felf = buf_set_byte(b, 4304, 45) + buf_set_byte(b, 4305, 45) + buf_set_byte(b, 4306, 101) + buf_set_byte(b, 4307, 108) + buf_set_byte(b, 4308, 102) + buf_set_byte(b, 4309, 45) + buf_set_byte(b, 4310, 104) + buf_set_byte(b, 4311, 101) + buf_set_byte(b, 4312, 97) + buf_set_byte(b, 4313, 100) + buf_set_byte(b, 4314, 101) + buf_set_byte(b, 4315, 114) + buf_set_byte(b, 4316, 0) in
  let _s_ffr = buf_set_byte(b, 4336, 45) + buf_set_byte(b, 4337, 45) + buf_set_byte(b, 4338, 102) + buf_set_byte(b, 4339, 114) + buf_set_byte(b, 4340, 111) + buf_set_byte(b, 4341, 110) + buf_set_byte(b, 4342, 116) + buf_set_byte(b, 4343, 101) + buf_set_byte(b, 4344, 110) + buf_set_byte(b, 4345, 100) + buf_set_byte(b, 4346, 45) + buf_set_byte(b, 4347, 109) + buf_set_byte(b, 4348, 111) + buf_set_byte(b, 4349, 100) + buf_set_byte(b, 4350, 101) + buf_set_byte(b, 4351, 0) in
  let _s_fcg = buf_set_byte(b, 4368, 45) + buf_set_byte(b, 4369, 45) + buf_set_byte(b, 4370, 99) + buf_set_byte(b, 4371, 111) + buf_set_byte(b, 4372, 100) + buf_set_byte(b, 4373, 101) + buf_set_byte(b, 4374, 103) + buf_set_byte(b, 4375, 101) + buf_set_byte(b, 4376, 110) + buf_set_byte(b, 4377, 45) + buf_set_byte(b, 4378, 116) + buf_set_byte(b, 4379, 114) + buf_set_byte(b, 4380, 97) + buf_set_byte(b, 4381, 99) + buf_set_byte(b, 4382, 101) + buf_set_byte(b, 4383, 0) in
  (_s_st + _s_ok + _s_fail + _s_arg + _s_fst + _s_felf + _s_ffr + _s_fcg) != 999999999 ? b : b;

fn elf_hdr_ok(magic_ok:int, cls:int, mach:int, phnum:int) -> int =
  (magic_ok == 1 && cls == 2 && mach == 62 && phnum >= 1 && phnum <= 16) ? 1 : 0;

fn frontend_mode_ok(mode:int, isolate:int) -> int =
  (mode >= 0 && mode <= 5 && (isolate == 0 || isolate == 1) && !(mode == 4 && isolate == 1)) ? 1 : 0;

fn codegen_trace_ok(branches:int, refutes:int) -> int =
  (branches >= 0 && refutes >= 0 && refutes <= branches) ? 1 : 0;

fn cl_selftest() -> int =
  (elf_hdr_ok(1, 2, 62, 2) == 1 ? 1 : 0) +
  (elf_hdr_ok(0, 2, 62, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 1, 62, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 183, 2) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 62, 0) == 0 ? 1 : 0) +
  (elf_hdr_ok(1, 2, 62, 17) == 0 ? 1 : 0) +
  (frontend_mode_ok(0, 1) == 1 ? 1 : 0) +
  (frontend_mode_ok(4, 0) == 1 ? 1 : 0) +
  (frontend_mode_ok(4, 1) == 0 ? 1 : 0) +
  (frontend_mode_ok(6, 0) == 0 ? 1 : 0) +
  (frontend_mode_ok(1, 2) == 0 ? 1 : 0) +
  (codegen_trace_ok(10, 10) == 1 ? 1 : 0) +
  (codegen_trace_ok(10, 0) == 1 ? 1 : 0) +
  (codegen_trace_ok(10, 11) == 0 ? 1 : 0);

effect(write)
fn run_elf(b:int) -> int =
  let a = parse_nn(b, 2) in
  let c = parse_nn(b, 3) in
  let m = parse_nn(b, 4) in
  let p = parse_nn(b, 5) in
  (a < 0 || c < 0 || m < 0 || p < 0)
    ? emit_str(b, 4248, 15, 2)
    : (elf_hdr_ok(a, c, m, p) == 1
      ? emit_str(b, 4168, 31, 0)
      : emit_str(b, 4208, 31, 1));

effect(write)
fn run_fr(b:int) -> int =
  let m = parse_nn(b, 2) in
  let iso = parse_nn(b, 3) in
  (m < 0 || iso < 0)
    ? emit_str(b, 4248, 15, 2)
    : (frontend_mode_ok(m, iso) == 1
      ? emit_str(b, 4168, 31, 0)
      : emit_str(b, 4208, 31, 1));

effect(write)
fn run_cg(b:int) -> int =
  let br = parse_nn(b, 2) in
  let rf = parse_nn(b, 3) in
  (br < 0 || rf < 0)
    ? emit_str(b, 4248, 15, 2)
    : (codegen_trace_ok(br, rf) == 1
      ? emit_str(b, 4168, 31, 0)
      : emit_str(b, 4208, 31, 1));

effect(write)
fn dispatch(b:int, ac:int) -> int =
  ac < 2 ? emit_str(b, 4248, 15, 2) : (
    eq_arg(b, 1, 4280) == 1
      ? (cl_selftest() == 14 ? emit_str(b, 4096, 55, 0) : 1)
      : (eq_arg(b, 1, 4304) == 1 && ac == 6
        ? run_elf(b)
        : (eq_arg(b, 1, 4336) == 1 && ac == 4
          ? run_fr(b)
          : (eq_arg(b, 1, 4368) == 1 && ac == 4
            ? run_cg(b)
            : emit_str(b, 4248, 15, 2))))
  );

effect(mmap, write)
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = init_strings(b) in
  bi != 999999999 ? dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
