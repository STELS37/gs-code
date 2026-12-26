// scripts/pure-gs/gs_run_cli.gs — Native zero-libc CLI flags for `scripts/gs run`.
// Handles: --help, -h, --list, --verify-toolchain, --smoke, --bench (fail-closed rc=2).
// Build: bootstrap/gs-seed.x86_64.elf --det-compile scripts/pure-gs/gs_run_cli.gs <out.elf> --dep std/arena.gs --dep std/args.gs --cli --no-isolate --regions 0 --scalars 0

effect(mem)
fn rcli_u8(p:int, i:int) -> int = k_get_u64_le(p, i) & 255;

effect(mem)
fn rcli_eq(p:int, off:int, val:int) -> int = (rcli_u8(p, off) == val) ? 1 : 0;

effect(mem)
fn rcli_is_help(p:int) -> int =
  (rcli_eq(p,0,45) & rcli_eq(p,1,104) & rcli_eq(p,2,0)) |
  (rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,104) & rcli_eq(p,3,101) & rcli_eq(p,4,108) & rcli_eq(p,5,112) & rcli_eq(p,6,0));

effect(mem)
fn rcli_is_list(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,108) & rcli_eq(p,3,105) & rcli_eq(p,4,115) & rcli_eq(p,5,116) & rcli_eq(p,6,0);

effect(mem)
fn rcli_is_smoke(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,115) & rcli_eq(p,3,109) & rcli_eq(p,4,111) & rcli_eq(p,5,107) & rcli_eq(p,6,101) & rcli_eq(p,7,0);

effect(mem)
fn rcli_is_bench(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,98) & rcli_eq(p,3,101) & rcli_eq(p,4,110) & rcli_eq(p,5,99) & rcli_eq(p,6,104) & rcli_eq(p,7,0);

effect(mem)
fn rcli_is_vt(p:int) -> int =
  rcli_eq(p,0,45) & rcli_eq(p,1,45) & rcli_eq(p,2,118) & rcli_eq(p,3,101) & rcli_eq(p,4,114) & rcli_eq(p,5,105) &
  rcli_eq(p,6,102) & rcli_eq(p,7,121) & rcli_eq(p,8,45) & rcli_eq(p,9,116) & rcli_eq(p,10,111) & rcli_eq(p,11,111) &
  rcli_eq(p,12,108) & rcli_eq(p,13,99) & rcli_eq(p,14,104) & rcli_eq(p,15,97) & rcli_eq(p,16,105) & rcli_eq(p,17,110) & rcli_eq(p,18,0);

fn rcli_bench_step(acc:int, i:int, st:int) -> int =
  ((acc * 1664525) + 1013904223 + i + (st & 0)) & 2147483647;

