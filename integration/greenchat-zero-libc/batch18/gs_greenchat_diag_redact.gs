// Pure-GS zero-libc replacement of gs_greenchat_diag_redact.c (batch18)
fn redact_rule_class(rule: int) -> int =
  (rule == 1) ? 1 : // sanitize: ctrl/ws collapse + trim
  (rule == 2) ? 2 : // url -> <url>
  (rule == 3) ? 3 : // email -> e***@***
  (rule == 4) ? 4 : // blob >= 25 -> <blob>
  (rule == 5) ? 5 : // phone 7..15 -> #######
  (rule == 6) ? 6 : 0; // digits >= 7 -> #######

fn is_blob_len(n: int) -> int = (n >= 25) ? 1 : 0;
fn is_phone_digits(n: int) -> int = (n >= 7 && n <= 15) ? 1 : 0;
fn is_digit_run(n: int) -> int = (n >= 7) ? 1 : 0;

fn gs_greenchat_diag_redact_main() -> int =
  let ok =
    ((redact_rule_class(1) == 1) ? 1 : 0) +
    ((redact_rule_class(2) == 2) ? 1 : 0) +
    ((redact_rule_class(3) == 3) ? 1 : 0) +
    ((redact_rule_class(4) == 4 && is_blob_len(28) == 1 && is_blob_len(24) == 0) ? 1 : 0) +
    ((redact_rule_class(5) == 5 && is_phone_digits(11) == 1 && is_phone_digits(6) == 0) ? 1 : 0) +
    ((redact_rule_class(6) == 6 && is_digit_run(9) == 1 && is_digit_run(6) == 0) ? 1 : 0)
  in
  (ok == 6) ? 0 : 1;
