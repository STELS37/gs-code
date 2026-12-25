// Pure-GS zero-libc port of src/mcp-stdio.mjs schedulePhysical & physicalTarget guards (W70).
// Mirrors lines 1675-1708.
// Scalar ABI (8 int64 inputs, 1 int64 result): (mode, a, b, c, d, e, f, g)
//   mode=0: selftest() -> 0 PASS, 1..12 fail code
//   mode=1: should_reverse_commutative(is_comm, has_two, dies1, dies0, reg1_is_res) -> 1 reverse, 0 keep
//   mode=2: schedule_cost(frame_cost, is_thumb, loads, stores) -> total cost
//   mode=3: physical_target_ok(addr_bits, abi_width, param_count, abi_args) -> 0 ok, 1 addr, 2 params
//   mode=4: verify_bytes_len_ok(byte_len) -> 1 if 1..65536, 0 else
//   mode=5: stack_capacity_for(stack_enabled, max_bytes) -> max_bytes or 0
//   mode=6: load_dst_mode(has_ptr, ptr_dies) -> 1 reuse, 0 acquire

fn should_reverse_commutative(is_comm:int, has_two:int, dies1:int, dies0:int, reg1_is_res:int) -> int =
  (is_comm != 0 && has_two != 0 && dies1 != 0 && (dies0 == 0 || reg1_is_res != 0)) ? 1 : 0;

fn schedule_cost(frame_cost:int, is_thumb:int, loads:int, stores:int) -> int =
  frame_cost + (is_thumb != 0 ? (loads + stores) : 0);

fn physical_target_ok(addr_bits:int, abi_width:int, param_count:int, abi_args:int) -> int =
  addr_bits > abi_width ? 1 :
  (param_count > abi_args ? 2 : 0);

fn verify_bytes_len_ok(byte_len:int) -> int =
  (byte_len >= 1 && byte_len <= 65536) ? 1 : 0;

fn stack_capacity_for(stack_enabled:int, max_bytes:int) -> int =
  stack_enabled != 0 ? max_bytes : 0;

fn load_dst_mode(has_ptr:int, ptr_dies:int) -> int =
  (has_ptr != 0 && ptr_dies != 0) ? 1 : 0;

fn selftest() -> int =
  should_reverse_commutative(1, 1, 1, 0, 0) != 1 ? 1 :
  (should_reverse_commutative(1, 1, 1, 1, 1) != 1 ? 2 :
  (should_reverse_commutative(1, 1, 1, 1, 0) != 0 ? 3 :
  (should_reverse_commutative(0, 1, 1, 0, 0) != 0 ? 4 :
  (schedule_cost(10, 1, 2, 3) != 15 ? 5 :
  (schedule_cost(10, 0, 2, 3) != 10 ? 6 :
  (physical_target_ok(33, 32, 2, 4) != 1 ? 7 :
  (physical_target_ok(32, 32, 5, 4) != 2 ? 8 :
  (physical_target_ok(32, 32, 4, 4) != 0 ? 9 :
  (verify_bytes_len_ok(0) != 0 ? 10 :
  (verify_bytes_len_ok(65537) != 0 ? 11 :
  (load_dst_mode(1, 1) != 1 ? 12 : 0)))))))))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  mode == 0 ? selftest() :
  (mode == 1 ? should_reverse_commutative(a, b, c, d, e) :
  (mode == 2 ? schedule_cost(a, b, c, d) :
  (mode == 3 ? physical_target_ok(a, b, c, d) :
  (mode == 4 ? verify_bytes_len_ok(a) :
  (mode == 5 ? stack_capacity_for(a, b) :
  (mode == 6 ? load_dst_mode(a, b) : -99))))));
