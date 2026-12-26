// Pure-GS zero-libc policy core for scripts/gs-doctor.sh
import "std/slice.gs"
effect(write)
/// Write n bytes to fd.
fn w22_gs_doctor_policy_d519a0_fx_write(fd:int, buf:int, n:int) -> int = sys_write(fd, buf, n);

effect(mmap)
/// Parse decimal digit step.
fn w22_gs_doctor_policy_d519a0_step_parse_nn(b:int, i:int) -> int =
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
fn w22_gs_doctor_policy_d519a0_parse_nn(b:int, arg_idx:int) -> int =
  let z = bslice_put_u64_le_ret(b, 0, 0) + bslice_put_u64_le_ret(b, 8, 0) + bslice_put_u64_le_ret(b, 32, arg_idx) in
  let z1 = z != 999999999 ? iterate(w22_gs_doctor_policy_d519a0_step_parse_nn, 24, b) : 0 in
  (z1 != 999999999 && bslice_get_u64_le(b, 8) == 1) ? bslice_get_u64_le(b, 0) : (0 - 1);

/// Compare CLI arg byte step.
fn w22_gs_doctor_policy_d519a0_step_cmp_str(b:int, i:int) -> int =
  let done = bslice_get_u64_le(b, 8) in
  done != 0 ? b : (
    let c1 = cli_argv_byte(bslice_get_u64_le(b, 32), i) in
    let c2 = buf_byte(b, bslice_get_u64_le(b, 40) + i) in
    c1 != c2 ? (let _u = bslice_put_u64_le_ret(b, 16, 1) + bslice_put_u64_le_ret(b, 8, 1) in _u != 999999999 ? b : b)
             : (c1 == 0 ? (let _d = bslice_put_u64_le_ret(b, 8, 1) in _d != 999999999 ? b : b) : b)
  );

/// Match CLI arg to string.
fn w22_gs_doctor_policy_d519a0_eq_arg(b:int, arg_idx:int, soff:int) -> int =
  let z0 = bslice_put_u64_le_ret(b, 8, 0) in
  let z1 = bslice_put_u64_le_ret(z0, 16, 0) in
  let z2 = bslice_put_u64_le_ret(z1, 32, arg_idx) in
  let z3 = bslice_put_u64_le_ret(z2, 40, soff) in
  let z4 = iterate(w22_gs_doctor_policy_d519a0_step_cmp_str, 64, z3) in
  (z4 != 999999999 && bslice_get_u64_le(b, 16) == 0 && bslice_get_u64_le(b, 8) == 1) ? 1 : 0;

effect(write)
/// Write message slice and return rc.
fn w22_gs_doctor_policy_d519a0_emit_str(b:int, off:int, n:int, rc:int) -> int =
  let _w = w22_gs_doctor_policy_d519a0_fx_write(1, b + off, n) in
  _w >= 0 ? rc : 1;

