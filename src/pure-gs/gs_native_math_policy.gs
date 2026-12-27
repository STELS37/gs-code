// Pure-GS zero-libc policy core for src/native_{affine,layout,motion,vector}.py
effect(write)
/// Write `n` bytes from buffer `buf` to file descriptor `fd` via `sys_write`.
fn w23_gs_native_math_policy_5d3f10_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Parse one ASCII decimal digit of CLI argument into the accumulator in state buffer `b`.
fn w21_5d3f10_step_parse_nn(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    c == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, i == 0 ? 2 : 1) in _d != 999999999 ? b : b) : (
      (c >= 48 && c <= 57) ? (
        let v = bslice_get_u64_le(b, 0) in
        let d = c - 48 in
        v > (999999999999 - d) / 10 ? (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
                                      : (let _u = bslice_put_u64_le_ret(b, 0, v * 10 + d) in _u != 999999999 ? b : b)
      ) : (let _d = bslice_put_u64_le_ret(b, 8, 2) in _d != 999999999 ? b : b)
    )
  );

/// Parse a non-negative integer from CLI argument `arg_idx` using scratch buffer `b`.
fn w21_5d3f10_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w21_5d3f10_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compare one byte of a CLI argument against the target string stored in buffer `b`.
fn w21_5d3f10_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Return 1 if CLI argument `arg_idx` equals the NUL-terminated string at `b + soff`.
fn w21_5d3f10_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w21_5d3f10_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Write `len` bytes from `b + off` to stdout and return exit code `rc`.
fn w21_5d3f10_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w23_gs_native_math_policy_5d3f10_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

