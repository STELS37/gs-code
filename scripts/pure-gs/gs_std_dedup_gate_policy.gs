// Pure-GS zero-libc policy core for scripts/test-gs-std-dedup.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_std_dedup_gate_policy_9930bd_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Parse decimal digit step.
fn w22_gs_std_dedup_gate_policy_9930bd_step_parse_nn(b:int, i:int) -> int =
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
fn w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w22_gs_std_dedup_gate_policy_9930bd_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compare CLI arg byte step.
fn w22_gs_std_dedup_gate_policy_9930bd_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Match CLI arg to string.
fn w22_gs_std_dedup_gate_policy_9930bd_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w22_gs_std_dedup_gate_policy_9930bd_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Write message slice and return rc.
fn w22_gs_std_dedup_gate_policy_9930bd_emit_str(b:int, off:int, len:int, rc:int) -> int =
  let _w = w22_gs_std_dedup_gate_policy_9930bd_fx_write(1, b + off, len) in
  _w >= 0 ? rc : 1;

/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_0(b:int) -> int = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 83) + buf_set_byte(b, 4100, 84) + buf_set_byte(b, 4101, 68) + buf_set_byte(b, 4102, 95) + buf_set_byte(b, 4103, 68) + buf_set_byte(b, 4104, 69) + buf_set_byte(b, 4105, 68) + buf_set_byte(b, 4106, 85) + buf_set_byte(b, 4107, 80) + buf_set_byte(b, 4108, 95) + buf_set_byte(b, 4109, 71) + buf_set_byte(b, 4110, 65) + buf_set_byte(b, 4111, 84);
/// Write literal "E_POLICY_SELFTES".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_1(b:int) -> int = buf_set_byte(b, 4112, 69) + buf_set_byte(b, 4113, 95) + buf_set_byte(b, 4114, 80) + buf_set_byte(b, 4115, 79) + buf_set_byte(b, 4116, 76) + buf_set_byte(b, 4117, 73) + buf_set_byte(b, 4118, 67) + buf_set_byte(b, 4119, 89) + buf_set_byte(b, 4120, 95) + buf_set_byte(b, 4121, 83) + buf_set_byte(b, 4122, 69) + buf_set_byte(b, 4123, 76) + buf_set_byte(b, 4124, 70) + buf_set_byte(b, 4125, 84) + buf_set_byte(b, 4126, 69) + buf_set_byte(b, 4127, 83);
/// Write literal "T=PASS pass=14 f".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_2(b:int) -> int = buf_set_byte(b, 4128, 84) + buf_set_byte(b, 4129, 61) + buf_set_byte(b, 4130, 80) + buf_set_byte(b, 4131, 65) + buf_set_byte(b, 4132, 83) + buf_set_byte(b, 4133, 83) + buf_set_byte(b, 4134, 32) + buf_set_byte(b, 4135, 112) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 115) + buf_set_byte(b, 4138, 115) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 49) + buf_set_byte(b, 4141, 52) + buf_set_byte(b, 4142, 32) + buf_set_byte(b, 4143, 102);
/// Write literal "ail=0".
fn w22_gs_std_dedup_gate_policy_9930bd_is_0_3(b:int) -> int = buf_set_byte(b, 4144, 97) + buf_set_byte(b, 4145, 105) + buf_set_byte(b, 4146, 108) + buf_set_byte(b, 4147, 61) + buf_set_byte(b, 4148, 48) + buf_set_byte(b, 4149, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_1_0(b:int) -> int = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 83) + buf_set_byte(b, 4164, 84) + buf_set_byte(b, 4165, 68) + buf_set_byte(b, 4166, 95) + buf_set_byte(b, 4167, 68) + buf_set_byte(b, 4168, 69) + buf_set_byte(b, 4169, 68) + buf_set_byte(b, 4170, 85) + buf_set_byte(b, 4171, 80) + buf_set_byte(b, 4172, 95) + buf_set_byte(b, 4173, 71) + buf_set_byte(b, 4174, 65) + buf_set_byte(b, 4175, 84);
/// Write literal "E_POLICY=PASS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_1_1(b:int) -> int = buf_set_byte(b, 4176, 69) + buf_set_byte(b, 4177, 95) + buf_set_byte(b, 4178, 80) + buf_set_byte(b, 4179, 79) + buf_set_byte(b, 4180, 76) + buf_set_byte(b, 4181, 73) + buf_set_byte(b, 4182, 67) + buf_set_byte(b, 4183, 89) + buf_set_byte(b, 4184, 61) + buf_set_byte(b, 4185, 80) + buf_set_byte(b, 4186, 65) + buf_set_byte(b, 4187, 83) + buf_set_byte(b, 4188, 83) + buf_set_byte(b, 4189, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_0(b:int) -> int = buf_set_byte(b, 4200, 71) + buf_set_byte(b, 4201, 83) + buf_set_byte(b, 4202, 95) + buf_set_byte(b, 4203, 83) + buf_set_byte(b, 4204, 84) + buf_set_byte(b, 4205, 68) + buf_set_byte(b, 4206, 95) + buf_set_byte(b, 4207, 68) + buf_set_byte(b, 4208, 69) + buf_set_byte(b, 4209, 68) + buf_set_byte(b, 4210, 85) + buf_set_byte(b, 4211, 80) + buf_set_byte(b, 4212, 95) + buf_set_byte(b, 4213, 71) + buf_set_byte(b, 4214, 65) + buf_set_byte(b, 4215, 84);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_1(b:int) -> int = buf_set_byte(b, 4216, 69) + buf_set_byte(b, 4217, 95) + buf_set_byte(b, 4218, 80) + buf_set_byte(b, 4219, 79) + buf_set_byte(b, 4220, 76) + buf_set_byte(b, 4221, 73) + buf_set_byte(b, 4222, 67) + buf_set_byte(b, 4223, 89) + buf_set_byte(b, 4224, 61) + buf_set_byte(b, 4225, 70) + buf_set_byte(b, 4226, 65) + buf_set_byte(b, 4227, 73) + buf_set_byte(b, 4228, 76) + buf_set_byte(b, 4229, 32) + buf_set_byte(b, 4230, 69) + buf_set_byte(b, 4231, 82);
/// Write literal "R_DUP_HINTS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_2_2(b:int) -> int = buf_set_byte(b, 4232, 82) + buf_set_byte(b, 4233, 95) + buf_set_byte(b, 4234, 68) + buf_set_byte(b, 4235, 85) + buf_set_byte(b, 4236, 80) + buf_set_byte(b, 4237, 95) + buf_set_byte(b, 4238, 72) + buf_set_byte(b, 4239, 73) + buf_set_byte(b, 4240, 78) + buf_set_byte(b, 4241, 84) + buf_set_byte(b, 4242, 83) + buf_set_byte(b, 4243, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_0(b:int) -> int = buf_set_byte(b, 4248, 71) + buf_set_byte(b, 4249, 83) + buf_set_byte(b, 4250, 95) + buf_set_byte(b, 4251, 83) + buf_set_byte(b, 4252, 84) + buf_set_byte(b, 4253, 68) + buf_set_byte(b, 4254, 95) + buf_set_byte(b, 4255, 68) + buf_set_byte(b, 4256, 69) + buf_set_byte(b, 4257, 68) + buf_set_byte(b, 4258, 85) + buf_set_byte(b, 4259, 80) + buf_set_byte(b, 4260, 95) + buf_set_byte(b, 4261, 71) + buf_set_byte(b, 4262, 65) + buf_set_byte(b, 4263, 84);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_1(b:int) -> int = buf_set_byte(b, 4264, 69) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 80) + buf_set_byte(b, 4267, 79) + buf_set_byte(b, 4268, 76) + buf_set_byte(b, 4269, 73) + buf_set_byte(b, 4270, 67) + buf_set_byte(b, 4271, 89) + buf_set_byte(b, 4272, 61) + buf_set_byte(b, 4273, 70) + buf_set_byte(b, 4274, 65) + buf_set_byte(b, 4275, 73) + buf_set_byte(b, 4276, 76) + buf_set_byte(b, 4277, 32) + buf_set_byte(b, 4278, 69) + buf_set_byte(b, 4279, 82);
/// Write literal "R_STRICT_BYPASS".
fn w22_gs_std_dedup_gate_policy_9930bd_is_3_2(b:int) -> int = buf_set_byte(b, 4280, 82) + buf_set_byte(b, 4281, 95) + buf_set_byte(b, 4282, 83) + buf_set_byte(b, 4283, 84) + buf_set_byte(b, 4284, 82) + buf_set_byte(b, 4285, 73) + buf_set_byte(b, 4286, 67) + buf_set_byte(b, 4287, 84) + buf_set_byte(b, 4288, 95) + buf_set_byte(b, 4289, 66) + buf_set_byte(b, 4290, 89) + buf_set_byte(b, 4291, 80) + buf_set_byte(b, 4292, 65) + buf_set_byte(b, 4293, 83) + buf_set_byte(b, 4294, 83) + buf_set_byte(b, 4295, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_0(b:int) -> int = buf_set_byte(b, 4304, 71) + buf_set_byte(b, 4305, 83) + buf_set_byte(b, 4306, 95) + buf_set_byte(b, 4307, 83) + buf_set_byte(b, 4308, 84) + buf_set_byte(b, 4309, 68) + buf_set_byte(b, 4310, 95) + buf_set_byte(b, 4311, 68) + buf_set_byte(b, 4312, 69) + buf_set_byte(b, 4313, 68) + buf_set_byte(b, 4314, 85) + buf_set_byte(b, 4315, 80) + buf_set_byte(b, 4316, 95) + buf_set_byte(b, 4317, 71) + buf_set_byte(b, 4318, 65) + buf_set_byte(b, 4319, 84);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_1(b:int) -> int = buf_set_byte(b, 4320, 69) + buf_set_byte(b, 4321, 95) + buf_set_byte(b, 4322, 80) + buf_set_byte(b, 4323, 79) + buf_set_byte(b, 4324, 76) + buf_set_byte(b, 4325, 73) + buf_set_byte(b, 4326, 67) + buf_set_byte(b, 4327, 89) + buf_set_byte(b, 4328, 61) + buf_set_byte(b, 4329, 70) + buf_set_byte(b, 4330, 65) + buf_set_byte(b, 4331, 73) + buf_set_byte(b, 4332, 76) + buf_set_byte(b, 4333, 32) + buf_set_byte(b, 4334, 69) + buf_set_byte(b, 4335, 82);
/// Write literal "R_CLEAN_FALSE_PO".
fn w22_gs_std_dedup_gate_policy_9930bd_is_4_2(b:int) -> int = buf_set_byte(b, 4336, 82) + buf_set_byte(b, 4337, 95) + buf_set_byte(b, 4338, 67) + buf_set_byte(b, 4339, 76) + buf_set_byte(b, 4340, 69) + buf_set_byte(b, 4341, 65) + buf_set_byte(b, 4342, 78) + buf_set_byte(b, 4343, 95) + buf_set_byte(b, 4344, 70) + buf_set_byte(b, 4345, 65) + buf_set_byte(b, 4346, 76) + buf_set_byte(b, 4347, 83) + buf_set_byte(b, 4348, 69) + buf_set_byte(b, 4349, 95) + buf_set_byte(b, 4350, 80) + buf_set_byte(b, 4351, 79);
/// Write trailing error literal chunk.
fn is_4_3(b:int) -> int = buf_set_byte(b, 4352, 83) + buf_set_byte(b, 4353, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_0(b:int) -> int = buf_set_byte(b, 4360, 71) + buf_set_byte(b, 4361, 83) + buf_set_byte(b, 4362, 95) + buf_set_byte(b, 4363, 83) + buf_set_byte(b, 4364, 84) + buf_set_byte(b, 4365, 68) + buf_set_byte(b, 4366, 95) + buf_set_byte(b, 4367, 68) + buf_set_byte(b, 4368, 69) + buf_set_byte(b, 4369, 68) + buf_set_byte(b, 4370, 85) + buf_set_byte(b, 4371, 80) + buf_set_byte(b, 4372, 95) + buf_set_byte(b, 4373, 71) + buf_set_byte(b, 4374, 65) + buf_set_byte(b, 4375, 84);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_1(b:int) -> int = buf_set_byte(b, 4376, 69) + buf_set_byte(b, 4377, 95) + buf_set_byte(b, 4378, 80) + buf_set_byte(b, 4379, 79) + buf_set_byte(b, 4380, 76) + buf_set_byte(b, 4381, 73) + buf_set_byte(b, 4382, 67) + buf_set_byte(b, 4383, 89) + buf_set_byte(b, 4384, 61) + buf_set_byte(b, 4385, 70) + buf_set_byte(b, 4386, 65) + buf_set_byte(b, 4387, 73) + buf_set_byte(b, 4388, 76) + buf_set_byte(b, 4389, 32) + buf_set_byte(b, 4390, 69) + buf_set_byte(b, 4391, 82);
/// Write literal "R_AUTOFIX_STATE".
fn w22_gs_std_dedup_gate_policy_9930bd_is_5_2(b:int) -> int = buf_set_byte(b, 4392, 82) + buf_set_byte(b, 4393, 95) + buf_set_byte(b, 4394, 65) + buf_set_byte(b, 4395, 85) + buf_set_byte(b, 4396, 84) + buf_set_byte(b, 4397, 79) + buf_set_byte(b, 4398, 70) + buf_set_byte(b, 4399, 73) + buf_set_byte(b, 4400, 88) + buf_set_byte(b, 4401, 95) + buf_set_byte(b, 4402, 83) + buf_set_byte(b, 4403, 84) + buf_set_byte(b, 4404, 65) + buf_set_byte(b, 4405, 84) + buf_set_byte(b, 4406, 69) + buf_set_byte(b, 4407, 10);
/// Write literal "GS_STD_DEDUP_GAT".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_0(b:int) -> int = buf_set_byte(b, 4416, 71) + buf_set_byte(b, 4417, 83) + buf_set_byte(b, 4418, 95) + buf_set_byte(b, 4419, 83) + buf_set_byte(b, 4420, 84) + buf_set_byte(b, 4421, 68) + buf_set_byte(b, 4422, 95) + buf_set_byte(b, 4423, 68) + buf_set_byte(b, 4424, 69) + buf_set_byte(b, 4425, 68) + buf_set_byte(b, 4426, 85) + buf_set_byte(b, 4427, 80) + buf_set_byte(b, 4428, 95) + buf_set_byte(b, 4429, 71) + buf_set_byte(b, 4430, 65) + buf_set_byte(b, 4431, 84);
/// Write literal "E_POLICY=FAIL ER".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_1(b:int) -> int = buf_set_byte(b, 4432, 69) + buf_set_byte(b, 4433, 95) + buf_set_byte(b, 4434, 80) + buf_set_byte(b, 4435, 79) + buf_set_byte(b, 4436, 76) + buf_set_byte(b, 4437, 73) + buf_set_byte(b, 4438, 67) + buf_set_byte(b, 4439, 89) + buf_set_byte(b, 4440, 61) + buf_set_byte(b, 4441, 70) + buf_set_byte(b, 4442, 65) + buf_set_byte(b, 4443, 73) + buf_set_byte(b, 4444, 76) + buf_set_byte(b, 4445, 32) + buf_set_byte(b, 4446, 69) + buf_set_byte(b, 4447, 82);
/// Write literal "R_STALE_INDEX".
fn w22_gs_std_dedup_gate_policy_9930bd_is_6_2(b:int) -> int = buf_set_byte(b, 4448, 82) + buf_set_byte(b, 4449, 95) + buf_set_byte(b, 4450, 83) + buf_set_byte(b, 4451, 84) + buf_set_byte(b, 4452, 65) + buf_set_byte(b, 4453, 76) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 95) + buf_set_byte(b, 4456, 73) + buf_set_byte(b, 4457, 78) + buf_set_byte(b, 4458, 68) + buf_set_byte(b, 4459, 69) + buf_set_byte(b, 4460, 88) + buf_set_byte(b, 4461, 10);
/// Init policy message literals.
fn w22_gs_std_dedup_gate_policy_9930bd_init_strings(b:int) -> int =
  let _s_st = w22_gs_std_dedup_gate_policy_9930bd_is_0_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_2(b) + w22_gs_std_dedup_gate_policy_9930bd_is_0_3(b) in
  let _s_ok = w22_gs_std_dedup_gate_policy_9930bd_is_1_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_1_1(b) in
  let _s_e1 = w22_gs_std_dedup_gate_policy_9930bd_is_2_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_2_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_2_2(b) in
  let _s_e2 = w22_gs_std_dedup_gate_policy_9930bd_is_3_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_3_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_3_2(b) in
  let _s_e3 = w22_gs_std_dedup_gate_policy_9930bd_is_4_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_4_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_4_2(b) + is_4_3(b) in
  let _s_e4 = w22_gs_std_dedup_gate_policy_9930bd_is_5_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_5_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_5_2(b) in
  let _s_e5 = w22_gs_std_dedup_gate_policy_9930bd_is_6_0(b) + w22_gs_std_dedup_gate_policy_9930bd_is_6_1(b) + w22_gs_std_dedup_gate_policy_9930bd_is_6_2(b) in
  let _s_arg = buf_set_byte(b, 4472, 69) + buf_set_byte(b, 4473, 82) + buf_set_byte(b, 4474, 82) + buf_set_byte(b, 4475, 95) + buf_set_byte(b, 4476, 73) + buf_set_byte(b, 4477, 78) + buf_set_byte(b, 4478, 86) + buf_set_byte(b, 4479, 65) + buf_set_byte(b, 4480, 76) + buf_set_byte(b, 4481, 73) + buf_set_byte(b, 4482, 68) + buf_set_byte(b, 4483, 95) + buf_set_byte(b, 4484, 65) + buf_set_byte(b, 4485, 82) + buf_set_byte(b, 4486, 71) + buf_set_byte(b, 4487, 10) in
  let _s_fst = buf_set_byte(b, 4504, 45) + buf_set_byte(b, 4505, 45) + buf_set_byte(b, 4506, 115) + buf_set_byte(b, 4507, 101) + buf_set_byte(b, 4508, 108) + buf_set_byte(b, 4509, 102) + buf_set_byte(b, 4510, 116) + buf_set_byte(b, 4511, 101) + buf_set_byte(b, 4512, 115) + buf_set_byte(b, 4513, 116) + buf_set_byte(b, 4514, 0) in
  let _s_fgate = buf_set_byte(b, 4520, 45) + buf_set_byte(b, 4521, 45) + buf_set_byte(b, 4522, 103) + buf_set_byte(b, 4523, 97) + buf_set_byte(b, 4524, 116) + buf_set_byte(b, 4525, 101) + buf_set_byte(b, 4526, 0) in
  (_s_st + _s_ok + _s_e1 + _s_e2 + _s_e3 + _s_e4 + _s_e5 + _s_arg + _s_fst + _s_fgate) != 999999999 ? b : b;

/// Evaluate std dedup policy counters.
fn dedup_gate(d_chk:int, d_hints:int, strict_rej:int, c_chk:int, c_hints:int, af_dry:int, af_live:int, af_rem:int, idx_fresh:int) -> int =
  (d_chk != 4 || d_hints != 3) ? 1 :
  (strict_rej != 1 ? 2 :
  ((c_chk != 1 || c_hints != 0) ? 3 :
  ((af_dry != 1 || af_live != 1 || af_rem != 0) ? 4 :
  (idx_fresh != 1 ? 5 : 0))));

/// Run dedup policy self-tests.
fn dedup_selftest() -> int =
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 0, 1) == 0 ? 1 : 0) +
  (dedup_gate(3, 3, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 2, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 4, 1, 1, 0, 1, 1, 0, 1) == 1 ? 1 : 0) +
  (dedup_gate(4, 3, 0, 1, 0, 1, 1, 0, 1) == 2 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 0, 0, 1, 1, 0, 1) == 3 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 1, 1, 1, 0, 1) == 3 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 0, 1, 0, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 0, 0, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 1, 1) == 4 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 1, 0, 1, 1, 0, 0) == 5 ? 1 : 0) +
  (dedup_gate(0, 0, 0, 0, 1, 0, 0, 1, 0) == 1 ? 1 : 0) +
  (dedup_gate(4, 3, 0, 0, 1, 0, 0, 1, 0) == 2 ? 1 : 0) +
  (dedup_gate(4, 3, 1, 2, 0, 1, 1, 0, 1) == 3 ? 1 : 0);