/// Init doctor policy literals.
fn w22_gs_doctor_policy_d519a0_init_strings(b:int) -> int =
  let _s_selftest_ok = buf_set_byte(b, 4096, 71) + buf_set_byte(b, 4097, 83) + buf_set_byte(b, 4098, 95) + buf_set_byte(b, 4099, 68) + buf_set_byte(b, 4100, 79) + buf_set_byte(b, 4101, 67) + buf_set_byte(b, 4102, 84) + buf_set_byte(b, 4103, 79) + buf_set_byte(b, 4104, 82) + buf_set_byte(b, 4105, 95) + buf_set_byte(b, 4106, 80) + buf_set_byte(b, 4107, 79) + buf_set_byte(b, 4108, 76) + buf_set_byte(b, 4109, 73) + buf_set_byte(b, 4110, 67) + buf_set_byte(b, 4111, 89) + buf_set_byte(b, 4112, 95) + buf_set_byte(b, 4113, 83) + buf_set_byte(b, 4114, 69) + buf_set_byte(b, 4115, 76) + buf_set_byte(b, 4116, 70) + buf_set_byte(b, 4117, 84) + buf_set_byte(b, 4118, 69) + buf_set_byte(b, 4119, 83) + buf_set_byte(b, 4120, 84) + buf_set_byte(b, 4121, 61) + buf_set_byte(b, 4122, 80) + buf_set_byte(b, 4123, 65) + buf_set_byte(b, 4124, 83) + buf_set_byte(b, 4125, 83) + buf_set_byte(b, 4126, 32) + buf_set_byte(b, 4127, 112) + buf_set_byte(b, 4128, 97) + buf_set_byte(b, 4129, 115) + buf_set_byte(b, 4130, 115) + buf_set_byte(b, 4131, 61) + buf_set_byte(b, 4132, 49) + buf_set_byte(b, 4133, 52) + buf_set_byte(b, 4134, 32) + buf_set_byte(b, 4135, 102) + buf_set_byte(b, 4136, 97) + buf_set_byte(b, 4137, 105) + buf_set_byte(b, 4138, 108) + buf_set_byte(b, 4139, 61) + buf_set_byte(b, 4140, 48) + buf_set_byte(b, 4141, 10) in
  let _s_ok = buf_set_byte(b, 4144, 79) + buf_set_byte(b, 4145, 75) + buf_set_byte(b, 4146, 10) in
  let _s_pass = buf_set_byte(b, 4160, 71) + buf_set_byte(b, 4161, 83) + buf_set_byte(b, 4162, 95) + buf_set_byte(b, 4163, 68) + buf_set_byte(b, 4164, 79) + buf_set_byte(b, 4165, 67) + buf_set_byte(b, 4166, 84) + buf_set_byte(b, 4167, 79) + buf_set_byte(b, 4168, 82) + buf_set_byte(b, 4169, 95) + buf_set_byte(b, 4170, 80) + buf_set_byte(b, 4171, 79) + buf_set_byte(b, 4172, 76) + buf_set_byte(b, 4173, 73) + buf_set_byte(b, 4174, 67) + buf_set_byte(b, 4175, 89) + buf_set_byte(b, 4176, 61) + buf_set_byte(b, 4177, 80) + buf_set_byte(b, 4178, 65) + buf_set_byte(b, 4179, 83) + buf_set_byte(b, 4180, 83) + buf_set_byte(b, 4181, 10) in
  let _s_err_forb_files = buf_set_byte(b, 4192, 71) + buf_set_byte(b, 4193, 83) + buf_set_byte(b, 4194, 95) + buf_set_byte(b, 4195, 68) + buf_set_byte(b, 4196, 79) + buf_set_byte(b, 4197, 67) + buf_set_byte(b, 4198, 84) + buf_set_byte(b, 4199, 79) + buf_set_byte(b, 4200, 82) + buf_set_byte(b, 4201, 95) + buf_set_byte(b, 4202, 80) + buf_set_byte(b, 4203, 79) + buf_set_byte(b, 4204, 76) + buf_set_byte(b, 4205, 73) + buf_set_byte(b, 4206, 67) + buf_set_byte(b, 4207, 89) + buf_set_byte(b, 4208, 61) + buf_set_byte(b, 4209, 70) + buf_set_byte(b, 4210, 65) + buf_set_byte(b, 4211, 73) + buf_set_byte(b, 4212, 76) + buf_set_byte(b, 4213, 32) + buf_set_byte(b, 4214, 69) + buf_set_byte(b, 4215, 82) + buf_set_byte(b, 4216, 82) + buf_set_byte(b, 4217, 95) + buf_set_byte(b, 4218, 70) + buf_set_byte(b, 4219, 79) + buf_set_byte(b, 4220, 82) + buf_set_byte(b, 4221, 66) + buf_set_byte(b, 4222, 73) + buf_set_byte(b, 4223, 68) + buf_set_byte(b, 4224, 68) + buf_set_byte(b, 4225, 69) + buf_set_byte(b, 4226, 78) + buf_set_byte(b, 4227, 95) + buf_set_byte(b, 4228, 70) + buf_set_byte(b, 4229, 73) + buf_set_byte(b, 4230, 76) + buf_set_byte(b, 4231, 69) + buf_set_byte(b, 4232, 83) + buf_set_byte(b, 4233, 10) in
  let _s_err_forb_tools = buf_set_byte(b, 4240, 71) + buf_set_byte(b, 4241, 83) + buf_set_byte(b, 4242, 95) + buf_set_byte(b, 4243, 68) + buf_set_byte(b, 4244, 79) + buf_set_byte(b, 4245, 67) + buf_set_byte(b, 4246, 84) + buf_set_byte(b, 4247, 79) + buf_set_byte(b, 4248, 82) + buf_set_byte(b, 4249, 95) + buf_set_byte(b, 4250, 80) + buf_set_byte(b, 4251, 79) + buf_set_byte(b, 4252, 76) + buf_set_byte(b, 4253, 73) + buf_set_byte(b, 4254, 67) + buf_set_byte(b, 4255, 89) + buf_set_byte(b, 4256, 61) + buf_set_byte(b, 4257, 70) + buf_set_byte(b, 4258, 65) + buf_set_byte(b, 4259, 73) + buf_set_byte(b, 4260, 76) + buf_set_byte(b, 4261, 32) + buf_set_byte(b, 4262, 69) + buf_set_byte(b, 4263, 82) + buf_set_byte(b, 4264, 82) + buf_set_byte(b, 4265, 95) + buf_set_byte(b, 4266, 70) + buf_set_byte(b, 4267, 79) + buf_set_byte(b, 4268, 82) + buf_set_byte(b, 4269, 66) + buf_set_byte(b, 4270, 73) + buf_set_byte(b, 4271, 68) + buf_set_byte(b, 4272, 68) + buf_set_byte(b, 4273, 69) + buf_set_byte(b, 4274, 78) + buf_set_byte(b, 4275, 95) + buf_set_byte(b, 4276, 84) + buf_set_byte(b, 4277, 79) + buf_set_byte(b, 4278, 79) + buf_set_byte(b, 4279, 76) + buf_set_byte(b, 4280, 83) + buf_set_byte(b, 4281, 10) in
  let _s_err_native = buf_set_byte(b, 4288, 71) + buf_set_byte(b, 4289, 83) + buf_set_byte(b, 4290, 95) + buf_set_byte(b, 4291, 68) + buf_set_byte(b, 4292, 79) + buf_set_byte(b, 4293, 67) + buf_set_byte(b, 4294, 84) + buf_set_byte(b, 4295, 79) + buf_set_byte(b, 4296, 82) + buf_set_byte(b, 4297, 95) + buf_set_byte(b, 4298, 80) + buf_set_byte(b, 4299, 79) + buf_set_byte(b, 4300, 76) + buf_set_byte(b, 4301, 73) + buf_set_byte(b, 4302, 67) + buf_set_byte(b, 4303, 89) + buf_set_byte(b, 4304, 61) + buf_set_byte(b, 4305, 70) + buf_set_byte(b, 4306, 65) + buf_set_byte(b, 4307, 73) + buf_set_byte(b, 4308, 76) + buf_set_byte(b, 4309, 32) + buf_set_byte(b, 4310, 69) + buf_set_byte(b, 4311, 82) + buf_set_byte(b, 4312, 82) + buf_set_byte(b, 4313, 95) + buf_set_byte(b, 4314, 78) + buf_set_byte(b, 4315, 65) + buf_set_byte(b, 4316, 84) + buf_set_byte(b, 4317, 73) + buf_set_byte(b, 4318, 86) + buf_set_byte(b, 4319, 69) + buf_set_byte(b, 4320, 95) + buf_set_byte(b, 4321, 66) + buf_set_byte(b, 4322, 73) + buf_set_byte(b, 4323, 78) + buf_set_byte(b, 4324, 83) + buf_set_byte(b, 4325, 10) in
  let _s_err_apps = buf_set_byte(b, 4336, 71) + buf_set_byte(b, 4337, 83) + buf_set_byte(b, 4338, 95) + buf_set_byte(b, 4339, 68) + buf_set_byte(b, 4340, 79) + buf_set_byte(b, 4341, 67) + buf_set_byte(b, 4342, 84) + buf_set_byte(b, 4343, 79) + buf_set_byte(b, 4344, 82) + buf_set_byte(b, 4345, 95) + buf_set_byte(b, 4346, 80) + buf_set_byte(b, 4347, 79) + buf_set_byte(b, 4348, 76) + buf_set_byte(b, 4349, 73) + buf_set_byte(b, 4350, 67) + buf_set_byte(b, 4351, 89) + buf_set_byte(b, 4352, 61) + buf_set_byte(b, 4353, 70) + buf_set_byte(b, 4354, 65) + buf_set_byte(b, 4355, 73) + buf_set_byte(b, 4356, 76) + buf_set_byte(b, 4357, 32) + buf_set_byte(b, 4358, 69) + buf_set_byte(b, 4359, 82) + buf_set_byte(b, 4360, 82) + buf_set_byte(b, 4361, 95) + buf_set_byte(b, 4362, 65) + buf_set_byte(b, 4363, 80) + buf_set_byte(b, 4364, 80) + buf_set_byte(b, 4365, 83) + buf_set_byte(b, 4366, 95) + buf_set_byte(b, 4367, 77) + buf_set_byte(b, 4368, 73) + buf_set_byte(b, 4369, 83) + buf_set_byte(b, 4370, 83) + buf_set_byte(b, 4371, 73) + buf_set_byte(b, 4372, 78) + buf_set_byte(b, 4373, 71) + buf_set_byte(b, 4374, 10) in
  let _s_err_nc_none = buf_set_byte(b, 4384, 71) + buf_set_byte(b, 4385, 83) + buf_set_byte(b, 4386, 95) + buf_set_byte(b, 4387, 68) + buf_set_byte(b, 4388, 79) + buf_set_byte(b, 4389, 67) + buf_set_byte(b, 4390, 84) + buf_set_byte(b, 4391, 79) + buf_set_byte(b, 4392, 82) + buf_set_byte(b, 4393, 95) + buf_set_byte(b, 4394, 80) + buf_set_byte(b, 4395, 79) + buf_set_byte(b, 4396, 76) + buf_set_byte(b, 4397, 73) + buf_set_byte(b, 4398, 67) + buf_set_byte(b, 4399, 89) + buf_set_byte(b, 4400, 61) + buf_set_byte(b, 4401, 70) + buf_set_byte(b, 4402, 65) + buf_set_byte(b, 4403, 73) + buf_set_byte(b, 4404, 76) + buf_set_byte(b, 4405, 32) + buf_set_byte(b, 4406, 69) + buf_set_byte(b, 4407, 82) + buf_set_byte(b, 4408, 82) + buf_set_byte(b, 4409, 95) + buf_set_byte(b, 4410, 78) + buf_set_byte(b, 4411, 67) + buf_set_byte(b, 4412, 95) + buf_set_byte(b, 4413, 78) + buf_set_byte(b, 4414, 79) + buf_set_byte(b, 4415, 78) + buf_set_byte(b, 4416, 69) + buf_set_byte(b, 4417, 10) in
  let _s_err_nc_sha = buf_set_byte(b, 4432, 71) + buf_set_byte(b, 4433, 83) + buf_set_byte(b, 4434, 95) + buf_set_byte(b, 4435, 68) + buf_set_byte(b, 4436, 79) + buf_set_byte(b, 4437, 67) + buf_set_byte(b, 4438, 84) + buf_set_byte(b, 4439, 79) + buf_set_byte(b, 4440, 82) + buf_set_byte(b, 4441, 95) + buf_set_byte(b, 4442, 80) + buf_set_byte(b, 4443, 79) + buf_set_byte(b, 4444, 76) + buf_set_byte(b, 4445, 73) + buf_set_byte(b, 4446, 67) + buf_set_byte(b, 4447, 89) + buf_set_byte(b, 4448, 61) + buf_set_byte(b, 4449, 70) + buf_set_byte(b, 4450, 65) + buf_set_byte(b, 4451, 73) + buf_set_byte(b, 4452, 76) + buf_set_byte(b, 4453, 32) + buf_set_byte(b, 4454, 69) + buf_set_byte(b, 4455, 82) + buf_set_byte(b, 4456, 82) + buf_set_byte(b, 4457, 95) + buf_set_byte(b, 4458, 78) + buf_set_byte(b, 4459, 67) + buf_set_byte(b, 4460, 95) + buf_set_byte(b, 4461, 83) + buf_set_byte(b, 4462, 72) + buf_set_byte(b, 4463, 65) + buf_set_byte(b, 4464, 10) in
  let _s_err_nc_run = buf_set_byte(b, 4480, 71) + buf_set_byte(b, 4481, 83) + buf_set_byte(b, 4482, 95) + buf_set_byte(b, 4483, 68) + buf_set_byte(b, 4484, 79) + buf_set_byte(b, 4485, 67) + buf_set_byte(b, 4486, 84) + buf_set_byte(b, 4487, 79) + buf_set_byte(b, 4488, 82) + buf_set_byte(b, 4489, 95) + buf_set_byte(b, 4490, 80) + buf_set_byte(b, 4491, 79) + buf_set_byte(b, 4492, 76) + buf_set_byte(b, 4493, 73) + buf_set_byte(b, 4494, 67) + buf_set_byte(b, 4495, 89) + buf_set_byte(b, 4496, 61) + buf_set_byte(b, 4497, 70) + buf_set_byte(b, 4498, 65) + buf_set_byte(b, 4499, 73) + buf_set_byte(b, 4500, 76) + buf_set_byte(b, 4501, 32) + buf_set_byte(b, 4502, 69) + buf_set_byte(b, 4503, 82) + buf_set_byte(b, 4504, 82) + buf_set_byte(b, 4505, 95) + buf_set_byte(b, 4506, 78) + buf_set_byte(b, 4507, 67) + buf_set_byte(b, 4508, 95) + buf_set_byte(b, 4509, 82) + buf_set_byte(b, 4510, 85) + buf_set_byte(b, 4511, 78) + buf_set_byte(b, 4512, 10) in
  let _s_err_subsys = buf_set_byte(b, 4528, 71) + buf_set_byte(b, 4529, 83) + buf_set_byte(b, 4530, 95) + buf_set_byte(b, 4531, 68) + buf_set_byte(b, 4532, 79) + buf_set_byte(b, 4533, 67) + buf_set_byte(b, 4534, 84) + buf_set_byte(b, 4535, 79) + buf_set_byte(b, 4536, 82) + buf_set_byte(b, 4537, 95) + buf_set_byte(b, 4538, 80) + buf_set_byte(b, 4539, 79) + buf_set_byte(b, 4540, 76) + buf_set_byte(b, 4541, 73) + buf_set_byte(b, 4542, 67) + buf_set_byte(b, 4543, 89) + buf_set_byte(b, 4544, 61) + buf_set_byte(b, 4545, 70) + buf_set_byte(b, 4546, 65) + buf_set_byte(b, 4547, 73) + buf_set_byte(b, 4548, 76) + buf_set_byte(b, 4549, 32) + buf_set_byte(b, 4550, 69) + buf_set_byte(b, 4551, 82) + buf_set_byte(b, 4552, 82) + buf_set_byte(b, 4553, 95) + buf_set_byte(b, 4554, 83) + buf_set_byte(b, 4555, 85) + buf_set_byte(b, 4556, 66) + buf_set_byte(b, 4557, 83) + buf_set_byte(b, 4558, 89) + buf_set_byte(b, 4559, 83) + buf_set_byte(b, 4560, 95) + buf_set_byte(b, 4561, 68) + buf_set_byte(b, 4562, 82) + buf_set_byte(b, 4563, 73) + buf_set_byte(b, 4564, 70) + buf_set_byte(b, 4565, 84) + buf_set_byte(b, 4566, 10) in
  let _s_err_manifest = buf_set_byte(b, 4576, 71) + buf_set_byte(b, 4577, 83) + buf_set_byte(b, 4578, 95) + buf_set_byte(b, 4579, 68) + buf_set_byte(b, 4580, 79) + buf_set_byte(b, 4581, 67) + buf_set_byte(b, 4582, 84) + buf_set_byte(b, 4583, 79) + buf_set_byte(b, 4584, 82) + buf_set_byte(b, 4585, 95) + buf_set_byte(b, 4586, 80) + buf_set_byte(b, 4587, 79) + buf_set_byte(b, 4588, 76) + buf_set_byte(b, 4589, 73) + buf_set_byte(b, 4590, 67) + buf_set_byte(b, 4591, 89) + buf_set_byte(b, 4592, 61) + buf_set_byte(b, 4593, 70) + buf_set_byte(b, 4594, 65) + buf_set_byte(b, 4595, 73) + buf_set_byte(b, 4596, 76) + buf_set_byte(b, 4597, 32) + buf_set_byte(b, 4598, 69) + buf_set_byte(b, 4599, 82) + buf_set_byte(b, 4600, 82) + buf_set_byte(b, 4601, 95) + buf_set_byte(b, 4602, 77) + buf_set_byte(b, 4603, 65) + buf_set_byte(b, 4604, 78) + buf_set_byte(b, 4605, 73) + buf_set_byte(b, 4606, 70) + buf_set_byte(b, 4607, 69) + buf_set_byte(b, 4608, 83) + buf_set_byte(b, 4609, 84) + buf_set_byte(b, 4610, 95) + buf_set_byte(b, 4611, 68) + buf_set_byte(b, 4612, 82) + buf_set_byte(b, 4613, 73) + buf_set_byte(b, 4614, 70) + buf_set_byte(b, 4615, 84) + buf_set_byte(b, 4616, 10) in
  let _s_err_app = buf_set_byte(b, 4624, 69) + buf_set_byte(b, 4625, 82) + buf_set_byte(b, 4626, 82) + buf_set_byte(b, 4627, 95) + buf_set_byte(b, 4628, 85) + buf_set_byte(b, 4629, 78) + buf_set_byte(b, 4630, 75) + buf_set_byte(b, 4631, 78) + buf_set_byte(b, 4632, 79) + buf_set_byte(b, 4633, 87) + buf_set_byte(b, 4634, 78) + buf_set_byte(b, 4635, 95) + buf_set_byte(b, 4636, 65) + buf_set_byte(b, 4637, 80) + buf_set_byte(b, 4638, 80) + buf_set_byte(b, 4639, 10) in
  let _s_err_arg = buf_set_byte(b, 4656, 69) + buf_set_byte(b, 4657, 82) + buf_set_byte(b, 4658, 82) + buf_set_byte(b, 4659, 95) + buf_set_byte(b, 4660, 73) + buf_set_byte(b, 4661, 78) + buf_set_byte(b, 4662, 86) + buf_set_byte(b, 4663, 65) + buf_set_byte(b, 4664, 76) + buf_set_byte(b, 4665, 73) + buf_set_byte(b, 4666, 68) + buf_set_byte(b, 4667, 95) + buf_set_byte(b, 4668, 65) + buf_set_byte(b, 4669, 82) + buf_set_byte(b, 4670, 71) + buf_set_byte(b, 4671, 10) in
  let _s_flag_selftest = buf_set_byte(b, 4688, 45) + buf_set_byte(b, 4689, 45) + buf_set_byte(b, 4690, 115) + buf_set_byte(b, 4691, 101) + buf_set_byte(b, 4692, 108) + buf_set_byte(b, 4693, 102) + buf_set_byte(b, 4694, 116) + buf_set_byte(b, 4695, 101) + buf_set_byte(b, 4696, 115) + buf_set_byte(b, 4697, 116) + buf_set_byte(b, 4698, 0) in
  let _s_flag_score = buf_set_byte(b, 4704, 45) + buf_set_byte(b, 4705, 45) + buf_set_byte(b, 4706, 115) + buf_set_byte(b, 4707, 99) + buf_set_byte(b, 4708, 111) + buf_set_byte(b, 4709, 114) + buf_set_byte(b, 4710, 101) + buf_set_byte(b, 4711, 0) in
  let _s_flag_check_app = buf_set_byte(b, 4720, 45) + buf_set_byte(b, 4721, 45) + buf_set_byte(b, 4722, 99) + buf_set_byte(b, 4723, 104) + buf_set_byte(b, 4724, 101) + buf_set_byte(b, 4725, 99) + buf_set_byte(b, 4726, 107) + buf_set_byte(b, 4727, 45) + buf_set_byte(b, 4728, 97) + buf_set_byte(b, 4729, 112) + buf_set_byte(b, 4730, 112) + buf_set_byte(b, 4731, 0) in
  let _s_app_gc = buf_set_byte(b, 4736, 103) + buf_set_byte(b, 4737, 114) + buf_set_byte(b, 4738, 101) + buf_set_byte(b, 4739, 101) + buf_set_byte(b, 4740, 110) + buf_set_byte(b, 4741, 99) + buf_set_byte(b, 4742, 104) + buf_set_byte(b, 4743, 97) + buf_set_byte(b, 4744, 116) + buf_set_byte(b, 4745, 0) in
  let _s_app_om = buf_set_byte(b, 4752, 111) + buf_set_byte(b, 4753, 102) + buf_set_byte(b, 4754, 102) + buf_set_byte(b, 4755, 105) + buf_set_byte(b, 4756, 99) + buf_set_byte(b, 4757, 101) + buf_set_byte(b, 4758, 45) + buf_set_byte(b, 4759, 109) + buf_set_byte(b, 4760, 97) + buf_set_byte(b, 4761, 110) + buf_set_byte(b, 4762, 97) + buf_set_byte(b, 4763, 103) + buf_set_byte(b, 4764, 101) + buf_set_byte(b, 4765, 114) + buf_set_byte(b, 4766, 115) + buf_set_byte(b, 4767, 45) + buf_set_byte(b, 4768, 111) + buf_set_byte(b, 4769, 115) + buf_set_byte(b, 4770, 0) in
  let _s_app_mvpn = buf_set_byte(b, 4784, 109) + buf_set_byte(b, 4785, 121) + buf_set_byte(b, 4786, 118) + buf_set_byte(b, 4787, 112) + buf_set_byte(b, 4788, 110) + buf_set_byte(b, 4789, 0) in
  let _s_app_sl = buf_set_byte(b, 4800, 115) + buf_set_byte(b, 4801, 108) + buf_set_byte(b, 4802, 116) + buf_set_byte(b, 4803, 101) + buf_set_byte(b, 4804, 115) + buf_set_byte(b, 4805, 104) + buf_set_byte(b, 4806, 107) + buf_set_byte(b, 4807, 97) + buf_set_byte(b, 4808, 0) in
  let _s_app_ld = buf_set_byte(b, 4816, 108) + buf_set_byte(b, 4817, 101) + buf_set_byte(b, 4818, 100) + buf_set_byte(b, 4819, 103) + buf_set_byte(b, 4820, 101) + buf_set_byte(b, 4821, 114) + buf_set_byte(b, 4822, 0) in
  let _s_app_td = buf_set_byte(b, 4832, 116) + buf_set_byte(b, 4833, 101) + buf_set_byte(b, 4834, 110) + buf_set_byte(b, 4835, 100) + buf_set_byte(b, 4836, 101) + buf_set_byte(b, 4837, 114) + buf_set_byte(b, 4838, 0) in
  (_s_selftest_ok + _s_ok + _s_pass + _s_err_forb_files + _s_err_forb_tools + _s_err_native + _s_err_apps + _s_err_nc_none + _s_err_nc_sha + _s_err_nc_run + _s_err_subsys + _s_err_manifest + _s_err_app + _s_err_arg + _s_flag_selftest + _s_flag_score + _s_flag_check_app + _s_app_gc + _s_app_om + _s_app_mvpn + _s_app_sl + _s_app_ld + _s_app_td) != 999999999 ? b : b;

