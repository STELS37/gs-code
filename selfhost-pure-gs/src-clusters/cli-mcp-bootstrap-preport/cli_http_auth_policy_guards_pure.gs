fn is_bool(x: int) -> int =
  (x == 0 || x == 1) ? 1 : 0;

fn http_body_len_ok(content_len: int, max_bytes: int) -> int =
  (content_len < 0 || max_bytes < 1) ? 0 :
  (content_len <= max_bytes) ? 1 : 0;

fn http_max_bytes_ok(max_bytes: int) -> int =
  (max_bytes >= 1) ? 1 : 0;

fn http_host_check_status(is_local: int, host_allowed: int) -> int =
  (is_bool(is_local) == 0 || is_bool(host_allowed) == 0) ? 0 :
  (is_local == 1 && host_allowed == 0) ? 421 : 200;

fn http_api_auth_status(has_clients: int, principal_ok: int, public_access: int, is_local: int) -> int =
  (is_bool(has_clients) == 0 || is_bool(principal_ok) == 0 || is_bool(public_access) == 0 || is_bool(is_local) == 0) ? 0 :
  (has_clients == 1) ? ((principal_ok == 1) ? 200 : 401) :
  (public_access == 1 || is_local == 1) ? 200 : 401;

fn http_proof_status(has_proof: int) -> int =
  (is_bool(has_proof) == 0) ? 0 :
  (has_proof == 1) ? 200 : 403;

fn http_origin_ok(has_origin: int, origin_eq: int) -> int =
  (is_bool(has_origin) == 0 || is_bool(origin_eq) == 0) ? 0 :
  (has_origin == 0 || origin_eq == 1) ? 1 : 0;

fn main(op: int, a1: int, a2: int, a3: int, a4: int, a5: int, a6: int, tag: int) -> int =
  (tag == 26902) ? (
    (op == 0) ? http_body_len_ok(a1, a2) :
    (op == 1) ? http_max_bytes_ok(a1) :
    (op == 2) ? http_host_check_status(a1, a2) :
    (op == 3) ? http_api_auth_status(a1, a2, a3, a4) :
    (op == 4) ? http_proof_status(a1) :
    (op == 5) ? http_origin_ok(a1, a2) : 0
  ) : 0;