effect(mmap)
/// Write static literal chunk `GS_NAT` into buffer `b` at offsets `4096..4101`.
fn w21_5d3f10__init_c0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 78) + buf_set_byte(b, 4100, 65) + buf_set_byte(b, 4101, 84);
effect(mmap)
/// Write static literal chunk `IVE_MA` into buffer `b` at offsets `4102..4107`.
fn w21_5d3f10__init_c1(b:int) -> int = buf_set_byte(b, 4102, 73) + buf_set_byte(b, 4103, 86) + buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 77) + buf_set_byte(b, 4107, 65);
effect(mmap)
/// Write static literal chunk `TH_POL` into buffer `b` at offsets `4108..4113`.
fn w21_5d3f10__init_c2(b:int) -> int = buf_set_byte(b, 4108, 84) + buf_set_byte(b, 4109, 72) + buf_set_byte(b, 4110, 95) + buf_set_byte(b, 4111, 80) + buf_set_byte(b, 4112, 79) + buf_set_byte(b, 4113, 76);
effect(mmap)
/// Write static literal chunk `ICY_SE` into buffer `b` at offsets `4114..4119`.
fn w21_5d3f10__init_c3(b:int) -> int = buf_set_byte(b, 4114, 73) + buf_set_byte(b, 4115, 67) + buf_set_byte(b, 4116, 89) + buf_set_byte(b, 4117, 95) + buf_set_byte(b, 4118, 83) + buf_set_byte(b, 4119, 69);
effect(mmap)
/// Write static literal chunk `LFTEST` into buffer `b` at offsets `4120..4125`.
fn w21_5d3f10__init_c4(b:int) -> int = buf_set_byte(b, 4120, 76) + buf_set_byte(b, 4121, 70) + buf_set_byte(b, 4122, 84) + buf_set_byte(b, 4123, 69) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 84);
effect(mmap)
/// Write static literal chunk `=PASS ` into buffer `b` at offsets `4126..4131`.
fn w21_5d3f10__init_c5(b:int) -> int = buf_set_byte(b, 4126, 61) + buf_set_byte(b, 4127, 80) + buf_set_byte(b, 4128, 65) + buf_set_byte(b, 4129, 83) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 32);
effect(mmap)
/// Write static literal chunk `pass=1` into buffer `b` at offsets `4132..4137`.
fn w21_5d3f10__init_c6(b:int) -> int = buf_set_byte(b, 4132, 112) + buf_set_byte(b, 4133, 97) + buf_set_byte(b, 4134, 115) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 61) + buf_set_byte(b, 4137, 49);
effect(mmap)
/// Write static literal chunk `4 fail` into buffer `b` at offsets `4138..4143`.
fn w21_5d3f10__init_c7(b:int) -> int = buf_set_byte(b, 4138, 52) + buf_set_byte(b, 4139, 32) + buf_set_byte(b, 4140, 102) + buf_set_byte(b, 4141, 97) + buf_set_byte(b, 4142, 105) + buf_set_byte(b, 4143, 108);
effect(mmap)
/// Write static literal chunk `=0\n` into buffer `b` at offsets `4144..4146`.
fn w21_5d3f10__init_c8(b:int) -> int = buf_set_byte(b, 4144, 61) + buf_set_byte(b, 4145, 48) + buf_set_byte(b, 4146, 10);
effect(mmap)
/// Write static literal chunk `GS_NAT` into buffer `b` at offsets `4160..4165`.
fn w21_5d3f10__init_c9(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 78) + buf_set_byte(b, 4164, 65) + buf_set_byte(b, 4165, 84);
effect(mmap)
/// Write static literal chunk `IVE_MA` into buffer `b` at offsets `4166..4171`.
fn w21_5d3f10__init_c10(b:int) -> int = buf_set_byte(b, 4166, 73) + buf_set_byte(b, 4167, 86) + buf_set_byte(b, 4168, 69) + buf_set_byte(b, 4169, 95) + buf_set_byte(b, 4170, 77) + buf_set_byte(b, 4171, 65);
effect(mmap)
/// Write static literal chunk `TH_POL` into buffer `b` at offsets `4172..4177`.
fn w21_5d3f10__init_c11(b:int) -> int = buf_set_byte(b, 4172, 84) + buf_set_byte(b, 4173, 72) + buf_set_byte(b, 4174, 95) + buf_set_byte(b, 4175, 80) + buf_set_byte(b, 4176, 79) + buf_set_byte(b, 4177, 76);
effect(mmap)
/// Write static literal chunk `ICY=PA` into buffer `b` at offsets `4178..4183`.
fn w21_5d3f10__init_c12(b:int) -> int = buf_set_byte(b, 4178, 73) + buf_set_byte(b, 4179, 67) + buf_set_byte(b, 4180, 89) + buf_set_byte(b, 4181, 61) + buf_set_byte(b, 4182, 80) + buf_set_byte(b, 4183, 65);
effect(mmap)
/// Write static literal chunk `SS\n` into buffer `b` at offsets `4184..4186`.
fn w21_5d3f10__init_c13(b:int) -> int = buf_set_byte(b, 4184, 83) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 10);
effect(mmap)
/// Write static literal chunk `GS_NAT` into buffer `b` at offsets `4192..4197`.
fn w21_5d3f10__init_c14(b:int) -> int = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 78) + buf_set_byte(b, 4196, 65) + buf_set_byte(b, 4197, 84);
effect(mmap)
/// Write static literal chunk `IVE_MA` into buffer `b` at offsets `4198..4203`.
fn w21_5d3f10__init_c15(b:int) -> int = buf_set_byte(b, 4198, 73) + buf_set_byte(b, 4199, 86) + buf_set_byte(b, 4200, 69) + buf_set_byte(b, 4201, 95) + buf_set_byte(b, 4202, 77) + buf_set_byte(b, 4203, 65);
effect(mmap)
/// Write static literal chunk `TH_POL` into buffer `b` at offsets `4204..4209`.
fn w21_5d3f10__init_c16(b:int) -> int = buf_set_byte(b, 4204, 84) + buf_set_byte(b, 4205, 72) + buf_set_byte(b, 4206, 95) + buf_set_byte(b, 4207, 80) + buf_set_byte(b, 4208, 79) + buf_set_byte(b, 4209, 76);
effect(mmap)
/// Write static literal chunk `ICY=FA` into buffer `b` at offsets `4210..4215`.
fn w21_5d3f10__init_c17(b:int) -> int = buf_set_byte(b, 4210, 73) + buf_set_byte(b, 4211, 67) + buf_set_byte(b, 4212, 89) + buf_set_byte(b, 4213, 61) + buf_set_byte(b, 4214, 70) + buf_set_byte(b, 4215, 65);
effect(mmap)
/// Write static literal chunk `IL ERR` into buffer `b` at offsets `4216..4221`.
fn w21_5d3f10__init_c18(b:int) -> int = buf_set_byte(b, 4216, 73) + buf_set_byte(b, 4217, 76) + buf_set_byte(b, 4218, 32) + buf_set_byte(b, 4219, 69) + buf_set_byte(b, 4220, 82) + buf_set_byte(b, 4221, 82);
effect(mmap)
/// Write static literal chunk `_SINGU` into buffer `b` at offsets `4222..4227`.
fn w21_5d3f10__init_c19(b:int) -> int = buf_set_byte(b, 4222, 95) + buf_set_byte(b, 4223, 83) + buf_set_byte(b, 4224, 73) + buf_set_byte(b, 4225, 78) + buf_set_byte(b, 4226, 71) + buf_set_byte(b, 4227, 85);
effect(mmap)
/// Write static literal chunk `LAR_AF` into buffer `b` at offsets `4228..4233`.
fn w21_5d3f10__init_c20(b:int) -> int = buf_set_byte(b, 4228, 76) + buf_set_byte(b, 4229, 65) + buf_set_byte(b, 4230, 82) + buf_set_byte(b, 4231, 95) + buf_set_byte(b, 4232, 65) + buf_set_byte(b, 4233, 70);
effect(mmap)
/// Write static literal chunk `FINE\n` into buffer `b` at offsets `4234..4238`.
fn w21_5d3f10__init_c21(b:int) -> int = buf_set_byte(b, 4234, 70) + buf_set_byte(b, 4235, 73) + buf_set_byte(b, 4236, 78) + buf_set_byte(b, 4237, 69) + buf_set_byte(b, 4238, 10);
effect(mmap)
/// Write static literal chunk `GS_NAT` into buffer `b` at offsets `4240..4245`.
fn w21_5d3f10__init_c22(b:int) -> int = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 78) + buf_set_byte(b, 4244, 65) + buf_set_byte(b, 4245, 84);
effect(mmap)
/// Write static literal chunk `IVE_MA` into buffer `b` at offsets `4246..4251`.
fn w21_5d3f10__init_c23(b:int) -> int = buf_set_byte(b, 4246, 73) + buf_set_byte(b, 4247, 86) + buf_set_byte(b, 4248, 69) + buf_set_byte(b, 4249, 95) + buf_set_byte(b, 4250, 77) + buf_set_byte(b, 4251, 65);
effect(mmap)
/// Write static literal chunk `TH_POL` into buffer `b` at offsets `4252..4257`.
fn w21_5d3f10__init_c24(b:int) -> int = buf_set_byte(b, 4252, 84) + buf_set_byte(b, 4253, 72) + buf_set_byte(b, 4254, 95) + buf_set_byte(b, 4255, 80) + buf_set_byte(b, 4256, 79) + buf_set_byte(b, 4257, 76);
effect(mmap)
/// Write static literal chunk `ICY=FA` into buffer `b` at offsets `4258..4263`.
fn w21_5d3f10__init_c25(b:int) -> int = buf_set_byte(b, 4258, 73) + buf_set_byte(b, 4259, 67) + buf_set_byte(b, 4260, 89) + buf_set_byte(b, 4261, 61) + buf_set_byte(b, 4262, 70) + buf_set_byte(b, 4263, 65);
effect(mmap)
/// Write static literal chunk `IL ERR` into buffer `b` at offsets `4264..4269`.
fn w21_5d3f10__init_c26(b:int) -> int = buf_set_byte(b, 4264, 73) + buf_set_byte(b, 4265, 76) + buf_set_byte(b, 4266, 32) + buf_set_byte(b, 4267, 69) + buf_set_byte(b, 4268, 82) + buf_set_byte(b, 4269, 82);
effect(mmap)
/// Write static literal chunk `_LAYOU` into buffer `b` at offsets `4270..4275`.
fn w21_5d3f10__init_c27(b:int) -> int = buf_set_byte(b, 4270, 95) + buf_set_byte(b, 4271, 76) + buf_set_byte(b, 4272, 65) + buf_set_byte(b, 4273, 89) + buf_set_byte(b, 4274, 79) + buf_set_byte(b, 4275, 85);
effect(mmap)
/// Write static literal chunk `T_BOUN` into buffer `b` at offsets `4276..4281`.
fn w21_5d3f10__init_c28(b:int) -> int = buf_set_byte(b, 4276, 84) + buf_set_byte(b, 4277, 95) + buf_set_byte(b, 4278, 66) + buf_set_byte(b, 4279, 79) + buf_set_byte(b, 4280, 85) + buf_set_byte(b, 4281, 78);
effect(mmap)
/// Write static literal chunk `DS\n` into buffer `b` at offsets `4282..4284`.
fn w21_5d3f10__init_c29(b:int) -> int = buf_set_byte(b, 4282, 68) + buf_set_byte(b, 4283, 83) + buf_set_byte(b, 4284, 10);
effect(mmap)
/// Write static literal chunk `GS_NAT` into buffer `b` at offsets `4288..4293`.
fn w21_5d3f10__init_c30(b:int) -> int = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 78) + buf_set_byte(b, 4292, 65) + buf_set_byte(b, 4293, 84);
effect(mmap)
/// Write static literal chunk `IVE_MA` into buffer `b` at offsets `4294..4299`.
fn w21_5d3f10__init_c31(b:int) -> int = buf_set_byte(b, 4294, 73) + buf_set_byte(b, 4295, 86) + buf_set_byte(b, 4296, 69) + buf_set_byte(b, 4297, 95) + buf_set_byte(b, 4298, 77) + buf_set_byte(b, 4299, 65);
effect(mmap)
/// Write static literal chunk `TH_POL` into buffer `b` at offsets `4300..4305`.
fn w21_5d3f10__init_c32(b:int) -> int = buf_set_byte(b, 4300, 84) + buf_set_byte(b, 4301, 72) + buf_set_byte(b, 4302, 95) + buf_set_byte(b, 4303, 80) + buf_set_byte(b, 4304, 79) + buf_set_byte(b, 4305, 76);
effect(mmap)
/// Write static literal chunk `ICY=FA` into buffer `b` at offsets `4306..4311`.
fn w21_5d3f10__init_c33(b:int) -> int = buf_set_byte(b, 4306, 73) + buf_set_byte(b, 4307, 67) + buf_set_byte(b, 4308, 89) + buf_set_byte(b, 4309, 61) + buf_set_byte(b, 4310, 70) + buf_set_byte(b, 4311, 65);
effect(mmap)
/// Write static literal chunk `IL ERR` into buffer `b` at offsets `4312..4317`.
fn w21_5d3f10__init_c34(b:int) -> int = buf_set_byte(b, 4312, 73) + buf_set_byte(b, 4313, 76) + buf_set_byte(b, 4314, 32) + buf_set_byte(b, 4315, 69) + buf_set_byte(b, 4316, 82) + buf_set_byte(b, 4317, 82);
effect(mmap)
/// Write static literal chunk `_MOTIO` into buffer `b` at offsets `4318..4323`.
fn w21_5d3f10__init_c35(b:int) -> int = buf_set_byte(b, 4318, 95) + buf_set_byte(b, 4319, 77) + buf_set_byte(b, 4320, 79) + buf_set_byte(b, 4321, 84) + buf_set_byte(b, 4322, 73) + buf_set_byte(b, 4323, 79);
effect(mmap)
/// Write static literal chunk `N_FPS\n` into buffer `b` at offsets `4324..4329`.
fn w21_5d3f10__init_c36(b:int) -> int = buf_set_byte(b, 4324, 78) + buf_set_byte(b, 4325, 95) + buf_set_byte(b, 4326, 70) + buf_set_byte(b, 4327, 80) + buf_set_byte(b, 4328, 83) + buf_set_byte(b, 4329, 10);
effect(mmap)
/// Write static literal chunk `ERR_IN` into buffer `b` at offsets `4336..4341`.
fn w21_5d3f10__init_c37(b:int) -> int = buf_set_byte(b, 4336, 69) + buf_set_byte(b, 4337, 82) + buf_set_byte(b, 4338, 82) + buf_set_byte(b, 4339, 95) + buf_set_byte(b, 4340, 73) + buf_set_byte(b, 4341, 78);
effect(mmap)
/// Write static literal chunk `VALID_` into buffer `b` at offsets `4342..4347`.
fn w21_5d3f10__init_c38(b:int) -> int = buf_set_byte(b, 4342, 86) + buf_set_byte(b, 4343, 65) + buf_set_byte(b, 4344, 76) + buf_set_byte(b, 4345, 73) + buf_set_byte(b, 4346, 68) + buf_set_byte(b, 4347, 95);
effect(mmap)
/// Write static literal chunk `ARG\n` into buffer `b` at offsets `4348..4351`.
fn w21_5d3f10__init_c39(b:int) -> int = buf_set_byte(b, 4348, 65) + buf_set_byte(b, 4349, 82) + buf_set_byte(b, 4350, 71) + buf_set_byte(b, 4351, 10);
effect(mmap)
/// Write static literal chunk `--self` into buffer `b` at offsets `4360..4365`.
fn w21_5d3f10__init_c40(b:int) -> int = buf_set_byte(b, 4360, 45) + buf_set_byte(b, 4361, 45) + buf_set_byte(b, 4362, 115) + buf_set_byte(b, 4363, 101) + buf_set_byte(b, 4364, 108) + buf_set_byte(b, 4365, 102);
effect(mmap)
/// Write static literal chunk `test\0` into buffer `b` at offsets `4366..4370`.
fn w21_5d3f10__init_c41(b:int) -> int = buf_set_byte(b, 4366, 116) + buf_set_byte(b, 4367, 101) + buf_set_byte(b, 4368, 115) + buf_set_byte(b, 4369, 116) + buf_set_byte(b, 4370, 0);
effect(mmap)
/// Write static literal chunk `--chec` into buffer `b` at offsets `4376..4381`.
fn w21_5d3f10__init_c42(b:int) -> int = buf_set_byte(b, 4376, 45) + buf_set_byte(b, 4377, 45) + buf_set_byte(b, 4378, 99) + buf_set_byte(b, 4379, 104) + buf_set_byte(b, 4380, 101) + buf_set_byte(b, 4381, 99);
effect(mmap)
/// Write static literal chunk `k-affi` into buffer `b` at offsets `4382..4387`.
fn w21_5d3f10__init_c43(b:int) -> int = buf_set_byte(b, 4382, 107) + buf_set_byte(b, 4383, 45) + buf_set_byte(b, 4384, 97) + buf_set_byte(b, 4385, 102) + buf_set_byte(b, 4386, 102) + buf_set_byte(b, 4387, 105);
effect(mmap)
/// Write static literal chunk `ne\0` into buffer `b` at offsets `4388..4390`.
fn w21_5d3f10__init_c44(b:int) -> int = buf_set_byte(b, 4388, 110) + buf_set_byte(b, 4389, 101) + buf_set_byte(b, 4390, 0);

