import "std/slice.gs"

// Pure-GS zero-libc CLI replacement for tools/gs-arena/gs-arena.sh
// Compiled with: selfhost-pure-gs/bin/gs_driver_p3.elf --det-compile tools/gs-arena/gs_arena.gs tools/gs-arena/gs_arena.elf --cli --no-isolate --regions 0 --scalars 0

fn ub(p:int, i:int) -> int = buf_byte(p, i) & 255;
fn wb(p:int, i:int, v:int) -> int =
  let rc = buf_set_byte(p, i, v & 255) in (rc >= 0) ? p : p;

fn O_sh_path() -> int = 0;
fn L_sh_path() -> int = 7;
fn O_path_env() -> int = 8;
fn L_path_env() -> int = 65;
fn O_gs_rel() -> int = 80;
fn L_gs_rel() -> int = 11;
fn O_sha_rel() -> int = 96;
fn L_sha_rel() -> int = 35;
fn O_tasks_rel() -> int = 136;
fn L_tasks_rel() -> int = 35;
fn O_base_rel() -> int = 176;
fn L_base_rel() -> int = 35;
fn O_sums_rel() -> int = 216;
fn L_sums_rel() -> int = 42;
fn O_evo_dir_rel() -> int = 264;
fn L_evo_dir_rel() -> int = 18;
fn O_evo_tsv_name() -> int = 288;
fn L_evo_tsv_name() -> int = 16;
fn O_usage() -> int = 312;
fn L_usage() -> int = 264;
fn O_hdr_tsv() -> int = 584;
fn L_hdr_tsv() -> int = 132;
fn O_f_tasks() -> int = 720;
fn L_f_tasks() -> int = 7;
fn O_f_out() -> int = 728;
fn L_f_out() -> int = 5;
fn O_f_rec() -> int = 736;
fn L_f_rec() -> int = 18;
fn O_f_chk() -> int = 760;
fn L_f_chk() -> int = 18;
fn O_f_base() -> int = 784;
fn L_f_base() -> int = 10;
fn O_f_sums() -> int = 800;
fn L_f_sums() -> int = 15;
fn O_f_cand() -> int = 816;
fn L_f_cand() -> int = 11;
fn O_f_mbp() -> int = 832;
fn L_f_mbp() -> int = 15;
fn O_f_msd() -> int = 848;
fn L_f_msd() -> int = 16;
fn O_f_asd() -> int = 872;
fn L_f_asd() -> int = 17;
fn O_f_lim() -> int = 896;
fn L_f_lim() -> int = 7;
fn O_f_help() -> int = 904;
fn L_f_help() -> int = 6;
fn O_f_h() -> int = 912;
fn L_f_h() -> int = 2;
fn O_c_build() -> int = 920;
fn L_c_build() -> int = 5;
fn O_c_autofix() -> int = 928;
fn L_c_autofix() -> int = 7;
fn O_c_json() -> int = 936;
fn L_c_json() -> int = 6;
fn O_c_regions() -> int = 944;
fn L_c_regions() -> int = 9;
fn O_c_scalars() -> int = 960;
fn L_c_scalars() -> int = 9;
fn O_c_sres() -> int = 976;
fn L_c_sres() -> int = 15;
fn O_c_0() -> int = 992;
fn L_c_0() -> int = 1;
fn O_c_2() -> int = 1000;
fn L_c_2() -> int = 1;
fn O_ok_true() -> int = 1008;
fn L_ok_true() -> int = 9;
fn O_uptime() -> int = 1024;
fn L_uptime() -> int = 12;
fn O_tmp_pfx() -> int = 1040;
fn L_tmp_pfx() -> int = 14;
fn O_sfx_gs() -> int = 1056;
fn L_sfx_gs() -> int = 3;
fn O_sfx_del() -> int = 1064;
fn L_sfx_del() -> int = 11;
fn O_sfx_ajs() -> int = 1080;
fn L_sfx_ajs() -> int = 13;
fn O_sfx_ags() -> int = 1096;
fn L_sfx_ags() -> int = 11;
fn O_sfx_ael() -> int = 1112;
fn L_sfx_ael() -> int = 12;
fn O_rep_name() -> int = 1128;
fn L_rep_name() -> int = 17;
fn O_bdet_name() -> int = 1152;
fn L_bdet_name() -> int = 13;
fn O_cdet_name() -> int = 1168;
fn L_cdet_name() -> int = 13;
fn O_p_unk() -> int = 1184;
fn L_p_unk() -> int = 26;
fn O_p_inv_pct() -> int = 1216;
fn L_p_inv_pct() -> int = 47;
fn O_p_inv_drop() -> int = 1264;
fn L_p_inv_drop() -> int = 48;
fn O_p_miss_tasks() -> int = 1320;
fn L_p_miss_tasks() -> int = 28;
fn O_p_miss_src() -> int = 1352;
fn L_p_miss_src() -> int = 29;
fn O_p_miss_base() -> int = 1384;
fn L_p_miss_base() -> int = 54;
fn O_p_miss_sums() -> int = 1440;
fn L_p_miss_sums() -> int = 59;
fn O_p_emp_sums() -> int = 1504;
fn L_p_emp_sums() -> int = 57;
fn O_p_bad_sums() -> int = 1568;
fn L_p_bad_sums() -> int = 66;
fn O_p_act() -> int = 1640;
fn L_p_act() -> int = 8;
fn O_p_miss_cand() -> int = 1656;
fn L_p_miss_cand() -> int = 55;
fn O_p_cnt_mm() -> int = 1712;
fn L_p_cnt_mm() -> int = 62;
fn O_p_base_eq() -> int = 1776;
fn L_p_base_eq() -> int = 10;
fn O_p_pass_loss() -> int = 1792;
fn L_p_pass_loss() -> int = 54;
fn O_p_autofix_eq() -> int = 1848;
fn L_p_autofix_eq() -> int = 9;
fn O_p_json_eq() -> int = 1864;
fn L_p_json_eq() -> int = 6;
fn O_p_det_loss() -> int = 1872;
fn L_p_det_loss() -> int = 57;
fn O_p_sha_drift() -> int = 1936;
fn L_p_sha_drift() -> int = 52;
fn O_p_bytes_gr() -> int = 1992;
fn L_p_bytes_gr() -> int = 59;
fn O_p_lim_eq() -> int = 2056;
fn L_p_lim_eq() -> int = 7;
fn O_p_delta_eq() -> int = 2064;
fn L_p_delta_eq() -> int = 7;
fn O_p_score_dr() -> int = 2072;
fn L_p_score_dr() -> int = 53;
fn O_p_floor_eq() -> int = 2128;
fn L_p_floor_eq() -> int = 7;
fn O_p_reg_ok() -> int = 2136;
fn L_p_reg_ok() -> int = 31;
fn O_p_dm_eq() -> int = 2168;
fn L_p_dm_eq() -> int = 11;
fn O_p_sc_eq() -> int = 2184;
fn L_p_sc_eq() -> int = 7;
fn O_p_bsc_eq() -> int = 2192;
fn L_p_bsc_eq() -> int = 12;
fn O_p_scd_eq() -> int = 2208;
fn L_p_scd_eq() -> int = 13;
fn O_p_eb_eq() -> int = 2224;
fn L_p_eb_eq() -> int = 11;
fn O_p_bb_eq() -> int = 2240;
fn L_p_bb_eq() -> int = 12;
fn O_p_bd_eq() -> int = 2256;
fn L_p_bd_eq() -> int = 13;
fn O_p_sm_eq() -> int = 2272;
fn L_p_sm_eq() -> int = 11;
fn O_p_reg_tail() -> int = 2288;
fn L_p_reg_tail() -> int = 44;
fn O_p_ar_ok() -> int = 2336;
fn L_p_ar_ok() -> int = 20;
fn O_p_ar_fail() -> int = 2360;
fn L_p_ar_fail() -> int = 20;
fn O_p_dp_eq() -> int = 2384;
fn L_p_dp_eq() -> int = 13;
fn O_p_ap_eq() -> int = 2400;
fn L_p_ap_eq() -> int = 14;
fn O_p_dms_eq() -> int = 2416;
fn L_p_dms_eq() -> int = 11;
fn O_p_ams_eq() -> int = 2432;
fn L_p_ams_eq() -> int = 12;
fn O_p_ebs_eq() -> int = 2448;
fn L_p_ebs_eq() -> int = 15;
fn O_p_ar_tail() -> int = 2464;
fn L_p_ar_tail() -> int = 25;
fn O_p_sum_sep() -> int = 2496;
fn L_p_sum_sep() -> int = 19;
fn O_p_miss_arg() -> int = 2520;
fn L_p_miss_arg() -> int = 28;
fn O_dot() -> int = 2552;
fn L_dot() -> int = 1;
fn O_slash() -> int = 2560;
fn L_slash() -> int = 1;
fn O_nl() -> int = 2568;
fn L_nl() -> int = 1;

