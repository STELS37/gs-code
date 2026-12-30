// Module: tools/gs-arena/gs_arena.gs
// Role: Pure-GS zero-libc CLI replacement for tools/gs-arena/gs-arena.sh (imports std/slice.gs).
// Returns: Exit code 0 on passing arena command execution; non-zero on invalid args or arena error.
// Effects: Standalone CLI (--cli --no-isolate --regions 0 --scalars 0) operating on arena buffers.
// Safety: Unsigned 8-bit masking (& 255) in wb_pack8 and bounded slice-backed buffer writes.
// Invariants: DET=2/2 zero-libc ELF64, fn params <= 6, iterate() nargs <= 6; comment-only doc upgrade.
import "std/slice.gs"

// Pure-GS zero-libc CLI replacement for tools/gs-arena/gs-arena.sh
// Compiled with: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile tools/gs-arena/gs_arena.gs tools/gs-arena/gs_arena.elf --cli --no-isolate --regions 0 --scalars 0


/// Pack 8 bytes from an integer word into the arena buffer.
fn wb_pack8(b:int, off:int, w:int, n:int) -> int =
  let z0 = bslice_wr_b(b, off, w & 255) in
  let z1 = n > 1 ? bslice_wr_b(b, off + 1, (w >> 8) & 255) : z0 in
  let z2 = n > 2 ? bslice_wr_b(b, off + 2, (w >> 16) & 255) : z1 in
  let z3 = n > 3 ? bslice_wr_b(b, off + 3, (w >> 24) & 255) : z2 in
  let z4 = n > 4 ? bslice_wr_b(b, off + 4, (w >> 32) & 255) : z3 in
  let z5 = n > 5 ? bslice_wr_b(b, off + 5, (w >> 40) & 255) : z4 in
  let z6 = n > 6 ? bslice_wr_b(b, off + 6, (w >> 48) & 255) : z5 in
  n > 7 ? bslice_wr_b(b, off + 7, (w >> 56) & 255) : z6;

/// Return string-pool offset for constant sh path.
fn O_sh_path() -> int = 0;
/// Return byte length of string constant sh path.
fn L_sh_path() -> int = 7;
/// Return string-pool offset for constant path env.
fn O_path_env() -> int = 8;
/// Return byte length of string constant path env.
fn L_path_env() -> int = 65;
/// Return string-pool offset for constant gs rel.
fn O_gs_rel() -> int = 80;
/// Return byte length of string constant gs rel.
fn L_gs_rel() -> int = 11;
/// Return string-pool offset for constant sha rel.
fn gar_O_sha_rel() -> int = 96;
/// Return byte length of string constant sha rel.
fn L_sha_rel() -> int = 35;
/// Return string-pool offset for constant tasks rel.
fn O_tasks_rel() -> int = 136;
/// Return byte length of string constant tasks rel.
fn L_tasks_rel() -> int = 38;
/// Return string-pool offset for constant base rel.
fn O_base_rel() -> int = 176;
/// Return byte length of string constant base rel.
fn L_base_rel() -> int = 35;
/// Return string-pool offset for constant sums rel.
fn O_sums_rel() -> int = 216;
/// Return byte length of string constant sums rel.
fn L_sums_rel() -> int = 42;
/// Return string-pool offset for constant evo dir rel.
fn O_evo_dir_rel() -> int = 264;
/// Return byte length of string constant evo dir rel.
fn L_evo_dir_rel() -> int = 18;
/// Return string-pool offset for constant evo tsv name.
fn O_evo_tsv_name() -> int = 288;
/// Return byte length of string constant evo tsv name.
fn L_evo_tsv_name() -> int = 16;
/// Return string-pool offset for constant usage.
fn gar_O_usage() -> int = 312;
/// Return byte length of string constant usage.
fn L_usage() -> int = 264;
/// Return string-pool offset for constant hdr tsv.
fn O_hdr_tsv() -> int = 584;
/// Return byte length of string constant hdr tsv.
fn L_hdr_tsv() -> int = 132;
/// Return string-pool offset for constant f tasks.
fn O_f_tasks() -> int = 720;
/// Return byte length of string constant f tasks.
fn L_f_tasks() -> int = 7;
/// Return string-pool offset for constant f out.
fn gar_O_f_out() -> int = 728;
/// Return byte length of string constant f out.
fn L_f_out() -> int = 5;
/// Return string-pool offset for constant f rec.
fn O_f_rec() -> int = 736;
/// Return byte length of string constant f rec.
fn L_f_rec() -> int = 18;
/// Return string-pool offset for constant f chk.
fn O_f_chk() -> int = 760;
/// Return byte length of string constant f chk.
fn L_f_chk() -> int = 18;
/// Return string-pool offset for constant f base.
fn O_f_base() -> int = 784;
/// Return byte length of string constant f base.
fn L_f_base() -> int = 10;
/// Return string-pool offset for constant f sums.
fn O_f_sums() -> int = 800;
/// Return byte length of string constant f sums.
fn L_f_sums() -> int = 15;
/// Return string-pool offset for constant f cand.
fn O_f_cand() -> int = 816;
/// Return byte length of string constant f cand.
fn L_f_cand() -> int = 11;
/// Return string-pool offset for constant f mbp.
fn O_f_mbp() -> int = 832;
/// Return byte length of string constant f mbp.
fn L_f_mbp() -> int = 15;
/// Return string-pool offset for constant f msd.
fn O_f_msd() -> int = 848;
/// Return byte length of string constant f msd.
fn L_f_msd() -> int = 16;
/// Return string-pool offset for constant f asd.
fn O_f_asd() -> int = 872;
/// Return byte length of string constant f asd.
fn L_f_asd() -> int = 17;
/// Return string-pool offset for constant f lim.
fn O_f_lim() -> int = 896;
/// Return byte length of string constant f lim.
fn L_f_lim() -> int = 7;
/// Return string-pool offset for constant f help.
fn gar_O_f_help() -> int = 904;
/// Return byte length of string constant f help.
fn L_f_help() -> int = 6;
/// Return string-pool offset for constant f h.
fn gar_O_f_h() -> int = 912;
/// Return byte length of string constant f h.
fn L_f_h() -> int = 2;
/// Return string-pool offset for constant c build.
fn O_c_build() -> int = 920;
/// Return byte length of string constant c build.
fn L_c_build() -> int = 5;
/// Return string-pool offset for constant c autofix.
fn O_c_autofix() -> int = 928;
/// Return byte length of string constant c autofix.
fn L_c_autofix() -> int = 7;
/// Return string-pool offset for constant c json.
fn O_c_json() -> int = 936;
/// Return byte length of string constant c json.
fn L_c_json() -> int = 6;
/// Return string-pool offset for constant c regions.
fn O_c_regions() -> int = 944;
/// Return byte length of string constant c regions.
fn L_c_regions() -> int = 9;
/// Return string-pool offset for constant c scalars.
fn O_c_scalars() -> int = 960;
/// Return byte length of string constant c scalars.
fn L_c_scalars() -> int = 9;
/// Return string-pool offset for constant c sres.
fn O_c_sres() -> int = 976;
/// Return byte length of string constant c sres.
fn L_c_sres() -> int = 15;
/// Return string-pool offset for constant c 0.
fn O_c_0() -> int = 992;
/// Return byte length of string constant c 0.
fn L_c_0() -> int = 1;
/// Return string-pool offset for constant c 2.
fn O_c_2() -> int = 1000;
/// Return byte length of string constant c 2.
fn L_c_2() -> int = 1;
/// Return string-pool offset for constant ok true.
fn O_ok_true() -> int = 1008;
/// Return byte length of string constant ok true.
fn L_ok_true() -> int = 9;
/// Return string-pool offset for constant uptime.
fn O_uptime() -> int = 1024;
/// Return byte length of string constant uptime.
fn L_uptime() -> int = 12;
/// Return string-pool offset for constant tmp pfx.
fn gar_O_tmp_pfx() -> int = 1040;
/// Return byte length of string constant tmp pfx.
fn L_tmp_pfx() -> int = 14;
/// Return string-pool offset for constant sfx gs.
fn O_sfx_gs() -> int = 1056;
/// Return byte length of string constant sfx gs.
fn L_sfx_gs() -> int = 3;
/// Return string-pool offset for constant sfx del.
fn O_sfx_del() -> int = 1064;
/// Return byte length of string constant sfx del.
fn L_sfx_del() -> int = 11;
/// Return string-pool offset for constant sfx ajs.
fn O_sfx_ajs() -> int = 1080;
/// Return byte length of string constant sfx ajs.
fn L_sfx_ajs() -> int = 13;
/// Return string-pool offset for constant sfx ags.
fn O_sfx_ags() -> int = 1096;
/// Return byte length of string constant sfx ags.
fn L_sfx_ags() -> int = 11;
/// Return string-pool offset for constant sfx ael.
fn O_sfx_ael() -> int = 1112;
/// Return byte length of string constant sfx ael.
fn L_sfx_ael() -> int = 12;
/// Return string-pool offset for constant rep name.
fn O_rep_name() -> int = 1128;
/// Return byte length of string constant rep name.
fn L_rep_name() -> int = 17;
/// Return string-pool offset for constant bdet name.
fn O_bdet_name() -> int = 1152;
/// Return byte length of string constant bdet name.
fn L_bdet_name() -> int = 13;
/// Return string-pool offset for constant cdet name.
fn O_cdet_name() -> int = 1168;
/// Return byte length of string constant cdet name.
fn L_cdet_name() -> int = 13;
/// Return string-pool offset for constant p unk.
fn O_p_unk() -> int = 1184;
/// Return byte length of string constant p unk.
fn L_p_unk() -> int = 26;
/// Return string-pool offset for constant p inv pct.
fn O_p_inv_pct() -> int = 1216;
/// Return byte length of string constant p inv pct.
fn L_p_inv_pct() -> int = 47;
/// Return string-pool offset for constant p inv drop.
fn O_p_inv_drop() -> int = 1264;
/// Return byte length of string constant p inv drop.
fn L_p_inv_drop() -> int = 48;
/// Return string-pool offset for constant p miss tasks.
fn O_p_miss_tasks() -> int = 1320;
/// Return byte length of string constant p miss tasks.
fn L_p_miss_tasks() -> int = 28;
/// Return string-pool offset for constant p miss src.
fn O_p_miss_src() -> int = 1352;
/// Return byte length of string constant p miss src.
fn L_p_miss_src() -> int = 29;
/// Return string-pool offset for constant p miss base.
fn O_p_miss_base() -> int = 1384;
/// Return byte length of string constant p miss base.
fn L_p_miss_base() -> int = 54;
/// Return string-pool offset for constant p miss sums.
fn O_p_miss_sums() -> int = 1440;
/// Return byte length of string constant p miss sums.
fn L_p_miss_sums() -> int = 59;
/// Return string-pool offset for constant p emp sums.
fn O_p_emp_sums() -> int = 1504;
/// Return byte length of string constant p emp sums.
fn L_p_emp_sums() -> int = 57;
/// Return string-pool offset for constant p bad sums.
fn O_p_bad_sums() -> int = 1568;
/// Return byte length of string constant p bad sums.
fn L_p_bad_sums() -> int = 66;
/// Return string-pool offset for constant p act.
fn O_p_act() -> int = 1640;
/// Return byte length of string constant p act.
fn L_p_act() -> int = 8;
/// Return string-pool offset for constant p miss cand.
fn O_p_miss_cand() -> int = 1656;
/// Return byte length of string constant p miss cand.
fn L_p_miss_cand() -> int = 55;
/// Return string-pool offset for constant p cnt mm.
fn O_p_cnt_mm() -> int = 1712;
/// Return byte length of string constant p cnt mm.
fn L_p_cnt_mm() -> int = 62;
/// Return string-pool offset for constant p base eq.
fn O_p_base_eq() -> int = 1776;
/// Return byte length of string constant p base eq.
fn L_p_base_eq() -> int = 10;
/// Return string-pool offset for constant p pass loss.
fn O_p_pass_loss() -> int = 1792;
/// Return byte length of string constant p pass loss.
fn L_p_pass_loss() -> int = 54;
/// Return string-pool offset for constant p autofix eq.
fn O_p_autofix_eq() -> int = 1848;
/// Return byte length of string constant p autofix eq.
fn L_p_autofix_eq() -> int = 9;
/// Return string-pool offset for constant p json eq.
fn O_p_json_eq() -> int = 1864;
/// Return byte length of string constant p json eq.
fn L_p_json_eq() -> int = 6;
/// Return string-pool offset for constant p det loss.
fn O_p_det_loss() -> int = 1872;
/// Return byte length of string constant p det loss.
fn L_p_det_loss() -> int = 57;
/// Return string-pool offset for constant p sha drift.
fn O_p_sha_drift() -> int = 1936;
/// Return byte length of string constant p sha drift.
fn L_p_sha_drift() -> int = 52;
/// Return string-pool offset for constant p bytes gr.
fn O_p_bytes_gr() -> int = 1992;
/// Return byte length of string constant p bytes gr.
fn L_p_bytes_gr() -> int = 59;
/// Return string-pool offset for constant p lim eq.
fn O_p_lim_eq() -> int = 2056;
/// Return byte length of string constant p lim eq.
fn L_p_lim_eq() -> int = 7;
/// Return string-pool offset for constant p delta eq.
fn O_p_delta_eq() -> int = 2064;
/// Return byte length of string constant p delta eq.
fn L_p_delta_eq() -> int = 7;
/// Return string-pool offset for constant p score dr.
fn O_p_score_dr() -> int = 2072;
/// Return byte length of string constant p score dr.
fn L_p_score_dr() -> int = 53;
/// Return string-pool offset for constant p floor eq.
fn O_p_floor_eq() -> int = 2128;
/// Return byte length of string constant p floor eq.
fn L_p_floor_eq() -> int = 7;
/// Return string-pool offset for constant p reg ok.
fn O_p_reg_ok() -> int = 2136;
/// Return byte length of string constant p reg ok.
fn L_p_reg_ok() -> int = 31;
/// Return string-pool offset for constant p dm eq.
fn O_p_dm_eq() -> int = 2168;
/// Return byte length of string constant p dm eq.
fn L_p_dm_eq() -> int = 11;
/// Return string-pool offset for constant p sc eq.
fn O_p_sc_eq() -> int = 2184;
/// Return byte length of string constant p sc eq.
fn L_p_sc_eq() -> int = 7;
/// Return string-pool offset for constant p bsc eq.
fn O_p_bsc_eq() -> int = 2192;
/// Return byte length of string constant p bsc eq.
fn L_p_bsc_eq() -> int = 12;
/// Return string-pool offset for constant p scd eq.
fn O_p_scd_eq() -> int = 2208;
/// Return byte length of string constant p scd eq.
fn L_p_scd_eq() -> int = 13;
/// Return string-pool offset for constant p eb eq.
fn O_p_eb_eq() -> int = 2224;
/// Return byte length of string constant p eb eq.
fn L_p_eb_eq() -> int = 11;
/// Return string-pool offset for constant p bb eq.
fn O_p_bb_eq() -> int = 2240;
/// Return byte length of string constant p bb eq.
fn L_p_bb_eq() -> int = 12;
/// Return string-pool offset for constant p bd eq.
fn O_p_bd_eq() -> int = 2256;
/// Return byte length of string constant p bd eq.
fn L_p_bd_eq() -> int = 13;
/// Return string-pool offset for constant p sm eq.
fn O_p_sm_eq() -> int = 2272;
/// Return byte length of string constant p sm eq.
fn L_p_sm_eq() -> int = 11;
/// Return string-pool offset for constant p reg tail.
fn O_p_reg_tail() -> int = 2288;
/// Return byte length of string constant p reg tail.
fn L_p_reg_tail() -> int = 44;
/// Return string-pool offset for constant p ar ok.
fn O_p_ar_ok() -> int = 2336;
/// Return byte length of string constant p ar ok.
fn L_p_ar_ok() -> int = 20;
/// Return string-pool offset for constant p ar fail.
fn O_p_ar_fail() -> int = 2360;
/// Return byte length of string constant p ar fail.
fn L_p_ar_fail() -> int = 20;
/// Return string-pool offset for constant p dp eq.
fn O_p_dp_eq() -> int = 2384;
/// Return byte length of string constant p dp eq.
fn L_p_dp_eq() -> int = 13;
/// Return string-pool offset for constant p ap eq.
fn O_p_ap_eq() -> int = 2400;
/// Return byte length of string constant p ap eq.
fn L_p_ap_eq() -> int = 14;
/// Return string-pool offset for constant p dms eq.
fn O_p_dms_eq() -> int = 2416;
/// Return byte length of string constant p dms eq.
fn L_p_dms_eq() -> int = 11;
/// Return string-pool offset for constant p ams eq.
fn O_p_ams_eq() -> int = 2432;
/// Return byte length of string constant p ams eq.
fn L_p_ams_eq() -> int = 12;
/// Return string-pool offset for constant p ebs eq.
fn O_p_ebs_eq() -> int = 2448;
/// Return byte length of string constant p ebs eq.
fn L_p_ebs_eq() -> int = 15;
/// Return string-pool offset for constant p ar tail.
fn O_p_ar_tail() -> int = 2464;
/// Return byte length of string constant p ar tail.
fn L_p_ar_tail() -> int = 25;
/// Return string-pool offset for constant p sum sep.
fn O_p_sum_sep() -> int = 2496;
/// Return byte length of string constant p sum sep.
fn L_p_sum_sep() -> int = 19;
/// Return string-pool offset for constant p miss arg.
fn O_p_miss_arg() -> int = 2520;
/// Return byte length of string constant p miss arg.
fn L_p_miss_arg() -> int = 28;
/// Return string-pool offset for constant dot.
fn gar_O_dot() -> int = 2552;
/// Return byte length of string constant dot.
fn L_dot() -> int = 1;
/// Return string-pool offset for constant slash.
fn gar_O_slash() -> int = 2560;
/// Return byte length of string constant slash.
fn L_slash() -> int = 1;
/// Return string-pool offset for constant nl.
fn gar_O_nl() -> int = 2568;
/// Return byte length of string constant nl.
fn L_nl() -> int = 1;