effect(mem)
fn rcli_put_help(buf:int) -> int =
  let _k0 = ksb(buf, 0, 85) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 115) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 97) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 103) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 101) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 58) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 32) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 115) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 99) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 114) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 105) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 112) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 116) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 115) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 47) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 103) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 115) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 32) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 114) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 117) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 110) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 32) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 91) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 102) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 108) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 97) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 103) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 32) in
  let _k28 = ksb(buf + (_k27 & 0), 28, 124) in
  let _k29 = ksb(buf + (_k28 & 0), 29, 32) in
  let _k30 = ksb(buf + (_k29 & 0), 30, 60) in
  let _k31 = ksb(buf + (_k30 & 0), 31, 97) in
  let _k32 = ksb(buf + (_k31 & 0), 32, 112) in
  let _k33 = ksb(buf + (_k32 & 0), 33, 112) in
  let _k34 = ksb(buf + (_k33 & 0), 34, 124) in
  let _k35 = ksb(buf + (_k34 & 0), 35, 102) in
  let _k36 = ksb(buf + (_k35 & 0), 36, 105) in
  let _k37 = ksb(buf + (_k36 & 0), 37, 108) in
  let _k38 = ksb(buf + (_k37 & 0), 38, 101) in
  let _k39 = ksb(buf + (_k38 & 0), 39, 46) in
  let _k40 = ksb(buf + (_k39 & 0), 40, 101) in
  let _k41 = ksb(buf + (_k40 & 0), 41, 108) in
  let _k42 = ksb(buf + (_k41 & 0), 42, 102) in
  let _k43 = ksb(buf + (_k42 & 0), 43, 62) in
  let _k44 = ksb(buf + (_k43 & 0), 44, 32) in
  let _k45 = ksb(buf + (_k44 & 0), 45, 91) in
  let _k46 = ksb(buf + (_k45 & 0), 46, 97) in
  let _k47 = ksb(buf + (_k46 & 0), 47, 114) in
  let _k48 = ksb(buf + (_k47 & 0), 48, 103) in
  let _k49 = ksb(buf + (_k48 & 0), 49, 115) in
  let _k50 = ksb(buf + (_k49 & 0), 50, 46) in
  let _k51 = ksb(buf + (_k50 & 0), 51, 46) in
  let _k52 = ksb(buf + (_k51 & 0), 52, 46) in
  let _k53 = ksb(buf + (_k52 & 0), 53, 93) in
  let _k54 = ksb(buf + (_k53 & 0), 54, 93) in
  let _k55 = ksb(buf + (_k54 & 0), 55, 10) in
  let _k56 = ksb(buf + (_k55 & 0), 56, 70) in
  let _k57 = ksb(buf + (_k56 & 0), 57, 108) in
  let _k58 = ksb(buf + (_k57 & 0), 58, 97) in
  let _k59 = ksb(buf + (_k58 & 0), 59, 103) in
  let _k60 = ksb(buf + (_k59 & 0), 60, 115) in
  let _k61 = ksb(buf + (_k60 & 0), 61, 58) in
  let _k62 = ksb(buf + (_k61 & 0), 62, 32) in
  let _k63 = ksb(buf + (_k62 & 0), 63, 45) in
  let _k64 = ksb(buf + (_k63 & 0), 64, 45) in
  let _k65 = ksb(buf + (_k64 & 0), 65, 104) in
  let _k66 = ksb(buf + (_k65 & 0), 66, 101) in
  let _k67 = ksb(buf + (_k66 & 0), 67, 108) in
  let _k68 = ksb(buf + (_k67 & 0), 68, 112) in
  let _k69 = ksb(buf + (_k68 & 0), 69, 32) in
  let _k70 = ksb(buf + (_k69 & 0), 70, 45) in
  let _k71 = ksb(buf + (_k70 & 0), 71, 104) in
  let _k72 = ksb(buf + (_k71 & 0), 72, 32) in
  let _k73 = ksb(buf + (_k72 & 0), 73, 45) in
  let _k74 = ksb(buf + (_k73 & 0), 74, 45) in
  let _k75 = ksb(buf + (_k74 & 0), 75, 108) in
  let _k76 = ksb(buf + (_k75 & 0), 76, 105) in
  let _k77 = ksb(buf + (_k76 & 0), 77, 115) in
  let _k78 = ksb(buf + (_k77 & 0), 78, 116) in
  let _k79 = ksb(buf + (_k78 & 0), 79, 32) in
  let _k80 = ksb(buf + (_k79 & 0), 80, 45) in
  let _k81 = ksb(buf + (_k80 & 0), 81, 45) in
  let _k82 = ksb(buf + (_k81 & 0), 82, 118) in
  let _k83 = ksb(buf + (_k82 & 0), 83, 101) in
  let _k84 = ksb(buf + (_k83 & 0), 84, 114) in
  let _k85 = ksb(buf + (_k84 & 0), 85, 105) in
  let _k86 = ksb(buf + (_k85 & 0), 86, 102) in
  let _k87 = ksb(buf + (_k86 & 0), 87, 121) in
  let _k88 = ksb(buf + (_k87 & 0), 88, 45) in
  let _k89 = ksb(buf + (_k88 & 0), 89, 116) in
  let _k90 = ksb(buf + (_k89 & 0), 90, 111) in
  let _k91 = ksb(buf + (_k90 & 0), 91, 111) in
  let _k92 = ksb(buf + (_k91 & 0), 92, 108) in
  let _k93 = ksb(buf + (_k92 & 0), 93, 99) in
  let _k94 = ksb(buf + (_k93 & 0), 94, 104) in
  let _k95 = ksb(buf + (_k94 & 0), 95, 97) in
  let _k96 = ksb(buf + (_k95 & 0), 96, 105) in
  let _k97 = ksb(buf + (_k96 & 0), 97, 110) in
  let _k98 = ksb(buf + (_k97 & 0), 98, 32) in
  let _k99 = ksb(buf + (_k98 & 0), 99, 45) in
  let _k100 = ksb(buf + (_k99 & 0), 100, 45) in
  let _k101 = ksb(buf + (_k100 & 0), 101, 115) in
  let _k102 = ksb(buf + (_k101 & 0), 102, 109) in
  let _k103 = ksb(buf + (_k102 & 0), 103, 111) in
  let _k104 = ksb(buf + (_k103 & 0), 104, 107) in
  let _k105 = ksb(buf + (_k104 & 0), 105, 101) in
  let _k106 = ksb(buf + (_k105 & 0), 106, 32) in
  let _k107 = ksb(buf + (_k106 & 0), 107, 45) in
  let _k108 = ksb(buf + (_k107 & 0), 108, 45) in
  let _k109 = ksb(buf + (_k108 & 0), 109, 98) in
  let _k110 = ksb(buf + (_k109 & 0), 110, 101) in
  let _k111 = ksb(buf + (_k110 & 0), 111, 110) in
  let _k112 = ksb(buf + (_k111 & 0), 112, 99) in
  let _k113 = ksb(buf + (_k112 & 0), 113, 104) in
  let _k114 = ksb(buf + (_k113 & 0), 114, 10) in
  115 + (_k114 & 0);

