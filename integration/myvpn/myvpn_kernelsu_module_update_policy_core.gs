fn auth_gate(is_dict:int, auth_is_dict:int, auth_phone:int) -> int =
  (is_dict == 0) ? 400 :
  ((auth_is_dict == 0) ? 401 :
  ((auth_phone == 1) ? 0 : 401));

fn binding_gate(is_android:int, dev_is_str:int, dev_re_ok:int) -> int =
  (is_android == 1) ?
  ((dev_is_str == 1) ?
  ((dev_re_ok == 1) ? 0 : 400) : 400) : 400;

fn request_gate(action_code:int, en_bool:int, mod_str:int, mod_re:int) -> int =
  (action_code == 1) ? 0 :
  ((action_code == 2) ? ((en_bool == 1) ? 0 : 2) :
  ((action_code == 3) ?
  ((en_bool == 0) ? 2 :
  ((mod_str == 0) ? 3 :
  ((mod_re == 1) ? 0 : 3))) : 1));

fn module_mutation_gate(mod_managed:int, mod_count:int, mod_present:int) -> int =
  (mod_managed == 0) ? 1 :
  ((mod_count >= 96) ? ((mod_present == 1) ? 0 : 2) : 0);

fn validate_doc_limits(schema_ok:int, managed_len:int, managed_unique:int, dev_len:int) -> int =
  (schema_ok == 0) ? 1 :
  ((managed_len > 96) ? 2 :
  ((managed_unique == 0) ? 2 :
  ((dev_len > 2048) ? 3 : 0)));

fn validate_record_gate(rec_dict:int, en_bool:int, mod_dict:int, mod_len:int, ts_int:int, ts_nonneg:int) -> int =
  (rec_dict == 0) ? 1 :
  ((en_bool == 0) ? 1 :
  ((mod_dict == 0) ? 2 :
  ((mod_len > 96) ? 2 :
  ((ts_int == 0) ? 3 :
  ((ts_nonneg == 0) ? 3 : 0)))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? auth_gate(a, b, c) :
  (mode == 1) ? binding_gate(a, b, c) :
  (mode == 2) ? request_gate(a, b, c, d) :
  (mode == 3) ? module_mutation_gate(a, b, c) :
  (mode == 4) ? validate_doc_limits(a, b, c, d) :
  (mode == 5) ? validate_record_gate(a, b, c, d, e, f) : 0;