/// Initialize string constant/table for s 0.
fn init_s_0(d:int) -> int =
  let w0 = buf_set_u64(d, 0, 29400045130965551) in
  let w1 = buf_set_u64(d, 8, 8319607826889851216) in
  let w2 = buf_set_u64(d, 16, 3417213296966381426) in
  let w3 = buf_set_u64(d, 24, 8319607814643868275) in
  let w4 = buf_set_u64(d, 32, 3417213296966381426) in
  let w5 = buf_set_u64(d, 40, 8247064188349737314) in
  let w6 = buf_set_u64(d, 48, 8444032072231842607) in
  let w7 = buf_set_u64(d, 56, 3403153867329729139) in
  let w8 = buf_set_u64(d, 64, 7593683849707086451) in
  let w10 = wb_pack8(d, 72, 110, 2) in
  let w11 = buf_set_u64(d, 80, 8319398009853145903) in
  let w14 = wb_pack8(d, 88, 7563055, 3) in
  bslice_wr_b(d, 91, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w10 + w11 + w14) & 0);
/// Initialize string constant/table for s 1.
fn init_s_1(d:int) -> int =
  let w0 = buf_set_u64(d, 96, 8317981825891136303) in
  let w1 = buf_set_u64(d, 104, 7434710102129519988) in
  let w2 = buf_set_u64(d, 112, 8315667388223860595) in
  let w3 = buf_set_u64(d, 120, 3329907464985932639) in
  let w7 = wb_pack8(d, 128, 6712421, 4) in
  let w8 = buf_set_u64(d, 136, 7020382170403660335) in
  let w9 = buf_set_u64(d, 144, 7954877983925431154) in
  let w10 = buf_set_u64(d, 152, 7954890078518733172) in
  let w11 = buf_set_u64(d, 160, 3275079497328897889) in
  let w14 = buf_set_u64(d, 167, 33340990080316973) in
  ((w0 + w1 + w2 + w3 + w7 + w8 + w9 + w10 + w11 + w14) & 0);
/// Initialize string constant/table for s 2.
fn init_s_2(d:int) -> int =
  let w0 = buf_set_u64(d, 176, 7598827579867817263) in
  let w1 = buf_set_u64(d, 184, 8245933023748386415) in
  let w2 = buf_set_u64(d, 192, 7020660411048358772) in
  let w3 = buf_set_u64(d, 200, 3347427302624554029) in
  let w7 = wb_pack8(d, 208, 7762804, 4) in
  let w8 = buf_set_u64(d, 216, 7598827579867817263) in
  let w9 = buf_set_u64(d, 224, 8245933023748386415) in
  let w10 = buf_set_u64(d, 232, 7020660411048358772) in
  let w11 = buf_set_u64(d, 240, 3347427302624554029) in
  let w12 = buf_set_u64(d, 248, 6148317518395164755) in
  let w14 = wb_pack8(d, 256, 21325, 2) in
  bslice_wr_b(d, 258, 0) + ((w0 + w1 + w2 + w3 + w7 + w8 + w9 + w10 + w11 + w12 + w14) & 0);
/// Initialize string constant/table for s 3.
fn init_s_3(d:int) -> int =
  let w0 = buf_set_u64(d, 264, 7598827579867817263) in
  let w1 = buf_set_u64(d, 272, 8245933023748386415) in
  let w4 = wb_pack8(d, 280, 29556, 3) in
  let w5 = buf_set_u64(d, 288, 7020035815650980449) in
  let w6 = buf_set_u64(d, 296, 8535293461668259188) in
  let w7 = bslice_wr_b(d, 304, 0) in
  let w8 = buf_set_u64(d, 312, 7431003592361866069) in
  let w9 = buf_set_u64(d, 320, 3342073780475342195) in
  let w10 = buf_set_u64(d, 328, 7022287391803074675) in
  let w11 = buf_set_u64(d, 336, 8314054188693941107) in
  let w12 = buf_set_u64(d, 344, 6718937932325876587) in
  let w13 = buf_set_u64(d, 352, 2338623226871896864) in
  let w14 = buf_set_u64(d, 360, 3347426245995754044) in
  buf_set_u64(d, 368, 3268241539439424372) + ((w0 + w1 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 4.
fn init_s_4(d:int) -> int =
  let w0 = buf_set_u64(d, 376, 3270865052112351789) in
  let w1 = buf_set_u64(d, 384, 8028075858443859557) in
  let w2 = buf_set_u64(d, 392, 7596496344292810094) in
  let w3 = buf_set_u64(d, 400, 6718928898604951917) in
  let w4 = buf_set_u64(d, 408, 2314885530818453514) in
  let w5 = buf_set_u64(d, 416, 7020660411048227687) in
  let w6 = buf_set_u64(d, 424, 7521905474479354670) in
  let w7 = buf_set_u64(d, 432, 8243669183987671909) in
  let w8 = buf_set_u64(d, 440, 6566369681495782245) in
  let w9 = buf_set_u64(d, 448, 7596558217696652589) in
  let w10 = buf_set_u64(d, 456, 4500911820665546094) in
  let w11 = buf_set_u64(d, 464, 8314034333276643421) in
  let w12 = buf_set_u64(d, 472, 8463158038426643557) in
  let w13 = buf_set_u64(d, 480, 7308332183131812717) in
  let w14 = buf_set_u64(d, 488, 7017502317198990654) in
  buf_set_u64(d, 496, 2334399943506748526) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 5.
fn init_s_5(d:int) -> int =
  let w0 = buf_set_u64(d, 504, 6566350779562816572) in
  let w1 = buf_set_u64(d, 512, 8746603421360794925) in
  let w2 = buf_set_u64(d, 520, 2338603439962154356) in
  let w3 = buf_set_u64(d, 528, 3255358300220190268) in
  let w4 = buf_set_u64(d, 536, 8245918789073920365) in
  let w5 = buf_set_u64(d, 544, 4332586465493265765) in
  let w6 = buf_set_u64(d, 552, 7002302865039244910) in
  let w7 = buf_set_u64(d, 560, 7018986658371431532) in
  let w8 = buf_set_u64(d, 568, 746881096417961005) in
  let w9 = bslice_wr_b(d, 576, 0) in
  let w10 = buf_set_u64(d, 584, 7593470771910501481) in
  let w11 = buf_set_u64(d, 592, 8386658464824625518) in
  let w12 = buf_set_u64(d, 600, 7162256579378111589) in
  let w13 = buf_set_u64(d, 608, 8458051970868404084) in
  let w14 = buf_set_u64(d, 616, 8027489831580233588) in
  buf_set_u64(d, 624, 8386658473162836340) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 6.
fn init_s_6(d:int) -> int =
  let w0 = buf_set_u64(d, 632, 8031173095138750303) in
  let w1 = buf_set_u64(d, 640, 7208410804670458214) in
  let w2 = buf_set_u64(d, 648, 7521983764434482277) in
  let w3 = buf_set_u64(d, 656, 6878231818263946249) in
  let w4 = buf_set_u64(d, 664, 8458051966406523234) in
  let w5 = buf_set_u64(d, 672, 8746658397075959668) in
  let w6 = buf_set_u64(d, 680, 8031173095139272052) in
  let w7 = buf_set_u64(d, 688, 7957705967292410214) in
  let w8 = buf_set_u64(d, 696, 3630297617925893983) in
  let w9 = buf_set_u64(d, 704, 7166081543257929269) in
  let w14 = wb_pack8(d, 712, 174420591, 5) in
  buf_set_u64(d, 720, 32487765622140205) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w14) & 0);
/// Initialize string constant/table for s 7.
fn init_s_7(d:int) -> int =
  let w5 = wb_pack8(d, 728, 500186426669, 6) in
  let w6 = buf_set_u64(d, 736, 7237970023832235309) in
  let w7 = buf_set_u64(d, 744, 7598827579867817261) in
  let w10 = wb_pack8(d, 752, 28271, 3) in
  let w11 = buf_set_u64(d, 760, 3272818841408974125) in
  let w12 = buf_set_u64(d, 768, 7598543875852428658) in
  let w14 = wb_pack8(d, 776, 28271, 2) in
  bslice_wr_b(d, 778, 0) + ((w5 + w6 + w7 + w10 + w11 + w12 + w14) & 0);
