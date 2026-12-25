// Pure-GS Zero-Libc Python HTTP Adapter Gate (Wave 6, 16-scalar)
// Replaces FastAPI decorator, method, literal route & response-shape gates
// of src/adapters/python_http.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1101..1108:
//   1101: invalid HTTP method
//   1102: non-literal or empty route path
//   1103: invalid decorator count or response_model/returns completeness violation
//   1104: non-dict or non-str-key return marked complete
//   1105: yield/yield-from marked complete
//   1106: invalid primitive type classification
//   1107: target app import or execution forbidden
//   1108: invalid route/field/evidence counters

fn gs_py_http_gate_w6_eval(
  method_valid:int,
  route_literal_ok:int,
  route_len:int,
  dec_cnt:int,
  complete_flag:int,
  has_returns:int,
  has_model_kw:int,
  non_dict_ret:int,
  non_str_key:int,
  has_yield:int,
  bad_prim_type:int,
  imported_app:int,
  exec_app:int,
  routes_cnt:int,
  fields_cnt:int,
  evidence_ok:int
) -> int
  ensures result == 0 || (result >= 1101 && result <= 1108)
  = method_valid != 1 ? 1101 :
    (route_literal_ok != 1 || route_len < 1 ? 1102 :
    (dec_cnt < 1 || (complete_flag == 1 && (dec_cnt != 1 || has_returns != 0 || has_model_kw != 0)) ? 1103 :
    (complete_flag == 1 && (non_dict_ret != 0 || non_str_key != 0) ? 1104 :
    (complete_flag == 1 && has_yield != 0 ? 1105 :
    (bad_prim_type != 0 ? 1106 :
    (imported_app != 0 || exec_app != 0 ? 1107 :
    (routes_cnt < 0 || fields_cnt < 0 || evidence_ok != 1 ? 1108 : 0)))))));