effect(mmap)
/// Initialize all static status, error, and CLI flag string literals inside buffer `b`.
fn w21_5d3f10_init_strings(b:int) -> int =
  let _s_st = w21_5d3f10__init_c0(b) + w21_5d3f10__init_c1(b) + w21_5d3f10__init_c2(b) + w21_5d3f10__init_c3(b) + w21_5d3f10__init_c4(b) + w21_5d3f10__init_c5(b) + w21_5d3f10__init_c6(b) + w21_5d3f10__init_c7(b) + w21_5d3f10__init_c8(b) in
  let _s_ok = w21_5d3f10__init_c9(b) + w21_5d3f10__init_c10(b) + w21_5d3f10__init_c11(b) + w21_5d3f10__init_c12(b) + w21_5d3f10__init_c13(b) in
  let _s_e1 = w21_5d3f10__init_c14(b) + w21_5d3f10__init_c15(b) + w21_5d3f10__init_c16(b) + w21_5d3f10__init_c17(b) + w21_5d3f10__init_c18(b) + w21_5d3f10__init_c19(b) + w21_5d3f10__init_c20(b) + w21_5d3f10__init_c21(b) in
  let _s_e2 = w21_5d3f10__init_c22(b) + w21_5d3f10__init_c23(b) + w21_5d3f10__init_c24(b) + w21_5d3f10__init_c25(b) + w21_5d3f10__init_c26(b) + w21_5d3f10__init_c27(b) + w21_5d3f10__init_c28(b) + w21_5d3f10__init_c29(b) in
  let _s_e3 = w21_5d3f10__init_c30(b) + w21_5d3f10__init_c31(b) + w21_5d3f10__init_c32(b) + w21_5d3f10__init_c33(b) + w21_5d3f10__init_c34(b) + w21_5d3f10__init_c35(b) + w21_5d3f10__init_c36(b) in
  let _s_arg = w21_5d3f10__init_c37(b) + w21_5d3f10__init_c38(b) + w21_5d3f10__init_c39(b) in
  let _s_fst = w21_5d3f10__init_c40(b) + w21_5d3f10__init_c41(b) in
  let _s_fchk = w21_5d3f10__init_c42(b) + w21_5d3f10__init_c43(b) + w21_5d3f10__init_c44(b) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_arg + _s_fst + _s_fchk) != 999999999 ? b : b;