/// Compute doctor policy score code.
fn doctor_score(ff:int, ft:int, nb:int, at:int, au:int, nc:int, ns:int, nr:int, sf:int, mf:int) -> int =
  au < 0 ? 9 :
  (ff != 0 ? 1 :
  (ft != 0 ? 2 :
  (nb < 6 ? 3 :
  (at < 6 ? 4 :
  (nc <= 0 ? 5 :
  (ns != 0 ? 6 :
  (nr != 0 ? 7 :
  (sf != 0 ? 8 :
  (mf != 0 ? 9 : 0)))))))));

/// Run doctor policy self-tests.
fn doctor_selftest() -> int =
  (doctor_score(0,0,6,6,0,19,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(0,0,7,6,3,19,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(1,0,6,6,0,19,0,0,0,0) == 1 ? 1 : 0) +
  (doctor_score(0,1,6,6,0,19,0,0,0,0) == 2 ? 1 : 0) +
  (doctor_score(0,0,5,6,0,19,0,0,0,0) == 3 ? 1 : 0) +
  (doctor_score(0,0,6,5,0,19,0,0,0,0) == 4 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,0,0,0,0,0) == 5 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,1,0,0,0) == 6 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,1,0,0) == 7 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,1,0) == 8 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,0,1) == 9 ? 1 : 0) +
  (doctor_score(0,0,6,6,2,1,0,0,0,0) == 0 ? 1 : 0) +
  (doctor_score(2,1,6,6,0,19,0,0,0,0) == 1 ? 1 : 0) +
  (doctor_score(0,0,6,6,0,19,0,0,0,0) == 0 ? 1 : 0);

