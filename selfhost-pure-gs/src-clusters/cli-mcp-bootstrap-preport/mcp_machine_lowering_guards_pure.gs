// Pure-GS extraction: src/mcp-stdio.mjs:9186-9285 (isMachineControlRegion, lowerIterations representation, machineCalls & nativeMachineInputLayout guards)
// Zero-libc deterministic ELF64, 8-scalar uint32 ABI (<8q -> <q)

fn is_machine_control_node(is_int_or_bool: int, op_code: int) -> int =
  (is_int_or_bool == 1 && op_code <= 16) ? 1 : 0;

fn affine_state_repr(has_events: int, has_static_phases: int, has_one_crossing: int, has_cycles: int, has_phase_key: int, has_poly: int, has_periodic: int) -> int =
  has_events == 1 ? (
    has_static_phases == 1 ? 1 :
    has_one_crossing == 1 ? 2 :
    has_phase_key == 1 ? 3 :
    has_cycles == 1 ? 4 : 0
  ) : (
    has_poly == 1 ? 5 :
    has_periodic == 1 ? 6 : 0
  );

fn call_lowering_action(has_calls: int, composed_equiv: int, has_admission: int) -> int =
  has_calls == 0 ? 0 :
  composed_equiv == 0 ? 9 :
  has_admission == 1 ? 2 : 1;

fn fixed_operator_check(op_id: int) -> int =
  op_id <= 13 ? 1 : 0;

fn input_layout_lane_mode(has_fn: int, all_fixed_coords: int, all_int_params: int) -> int =
  has_fn == 0 ? 9 :
  all_fixed_coords == 0 ? 0 :
  all_int_params == 1 ? 1 : 2;

fn main(op: int, a: int, b: int, c: int, d: int, e: int, f: int, g: int) -> int =
  op == 0 ? is_machine_control_node(a, b) :
  op == 1 ? affine_state_repr(a, b, c, d, e, f, g) :
  op == 2 ? call_lowering_action(a, b, c) :
  op == 3 ? fixed_operator_check(a) :
  op == 4 ? input_layout_lane_mode(a, b, c) : 9;
