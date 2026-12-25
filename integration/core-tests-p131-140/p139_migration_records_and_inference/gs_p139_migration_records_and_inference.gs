// Pure-GS contract for p139_migration_records_and_inference (replaces gs_p139_migration_records_and_inference.c)
// Return: 0=STD, 1=VIP, 3=ERR_DOMAIN/ERR_BOOL
fn p139_nested_order(amt:int, vip:int) -> int =
  (amt < 0 || amt > 100000000) ? 3 :
  (vip != 0 && vip != 1) ? 3 : vip;

// case: 1=unannotated_int_add -> 0 (verified-elf), 2=ambiguous_union -> 1 (rejected), else 3
fn p139_infer_sig(k:int) -> int =
  k == 1 ? 0 : k == 2 ? 1 : 3;

fn gs_p139_migration_records_and_inference() -> int =
  let c0 = p139_nested_order(100, 1) == 1 && p139_nested_order(100, 0) == 0 ? 1 : 0 in
  let c1 = c0 + (p139_nested_order(-1, 0) == 3 && p139_nested_order(100000001, 0) == 3 ? 1 : 0) in
  let c2 = c1 + (p139_nested_order(5, 2) == 3 ? 1 : 0) in
  let c3 = c2 + (p139_infer_sig(1) == 0 && p139_infer_sig(2) == 1 && p139_infer_sig(9) == 3 ? 1 : 0) in
  c3 == 4 ? 0 : 3;
