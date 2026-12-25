// Pure-GS closure contract for GS-CODE-NATIVE-RUNTIME-FULL-PURE-GS-CLOSURE
fn nr_closure_valid(modules:int, total_bytes:int, domains:int) -> bool =
  modules == 296 && total_bytes == 5628588 && domains == 10;

fn nr_closure_exit(modules:int, total_bytes:int, domains:int) -> int
  ensures result == 0 || result == 3
  = nr_closure_valid(modules, total_bytes, domains) ? 0 : 3;
