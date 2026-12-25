fn secret_len_gate(is_bytes:int, len_b:int) -> int =
  (is_bytes == 1) ? ((len_b >= 32) ? 1 : 0) : 0;

fn configured_secret_gate(len_b:int) -> int =
  (len_b >= 48) ? 1 : 0;

fn request_envelope_gate(is_json:int, cl_present:int, cl_bytes:int, raw_bytes:int) -> int =
  (is_json == 0) ? 415 :
  ((cl_present == 1) ?
  ((cl_bytes > 12288) ? 413 : ((raw_bytes > 12288) ? 413 : 0)) :
  ((raw_bytes > 12288) ? 413 : 0));

fn auth_header_gate(ts_ascii:int, ts_digit:int, ts_len:int, nonce_ok:int, sig_ok:int) -> int =
  (ts_ascii == 0) ? 401 :
  ((ts_digit == 0) ? 401 :
  ((ts_len == 0) ? 401 :
  ((ts_len > 12) ? 401 :
  ((nonce_ok == 0) ? 401 :
  ((sig_ok == 1) ? 0 : 401)))));

fn timestamp_window_gate(now_ts:int, req_ts:int) -> int =
  (now_ts >= req_ts) ?
  (((now_ts - req_ts) <= 45) ? 0 : 401) :
  (((req_ts - now_ts) <= 45) ? 0 : 401);

fn mac_and_replay_gate(mac_ok:int, nonce_inserted:int) -> int =
  (mac_ok == 0) ? 401 :
  ((nonce_inserted == 1) ? 0 : 409);

fn nonce_prune_cutoff(now_ts:int) -> int =
  (now_ts >= 90) ? (now_ts - 90) : 0;

fn rpc_body_gate(body_dict:int, exact_keys:int, op_valid:int, params_dict:int, extra_args:int) -> int =
  (body_dict == 0) ? 1 :
  ((exact_keys == 0) ? 1 :
  ((op_valid == 0) ? 2 :
  ((params_dict == 0) ? 2 :
  ((extra_args == 1) ? 3 : 0))));

fn main(mode:int, a:int, b:int, c:int, d:int, e:int, f:int, g:int) -> int =
  (mode == 0) ? secret_len_gate(a, b) :
  (mode == 1) ? configured_secret_gate(a) :
  (mode == 2) ? request_envelope_gate(a, b, c, d) :
  (mode == 3) ? auth_header_gate(a, b, c, d, e) :
  (mode == 4) ? timestamp_window_gate(a, b) :
  (mode == 5) ? mac_and_replay_gate(a, b) :
  (mode == 6) ? nonce_prune_cutoff(a) :
  (mode == 7) ? rpc_body_gate(a, b, c, d, e) : 0;