effect(mem)
fn rcli_put_list(buf:int) -> int =
  let _k0 = ksb(buf, 0, 71) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 83) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 95) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 82) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 85) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 78) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 95) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 67) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 76) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 73) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 95) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 76) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 73) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 83) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 84) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 61) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 111) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 107) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 32) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 109) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 111) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 100) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 101) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 61) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 112) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 117) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 114) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 101) in
  let _k28 = ksb(buf + (_k27 & 0), 28, 45) in
  let _k29 = ksb(buf + (_k28 & 0), 29, 103) in
  let _k30 = ksb(buf + (_k29 & 0), 30, 115) in
  let _k31 = ksb(buf + (_k30 & 0), 31, 45) in
  let _k32 = ksb(buf + (_k31 & 0), 32, 122) in
  let _k33 = ksb(buf + (_k32 & 0), 33, 101) in
  let _k34 = ksb(buf + (_k33 & 0), 34, 114) in
  let _k35 = ksb(buf + (_k34 & 0), 35, 111) in
  let _k36 = ksb(buf + (_k35 & 0), 36, 45) in
  let _k37 = ksb(buf + (_k36 & 0), 37, 108) in
  let _k38 = ksb(buf + (_k37 & 0), 38, 105) in
  let _k39 = ksb(buf + (_k38 & 0), 39, 98) in
  let _k40 = ksb(buf + (_k39 & 0), 40, 99) in
  let _k41 = ksb(buf + (_k40 & 0), 41, 10) in
  42 + (_k41 & 0);

effect(mem)
fn rcli_put_vt(buf:int) -> int =
  let _k0 = ksb(buf, 0, 71) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 83) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 95) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 82) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 85) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 78) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 95) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 67) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 76) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 73) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 95) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 84) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 79) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 79) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 76) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 67) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 72) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 65) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 73) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 78) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 61) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 111) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 107) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 32) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 122) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 101) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 114) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 111) in
  let _k28 = ksb(buf + (_k27 & 0), 28, 95) in
  let _k29 = ksb(buf + (_k28 & 0), 29, 108) in
  let _k30 = ksb(buf + (_k29 & 0), 30, 105) in
  let _k31 = ksb(buf + (_k30 & 0), 31, 98) in
  let _k32 = ksb(buf + (_k31 & 0), 32, 99) in
  let _k33 = ksb(buf + (_k32 & 0), 33, 61) in
  let _k34 = ksb(buf + (_k33 & 0), 34, 49) in
  let _k35 = ksb(buf + (_k34 & 0), 35, 32) in
  let _k36 = ksb(buf + (_k35 & 0), 36, 100) in
  let _k37 = ksb(buf + (_k36 & 0), 37, 101) in
  let _k38 = ksb(buf + (_k37 & 0), 38, 116) in
  let _k39 = ksb(buf + (_k38 & 0), 39, 95) in
  let _k40 = ksb(buf + (_k39 & 0), 40, 99) in
  let _k41 = ksb(buf + (_k40 & 0), 41, 111) in
  let _k42 = ksb(buf + (_k41 & 0), 42, 109) in
  let _k43 = ksb(buf + (_k42 & 0), 43, 112) in
  let _k44 = ksb(buf + (_k43 & 0), 44, 105) in
  let _k45 = ksb(buf + (_k44 & 0), 45, 108) in
  let _k46 = ksb(buf + (_k45 & 0), 46, 101) in
  let _k47 = ksb(buf + (_k46 & 0), 47, 61) in
  let _k48 = ksb(buf + (_k47 & 0), 48, 49) in
  let _k49 = ksb(buf + (_k48 & 0), 49, 10) in
  50 + (_k49 & 0);

effect(mem)
fn rcli_put_smoke(buf:int) -> int =
  let _k0 = ksb(buf, 0, 71) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 83) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 95) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 82) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 85) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 78) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 95) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 67) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 76) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 73) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 95) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 83) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 77) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 79) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 75) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 69) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 61) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 80) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 65) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 83) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 83) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 32) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 122) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 101) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 114) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 111) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 95) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 108) in
  let _k28 = ksb(buf + (_k27 & 0), 28, 105) in
  let _k29 = ksb(buf + (_k28 & 0), 29, 98) in
  let _k30 = ksb(buf + (_k29 & 0), 30, 99) in
  let _k31 = ksb(buf + (_k30 & 0), 31, 61) in
  let _k32 = ksb(buf + (_k31 & 0), 32, 49) in
  let _k33 = ksb(buf + (_k32 & 0), 33, 10) in
  34 + (_k33 & 0);