fn init_s_0(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 0, 29400045130965551) in
  let w1 = bslice_put_u64_le_ret(d, 8, 8319607826889851216) in
  let w2 = bslice_put_u64_le_ret(d, 16, 3417213296966381426) in
  let w3 = bslice_put_u64_le_ret(d, 24, 8319607814643868275) in
  let w4 = bslice_put_u64_le_ret(d, 32, 3417213296966381426) in
  let w5 = bslice_put_u64_le_ret(d, 40, 8247064188349737314) in
  let w6 = bslice_put_u64_le_ret(d, 48, 8444032072231842607) in
  let w7 = bslice_put_u64_le_ret(d, 56, 3403153867329729139) in
  let w8 = bslice_put_u64_le_ret(d, 64, 7593683849707086451) in
  let w9 = wb(d, 72, 110) in
  let w10 = wb(d, 73, 0) in
  let w11 = bslice_put_u64_le_ret(d, 80, 8319398009853145903) in
  let w12 = wb(d, 88, 47) in
  let w13 = wb(d, 89, 103) in
  let w14 = wb(d, 90, 115) in
  wb(d, 91, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_1(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 96, 8317981825891136303) in
  let w1 = bslice_put_u64_le_ret(d, 104, 7434710102129519988) in
  let w2 = bslice_put_u64_le_ret(d, 112, 8315667388223860595) in
  let w3 = bslice_put_u64_le_ret(d, 120, 3329907464985932639) in
  let w4 = wb(d, 128, 101) in
  let w5 = wb(d, 129, 108) in
  let w6 = wb(d, 130, 102) in
  let w7 = wb(d, 131, 0) in
  let w8 = bslice_put_u64_le_ret(d, 136, 7020382170403660335) in
  let w9 = bslice_put_u64_le_ret(d, 144, 7954877983925431154) in
  let w10 = bslice_put_u64_le_ret(d, 152, 7954890078518733172) in
  let w11 = bslice_put_u64_le_ret(d, 160, 3347137091366825825) in
  let w12 = wb(d, 168, 116) in
  let w13 = wb(d, 169, 115) in
  let w14 = wb(d, 170, 118) in
  wb(d, 171, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_2(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 176, 7598827579867817263) in
  let w1 = bslice_put_u64_le_ret(d, 184, 8245933023748386415) in
  let w2 = bslice_put_u64_le_ret(d, 192, 7020660411048358772) in
  let w3 = bslice_put_u64_le_ret(d, 200, 3347427302624554029) in
  let w4 = wb(d, 208, 116) in
  let w5 = wb(d, 209, 115) in
  let w6 = wb(d, 210, 118) in
  let w7 = wb(d, 211, 0) in
  let w8 = bslice_put_u64_le_ret(d, 216, 7598827579867817263) in
  let w9 = bslice_put_u64_le_ret(d, 224, 8245933023748386415) in
  let w10 = bslice_put_u64_le_ret(d, 232, 7020660411048358772) in
  let w11 = bslice_put_u64_le_ret(d, 240, 3347427302624554029) in
  let w12 = bslice_put_u64_le_ret(d, 248, 6148317518395164755) in
  let w13 = wb(d, 256, 77) in
  let w14 = wb(d, 257, 83) in
  wb(d, 258, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_3(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 264, 7598827579867817263) in
  let w1 = bslice_put_u64_le_ret(d, 272, 8245933023748386415) in
  let w2 = wb(d, 280, 116) in
  let w3 = wb(d, 281, 115) in
  let w4 = wb(d, 282, 0) in
  let w5 = bslice_put_u64_le_ret(d, 288, 7020035815650980449) in
  let w6 = bslice_put_u64_le_ret(d, 296, 8535293461668259188) in
  let w7 = wb(d, 304, 0) in
  let w8 = bslice_put_u64_le_ret(d, 312, 7431003592361866069) in
  let w9 = bslice_put_u64_le_ret(d, 320, 3342073780475342195) in
  let w10 = bslice_put_u64_le_ret(d, 328, 7022287391803074675) in
  let w11 = bslice_put_u64_le_ret(d, 336, 8314054188693941107) in
  let w12 = bslice_put_u64_le_ret(d, 344, 6718937932325876587) in
  let w13 = bslice_put_u64_le_ret(d, 352, 2338623226871896864) in
  let w14 = bslice_put_u64_le_ret(d, 360, 3347426245995754044) in
  bslice_put_u64_le_ret(d, 368, 3268241539439424372) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_4(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 376, 3270865052112351789) in
  let w1 = bslice_put_u64_le_ret(d, 384, 8028075858443859557) in
  let w2 = bslice_put_u64_le_ret(d, 392, 7596496344292810094) in
  let w3 = bslice_put_u64_le_ret(d, 400, 6718928898604951917) in
  let w4 = bslice_put_u64_le_ret(d, 408, 2314885530818453514) in
  let w5 = bslice_put_u64_le_ret(d, 416, 7020660411048227687) in
  let w6 = bslice_put_u64_le_ret(d, 424, 7521905474479354670) in
  let w7 = bslice_put_u64_le_ret(d, 432, 8243669183987671909) in
  let w8 = bslice_put_u64_le_ret(d, 440, 6566369681495782245) in
  let w9 = bslice_put_u64_le_ret(d, 448, 7596558217696652589) in
  let w10 = bslice_put_u64_le_ret(d, 456, 4500911820665546094) in
  let w11 = bslice_put_u64_le_ret(d, 464, 8314034333276643421) in
  let w12 = bslice_put_u64_le_ret(d, 472, 8463158038426643557) in
  let w13 = bslice_put_u64_le_ret(d, 480, 7308332183131812717) in
  let w14 = bslice_put_u64_le_ret(d, 488, 7017502317198990654) in
  bslice_put_u64_le_ret(d, 496, 2334399943506748526) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_5(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 504, 6566350779562816572) in
  let w1 = bslice_put_u64_le_ret(d, 512, 8746603421360794925) in
  let w2 = bslice_put_u64_le_ret(d, 520, 2338603439962154356) in
  let w3 = bslice_put_u64_le_ret(d, 528, 3255358300220190268) in
  let w4 = bslice_put_u64_le_ret(d, 536, 8245918789073920365) in
  let w5 = bslice_put_u64_le_ret(d, 544, 4332586465493265765) in
  let w6 = bslice_put_u64_le_ret(d, 552, 7002302865039244910) in
  let w7 = bslice_put_u64_le_ret(d, 560, 7018986658371431532) in
  let w8 = bslice_put_u64_le_ret(d, 568, 746881096417961005) in
  let w9 = wb(d, 576, 0) in
  let w10 = bslice_put_u64_le_ret(d, 584, 7593470771910501481) in
  let w11 = bslice_put_u64_le_ret(d, 592, 8386658464824625518) in
  let w12 = bslice_put_u64_le_ret(d, 600, 7162256579378111589) in
  let w13 = bslice_put_u64_le_ret(d, 608, 8458051970868404084) in
  let w14 = bslice_put_u64_le_ret(d, 616, 8027489831580233588) in
  bslice_put_u64_le_ret(d, 624, 8386658473162836340) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_6(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 632, 8031173095138750303) in
  let w1 = bslice_put_u64_le_ret(d, 640, 7208410804670458214) in
  let w2 = bslice_put_u64_le_ret(d, 648, 7521983764434482277) in
  let w3 = bslice_put_u64_le_ret(d, 656, 6878231818263946249) in
  let w4 = bslice_put_u64_le_ret(d, 664, 8458051966406523234) in
  let w5 = bslice_put_u64_le_ret(d, 672, 8746658397075959668) in
  let w6 = bslice_put_u64_le_ret(d, 680, 8031173095139272052) in
  let w7 = bslice_put_u64_le_ret(d, 688, 7957705967292410214) in
  let w8 = bslice_put_u64_le_ret(d, 696, 3630297617925893983) in
  let w9 = bslice_put_u64_le_ret(d, 704, 7166081543257929269) in
  let w10 = wb(d, 712, 111) in
  let w11 = wb(d, 713, 114) in
  let w12 = wb(d, 714, 101) in
  let w13 = wb(d, 715, 10) in
  let w14 = wb(d, 716, 0) in
  bslice_put_u64_le_ret(d, 720, 32487765622140205) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_7(d:int) -> int =
  let w0 = wb(d, 728, 45) in
  let w1 = wb(d, 729, 45) in
  let w2 = wb(d, 730, 111) in
  let w3 = wb(d, 731, 117) in
  let w4 = wb(d, 732, 116) in
  let w5 = wb(d, 733, 0) in
  let w6 = bslice_put_u64_le_ret(d, 736, 7237970023832235309) in
  let w7 = bslice_put_u64_le_ret(d, 744, 7598827579867817261) in
  let w8 = wb(d, 752, 111) in
  let w9 = wb(d, 753, 110) in
  let w10 = wb(d, 754, 0) in
  let w11 = bslice_put_u64_le_ret(d, 760, 3272818841408974125) in
  let w12 = bslice_put_u64_le_ret(d, 768, 7598543875852428658) in
  let w13 = wb(d, 776, 111) in
  let w14 = wb(d, 777, 110) in
  wb(d, 778, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_8(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 784, 7596558217696652589) in
  let w1 = wb(d, 792, 110) in
  let w2 = wb(d, 793, 101) in
  let w3 = wb(d, 794, 0) in
  let w4 = bslice_put_u64_le_ret(d, 800, 7596558217696652589) in
  let w5 = bslice_put_u64_le_ret(d, 808, 32489973532681582) in
  let w6 = bslice_put_u64_le_ret(d, 816, 7235424701590482221) in
  let w7 = wb(d, 824, 97) in
  let w8 = wb(d, 825, 116) in
  let w9 = wb(d, 826, 101) in
  let w10 = wb(d, 827, 0) in
  let w11 = bslice_put_u64_le_ret(d, 832, 8746603421360794925) in
  let w12 = bslice_put_u64_le_ret(d, 840, 32760430748460404) in
  let w13 = bslice_put_u64_le_ret(d, 848, 7166121427130461485) in
  let w14 = bslice_put_u64_le_ret(d, 856, 8101820029246730863) in
  wb(d, 864, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_9(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 872, 3276209765400784173) in
  let w1 = bslice_put_u64_le_ret(d, 880, 7379555239006922867) in
  let w2 = wb(d, 888, 116) in
  let w3 = wb(d, 889, 0) in
  let w4 = bslice_put_u64_le_ret(d, 896, 32767015939484973) in
  let w5 = wb(d, 904, 45) in
  let w6 = wb(d, 905, 45) in
  let w7 = wb(d, 906, 104) in
  let w8 = wb(d, 907, 101) in
  let w9 = wb(d, 908, 108) in
  let w10 = wb(d, 909, 112) in
  let w11 = wb(d, 910, 0) in
  let w12 = wb(d, 912, 45) in
  let w13 = wb(d, 913, 104) in
  let w14 = wb(d, 914, 0) in
  wb(d, 920, 98) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_10(d:int) -> int =
  let w0 = wb(d, 921, 117) in
  let w1 = wb(d, 922, 105) in
  let w2 = wb(d, 923, 108) in
  let w3 = wb(d, 924, 100) in
  let w4 = wb(d, 925, 0) in
  let w5 = bslice_put_u64_le_ret(d, 928, 33892885882762593) in
  let w6 = wb(d, 936, 45) in
  let w7 = wb(d, 937, 45) in
  let w8 = wb(d, 938, 106) in
  let w9 = wb(d, 939, 115) in
  let w10 = wb(d, 940, 111) in
  let w11 = wb(d, 941, 110) in
  let w12 = wb(d, 942, 0) in
  let w13 = bslice_put_u64_le_ret(d, 944, 7957694959391485229) in
  let w14 = wb(d, 952, 115) in
  wb(d, 953, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_11(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 960, 8241987958600838445) in
  let w1 = wb(d, 968, 115) in
  let w2 = wb(d, 969, 0) in
  let w3 = bslice_put_u64_le_ret(d, 976, 8241987958600838445) in
  let w4 = bslice_put_u64_le_ret(d, 984, 32770349001437741) in
  let w5 = wb(d, 992, 48) in
  let w6 = wb(d, 993, 0) in
  let w7 = wb(d, 1000, 50) in
  let w8 = wb(d, 1001, 0) in
  let w9 = bslice_put_u64_le_ret(d, 1008, 8462954442816974626) in
  let w10 = wb(d, 1016, 101) in
  let w11 = wb(d, 1017, 0) in
  let w12 = bslice_put_u64_le_ret(d, 1024, 8103435208641114159) in
  let w13 = wb(d, 1032, 116) in
  let w14 = wb(d, 1033, 105) in
  wb(d, 1034, 109) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_12(d:int) -> int =
  let w0 = wb(d, 1035, 101) in
  let w1 = wb(d, 1036, 0) in
  let w2 = bslice_put_u64_le_ret(d, 1040, 3275074807475827759) in
  let w3 = wb(d, 1048, 97) in
  let w4 = wb(d, 1049, 114) in
  let w5 = wb(d, 1050, 101) in
  let w6 = wb(d, 1051, 110) in
  let w7 = wb(d, 1052, 97) in
  let w8 = wb(d, 1053, 45) in
  let w9 = wb(d, 1054, 0) in
  let w10 = wb(d, 1056, 46) in
  let w11 = wb(d, 1057, 103) in
  let w12 = wb(d, 1058, 115) in
  let w13 = wb(d, 1059, 0) in
  let w14 = bslice_put_u64_le_ret(d, 1064, 3347409710405477422) in
  wb(d, 1072, 101) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_13(d:int) -> int =
  let w0 = wb(d, 1073, 108) in
  let w1 = wb(d, 1074, 102) in
  let w2 = wb(d, 1075, 0) in
  let w3 = bslice_put_u64_le_ret(d, 1080, 8676578785987223854) in
  let w4 = wb(d, 1088, 46) in
  let w5 = wb(d, 1089, 106) in
  let w6 = wb(d, 1090, 115) in
  let w7 = wb(d, 1091, 111) in
  let w8 = wb(d, 1092, 110) in
  let w9 = wb(d, 1093, 0) in
  let w10 = bslice_put_u64_le_ret(d, 1096, 8676578785987223854) in
  let w11 = wb(d, 1104, 46) in
  let w12 = wb(d, 1105, 103) in
  let w13 = wb(d, 1106, 115) in
  let w14 = wb(d, 1107, 0) in
  bslice_put_u64_le_ret(d, 1112, 8676578785987223854) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_14(d:int) -> int =
  let w0 = wb(d, 1120, 46) in
  let w1 = wb(d, 1121, 101) in
  let w2 = wb(d, 1122, 108) in
  let w3 = wb(d, 1123, 102) in
  let w4 = wb(d, 1124, 0) in
  let w5 = bslice_put_u64_le_ret(d, 1128, 8241412969887588655) in
  let w6 = bslice_put_u64_le_ret(d, 1136, 8319325489331138661) in
  let w7 = wb(d, 1144, 118) in
  let w8 = wb(d, 1145, 0) in
  let w9 = bslice_put_u64_le_ret(d, 1152, 7306069384833884719) in
  let w10 = wb(d, 1160, 116) in
  let w11 = wb(d, 1161, 46) in
  let w12 = wb(d, 1162, 116) in
  let w13 = wb(d, 1163, 115) in
  let w14 = wb(d, 1164, 118) in
  wb(d, 1165, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_15(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 1168, 7306069380455031599) in
  let w1 = wb(d, 1176, 116) in
  let w2 = wb(d, 1177, 46) in
  let w3 = wb(d, 1178, 116) in
  let w4 = wb(d, 1179, 115) in
  let w5 = wb(d, 1180, 118) in
  let w6 = wb(d, 1181, 0) in
  let w7 = bslice_put_u64_le_ret(d, 1184, 4705774880235148103) in
  let w8 = bslice_put_u64_le_ret(d, 1192, 7959303428465837629) in
  let w9 = bslice_put_u64_le_ret(d, 1200, 8241973721119551083) in
  let w10 = wb(d, 1208, 103) in
  let w11 = wb(d, 1209, 61) in
  let w12 = wb(d, 1210, 0) in
  let w13 = bslice_put_u64_le_ret(d, 1216, 4705774880235148103) in
  let w14 = bslice_put_u64_le_ret(d, 1224, 6004218947900363359) in
  bslice_put_u64_le_ret(d, 1232, 5496996590114459465) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_16(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 1240, 7235433442201987360) in
  let w1 = bslice_put_u64_le_ret(d, 1248, 8392847542762696031) in
  let w2 = bslice_put_u64_le_ret(d, 1256, 17297944015237989) in
  let w3 = bslice_put_u64_le_ret(d, 1264, 4705774880235148103) in
  let w4 = bslice_put_u64_le_ret(d, 1272, 6004218947900363359) in
  let w5 = bslice_put_u64_le_ret(d, 1280, 5496996590114459465) in
  let w6 = bslice_put_u64_le_ret(d, 1288, 7235433442201987360) in
  let w7 = bslice_put_u64_le_ret(d, 1296, 8026385814783094111) in
  let w8 = bslice_put_u64_le_ret(d, 1304, 4427160970806125938) in
  let w9 = wb(d, 1312, 0) in
  let w10 = bslice_put_u64_le_ret(d, 1320, 4705774880235148103) in
  let w11 = bslice_put_u64_le_ret(d, 1328, 7596763658462512701) in
  let w12 = bslice_put_u64_le_ret(d, 1336, 7022342616816120691) in
  let w13 = wb(d, 1344, 115) in
  let w14 = wb(d, 1345, 107) in
  wb(d, 1346, 115) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_17(d:int) -> int =
  let w0 = wb(d, 1347, 61) in
  let w1 = wb(d, 1348, 0) in
  let w2 = bslice_put_u64_le_ret(d, 1352, 4705774880235148103) in
  let w3 = bslice_put_u64_le_ret(d, 1360, 7596763658462512701) in
  let w4 = bslice_put_u64_le_ret(d, 1368, 8030867458370401139) in
  let w5 = wb(d, 1376, 117) in
  let w6 = wb(d, 1377, 114) in
  let w7 = wb(d, 1378, 99) in
  let w8 = wb(d, 1379, 101) in
  let w9 = wb(d, 1380, 61) in
  let w10 = wb(d, 1381, 0) in
  let w11 = bslice_put_u64_le_ret(d, 1384, 4705774880235148103) in
  let w12 = bslice_put_u64_le_ret(d, 1392, 6004218947900363359) in
  let w13 = bslice_put_u64_le_ret(d, 1400, 5496996590114459465) in
  let w14 = bslice_put_u64_le_ret(d, 1408, 4426598025097736736) in
  bslice_put_u64_le_ret(d, 1416, 6874584755391916397) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_18(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 1424, 7308895159548338530) in
  let w1 = wb(d, 1432, 32) in
  let w2 = wb(d, 1433, 112) in
  let w3 = wb(d, 1434, 97) in
  let w4 = wb(d, 1435, 116) in
  let w5 = wb(d, 1436, 104) in
  let w6 = wb(d, 1437, 61) in
  let w7 = wb(d, 1438, 0) in
  let w8 = bslice_put_u64_le_ret(d, 1440, 4705774880235148103) in
  let w9 = bslice_put_u64_le_ret(d, 1448, 6004218947900363359) in
  let w10 = bslice_put_u64_le_ret(d, 1456, 5496996590114459465) in
  let w11 = bslice_put_u64_le_ret(d, 1464, 4426598025097736736) in
  let w12 = bslice_put_u64_le_ret(d, 1472, 6874584755391916397) in
  let w13 = bslice_put_u64_le_ret(d, 1480, 7308895159548338530) in
  let w14 = bslice_put_u64_le_ret(d, 1488, 7021147499200344927) in
  wb(d, 1496, 116) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_19(d:int) -> int =
  let w0 = wb(d, 1497, 104) in
  let w1 = wb(d, 1498, 61) in
  let w2 = wb(d, 1499, 0) in
  let w3 = bslice_put_u64_le_ret(d, 1504, 4705774880235148103) in
  let w4 = bslice_put_u64_le_ret(d, 1512, 6004218947900363359) in
  let w5 = bslice_put_u64_le_ret(d, 1520, 5496996590114459465) in
  let w6 = bslice_put_u64_le_ret(d, 1528, 4426598025097736736) in
  let w7 = bslice_put_u64_le_ret(d, 1536, 7017276144645860709) in
  let w8 = bslice_put_u64_le_ret(d, 1544, 8313474962038744435) in
  let w9 = bslice_put_u64_le_ret(d, 1552, 7526748011451608437) in
  let w10 = wb(d, 1560, 61) in
  let w11 = wb(d, 1561, 0) in
  let w12 = bslice_put_u64_le_ret(d, 1568, 4705774880235148103) in
  let w13 = bslice_put_u64_le_ret(d, 1576, 6004218947900363359) in
  let w14 = bslice_put_u64_le_ret(d, 1584, 5496996590114459465) in
  bslice_put_u64_le_ret(d, 1592, 4426598025097736736) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_20(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 1600, 7308895159548338530) in
  let w1 = bslice_put_u64_le_ret(d, 1608, 6860729572844401503) in
  let w2 = bslice_put_u64_le_ret(d, 1616, 7521983764435790189) in
  let w3 = bslice_put_u64_le_ret(d, 1624, 7310577382458942752) in
  let w4 = wb(d, 1632, 100) in
  let w5 = wb(d, 1633, 61) in
  let w6 = wb(d, 1634, 0) in
  let w7 = bslice_put_u64_le_ret(d, 1640, 4426019690890092832) in
  let w8 = wb(d, 1648, 0) in
  let w9 = bslice_put_u64_le_ret(d, 1656, 4705774880235148103) in
  let w10 = bslice_put_u64_le_ret(d, 1664, 6004218947900363359) in
  let w11 = bslice_put_u64_le_ret(d, 1672, 5496996590114459465) in
  let w12 = bslice_put_u64_le_ret(d, 1680, 4426598025097736736) in
  let w13 = bslice_put_u64_le_ret(d, 1688, 6874584755391916397) in
  let w14 = bslice_put_u64_le_ret(d, 1696, 8386094384959873379) in
  bslice_put_u64_le_ret(d, 1704, 17284822639583333) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_21(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 1712, 4705774880235148103) in
  let w1 = bslice_put_u64_le_ret(d, 1720, 6004218947900363359) in
  let w2 = bslice_put_u64_le_ret(d, 1728, 5496996590114459465) in
  let w3 = bslice_put_u64_le_ret(d, 1736, 4426598025097736736) in
  let w4 = bslice_put_u64_le_ret(d, 1744, 8462091486328217972) in
  let w5 = bslice_put_u64_le_ret(d, 1752, 7020394290784203886) in
  let w6 = bslice_put_u64_le_ret(d, 1760, 7236828729604334452) in
  let w7 = wb(d, 1768, 105) in
  let w8 = wb(d, 1769, 100) in
  let w9 = wb(d, 1770, 97) in
  let w10 = wb(d, 1771, 116) in
  let w11 = wb(d, 1772, 101) in
  let w12 = wb(d, 1773, 61) in
  let w13 = wb(d, 1774, 0) in
  let w14 = bslice_put_u64_le_ret(d, 1776, 7956009399709950496) in
  wb(d, 1784, 101) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_22(d:int) -> int =
  let w0 = wb(d, 1785, 61) in
  let w1 = wb(d, 1786, 0) in
  let w2 = bslice_put_u64_le_ret(d, 1792, 4705774880235148103) in
  let w3 = bslice_put_u64_le_ret(d, 1800, 6004218947900363359) in
  let w4 = bslice_put_u64_le_ret(d, 1808, 5496996590114459465) in
  let w5 = bslice_put_u64_le_ret(d, 1816, 4426598025097736736) in
  let w6 = bslice_put_u64_le_ret(d, 1824, 8314049942229574004) in
  let w7 = bslice_put_u64_le_ret(d, 1832, 7214893542675341171) in
  let w8 = wb(d, 1840, 105) in
  let w9 = wb(d, 1841, 114) in
  let w10 = wb(d, 1842, 101) in
  let w11 = wb(d, 1843, 99) in
  let w12 = wb(d, 1844, 116) in
  let w13 = wb(d, 1845, 61) in
  let w14 = wb(d, 1846, 0) in
  bslice_put_u64_le_ret(d, 1848, 8676578785987223840) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_23(d:int) -> int =
  let w0 = wb(d, 1856, 61) in
  let w1 = wb(d, 1857, 0) in
  let w2 = wb(d, 1864, 32) in
  let w3 = wb(d, 1865, 106) in
  let w4 = wb(d, 1866, 115) in
  let w5 = wb(d, 1867, 111) in
  let w6 = wb(d, 1868, 110) in
  let w7 = wb(d, 1869, 61) in
  let w8 = wb(d, 1870, 0) in
  let w9 = bslice_put_u64_le_ret(d, 1872, 4705774880235148103) in
  let w10 = bslice_put_u64_le_ret(d, 1880, 6004218947900363359) in
  let w11 = bslice_put_u64_le_ret(d, 1888, 5496996590114459465) in
  let w12 = bslice_put_u64_le_ret(d, 1896, 4426598025097736736) in
  let w13 = bslice_put_u64_le_ret(d, 1904, 7166460029434094948) in
  let w14 = bslice_put_u64_le_ret(d, 1912, 7142835948637413224) in
  bslice_put_u64_le_ret(d, 1920, 7310575179021971041) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_24(d:int) -> int =
  let w0 = wb(d, 1928, 61) in
  let w1 = wb(d, 1929, 0) in
  let w2 = bslice_put_u64_le_ret(d, 1936, 4705774880235148103) in
  let w3 = bslice_put_u64_le_ret(d, 1944, 6004218947900363359) in
  let w4 = bslice_put_u64_le_ret(d, 1952, 5496996590114459465) in
  let w5 = bslice_put_u64_le_ret(d, 1960, 4426598025097736736) in
  let w6 = bslice_put_u64_le_ret(d, 1968, 7379555239845783667) in
  let w7 = bslice_put_u64_le_ret(d, 1976, 7235424701590478964) in
  let w8 = wb(d, 1984, 97) in
  let w9 = wb(d, 1985, 116) in
  let w10 = wb(d, 1986, 101) in
  let w11 = wb(d, 1987, 61) in
  let w12 = wb(d, 1988, 0) in
  let w13 = bslice_put_u64_le_ret(d, 1992, 4705774880235148103) in
  let w14 = bslice_put_u64_le_ret(d, 2000, 6004218947900363359) in
  bslice_put_u64_le_ret(d, 2008, 5496996590114459465) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_25(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 2016, 4426598025097736736) in
  let w1 = bslice_put_u64_le_ret(d, 2024, 7310601558543461477) in
  let w2 = bslice_put_u64_le_ret(d, 2032, 7526772197787393907) in
  let w3 = bslice_put_u64_le_ret(d, 2040, 7017849999419597600) in
  let w4 = wb(d, 2048, 116) in
  let w5 = wb(d, 2049, 101) in
  let w6 = wb(d, 2050, 61) in
  let w7 = wb(d, 2051, 0) in
  let w8 = bslice_put_u64_le_ret(d, 2056, 17297969735363616) in
  let w9 = bslice_put_u64_le_ret(d, 2064, 17277126242034720) in
  let w10 = bslice_put_u64_le_ret(d, 2072, 4705774880235148103) in
  let w11 = bslice_put_u64_le_ret(d, 2080, 6004218947900363359) in
  let w12 = bslice_put_u64_le_ret(d, 2088, 5496996590114459465) in
  let w13 = bslice_put_u64_le_ret(d, 2096, 4426598025097736736) in
  let w14 = bslice_put_u64_le_ret(d, 2104, 8242818107311088499) in
  bslice_put_u64_le_ret(d, 2112, 7594316236207452271) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_26(d:int) -> int =
  let w0 = wb(d, 2120, 100) in
  let w1 = wb(d, 2121, 97) in
  let w2 = wb(d, 2122, 116) in
  let w3 = wb(d, 2123, 101) in
  let w4 = wb(d, 2124, 61) in
  let w5 = wb(d, 2125, 0) in
  let w6 = bslice_put_u64_le_ret(d, 2128, 17295796515661344) in
  let w7 = bslice_put_u64_le_ret(d, 2136, 4705774880235148103) in
  let w8 = bslice_put_u64_le_ret(d, 2144, 6004218947900363359) in
  let w9 = bslice_put_u64_le_ret(d, 2152, 6004214541096734537) in
  let w10 = bslice_put_u64_le_ret(d, 2160, 17296878913811488) in
  let w11 = bslice_put_u64_le_ret(d, 2168, 8386104237882696736) in
  let w12 = wb(d, 2176, 99) in
  let w13 = wb(d, 2177, 104) in
  let w14 = wb(d, 2178, 61) in
  wb(d, 2179, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_27(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 2184, 17281515748815648) in
  let w1 = bslice_put_u64_le_ret(d, 2192, 7166176321408688672) in
  let w2 = wb(d, 2200, 111) in
  let w3 = wb(d, 2201, 114) in
  let w4 = wb(d, 2202, 101) in
  let w5 = wb(d, 2203, 61) in
  let w6 = wb(d, 2204, 0) in
  let w7 = bslice_put_u64_le_ret(d, 2208, 7232611068749771552) in
  let w8 = wb(d, 2216, 101) in
  let w9 = wb(d, 2217, 108) in
  let w10 = wb(d, 2218, 116) in
  let w11 = wb(d, 2219, 97) in
  let w12 = wb(d, 2220, 61) in
  let w13 = wb(d, 2221, 0) in
  let w14 = bslice_put_u64_le_ret(d, 2224, 8392847542461424928) in
  wb(d, 2232, 101) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_28(d:int) -> int =
  let w0 = wb(d, 2233, 115) in
  let w1 = wb(d, 2234, 61) in
  let w2 = wb(d, 2235, 0) in
  let w3 = bslice_put_u64_le_ret(d, 2240, 8746658315639022112) in
  let w4 = wb(d, 2248, 116) in
  let w5 = wb(d, 2249, 101) in
  let w6 = wb(d, 2250, 115) in
  let w7 = wb(d, 2251, 61) in
  let w8 = wb(d, 2252, 0) in
  let w9 = bslice_put_u64_le_ret(d, 2256, 7232626406163309088) in
  let w10 = wb(d, 2264, 101) in
  let w11 = wb(d, 2265, 108) in
  let w12 = wb(d, 2266, 116) in
  let w13 = wb(d, 2267, 97) in
  let w14 = wb(d, 2268, 61) in
  wb(d, 2269, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_29(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 2272, 8386104237564130080) in
  let w1 = wb(d, 2280, 99) in
  let w2 = wb(d, 2281, 104) in
  let w3 = wb(d, 2282, 61) in
  let w4 = wb(d, 2283, 0) in
  let w5 = bslice_put_u64_le_ret(d, 2288, 7956009399709950496) in
  let w6 = bslice_put_u64_le_ret(d, 2296, 3906083645759381349) in
  let w7 = bslice_put_u64_le_ret(d, 2304, 8030592660757237565) in
  let w8 = bslice_put_u64_le_ret(d, 2312, 2319702780134648927) in
  let w9 = bslice_put_u64_le_ret(d, 2320, 7237124482378392954) in
  let w10 = wb(d, 2328, 101) in
  let w11 = wb(d, 2329, 61) in
  let w12 = wb(d, 2330, 49) in
  let w13 = wb(d, 2331, 10) in
  let w14 = wb(d, 2332, 0) in
  bslice_put_u64_le_ret(d, 2336, 4705774880235148103) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_30(d:int) -> int =
  let w0 = bslice_put_u64_le_ret(d, 2344, 7022273261228609597) in
  let w1 = wb(d, 2352, 115) in
  let w2 = wb(d, 2353, 107) in
  let w3 = wb(d, 2354, 115) in
  let w4 = wb(d, 2355, 61) in
  let w5 = wb(d, 2356, 0) in
  let w6 = bslice_put_u64_le_ret(d, 2360, 4705774880235148103) in
  let w7 = bslice_put_u64_le_ret(d, 2368, 7022273230996063805) in
  let w8 = wb(d, 2376, 115) in
  let w9 = wb(d, 2377, 107) in
  let w10 = wb(d, 2378, 115) in
  let w11 = wb(d, 2379, 61) in
  let w12 = wb(d, 2380, 0) in
  let w13 = bslice_put_u64_le_ret(d, 2384, 6878231818263946272) in
  let w14 = wb(d, 2392, 112) in
  wb(d, 2393, 97) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_31(d:int) -> int =
  let w0 = wb(d, 2394, 115) in
  let w1 = wb(d, 2395, 115) in
  let w2 = wb(d, 2396, 61) in
  let w3 = wb(d, 2397, 0) in
  let w4 = bslice_put_u64_le_ret(d, 2400, 8676578785987223840) in
  let w5 = wb(d, 2408, 95) in
  let w6 = wb(d, 2409, 112) in
  let w7 = wb(d, 2410, 97) in
  let w8 = wb(d, 2411, 115) in
  let w9 = wb(d, 2412, 115) in
  let w10 = wb(d, 2413, 61) in
  let w11 = wb(d, 2414, 0) in
  let w12 = bslice_put_u64_le_ret(d, 2416, 6878231818263946272) in
  let w13 = wb(d, 2424, 109) in
  let w14 = wb(d, 2425, 115) in
  wb(d, 2426, 61) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_32(d:int) -> int =
  let w0 = wb(d, 2427, 0) in
  let w1 = bslice_put_u64_le_ret(d, 2432, 8676578785987223840) in
  let w2 = wb(d, 2440, 95) in
  let w3 = wb(d, 2441, 109) in
  let w4 = wb(d, 2442, 115) in
  let w5 = wb(d, 2443, 61) in
  let w6 = wb(d, 2444, 0) in
  let w7 = bslice_put_u64_le_ret(d, 2448, 8392847542461424928) in
  let w8 = bslice_put_u64_le_ret(d, 2456, 17290324793586533) in
  let w9 = bslice_put_u64_le_ret(d, 2464, 7596551603732445728) in
  let w10 = bslice_put_u64_le_ret(d, 2472, 8243128971655209826) in
  let w11 = bslice_put_u64_le_ret(d, 2480, 3548103563478458223) in
  let w12 = wb(d, 2488, 10) in
  let w13 = wb(d, 2489, 0) in
  let w14 = bslice_put_u64_le_ret(d, 2496, 3270016186437410848) in
  bslice_put_u64_le_ret(d, 2504, 8371756796300517740) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_33(d:int) -> int =
  let w0 = wb(d, 2512, 115) in
  let w1 = wb(d, 2513, 118) in
  let w2 = wb(d, 2514, 10) in
  let w3 = wb(d, 2515, 0) in
  let w4 = bslice_put_u64_le_ret(d, 2520, 4705774880235148103) in
  let w5 = bslice_put_u64_le_ret(d, 2528, 7596763658462512701) in
  let w6 = bslice_put_u64_le_ret(d, 2536, 7022905566769542003) in
  let w7 = wb(d, 2544, 108) in
  let w8 = wb(d, 2545, 117) in
  let w9 = wb(d, 2546, 101) in
  let w10 = wb(d, 2547, 61) in
  let w11 = wb(d, 2548, 0) in
  let w12 = wb(d, 2552, 46) in
  let w13 = wb(d, 2553, 0) in
  let w14 = wb(d, 2560, 47) in
  wb(d, 2561, 0) + ((w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7 + w8 + w9 + w10 + w11 + w12 + w13 + w14) & 0);
fn init_s_34(d:int) -> int =
  let w0 = wb(d, 2568, 10) in
  wb(d, 2569, 0) + ((w0) & 0);
fn init_strs(d:int) -> int =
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

fn cstrlen_step(st:int, i:int, p:int) -> int =
  st >= 0 ? st : (ub(p, i) == 0 ? i : (0 - 1));
fn cstrlen(p:int, i:int) -> int =
  let r = iterate(cstrlen_step, 4096, 0 - 1, p) in r < 0 ? 4096 : r;

fn cstreq_step(st:int, i:int, a:int, b:int) -> int =
  st >= 0 ? st :
  let ca = ub(a, i) in
  let cb = ub(b, i) in
  ca != cb ? 0 : (ca == 0 ? 1 : (0 - 1));
fn cstreq(a:int, b:int, i:int) -> int =
  let r = iterate(cstreq_step, 4096, 0 - 1, a, b) in r < 0 ? 0 : r;

fn cpy_step(st:int, i:int, dst:int, src:int, n:int) -> int =
  i >= n ? st : (let w = wb(dst, i, ub(src, i)) in st + (w & 0));
fn cpy(dst:int, src:int, n:int, i:int) -> int =
  n <= 0 ? 0 : iterate(cpy_step, n, n, dst, src, n);

fn cpy0_step(st:int, i:int, dst:int, src:int) -> int =
  st >= 0 ? st :
  let c = ub(src, i) in
  let w = wb(dst, i, c) in
  c == 0 ? (i + (w & 0)) : ((0 - 1) + (w & 0));
fn cpy0(dst:int, src:int, i:int) -> int =
  let r = iterate(cpy0_step, 4096, 0 - 1, dst, src) in r < 0 ? 4096 : r;

fn cat_c(dst:int, pos:int, src:int) -> int =
  pos + cpy0(dst + pos, src, 0);
fn cat_n(dst:int, pos:int, src:int, n:int) -> int =
  let w = cpy(dst + pos, src, n, 0) in
  let z = wb(dst + pos, w, 0) in
  (pos + w) + (z & 0);

effect(read, write)
fn wr_all_step(got:int, i:int, fd:int, buf:int, n:int) -> int =
  got >= n ? got :
  let w = sys_write(fd, buf + got, n - got) in
  w <= 0 ? n : (got + w);
fn wr_all(fd:int, buf:int, n:int) -> int =
  n <= 0 ? 0 : iterate(wr_all_step, 64, 0, fd, buf, n);
effect(mmap, fs_ro, fs_rw) fn emit_c(fd:int, p:int) -> int = wr_all(fd, p, cstrlen(p, 0));

effect(fs_ro)
fn rd_all_step(got:int, i:int, fd:int, buf:int, cap:int) -> int =
  (got < 0 || got >= cap) ? got :
  let n = sys_read(fd, buf + got, cap - got) in
  n <= 0 ? (0 - 1 - got) : (got + n);
fn rd_all(fd:int, buf:int, cap:int, got0:int) -> int =
  let r = iterate(rd_all_step, 512, got0, fd, buf, cap) in
  r < 0 ? (0 - 1 - r) : r;

effect(fs_ro)
fn read_file(path:int, buf:int, cap:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let n = rd_all(fd, buf, cap, 0) in
  let c = sys_close(fd + (n & 0)) in
  n + (c & 0);

effect(fs_ro, fs_rw)
fn write_file(path:int, buf:int, n:int) -> int =
  let fd = sys_openat(0 - 100, path, 577, 420) in
  fd < 0 ? (0 - 1) :
  let w = wr_all(fd, buf, n) in
  let c = sys_close(fd + (w & 0)) in
  w + (c & 0);

effect(fs_ro)
fn file_exists(path:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? 0 : (let c = sys_close(fd) in 1 + (c & 0));

effect(fs_ro, mmap)
fn file_size(path:int, st:int) -> int =
  let fd = sys_openat(0 - 100, path, 0, 0) in
  fd < 0 ? (0 - 1) :
  let r = sys_fstat(fd, st) in
  let sz = r == 0 ? bslice_get_u64_le(st, 48) : (0 - 1) in
  let c = sys_close(fd + (sz & 0)) in
  sz + (c & 0);

fn is_uint_step(st:int, i:int, p:int) -> int =
  st >= 0 ? st :
  let c = ub(p, i) in
  c == 0 ? (i > 0 ? 1 : 0) :
  ((c >= 48 && c <= 57) ? (0 - 1) : 0);
fn is_uint_s(p:int, i:int) -> int =
  let r = iterate(is_uint_step, 64, 0 - 1, p) in r < 0 ? 0 : r;

fn parse_i64_step(acc:int, i:int, p:int) -> int =
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
fn parse_i64_go(p:int, i0:int, acc:int) -> int =
  let n = cstrlen(p, 0) in
  iterate(parse_i64_step, n > i0 ? (n - i0) : 0, 0, p + i0);
fn parse_i64(p:int) -> int =
  ub(p, 0) == 45 ? (0 - parse_i64_go(p, 1, 0)) : parse_i64_go(p, 0, 0);

fn parse_sl_step(acc:int, i:int, p:int, end:int) -> int =
  i >= end ? acc :
  let c = ub(p, i) in
  (c >= 48 && c <= 57) ? (acc * 10 + (c - 48)) : acc;
fn parse_i64_slice(p:int, i0:int, end:int, acc:int) -> int =
  end <= i0 ? 0 : iterate(parse_sl_step, end - i0, 0, p + i0, end - i0);
fn parse_signed_slice(p:int, i:int, end:int) -> int =
  i >= end ? 0 :
  (ub(p, i) == 45 ? (0 - parse_i64_slice(p, i + 1, end, 0)) : parse_i64_slice(p, i, end, 0));

fn fmt_rev_step(st:int, i:int, buf:int) -> int =
  let v = st >> 8 in
  let n = st & 255 in
  (i > 0 && v == 0) ? st :
  let q = v / 10 in
  let r = v - q * 10 in
  let w = wb(buf, n, 48 + r) in
  ((q << 8) | (n + 1)) + (w & 0);
fn fmt_copy_step(pos:int, i:int, dst:int, rev:int, n:int) -> int =
  let w = wb(dst, pos, ub(rev, n - 1 - i)) in
  pos + 1 + (w & 0);
fn cat_i64(dst:int, pos:int, v:int, scratch:int) -> int =
  v < 0 ? (
    let w = wb(dst, pos, 45) in
    let st = iterate(fmt_rev_step, 24, ((0 - v) << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos + 1 + (w & 0), dst, scratch, n)
  ) : (
    let st = iterate(fmt_rev_step, 24, (v << 8), scratch) in
    let n = st & 255 in
    iterate(fmt_copy_step, n, pos, dst, scratch, n)
  );
effect(fs_rw, fs_ro, mmap)
fn emit_i64(fd:int, v:int, scratch:int) -> int =
  let n = cat_i64(scratch, 0, v, scratch + 64) in
  wr_all(fd, scratch, n);

fn find_ch_step(st:int, i:int, p:int, ch:int) -> int =
  st >= 0 ? st : (ub(p, i) == ch ? i : (0 - 1));
fn find_ch(p:int, i0:int, end:int, ch:int) -> int =
  end <= i0 ? end :
  let r = iterate(find_ch_step, end - i0, 0 - 1, p + i0, ch) in
  r < 0 ? end : (i0 + r);

fn rfind_sl_step(st:int, i:int, p:int, n:int) -> int =
  st >= 0 ? st : (ub(p, n - 1 - i) == 47 ? (n - 1 - i) : (0 - 1));
fn rfind_slash(p:int, i0:int) -> int =
  i0 < 0 ? (0 - 1) : iterate(rfind_sl_step, i0 + 1, 0 - 1, p, i0 + 1);

fn match_at_step(ok:int, i:int, hay:int, ndl:int, nlen:int) -> int =
  (ok == 0 || i >= nlen) ? ok : (ub(hay, i) == ub(ndl, i) ? 1 : 0);
fn match_at(hay:int, pos:int, ndl:int, nlen:int, i:int) -> int =
  nlen <= 0 ? 1 : iterate(match_at_step, nlen, 1, hay + pos, ndl, nlen);

fn find_sub_step(st:int, pos:int, hay:int, ndl:int, nlen:int) -> int =
  st != 0 ? st : match_at(hay, pos, ndl, nlen, 0);
fn find_sub(hay:int, hlen:int, ndl:int, nlen:int, pos:int) -> int =
  hlen < nlen ? 0 : iterate(find_sub_step, hlen - nlen + 1, 0, hay, ndl, nlen);

// Inlined arena_score_kernel.gs
fn arena_score(exp_v:int, got_v:int, dms:int, ams:int, ebytes:int) -> int =
  exp_v != got_v ? 0 :
  let lat_b = ams <= dms ? 100 : (ams <= (dms * 2) ? 50 : 0) in
  let sz_b = ebytes <= 8192 ? 50 : 0 in
  1000 + lat_b + sz_b;

// Inlined ops_policy_oracle_gs.elf (mode 0 = bytes, mode 1 = score)
fn bytes_ok(cb:int, bb:int, pct:int) -> int =
  cb <= bb + (bb * pct) / 100 ? 1 : 0;
fn score_ok(cs:int, bs:int, drop:int) -> int =
  cs >= bs - drop ? 1 : 0;

// /proc/uptime -> monotonic centiseconds * 10 = ms
effect(fs_ro, fs_rw, mmap)
fn now_ms(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let b = bslice_get_u64_le(ctx, 112) in
  let fd = sys_openat(0 - 100, s + O_uptime(), 0, 0) in
  fd < 0 ? 0 :
  let n = rd_all(fd, b, 128, 0) in
  let c = sys_close(fd + (n & 0)) in
  let dot = find_ch(b, 0, n, 46) in
  let sec = parse_i64_slice(b, 0, dot, 0) in
  let cs = (dot + 2 < n) ? ((ub(b, dot + 1) - 48) * 10 + (ub(b, dot + 2) - 48)) : 0 in
  (sec * 1000 + cs * 10) + (c & 0);

// run_proc(ctx, argv, envp, in_b, in_len, merge_err)
// captures stdout (and stderr if merge_err==1) into ctx->out_buf (1MB cap)
effect(fork, execve, wait4, getpid, fs_ro, read, write, mmap)
fn run_proc(ctx:int, argv:int, envp:int, in_b:int, in_len:int, merge_err:int) -> int =
  let pfd = bslice_get_u64_le(ctx, 240) in
  let wstat = bslice_get_u64_le(ctx, 248) in
  let out_b = bslice_get_u64_le(ctx, 120) in
  let argv0 = bslice_get_u64_le(argv, 0) in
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
    let n = rd_all(pr + (c3 & 0), out_b, 1048576, 0) in
    let c0 = sys_close(pr + (n & 0)) in
    let wp = sys_wait4(pid + (c0 & 0), wstat, 0, 0) in
    let raw = bslice_get_u32_le(wstat + (wp & 0), 0) in
    let rc = (raw & 127) != 0 ? (128 + (raw & 127)) : ((raw >> 8) & 255) in
    let u = bslice_put_u64_le_ret(ctx, 224, n) + bslice_put_u64_le_ret(ctx, 232, rc) in
    rc + (u & 0)
  );

// Run gs_sha256.elf on file path, writes 64-byte hex digest + NUL into dst
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn sha256_file(ctx:int, path:int, dst:int) -> int =
  let argv = bslice_get_u64_le(ctx, 136) in
  let env_e = bslice_get_u64_le(ctx, 152) in
  let out_b = bslice_get_u64_le(ctx, 120) in
  let u = bslice_put_u64_le_ret(argv, 0, bslice_get_u64_le(ctx, 328)) + bslice_put_u64_le_ret(argv, 8, path) + bslice_put_u64_le_ret(argv, 16, 0) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, 0, 0, 0) in
  let n = bslice_get_u64_le(ctx, 224) in
  rc != 0 || n < 64 ? (0 - 1) :
  (let c = cpy(dst, out_b, 64, 0) in
   let z = wb(dst, 64, 0) in
   64 + ((c + z) & 0));

effect(fs_ro, fs_rw)
fn copy_file(src:int, dst:int, buf:int, cap:int) -> int =
  let n = read_file(src, buf, cap) in
  n < 0 ? (0 - 1) : write_file(dst, buf, n);

effect(mmap, fs_ro, fs_rw) fn skip_tab_step(st:int, k:int, b:int, end:int) -> int =
  st >= end ? end : find_ch(b, st, end, 9) + 1;
fn skip_tabs(b:int, i:int, end:int, rem:int) -> int =
  rem <= 0 ? i :
  let p = rem == 1 ? i : iterate(skip_tab_step, rem - 1, i, b, end) in
  find_ch(b, p, end, 9);

fn make_c12_step(st:int, k:int, in_b:int, in_len:int, out_b:int) -> int =
  let i = st >> 32 in
  let o = st & 4294967295 in
  i >= in_len ? st :
  let nl = find_ch(in_b, i, in_len, 10) in
  let c12_end = skip_tabs(in_b, i, nl, 12) in
  let w = cpy(out_b + o, in_b + i, c12_end - i, 0) in
  let z = wb(out_b + o + w, 0, 10) in
  (((nl + 1) << 32) | (o + w + 1)) + (z & 0);
fn make_c12(in_b:int, in_len:int, out_b:int) -> int =
  let st = iterate(make_c12_step, 2048, 0, in_b, in_len, out_b) in
  st & 4294967295;

// Parse TSV report into ctx stats buffer (0:total 8:dok 16:aok 24:ajok 32:det 40:score 48:bytes)
fn parse_report(b:int, blen:int, stats:int) -> int =
  let z = bslice_put_u64_le_ret(stats, 0, 0) + bslice_put_u64_le_ret(stats, 8, 0) + bslice_put_u64_le_ret(stats, 16, 0) +
          bslice_put_u64_le_ret(stats, 24, 0) + bslice_put_u64_le_ret(stats, 32, 0) + bslice_put_u64_le_ret(stats, 40, 0) + bslice_put_u64_le_ret(stats, 48, 0) in
  let nl = find_ch(b, 0, blen, 10) in
  parse_report_go(b, blen, nl + 1, stats + (z & 0));
fn parse_report_step(i:int, k:int, b:int, blen:int, stats:int) -> int =
  i >= blen ? i :
  let nl = find_ch(b, i, blen, 10) in
  nl <= i ? (nl + 1) :
  let t1 = find_ch(b, i, nl, 9) in
  let t2 = find_ch(b, t1 + 1, nl, 9) in
  let t3 = find_ch(b, t2 + 1, nl, 9) in
  let t4 = find_ch(b, t3 + 1, nl, 9) in
  let t5 = find_ch(b, t4 + 1, nl, 9) in
  let t6 = find_ch(b, t5 + 1, nl, 9) in
  let t7 = find_ch(b, t6 + 1, nl, 9) in
  let t8 = find_ch(b, t7 + 1, nl, 9) in
  let t9 = find_ch(b, t8 + 1, nl, 9) in
  let t10 = find_ch(b, t9 + 1, nl, 9) in
  let t11 = find_ch(b, t10 + 1, nl, 9) in
  let t12 = find_ch(b, t11 + 1, nl, 9) in
  let u = bslice_put_u64_le_ret(stats, 0, bslice_get_u64_le(stats, 0) + 1) +
          bslice_put_u64_le_ret(stats, 8, bslice_get_u64_le(stats, 8) + parse_signed_slice(b, t5 + 1, t6)) +
          bslice_put_u64_le_ret(stats, 16, bslice_get_u64_le(stats, 16) + parse_signed_slice(b, t6 + 1, t7)) +
          bslice_put_u64_le_ret(stats, 24, bslice_get_u64_le(stats, 24) + parse_signed_slice(b, t10 + 1, t11)) +
          bslice_put_u64_le_ret(stats, 32, bslice_get_u64_le(stats, 32) + parse_signed_slice(b, t7 + 1, t8)) +
          bslice_put_u64_le_ret(stats, 40, bslice_get_u64_le(stats, 40) + parse_signed_slice(b, t12 + 1, nl)) +
          bslice_put_u64_le_ret(stats, 48, bslice_get_u64_le(stats, 48) + parse_signed_slice(b, t8 + 1, t9)) in
  (nl + 1) + (u & 0);
fn parse_report_go(b:int, blen:int, i0:int, stats:int) -> int =
  iterate(parse_report_step, 2048, i0, b, blen, stats);

fn fail_2(p1:int, p2:int, rc:int) -> int =
  let a = emit_c(2, p1) in
  let b = emit_c(2, p2) in
  let c = wr_all(2, p1 - (p1 & 0), 0) in
  let d = sys_exit(rc + ((a + b + c) & 0)) in d;

fn emit_nl(fd:int, s:int) -> int = wr_all(fd, s + O_nl(), 1);

fn fail_kv(ctx:int, p1:int, v1:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let a = emit_c(2, p1) in
  let b = emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(1 + ((a + b + c) & 0));

fn fail_kv2(ctx:int, p1:int, v1:int, rc:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let a = emit_c(2, p1) in
  let b = emit_c(2, v1) in
  let c = emit_nl(2, s) in
  sys_exit(rc + ((a + b + c) & 0));

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn check_regression(ctx:int, cand_path:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let bf = bslice_get_u64_le(ctx, 48) in
  let bs = bslice_get_u64_le(ctx, 56) in
  let b_buf = bslice_get_u64_le(ctx, 112) in
  let sh1 = bslice_get_u64_le(ctx, 256) in
  let sh2 = bslice_get_u64_le(ctx, 264) in
  let st = bslice_get_u64_le(ctx, 384) in
  file_exists(bf) == 0 ? fail_kv(ctx, s + O_p_miss_base(), bf) :
  file_exists(bs) == 0 ? fail_kv(ctx, s + O_p_miss_sums(), bs) :
  let sn = read_file(bs, b_buf, 4096) in
  sn <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let sp = find_ch(b_buf, 0, sn, 32) in
  let exp_len = sp in
  exp_len <= 0 ? fail_kv(ctx, s + O_p_emp_sums(), bs) :
  let z1 = cpy(sh1, b_buf, exp_len, 0) in
  let z2 = wb(sh1, exp_len, 0) in
  let sr = sha256_file(ctx + ((z1 + z2) & 0), bf, sh2) in
  (sr < 0 || cstreq(sh1, sh2, 0) == 0) ? (
    let a = emit_c(2, s + O_p_bad_sums()) in
    let b = emit_c(2, sh1) in
    let c = emit_c(2, s + O_p_act()) in
    let d = emit_c(2, sh2) in
    let e = emit_nl(2, s) in
    sys_exit(1 + ((a + b + c + d + e) & 0))
  ) :
  file_exists(cand_path) == 0 ? fail_kv(ctx, s + O_p_miss_cand(), cand_path) :
  check_reg_body(ctx, bf, cand_path, st);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn check_reg_body(ctx:int, bf:int, cf:int, st:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let b_buf = bslice_get_u64_le(ctx, 112) in
  let b_c12 = bslice_get_u64_le(ctx, 288) in
  let c_c12 = bslice_get_u64_le(ctx, 296) in
  let bs_arr = st in
  let cs_arr = st + 64 in
  let c_buf = bslice_get_u64_le(ctx, 120) in
  let bn = read_file(bf, b_buf, 524288) in
  let p1 = parse_report(b_buf, bn, bs_arr) in
  let bc12n = make_c12(b_buf, bn, b_c12) in
  let cn = read_file(cf, c_buf, 524288) in
  let p2 = parse_report(c_buf, cn, cs_arr) in
  let cc12n = make_c12(c_buf, cn, c_c12) in
  let bt = bslice_get_u64_le(bs_arr + (p1 & 0), 0) in
  let bd = bslice_get_u64_le(bs_arr + (p1 & 0), 32) in
  let bsc = bslice_get_u64_le(bs_arr + (p1 & 0), 40) in
  let bb = bslice_get_u64_le(bs_arr + (p1 & 0), 48) in
  let ct = bslice_get_u64_le(cs_arr + (p2 & 0), 0) in
  let cdok = bslice_get_u64_le(cs_arr + (p2 & 0), 8) in
  let caok = bslice_get_u64_le(cs_arr + (p2 & 0), 16) in
  let caj = bslice_get_u64_le(cs_arr + (p2 & 0), 24) in
  let cd = bslice_get_u64_le(cs_arr + (p2 & 0), 32) in
  let csc = bslice_get_u64_le(cs_arr + (p2 & 0), 40) in
  let cb = bslice_get_u64_le(cs_arr + (p2 & 0), 48) in
  let sc = b_buf + 524288 in
  (bt == 0 || ct != bt) ? (
    let w = emit_c(2, s + O_p_cnt_mm()) + emit_i64(2, ct, sc) + emit_c(2, s + O_p_base_eq()) + emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + ((w + p2) & 0))
  ) :
  (cdok != ct || caok != ct || caj != ct) ? (
    let w = emit_c(2, s + O_p_pass_loss()) + emit_i64(2, cdok, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_autofix_eq()) + emit_i64(2, caok, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_json_eq()) + emit_i64(2, caj, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  (cd < bd || cd != ct) ? (
    let w = emit_c(2, s + O_p_det_loss()) + emit_i64(2, cd, sc) + emit_c(2, s + O_slash()) + emit_i64(2, ct, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bd, sc) + emit_c(2, s + O_slash()) + emit_i64(2, bt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  check_reg_sha(ctx, bc12n, cc12n, bs_arr, cs_arr, sc);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn check_reg_sha(ctx:int, bc12n:int, cc12n:int, bs_arr:int, cs_arr:int, sc:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let wd = bslice_get_u64_le(ctx, 104) in
  let b_c12 = bslice_get_u64_le(ctx, 288) in
  let c_c12 = bslice_get_u64_le(ctx, 296) in
  let sh1 = bslice_get_u64_le(ctx, 256) in
  let sh2 = bslice_get_u64_le(ctx, 264) in
  let bp = bslice_get_u64_le(ctx, 128) in
  let cp = bp + 512 in
  let bpl = cat_c(bp, 0, wd) in
  let bpl2 = cat_c(bp, bpl, s + O_bdet_name()) in
  let cpl = cat_c(cp, 0, wd) in
  let cpl2 = cat_c(cp, cpl, s + O_cdet_name()) in
  let w1 = write_file(bp, b_c12, bc12n) in
  let w2 = write_file(cp, c_c12, cc12n) in
  let r1 = sha256_file(ctx + ((w1 + w2 + bpl2 + cpl2) & 0), bp, sh1) in
  let r2 = sha256_file(ctx + (r1 & 0), cp, sh2) in
  let u1 = sys_unlinkat(0 - 100, bp, 0) in
  let u2 = sys_unlinkat(0 - 100, cp, 0) in
  let sha_ok = (r1 >= 0 && r2 >= 0 && cstreq(sh1, sh2, 0) == 1) ? 1 : 0 in
  let allow = bslice_get_u64_le(ctx, 88) in
  (sha_ok == 0 && allow == 0) ? (
    let w = emit_c(2, s + O_p_sha_drift()) + emit_c(2, sh2) + emit_c(2, s + O_p_base_eq()) + emit_c(2, sh1) + emit_nl(2, s) in
    sys_exit(1 + ((w + u1 + u2) & 0))
  ) :
  check_reg_limits(ctx, bs_arr, cs_arr, sha_ok, sc);

fn check_reg_limits(ctx:int, bs_arr:int, cs_arr:int, sha_ok:int, sc:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let bt = bslice_get_u64_le(bs_arr, 0) in
  let bd = bslice_get_u64_le(bs_arr, 32) in
  let bsc = bslice_get_u64_le(bs_arr, 40) in
  let bb = bslice_get_u64_le(bs_arr, 48) in
  let ct = bslice_get_u64_le(cs_arr, 0) in
  let cd = bslice_get_u64_le(cs_arr, 32) in
  let csc = bslice_get_u64_le(cs_arr, 40) in
  let cb = bslice_get_u64_le(cs_arr, 48) in
  let pct = bslice_get_u64_le(ctx, 72) in
  let drop = bslice_get_u64_le(ctx, 80) in
  let blim = bb + (bb * pct) / 100 in
  let bdlt = cb - bb in
  let sflr = bsc - drop in
  let sdlt = csc - bsc in
  bytes_ok(cb, bb, pct) == 0 ? (
    let w = emit_c(2, s + O_p_bytes_gr()) + emit_i64(2, cb, sc) + emit_c(2, s + O_p_lim_eq()) + emit_i64(2, blim, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bb, sc) + emit_c(2, s + O_p_delta_eq()) + emit_i64(2, bdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  score_ok(csc, bsc, drop) == 0 ? (
    let w = emit_c(2, s + O_p_score_dr()) + emit_i64(2, csc, sc) + emit_c(2, s + O_p_floor_eq()) + emit_i64(2, sflr, sc) +
            emit_c(2, s + O_p_base_eq()) + emit_i64(2, bsc, sc) + emit_c(2, s + O_p_delta_eq()) + emit_i64(2, sdlt, sc) + emit_nl(2, s) in
    sys_exit(1 + (w & 0))
  ) :
  let w = emit_c(1, s + O_p_reg_ok()) + emit_i64(1, ct, sc) + emit_c(1, s + O_slash()) + emit_i64(1, bt, sc) +
          emit_c(1, s + O_p_dm_eq()) + emit_i64(1, cd, sc) + emit_c(1, s + O_slash()) + emit_i64(1, bd, sc) +
          emit_c(1, s + O_p_sc_eq()) + emit_i64(1, csc, sc) + emit_c(1, s + O_p_bsc_eq()) + emit_i64(1, bsc, sc) +
          emit_c(1, s + O_p_scd_eq()) + emit_i64(1, sdlt, sc) + emit_c(1, s + O_p_eb_eq()) + emit_i64(1, cb, sc) +
          emit_c(1, s + O_p_bb_eq()) + emit_i64(1, bb, sc) + emit_c(1, s + O_p_bd_eq()) + emit_i64(1, bdlt, sc) +
          emit_c(1, s + O_p_sm_eq()) + emit_i64(1, sha_ok, sc) + emit_c(1, s + O_p_reg_tail()) in
  (w & 0);

// Run compiled 2-scalar i64 zero-libc task ELF under empty env
effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn run_task_elf(ctx:int, elf_path:int, a_val:int, b_val:int) -> int =
  let argv = bslice_get_u64_le(ctx, 136) in
  let env_e = bslice_get_u64_le(ctx, 152) in
  let in_b = bslice_get_u64_le(ctx, 128) + 2048 in
  let out_b = bslice_get_u64_le(ctx, 120) in
  let u = bslice_put_u64_le_ret(in_b, 0, a_val) + bslice_put_u64_le_ret(in_b, 8, b_val) +
          bslice_put_u64_le_ret(argv, 0, elf_path) + bslice_put_u64_le_ret(argv, 8, 0) in
  let rc = run_proc(ctx + (u & 0), argv, env_e, in_b, 16, 0) in
  let n = bslice_get_u64_le(ctx, 224) in
  (rc != 0 || n < 8) ? (0 - 999999999999) : bslice_get_u64_le(out_b, 0);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn run_gs_build(ctx:int, src:int, out_elf:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 136) in
  let env_sh = bslice_get_u64_le(ctx, 144) in
  let u = bslice_put_u64_le_ret(argv, 0, s + O_sh_path()) +
          bslice_put_u64_le_ret(argv, 8, bslice_get_u64_le(ctx, 320)) +
          bslice_put_u64_le_ret(argv, 16, s + O_c_build()) +
          bslice_put_u64_le_ret(argv, 24, src) +
          bslice_put_u64_le_ret(argv, 32, out_elf) +
          bslice_put_u64_le_ret(argv, 40, s + O_c_regions()) +
          bslice_put_u64_le_ret(argv, 48, s + O_c_0()) +
          bslice_put_u64_le_ret(argv, 56, s + O_c_scalars()) +
          bslice_put_u64_le_ret(argv, 64, s + O_c_2()) +
          bslice_put_u64_le_ret(argv, 72, s + O_c_sres()) +
          bslice_put_u64_le_ret(argv, 80, 0) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 1);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn run_gs_autofix(ctx:int, src:int, is_json:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let argv = bslice_get_u64_le(ctx, 136) in
  let env_sh = bslice_get_u64_le(ctx, 144) in
  let u = is_json == 1 ? (
    bslice_put_u64_le_ret(argv, 0, s + O_sh_path()) +
    bslice_put_u64_le_ret(argv, 8, bslice_get_u64_le(ctx, 320)) +
    bslice_put_u64_le_ret(argv, 16, s + O_c_autofix()) +
    bslice_put_u64_le_ret(argv, 24, s + O_c_json()) +
    bslice_put_u64_le_ret(argv, 32, src) +
    bslice_put_u64_le_ret(argv, 40, 0)
  ) : (
    bslice_put_u64_le_ret(argv, 0, s + O_sh_path()) +
    bslice_put_u64_le_ret(argv, 8, bslice_get_u64_le(ctx, 320)) +
    bslice_put_u64_le_ret(argv, 16, s + O_c_autofix()) +
    bslice_put_u64_le_ret(argv, 24, src) +
    bslice_put_u64_le_ret(argv, 32, 0)
  ) in
  run_proc(ctx + (u & 0), argv, env_sh, 0, 0, 0);

fn build_path2(dst:int, p1:int, p2:int, p3:int) -> int =
  let l1 = cat_c(dst, 0, p1) in
  let l2 = cat_c(dst, l1, p2) in
  cat_c(dst, l2, p3);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn run_one_task(ctx:int, id_p:int, dom_p:int, a_val:int, b_val:int, exp_v:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let wd = bslice_get_u64_le(ctx, 104) in
  let tdir = bslice_get_u64_le(ctx, 360) in
  let pb = bslice_get_u64_le(ctx, 128) + 4096 in
  let src = pb in
  let d_elf = pb + 512 in
  let a_src = pb + 1024 in
  let a_elf = pb + 1536 in
  let d_sha = bslice_get_u64_le(ctx, 256) in
  let a_sha = bslice_get_u64_le(ctx, 264) in
  let sl = cat_c(src, 0, tdir) in
  let sl2 = cat_c(src, sl, s + O_slash()) in
  let sl3 = cat_c(src, sl2, id_p) in
  let sl4 = cat_c(src, sl3, s + O_sfx_gs()) in
  file_exists(src + (sl4 & 0)) == 0 ? fail_kv(ctx, s + O_p_miss_src(), src) :
  let dl = cat_c(d_elf, 0, wd) in
  let dl2 = cat_c(d_elf, dl, s + O_slash()) in
  let dl3 = cat_c(d_elf, dl2, id_p) in
  let dl4 = cat_c(d_elf, dl3, s + O_sfx_del()) in
  let al = cat_c(a_src, 0, wd) in
  let al2 = cat_c(a_src, al, s + O_slash()) in
  let al3 = cat_c(a_src, al2, id_p) in
  let al4 = cat_c(a_src, al3, s + O_sfx_ags()) in
  let ael = cat_c(a_elf, 0, wd) in
  let ael2 = cat_c(a_elf, ael, s + O_slash()) in
  let ael3 = cat_c(a_elf, ael2, id_p) in
  let ael4 = cat_c(a_elf, ael3, s + O_sfx_ael()) in
  let t0 = now_ms(ctx + ((dl4 + al4 + ael4) & 0)) in
  let br = run_gs_build(ctx, src, d_elf) in
  let d_ms = now_ms(ctx + (br & 0)) - t0 in
  let d_bytes = file_size(d_elf, bslice_get_u64_le(ctx, 384)) in
  let ds_r = sha256_file(ctx + (d_bytes & 0), d_elf, d_sha) in
  let d_got = run_task_elf(ctx + (ds_r & 0), d_elf, a_val, b_val) in
  let d_ok = d_got == exp_v ? 1 : 0 in
  let t1 = now_ms(ctx + (d_ok & 0)) in
  let jr = run_gs_autofix(ctx, src, 1) in
  let a_jok = (jr == 0 && find_sub(bslice_get_u64_le(ctx, 120), bslice_get_u64_le(ctx, 224), s + O_ok_true(), L_ok_true(), 0) == 1) ? 1 : 0 in
  let ar = run_gs_autofix(ctx + (a_jok & 0), src, 0) in
  let aw = write_file(a_src, bslice_get_u64_le(ctx, 120), bslice_get_u64_le(ctx, 224) + (ar & 0)) in
  let abr = run_gs_build(ctx + (aw & 0), a_src, a_elf) in
  let a_ms = now_ms(ctx + (abr & 0)) - t1 in
  let a_bytes = file_size(a_elf, bslice_get_u64_le(ctx, 384)) in
  let as_r = sha256_file(ctx + (a_bytes & 0), a_elf, a_sha) in
  let a_got = run_task_elf(ctx + (as_r & 0), a_elf, a_val, b_val) in
  let a_ok = (a_got == exp_v && a_jok == 1) ? 1 : 0 in
  let det = cstreq(d_sha, a_sha, 0) in
  let sc = arena_score(exp_v, a_got, d_ms, a_ms, a_bytes) in
  let rm1 = sys_unlinkat(0 - 100, d_elf, 0) in
  let rm2 = sys_unlinkat(0 - 100, a_src, 0) in
  let rm3 = sys_unlinkat(0 - 100, a_elf, 0) in
  let u = bslice_put_u64_le_ret(ctx, 160, bslice_get_u64_le(ctx, 160) + 1) +
          bslice_put_u64_le_ret(ctx, 168, bslice_get_u64_le(ctx, 168) + d_ok) +
          bslice_put_u64_le_ret(ctx, 176, bslice_get_u64_le(ctx, 176) + a_ok) +
          bslice_put_u64_le_ret(ctx, 184, bslice_get_u64_le(ctx, 184) + det) +
          bslice_put_u64_le_ret(ctx, 192, bslice_get_u64_le(ctx, 192) + sc) +
          bslice_put_u64_le_ret(ctx, 200, bslice_get_u64_le(ctx, 200) + d_ms) +
          bslice_put_u64_le_ret(ctx, 208, bslice_get_u64_le(ctx, 208) + a_ms) +
          bslice_put_u64_le_ret(ctx, 216, bslice_get_u64_le(ctx, 216) + d_bytes) in
  append_row(ctx + ((u + rm1 + rm2 + rm3) & 0), id_p, dom_p, exp_v, d_got, a_got) +
  append_row_tail(ctx, d_ok, a_ok, det, d_bytes, a_bytes) +
  append_row_end(ctx, a_jok, d_sha, sc);

fn append_ch(ctx:int, ch:int) -> int =
  let rb = bslice_get_u64_le(ctx, 272) in
  let rl = bslice_get_u64_le(ctx, 280) in
  let w = wb(rb, rl, ch) in
  bslice_put_u64_le_ret(ctx, 280, rl + 1 + (w & 0));
fn append_c(ctx:int, p:int) -> int =
  let rb = bslice_get_u64_le(ctx, 272) in
  let rl = bslice_get_u64_le(ctx, 280) in
  let n = cat_c(rb, rl, p) in
  bslice_put_u64_le_ret(ctx, 280, n);
fn append_i(ctx:int, v:int) -> int =
  let rb = bslice_get_u64_le(ctx, 272) in
  let rl = bslice_get_u64_le(ctx, 280) in
  let n = cat_i64(rb, rl, v, bslice_get_u64_le(ctx, 128) + 8192) in
  bslice_put_u64_le_ret(ctx, 280, n);
fn append_n(ctx:int, p:int, len:int) -> int =
  let rb = bslice_get_u64_le(ctx, 272) in
  let rl = bslice_get_u64_le(ctx, 280) in
  let n = cat_n(rb, rl, p, len) in
  bslice_put_u64_le_ret(ctx, 280, n);

fn append_row(ctx:int, id_p:int, dom_p:int, exp_v:int, d_got:int, a_got:int) -> int =
  append_c(ctx, id_p) + append_ch(ctx, 9) + append_c(ctx, dom_p) + append_ch(ctx, 9) +
  append_i(ctx, exp_v) + append_ch(ctx, 9) + append_i(ctx, d_got) + append_ch(ctx, 9) +
  append_i(ctx, a_got) + append_ch(ctx, 9);
fn append_row_tail(ctx:int, d_ok:int, a_ok:int, det:int, d_by:int, a_by:int) -> int =
  append_i(ctx, d_ok) + append_ch(ctx, 9) + append_i(ctx, a_ok) + append_ch(ctx, 9) +
  append_i(ctx, det) + append_ch(ctx, 9) + append_i(ctx, d_by) + append_ch(ctx, 9) +
  append_i(ctx, a_by) + append_ch(ctx, 9);
fn append_row_end(ctx:int, ajok:int, d_sha:int, sc:int) -> int =
  append_i(ctx, ajok) + append_ch(ctx, 9) + append_n(ctx, d_sha, 12) + append_ch(ctx, 9) +
  append_i(ctx, sc) + append_ch(ctx, 10);

effect(fs_ro, read, write, fork, execve, wait4, getpid, mmap)
fn tasks_step(pos:int, k:int, ctx:int) -> int =
  let tb = bslice_get_u64_le(ctx, 304) in
  let tl = bslice_get_u64_le(ctx, 312) in
  pos >= tl ? pos :
  let nl = find_ch(tb, pos, tl, 10) in
  let c0 = ub(tb, pos) in
  (nl <= pos || c0 == 35) ? (nl + 1) :
  let lim = bslice_get_u64_le(ctx, 96) in
  let tot = bslice_get_u64_le(ctx, 160) in
  (lim > 0 && tot >= lim) ? tl :
  let t1 = find_ch(tb, pos, nl, 9) in
  let t2 = find_ch(tb, t1 + 1, nl, 9) in
  let t3 = find_ch(tb, t2 + 1, nl, 9) in
  let t4 = find_ch(tb, t3 + 1, nl, 9) in
  let id_p = bslice_get_u64_le(ctx, 128) + 1024 in
  let dom_p = id_p + 256 in
  let w1 = cat_n(id_p, 0, tb + pos, t1 - pos) in
  let w2 = cat_n(dom_p, 0, tb + t1 + 1, t2 - (t1 + 1)) in
  let a_val = parse_signed_slice(tb, t2 + 1, t3) in
  let b_val = parse_signed_slice(tb, t3 + 1, t4) in
  let exp_v = parse_signed_slice(tb, t4 + 1, nl) in
  let r = run_one_task(ctx + ((w1 + w2) & 0), id_p, dom_p, a_val, b_val, exp_v) in
  (nl + 1) + (r & 0);
fn tasks_loop(ctx:int, pos0:int) -> int =
  iterate(tasks_step, 1024, pos0, ctx);

effect(fs_ro, fs_rw, proc, mmap)
fn run_arena_report(ctx:int, rep_path:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let tf = bslice_get_u64_le(ctx, 16) in
  file_exists(tf) == 0 ? fail_kv(ctx, s + O_p_miss_tasks(), tf) :
  let tb = bslice_get_u64_le(ctx, 304) in
  let tn = read_file(tf, tb, 262144) in
  let tdir = bslice_get_u64_le(ctx, 360) in
  let sl = rfind_slash(tf, cstrlen(tf, 0) - 1) in
  let td = sl >= 0 ? cat_n(tdir, 0, tf, sl) : cat_c(tdir, 0, s + O_dot()) in
  let u = bslice_put_u64_le_ret(ctx, 312, tn) + bslice_put_u64_le_ret(ctx, 280, 0) +
          bslice_put_u64_le_ret(ctx, 160, 0) + bslice_put_u64_le_ret(ctx, 168, 0) + bslice_put_u64_le_ret(ctx, 176, 0) +
          bslice_put_u64_le_ret(ctx, 184, 0) + bslice_put_u64_le_ret(ctx, 192, 0) + bslice_put_u64_le_ret(ctx, 200, 0) +
          bslice_put_u64_le_ret(ctx, 208, 0) + bslice_put_u64_le_ret(ctx, 216, 0) in
  let h = append_c(ctx + ((u + td) & 0), s + O_hdr_tsv()) in
  let lp = tasks_loop(ctx + (h & 0), 0) in
  write_file(rep_path, bslice_get_u64_le(ctx, 272), bslice_get_u64_le(ctx, 280) + (lp & 0));

fn is_kv_flag(s:int, arg:int) -> int =
  (cstreq(arg, s + O_f_tasks(), 0) == 1 ||
   cstreq(arg, s + O_f_out(), 0) == 1 ||
   cstreq(arg, s + O_f_base(), 0) == 1 ||
   cstreq(arg, s + O_f_sums(), 0) == 1 ||
   cstreq(arg, s + O_f_cand(), 0) == 1 ||
   cstreq(arg, s + O_f_mbp(), 0) == 1 ||
   cstreq(arg, s + O_f_msd(), 0) == 1 ||
   cstreq(arg, s + O_f_lim(), 0) == 1) ? 1 : 0;

fn parse_arg_kv(ctx:int, arg:int, i:int, ac:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  is_kv_flag(s, arg) == 0 ? fail_kv2(ctx, s + O_p_unk(), arg, 2) :
  i + 1 >= ac ? fail_kv2(ctx, s + O_p_miss_arg(), arg, 2) :
  let v = cli_argv_ptr(i + 1) in
  cstreq(arg, s + O_f_tasks(), 0) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 16, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_out(), 0) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 24, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_base(), 0) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 48, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_sums(), 0) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 56, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_cand(), 0) == 1 ? (let u = bslice_put_u64_le_ret(ctx, 64, v) in (i + 2) + (u & 0)) :
  cstreq(arg, s + O_f_mbp(), 0) == 1 ? (is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_pct(), v, 2) : (let u = bslice_put_u64_le_ret(ctx, 72, parse_i64(v)) in (i + 2) + (u & 0))) :
  cstreq(arg, s + O_f_msd(), 0) == 1 ? (is_uint_s(v, 0) == 0 ? fail_kv2(ctx, s + O_p_inv_drop(), v, 2) : (let u = bslice_put_u64_le_ret(ctx, 80, parse_i64(v)) in (i + 2) + (u & 0))) :
  (let u = bslice_put_u64_le_ret(ctx, 96, parse_i64(v)) in (i + 2) + (u & 0));

effect(mmap)
fn is_selftest_flag(p:int) -> int =
  (buf_byte(p, 0) & 255) == 45 && (buf_byte(p, 1) & 255) == 45 &&
  (buf_byte(p, 2) & 255) == 115 && (buf_byte(p, 3) & 255) == 101 &&
  (buf_byte(p, 4) & 255) == 108 && (buf_byte(p, 5) & 255) == 102 &&
  (buf_byte(p, 6) & 255) == 45 && (buf_byte(p, 7) & 255) == 116 &&
  (buf_byte(p, 8) & 255) == 101 && (buf_byte(p, 9) & 255) == 115 &&
  (buf_byte(p, 10) & 255) == 116 && (buf_byte(p, 11) & 255) == 0 ? 1 : 0;

effect(mmap)
fn put_st_ok(b:int) -> int =
  let u = buf_set_byte(b,0,71)+buf_set_byte(b,1,83)+buf_set_byte(b,2,95)+buf_set_byte(b,3,65)+
          buf_set_byte(b,4,82)+buf_set_byte(b,5,69)+buf_set_byte(b,6,78)+buf_set_byte(b,7,65)+
          buf_set_byte(b,8,95)+buf_set_byte(b,9,83)+buf_set_byte(b,10,69)+buf_set_byte(b,11,76)+
          buf_set_byte(b,12,70)+buf_set_byte(b,13,84)+buf_set_byte(b,14,69)+buf_set_byte(b,15,83)+
          buf_set_byte(b,16,84)+buf_set_byte(b,17,61)+buf_set_byte(b,18,80)+buf_set_byte(b,19,65)+
          buf_set_byte(b,20,83)+buf_set_byte(b,21,83)+buf_set_byte(b,22,32)+buf_set_byte(b,23,99)+
          buf_set_byte(b,24,104)+buf_set_byte(b,25,101)+buf_set_byte(b,26,99)+buf_set_byte(b,27,107)+
          buf_set_byte(b,28,115)+buf_set_byte(b,29,61)+buf_set_byte(b,30,54)+buf_set_byte(b,31,32)+
          buf_set_byte(b,32,102)+buf_set_byte(b,33,97)+buf_set_byte(b,34,105)+buf_set_byte(b,35,108)+
          buf_set_byte(b,36,61)+buf_set_byte(b,37,48)+buf_set_byte(b,38,10)+buf_set_byte(b,39,0) in
  39 + (u & 0);

effect(write, exit_group, fs_ro, fs_rw, proc, mmap)
fn run_arena_selftest(ctx:int, arg:int) -> int =
  let b = bslice_get_u64_le(ctx, 128) + 4096 in
  let sc = bslice_get_u64_le(ctx, 128) + 8192 in
  let l1 = cat_i64(b, 0, 2026, sc) in
  let c1 = (l1 == 4 && parse_i64(b) == 2026) ? 1 : 0 in
  let c2 = is_uint_s(b, 0) == 1 ? 1 : 0 in
  let u3 = buf_set_byte(b, 2, 97) in
  let c3 = is_uint_s(b + (u3 & 0), 0) == 0 ? 1 : 0 in
  let c4 = cstrlen(arg, 0) == 11 ? 1 : 0 in
  let c5 = cstreq(arg, arg, 0) == 1 ? 1 : 0 in
  let u6 = buf_set_byte(b, 0, 52) + buf_set_byte(b, 1, 50) + buf_set_byte(b, 2, 0) in
  let c6 = parse_i64(b + (u6 & 0)) == 42 ? 1 : 0 in
  let pass = c1 + c2 + c3 + c4 + c5 + c6 in
  pass == 6 ? (let n = put_st_ok(b) in let w = wr_all(1, b, n) in sys_exit(w & 0)) : sys_exit(1);

fn parse_args_step(i:int, k:int, ctx:int, ac:int) -> int =
  i >= ac ? i :
  let s = bslice_get_u64_le(ctx, 0) in
  let arg = cli_argv_ptr(i) in
  is_selftest_flag(arg) == 1 ? run_arena_selftest(ctx, arg) :
  (cstreq(arg, s + O_f_help(), 0) == 1 || cstreq(arg, s + O_f_h(), 0) == 1) ?
    (let w = emit_c(1, s + O_usage()) in sys_exit(w & 0)) :
  cstreq(arg, s + O_f_rec(), 0) == 1 ?
    (let u = bslice_put_u64_le_ret(ctx, 32, 1) in (i + 1) + (u & 0)) :
  cstreq(arg, s + O_f_chk(), 0) == 1 ?
    (let u = bslice_put_u64_le_ret(ctx, 40, 1) in (i + 1) + (u & 0)) :
  cstreq(arg, s + O_f_asd(), 0) == 1 ?
    (let u = bslice_put_u64_le_ret(ctx, 88, 1) in (i + 1) + (u & 0)) :
  parse_arg_kv(ctx, arg, i, ac);
fn parse_args(ctx:int, i0:int, ac:int) -> int =
  ac <= i0 ? 0 : iterate(parse_args_step, ac - i0, i0, ctx, ac);

effect(read, write, fork, execve, wait4, getpid, mmap)
fn record_evo(ctx:int, rep_path:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let ed = bslice_get_u64_le(ctx, 336) in
  let et = bslice_get_u64_le(ctx, 344) in
  let es = bslice_get_u64_le(ctx, 352) in
  let mk = sys_mkdirat(0 - 100, ed, 493) in
  let cp = copy_file(rep_path, et, bslice_get_u64_le(ctx, 112) + (mk & 0), 524288) in
  let sh = bslice_get_u64_le(ctx, 256) in
  let sr = sha256_file(ctx + (cp & 0), et, sh) in
  let sb = bslice_get_u64_le(ctx, 128) + 12288 in
  let l1 = cat_c(sb, 0, sh) in
  let l2 = cat_c(sb, l1, s + O_p_sum_sep()) in
  write_file(es, sb, l2 + (sr & 0));

fn derive_root(dst:int, argv0:int, s:int) -> int =
  let sl1 = rfind_slash(argv0, cstrlen(argv0, 0) - 1) in
  sl1 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl2 = rfind_slash(argv0, sl1 - 1) in
  sl2 < 0 ? cat_c(dst, 0, s + O_dot()) :
  let sl3 = rfind_slash(argv0, sl2 - 1) in
  sl3 < 0 ? cat_c(dst, 0, s + O_dot()) :
  (sl3 == 0 ? cat_c(dst, 0, s + O_slash()) : cat_n(dst, 0, argv0, sl3));

effect(read, write, fork, execve, wait4, getpid, mmap)
fn run_main(ctx:int) -> int =
  let s = bslice_get_u64_le(ctx, 0) in
  let wd = bslice_get_u64_le(ctx, 104) in
  let mk = sys_mkdirat(0 - 100, wd, 493) in
  let rp = bslice_get_u64_le(ctx, 128) + 16384 in
  let rpl = cat_c(rp, 0, wd) in
  let rpl2 = cat_c(rp, rpl, s + O_rep_name()) in
  let chk = bslice_get_u64_le(ctx, 40) in
  let cand = bslice_get_u64_le(ctx, 64) in
  let outf = bslice_get_u64_le(ctx, 24) in
  let sc = bslice_get_u64_le(ctx, 128) + 8192 in
  chk == 1 ? (
    cand != 0 ? (
      let r = check_regression(ctx + ((mk + rpl2) & 0), cand) in
      let rm = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((r + rm) & 0))
    ) : (
      let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
      let co = outf != 0 ? copy_file(rp, outf, bslice_get_u64_le(ctx, 112), 524288) : 0 in
      let cr = check_regression(ctx + ((ra + co) & 0), rp) in
      let u1 = sys_unlinkat(0 - 100, rp, 0) in
      let u2 = sys_unlinkat(0 - 100, wd, 512) in
      sys_exit(0 + ((cr + u1 + u2) & 0))
    )
  ) : (
    let ra = run_arena_report(ctx + ((mk + rpl2) & 0), rp) in
    let co = outf != 0 ? copy_file(rp, outf, bslice_get_u64_le(ctx, 112) + (ra & 0), 524288) : (ra & 0) in
    let re = bslice_get_u64_le(ctx, 32) == 1 ? record_evo(ctx + ((ra + co) & 0), rp) : ((ra + co) & 0) in
    let u1 = sys_unlinkat(0 - 100, rp + (re & 0), 0) in
    let u2 = sys_unlinkat(0 - 100, wd + (u1 & 0), 512) in
    let ev = (ra + co + re + u1 + u2) & 0 in
    let tot = bslice_get_u64_le(ctx + ev, 160) in
    let dp = bslice_get_u64_le(ctx + ev, 168) in
    let ap = bslice_get_u64_le(ctx + ev, 176) in
    let dm = bslice_get_u64_le(ctx + ev, 184) in
    let ss = bslice_get_u64_le(ctx + ev, 192) in
    let dms = bslice_get_u64_le(ctx + ev, 200) in
    let ams = bslice_get_u64_le(ctx + ev, 208) in
    let bs = bslice_get_u64_le(ctx + ev, 216) in
    (tot == 0 || dp != tot || ap != tot || dm != tot) ? (
      let w = emit_c(2, s + O_p_ar_fail()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_dp_eq()) + emit_i64(2, dp, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_ap_eq()) + emit_i64(2, ap, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) +
              emit_c(2, s + O_p_dm_eq()) + emit_i64(2, dm, sc) + emit_c(2, s + O_slash()) + emit_i64(2, tot, sc) + emit_nl(2, s) in
      sys_exit(1 + ((w + re + u1 + u2) & 0))
    ) : (
      let w = emit_c(1, s + O_p_ar_ok()) + emit_i64(1, tot, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_dp_eq()) + emit_i64(1, dp, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_ap_eq()) + emit_i64(1, ap, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_dm_eq()) + emit_i64(1, dm, sc) + emit_c(1, s + O_slash()) + emit_i64(1, tot, sc) +
              emit_c(1, s + O_p_sc_eq()) + emit_i64(1, ss, sc) +
              emit_c(1, s + O_p_dms_eq()) + emit_i64(1, dms, sc) +
              emit_c(1, s + O_p_ams_eq()) + emit_i64(1, ams, sc) +
              emit_c(1, s + O_p_ebs_eq()) + emit_i64(1, bs, sc) +
              emit_c(1, s + O_p_ar_tail()) in
      sys_exit(0 + ((w + re + u1 + u2) & 0))
    )
  );

effect(fork, execve, wait4, getpid, fs_ro, fs_rw, mmap)
fn init_ctx_paths(ctx:int, s:int, paths:int) -> int =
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
  let dr = derive_root(root, cli_argv_ptr(0), s) in
  let p1 = build_path2(tf, root + (dr & 0), s + O_tasks_rel(), s + O_nl() + 1) in
  let p2 = build_path2(bf, root, s + O_base_rel(), s + O_nl() + 1) in
  let p3 = build_path2(bs, root, s + O_sums_rel(), s + O_nl() + 1) in
  let p4 = build_path2(gs_p, root, s + O_gs_rel(), s + O_nl() + 1) in
  let p5 = build_path2(sh_p, root, s + O_sha_rel(), s + O_nl() + 1) in
  let p6 = build_path2(ed, root, s + O_evo_dir_rel(), s + O_nl() + 1) in
  let p7 = build_path2(et, ed, s + O_slash(), s + O_evo_tsv_name()) in
  let p8 = build_path2(es, ed, s + O_slash(), s + O_sums_rel() + 19) in
  let wdl1 = cat_c(wd, 0, s + O_tmp_pfx()) in
  let wdl2 = cat_i64(wd, wdl1, sys_getpid(), ctx + 16384) in
  bslice_put_u64_le_ret(ctx, 8, root) + bslice_put_u64_le_ret(ctx, 16, tf) + bslice_put_u64_le_ret(ctx, 48, bf) + bslice_put_u64_le_ret(ctx, 56, bs) +
  bslice_put_u64_le_ret(ctx, 104, wd) + bslice_put_u64_le_ret(ctx, 320, gs_p) + bslice_put_u64_le_ret(ctx, 328, sh_p) +
  bslice_put_u64_le_ret(ctx, 336, ed) + bslice_put_u64_le_ret(ctx, 344, et) + bslice_put_u64_le_ret(ctx, 352, es) + bslice_put_u64_le_ret(ctx, 360, tdir) +
  ((p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8 + wdl2) & 0);

fn init_ctx_bufs(ctx:int, mem:int, s:int) -> int =
  let e1 = bslice_put_u64_le_ret(mem + 3457024, 0, s + O_path_env()) + bslice_put_u64_le_ret(mem + 3457024, 8, 0) + bslice_put_u64_le_ret(mem + 3457536, 0, 0) in
  bslice_put_u64_le_ret(ctx, 0, s) + bslice_put_u64_le_ret(ctx, 24, 0) + bslice_put_u64_le_ret(ctx, 32, 0) + bslice_put_u64_le_ret(ctx, 40, 0) +
  bslice_put_u64_le_ret(ctx, 64, 0) + bslice_put_u64_le_ret(ctx, 72, 0) + bslice_put_u64_le_ret(ctx, 80, 0) + bslice_put_u64_le_ret(ctx, 88, 0) + bslice_put_u64_le_ret(ctx, 96, 0) +
  bslice_put_u64_le_ret(ctx, 112, mem + 32768) + bslice_put_u64_le_ret(ctx, 120, mem + 1081344) + bslice_put_u64_le_ret(ctx, 128, mem + 2129920) +
  bslice_put_u64_le_ret(ctx, 136, mem + 3440640) + bslice_put_u64_le_ret(ctx, 144, mem + 3457024) + bslice_put_u64_le_ret(ctx, 152, mem + 3457536) +
  bslice_put_u64_le_ret(ctx, 240, mem + 3457600) + bslice_put_u64_le_ret(ctx, 248, mem + 3457632) +
  bslice_put_u64_le_ret(ctx, 256, mem + 3457664) + bslice_put_u64_le_ret(ctx, 264, mem + 3457800) +
  bslice_put_u64_le_ret(ctx, 272, mem + 2392064) + bslice_put_u64_le_ret(ctx, 288, mem + 2654208) +
  bslice_put_u64_le_ret(ctx, 296, mem + 2916352) + bslice_put_u64_le_ret(ctx, 304, mem + 3178496) +
  bslice_put_u64_le_ret(ctx, 384, mem + 3458048) + (e1 & 0);

effect(openat, read, write, close, unlinkat, mkdirat, fstat, pipe2, dup2, fork, execve, wait4, getpid, mmap, exit_group)
fn main(argc_in:int) -> int =
  let mem = sys_mmap_rw(4194304) in
  let ctx = mem in
  let s = mem + 512 in
  let is = init_strs(s) in
  let u1 = init_ctx_bufs(ctx + (is & 0), mem, s) in
  let u2 = init_ctx_paths(ctx + (u1 & 0), s, s + 2624) in
  let pa = parse_args(ctx + (u2 & 0), 1, cli_argc()) in
  run_main(ctx + (pa & 0));
