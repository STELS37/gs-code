// Pure-GS zero-libc replacement for gs_p150_evolution_knowledge_exchange.c
// ABI: stdin <3q> LE64 (graph_ok, scope_ok, peer_online) -> stdout <q> LE64
//   30 = ERR_BOOL (rc=3), 31 = ERR_GRAPH_INVALID (rc=3), 32 = ERR_SCOPE (rc=3)
//   0 = status=tolerated_offline program_records=0 (rc=0)
//   1 = status=synced program_records=0 (rc=0)
fn p150_is_bool(x:int) -> bool = x == 0 || x == 1;

fn p150_sync_knowledge(graph_ok:int, scope_ok:int, peer_online:int) -> int
  ensures result == 0 || result == 1 || result == 30 || result == 31 || result == 32
  = (!p150_is_bool(graph_ok) || !p150_is_bool(scope_ok) || !p150_is_bool(peer_online)) ? 30
  : (peer_online == 0 ? 0
  : (graph_ok == 0 ? 31
  : (scope_ok == 0 ? 32 : 1)));
