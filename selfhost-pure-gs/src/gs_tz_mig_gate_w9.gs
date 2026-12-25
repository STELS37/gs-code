// Pure-GS Zero-Libc Timezone Oracle & Python Migration Gate (Wave 9, 16-scalar)
// Replaces invariants of scripts/native-timezone-oracle.py and src/adapters/python_migration.py.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1241..1248:
//   1241: epoch outside conservative years 0002..9998
//   1242: TZDIR root invalid or zones count < 1
//   1243: network or install step violation
//   1244: migration frontend version != python-closed-scalar-v2
//   1245: target module import forbidden
//   1246: unsupported scalar type (must be int/bool/str)
//   1247: unsupported binary/compare operator
//   1248: structural/digest/differential check failure

fn gs_tz_mig_gate_w9_eval(
  epoch_in_range:int,
  tz_root_ok:int,
  zones_cnt:int,
  no_net_ok:int,
  ver_ok:int,
  imported_target:int,
  types_ok:int,
  ops_ok:int,
  struct_ok:int,
  digest_ok:int,
  diff_ok:int,
  corpus_ok:int,
  json_ok:int,
  cases_cnt:int,
  decl_ok:int,
  no_exec_ok:int
) -> int
  ensures result == 0 || (result >= 1241 && result <= 1248)
  = epoch_in_range != 1 ? 1241 :
    (tz_root_ok != 1 || zones_cnt < 1 ? 1242 :
    (no_net_ok != 1 ? 1243 :
    (ver_ok != 1 ? 1244 :
    (imported_target != 0 || no_exec_ok != 1 ? 1245 :
    (types_ok != 1 ? 1246 :
    (ops_ok != 1 ? 1247 :
    (struct_ok != 1 || digest_ok != 1 || diff_ok != 1 || corpus_ok != 1 || json_ok != 1 || cases_cnt < 0 || decl_ok != 1 ? 1248 : 0)))))));
