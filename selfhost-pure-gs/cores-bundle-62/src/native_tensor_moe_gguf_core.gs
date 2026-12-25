fn is_valid_dims(h:int, d:int, e_cnt:int, k_cnt:int, shared:int, layers:int) -> int =
  (h > 0) ?
    ((d > 0) ?
      ((e_cnt > 0) ?
        ((k_cnt > 0) ?
          ((shared > 0) ?
            ((layers > 0) ? 1 : 0) : 0) : 0) : 0) : 0) : 0;

fn is_routed_key(key_id:int) -> int =
  (key_id == 1) ? 1 : ((key_id == 2) ? 1 : ((key_id == 3) ? 1 : 0));

fn is_valid_layer(closed:int, layer:int, layers:int) -> int =
  (closed == 0) ?
    ((layer >= layers) ? 0 : 1) : 0;

fn is_valid_expert(exp_id:int, e_cnt:int) -> int =
  (exp_id >= e_cnt) ? 0 : 1;

fn max_single_token_bytes(always_bytes:int, one_expert_bytes:int, k_cnt:int) -> int =
  always_bytes + one_expert_bytes * k_cnt;

fn all_ffn_bytes(routed_bytes:int, shared_and_router_bytes:int) -> int =
  routed_bytes + shared_and_router_bytes;

fn selected_param_bytes(one_expert_bytes:int, distinct_experts:int, shared_and_router_bytes:int) -> int =
  one_expert_bytes * distinct_experts + shared_and_router_bytes;

fn avoided_param_bytes(routed_bytes:int, shared_and_router_bytes:int, selected_bytes:int) -> int =
  (routed_bytes + shared_and_router_bytes) - selected_bytes;

fn placement_delta(after_val:int, before_val:int) -> int =
  after_val - before_val;

fn tensor_spec_ok(exists:int, has_bytes:int, shape_eq:int) -> int =
  (exists == 1) ?
    ((has_bytes == 1) ?
      ((shape_eq == 1) ? 1 : 0) : 0) : 0;

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? is_valid_dims(a, b, c, d, e, f) :
  (mode == 1) ? is_routed_key(a) :
  (mode == 2) ? is_valid_layer(a, b, c) :
  (mode == 3) ? is_valid_expert(a, b) :
  (mode == 4) ? max_single_token_bytes(a, b, c) :
  (mode == 5) ? all_ffn_bytes(a, b) :
  (mode == 6) ? selected_param_bytes(a, b, c) :
  (mode == 7) ? avoided_param_bytes(a, b, c) :
  (mode == 8) ? placement_delta(a, b) :
  (mode == 9) ? tensor_spec_ok(a, b, c) :
  999;
