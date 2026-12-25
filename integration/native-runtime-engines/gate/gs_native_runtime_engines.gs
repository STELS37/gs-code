// Pure-GS gate contract for GS-CODE-NATIVE-RUNTIME-BEHAVIORAL-ENGINES
fn nr_engines_valid(engines:int, domains:int, sha_entries:int) -> bool =
  engines == 3 && domains == 3 && sha_entries == 10;

fn nr_engines_exit(engines:int, domains:int, sha_entries:int) -> int
  ensures result == 0 || result == 3
  = nr_engines_valid(engines, domains, sha_entries) ? 0 : 3;
