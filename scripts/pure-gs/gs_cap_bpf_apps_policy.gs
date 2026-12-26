// Pure-GS zero-libc policy core for scripts/test-cap-bpf-apps.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_cap_bpf_apps_policy_370239_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Parse decimal digit step.
fn w22_gs_cap_bpf_apps_policy_370239_step_parse_nn(b:int, i:int) -> int =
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

/// Parse non-negative CLI int.
fn w22_gs_cap_bpf_apps_policy_370239_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w22_gs_cap_bpf_apps_policy_370239_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compare CLI arg byte step.
fn w22_gs_cap_bpf_apps_policy_370239_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Match CLI arg to string.
fn w22_gs_cap_bpf_apps_policy_370239_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w22_gs_cap_bpf_apps_policy_370239_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Write message slice and return rc.
fn w22_gs_cap_bpf_apps_policy_370239_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_gs_cap_bpf_apps_policy_370239_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 67) + buf_set_byte(b, 4100, 65) + buf_set_byte(b, 4101, 80) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 66) + buf_set_byte(b, 4104, 80) + buf_set_byte(b, 4105, 70) + buf_set_byte(b, 4106, 95) + buf_set_byte(b, 4107, 65) + buf_set_byte(b, 4108, 80) + buf_set_byte(b, 4109, 80) + buf_set_byte(b, 4110, 83) + buf_set_byte(b, 4111, 95);
/// Write literal "POLICY_SELFTEST=".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_1(b:int) -> int = buf_set_byte(b, 4112, 80) + buf_set_byte(b, 4113, 79) + buf_set_byte(b, 4114, 76) + buf_set_byte(b, 4115, 73) + buf_set_byte(b, 4116, 67) + buf_set_byte(b, 4117, 89) + buf_set_byte(b, 4118, 95) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 69) + buf_set_byte(b, 4121, 76) + buf_set_byte(b, 4122, 70) + buf_set_byte(b, 4123, 84) + buf_set_byte(b, 4124, 69) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 84) + buf_set_byte(b, 4127, 61);
/// Write literal "PASS pass=14 fai".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_2(b:int) -> int = buf_set_byte(b, 4128, 80) + buf_set_byte(b, 4129, 65) + buf_set_byte(b, 4130, 83) + buf_set_byte(b, 4131, 83) + buf_set_byte(b, 4132, 32) + buf_set_byte(b, 4133, 112) + buf_set_byte(b, 4134, 97) + buf_set_byte(b, 4135, 115) + buf_set_byte(b, 4136, 115) + buf_set_byte(b, 4137, 61) + buf_set_byte(b, 4138, 49) + buf_set_byte(b, 4139, 52) + buf_set_byte(b, 4140, 32) + buf_set_byte(b, 4141, 102) + buf_set_byte(b, 4142, 97) + buf_set_byte(b, 4143, 105);
/// Write literal "l=0".
fn w22_gs_cap_bpf_apps_policy_370239_is_0_3(b:int) -> int = buf_set_byte(b, 4144, 108) + buf_set_byte(b, 4145, 61) + buf_set_byte(b, 4146, 48) + buf_set_byte(b, 4147, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_1_0(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 67) + buf_set_byte(b, 4164, 65) + buf_set_byte(b, 4165, 80) + buf_set_byte(b, 4166, 95) + buf_set_byte(b, 4167, 66) + buf_set_byte(b, 4168, 80) + buf_set_byte(b, 4169, 70) + buf_set_byte(b, 4170, 95) + buf_set_byte(b, 4171, 65) + buf_set_byte(b, 4172, 80) + buf_set_byte(b, 4173, 80) + buf_set_byte(b, 4174, 83) + buf_set_byte(b, 4175, 95);
/// Write literal "POLICY=PASS".
fn w22_gs_cap_bpf_apps_policy_370239_is_1_1(b:int) -> int = buf_set_byte(b, 4176, 80) + buf_set_byte(b, 4177, 79) + buf_set_byte(b, 4178, 76) + buf_set_byte(b, 4179, 73) + buf_set_byte(b, 4180, 67) + buf_set_byte(b, 4181, 89) + buf_set_byte(b, 4182, 61) + buf_set_byte(b, 4183, 80) + buf_set_byte(b, 4184, 65) + buf_set_byte(b, 4185, 83) + buf_set_byte(b, 4186, 83) + buf_set_byte(b, 4187, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_0(b:int) -> int = buf_set_byte(b, 4200, 71) + buf_set_byte(b, 4201, 83) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 67) + buf_set_byte(b, 4204, 65) + buf_set_byte(b, 4205, 80) + buf_set_byte(b, 4206, 95) + buf_set_byte(b, 4207, 66) + buf_set_byte(b, 4208, 80) + buf_set_byte(b, 4209, 70) + buf_set_byte(b, 4210, 95) + buf_set_byte(b, 4211, 65) + buf_set_byte(b, 4212, 80) + buf_set_byte(b, 4213, 80) + buf_set_byte(b, 4214, 83) + buf_set_byte(b, 4215, 95);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_1(b:int) -> int = buf_set_byte(b, 4216, 80) + buf_set_byte(b, 4217, 79) + buf_set_byte(b, 4218, 76) + buf_set_byte(b, 4219, 73) + buf_set_byte(b, 4220, 67) + buf_set_byte(b, 4221, 89) + buf_set_byte(b, 4222, 61) + buf_set_byte(b, 4223, 70) + buf_set_byte(b, 4224, 65) + buf_set_byte(b, 4225, 73) + buf_set_byte(b, 4226, 76) + buf_set_byte(b, 4227, 32) + buf_set_byte(b, 4228, 69) + buf_set_byte(b, 4229, 82) + buf_set_byte(b, 4230, 82) + buf_set_byte(b, 4231, 95);
/// Write literal "EMPTY_APPS".
fn w22_gs_cap_bpf_apps_policy_370239_is_2_2(b:int) -> int = buf_set_byte(b, 4232, 69) + buf_set_byte(b, 4233, 77) + buf_set_byte(b, 4234, 80) + buf_set_byte(b, 4235, 84) + buf_set_byte(b, 4236, 89) + buf_set_byte(b, 4237, 95) + buf_set_byte(b, 4238, 65) + buf_set_byte(b, 4239, 80) + buf_set_byte(b, 4240, 80) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_0(b:int) -> int = buf_set_byte(b, 4256, 71) + buf_set_byte(b, 4257, 83) + buf_set_byte(b, 4258, 95) + buf_set_byte(b, 4259, 67) + buf_set_byte(b, 4260, 65) + buf_set_byte(b, 4261, 80) + buf_set_byte(b, 4262, 95) + buf_set_byte(b, 4263, 66) + buf_set_byte(b, 4264, 80) + buf_set_byte(b, 4265, 70) + buf_set_byte(b, 4266, 95) + buf_set_byte(b, 4267, 65) + buf_set_byte(b, 4268, 80) + buf_set_byte(b, 4269, 80) + buf_set_byte(b, 4270, 83) + buf_set_byte(b, 4271, 95);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_1(b:int) -> int = buf_set_byte(b, 4272, 80) + buf_set_byte(b, 4273, 79) + buf_set_byte(b, 4274, 76) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 67) + buf_set_byte(b, 4277, 89) + buf_set_byte(b, 4278, 61) + buf_set_byte(b, 4279, 70) + buf_set_byte(b, 4280, 65) + buf_set_byte(b, 4281, 73) + buf_set_byte(b, 4282, 76) + buf_set_byte(b, 4283, 32) + buf_set_byte(b, 4284, 69) + buf_set_byte(b, 4285, 82) + buf_set_byte(b, 4286, 82) + buf_set_byte(b, 4287, 95);
/// Write literal "ZERO_PARITY".
fn w22_gs_cap_bpf_apps_policy_370239_is_3_2(b:int) -> int = buf_set_byte(b, 4288, 90) + buf_set_byte(b, 4289, 69) + buf_set_byte(b, 4290, 82) + buf_set_byte(b, 4291, 79) + buf_set_byte(b, 4292, 95) + buf_set_byte(b, 4293, 80) + buf_set_byte(b, 4294, 65) + buf_set_byte(b, 4295, 82) + buf_set_byte(b, 4296, 73) + buf_set_byte(b, 4297, 84) + buf_set_byte(b, 4298, 89) + buf_set_byte(b, 4299, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_0(b:int) -> int = buf_set_byte(b, 4312, 71) + buf_set_byte(b, 4313, 83) + buf_set_byte(b, 4314, 95) + buf_set_byte(b, 4315, 67) + buf_set_byte(b, 4316, 65) + buf_set_byte(b, 4317, 80) + buf_set_byte(b, 4318, 95) + buf_set_byte(b, 4319, 66) + buf_set_byte(b, 4320, 80) + buf_set_byte(b, 4321, 70) + buf_set_byte(b, 4322, 95) + buf_set_byte(b, 4323, 65) + buf_set_byte(b, 4324, 80) + buf_set_byte(b, 4325, 80) + buf_set_byte(b, 4326, 83) + buf_set_byte(b, 4327, 95);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_1(b:int) -> int = buf_set_byte(b, 4328, 80) + buf_set_byte(b, 4329, 79) + buf_set_byte(b, 4330, 76) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 67) + buf_set_byte(b, 4333, 89) + buf_set_byte(b, 4334, 61) + buf_set_byte(b, 4335, 70) + buf_set_byte(b, 4336, 65) + buf_set_byte(b, 4337, 73) + buf_set_byte(b, 4338, 76) + buf_set_byte(b, 4339, 32) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 82) + buf_set_byte(b, 4342, 82) + buf_set_byte(b, 4343, 95);
/// Write literal "NZ_PARITY".
fn w22_gs_cap_bpf_apps_policy_370239_is_4_2(b:int) -> int = buf_set_byte(b, 4344, 78) + buf_set_byte(b, 4345, 90) + buf_set_byte(b, 4346, 95) + buf_set_byte(b, 4347, 80) + buf_set_byte(b, 4348, 65) + buf_set_byte(b, 4349, 82) + buf_set_byte(b, 4350, 73) + buf_set_byte(b, 4351, 84) + buf_set_byte(b, 4352, 89) + buf_set_byte(b, 4353, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_0(b:int) -> int = buf_set_byte(b, 4368, 71) + buf_set_byte(b, 4369, 83) + buf_set_byte(b, 4370, 95) + buf_set_byte(b, 4371, 67) + buf_set_byte(b, 4372, 65) + buf_set_byte(b, 4373, 80) + buf_set_byte(b, 4374, 95) + buf_set_byte(b, 4375, 66) + buf_set_byte(b, 4376, 80) + buf_set_byte(b, 4377, 70) + buf_set_byte(b, 4378, 95) + buf_set_byte(b, 4379, 65) + buf_set_byte(b, 4380, 80) + buf_set_byte(b, 4381, 80) + buf_set_byte(b, 4382, 83) + buf_set_byte(b, 4383, 95);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_1(b:int) -> int = buf_set_byte(b, 4384, 80) + buf_set_byte(b, 4385, 79) + buf_set_byte(b, 4386, 76) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 67) + buf_set_byte(b, 4389, 89) + buf_set_byte(b, 4390, 61) + buf_set_byte(b, 4391, 70) + buf_set_byte(b, 4392, 65) + buf_set_byte(b, 4393, 73) + buf_set_byte(b, 4394, 76) + buf_set_byte(b, 4395, 32) + buf_set_byte(b, 4396, 69) + buf_set_byte(b, 4397, 82) + buf_set_byte(b, 4398, 82) + buf_set_byte(b, 4399, 95);
/// Write literal "RUNNER_SIZE".
fn w22_gs_cap_bpf_apps_policy_370239_is_5_2(b:int) -> int = buf_set_byte(b, 4400, 82) + buf_set_byte(b, 4401, 85) + buf_set_byte(b, 4402, 78) + buf_set_byte(b, 4403, 78) + buf_set_byte(b, 4404, 69) + buf_set_byte(b, 4405, 82) + buf_set_byte(b, 4406, 95) + buf_set_byte(b, 4407, 83) + buf_set_byte(b, 4408, 73) + buf_set_byte(b, 4409, 90) + buf_set_byte(b, 4410, 69) + buf_set_byte(b, 4411, 10);
/// Write literal "GS_CAP_BPF_APPS_".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_0(b:int) -> int = buf_set_byte(b, 4424, 71) + buf_set_byte(b, 4425, 83) + buf_set_byte(b, 4426, 95) + buf_set_byte(b, 4427, 67) + buf_set_byte(b, 4428, 65) + buf_set_byte(b, 4429, 80) + buf_set_byte(b, 4430, 95) + buf_set_byte(b, 4431, 66) + buf_set_byte(b, 4432, 80) + buf_set_byte(b, 4433, 70) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 65) + buf_set_byte(b, 4436, 80) + buf_set_byte(b, 4437, 80) + buf_set_byte(b, 4438, 83) + buf_set_byte(b, 4439, 95);
/// Write literal "POLICY=FAIL ERR_".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_1(b:int) -> int = buf_set_byte(b, 4440, 80) + buf_set_byte(b, 4441, 79) + buf_set_byte(b, 4442, 76) + buf_set_byte(b, 4443, 73) + buf_set_byte(b, 4444, 67) + buf_set_byte(b, 4445, 89) + buf_set_byte(b, 4446, 61) + buf_set_byte(b, 4447, 70) + buf_set_byte(b, 4448, 65) + buf_set_byte(b, 4449, 73) + buf_set_byte(b, 4450, 76) + buf_set_byte(b, 4451, 32) + buf_set_byte(b, 4452, 69) + buf_set_byte(b, 4453, 82) + buf_set_byte(b, 4454, 82) + buf_set_byte(b, 4455, 95);
/// Write literal "BPF_BOUNDS".
fn w22_gs_cap_bpf_apps_policy_370239_is_6_2(b:int) -> int = buf_set_byte(b, 4456, 66) + buf_set_byte(b, 4457, 80) + buf_set_byte(b, 4458, 70) + buf_set_byte(b, 4459, 95) + buf_set_byte(b, 4460, 66) + buf_set_byte(b, 4461, 79) + buf_set_byte(b, 4462, 85) + buf_set_byte(b, 4463, 78) + buf_set_byte(b, 4464, 68) + buf_set_byte(b, 4465, 83) + buf_set_byte(b, 4466, 10);
/// Init policy message literals.
fn w22_gs_cap_bpf_apps_policy_370239_init_strings(b:int) -> int =
  let _s_st = w22_gs_cap_bpf_apps_policy_370239_is_0_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_2(b) + w22_gs_cap_bpf_apps_policy_370239_is_0_3(b) in
  let _s_ok = w22_gs_cap_bpf_apps_policy_370239_is_1_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_1_1(b) in
  let _s_e1 = w22_gs_cap_bpf_apps_policy_370239_is_2_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_2_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_2_2(b) in
  let _s_e2 = w22_gs_cap_bpf_apps_policy_370239_is_3_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_3_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_3_2(b) in
  let _s_e3 = w22_gs_cap_bpf_apps_policy_370239_is_4_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_4_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_4_2(b) in
  let _s_e4 = w22_gs_cap_bpf_apps_policy_370239_is_5_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_5_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_5_2(b) in
  let _s_e5 = w22_gs_cap_bpf_apps_policy_370239_is_6_0(b) + w22_gs_cap_bpf_apps_policy_370239_is_6_1(b) + w22_gs_cap_bpf_apps_policy_370239_is_6_2(b) in
  let _s_arg = buf_set_byte(b, 4480, 69) + buf_set_byte(b, 4481, 82) + buf_set_byte(b, 4482, 82) + buf_set_byte(b, 4483, 95) + buf_set_byte(b, 4484, 73) + buf_set_byte(b, 4485, 78) + buf_set_byte(b, 4486, 86) + buf_set_byte(b, 4487, 65) + buf_set_byte(b, 4488, 76) + buf_set_byte(b, 4489, 73) + buf_set_byte(b, 4490, 68) + buf_set_byte(b, 4491, 95) + buf_set_byte(b, 4492, 65) + buf_set_byte(b, 4493, 82) + buf_set_byte(b, 4494, 71) + buf_set_byte(b, 4495, 10) in
  let _s_fst = buf_set_byte(b, 4512, 45) + buf_set_byte(b, 4513, 45) + buf_set_byte(b, 4514, 115) + buf_set_byte(b, 4515, 101) + buf_set_byte(b, 4516, 108) + buf_set_byte(b, 4517, 102) + buf_set_byte(b, 4518, 116) + buf_set_byte(b, 4519, 101) + buf_set_byte(b, 4520, 115) + buf_set_byte(b, 4521, 116) + buf_set_byte(b, 4522, 0) in
  let _s_fgate = buf_set_byte(b, 4528, 45) + buf_set_byte(b, 4529, 45) + buf_set_byte(b, 4530, 103) + buf_set_byte(b, 4531, 97) + buf_set_byte(b, 4532, 116) + buf_set_byte(b, 4533, 101) + buf_set_byte(b, 4534, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Evaluate cap BPF parity and bounds.
fn w22_gs_cap_bpf_apps_policy_370239_cap_gate(total:int, z_ok:int, nz_ok:int, r_bytes:int, b_insns:int, b_bytes:int, max_insns:int, max_runner:int) -> int =
  total <= 0 ? 1 :
  (z_ok != total ? 2 :
  (nz_ok != total ? 3 :
  ((r_bytes <= 0 || r_bytes > max_runner) ? 4 :
  ((b_insns <= 0 || b_insns > max_insns || b_bytes <= 0) ? 5 : 0))));

/// Run cap BPF policy self-tests.
fn cap_selftest() -> int =
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 91, 728, 256, 65536) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(1, 1, 1, 1, 1, 8, 1, 1) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(12, 12, 12, 65536, 256, 2048, 256, 65536) == 0 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(0, 0, 0, 8192, 91, 728, 256, 65536) == 1 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 7, 8, 8192, 91, 728, 256, 65536) == 2 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 7, 8192, 91, 728, 256, 65536) == 3 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 0, 91, 728, 256, 65536) == 4 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 65537, 91, 728, 256, 65536) == 4 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 0, 728, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 257, 728, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(8, 8, 8, 8192, 91, 0, 256, 65536) == 5 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(0, 1, 1, 0, 0, 0, 256, 65536) == 1 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(5, 4, 3, 0, 0, 0, 256, 65536) == 2 ? 1 : 0) +
  (w22_gs_cap_bpf_apps_policy_370239_cap_gate(5, 5, 4, 0, 0, 0, 256, 65536) == 3 ? 1 : 0);

