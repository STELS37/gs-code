// Pure-GS zero-libc replacement for gs_p148_evolution_component.c
// ABI: stdin <3q> LE64 (spec_ok, domain_ok, dep_linked) -> stdout <q> LE64
//   30 = ERR_BOOL (rc=3), 31 = ERR_FALSE_SPEC (rc=3), 32 = ERR_DOMAIN (rc=3)
//   0 = admitted=true deps_linked=0 (rc=0), 1 = admitted=true deps_linked=1 (rc=0)
fn p148_is_bool(x:int) -> bool = x == 0 || x == 1;

fn p148_admit_component(spec_ok:int, domain_ok:int, dep_linked:int) -> int
  ensures result == 0 || result == 1 || result == 30 || result == 31 || result == 32
  = (!p148_is_bool(spec_ok) || !p148_is_bool(domain_ok) || !p148_is_bool(dep_linked)) ? 30
  : (spec_ok == 0 ? 31
  : (domain_ok == 0 ? 32
  : (dep_linked == 1 ? 0 : 1)));
