// ---- cmd_stress_1000: stress-1000 <store_dir> [--json] ----
// G_PIDS at 196608 (64 * 8), G_STATUS at 197120 (4 B), G_CHILD_SYM at 197184, G_CHILD_BODY at 197248
// Scalar slots: 2448=json, 2720=t0, 2728=tx_ok, 2736=base, 2744=n, 2752=race_ok, 2760=race_conflict
effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_fork_step(b:int, k:int) -> int =
  let id = rd64(b, 2736) + k in
  let pid = sys_fork() in
  pid == 0 ?
    (let p0 = buf_app_cstr(b, 197184, 0, 19346, 60) in
     let p1 = buf_append_i64(b, 197184, p0, id) in
     let q0 = p1 >= 0 ? buf_app_cstr(b, 197248, 0, 19357, 200) : 0 in
     let q1 = buf_app_cstr(b, 197248, q0, 197184, 200) in
     let q2 = buf_app_cstr(b, 197248, q1, 19361, 200) in
     let q3 = buf_append_i64(b, 197248, q2, id) in
     let q4 = buf_app_cstr(b, 197248, q3, 19383, 250) in
     let rc = do_cas_put(b, 8192, 197184, 197248, q4, 16556, 0, 1) in
     let ex = sys_exit(rc) in b) :
    ((wr64(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, 1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  (wr > 0 && rd32(b, 197120) == 0) ?
    ((wr64(b, 2728, rd64(b, 2728) + 1) & 0) + b) : b;

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_batch_step(b:int, bi:int) -> int =
  let base = bi * 40 in
  let z0 = wr64(b, 2736, base) + wr64(b, 2744, 40) in
  let b1 = iterate(s1000_fork_step, 40, b) + (z0 & 0) in
  iterate(s1000_wait_step, 40, b1);

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn s1000_race_fork_step(b:int, k:int) -> int =
  let pid = sys_fork() in
  pid == 0 ?
    (let q0 = buf_app_cstr(b, 197248, 0, 19386, 200) in
     let q1 = buf_append_i64(b, 197248, q0, k + 100) in
     let q2 = buf_app_cstr(b, 197248, q1, 19383, 250) in
     let rc = do_cas_put(b, 8192, 19426, 197248, q2, 16556, 0, 1) in
     let ex = sys_exit(rc) in b) :
    ((wr64(b, 196608 + k * 8, pid) & 0) + b);

effect(mmap, fork, wait4, getpid, exit_group)
fn s1000_race_wait_step(b:int, k:int) -> int =
  let pid = rd64(b, 196608 + k * 8) in
  let z0 = wr32(b, 197120, -1) in
  let wr = (z0 & 0) + ((pid > 0) ? (sys_wait4(pid, b + 197120, 0, 0)) : (-1)) in
  wr <= 0 ? b :
  (let ec = (rd32(b, 197120) >> 8) & 255 in
   ec == 0 ? ((wr64(b, 2752, rd64(b, 2752) + 1) & 0) + b) :
   (ec == 3 ? ((wr64(b, 2760, rd64(b, 2760) + 1) & 0) + b) : b));

effect(mmap, openat, fstat, getdents64, fsync, mkdir, unlink, rename, getpid, read, write, close, clock_gettime, nanosleep, fork, wait4, exit_group)
fn cmd_stress_1000(b:int) -> int =
  cli_argc() < 3 ?
    (let rc = write_all(b, 2, 19442, 60) in
     2) :
  (let b1 = copy_argv(b, 2, 8192) in
   let json_m = (cli_argc() >= 4) ?
     (let bx = copy_argv(b1, 3, 12672) in seq_at(bx, 12672, 16887, 16) != 0 ? 1 : 0) : 0 in
   let z0 = wr64(b1, 2448, json_m) + wr64(b1, 2728, 0) + wr64(b1, 2752, 0) + wr64(b1, 2760, 0) in
   ensure_store_dirs(b1, 8192) != 0 ?
     (let e = emit_err(b1, 16428, 8192, 16441) in (e >= 0 ? 1 : 1)) :
   (let t0 = now_ms(b1) in
    let b2 = iterate(s1000_batch_step, 25, b1) in
    let b3 = iterate(s1000_race_fork_step, 4, b2) in
    let b4 = iterate(s1000_race_wait_step, 4, b3) in
    let elapsed = now_ms(b4) - t0 in
    let tx_ok = rd64(b4, 2728) in
    let race_ok = rd64(b4, 2752) in
    let race_conf = rd64(b4, 2760) in
    let cas_race_pass = (race_ok == 1 && race_conf == 3) ? 1 : 0 in
    let br = build_path4(b4, 9600, 8192, 16406, 0, 0) in
    let indexed = count_suffix_files(br, 9600, 16551, 0, 0) in
    let bl = build_path4(br, 9600, 8192, 16411, 0, 0) in
    let leases_left = count_suffix_files(bl, 9600, 16506, 0, 0) in
    let pass = (tx_ok == 1000 && cas_race_pass != 0 && indexed == 1001 && leases_left == 0) ? 1 : 0 in
    let bo = out_reset(bl) in
    let bo1 = rd64(bo, 2448) != 0 ?
      (let x1 = out_cstr(bo, 19503) in
       let x2 = out_cstr(x1, pass != 0 ? 19515 : 19520) in
       let x3 = out_cstr(x2, 19525) in
       let x4 = out_i64(x3, tx_ok) in
       let x5 = out_cstr(x4, 19536) in
       let x6 = out_i64(x5, race_ok) in
       let x7 = out_cstr(x6, 19568) in
       let x8 = out_i64(x7, race_conf) in
       let x9 = out_cstr(x8, 19590) in
       let x10 = out_i64(x9, indexed) in
       let x11 = out_cstr(x10, 19602) in
       let x12 = out_i64(x11, leases_left) in
       let x13 = out_cstr(x12, 19618) in
       let x14 = out_i64(x13, elapsed) in
       out_cstr(x14, 16845)) :
      (let x1 = out_cstr(bo, pass != 0 ? 19633 : 19659) in
       let x2 = out_cstr(x1, 19685) in
       let x3 = out_i64(x2, tx_ok) in
       let x4 = out_cstr(x3, 19690) in
       let x5 = out_i64(x4, race_ok) in
       let x6 = out_byte(x5, 47) in
       let x7 = out_i64(x6, race_conf) in
       let x8 = out_cstr(x7, 19706) in
       let x9 = out_i64(x8, indexed) in
       let x10 = out_cstr(x9, 19716) in
       let x11 = out_i64(x10, leases_left) in
       let x12 = out_cstr(x11, 19730) in
       let x13 = out_i64(x12, elapsed) in
       out_byte(x13, 10)) in
    let fl = out_flush(bo1, 1) in
    pass != 0 ? 0 : 1));

// ---- Pool initializer placeholder (injected by assemble.py) ----
effect(mmap)
fn init_pool_0(b:int)->int=let z=buf_set_byte(b,16384,71)+buf_set_byte(b,16385,83)+buf_set_byte(b,16386,95)+buf_set_byte(b,16387,69)+buf_set_byte(b,16388,82)+buf_set_byte(b,16389,82)+buf_set_byte(b,16390,124)+buf_set_byte(b,16392,46)+buf_set_byte(b,16393,116)+buf_set_byte(b,16394,109)+buf_set_byte(b,16395,112)+buf_set_byte(b,16396,46)+buf_set_byte(b,16398,111)+buf_set_byte(b,16399,98)+buf_set_byte(b,16400,106)+buf_set_byte(b,16401,101)+buf_set_byte(b,16402,99)+buf_set_byte(b,16403,116)+buf_set_byte(b,16404,115)+buf_set_byte(b,16406,114)+buf_set_byte(b,16407,101)+buf_set_byte(b,16408,102)+buf_set_byte(b,16409,115)+buf_set_byte(b,16411,108)+buf_set_byte(b,16412,101)+buf_set_byte(b,16413,97)+buf_set_byte(b,16414,115)+buf_set_byte(b,16415,101)+buf_set_byte(b,16416,115)+buf_set_u64(b,16418,8390039475830484595)+buf_set_byte(b,16426,115)+buf_set_u64(b,16428,6864983707666833221)+buf_set_byte(b,16436,73)+buf_set_byte(b,16437,78)+buf_set_byte(b,16438,73)+buf_set_byte(b,16439,84)+buf_set_u64(b,16441,8391155445555095651)+buf_set_u64(b,16449,7886477430790386287)+buf_set_byte(b,16457,105)+buf_set_byte(b,16458,115)+buf_set_byte(b,16459,115)+buf_set_byte(b,16460,105)+buf_set_byte(b,16461,111)+buf_set_byte(b,16462,110)+buf_set_byte(b,16463,115)+buf_set_byte(b,16465,69)+buf_set_byte(b,16466,95)+buf_set_byte(b,16467,83)+buf_set_byte(b,16468,72)+buf_set_byte(b,16469,65)+buf_set_byte(b,16470,82)+buf_set_byte(b,16471,68) in b+(z&0);

effect(mmap)
fn init_pool_1(b:int)->int=let z=buf_set_byte(b,16472,95)+buf_set_byte(b,16473,77)+buf_set_byte(b,16474,75)+buf_set_byte(b,16475,68)+buf_set_byte(b,16476,73)+buf_set_byte(b,16477,82)+buf_set_u64(b,16479,7594299786487228515)+buf_set_u64(b,16487,7305790156124941171)+buf_set_u64(b,16495,8243118247980720479)+buf_set_byte(b,16503,109)+buf_set_byte(b,16504,115)+buf_set_byte(b,16506,46)+buf_set_byte(b,16507,108)+buf_set_byte(b,16508,101)+buf_set_byte(b,16509,97)+buf_set_byte(b,16510,115)+buf_set_byte(b,16511,101)+buf_set_u64(b,16513,6864984746796801861)+buf_set_byte(b,16521,66)+buf_set_byte(b,16522,85)+buf_set_byte(b,16523,83)+buf_set_byte(b,16524,89)+buf_set_u64(b,16526,8751443476126918002)+buf_set_u64(b,16534,7021802722213978733)+buf_set_u64(b,16542,7957695015191409518)+buf_set_byte(b,16551,46)+buf_set_byte(b,16552,114)+buf_set_byte(b,16553,101)+buf_set_byte(b,16554,102)+buf_set_byte(b,16556,78)+buf_set_byte(b,16557,79) in b+(z&0);

effect(mmap)
fn init_pool_2(b:int)->int=let z=buf_set_byte(b,16558,78)+buf_set_byte(b,16559,69)+buf_set_u64(b,16561,5711513563617779525)+buf_set_byte(b,16569,78)+buf_set_byte(b,16570,70)+buf_set_byte(b,16571,76)+buf_set_byte(b,16572,73)+buf_set_byte(b,16573,67)+buf_set_byte(b,16574,84)+buf_set_u64(b,16576,8313473806793205106)+buf_set_u64(b,16584,7953743336242834809)+buf_set_byte(b,16592,100)+buf_set_byte(b,16593,95)+buf_set_byte(b,16594,114)+buf_set_byte(b,16595,101)+buf_set_byte(b,16596,116)+buf_set_byte(b,16597,114)+buf_set_byte(b,16598,121)+buf_set_byte(b,16600,46)+buf_set_byte(b,16601,115)+buf_set_byte(b,16602,121)+buf_set_byte(b,16603,109)+buf_set_u64(b,16605,5933315806628634437)+buf_set_byte(b,16613,73)+buf_set_byte(b,16614,84)+buf_set_byte(b,16615,69)+buf_set_u64(b,16617,6292477859782090565)+buf_set_byte(b,16625,65)+buf_set_byte(b,16626,80)+buf_set_u64(b,16628,8319683848551211643)+buf_set_u64(b,16636,5281962940799531554) in b+(z&0);

effect(mmap)
fn init_pool_3(b:int)->int=let z=buf_set_u64(b,16644,7092458523579916884)+buf_set_byte(b,16652,111)+buf_set_byte(b,16653,108)+buf_set_byte(b,16654,34)+buf_set_byte(b,16655,58)+buf_set_byte(b,16656,34)+buf_set_u64(b,16658,2483283786723372066)+buf_set_byte(b,16666,58)+buf_set_byte(b,16667,34)+buf_set_u64(b,16669,3833233334081825826)+buf_set_byte(b,16677,54)+buf_set_byte(b,16678,34)+buf_set_byte(b,16679,58)+buf_set_byte(b,16680,34)+buf_set_u64(b,16682,8313477139750071330)+buf_set_u64(b,16690,2466321362154840424)+buf_set_u64(b,16699,7453001534312426530)+buf_set_byte(b,16707,101)+buf_set_byte(b,16708,100)+buf_set_byte(b,16709,34)+buf_set_byte(b,16710,58)+buf_set_u64(b,16712,7521960708865597996)+buf_set_byte(b,16720,97)+buf_set_byte(b,16721,110)+buf_set_byte(b,16722,103)+buf_set_byte(b,16723,101)+buf_set_byte(b,16724,100)+buf_set_byte(b,16725,34)+buf_set_byte(b,16726,58)+buf_set_byte(b,16728,125)+buf_set_byte(b,16729,10) in b+(z&0);

effect(mmap)
fn init_pool_4(b:int)->int=let z=buf_set_u64(b,16731,4845120313888822087)+buf_set_u64(b,16739,8751374047290150223)+buf_set_byte(b,16747,109)+buf_set_byte(b,16748,98)+buf_set_byte(b,16749,111)+buf_set_byte(b,16750,108)+buf_set_byte(b,16751,61)+buf_set_byte(b,16753,32)+buf_set_byte(b,16754,112)+buf_set_byte(b,16755,114)+buf_set_byte(b,16756,101)+buf_set_byte(b,16757,118)+buf_set_byte(b,16758,61)+buf_set_byte(b,16760,32)+buf_set_byte(b,16761,115)+buf_set_byte(b,16762,104)+buf_set_byte(b,16763,97)+buf_set_byte(b,16764,61)+buf_set_byte(b,16766,32)+buf_set_byte(b,16767,115)+buf_set_byte(b,16768,105)+buf_set_byte(b,16769,103)+buf_set_byte(b,16770,61)+buf_set_u64(b,16772,7234302100218864416)+buf_set_byte(b,16780,61)+buf_set_u64(b,16782,7018969280698016032)+buf_set_byte(b,16790,110)+buf_set_byte(b,16791,103)+buf_set_byte(b,16792,101)+buf_set_byte(b,16793,100)+buf_set_byte(b,16794,61)+buf_set_u64(b,16796,7813572100839645819)+buf_set_byte(b,16804,34)+buf_set_byte(b,16805,58)+buf_set_byte(b,16806,34)+buf_set_u64(b,16808,4189024306008828962)+buf_set_byte(b,16816,34)+buf_set_byte(b,16818,34) in b+(z&0);

effect(mmap)
fn init_pool_5(b:int)->int=let z=buf_set_byte(b,16819,125)+buf_set_u64(b,16821,7813572100839645819)+buf_set_byte(b,16829,115)+buf_set_byte(b,16830,34)+buf_set_byte(b,16831,58)+buf_set_byte(b,16832,91)+buf_set_u64(b,16834,8389772277102816349)+buf_set_byte(b,16842,34)+buf_set_byte(b,16843,58)+buf_set_u64(b,16845,7809082816003187244)+buf_set_u64(b,16853,8462954442816447081)+buf_set_byte(b,16861,101)+buf_set_byte(b,16862,125)+buf_set_byte(b,16863,10)+buf_set_byte(b,16865,46)+buf_set_byte(b,16866,115)+buf_set_byte(b,16867,110)+buf_set_byte(b,16868,97)+buf_set_byte(b,16869,112)+buf_set_u64(b,16871,8386658464824634669)+buf_set_byte(b,16879,45)+buf_set_byte(b,16880,115)+buf_set_byte(b,16881,104)+buf_set_byte(b,16882,97)+buf_set_byte(b,16883,50)+buf_set_byte(b,16884,53)+buf_set_byte(b,16885,54)+buf_set_byte(b,16887,45)+buf_set_byte(b,16888,45)+buf_set_byte(b,16889,106)+buf_set_byte(b,16890,115)+buf_set_byte(b,16891,111)+buf_set_byte(b,16892,110)+buf_set_u64(b,16894,5927123331353567045)+buf_set_byte(b,16902,71)+buf_set_byte(b,16904,99)+buf_set_byte(b,16905,104)+buf_set_byte(b,16906,101) in b+(z&0);

effect(mmap)
fn init_pool_6(b:int)->int=let z=buf_set_u64(b,16907,7306916068950240099)+buf_set_u64(b,16916,7431003592361866069)+buf_set_u64(b,16924,8031170949534670707)+buf_set_u64(b,16932,7290891708875629938)+buf_set_u64(b,16940,4332590889271584364)+buf_set_u64(b,16948,4332531446962943091)+buf_set_u64(b,16956,2323413683418265971)+buf_set_u64(b,16964,4480373979355899452)+buf_set_u64(b,16972,7309474571167292192)+buf_set_u64(b,16980,3833233334082565219) in b+(z&0);

effect(mmap)
fn init_pool_7(b:int)->int=let z=buf_set_u64(b,16988,5655527609006301238)+buf_set_u64(b,16996,3268241539436203599)+buf_set_byte(b,17004,45)+buf_set_byte(b,17005,106)+buf_set_byte(b,17006,115)+buf_set_byte(b,17007,111)+buf_set_byte(b,17008,110)+buf_set_byte(b,17009,93)+buf_set_byte(b,17010,10)+buf_set_byte(b,17012,45)+buf_set_u64(b,17014,4703255955163930437)+buf_set_byte(b,17022,68)+buf_set_u64(b,17024,7310010072994968691)+buf_set_u64(b,17032,8245935278391256161)+buf_set_u64(b,17041,5641131625435455301)+buf_set_byte(b,17049,71)+buf_set_byte(b,17050,95)+buf_set_byte(b,17051,70)+buf_set_byte(b,17052,73)+buf_set_byte(b,17053,76)+buf_set_byte(b,17054,69)+buf_set_u64(b,17056,8026082400761374819)+buf_set_u64(b,17064,6874019606195829092)+buf_set_byte(b,17072,112) in b+(z&0);

effect(mmap)
fn init_pool_8(b:int)->int=let z=buf_set_byte(b,17073,97)+buf_set_byte(b,17074,116)+buf_set_byte(b,17075,104)+buf_set_u64(b,17077,7018402022759363430)+buf_set_byte(b,17085,105)+buf_set_byte(b,17086,108)+buf_set_byte(b,17087,101)+buf_set_byte(b,17088,100)+buf_set_u64(b,17090,5503193523749609285)+buf_set_byte(b,17098,73)+buf_set_byte(b,17099,77)+buf_set_byte(b,17100,73)+buf_set_byte(b,17101,84)+buf_set_u64(b,17103,6873176040143348077)+buf_set_byte(b,17111,115)+buf_set_byte(b,17112,121)+buf_set_byte(b,17113,109)+buf_set_byte(b,17114,98)+buf_set_byte(b,17115,111)+buf_set_byte(b,17116,108)+buf_set_u64(b,17118,7593463006615397746)+buf_set_byte(b,17126,108)+buf_set_byte(b,17127,101)+buf_set_byte(b,17128,100)+buf_set_u64(b,17130,7957628962974412077)+buf_set_byte(b,17138,108)+buf_set_byte(b,17139,121)+buf_set_u64(b,17141,7431003592361866069)+buf_set_u64(b,17149,8031170949534670707)+buf_set_byte(b,17157,114)+buf_set_byte(b,17158,101) in b+(z&0);

effect(mmap)
fn init_pool_9(b:int)->int=let z=buf_set_u64(b,17159,7380385139532063583)+buf_set_u64(b,17167,8391116640810788640)+buf_set_u64(b,17175,8751404610094461551)+buf_set_u64(b,17183,3268241407066727021)+buf_set_u64(b,17191,7813304644232835885)+buf_set_u64(b,17199,7957705966448639097)+buf_set_byte(b,17207,93)+buf_set_byte(b,17208,10)+buf_set_u64(b,17210,5712357993078480709)+buf_set_byte(b,17218,85)+buf_set_byte(b,17219,78)+buf_set_byte(b,17220,68)+buf_set_u64(b,17222,7953194692608096627)+buf_set_u64(b,17230,8391155458540270703)+buf_set_byte(b,17238,111)+buf_set_byte(b,17239,114)+buf_set_byte(b,17240,101) in b+(z&0);

effect(mmap)
fn init_pool_10(b:int)->int=let z=buf_set_byte(b,17242,34)+buf_set_byte(b,17243,125)+buf_set_byte(b,17244,10)+buf_set_u64(b,17246,5788623409525251909)+buf_set_byte(b,17254,84)+buf_set_byte(b,17255,95)+buf_set_byte(b,17256,83)+buf_set_byte(b,17257,84)+buf_set_byte(b,17258,79)+buf_set_byte(b,17259,82)+buf_set_byte(b,17260,69)+buf_set_u64(b,17262,6874584755391916397)+buf_set_u64(b,17270,7088512308756505199)+buf_set_byte(b,17278,108)+buf_set_byte(b,17279,111)+buf_set_byte(b,17280,98)+buf_set_u64(b,17282,7431003592361866069)+buf_set_u64(b,17290,8031170949534670707)+buf_set_u64(b,17298,7290891708875629938)+buf_set_u64(b,17306,7162247753406375532)+buf_set_u64(b,17314,8245937481017488244)+buf_set_byte(b,17322,101)+buf_set_byte(b,17323,95)+buf_set_byte(b,17324,100) in b+(z&0);

effect(mmap)
fn init_pool_11(b:int)->int=let z=buf_set_byte(b,17325,105)+buf_set_byte(b,17326,114)+buf_set_byte(b,17327,62)+buf_set_byte(b,17328,10)+buf_set_u64(b,17330,4926744758783795013)+buf_set_byte(b,17338,73)+buf_set_byte(b,17339,82)+buf_set_u64(b,17341,8031170889320590953)+buf_set_u64(b,17349,8391176327736026482)+buf_set_u64(b,17358,7526482966033408635)+buf_set_byte(b,17366,111)+buf_set_byte(b,17367,116)+buf_set_byte(b,17368,115)+buf_set_byte(b,17369,34)+buf_set_byte(b,17370,58)+buf_set_byte(b,17371,91)+buf_set_u64(b,17373,5643959504782647109)+buf_set_byte(b,17381,65)+buf_set_byte(b,17382,80)+buf_set_byte(b,17383,95)+buf_set_byte(b,17384,73)+buf_set_byte(b,17385,68)+buf_set_u64(b,17388,6874010810372289136)+buf_set_u64(b,17396,8313495814087324726)+buf_set_byte(b,17404,104)+buf_set_byte(b,17405,97)+buf_set_byte(b,17406,50)+buf_set_byte(b,17407,53)+buf_set_byte(b,17408,54)+buf_set_byte(b,17410,69)+buf_set_byte(b,17411,95) in b+(z&0);

effect(mmap)
fn init_pool_12(b:int)->int=let z=buf_set_u64(b,17412,6001413050211585619)+buf_set_byte(b,17420,83)+buf_set_byte(b,17421,73)+buf_set_byte(b,17422,78)+buf_set_byte(b,17423,71)+buf_set_u64(b,17425,7958809881327528035)+buf_set_u64(b,17433,7592915518612533345)+buf_set_byte(b,17441,100)+buf_set_u64(b,17443,4854687164745867077)+buf_set_byte(b,17451,79)+buf_set_byte(b,17452,82)+buf_set_byte(b,17453,82)+buf_set_byte(b,17454,85)+buf_set_byte(b,17455,80)+buf_set_byte(b,17456,84)+buf_set_u64(b,17458,8390039475830484595)+buf_set_u64(b,17466,6860729572844401503)+buf_set_u64(b,17474,7521983764435790189)+buf_set_u64(b,17483,4926744758783795013)+buf_set_byte(b,17491,65)+buf_set_byte(b,17492,78)+buf_set_byte(b,17493,71)+buf_set_byte(b,17494,76)+buf_set_byte(b,17495,73) in b+(z&0);

effect(mmap)
fn init_pool_13(b:int)->int=let z=buf_set_byte(b,17496,78)+buf_set_byte(b,17497,71)+buf_set_byte(b,17498,95)+buf_set_byte(b,17499,79)+buf_set_byte(b,17500,66)+buf_set_byte(b,17501,74)+buf_set_u64(b,17503,6874584755391916397)+buf_set_u64(b,17511,7164775599194924402)+buf_set_u64(b,17519,8025253429391615077)+buf_set_byte(b,17527,98)+buf_set_byte(b,17528,106)+buf_set_byte(b,17529,101)+buf_set_byte(b,17530,99)+buf_set_byte(b,17531,116)+buf_set_u64(b,17533,8319683848551211643)+buf_set_u64(b,17541,2462380803110353442)+buf_set_u64(b,17549,8390039475830484595)+buf_set_byte(b,17557,34)+buf_set_byte(b,17558,58)+buf_set_byte(b,17559,34)+buf_set_u64(b,17561,8026097854317734946)+buf_set_byte(b,17569,108)+buf_set_byte(b,17570,115)+buf_set_byte(b,17571,34)+buf_set_byte(b,17572,58)+buf_set_byte(b,17574,71)+buf_set_byte(b,17575,83)+buf_set_byte(b,17576,95)+buf_set_byte(b,17577,83)+buf_set_byte(b,17578,89)+buf_set_byte(b,17579,77) in b+(z&0);

effect(mmap)
fn init_pool_14(b:int)->int=let z=buf_set_u64(b,17580,5643959509363676243)+buf_set_u64(b,17588,6223785909541883969)+buf_set_u64(b,17596,5426623529645331013)+buf_set_u64(b,17604,4410771375554851616)+buf_set_u64(b,17613,8317145080380617504)+buf_set_byte(b,17621,61)+buf_set_u64(b,17623,6007611989211373381)+buf_set_byte(b,17631,67)+buf_set_byte(b,17632,65)+buf_set_byte(b,17633,78)+buf_set_u64(b,17635,8391155445555095651)+buf_set_u64(b,17643,7596844060621763183)+buf_set_u64(b,17651,7309447140321751924)+buf_set_byte(b,17659,114)+buf_set_byte(b,17660,109)+buf_set_byte(b,17661,115)+buf_set_byte(b,17663,69) in b+(z&0);

effect(mmap)
fn init_pool_15(b:int)->int=let z=buf_set_u64(b,17664,6219294408719618911)+buf_set_byte(b,17672,69)+buf_set_byte(b,17673,82)+buf_set_byte(b,17674,70)+buf_set_byte(b,17675,76)+buf_set_byte(b,17676,79)+buf_set_byte(b,17677,87)+buf_set_u64(b,17679,7310293708491157097)+buf_set_u64(b,17687,7020675722995920223)+buf_set_byte(b,17695,112)+buf_set_byte(b,17696,95)+buf_set_byte(b,17697,98)+buf_set_byte(b,17698,117)+buf_set_byte(b,17699,102)+buf_set_u64(b,17701,6295839045504425797)+buf_set_byte(b,17709,82)+buf_set_byte(b,17710,73)+buf_set_byte(b,17711,84)+buf_set_byte(b,17712,69)+buf_set_u64(b,17714,2482439370538361388)+buf_set_byte(b,17722,58)+buf_set_u64(b,17724,6076285368299115335)+buf_set_u64(b,17732,5782989516508058191)+buf_set_u64(b,17740,2327040757293074515) in b+(z&0);

effect(mmap)
fn init_pool_16(b:int)->int=let z=buf_set_byte(b,17748,115)+buf_set_byte(b,17749,104)+buf_set_byte(b,17750,97)+buf_set_byte(b,17751,50)+buf_set_byte(b,17752,53)+buf_set_byte(b,17753,54)+buf_set_byte(b,17754,61)+buf_set_byte(b,17756,32)+buf_set_byte(b,17757,98)+buf_set_byte(b,17758,121)+buf_set_byte(b,17759,116)+buf_set_byte(b,17760,101)+buf_set_byte(b,17761,115)+buf_set_byte(b,17762,61)+buf_set_u64(b,17764,7431003592361866069)+buf_set_u64(b,17772,8031170949534670707)+buf_set_u64(b,17780,7290891708875629938)+buf_set_u64(b,17788,8318255638759106156)+buf_set_u64(b,17796,7310014388213411688)+buf_set_u64(b,17804,8391166445385774177)+buf_set_u64(b,17812,6735527320786138748)+buf_set_u64(b,17820,4496125626019953696)+buf_set_byte(b,17828,32)+buf_set_byte(b,17829,91) in b+(z&0);

effect(mmap)
fn init_pool_17(b:int)->int=let z=buf_set_u64(b,17830,7018986873001438835)+buf_set_u64(b,17838,8030879302798745693)+buf_set_byte(b,17846,110)+buf_set_byte(b,17847,93)+buf_set_byte(b,17848,10)+buf_set_byte(b,17850,99)+buf_set_byte(b,17851,114)+buf_set_byte(b,17852,101)+buf_set_byte(b,17853,97)+buf_set_byte(b,17854,116)+buf_set_byte(b,17855,101)+buf_set_byte(b,17857,108)+buf_set_byte(b,17858,105)+buf_set_byte(b,17859,115)+buf_set_byte(b,17860,116)+buf_set_byte(b,17862,118)+buf_set_byte(b,17863,101)+buf_set_byte(b,17864,114)+buf_set_byte(b,17865,105)+buf_set_byte(b,17866,102)+buf_set_byte(b,17867,121)+buf_set_u64(b,17869,5927123331353567045)+buf_set_byte(b,17877,71)+buf_set_byte(b,17878,83)+buf_set_u64(b,17880,8390039475830484595)+buf_set_u64(b,17889,6874010810372289136)+buf_set_u64(b,17897,7594299760969741427)+buf_set_byte(b,17905,114)+buf_set_u64(b,17907,8462876649416043821)+buf_set_byte(b,17915,110)+buf_set_byte(b,17917,45) in b+(z&0);

effect(mmap)
fn init_pool_18(b:int)->int=let z=buf_set_u64(b,17918,3271146527273740589)+buf_set_u64(b,17926,8390039475830484595)+buf_set_byte(b,17934,115)+buf_set_u64(b,17936,5496185142009552709)+buf_set_byte(b,17944,65)+buf_set_byte(b,17945,71)+buf_set_u64(b,17947,8242762890892112757)+buf_set_u64(b,17955,3255363033680194937)+buf_set_u64(b,17963,8299401230483875689)+buf_set_u64(b,17971,8319396906064175470)+buf_set_byte(b,17979,95)+buf_set_byte(b,17980,45)+buf_set_byte(b,17981,45)+buf_set_byte(b,17982,106)+buf_set_byte(b,17983,115)+buf_set_byte(b,17984,111)+buf_set_byte(b,17985,110)+buf_set_u64(b,17987,7431003592361866069)+buf_set_byte(b,17995,115)+buf_set_byte(b,17996,95)+buf_set_byte(b,17997,115)+buf_set_byte(b,17998,121)+buf_set_byte(b,17999,109)+buf_set_byte(b,18000,115) in b+(z&0);

effect(mmap)
fn init_pool_19(b:int) -> int =
