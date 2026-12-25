// Pure-GS deterministic core for bindings/gse4/gse4_http_json_client.mjs
// Batch 54 (legacy-convergence/b54)
// ABI: --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result

fn gse4_magic() -> int = 1196639540;

fn gse4_http_status(s:int) -> int =
  s == 0 ? 200 :
  s == 1 ? 400 :
  s == 2 ? 400 :
  s == 3 ? 413 :
  s == 4 ? 400 :
  s == 5 ? 403 :
  s == 6 ? 408 :
  s == 7 ? 401 :
  500;

fn gse4_wire_bytes(req_len:int, auth_len:int) -> int =
  (req_len < 0 || req_len > 64 || auth_len < 5 || auth_len > 16) ? (0 - 1) :
  ((8 + req_len + auth_len) * 4);

fn gse4_json_budget_bytes(req_len:int, auth_len:int) -> int =
  let wb = gse4_wire_bytes(req_len, auth_len) in
  wb < 0 ? (0 - 1) : (128 + wb * 4);

fn gse4_expected_tag_empty(op:int, nonce:int, pid:int, role:int, cap:int) -> int =
  131 + pid * 17 + role * 29 + cap * 7 + nonce * 13 + op * 19;

fn gse4_expected_tag_1(op:int, nonce:int, pid:int, role:int, cap:int, r0:int) -> int =
  131 + pid * 17 + role * 29 + cap * 7 + nonce * 13 + op * 19 + (17 + r0 * 3 + 1);

fn gse4_http_body_ok(body_bytes:int) -> int =
  (body_bytes >= 0 && body_bytes <= 65536) ? 1 : 0;

fn dispatch(
  s0:int, s1:int, s2:int, s3:int, s4:int, s5:int, s6:int, s7:int,
  s8:int, s9:int, s10:int, s11:int, s12:int, s13:int, s14:int, s15:int
) -> int =
  s0 == 0 ? 5401 :
  s0 == 1 ? gse4_magic() :
  s0 == 2 ? gse4_http_status(s1) :
  s0 == 3 ? gse4_wire_bytes(s1, s2) :
  s0 == 4 ? gse4_json_budget_bytes(s1, s2) :
  s0 == 5 ? gse4_expected_tag_empty(s1, s2, s3, s4, s5) :
  s0 == 6 ? gse4_expected_tag_1(s1, s2, s3, s4, s5, s6) :
  s0 == 7 ? gse4_http_body_ok(s1) :
  0 - 1;
