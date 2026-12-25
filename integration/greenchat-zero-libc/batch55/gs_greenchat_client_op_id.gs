// Pure-GS zero-libc replacement of gs_greenchat_client_op_id.c (batch55)
fn is_js_ws(c: int) -> int =
  ((c >= 9 && c <= 13) || c == 32 || c == 160 || c == 5760 ||
   (c >= 8192 && c <= 8202) || c == 8232 || c == 8233 ||
   c == 8239 || c == 8287 || c == 12288 || c == 65279) ? 1 : 0;

fn validate_client_op_id(cp_count: int, first_cp: int, last_cp: int, min_len: int, max_len: int) -> int =
  (min_len < 1 || max_len < min_len) ? 1 :
  ((cp_count < min_len || cp_count > max_len) ? 2 :
  ((is_js_ws(first_cp) == 1 || is_js_ws(last_cp) == 1) ? 2 : 0));

fn gs_greenchat_client_op_id_main() -> int =
  let ok =
    ((validate_client_op_id(3, 97, 99, 0, 10) == 1) ? 1 : 0) +
    ((validate_client_op_id(3, 97, 99, 5, 3) == 1) ? 1 : 0) +
    ((validate_client_op_id(2, 97, 98, 3, 10) == 2) ? 1 : 0) +
    ((validate_client_op_id(11, 97, 107, 3, 10) == 2) ? 1 : 0) +
    ((validate_client_op_id(4, 32, 99, 1, 10) == 2) ? 1 : 0) +
    ((validate_client_op_id(4, 97, 32, 1, 10) == 2) ? 1 : 0) +
    ((validate_client_op_id(6, 111, 51, 1, 64) == 0) ? 1 : 0)
  in
  (ok == 7) ? 0 : 1;