effect(write)
/// Emit policy verdict line.
fn emit_cap(b:int, code:int) -> int =
  code == 0 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4160, 28, 0) :
  (code == 1 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4200, 43, 1) :
  (code == 2 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4256, 44, 1) :
  (code == 3 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4312, 42, 1) :
  (code == 4 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4368, 44, 1) :
  w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4424, 43, 1)))));

effect(write, mmap)
/// Parse metrics and run cap BPF gate.
fn run_cap_gate(b:int) -> int =
  let a2 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 2) in
  let a3 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 3) in
  let a4 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 4) in
  let a5 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 5) in
  let a6 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 6) in
  let a7 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 7) in
  let a8 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 8) in
  let a9 = w22_gs_cap_bpf_apps_policy_370239_parse_nn(b, 9) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0)
    ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2)
    : emit_cap(b, w22_gs_cap_bpf_apps_policy_370239_cap_gate(a2, a3, a4, a5, a6, a7, a8, a9));

effect(write, mmap)
/// Dispatch selftest or gate mode.
fn w22_gs_cap_bpf_apps_policy_370239_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2) : (
    w22_gs_cap_bpf_apps_policy_370239_eq_arg(b, 1, 4512) == 1
      ? (cap_selftest() == 14 ? w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4096, 52, 0) : 1)
      : (w22_gs_cap_bpf_apps_policy_370239_eq_arg(b, 1, 4528) == 1 && ac == 10
        ? run_cap_gate(b)
        : w22_gs_cap_bpf_apps_policy_370239_emit_str(b, 4480, 16, 2))
  );

effect(mmap, write)
/// Run cap BPF apps policy CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_cap_bpf_apps_policy_370239_init_strings(b) in
  bi != 999999999 ? w22_gs_cap_bpf_apps_policy_370239_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