effect(write)
/// Emit doctor verdict line.
fn emit_doc_code(b:int, code:int) -> int =
  code == 0 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4160, 22, 0) :
  (code == 1 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4192, 42, 1) :
  (code == 2 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4240, 42, 1) :
  (code == 3 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4288, 38, 1) :
  (code == 4 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4336, 39, 1) :
  (code == 5 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4384, 34, 1) :
  (code == 6 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4432, 33, 1) :
  (code == 7 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4480, 33, 1) :
  (code == 8 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4528, 39, 1) :
  w22_gs_doctor_policy_d519a0_emit_str(b, 4576, 41, 1)))))))));

effect(mmap)
/// Check canonical app identifier.
fn is_canon_app(b:int) -> int =
  (w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4736) == 1 ||
   w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4752) == 1 ||
   w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4784) == 1 ||
   w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4800) == 1 ||
   w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4816) == 1 ||
   w22_gs_doctor_policy_d519a0_eq_arg(b, 2, 4832) == 1) ? 1 : 0;

effect(write, mmap)
/// Parse metrics and score doctor.
fn run_score(b:int) -> int =
  let ff = w22_gs_doctor_policy_d519a0_parse_nn(b, 2) in
  let ft = w22_gs_doctor_policy_d519a0_parse_nn(b, 3) in
  let nb = w22_gs_doctor_policy_d519a0_parse_nn(b, 4) in
  let at = w22_gs_doctor_policy_d519a0_parse_nn(b, 5) in
  let au = w22_gs_doctor_policy_d519a0_parse_nn(b, 6) in
  let nc = w22_gs_doctor_policy_d519a0_parse_nn(b, 7) in
  let ns = w22_gs_doctor_policy_d519a0_parse_nn(b, 8) in
  let nr = w22_gs_doctor_policy_d519a0_parse_nn(b, 9) in
  let sf = w22_gs_doctor_policy_d519a0_parse_nn(b, 10) in
  let mf = w22_gs_doctor_policy_d519a0_parse_nn(b, 11) in
  (ff < 0 || ft < 0 || nb < 0 || at < 0 || au < 0 || nc < 0 || ns < 0 || nr < 0 || sf < 0 || mf < 0)
    ? w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2)
    : emit_doc_code(b, doctor_score(ff, ft, nb, at, au, nc, ns, nr, sf, mf));