/// Initialize string constant/table for s 8.
fn init_s_8(d:int) -> int =
  let w0 = buf_set_u64(d, 784, 7596558217696652589) in
  let w3 = wb_pack8(d, 792, 25966, 3) in
  let w4 = buf_set_u64(d, 800, 7596558217696652589) in
  let w5 = buf_set_u64(d, 808, 32489973532681582) in
  let w6 = buf_set_u64(d, 816, 7235424701590482221) in
  let w10 = wb_pack8(d, 824, 6648929, 4) in
  let w11 = buf_set_u64(d, 832, 8746603421360794925) in
  let w12 = buf_set_u64(d, 840, 32760430748460404) in
  let w13 = buf_set_u64(d, 848, 7166121427130461485) in
  let w14 = buf_set_u64(d, 856, 8101820029246730863) in
  bslice_wr_b(d, 864, 0) + ((w0 + w3 + w4 + w5 + w6 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 9.
fn init_s_9(d:int) -> int =
  let w0 = buf_set_u64(d, 872, 3276209765400784173) in
  let w1 = buf_set_u64(d, 880, 7379555239006922867) in
  let w3 = wb_pack8(d, 888, 116, 2) in
  let w4 = buf_set_u64(d, 896, 32767015939484973) in
  let w11 = wb_pack8(d, 904, 123610860105005, 7) in
  let w14 = wb_pack8(d, 912, 26669, 3) in
  bslice_wr_b(d, 920, 98) + ((w0 + w1 + w3 + w4 + w11 + w14) & 0);
/// Initialize string constant/table for s 10.
fn init_s_10(d:int) -> int =
  let w4 = wb_pack8(d, 921, 1684826485, 5) in
  let w5 = buf_set_u64(d, 928, 33892885882762593) in
  let w12 = wb_pack8(d, 936, 121424956763437, 7) in
  let w13 = buf_set_u64(d, 944, 7957694959391485229) in
  let w14 = bslice_wr_b(d, 952, 115) in
  bslice_wr_b(d, 953, 0) + ((w4 + w5 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 11.
fn init_s_11(d:int) -> int =
  let w0 = buf_set_u64(d, 960, 8241987958600838445) in
  let w2 = wb_pack8(d, 968, 115, 2) in
  let w3 = buf_set_u64(d, 976, 8241987958600838445) in
  let w4 = buf_set_u64(d, 984, 32770349001437741) in
  let w6 = wb_pack8(d, 992, 48, 2) in
  let w8 = wb_pack8(d, 1000, 50, 2) in
  let w9 = buf_set_u64(d, 1008, 8462954442816974626) in
  let w11 = wb_pack8(d, 1016, 101, 2) in
  let w12 = buf_set_u64(d, 1024, 8103435208641114159) in
  let w14 = wb_pack8(d, 1032, 26996, 2) in
  bslice_wr_b(d, 1034, 109) + ((w0 + w2 + w3 + w4 + w6 + w8 + w9 + w11 + w12 + w14) & 0);
/// Initialize string constant/table for s 12.
fn init_s_12(d:int) -> int =
  let w1 = wb_pack8(d, 1035, 101, 2) in
  let w2 = buf_set_u64(d, 1040, 3275074807475827759) in
  let w9 = wb_pack8(d, 1048, 49896487219809, 7) in
  let w13 = wb_pack8(d, 1056, 7563054, 4) in
  let w14 = buf_set_u64(d, 1064, 3347409710405477422) in
  bslice_wr_b(d, 1072, 101) + ((w1 + w2 + w9 + w13 + w14) & 0);
/// Initialize string constant/table for s 13.
fn init_s_13(d:int) -> int =
  let w2 = wb_pack8(d, 1073, 26220, 3) in
  let w3 = buf_set_u64(d, 1080, 8676578785987223854) in
  let w9 = wb_pack8(d, 1088, 474316237358, 6) in
  let w10 = buf_set_u64(d, 1096, 8676578785987223854) in
  let w14 = wb_pack8(d, 1104, 7563054, 4) in
  buf_set_u64(d, 1112, 8676578785987223854) + ((w2 + w3 + w9 + w10 + w14) & 0);
/// Initialize string constant/table for s 14.
fn init_s_14(d:int) -> int =
  let w4 = wb_pack8(d, 1120, 1718379822, 5) in
  let w5 = buf_set_u64(d, 1128, 8241412969887588655) in
  let w6 = buf_set_u64(d, 1136, 8319325489331138661) in
  let w8 = wb_pack8(d, 1144, 118, 2) in
  let w9 = buf_set_u64(d, 1152, 7306069384833884719) in
  let w14 = wb_pack8(d, 1160, 508743134836, 5) in
  bslice_wr_b(d, 1165, 0) + ((w4 + w5 + w6 + w8 + w9 + w14) & 0);
/// Initialize string constant/table for s 15.
fn init_s_15(d:int) -> int =
  let w0 = buf_set_u64(d, 1168, 7306069380455031599) in
  let w6 = wb_pack8(d, 1176, 508743134836, 6) in
  let w7 = buf_set_u64(d, 1184, 4705774880235148103) in
  let w8 = buf_set_u64(d, 1192, 7959303428465837629) in
  let w9 = buf_set_u64(d, 1200, 8241973721119551083) in
  let w12 = wb_pack8(d, 1208, 15719, 3) in
  let w13 = buf_set_u64(d, 1216, 4705774880235148103) in
  let w14 = buf_set_u64(d, 1224, 6004218947900363359) in
  buf_set_u64(d, 1232, 5496996590114459465) + ((w0 + w6 + w7 + w8 + w9 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 16.
fn init_s_16(d:int) -> int =
  let w0 = buf_set_u64(d, 1240, 7235433442201987360) in
  let w1 = buf_set_u64(d, 1248, 8392847542762696031) in
  let w2 = buf_set_u64(d, 1256, 17297944015237989) in
  let w3 = buf_set_u64(d, 1264, 4705774880235148103) in
  let w4 = buf_set_u64(d, 1272, 6004218947900363359) in
  let w5 = buf_set_u64(d, 1280, 5496996590114459465) in
  let w6 = buf_set_u64(d, 1288, 7235433442201987360) in
  let w7 = buf_set_u64(d, 1296, 8026385814783094111) in
  let w8 = buf_set_u64(d, 1304, 4427160970806125938) in
  let w9 = bslice_wr_b(d, 1312, 0) in
  let w10 = buf_set_u64(d, 1320, 4705774880235148103) in
  let w11 = buf_set_u64(d, 1328, 7596763658462512701) in
  let w12 = buf_set_u64(d, 1336, 7022342616816120691) in
  let w14 = wb_pack8(d, 1344, 27507, 2) in
  bslice_wr_b(d, 1346, 115) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w14) & 0);
/// Initialize string constant/table for s 17.
fn init_s_17(d:int) -> int =
  let w1 = wb_pack8(d, 1347, 61, 2) in
  let w2 = buf_set_u64(d, 1352, 4705774880235148103) in
  let w3 = buf_set_u64(d, 1360, 7596763658462512701) in
  let w4 = buf_set_u64(d, 1368, 8030867458370401139) in
  let w10 = wb_pack8(d, 1376, 263694021237, 6) in
  let w11 = buf_set_u64(d, 1384, 4705774880235148103) in
  let w12 = buf_set_u64(d, 1392, 6004218947900363359) in
  let w13 = buf_set_u64(d, 1400, 5496996590114459465) in
  let w14 = buf_set_u64(d, 1408, 4426598025097736736) in
  buf_set_u64(d, 1416, 6874584755391916397) + ((w1 + w2 + w3 + w4 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 18.
fn init_s_18(d:int) -> int =
  let w0 = buf_set_u64(d, 1424, 7308895159548338530) in
  let w7 = wb_pack8(d, 1432, 67518838435872, 7) in
  let w8 = buf_set_u64(d, 1440, 4705774880235148103) in
  let w9 = buf_set_u64(d, 1448, 6004218947900363359) in
  let w10 = buf_set_u64(d, 1456, 5496996590114459465) in
  let w11 = buf_set_u64(d, 1464, 4426598025097736736) in
  let w12 = buf_set_u64(d, 1472, 6874584755391916397) in
  let w13 = buf_set_u64(d, 1480, 7308895159548338530) in
  let w14 = buf_set_u64(d, 1488, 7021147499200344927) in
  bslice_wr_b(d, 1496, 116) + ((w0 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 19.
fn init_s_19(d:int) -> int =
  let w2 = wb_pack8(d, 1497, 15720, 3) in
  let w3 = buf_set_u64(d, 1504, 4705774880235148103) in
  let w4 = buf_set_u64(d, 1512, 6004218947900363359) in
  let w5 = buf_set_u64(d, 1520, 5496996590114459465) in
  let w6 = buf_set_u64(d, 1528, 4426598025097736736) in
  let w7 = buf_set_u64(d, 1536, 7017276144645860709) in
  let w8 = buf_set_u64(d, 1544, 8313474962038744435) in
  let w9 = buf_set_u64(d, 1552, 7526748011451608437) in
  let w11 = wb_pack8(d, 1560, 61, 2) in
  let w12 = buf_set_u64(d, 1568, 4705774880235148103) in
  let w13 = buf_set_u64(d, 1576, 6004218947900363359) in
  let w14 = buf_set_u64(d, 1584, 5496996590114459465) in
  buf_set_u64(d, 1592, 4426598025097736736) + ((w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 20.
fn init_s_20(d:int) -> int =
  let w0 = buf_set_u64(d, 1600, 7308895159548338530) in
  let w1 = buf_set_u64(d, 1608, 6860729572844401503) in
  let w2 = buf_set_u64(d, 1616, 7521983764435790189) in
  let w3 = buf_set_u64(d, 1624, 7310577382458942752) in
  let w6 = wb_pack8(d, 1632, 15716, 3) in
  let w7 = buf_set_u64(d, 1640, 4426019690890092832) in
  let w8 = bslice_wr_b(d, 1648, 0) in
  let w9 = buf_set_u64(d, 1656, 4705774880235148103) in
  let w10 = buf_set_u64(d, 1664, 6004218947900363359) in
  let w11 = buf_set_u64(d, 1672, 5496996590114459465) in
  let w12 = buf_set_u64(d, 1680, 4426598025097736736) in
  let w13 = buf_set_u64(d, 1688, 6874584755391916397) in
  let w14 = buf_set_u64(d, 1696, 8386094384959873379) in
  buf_set_u64(d, 1704, 17284822639583333) + ((w0 + w1 + w2 + w3 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 21.
fn init_s_21(d:int) -> int =
  let w0 = buf_set_u64(d, 1712, 4705774880235148103) in
  let w1 = buf_set_u64(d, 1720, 6004218947900363359) in
  let w2 = buf_set_u64(d, 1728, 5496996590114459465) in
  let w3 = buf_set_u64(d, 1736, 4426598025097736736) in
  let w4 = buf_set_u64(d, 1744, 8462091486328217972) in
  let w5 = buf_set_u64(d, 1752, 7020394290784203886) in
  let w6 = buf_set_u64(d, 1760, 7236828729604334452) in
  let w13 = wb_pack8(d, 1768, 67505953530985, 7) in
  let w14 = buf_set_u64(d, 1776, 7956009399709950496) in
  bslice_wr_b(d, 1784, 101) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w13 + w14) & 0);
/// Initialize string constant/table for s 22.
fn init_s_22(d:int) -> int =
  let w1 = wb_pack8(d, 1785, 61, 2) in
  let w2 = buf_set_u64(d, 1792, 4705774880235148103) in
  let w3 = buf_set_u64(d, 1800, 6004218947900363359) in
  let w4 = buf_set_u64(d, 1808, 5496996590114459465) in
  let w5 = buf_set_u64(d, 1816, 4426598025097736736) in
  let w6 = buf_set_u64(d, 1824, 8314049942229574004) in
  let w7 = buf_set_u64(d, 1832, 7214893542675341171) in
  let w14 = wb_pack8(d, 1840, 67570093093481, 7) in
  buf_set_u64(d, 1848, 8676578785987223840) + ((w1 + w2 + w3 + w4 + w5 + w6 + w7 + w14) & 0);
/// Initialize string constant/table for s 23.
fn init_s_23(d:int) -> int =
  let w1 = wb_pack8(d, 1856, 61, 2) in
  let w8 = wb_pack8(d, 1864, 67544525531680, 7) in
  let w9 = buf_set_u64(d, 1872, 4705774880235148103) in
  let w10 = buf_set_u64(d, 1880, 6004218947900363359) in
  let w11 = buf_set_u64(d, 1888, 5496996590114459465) in
  let w12 = buf_set_u64(d, 1896, 4426598025097736736) in
  let w13 = buf_set_u64(d, 1904, 7166460029434094948) in
  let w14 = buf_set_u64(d, 1912, 7142835948637413224) in
  buf_set_u64(d, 1920, 7310575179021971041) + ((w1 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 24.
fn init_s_24(d:int) -> int =
  let w1 = wb_pack8(d, 1928, 61, 2) in
  let w2 = buf_set_u64(d, 1936, 4705774880235148103) in
  let w3 = buf_set_u64(d, 1944, 6004218947900363359) in
  let w4 = buf_set_u64(d, 1952, 5496996590114459465) in
  let w5 = buf_set_u64(d, 1960, 4426598025097736736) in
  let w6 = buf_set_u64(d, 1968, 7379555239845783667) in
  let w7 = buf_set_u64(d, 1976, 7235424701590478964) in
  let w12 = wb_pack8(d, 1984, 1030059105, 5) in
  let w13 = buf_set_u64(d, 1992, 4705774880235148103) in
  let w14 = buf_set_u64(d, 2000, 6004218947900363359) in
  buf_set_u64(d, 2008, 5496996590114459465) + ((w1 + w2 + w3 + w4 + w5 + w6 + w7 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 25.
fn init_s_25(d:int) -> int =
  let w0 = buf_set_u64(d, 2016, 4426598025097736736) in
  let w1 = buf_set_u64(d, 2024, 7310601558543461477) in
  let w2 = buf_set_u64(d, 2032, 7526772197787393907) in
  let w3 = buf_set_u64(d, 2040, 7017849999419597600) in
  let w7 = wb_pack8(d, 2048, 4023668, 4) in
  let w8 = buf_set_u64(d, 2056, 17297969735363616) in
  let w9 = buf_set_u64(d, 2064, 17277126242034720) in
  let w10 = buf_set_u64(d, 2072, 4705774880235148103) in
  let w11 = buf_set_u64(d, 2080, 6004218947900363359) in
  let w12 = buf_set_u64(d, 2088, 5496996590114459465) in
  let w13 = buf_set_u64(d, 2096, 4426598025097736736) in
  let w14 = buf_set_u64(d, 2104, 8242818107311088499) in
  buf_set_u64(d, 2112, 7594316236207452271) + ((w0 + w1 + w2 + w3 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 26.
fn init_s_26(d:int) -> int =
  let w5 = wb_pack8(d, 2120, 263695130980, 6) in
  let w6 = buf_set_u64(d, 2128, 17295796515661344) in
  let w7 = buf_set_u64(d, 2136, 4705774880235148103) in
  let w8 = buf_set_u64(d, 2144, 6004218947900363359) in
  let w9 = buf_set_u64(d, 2152, 6004214541096734537) in
  let w10 = buf_set_u64(d, 2160, 17296878913811488) in
  let w11 = buf_set_u64(d, 2168, 8386104237882696736) in
  let w14 = wb_pack8(d, 2176, 4024419, 3) in
  bslice_wr_b(d, 2179, 0) + ((w5 + w6 + w7 + w8 + w9 + w10 + w11 + w14) & 0);
/// Initialize string constant/table for s 27.
fn init_s_27(d:int) -> int =
  let w0 = buf_set_u64(d, 2184, 17281515748815648) in
  let w1 = buf_set_u64(d, 2192, 7166176321408688672) in
  let w6 = wb_pack8(d, 2200, 1030058607, 5) in
  let w7 = buf_set_u64(d, 2208, 7232611068749771552) in
  let w13 = wb_pack8(d, 2216, 263628024933, 6) in
  let w14 = buf_set_u64(d, 2224, 8392847542461424928) in
  bslice_wr_b(d, 2232, 101) + ((w0 + w1 + w6 + w7 + w13 + w14) & 0);
/// Initialize string constant/table for s 28.
fn init_s_28(d:int) -> int =
  let w2 = wb_pack8(d, 2233, 15731, 3) in
  let w3 = buf_set_u64(d, 2240, 8746658315639022112) in
  let w8 = wb_pack8(d, 2248, 1030972788, 5) in
  let w9 = buf_set_u64(d, 2256, 7232626406163309088) in
  let w14 = wb_pack8(d, 2264, 263628024933, 5) in
  bslice_wr_b(d, 2269, 0) + ((w2 + w3 + w8 + w9 + w14) & 0);
/// Initialize string constant/table for s 29.
fn init_s_29(d:int) -> int =
  let w0 = buf_set_u64(d, 2272, 8386104237564130080) in
  let w4 = wb_pack8(d, 2280, 4024419, 4) in
  let w5 = buf_set_u64(d, 2288, 7956009399709950496) in
  let w6 = buf_set_u64(d, 2296, 3906083645759381349) in
  let w7 = buf_set_u64(d, 2304, 8030592660757237565) in
  let w8 = buf_set_u64(d, 2312, 2319702780134648927) in
  let w9 = buf_set_u64(d, 2320, 7237124482378392954) in
  let w14 = wb_pack8(d, 2328, 170999141, 5) in
  buf_set_u64(d, 2336, 4705774880235148103) + ((w0 + w4 + w5 + w6 + w7 + w8 + w9 + w14) & 0);
/// Initialize string constant/table for s 30.
fn init_s_30(d:int) -> int =
  let w0 = buf_set_u64(d, 2344, 7022273261228609597) in
  let w5 = wb_pack8(d, 2352, 1030974323, 5) in
  let w6 = buf_set_u64(d, 2360, 4705774880235148103) in
  let w7 = buf_set_u64(d, 2368, 7022273230996063805) in
  let w12 = wb_pack8(d, 2376, 1030974323, 5) in
  let w13 = buf_set_u64(d, 2384, 6878231818263946272) in
  let w14 = bslice_wr_b(d, 2392, 112) in
  bslice_wr_b(d, 2393, 97) + ((w0 + w5 + w6 + w7 + w12 + w13 + w14) & 0);
/// Initialize string constant/table for s 31.
fn init_s_31(d:int) -> int =
  let w3 = wb_pack8(d, 2394, 4027251, 4) in
  let w4 = buf_set_u64(d, 2400, 8676578785987223840) in
  let w11 = wb_pack8(d, 2408, 67566066298975, 7) in
  let w12 = buf_set_u64(d, 2416, 6878231818263946272) in
  let w14 = wb_pack8(d, 2424, 29549, 2) in
  bslice_wr_b(d, 2426, 61) + ((w3 + w4 + w11 + w12 + w14) & 0);
/// Initialize string constant/table for s 32.
fn init_s_32(d:int) -> int =
  let w0 = bslice_wr_b(d, 2427, 0) in
  let w1 = buf_set_u64(d, 2432, 8676578785987223840) in
  let w6 = wb_pack8(d, 2440, 1030974815, 5) in
  let w7 = buf_set_u64(d, 2448, 8392847542461424928) in
  let w8 = buf_set_u64(d, 2456, 17290324793586533) in
  let w9 = buf_set_u64(d, 2464, 7596551603732445728) in
  let w10 = buf_set_u64(d, 2472, 8243128971655209826) in
  let w11 = buf_set_u64(d, 2480, 3548103563478458223) in
  let w13 = wb_pack8(d, 2488, 10, 2) in
  let w14 = buf_set_u64(d, 2496, 3270016186437410848) in
  buf_set_u64(d, 2504, 8371756796300517740) + ((w0 + w1 + w6 + w7 + w8 + w9 + w10 + w11 + w13 + w14) & 0);
/// Initialize string constant/table for s 33.
fn init_s_33(d:int) -> int =
  let w3 = wb_pack8(d, 2512, 685683, 4) in
  let w4 = buf_set_u64(d, 2520, 4705774880235148103) in
  let w5 = buf_set_u64(d, 2528, 7596763658462512701) in
  let w6 = buf_set_u64(d, 2536, 7022905566769542003) in
  let w11 = wb_pack8(d, 2544, 1030059372, 5) in
  let w13 = wb_pack8(d, 2552, 46, 2) in
  let w14 = bslice_wr_b(d, 2560, 47) in
  bslice_wr_b(d, 2561, 0) + ((w3 + w4 + w5 + w6 + w11 + w13 + w14) & 0);
/// Initialize string constant/table for s 34.
fn init_s_34(d:int) -> int =
  let w0 = bslice_wr_b(d, 2568, 10) in
  bslice_wr_b(d, 2569, 0) + ((w0) & 0);
/// GS arena helper: init strs.
fn gar_init_strs(d:int) -> int =
  let s0 = init_s_0(d) in
  let s1 = init_s_1(d) in
  let s2 = init_s_2(d) in
  let s3 = init_s_3(d) in
  let s4 = init_s_4(d) in
  let s5 = init_s_5(d) in
  let s6 = init_s_6(d) in
  let s7 = init_s_7(d) in
  let s8 = init_s_8(d) in
  let s9 = init_s_9(d) in
  let s10 = init_s_10(d) in
  let s11 = init_s_11(d) in
  let s12 = init_s_12(d) in
  let s13 = init_s_13(d) in
  let s14 = init_s_14(d) in
  let s15 = init_s_15(d) in
  let s16 = init_s_16(d) in
  let s17 = init_s_17(d) in
  let s18 = init_s_18(d) in
  let s19 = init_s_19(d) in
  let s20 = init_s_20(d) in
  let s21 = init_s_21(d) in
  let s22 = init_s_22(d) in
  let s23 = init_s_23(d) in
  let s24 = init_s_24(d) in
  let s25 = init_s_25(d) in
  let s26 = init_s_26(d) in
  let s27 = init_s_27(d) in
  let s28 = init_s_28(d) in
  let s29 = init_s_29(d) in
  let s30 = init_s_30(d) in
  let s31 = init_s_31(d) in
  let s32 = init_s_32(d) in
  let s33 = init_s_33(d) in
  init_s_34(d) + ((s0 + s1 + s2 + s3 + s4 + s5 + s6 + s7 + s8 + s9 + s10 + s11 + s12 + s13 + s14 + s15 + s16 + s17 + s18 + s19 + s20 + s21 + s22 + s23 + s24 + s25 + s26 + s27 + s28 + s29 + s30 + s31 + s32 + s33) & 0);

/// GS arena helper: cstrlen (delegates to std/slice.gs:bslice_cstr_len).
fn gar_cstrlen(p:int, i:int) -> int = bslice_cstr_len(p, 4096);

/// GS arena helper: cstreq (delegates to std/slice.gs:bslice_cstr_eq).
fn gar_cstreq(a:int, b:int, i:int) -> int = bslice_cstr_eq(a, b, 4096);

/// GS arena helper: cpy (delegates to std/slice.gs:bslice_copy_n).
fn gar_cpy(dst:int, src:int, n:int, i:int) -> int =
  n <= 0 ? 0 : (let u = bslice_copy_n(dst, 0, src, 0, n) in n + (u & 0));

/// GS arena internal helper: cpy0 (delegates to std/slice.gs).
fn cpy0(dst:int, src:int, i:int) -> int =
  let n = bslice_cstr_len(src, 4096) in
  let u = bslice_copy_n(dst, 0, src, 0, n < 4096 ? n + 1 : 4096) in
  n + (u & 0);

/// GS arena helper: cat c.
fn gar_cat_c(dst:int, pos:int, src:int) -> int =
  pos + cpy0(dst + pos, src, 0);
/// GS arena helper: cat n.
fn gar_cat_n(dst:int, pos:int, src:int, n:int) -> int =
  let w = gar_cpy(dst + pos, src, n, 0) in
  let z = bslice_wr_b(dst + pos, w, 0) in
  (pos + w) + (z & 0);

/// GS arena helper: wr all step.
effect(read, write) fn gar_wr_all_step(got:int, i:int, fd:int, buf:int, n:int) -> int =
  got >= n ? got :
  let w = sys_write(fd, buf + got, n - got) in
  (w <= 0 || w > n - got) ? n : (got + w);
/// GS arena helper: wr all.
fn gar_wr_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(gar_wr_all_step, 64, 0, fd, buf, n);
/// GS arena internal helper: w28 arena emit c.
effect(mmap, fs_ro, fs_rw) fn w28_arena_emit_c(fd:int, p:int) -> int = gar_wr_all(fd, p, gar_cstrlen(p, 0));

/// GS arena helper: rd all step.
effect(fs_ro) fn gar_rd_all_step(got:int, i:int, fd:int, buf:int, cap:int) -> int =
  (got < 0 || got >= cap) ? got :
  let n = sys_read(fd, buf + got, cap - got) in
  (n <= 0 || n > cap - got) ? (0 - 1 - got) : (got + n);
/// GS arena helper: rd all.
fn gar_rd_all(fd:int, buf:int, cap:int, got0:int) -> int =
  let r = iterate(gar_rd_all_step, 512, got0, fd, buf, cap) in
  r < 0 ? (0 - 1 - r) : r;

/// GS arena helper: read file.
effect(fs_ro) fn gar_read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let n = gar_rd_all(fd, buf, cap, 0) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

/// GS arena helper: write file.
effect(fs_ro, fs_rw) fn gar_write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 655937, 420) in
  fd < 0 ? (0 - 1) :
  let w = gar_wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);

/// GS arena helper: file exists.
effect(fs_ro) fn gar_file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

/// GS arena internal helper: file size.
effect(fs_ro, mmap) fn file_size(path:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 655360, 0) in
  fd < 0 ? (0 - 1) :
  let r = sys_fstat(fd, st) in
  let sz = r == 0 ? buf_u64(st, 48) : (0 - 1) in
  let c = sys_close(fd + (sz & 0)) in
  sz + (c & 0);

/// GS arena helper: is uint step.
fn gar_is_uint_step(st:int, i:int, p:int) -> int =
  st >= 0 ? st :
  let c = bslice_ub(p, i) in
  c == 0 ? (i > 0 ? 1 : 0) :
  ((c >= 48 && c <= 57) ? (0 - 1) : 0);
/// GS arena helper: is uint s.
fn gar_is_uint_s(p:int, i:int) -> int =
  let r = iterate(gar_is_uint_step, 64, 0 - 1, p) in r < 0 ? 0 : r;

/// GS arena helper: parse i64 step.
fn gar_parse_i64_step(acc:int, i:int, p:int) -> int =
  let c = bslice_ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
/// Argument/TSV parser helper: i64 go.
fn parse_i64_go(p:int, i0:int, acc:int) -> int =
  let n = gar_cstrlen(p, 0) in
  iterate(gar_parse_i64_step, n > i0 ? (n - i0) : 0, 0, p + i0);
/// GS arena helper: parse i64.
fn gar_parse_i64(p:int) -> int =
  bslice_ub(p, 0) == 45 ? (0 - parse_i64_go(p, 1, 0)) : parse_i64_go(p, 0, 0);

/// Argument/TSV parser helper: sl step.
fn parse_sl_step(acc:int, i:int, p:int, end:int) -> int =
  i >= end ? acc :
  let c = bslice_ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
/// Argument/TSV parser helper: i64 slice.
fn parse_i64_slice(p:int, i0:int, end:int, acc:int) -> int =
  end <= i0 ? 0 : iterate(parse_sl_step, end - i0, 0, p + i0, end - i0);
/// Argument/TSV parser helper: signed slice.
fn parse_signed_slice(p:int, i:int, end:int) -> int =
  i >= end ? 0 :
  (bslice_ub(p, i) == 45 ? (0 - parse_i64_slice(p, i + 1, end, 0)) : parse_i64_slice(p, i, end, 0));

/// GS arena helper: fmt rev step.
fn gar_fmt_rev_step(st:int, i:int, buf:int) -> int =
  let v = st >> 8 in
  let n = st & 255 in
  (i > 0 && v == 0) ? st :
  let q = v / 10 in
  let r = v - q * 10 in
  let w = bslice_wr_b(buf, n, 48 + r) in
  ((q << 8) | (n + 1)) + (w & 0);
/// GS arena internal helper: fmt copy step.
fn fmt_copy_step(pos:int, i:int, dst:int, rev:int, n:int) -> int =
  let w = bslice_wr_b(dst, pos, bslice_ub(rev, n - 1 - i)) in
  pos + 1 + (w & 0);
/// GS arena internal helper: cat i64.
fn cat_i64(dst:int, pos:int, v:int, scratch:int) -> int =
  v < 0 ? (
    let w = bslice_wr_b(dst, pos, 45) in
    let st = iterate(gar_fmt_rev_step, 24, ((0 - v) << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos + 1 + (w & 0), dst, scratch, n)
  ) : (
    let st = iterate(gar_fmt_rev_step, 24, (v << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos, dst, scratch, n)
  );
/// GS arena helper: emit i64.
effect(fs_rw, fs_ro, mmap) fn gar_emit_i64(fd:int, v:int, scratch:int) -> int =
  let n = cat_i64(scratch, 0, v, scratch + 64) in
  gar_wr_all(fd, scratch, n);

/// GS arena helper: find ch step.
fn gar_find_ch_step(st:int, i:int, p:int, ch:int) -> int =
  st >= 0 ? st : (bslice_ub(p, i) == ch ? i : (0 - 1));
/// GS arena helper: find ch.
fn gar_find_ch(p:int, i0:int, end:int, ch:int) -> int =
  end <= i0 ? end :
  let r = iterate(gar_find_ch_step, end - i0, 0 - 1, p + i0, ch) in
  r < 0 ? end : (i0 + r);

/// GS arena internal helper: rfind sl step.
fn rfind_sl_step(st:int, i:int, p:int, n:int) -> int =
  st >= 0 ? st : (bslice_ub(p, n - 1 - i) == 47 ? (n - 1 - i) : (0 - 1));
/// GS arena helper: rfind slash.
fn gar_rfind_slash(p:int, i0:int) -> int =
  i0 < 0 ? (0 - 1) : iterate(rfind_sl_step, i0 + 1, 0 - 1, p, i0 + 1);

// Inlined arena_score_kernel.gs
/// GS arena helper: arena score.
fn gar_arena_score(exp_v:int, got_v:int, dms:int, ams:int, ebytes:int) -> int =
  exp_v != got_v ? 0 :
  let lat_b = ams <= dms ? 100 : (ams <= (dms * 2) ? 50 : 0) in
  let sz_b = ebytes <= 8192 ? 50 : 0 in
  1000 + lat_b + sz_b;

// Inlined ops_policy_oracle_gs.elf (mode 0 = bytes, mode 1 = score)
/// GS arena internal helper: bytes ok.
fn bytes_ok(cb:int, bb:int, pct:int) -> int =
  cb <= bb + (bb * pct) / 100 ? 1 : 0;
/// GS arena internal helper: score ok.
fn score_ok(cs:int, bs:int, drop:int) -> int =
  cs >= bs - drop ? 1 : 0;

// /proc/uptime -> monotonic centiseconds * 10 = ms
/// GS arena helper: now ms.
effect(fs_ro, fs_rw, mmap) fn gar_now_ms(ctx:int) -> int =
  let s = buf_u64(ctx, 0) in
  let b = buf_u64(ctx, 112) in
  let fd = sys_openat(0 - 100, s + O_uptime(), 655360, 0) in
  fd < 0 ? 0 :
  let n = gar_rd_all(fd, b, 128, 0) in
  let c = sys_close(fd + (n & 0)) in
  let dot = gar_find_ch(b, 0, n, 46) in
  let sec = parse_i64_slice(b, 0, dot, 0) in
  let cs = (dot + 2 < n) ? ((bslice_ub(b, dot + 1) - 48) * 10 + (bslice_ub(b, dot + 2) - 48)) : 0 in
  (sec * 1000 + cs * 10) + (c & 0);

// run_proc(ctx, argv, envp, in_b, in_len, merge_err)
// captures stdout (and stderr if merge_err==1) into ctx->out_buf (1MB cap)
/// Arena runner helper: proc.
effect(fork, execve, wait4, getpid, fs_ro, read, write, mmap) fn run_proc(ctx:int, argv:int, envp:int, in_b:int, in_len:int, merge_err:int) -> int =
  let pfd = buf_u64(ctx, 240) in
  let wstat = buf_u64(ctx, 248) in
  let out_b = buf_u64(ctx, 120) in
  let argv0 = buf_u64(argv, 0) in
  let r0 = sys_pipe2(pfd, 0) in
  r0 < 0 ? (0 - 1) :
  let r1 = in_len > 0 ? sys_pipe2(pfd + (r0 & 0) + 8, 0) : (0 + (r0 & 0)) in
  let pr = bslice_get_u32_le(pfd + ((r0 + r1) & 0), 0) in
  let pw = bslice_get_u32_le(pfd + ((r0 + r1) & 0), 4) in
  let ir = in_len > 0 ? bslice_get_u32_le(pfd + ((r0 + r1) & 0), 8) : (0 - 1) in
  let iw = in_len > 0 ? bslice_get_u32_le(pfd + ((r0 + r1) & 0), 12) : (0 - 1) in
  let pid = sys_fork() + ((pr + pw + ir + iw) & 0) in
  pid < 0 ? (0 - 2) :
  pid == 0 ? (
    let c0 = sys_close(pr) in
    let d1 = sys_dup2(pw + (c0 & 0), 1) in
    let d2 = merge_err == 1 ? sys_dup2(pw + (d1 & 0), 2) : (0 + (d1 & 0)) in
    let c1 = sys_close(pw + (d2 & 0)) in
    let c2 = in_len > 0 ? sys_close(iw + (c1 & 0)) : (0 + (c1 & 0)) in
    let d0 = in_len > 0 ? sys_dup2(ir + (c2 & 0), 0) : (0 + (c2 & 0)) in
    let c3 = in_len > 0 ? sys_close(ir + (d0 & 0)) : (0 + (d0 & 0)) in
    let ex = sys_execve(argv0 + (c3 & 0), argv, envp) in
    sys_exit(127 + (ex & 0))
  ) : (
    let c1 = sys_close(pw) in
    let c2 = in_len > 0 ? sys_close(ir + (c1 & 0)) : (0 + (c1 & 0)) in
    let wi = in_len > 0 ? sys_write(iw + (c2 & 0), in_b, in_len) : (0 + (c2 & 0)) in
    let c3 = in_len > 0 ? sys_close(iw + (wi & 0)) : (0 + (wi & 0)) in
    let n = gar_rd_all(pr + (c3 & 0), out_b, 1048576, 0) in
    let c0 = sys_close(pr + (n & 0)) in
    let wp = sys_wait4(pid + (c0 & 0), wstat, 0, 0) in
    let raw = bslice_get_u32_le(wstat + (wp & 0), 0) in
    let rc = (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255) in
    let u = buf_set_u64(ctx, 224, n) + buf_set_u64(ctx, 232, rc) in
    rc + (u & 0)
  );

// Run gs_sha256.elf on file path, writes 64-byte hex digest + NUL into dst
/// GS arena helper: sha256 file.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn gar_sha256_file(ctx:int, path:int, dst:int) -> int =
  let argv = buf_u64(ctx, 136) in
  let env_e = buf_u64(ctx, 152) in
  let out_b = buf_u64(ctx, 120) in
  let shp = buf_u64(ctx, 328) in
  let use_seed = gar_file_exists(shp) == 1 ? 0 : 1 in
  let sf = buf_u64(ctx, 128) + 352 in
  let sfr = use_seed == 1 ? gar_s_sha_flag(sf) : 0 in
  let u = use_seed == 1 ? (
    buf_set_u64(argv, 0, buf_u64(ctx, 320)) +
    buf_set_u64(argv, 8, sf + (sfr & 0)) +
    buf_set_u64(argv, 16, path) +
    buf_set_u64(argv, 24, 0)
  ) : (
    buf_set_u64(argv, 0, shp) + buf_set_u64(argv, 8, path) + buf_set_u64(argv, 16, 0)
  ) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, 0, 0, 0) in
  let n = buf_u64(ctx, 224) in
  rc != 0 || n < 64 ? (0 - 1) :
  (let c = gar_cpy(dst, out_b, 64, 0) in
   let z = bslice_wr_b(dst, 64, 0) in
   64 + ((c + z) & 0));

/// GS arena internal helper: copy file.
effect(fs_ro, fs_rw) fn copy_file(src:int, dst:int, buf:int, cap:int) -> int =
  let n = gar_read_file(src, buf, cap) in
  n < 0 ? (0 - 1) : gar_write_file(dst, buf, n);

/// Cursor skip helper: tab step.
effect(mmap, fs_ro, fs_rw) fn skip_tab_step(st:int, k:int, b:int, end:int) -> int =
  st >= end ? end : gar_find_ch(b, st, end, 9) + 1;
/// Cursor skip helper: tabs.
fn skip_tabs(b:int, i:int, end:int, rem:int) -> int =
  rem <= 0 ? i :
  let p = rem == 1 ? i : iterate(skip_tab_step, rem - 1, i, b, end) in
  gar_find_ch(b, p, end, 9);

/// Constructor helper: c12 step.
fn make_c12_step(st:int, k:int, in_b:int, in_len:int, out_b:int) -> int =
  let i = st >> 32 in
  let o = st & 4294967295 in
  i >= in_len ? st :
  let nl = gar_find_ch(in_b, i, in_len, 10) in
  let c12_end = skip_tabs(in_b, i, nl, 12) in
  let w = gar_cpy(out_b + o, in_b + i, c12_end - i, 0) in
  let z = bslice_wr_b(out_b + o + w, 0, 10) in
  (((nl + 1) << 32) | (o + w + 1)) + (z & 0);
/// Constructor helper: c12.
fn make_c12(in_b:int, in_len:int, out_b:int) -> int =
  let st = iterate(make_c12_step, 2048, 0, in_b, in_len, out_b) in
  st & 4294967295;

// Parse TSV report into ctx stats buffer (0:total 8:dok 16:aok 24:ajok 32:det 40:score 48:bytes)
/// Argument/TSV parser helper: report.
fn parse_report(b:int, blen:int, stats:int) -> int =
  let z = buf_set_u64(stats, 0, 0) + buf_set_u64(stats, 8, 0) + buf_set_u64(stats, 16, 0) +
          buf_set_u64(stats, 24, 0) + buf_set_u64(stats, 32, 0) + buf_set_u64(stats, 40, 0) + buf_set_u64(stats, 48, 0) in
  let nl = gar_find_ch(b, 0, blen, 10) in
  parse_report_go(b, blen, nl + 1, stats + (z & 0));
/// Argument/TSV parser helper: report step.
fn parse_report_step(i:int, k:int, b:int, blen:int, stats:int) -> int =
  i >= blen ? i :
  let nl = gar_find_ch(b, i, blen, 10) in
  nl <= i ? (nl + 1) :
  let t1 = gar_find_ch(b, i, nl, 9) in
  let t2 = gar_find_ch(b, t1 + 1, nl, 9) in
  let t3 = gar_find_ch(b, t2 + 1, nl, 9) in
  let t4 = gar_find_ch(b, t3 + 1, nl, 9) in
  let t5 = gar_find_ch(b, t4 + 1, nl, 9) in
  let t6 = gar_find_ch(b, t5 + 1, nl, 9) in
  let t7 = gar_find_ch(b, t6 + 1, nl, 9) in
  let t8 = gar_find_ch(b, t7 + 1, nl, 9) in
  let t9 = gar_find_ch(b, t8 + 1, nl, 9) in
  let t10 = gar_find_ch(b, t9 + 1, nl, 9) in
  let t11 = gar_find_ch(b, t10 + 1, nl, 9) in
  let t12 = gar_find_ch(b, t11 + 1, nl, 9) in
  let u = buf_set_u64(stats, 0, buf_u64(stats, 0) + 1) +
          buf_set_u64(stats, 8, buf_u64(stats, 8) + parse_signed_slice(b, t5 + 1, t6)) +
          buf_set_u64(stats, 16, buf_u64(stats, 16) + parse_signed_slice(b, t6 + 1, t7)) +
          buf_set_u64(stats, 24, buf_u64(stats, 24) + parse_signed_slice(b, t10 + 1, t11)) +
          buf_set_u64(stats, 32, buf_u64(stats, 32) + parse_signed_slice(b, t7 + 1, t8)) +
          buf_set_u64(stats, 40, buf_u64(stats, 40) + parse_signed_slice(b, t12 + 1, nl)) +
          buf_set_u64(stats, 48, buf_u64(stats, 48) + parse_signed_slice(b, t8 + 1, t9)) in
  (nl + 1) + (u & 0);
/// Argument/TSV parser helper: report go.
fn parse_report_go(b:int, blen:int, i0:int, stats:int) -> int =
  iterate(parse_report_step, 2048, i0, b, blen, stats);

/// Failure reporting helper: 2.
fn fail_2(p1:int, p2:int, rc:int) -> int =
  let a = w28_arena_emit_c(2, p1) in
  let b = w28_arena_emit_c(2, p2) in
  let c = gar_wr_all(2, p1 - (p1 & 0), 0) in
  let d = sys_exit(rc + ((a + b + c) & 0)) in d;

/// GS arena internal helper: emit nl.
fn emit_nl(fd:int, s:int) -> int = gar_wr_all(fd, s + gar_O_nl(), 1);

/// Failure reporting helper: kv.
fn fail_kv(ctx:int, p1:int, v1:int) -> int =
  let s = buf_u64(ctx, 0) in
  let a = w28_arena_emit_c(2, p1) in
  let b = w28_arena_emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(1 + ((a + b + c) & 0));

/// Failure reporting helper: kv2.
fn fail_kv2(ctx:int, p1:int, v1:int, rc:int) -> int =
  let s = buf_u64(ctx, 0) in
  let a = w28_arena_emit_c(2, p1) in
  let b = w28_arena_emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(rc + ((a + b + c) & 0));

/// Validation check helper: regression.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn check_regression(ctx:int, cand_path:int) -> int =
  let s = buf_u64(ctx, 0) in
  let bf = buf_u64(ctx, 48) in
  let bs = buf_u64(ctx, 56) in
  let b_buf = buf_u64(ctx, 112) in
  let sh1 = buf_u64(ctx, 256) in
  let sh2 = buf_u64(ctx, 264) in
  let st = buf_u64(ctx, 384) in
  gar_file_exists(bf) == 0 ? fail_kv(ctx, s + O_p_miss_base(), bf) :
  gar_file_exists(bs) == 0 ? fail_kv(ctx, s + O_p_miss_sums(), bs) :
  let sn = gar_read_file(bs, b_buf, 4096) in
  sn <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let sp = gar_find_ch(b_buf, 0, sn, 32) in
  let exp_len = sp in
  exp_len <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let z1 = gar_cpy(sh1, b_buf, exp_len, 0) in
  let z2 = bslice_wr_b(sh1, exp_len, 0) in
  let sr = gar_sha256_file(ctx + ((z1 + z2) & 0), bf, sh2) in
  (sr < 0 || gar_cstreq(sh1, sh2, 0) == 0) ? (
    let a = w28_arena_emit_c(2, s + O_p_bad_sums()) in
    let b = w28_arena_emit_c(2, sh1) in
    let c = w28_arena_emit_c(2, s + O_p_act()) in
    let d = w28_arena_emit_c(2, sh2) in
    let e = emit_nl(2, s) in
    sys_exit(1 + ((a + b + c + d + e) & 0))
  ) :
  gar_file_exists(cand_path) == 0 ? fail_kv(ctx, s + O_p_miss_cand(), cand_path) :
  check_reg_body(ctx, bf, cand_path, st);

/// Validation check helper: reg body.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn check_reg_body(ctx:int, bf:int, cf:int, st:int) -> int =
  let s = buf_u64(ctx, 0) in
  let b_buf = buf_u64(ctx, 112) in
  let b_c12 = buf_u64(ctx, 288) in
  let c_c12 = buf_u64(ctx, 296) in
  let bs_arr = st in
  let cs_arr = st + 64 in
  let c_buf = buf_u64(ctx, 120) in
  let bn = gar_read_file(bf, b_buf, 524288) in
  let p1 = parse_report(b_buf, bn, bs_arr) in
  let bc12n = make_c12(b_buf, bn, b_c12) in
  let cn = gar_read_file(cf, c_buf, 524288) in
  let p2 = parse_report(c_buf, cn, cs_arr) in
  let cc12n = make_c12(c_buf, cn, c_c12) in
  let bt = buf_u64(bs_arr + (p1 & 0), 0) in
  let bd = buf_u64(bs_arr + (p1 & 0), 32) in
  let bsc = buf_u64(bs_arr + (p1 & 0), 40) in
  let bb = buf_u64(bs_arr + (p1 & 0), 48) in
  let ct = buf_u64(cs_arr + (p2 & 0), 0) in
  let cdok = buf_u64(cs_arr + (p2 & 0), 8) in
  let caok = buf_u64(cs_arr + (p2 & 0), 16) in
  let caj = buf_u64(cs_arr + (p2 & 0), 24) in
  let cd = buf_u64(cs_arr + (p2 & 0), 32) in
  let csc = buf_u64(cs_arr + (p2 & 0), 40) in
  let cb = buf_u64(cs_arr + (p2 & 0), 48) in
  let sc = b_buf + 524288 in
  (bt == 0 || ct != bt) ? (
    let w = w28_arena_emit_c(2, s + O_p_cnt_mm()) + gar_emit_i64(2, ct, sc) + w28_arena_emit_c(2, s + O_p_base_eq()) + gar_emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + ((w + p2) & 0))
  ) :
  (cdok != ct || caok != ct || caj != ct) ? (
    let w = w28_arena_emit_c(2, s + O_p_pass_loss()) + gar_emit_i64(2, cdok, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, ct, sc) +
            w28_arena_emit_c(2, s + O_p_autofix_eq()) + gar_emit_i64(2, caok, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, ct, sc) +
            w28_arena_emit_c(2, s + O_p_json_eq()) + gar_emit_i64(2, caj, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, ct, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  (cd < bd || cd != ct) ? (
    let w = w28_arena_emit_c(2, s + O_p_det_loss()) + gar_emit_i64(2, cd, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, ct, sc) +
            w28_arena_emit_c(2, s + O_p_base_eq()) + gar_emit_i64(2, bd, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  check_reg_sha(ctx, bc12n, cc12n, bs_arr, cs_arr, sc);

/// Validation check helper: reg sha.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn check_reg_sha(ctx:int, bc12n:int, cc12n:int, bs_arr:int, cs_arr:int, sc:int) -> int =
  let s = buf_u64(ctx, 0) in
  let wd = buf_u64(ctx, 104) in
  let b_c12 = buf_u64(ctx, 288) in
  let c_c12 = buf_u64(ctx, 296) in
  let sh1 = buf_u64(ctx, 256) in
  let sh2 = buf_u64(ctx, 264) in
  let bp = buf_u64(ctx, 128) in
  let cp = bp + 512 in
  let bpl = gar_cat_c(bp, 0, wd) in
  let bpl2 = gar_cat_c(bp, bpl, s + O_bdet_name()) in
  let cpl = gar_cat_c(cp, 0, wd) in
  let cpl2 = gar_cat_c(cp, cpl, s + O_cdet_name()) in
  let w1 = gar_write_file(bp, b_c12, bc12n) in
  let w2 = gar_write_file(cp, c_c12, cc12n) in
  let r1 = gar_sha256_file(ctx + ((w1 + w2 + bpl2 + cpl2) & 0), bp, sh1) in
  let r2 = gar_sha256_file(ctx + (r1 & 0), cp, sh2) in
  let u1 = sys_unlinkat(0 - 100, bp, 0) in
  let u2 = sys_unlinkat(0 - 100, cp, 0) in
  let sha_ok = (r1 >= 0 && r2 >= 0 && gar_cstreq(sh1, sh2, 0) == 1) ? 1 : 0 in
  let allow = buf_u64(ctx, 88) in
  (sha_ok == 0 && allow == 0) ? (
    let w = w28_arena_emit_c(2, s + O_p_sha_drift()) + w28_arena_emit_c(2, sh2) + w28_arena_emit_c(2, s + O_p_base_eq()) + w28_arena_emit_c(2, sh1) + emit_nl(2, s) in
    sys_exit(1 + ((w + u1 + u2) & 0))
  ) :
  check_reg_limits(ctx, bs_arr, cs_arr, sha_ok, sc);

/// Validation check helper: reg limits.
fn check_reg_limits(ctx:int, bs_arr:int, cs_arr:int, sha_ok:int, sc:int) -> int =
  let s = buf_u64(ctx, 0) in
  let bt = buf_u64(bs_arr, 0) in
  let bd = buf_u64(bs_arr, 32) in
  let bsc = buf_u64(bs_arr, 40) in
  let bb = buf_u64(bs_arr, 48) in
  let ct = buf_u64(cs_arr, 0) in
  let cd = buf_u64(cs_arr, 32) in
  let csc = buf_u64(cs_arr, 40) in
  let cb = buf_u64(cs_arr, 48) in
  let pct = buf_u64(ctx, 72) in
  let drop = buf_u64(ctx, 80) in
  let blim = bb + (bb * pct) / 100 in
  let bdlt = cb - bb in
  let sflr = bsc - drop in
  let sdlt = csc - bsc in
  bytes_ok(cb, bb, pct) == 0 ? (
    let w = w28_arena_emit_c(2, s + O_p_bytes_gr()) + gar_emit_i64(2, cb, sc) + w28_arena_emit_c(2, s + O_p_lim_eq()) + gar_emit_i64(2, blim, sc) +
            w28_arena_emit_c(2, s + O_p_base_eq()) + gar_emit_i64(2, bb, sc) + w28_arena_emit_c(2, s + O_p_delta_eq()) + gar_emit_i64(2, bdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  score_ok(csc, bsc, drop) == 0 ? (
    let w = w28_arena_emit_c(2, s + O_p_score_dr()) + gar_emit_i64(2, csc, sc) + w28_arena_emit_c(2, s + O_p_floor_eq()) + gar_emit_i64(2, sflr, sc) +
            w28_arena_emit_c(2, s + O_p_base_eq()) + gar_emit_i64(2, bsc, sc) + w28_arena_emit_c(2, s + O_p_delta_eq()) + gar_emit_i64(2, sdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  let w = w28_arena_emit_c(1, s + O_p_reg_ok()) + gar_emit_i64(1, ct, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, bt, sc) +
          w28_arena_emit_c(1, s + O_p_dm_eq()) + gar_emit_i64(1, cd, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, bd, sc) +
          w28_arena_emit_c(1, s + O_p_sc_eq()) + gar_emit_i64(1, csc, sc) + w28_arena_emit_c(1, s + O_p_bsc_eq()) + gar_emit_i64(1, bsc, sc) +
          w28_arena_emit_c(1, s + O_p_scd_eq()) + gar_emit_i64(1, sdlt, sc) + w28_arena_emit_c(1, s + O_p_eb_eq()) + gar_emit_i64(1, cb, sc) +
          w28_arena_emit_c(1, s + O_p_bb_eq()) + gar_emit_i64(1, bb, sc) + w28_arena_emit_c(1, s + O_p_bd_eq()) + gar_emit_i64(1, bdlt, sc) +
          w28_arena_emit_c(1, s + O_p_sm_eq()) + gar_emit_i64(1, sha_ok, sc) + w28_arena_emit_c(1, s + O_p_reg_tail()) in
  (w & 0);

// Run compiled 2-scalar i64 zero-libc task ELF under empty env
/// Arena runner helper: task elf.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn run_task_elf(ctx:int, elf_path:int, a_val:int, b_val:int) -> int =
  let argv = buf_u64(ctx, 136) in
  let env_e = buf_u64(ctx, 152) in
  let in_b = buf_u64(ctx, 128) + 2048 in
  let out_b = buf_u64(ctx, 120) in
  let u = buf_set_u64(in_b, 0, a_val) + buf_set_u64(in_b, 8, b_val) +
          buf_set_u64(argv, 0, elf_path) + buf_set_u64(argv, 8, 0) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, in_b, 16, 0) in
  let n = buf_u64(ctx, 224) in
  (rc != 0 || n < 8) ? (0 - 999999999999) : buf_u64(out_b, 0);

/// Write /bootstrap/gs-seed.x86_64.elf fallback compiler path (30 bytes incl NUL).
effect(mmap) fn gar_s_seed_rel(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8247343761545191983) in
  let _1 = buf_set_u64(p, 8, 7310236593828098145) in
  let _2 = buf_set_u64(p, 16, 3917909816997995621) in
  let _3 = buf_set_u64(p, 22, 28829629447157343) in
  29 + ((_0 + _1 + _2 + _3) & 0);

/// Write --sha256 CLI flag (9 bytes incl NUL).
effect(mmap) fn gar_s_sha_flag(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 3906083645759368493) in
  let _1 = buf_set_byte(p, 8, 0) in
  8 + ((_0 + _1) & 0);

/// Return 1 if arg equals --direct-only.
effect(mmap) fn is_direct_only_flag(p:int) -> int =
  (gar_cstrlen(p, 0) == 13 &&
   buf_u64(p, 0) == 8386658473162845485 &&
   buf_u64(p, 5) == 8749489599857058661) ? 1 : 0;

/// Write --det-compile CLI flag (14 bytes incl NUL).
effect(mmap) fn gar_s_det_flag(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8026308938844876077) in
  let _1 = buf_set_u64(p, 6, 28548172761362275) in
  13 + ((_0 + _1) & 0);

/// Arena runner helper: gs build (direct execve when using native gs binary).
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn run_gs_build(ctx:int, src:int, out_elf:int) -> int =
  let s = buf_u64(ctx, 0) in
  let argv = buf_u64(ctx, 136) in
  let env_sh = buf_u64(ctx, 144) in
  let gsp = buf_u64(ctx, 320) in
  let gl = gar_cstrlen(gsp, 0) in
  let d = (gl > 4 && bslice_ub(gsp, gl - 1) == 102) ? 1 : 0 in
  let df = buf_u64(ctx, 128) + 320 in
  let dfr = d == 1 ? gar_s_det_flag(df) : 0 in
  let u = d == 1 ? (
    buf_set_u64(argv, 0, gsp) +
    buf_set_u64(argv, 8, df + (dfr & 0)) +
    buf_set_u64(argv, 16, src) +
    buf_set_u64(argv, 24, out_elf) +
    buf_set_u64(argv, 32, s + O_c_regions()) +
    buf_set_u64(argv, 40, s + O_c_0()) +
    buf_set_u64(argv, 48, s + O_c_scalars()) +
    buf_set_u64(argv, 56, s + O_c_2()) +
    buf_set_u64(argv, 64, s + O_c_sres()) +
    buf_set_u64(argv, 72, 0)
  ) : (
    buf_set_u64(argv, 0, s + O_sh_path()) +
    buf_set_u64(argv, 8, buf_u64(ctx, 320)) +
    buf_set_u64(argv, 16, s + O_c_build()) +
    buf_set_u64(argv, 24, src) +
    buf_set_u64(argv, 32, out_elf) +
    buf_set_u64(argv, 40, s + O_c_regions()) +
    buf_set_u64(argv, 48, s + O_c_0()) +
    buf_set_u64(argv, 56, s + O_c_scalars()) +
    buf_set_u64(argv, 64, s + O_c_2()) +
    buf_set_u64(argv, 72, s + O_c_sres()) +
    buf_set_u64(argv, 80, 0)
  ) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 1);

/// Arena runner helper: gs autofix (direct execve when using native gs binary).
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn run_gs_autofix(ctx:int, src:int, is_json:int) -> int =
  let s = buf_u64(ctx, 0) in
  let argv = buf_u64(ctx, 136) in
  let env_sh = buf_u64(ctx, 144) in
  let gsp = buf_u64(ctx, 320) in
  let gl = gar_cstrlen(gsp, 0) in
  let d = (gl > 4 && bslice_ub(gsp, gl - 1) == 102) ? 1 : 0 in
  let u = d == 1 ? (
    is_json == 1 ? (
      buf_set_u64(argv, 0, buf_u64(ctx, 320)) +
      buf_set_u64(argv, 8, s + O_c_autofix()) +
      buf_set_u64(argv, 16, s + O_c_json()) +
      buf_set_u64(argv, 24, src) +
      buf_set_u64(argv, 32, 0)
    ) : (
      buf_set_u64(argv, 0, buf_u64(ctx, 320)) +
      buf_set_u64(argv, 8, s + O_c_autofix()) +
      buf_set_u64(argv, 16, src) +
      buf_set_u64(argv, 24, 0)
    )
  ) : (
    is_json == 1 ? (
      buf_set_u64(argv, 0, s + O_sh_path()) +
      buf_set_u64(argv, 8, buf_u64(ctx, 320)) +
      buf_set_u64(argv, 16, s + O_c_autofix()) +
      buf_set_u64(argv, 24, s + O_c_json()) +
      buf_set_u64(argv, 32, src) +
      buf_set_u64(argv, 40, 0)
    ) : (
      buf_set_u64(argv, 0, s + O_sh_path()) +
      buf_set_u64(argv, 8, buf_u64(ctx, 320)) +
      buf_set_u64(argv, 16, s + O_c_autofix()) +
      buf_set_u64(argv, 24, src) +
      buf_set_u64(argv, 32, 0)
    )
  ) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 0);

/// Join two path segments with a slash into a destination buffer.
fn build_path2(dst:int, p1:int, p2:int, p3:int) -> int =
  let l1 = gar_cat_c(dst, 0, p1) in
  let p2x = (l1 > 0 && bslice_ub(dst, l1 - 1) == 47 && bslice_ub(p2, 0) == 47) ? (p2 + 1) : p2 in
  let l2 = gar_cat_c(dst, l1, p2x) in
  let p3x = (l2 > 0 && bslice_ub(dst, l2 - 1) == 47 && bslice_ub(p3, 0) == 47) ? (p3 + 1) : p3 in
  gar_cat_c(dst, l2, p3x);


/// Write /tasks-v2-corpus.gsbundle filename.
effect(mmap) fn gar_s_bname(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 8515589375761937455) in
  let _1 = buf_set_u64(p, 8, 8319679523434212658) in
  let _2 = buf_set_u64(p, 16, 7810489104209241902) in
  let _3 = buf_set_u64(p, 18, 28548151253492339) in
  25 + ((_0 + _1 + _2 + _3) & 0);
/// Write GSBUNDLE v1 FILE marker prefix.
effect(mmap) fn gar_s_bfile(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4993446652384460093) in
  let _1 = buf_set_u64(p, 3, 9071268561765920) in
  10 + ((_0 + _1) & 0);
/// Write GSBUNDLE v1 END marker prefix.
effect(mmap) fn gar_s_bend(p:int) -> int =
  let _0 = buf_set_u64(p, 0, 4921947447531224330) in
  let _1 = buf_set_u64(p, 3, 9071264300081213) in
  10 + ((_0 + _1) & 0);

/// Extract one <id>.gs entry from loaded GSBUNDLE v1 buffer into out_path; returns 1 on success, 0 if missing.
effect(fs_rw, mmap) fn gar_bundle_extract(ctx:int, id_p:int, out_path:int) -> int =
  let bbuf = buf_u64(ctx, 408) in
  let blen = buf_u64(ctx, 416) in
  blen <= 0 ? 0 :
  let ndl = buf_u64(ctx, 128) + 2048 in
  let l0 = gar_s_bfile(ndl) in
  let l1 = gar_cat_c(ndl, l0, id_p) in
  let l2 = gar_cat_c(ndl, l1, buf_u64(ctx, 0) + O_sfx_gs()) in
  let l3 = buf_set_byte(ndl, l2, 32) in
  let hp = bslice_find_sub(bbuf, blen, ndl, l2 + 1 + (l3 & 0), ctx + 424) in
  hp < 0 ? 0 :
  let hnl = gar_find_ch(bbuf, hp, blen, 10) in
  hnl <= hp ? 0 :
  let bs = hnl + 1 in
  let e0 = gar_s_bend(ndl) in
  let e1 = gar_cat_c(ndl, e0, id_p) in
  let e2 = gar_cat_c(ndl, e1, buf_u64(ctx, 0) + O_sfx_gs()) in
  let ep = bslice_find_sub(bbuf + bs, blen - bs, ndl, e2, ctx + 424) in
  ep < 0 ? 0 :
  let wr = gar_write_file(out_path, bbuf + bs, ep + 1) in
  wr >= 0 ? 1 : 0;

/// Execute one arena benchmark/evaluation task and record its result.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn run_one_task(ctx:int, id_p:int, dom_p:int, a_val:int, b_val:int, exp_v:int) -> int =
  let s = buf_u64(ctx, 0) in
  let wd = buf_u64(ctx, 104) in
  let tdir = buf_u64(ctx, 360) in
  let pb = buf_u64(ctx, 128) + 4096 in
  let src = pb in
  let d_elf = pb + 512 in
  let a_src = pb + 1024 in
  let a_elf = pb + 1536 in
  let d_sha = buf_u64(ctx, 256) in
  let a_sha = buf_u64(ctx, 264) in
  let sl = gar_cat_c(src, 0, tdir) in
  let sl2 = gar_cat_c(src, sl, s + gar_O_slash()) in
  let sl3 = gar_cat_c(src, sl2, id_p) in
  let sl4 = gar_cat_c(src, sl3, s + O_sfx_gs()) in
  let has_loose = gar_file_exists(src + (sl4 & 0)) in
  let bsrc = pb + 2048 in
  let bl0 = gar_cat_c(bsrc, 0, wd) in
  let bl1 = gar_cat_c(bsrc, bl0, s + gar_O_slash()) in
  let bl2 = gar_cat_c(bsrc, bl1, id_p) in
  let bl3 = gar_cat_c(bsrc, bl2, s + O_sfx_gs()) in
  let from_b = (has_loose == 0) ? gar_bundle_extract(ctx, id_p, bsrc + (bl3 & 0)) : 0 in
  let use_src = has_loose == 1 ? src : (from_b == 1 ? bsrc : src) in
  (has_loose == 0 && from_b == 0) ? fail_kv(ctx, s + O_p_miss_src(), src) :
  let dl = gar_cat_c(d_elf, 0, wd) in
  let dl2 = gar_cat_c(d_elf, dl, s + gar_O_slash()) in
  let dl3 = gar_cat_c(d_elf, dl2, id_p) in
  let dl4 = gar_cat_c(d_elf, dl3, s + O_sfx_del()) in
  let al = gar_cat_c(a_src, 0, wd) in
  let al2 = gar_cat_c(a_src, al, s + gar_O_slash()) in
  let al3 = gar_cat_c(a_src, al2, id_p) in
  let al4 = gar_cat_c(a_src, al3, s + O_sfx_ags()) in
  let ael = gar_cat_c(a_elf, 0, wd) in
  let ael2 = gar_cat_c(a_elf, ael, s + gar_O_slash()) in
  let ael3 = gar_cat_c(a_elf, ael2, id_p) in
  let ael4 = gar_cat_c(a_elf, ael3, s + O_sfx_ael()) in
  let t0 = gar_now_ms(ctx + ((dl4 + al4 + ael4) & 0)) in
  let br = run_gs_build(ctx, use_src, d_elf) in
  let d_ms = gar_now_ms(ctx + (br & 0)) - t0 in
  let d_bytes = file_size(d_elf, buf_u64(ctx, 384)) in
  let ds_r = gar_sha256_file(ctx + (d_bytes & 0), d_elf, d_sha) in
  let d_got = run_task_elf(ctx + (ds_r & 0), d_elf, a_val, b_val) in
  let d_ok = d_got == exp_v ? 1 : 0 in
  let direct_only = buf_u64(ctx, 368) in
  direct_only == 1 ? (
    let det_d = ds_r >= 64 ? 1 : 0 in
    let sc_d = gar_arena_score(exp_v, d_got, d_ms, d_ms, d_bytes) in
    let rm1 = sys_unlinkat(0 - 100, d_elf, 0) in
    let rm4 = from_b == 1 ? sys_unlinkat(0 - 100, bsrc, 0) : 0 in
    let u = buf_set_u64(ctx, 160, buf_u64(ctx, 160) + 1 + (rm4 & 0)) +
            buf_set_u64(ctx, 168, buf_u64(ctx, 168) + d_ok) +
            buf_set_u64(ctx, 176, buf_u64(ctx, 176) + d_ok) +
            buf_set_u64(ctx, 184, buf_u64(ctx, 184) + det_d) +
            buf_set_u64(ctx, 192, buf_u64(ctx, 192) + sc_d) +
            buf_set_u64(ctx, 200, buf_u64(ctx, 200) + d_ms) +
            buf_set_u64(ctx, 208, buf_u64(ctx, 208) + d_ms) +
            buf_set_u64(ctx, 216, buf_u64(ctx, 216) + d_bytes) in
    gar_append_row(ctx + ((u + rm1) & 0), id_p, dom_p, exp_v, d_got, d_got) +
    append_row_tail(ctx, d_ok, d_ok, det_d, d_bytes, d_bytes) +
    append_row_end(ctx, 0, d_sha, sc_d)
  ) : (
    let t1 = gar_now_ms(ctx + (d_ok & 0)) in
    let jr = run_gs_autofix(ctx, use_src, 1) in
    let a_jok = (jr == 0 && bslice_find_sub(buf_u64(ctx, 120), buf_u64(ctx, 224), s + O_ok_true(), L_ok_true(), ctx + 400) >= 0) ? 1 : 0 in
    let ar = run_gs_autofix(ctx + (a_jok & 0), use_src, 0) in
    let aw = gar_write_file(a_src, buf_u64(ctx, 120), buf_u64(ctx, 224) + (ar & 0)) in
    let abr = run_gs_build(ctx + (aw & 0), a_src, a_elf) in
    let a_ms = gar_now_ms(ctx + (abr & 0)) - t1 in
    let a_bytes = file_size(a_elf, buf_u64(ctx, 384)) in
    let as_r = gar_sha256_file(ctx + (a_bytes & 0), a_elf, a_sha) in
    let a_got = run_task_elf(ctx + (as_r & 0), a_elf, a_val, b_val) in
    let a_ok = (a_got == exp_v && a_jok == 1) ? 1 : 0 in
    let det = gar_cstreq(d_sha, a_sha, 0) in
    let sc = gar_arena_score(exp_v, a_got, d_ms, a_ms, a_bytes) in
    let rm1 = sys_unlinkat(0 - 100, d_elf, 0) in
    let rm2 = sys_unlinkat(0 - 100, a_src, 0) in
    let rm3 = sys_unlinkat(0 - 100, a_elf, 0) in
    let rm4 = from_b == 1 ? sys_unlinkat(0 - 100, bsrc, 0) : 0 in
    let u = buf_set_u64(ctx, 160, buf_u64(ctx, 160) + 1 + (rm4 & 0)) +
            buf_set_u64(ctx, 168, buf_u64(ctx, 168) + d_ok) +
            buf_set_u64(ctx, 176, buf_u64(ctx, 176) + a_ok) +
            buf_set_u64(ctx, 184, buf_u64(ctx, 184) + det) +
            buf_set_u64(ctx, 192, buf_u64(ctx, 192) + sc) +
            buf_set_u64(ctx, 200, buf_u64(ctx, 200) + d_ms) +
            buf_set_u64(ctx, 208, buf_u64(ctx, 208) + a_ms) +
            buf_set_u64(ctx, 216, buf_u64(ctx, 216) + d_bytes) in
    gar_append_row(ctx + ((u + rm1 + rm2 + rm3) & 0), id_p, dom_p, exp_v, d_got, a_got) +
    append_row_tail(ctx, d_ok, a_ok, det, d_bytes, a_bytes) +
    append_row_end(ctx, a_jok, d_sha, sc)
  );

/// Append one character byte to the TSV output buffer.
fn gar_append_ch(ctx:int, ch:int) -> int =
  let rb = buf_u64(ctx, 272) in
  let rl = buf_u64(ctx, 280) in
  let w = bslice_wr_b(rb, rl, ch) in
  buf_set_u64(ctx, 280, rl + 1 + (w & 0));
/// Append a NUL-terminated C-string to the TSV output buffer.
fn append_c(ctx:int, p:int) -> int =
  let rb = buf_u64(ctx, 272) in
  let rl = buf_u64(ctx, 280) in
  let n = gar_cat_c(rb, rl, p) in
  buf_set_u64(ctx, 280, n);
/// Append a signed decimal integer to the TSV output buffer.
fn append_i(ctx:int, v:int) -> int =
  let rb = buf_u64(ctx, 272) in
  let rl = buf_u64(ctx, 280) in
  let n = cat_i64(rb, rl, v, buf_u64(ctx, 128) + 8192) in
  buf_set_u64(ctx, 280, n);
/// Append n raw bytes to the TSV output buffer.
fn append_n(ctx:int, p:int, len:int) -> int =
  let rb = buf_u64(ctx, 272) in
  let rl = buf_u64(ctx, 280) in
  let n = gar_cat_n(rb, rl, p, len) in
  buf_set_u64(ctx, 280, n);

/// Start formatting one arena TSV result row.
fn gar_append_row(ctx:int, id_p:int, dom_p:int, exp_v:int, d_got:int, a_got:int) -> int =
  append_c(ctx, id_p) + gar_append_ch(ctx, 9) + append_c(ctx, dom_p) + gar_append_ch(ctx, 9) +
  append_i(ctx, exp_v) + gar_append_ch(ctx, 9) + append_i(ctx, d_got) + gar_append_ch(ctx, 9) +
  append_i(ctx, a_got) + gar_append_ch(ctx, 9);
/// Append trailing status/metric fields to an arena TSV row.
fn append_row_tail(ctx:int, d_ok:int, a_ok:int, det:int, d_by:int, a_by:int) -> int =
  append_i(ctx, d_ok) + gar_append_ch(ctx, 9) + append_i(ctx, a_ok) + gar_append_ch(ctx, 9) +
  append_i(ctx, det) + gar_append_ch(ctx, 9) + append_i(ctx, d_by) + gar_append_ch(ctx, 9) +
  append_i(ctx, a_by) + gar_append_ch(ctx, 9);
/// Terminate an arena TSV result row with a newline.
fn append_row_end(ctx:int, ajok:int, d_sha:int, sc:int) -> int =
  append_i(ctx, ajok) + gar_append_ch(ctx, 9) + append_n(ctx, d_sha, 12) + gar_append_ch(ctx, 9) +
  append_i(ctx, sc) + gar_append_ch(ctx, 10);

/// Process one task entry step during the arena evaluation loop.
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap) fn tasks_step(pos:int, k:int, ctx:int) -> int =
  let tb = buf_u64(ctx, 304) in
  let tl = buf_u64(ctx, 312) in
  pos >= tl ? pos :
  let nl = gar_find_ch(tb, pos, tl, 10) in
  let c0 = bslice_ub(tb, pos) in
  (nl <= pos || c0 == 35) ? (nl + 1) :
  let lim = buf_u64(ctx, 96) in
  let tot = buf_u64(ctx, 160) in
  (lim > 0 && tot >= lim) ? tl :
  let t1 = gar_find_ch(tb, pos, nl, 9) in
  let t2 = gar_find_ch(tb, t1 + 1, nl, 9) in
  let t3 = gar_find_ch(tb, t2 + 1, nl, 9) in
  let t4 = gar_find_ch(tb, t3 + 1, nl, 9) in
  let id_p = buf_u64(ctx, 128) + 1024 in
  let dom_p = id_p + 256 in
  let w1 = gar_cat_n(id_p, 0, tb + pos, t1 - pos) in
  let w2 = gar_cat_n(dom_p, 0, tb + t1 + 1, t2 - (t1 + 1)) in
  let a_val = parse_signed_slice(tb, t2 + 1, t3) in
  let b_val = parse_signed_slice(tb, t3 + 1, t4) in
  let exp_v = parse_signed_slice(tb, t4 + 1, nl) in
  let r = run_one_task(ctx + ((w1 + w2) & 0), id_p, dom_p, a_val, b_val, exp_v) in
  (nl + 1) + (r & 0);
/// Iterate over all loaded arena tasks and emit result rows.
fn tasks_loop(ctx:int, pos0:int) -> int =
  iterate(tasks_step, 1024, pos0, ctx);

/// Run the full arena benchmark suite and write the TSV report.
effect(fs_ro, fs_rw, proc, mmap) fn run_arena_report(ctx:int, rep_path:int) -> int =
  let s = buf_u64(ctx, 0) in
  let tf = buf_u64(ctx, 16) in
  gar_file_exists(tf) == 0 ? fail_kv(ctx, s + O_p_miss_tasks(), tf) :
  let tb = buf_u64(ctx, 304) in
  let tn = gar_read_file(tf, tb, 262144) in
  let tdir = buf_u64(ctx, 360) in
  let sl = gar_rfind_slash(tf, gar_cstrlen(tf, 0) - 1) in
  let td = sl >= 0 ? gar_cat_n(tdir, 0, tf, sl) : gar_cat_c(tdir, 0, s + gar_O_dot()) in
  let bp = buf_u64(ctx, 128) + 2560 in
  let bpl0 = gar_cat_c(bp, 0, tdir + (td & 0)) in
  let bpl1 = gar_s_bname(bp + bpl0) in
  let bl = gar_file_exists(bp + (bpl1 & 0)) == 1 ? gar_read_file(bp, buf_u64(ctx, 408), 655360) : 0 in
  let bu = buf_set_u64(ctx, 416, bl > 0 ? bl : 0) in
  let u = buf_set_u64(ctx, 312, tn + (bu & 0)) + buf_set_u64(ctx, 280, 0) +
          buf_set_u64(ctx, 160, 0) + buf_set_u64(ctx, 168, 0) + buf_set_u64(ctx, 176, 0) +
          buf_set_u64(ctx, 184, 0) + buf_set_u64(ctx, 192, 0) + buf_set_u64(ctx, 200, 0) +
          buf_set_u64(ctx, 208, 0) + buf_set_u64(ctx, 216, 0) in
  let h = append_c(ctx + ((u + td) & 0), s + O_hdr_tsv()) in
  let lp = tasks_loop(ctx + (h & 0), 0) in
  gar_write_file(rep_path, buf_u64(ctx, 272), buf_u64(ctx, 280) + (lp & 0));

/// Check whether a CLI argument matches a key-value arena flag.
fn is_kv_flag(s:int, arg:int) -> int =
  (gar_cstreq(arg, s + O_f_tasks(), 0) == 1 ||
   gar_cstreq(arg, s + gar_O_f_out(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_base(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_sums(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_cand(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_mbp(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_msd(), 0) == 1 ||
   gar_cstreq(arg, s + O_f_lim(), 0) == 1) ? 1 : 0;

/// Parse a key-value CLI option into the arena configuration.
fn parse_arg_kv(ctx:int, arg:int, i:int, ac:int) -> int =
  let s = buf_u64(ctx, 0) in
  is_kv_flag(s, arg) == 0 ? fail_kv2(ctx, s + O_p_unk(), arg, 2) :
  i + 1 >= ac ? fail_kv2(ctx, s + O_p_miss_arg(), arg, 2) :
  let v = cli_argv_ptr(i + 1) in
  gar_cstreq(arg, s + O_f_tasks(), 0) == 1 ? (let u = buf_set_u64(ctx, 16, v) in (i + 2) + (u & 0)) :
  gar_cstreq(arg, s + gar_O_f_out(), 0) == 1 ? (let u = buf_set_u64(ctx, 24, v) in (i + 2) + (u & 0)) :
  gar_cstreq(arg, s + O_f_base(), 0) == 1 ? (let u = buf_set_u64(ctx, 48, v) in (i + 2) + (u & 0)) :
  gar_cstreq(arg, s + O_f_sums(), 0) == 1 ? (let u = buf_set_u64(ctx, 56, v) in (i + 2) + (u & 0)) :
  gar_cstreq(arg, s + O_f_cand(), 0) == 1 ? (let u = buf_set_u64(ctx, 64, v) in (i + 2) + (u & 0)) :
  gar_cstreq(arg, s + O_f_mbp(), 0) == 1 ? (gar_is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_pct(), v, 2) : (let u = buf_set_u64(ctx, 72, gar_parse_i64(v)) in (i + 2) + (u & 0))) :
  gar_cstreq(arg, s + O_f_msd(), 0) == 1 ? (gar_is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_drop(), v, 2) : (let u = buf_set_u64(ctx, 80, gar_parse_i64(v)) in (i + 2) + (u & 0))) :
  (let u = buf_set_u64(ctx, 96, gar_parse_i64(v)) in (i + 2) + (u & 0));

/// Check whether a CLI argument is the --self-test or --selftest flag.
effect(mmap) fn is_selftest_flag(p:int) -> int =
  (buf_u64(p, 0) == 8371459898096168237 &&
   (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 115 &&
   (buf_byte(p, 10) & 255) == 116 && (buf_byte(p, 11) & 255) == 0) ||
  (buf_u64(p, 0) == 7310580710873705773 &&
   (buf_byte(p, 8) & 255) == 115 && (buf_byte(p, 9) & 255) == 116 &&
   (buf_byte(p, 10) & 255) == 0) ? 1 : 0;

/// Write the selftest OK status banner into the output buffer.
effect(mmap) fn put_st_ok(b:int) -> int =
  let u = (buf_set_u64(b,0,4705774880235148103)+buf_set_u64(b,8,6000294739445109599)+
           buf_set_u64(b,16,7142800626052775252)+buf_set_u64(b,24,2321110223888278888)+
           buf_set_u64(b,32,2867790137090406)) & 0 in
  39 + (u & 0);

/// Run built-in GS arena self-test checks.
effect(write, exit_group, fs_ro, fs_rw, proc, mmap) fn run_arena_selftest(ctx:int, arg:int) -> int =
  let b = buf_u64(ctx, 128) + 4096 in
  let sc = buf_u64(ctx, 128) + 8192 in
  let l1 = cat_i64(b, 0, 2026, sc) in
  let c1 = (l1 == 4 && gar_parse_i64(b) == 2026) ? 1 : 0 in
  let c2 = gar_is_uint_s(b, 0) == 1 ? 1 : 0 in
  let u3 = buf_set_byte(b, 2, 97) in
  let c3 = gar_is_uint_s(b + (u3 & 0), 0) == 0 ? 1 : 0 in
  let al = gar_cstrlen(arg, 0) in
  let c4 = (al == 10 || al == 11) ? 1 : 0 in
  let c5 = gar_cstreq(arg, arg, 0) == 1 ? 1 : 0 in
  let u6 = buf_set_u64(b, 0, 12852) in
  let c6 = gar_parse_i64(b + (u6 & 0)) == 42 ? 1 : 0 in
  let pass = c1 + c2 + c3 + c4 + c5 + c6 in
  pass == 6 ? (let n = put_st_ok(b) in let w = gar_wr_all(1, b, n) in sys_exit(w & 0)) : sys_exit(1);

/// Parse one CLI argument token step into arena options.
fn gar_parse_args_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = buf_u64(ctx, 0) in
  let arg = cli_argv_ptr(i) in
  is_selftest_flag(arg) == 1 ? run_arena_selftest(ctx, arg) :
  (gar_cstreq(arg, s + gar_O_f_help(), 0) == 1 || gar_cstreq(arg, s + gar_O_f_h(), 0) == 1) ?
    (let w = w28_arena_emit_c(1, s + gar_O_usage()) in sys_exit(w & 0)) :
  gar_cstreq(arg, s + O_f_rec(), 0) == 1 ?
    (let u = buf_set_u64(ctx, 32, 1) in (i + 1) + (u & 0)) :
  gar_cstreq(arg, s + O_f_chk(), 0) == 1 ?
    (let u = buf_set_u64(ctx, 40, 1) in (i + 1) + (u & 0)) :
  gar_cstreq(arg, s + O_f_asd(), 0) == 1 ?
    (let u = buf_set_u64(ctx, 88, 1) in (i + 1) + (u & 0)) :
  is_direct_only_flag(arg) == 1 ?
    (let u = buf_set_u64(ctx, 368, 1) in (i + 1) + (u & 0)) :
  parse_arg_kv(ctx, arg, i, ac);
/// Parse all CLI arguments for gs_arena.
fn parse_args(ctx:int, i0:int, ac:int) -> int =
  ac <= i0 ? 0 : iterate(gar_parse_args_step, ac - i0, i0, ctx, ac);

/// Append an evolution metrics record to the arena evolution log.
effect(read, write, fork, execve, wait4, getpid, mmap) fn record_evo(ctx:int, rep_path:int) -> int =
  let s = buf_u64(ctx, 0) in
  let ed = buf_u64(ctx, 336) in
  let et = buf_u64(ctx, 344) in
  let es = buf_u64(ctx, 352) in
  let mk = sys_mkdirat(0 - 100, ed, 493) in
  let cp = copy_file(rep_path, et, buf_u64(ctx, 112) + (mk & 0), 524288) in
  let sh = buf_u64(ctx, 256) in
  let sr = gar_sha256_file(ctx + (cp & 0), et, sh) in
  let sb = buf_u64(ctx, 128) + 12288 in
  let l1 = gar_cat_c(sb, 0, sh) in
  let l2 = gar_cat_c(sb, l1, s + O_p_sum_sep()) in
  gar_write_file(es, sb, l2 + (sr & 0));

/// Derive the repository root path from argv[0], falling back to "." if scripts/gs is missing.
effect(fs_ro) fn gar_derive_root(dst:int, argv0:int, s:int, chk:int) -> int =
  let sl1 = gar_rfind_slash(argv0, gar_cstrlen(argv0, 0) - 1) in
  let l0 = sl1 < 0 ? gar_cat_c(dst, 0, s + gar_O_dot()) :
    let sl2 = gar_rfind_slash(argv0, sl1 - 1) in
    sl2 < 0 ? gar_cat_c(dst, 0, s + gar_O_dot()) :
    let sl3 = gar_rfind_slash(argv0, sl2 - 1) in
    sl3 < 0 ? gar_cat_c(dst, 0, s + gar_O_dot()) :
    (sl3 == 0 ? gar_cat_c(dst, 0, s + gar_O_slash()) : gar_cat_n(dst, 0, argv0, sl3)) in
  let p = build_path2(chk, dst + (l0 & 0), s + O_gs_rel(), s + gar_O_nl() + 1) in
  gar_file_exists(chk + (p & 0)) == 1 ? l0 : gar_cat_c(dst, 0, s + gar_O_dot());

/// Dispatch arena execution in report or selftest mode.
effect(read, write, fork, execve, wait4, getpid, mmap) fn gar_run_main(ctx:int) -> int =
  let s = buf_u64(ctx, 0) in
  let wd = buf_u64(ctx, 104) in
  let mk = sys_mkdirat(0 - 100, wd, 493) in
  let rp = buf_u64(ctx, 128) + 16384 in
  let rpl = gar_cat_c(rp, 0, wd) in
  let rpl2 = gar_cat_c(rp, rpl, s + O_rep_name()) in
  let chk = buf_u64(ctx, 40) in
  let cand = buf_u64(ctx, 64) in
  let outf = buf_u64(ctx, 24) in
  let sc = buf_u64(ctx, 128) + 8192 in
  chk == 1 ? (
    cand != 0 ? (
      let r = check_regression(ctx + ((mk + rpl2) & 0), cand) in
      let rm = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((r + rm) & 0))
    ) : (
      let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
      let co = outf != 0 ? copy_file(rp, outf, buf_u64(ctx, 112), 524288) : 0 in
      let cr = check_regression(ctx + ((ra + co) & 0), rp) in
      let u1 = sys_unlinkat(0 - 100, rp, 0) in
      let u2 = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((cr + u1 + u2) & 0))
    )
  ) : (
    let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
    let co = outf != 0 ? copy_file(rp, outf, buf_u64(ctx, 112) + (ra & 0), 524288) : (ra & 0) in
    let re = buf_u64(ctx, 32) == 1 ? record_evo(ctx + ((ra + co) & 0), rp) : ((ra + co) & 0) in
    let u1 = sys_unlinkat(0 - 100, rp + (re & 0), 0) in
    let u2 = sys_unlinkat(0 - 100, wd + (u1 & 0), 512) in
    let ev = (ra + co + re + u1 + u2) & 0 in
    let tot = buf_u64(ctx + ev, 160) in
    let dp = buf_u64(ctx + ev, 168) in
    let ap = buf_u64(ctx + ev, 176) in
    let dm = buf_u64(ctx + ev, 184) in
    let ss = buf_u64(ctx + ev, 192) in
    let dms = buf_u64(ctx + ev, 200) in
    let ams = buf_u64(ctx + ev, 208) in
    let bs = buf_u64(ctx + ev, 216) in
    (tot == 0 || dp != tot || ap != tot || dm != tot) ? (
      let w = w28_arena_emit_c(2, s + O_p_ar_fail()) + gar_emit_i64(2, tot, sc) +
              w28_arena_emit_c(2, s + O_p_dp_eq()) + gar_emit_i64(2, dp, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, tot, sc) +
              w28_arena_emit_c(2, s + O_p_ap_eq()) + gar_emit_i64(2, ap, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, tot, sc) +
              w28_arena_emit_c(2, s + O_p_dm_eq()) + gar_emit_i64(2, dm, sc) + w28_arena_emit_c(2, s + gar_O_slash()) + gar_emit_i64(2, tot, sc) + emit_nl(2, s) in
      sys_exit(1 + ((w + re + u1 + u2) & 0))
    ) : (
      let w = w28_arena_emit_c(1, s + O_p_ar_ok()) + gar_emit_i64(1, tot, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, tot, sc) +
              w28_arena_emit_c(1, s + O_p_dp_eq()) + gar_emit_i64(1, dp, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, tot, sc) +
              w28_arena_emit_c(1, s + O_p_ap_eq()) + gar_emit_i64(1, ap, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, tot, sc) +
              w28_arena_emit_c(1, s + O_p_dm_eq()) + gar_emit_i64(1, dm, sc) + w28_arena_emit_c(1, s + gar_O_slash()) + gar_emit_i64(1, tot, sc) +
              w28_arena_emit_c(1, s + O_p_sc_eq()) + gar_emit_i64(1, ss, sc) +
              w28_arena_emit_c(1, s + O_p_dms_eq()) + gar_emit_i64(1, dms, sc) +
              w28_arena_emit_c(1, s + O_p_ams_eq()) + gar_emit_i64(1, ams, sc) +
              w28_arena_emit_c(1, s + O_p_ebs_eq()) + gar_emit_i64(1, bs, sc) +
              w28_arena_emit_c(1, s + O_p_ar_tail()) in
      sys_exit(0 + ((w + re + u1 + u2) & 0))
    )
  );

/// Initialize default repository and report file paths in the arena context.
effect(fork, execve, wait4, getpid, fs_ro, fs_rw, mmap) fn init_ctx_paths(ctx:int, s:int, paths:int) -> int =
  let root = paths in
  let tf = paths + 512 in
  let bf = paths + 1024 in
  let bs = paths + 1536 in
  let gs_p = paths + 2048 in
  let sh_p = paths + 2560 in
  let ed = paths + 3072 in
  let et = paths + 3584 in
  let es = paths + 4096 in
  let wd = paths + 4608 in
  let tdir = paths + 5120 in
  let dr = gar_derive_root(root, cli_argv_ptr(0), s, gs_p) in
  let p1 = build_path2(tf, root + (dr & 0), s + O_tasks_rel(), s + gar_O_nl() + 1) in
  let p2 = build_path2(bf, root, s + O_base_rel(), s + gar_O_nl() + 1) in
  let p3 = build_path2(bs, root, s + O_sums_rel(), s + gar_O_nl() + 1) in
  let p4 = build_path2(gs_p, root, s + O_gs_rel(), s + gar_O_nl() + 1) in
  let has_sh_gs = gar_file_exists(gs_p + (p4 & 0)) in
  let tmp_rel = buf_u64(ctx, 128) + 256 in
  let rl = has_sh_gs == 1 ? 0 : gar_s_seed_rel(tmp_rel) in
  let gs_dir = has_sh_gs == 1 ? 0 : (build_path2(gs_p, root, tmp_rel + (rl & 0), s + gar_O_nl() + 1) & 0) + 1 in
  let p5 = build_path2(sh_p, root, s + gar_O_sha_rel(), s + gar_O_nl() + 1) in
  let p6 = build_path2(ed, root, s + O_evo_dir_rel(), s + gar_O_nl() + 1) in
  let p7 = build_path2(et, ed, s + gar_O_slash(), s + O_evo_tsv_name()) in
  let p8 = build_path2(es, ed, s + gar_O_slash(), s + O_sums_rel() + 19) in
  let wdl1 = gar_cat_c(wd, 0, s + gar_O_tmp_pfx()) in
  let wdl2 = cat_i64(wd, wdl1, sys_getpid(), ctx + 16384) in
  buf_set_u64(ctx, 8, root) + buf_set_u64(ctx, 16, tf) + buf_set_u64(ctx, 48, bf) + buf_set_u64(ctx, 56, bs) +
  buf_set_u64(ctx, 104, wd) + buf_set_u64(ctx, 320, gs_p) + buf_set_u64(ctx, 328, sh_p) +
  buf_set_u64(ctx, 336, ed) + buf_set_u64(ctx, 344, et) + buf_set_u64(ctx, 352, es) + buf_set_u64(ctx, 360, tdir) + buf_set_u64(ctx, 424, gs_dir) +
  ((p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + wdl2) & 0);

/// Initialize arena scratch and output buffer pointers in the context.
fn init_ctx_bufs(ctx:int, mem:int, s:int) -> int =
  let e1 = buf_set_u64(mem + 3457024, 0, s + O_path_env()) + buf_set_u64(mem + 3457024, 8, 0) + buf_set_u64(mem + 3457536, 0, 0) in
  buf_set_u64(ctx, 0, s) + buf_set_u64(ctx, 24, 0) + buf_set_u64(ctx, 32, 0) + buf_set_u64(ctx, 40, 0) +
  buf_set_u64(ctx, 64, 0) + buf_set_u64(ctx, 72, 0) + buf_set_u64(ctx, 80, 0) + buf_set_u64(ctx, 88, 0) + buf_set_u64(ctx, 96, 0) +
  buf_set_u64(ctx, 112, mem + 32768) + buf_set_u64(ctx, 120, mem + 1081344) + buf_set_u64(ctx, 128, mem + 2129920) +
  buf_set_u64(ctx, 136, mem + 3440640) + buf_set_u64(ctx, 144, mem + 3457024) + buf_set_u64(ctx, 152, mem + 3457536) +
  buf_set_u64(ctx, 240, mem + 3457600) + buf_set_u64(ctx, 248, mem + 3457632) +
  buf_set_u64(ctx, 256, mem + 3457664) + buf_set_u64(ctx, 264, mem + 3457800) +
  buf_set_u64(ctx, 272, mem + 2392064) + buf_set_u64(ctx, 288, mem + 2654208) +
  buf_set_u64(ctx, 296, mem + 2916352) + buf_set_u64(ctx, 304, mem + 3178496) +
  buf_set_u64(ctx, 384, mem + 3458048) + buf_set_u64(ctx, 368, 0) + buf_set_u64(ctx, 408, mem + 3500000) + buf_set_u64(ctx, 416, 0) + (e1 & 0);

/// GS arena CLI entrypoint initializing context buffers and running arena report or selftest.
effect(openat, read, write, close, unlinkat, mkdirat, fstat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group) fn main(argc_in:int) -> int =
  let mem = sys_mmap_rw(4194304) in
  let ctx = mem in
  let s = mem + 512 in
  let is = gar_init_strs(s) in
  let u1 = init_ctx_bufs(ctx + (is & 0), mem, s) in
  let u2 = init_ctx_paths(ctx + (u1 & 0), s, s + 2624) in
  let pa = parse_args(ctx + (u2 & 0), 1, cli_argc()) in
  gar_run_main(ctx + (pa & 0));