effect(write)
/// Emit policy verdict line.
fn emit_dedup(b:int, code:int) -> int =
  code == 0 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4160, 30, 0) :
  (code == 1 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4200, 44, 1) :
  (code == 2 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4248, 48, 1) :
  (code == 3 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4304, 50, 1) :
  (code == 4 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4360, 48, 1) :
  w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4416, 46, 1)))));

effect(write, mmap)
/// Parse metrics and run dedup gate.
fn run_dedup_gate(b:int) -> int =
  let a2 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 2) in
  let a3 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 3) in
  let a4 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 4) in
  let a5 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 5) in
  let a6 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 6) in
  let a7 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 7) in
  let a8 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 8) in
  let a9 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 9) in
  let a10 = w22_gs_std_dedup_gate_policy_9930bd_parse_nn(b, 10) in
  (a2 < 0 || a3 < 0 || a4 < 0 || a5 < 0 || a6 < 0 || a7 < 0 || a8 < 0 || a9 < 0 || a10 < 0)
    ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2)
    : emit_dedup(b, dedup_gate(a2, a3, a4, a5, a6, a7, a8, a9, a10));

effect(write, mmap)
/// Dispatch selftest or gate mode.
fn w22_gs_std_dedup_gate_policy_9930bd_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2) : (
    w22_gs_std_dedup_gate_policy_9930bd_eq_arg(b, 1, 4504) == 1
      ? (dedup_selftest() == 14 ? w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4096, 54, 0) : 1)
      : (w22_gs_std_dedup_gate_policy_9930bd_eq_arg(b, 1, 4520) == 1 && ac == 11
        ? run_dedup_gate(b)
        : w22_gs_std_dedup_gate_policy_9930bd_emit_str(b, 4472, 16, 2))
  );

effect(mmap, write)
/// Run std dedup gate policy CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_std_dedup_gate_policy_9930bd_init_strings(b) in
  bi != 999999999 ? w22_gs_std_dedup_gate_policy_9930bd_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