/// Validate native-math policy parameters `(det, w, h, fps)`, returning 0 when valid or a failure code.
fn nm_check(det:int, w:int, h:int, fps:int) -> int =
  det == 0 ? 1 :
  ((w <= 0 || h <= 0 || w > 16384 || h > 16384) ? 2 :
  ((fps < 1 || fps > 240) ? 3 : 0));

/// Run built-in unit checks against `nm_check` and return the count of passing assertions.
fn nm_selftest() -> int =
  (nm_check(1, 1920, 1080, 60) == 0 ? 1 : 0) +
  (nm_check(100, 1, 1, 1) == 0 ? 1 : 0) +
  (nm_check(65536, 16384, 16384, 240) == 0 ? 1 : 0) +
  (nm_check(0, 1920, 1080, 60) == 1 ? 1 : 0) +
  (nm_check(0, 0, 0, 0) == 1 ? 1 : 0) +
  (nm_check(1, 0, 1080, 60) == 2 ? 1 : 0) +
  (nm_check(1, 1920, 0, 60) == 2 ? 1 : 0) +
  (nm_check(1, 16385, 1080, 60) == 2 ? 1 : 0) +
  (nm_check(1, 1920, 16385, 60) == 2 ? 1 : 0) +
  (nm_check(1, 1920, 1080, 0) == 3 ? 1 : 0) +
  (nm_check(1, 1920, 1080, 241) == 3 ? 1 : 0) +
  (nm_check(1, 0, 0, 0) == 2 ? 1 : 0) +
  (nm_check(7, 800, 600, 30) == 0 ? 1 : 0) +
  (nm_check(42, 3840, 2160, 120) == 0 ? 1 : 0);

