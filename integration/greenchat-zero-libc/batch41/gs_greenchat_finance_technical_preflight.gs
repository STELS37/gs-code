// Pure-GS zero-libc replacement of gs_greenchat_finance_technical_preflight.c (batch41)
fn rail_mask_core(p0: int, p1: int, p2: int, p3: int, p4: int,
                  p5: int, p6: int, p7: int, p8: int) -> int =
  (p0 != 1) ? 1 :
  (((p1 != 1) ? 2 : 0) +
   ((p2 != 1) ? 4 : 0) +
   ((p3 != 1) ? 8 : 0) +
   ((p4 != 1) ? 16 : 0) +
   ((p5 != 1) ? 32 : 0) +
   ((p6 != 1) ? 64 : 0) +
   ((p7 != 1) ? 128 : 0) +
   ((p8 != 0) ? 256 : 0));

fn gs_greenchat_finance_technical_preflight_main() -> int =
  let ok =
    ((rail_mask_core(1, 1, 1, 1, 1, 1, 1, 1, 0) == 0) ? 1 : 0) +
    ((rail_mask_core(0, 1, 1, 1, 1, 1, 1, 1, 0) == 1) ? 1 : 0) +
    ((rail_mask_core(1, 1, 1, 1, 1, 1, 1, 1, 1) == 256) ? 1 : 0) +
    ((rail_mask_core(1, 0, 1, 0, 1, 0, 1, 0, 0) == 170) ? 1 : 0)
  in
  (ok == 4) ? 0 : 1;