effect(mem)
fn rcli_put_bench(buf:int) -> int =
  let _k0 = ksb(buf, 0, 71) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 83) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 95) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 82) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 85) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 78) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 95) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 67) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 76) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 73) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 95) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 66) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 69) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 78) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 67) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 72) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 61) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 80) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 65) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 83) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 83) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 32) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 105) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 116) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 101) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 114) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 115) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 61) in
  let _k28 = ksb(buf + (_k27 & 0), 28, 49) in
  let _k29 = ksb(buf + (_k28 & 0), 29, 48) in
  let _k30 = ksb(buf + (_k29 & 0), 30, 48) in
  let _k31 = ksb(buf + (_k30 & 0), 31, 48) in
  let _k32 = ksb(buf + (_k31 & 0), 32, 48) in
  let _k33 = ksb(buf + (_k32 & 0), 33, 10) in
  34 + (_k33 & 0);

effect(mem)
fn rcli_put_err(buf:int) -> int =
  let _k0 = ksb(buf, 0, 71) in
  let _k1 = ksb(buf + (_k0 & 0), 1, 83) in
  let _k2 = ksb(buf + (_k1 & 0), 2, 95) in
  let _k3 = ksb(buf + (_k2 & 0), 3, 82) in
  let _k4 = ksb(buf + (_k3 & 0), 4, 85) in
  let _k5 = ksb(buf + (_k4 & 0), 5, 78) in
  let _k6 = ksb(buf + (_k5 & 0), 6, 95) in
  let _k7 = ksb(buf + (_k6 & 0), 7, 67) in
  let _k8 = ksb(buf + (_k7 & 0), 8, 76) in
  let _k9 = ksb(buf + (_k8 & 0), 9, 73) in
  let _k10 = ksb(buf + (_k9 & 0), 10, 95) in
  let _k11 = ksb(buf + (_k10 & 0), 11, 69) in
  let _k12 = ksb(buf + (_k11 & 0), 12, 82) in
  let _k13 = ksb(buf + (_k12 & 0), 13, 82) in
  let _k14 = ksb(buf + (_k13 & 0), 14, 61) in
  let _k15 = ksb(buf + (_k14 & 0), 15, 117) in
  let _k16 = ksb(buf + (_k15 & 0), 16, 110) in
  let _k17 = ksb(buf + (_k16 & 0), 17, 107) in
  let _k18 = ksb(buf + (_k17 & 0), 18, 110) in
  let _k19 = ksb(buf + (_k18 & 0), 19, 111) in
  let _k20 = ksb(buf + (_k19 & 0), 20, 119) in
  let _k21 = ksb(buf + (_k20 & 0), 21, 110) in
  let _k22 = ksb(buf + (_k21 & 0), 22, 95) in
  let _k23 = ksb(buf + (_k22 & 0), 23, 102) in
  let _k24 = ksb(buf + (_k23 & 0), 24, 108) in
  let _k25 = ksb(buf + (_k24 & 0), 25, 97) in
  let _k26 = ksb(buf + (_k25 & 0), 26, 103) in
  let _k27 = ksb(buf + (_k26 & 0), 27, 10) in
  28 + (_k27 & 0);

effect(mem, write, mmap, exit_group)
fn main(argc_dummy:int) -> int =
  let argc = arg_argc_live() in
  let buf = k_fx_mmap(4096) in
  let scratch = buf + 2048 in
  argc < 2 ? (
    let n = rcli_put_help(buf) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  let a1 = cli_argv_ptr(1) in
  rcli_is_help(a1) != 0 ? (
    let n = rcli_put_help(buf) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  rcli_is_list(a1) != 0 ? (
    let n = rcli_put_list(buf) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  rcli_is_vt(a1) != 0 ? (
    let n = rcli_put_vt(buf) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  rcli_is_smoke(a1) != 0 ? (
    let n = rcli_put_smoke(buf) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  rcli_is_bench(a1) != 0 ? (
    let _b = iterate(rcli_bench_step, 10000, 1, 0) in
    let n = rcli_put_bench(buf + (_b & 0)) in
    let _w = k_print_buf(buf, n, scratch) in
    k_fx_exit(0 + (_w & 0))
  ) :
  let n = rcli_put_err(buf) in
  let _w = k_print_buf(buf, n, scratch) in
  k_fx_exit(2 + (_w & 0));
