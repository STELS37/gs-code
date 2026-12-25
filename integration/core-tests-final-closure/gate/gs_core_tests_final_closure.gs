// Pure-GS final closure contract for GS-CODE-CORE-TESTS-ALL-REMAINING-CLOSURE
fn final_closure_valid(total:int, prev:int, closed:int, det:int, ext:int) -> bool =
  total == 354 && prev == 133 && closed == 221 &&
  det == 217 && ext == 4 && prev + closed == total && det + ext == closed;

fn final_closure_exit(total:int, prev:int, closed:int, det:int, ext:int) -> int
  ensures result == 0 || result == 3
  = final_closure_valid(total, prev, closed, det, ext) ? 0 : 3;
