// Pure-GS Zero-Libc Selfhost Bootstrap Gate (Wave 5, 16-scalar)
// Replaces fixed-point & size decision logic of scripts/gs-selfhost-bootstrap.sh.
// Compiled with stack101-s3-unblock/gen4 --ordinal -1 --regions 0 --scalars 16 --bool-mask 0 --scalar-result.
// Returns 0 (PASS) or fail-closed error code 1001..1008:
//   1001: atlas file missing
//   1002: gen1 built count != 5 or gen2 built count != 5
//   1003: S1..S5 SHA256 fixed-point mismatch (gen1 != gen2)
//   1004: any stage size <= 0
//   1005: S1-S5 total bytes out of (0, 262144]
//   1006: S1-S5 total != sum(s1..s5)
//   1007: size regression (total > prev_s1_s5 when prev_s1_s5 > 0)
//   1008: seed_gen_ok != 1

fn gs_bootstrap_gate_w5_eval(
  atlas_present:int,
  seed_gen_ok:int,
  gen1_built:int,
  gen2_built:int,
  fp_s1_ok:int,
  fp_s2_ok:int,
  fp_s3_ok:int,
  fp_s4_ok:int,
  fp_s5_ok:int,
  sz_s1:int,
  sz_s2:int,
  sz_s3:int,
  sz_s4:int,
  sz_s5:int,
  total_s1_s5:int,
  prev_s1_s5:int
) -> int
  ensures result == 0 || (result >= 1001 && result <= 1008)
  = atlas_present != 1 ? 1001 :
    (seed_gen_ok != 1 ? 1008 :
    (gen1_built != 5 || gen2_built != 5 ? 1002 :
    (fp_s1_ok != 1 || fp_s2_ok != 1 || fp_s3_ok != 1 || fp_s4_ok != 1 || fp_s5_ok != 1 ? 1003 :
    (sz_s1 <= 0 || sz_s2 <= 0 || sz_s3 <= 0 || sz_s4 <= 0 || sz_s5 <= 0 ? 1004 :
    (total_s1_s5 <= 0 || total_s1_s5 > 262144 ? 1005 :
    (total_s1_s5 != sz_s1 + sz_s2 + sz_s3 + sz_s4 + sz_s5 ? 1006 :
    (prev_s1_s5 > 0 && total_s1_s5 > prev_s1_s5 ? 1007 : 0)))))));