effect(write, mmap)
/// Dispatch selftest or score mode.
fn w22_gs_doctor_policy_d519a0_dispatch(b:int, ac:int) -> int =
  ac < 2 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2) : (
    w22_gs_doctor_policy_d519a0_eq_arg(b, 1, 4688) == 1
      ? (doctor_selftest() == 14 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4096, 46, 0) : 1)
      : (w22_gs_doctor_policy_d519a0_eq_arg(b, 1, 4704) == 1 && ac == 12
        ? run_score(b)
        : (w22_gs_doctor_policy_d519a0_eq_arg(b, 1, 4720) == 1 && ac == 3
          ? (is_canon_app(b) == 1 ? w22_gs_doctor_policy_d519a0_emit_str(b, 4144, 3, 0) : w22_gs_doctor_policy_d519a0_emit_str(b, 4624, 16, 2))
          : w22_gs_doctor_policy_d519a0_emit_str(b, 4656, 16, 2)))
  );

effect(mmap, write)
/// Run doctor policy evaluator CLI.
fn main(argc_dummy:int) -> int =
  let b = sys_mmap_rw(16384) in
  let bi = w22_gs_doctor_policy_d519a0_init_strings(b) in
  bi != 999999999 ? w22_gs_doctor_policy_d519a0_dispatch(b, cli_argc() + argc_dummy - argc_dummy) : 1;