effect(write)
/// Parse CLI policy arguments `(det, w, h, fps)` from argv and emit the corresponding status line.
fn run_nm(b:int) -> int =
  let a2 = w21_5d3f10_parse_nn(b, 2) in
  let a3 = w21_5d3f10_parse_nn(b, 3) in
  let a4 = w21_5d3f10_parse_nn(b, 4) in
  let a5 = w21_5d3f10_parse_nn(b, 5) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0)
    ? w21_5d3f10_emit_str(b, 4336, 16, 2)
    : (let rc = nm_check(a2, a3, a4, a5) in
      rc == 0 ? w21_5d3f10_emit_str(b, 4160, 27, 0) :
      (rc == 1 ? w21_5d3f10_emit_str(b, 4192, 47, 1) :
      (rc == 2 ? w21_5d3f10_emit_str(b, 4240, 45, 1) :
      w21_5d3f10_emit_str(b, 4288, 42, 1))));

effect(write)
/// Dispatch CLI subcommands (`--selftest`, `--check-lane`, etc.) against buffer `b`.
fn w21_5d3f10_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w21_5d3f10_emit_str(b, 4336, 16, 2) : (
    w21_5d3f10_eq_arg(b, 1, 4360) == 1
      ? (nm_selftest() == 14 ? w21_5d3f10_emit_str(b, 4096, 51, 0) : 1)
      : (w21_5d3f10_eq_arg(b, 1, 4376) == 1 && ac == 6
        ? run_nm(b)
        : w21_5d3f10_emit_str(b, 4336, 16, 2))
  );

effect(mmap, write)
/// Entrypoint allocating the 16 KiB state buffer, initializing strings, and dispatching CLI args.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w21_5d3f10_init_strings(b) in
  bi != 999999999 ? w21_5d3f10_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
