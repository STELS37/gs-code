// Pure-GS zero-libc replacement of gs_greenchat_dispute_http_errors.c (batch47)
// code class tags: 1=CORRUPT_*, 2=INVALID_*, 3=CONFLICT_CODES (45 exact codes), 0=other
fn dispute_http_status(code_class: int) -> int =
  (code_class == 1) ? 500 :
  ((code_class == 2) ? 400 :
  ((code_class == 3) ? 409 : 500));

fn gs_greenchat_dispute_http_errors_main() -> int =
  let ok =
    ((dispute_http_status(1) == 500) ? 1 : 0) +
    ((dispute_http_status(2) == 400) ? 1 : 0) +
    ((dispute_http_status(3) == 409) ? 1 : 0) +
    ((dispute_http_status(0) == 500) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
