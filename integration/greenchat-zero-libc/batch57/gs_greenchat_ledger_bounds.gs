// Pure-GS zero-libc replacement of gs_greenchat_ledger_bounds.c (batch57)
fn is_purchase_money_amount(value: int) -> int =
  (value > 0 && value <= 9223372036854775807) ? 1 : 0;

fn is_safe_positive_sqlite_rowid(value: int) -> int =
  (value >= 1 && value <= 9007199254740991) ? 1 : 0;

fn gs_greenchat_ledger_bounds_main() -> int =
  let ok =
    ((is_purchase_money_amount(0) == 0) ? 1 : 0) +
    ((is_purchase_money_amount(0 - 1) == 0) ? 1 : 0) +
    ((is_purchase_money_amount(1) == 1) ? 1 : 0) +
    ((is_purchase_money_amount(9223372036854775807) == 1) ? 1 : 0) +
    ((is_safe_positive_sqlite_rowid(0) == 0) ? 1 : 0) +
    ((is_safe_positive_sqlite_rowid(1) == 1) ? 1 : 0) +
    ((is_safe_positive_sqlite_rowid(9007199254740991) == 1) ? 1 : 0) +
    ((is_safe_positive_sqlite_rowid(9007199254740992) == 0) ? 1 : 0)
  in
  (ok == 8) ? 0 : 1;
