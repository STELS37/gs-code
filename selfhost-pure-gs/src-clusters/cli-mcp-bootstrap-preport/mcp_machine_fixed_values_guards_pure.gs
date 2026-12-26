// Pure-GS extraction: src/mcp-stdio.mjs:9286-9385 (packNativeMachineArguments, fixedMachineBindings admission, machineFixedValues & machineFunction hash guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn pack_args_guard(has_layout: int, layout_len: int, abi_max_args: int) -> int =
  (has_layout == 0 || layout_len > abi_max_args) ? 9 : 1;

fn fixed_coord_admission(is_bool: int, has_tag: int) -> int =
  (is_bool == 1 || has_tag == 1) ? 1 : 0;

fn machine_fixed_obs_guard(observed: int, is_safe_int: int, obs_nonneg: int, has_output: int) -> int =
  (observed == 1 && (is_safe_int == 0 || obs_nonneg == 0 || has_output == 0)) ? 9 : 1;

fn machine_fixed_eligible(res_ok: int, all_fixed: int, need_proj: int, has_struct_or_obs: int) -> int =
  (res_ok == 1 && all_fixed == 1 && need_proj == 1 && has_struct_or_obs == 1) ? 1 : 0;

fn machine_fn_exec_hash_mode(has_call_comp: int, has_recurrence: int, has_fixed_proj: int) -> int =
  has_fixed_proj == 1 ? 3 :
  has_call_comp == 1 ? 2 :
  has_recurrence == 1 ? 1 : 0;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? pack_args_guard(a, b, c) :
  op == 1 ? fixed_coord_admission(a, b) :
  op == 2 ? machine_fixed_obs_guard(a, b, c, d) :
  op == 3 ? machine_fixed_eligible(a, b, c, d) :
  op == 4 ? machine_fn_exec_hash_mode(a, b, c) : 9;
