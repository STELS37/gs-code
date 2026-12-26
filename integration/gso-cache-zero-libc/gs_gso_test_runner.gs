// Pure-GS zero-libc gs_gso_test_runner.gs (replaces gs_gso_test_runner.c)
// DET=true, INTERP=0 DYN_SEC=0 NEEDED=0, O_NOFOLLOW, envp=["PATH=", NULL].

effect(openat) fn fx_open_ro_nf(p:int) -> int = sys_openat(0 - 100, p, 131072, 0);
effect(openat) fn fx_open_wr_nf(p:int) -> int = sys_openat(0 - 100, p, 131649, 420);
effect(read)   fn fx_read(fd:int, p:int, n:int) -> int = sys_read(fd, p, n);
effect(write)  fn fx_write(fd:int, p:int, n:int) -> int = sys_write(fd, p, n);
effect(close)  fn fx_close(fd:int) -> int = sys_close(fd);
effect(ftruncate) fn fx_ftrunc(fd:int, sz:int) -> int = sys_ftruncate(fd, sz);
effect(unlink) fn fx_unlink(p:int) -> int = sys_unlink(p);
effect(symlink) fn fx_symlink(t:int, l:int) -> int = sys_symlink(t, l);
effect(proc)   fn fx_pipe2(p:int, fl:int) -> int = sys_pipe2(p, fl);
effect(proc)   fn fx_dup2(o:int, n:int) -> int = sys_dup2(o, n);
effect(proc)   fn fx_fork() -> int = sys_fork();
effect(proc)   fn fx_execve(p:int, av:int, ev:int) -> int = sys_execve(p, av, ev);
effect(proc)   fn fx_wait4(pid:int, st:int) -> int = sys_wait4(pid, st, 0, 0);
effect(exit_group) fn fx_exit(c:int) -> int = sys_exit(c);

fn wr16(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) + buf_set_byte(b, off + 1, (v >> 8) & 255);

fn wr32(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255);

fn wr64(b:int, off:int, v:int) -> int =
  buf_set_byte(b, off, v & 255) +
  buf_set_byte(b, off + 1, (v >> 8) & 255) +
  buf_set_byte(b, off + 2, (v >> 16) & 255) +
  buf_set_byte(b, off + 3, (v >> 24) & 255) +
  buf_set_byte(b, off + 4, (v >> 32) & 255) +
  buf_set_byte(b, off + 5, (v >> 40) & 255) +
  buf_set_byte(b, off + 6, (v >> 48) & 255) +
  buf_set_byte(b, off + 7, (v >> 56) & 255);

fn rd32(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24);

fn rd64(b:int, off:int) -> int =
  buf_byte(b, off) |
  (buf_byte(b, off + 1) << 8) |
  (buf_byte(b, off + 2) << 16) |
  (buf_byte(b, off + 3) << 24) |
  (buf_byte(b, off + 4) << 32) |
  (buf_byte(b, off + 5) << 40) |
  (buf_byte(b, off + 6) << 48) |
  (buf_byte(b, off + 7) << 56);

fn rotr32(x:int, n:int) -> int = ((x >> n) | (x << (32 - n))) & 4294967295;

fn init_pool_0(b:int) -> int =
  let _w0 = wr64(b, 0, 7431003592361866101) in
  let _w1 = wr64(b, 8, 7310573027411320691) in
  let _w2 = wr64(b, 16, 7308900695977981043) in
  let _w3 = wr64(b, 24, 3255293729936060018) in
  let _w4 = wr64(b, 32, 3255394880643621219) in
  let _w5 = wr64(b, 40, 3277620408738539884) in
  let _w6 = wr64(b, 48, 4332574392190333741) in
  let _w7 = wr64(b, 56, 7886994956616100965) in
  let _w8 = wr64(b, 64, 5211862480628366960) in
  let _w9 = wr64(b, 72, 7521962881226440765) in
  let _w10 = wr64(b, 80, 7741240722831769701) in
  let _w11 = wr64(b, 88, 7599106584123306597) in
  let _w12 = wr64(b, 96, 2329296972260861300) in
  let _w13 = wr64(b, 104, 2305878521232311808) in
  let _w14 = wr64(b, 112, 8243029878374692207) in
  let _w15 = wr64(b, 120, 2305894686427987314) in
  let _w16 = wr64(b, 128, 6000765072842113360) in
  let _w17 = wr64(b, 136, 19510074934309199) in
  let _w18 = wr64(b, 144, 7494123260707235190) in
  let _w19 = wr64(b, 152, 7782353632596882273) in
  let _w20 = wr64(b, 160, 8459852891743284841) in
  let _w21 = wr64(b, 168, 31362935228465267) in
  let _w22 = wr64(b, 176, 7061644633962537216) in
  let _w23 = wr64(b, 184, 106652634341986) in
  let _w24 = wr64(b, 192, 53005002960486) in
  let _w25 = wr64(b, 200, 7022800909452640307) in
  let _w26 = wr64(b, 208, 31370609412041068) in
  let _w27 = wr64(b, 216, 7310010030045815158) in
  let _w28 = wr64(b, 224, 7017171648074165868) in
  let _w29 = wr64(b, 232, 7434989339192421732) in
  let _w30 = wr64(b, 240, 7164793191625944947) in
  let _w31 = wr64(b, 248, 7596558823523051310) in
  let _w32 = wr64(b, 256, 8751338979588517488) in
  let _w33 = wr64(b, 264, 7593632400377589357) in
  let _w34 = wr64(b, 272, 7017171648074165863) in
  let _w35 = wr64(b, 280, 7998515479653018468) in
  let _w36 = wr64(b, 288, 5116211718135898735) in
  let _w37 = wr64(b, 296, 4992314134522449747) in
  let _w38 = wr64(b, 304, 4995722638031669087) in
  let _w39 = wr64(b, 312, 7809652972238099539) in
  let _w40 = wr64(b, 320, 7310010077373490281) in
  let _w41 = wr64(b, 328, 6876545833163255660) in
  let _w42 = wr64(b, 336, 7022800884555670633) in
  let _w43 = wr64(b, 344, 7526756838665382252) in
  let _w44 = wr64(b, 352, 32478952532832863) in
  let _w45 = wr64(b, 360, 3904969849187362162) in
  let _w46 = wr64(b, 368, 8747515947593590784) in
  let _w47 = wr64(b, 376, 34186468421365855) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_1(b:int) -> int =
  let _w0 = wr64(b, 384, 7308039709486440803) in
  let _w1 = wr64(b, 392, 7088498023839317369) in
  let _w2 = wr64(b, 400, 7163370350453941345) in
  let _w3 = wr64(b, 408, 5134470121741435392) in
  let _w4 = wr64(b, 416, 8385534716522021705) in
  let _w5 = wr64(b, 424, 7234316338069402994) in
  let _w6 = wr64(b, 432, 32199629150185567) in
  let _w7 = wr64(b, 440, 4995689643993551444) in
  let _w8 = wr64(b, 448, 5928219531629059908) in
  let _w9 = wr64(b, 456, 7596559231409810944) in
  let _w10 = wr64(b, 464, 8746395506338787440) in
  let _w11 = wr64(b, 472, 6431509705476108140) in
  let _w12 = wr64(b, 480, 4704101479420612428) in
  let _w13 = wr64(b, 488, 5571877760646133042) in
  let _w14 = wr64(b, 496, 7450482106045781057) in
  let _w15 = wr64(b, 504, 7741240723910521695) in
  let _w16 = wr64(b, 512, 8028911461410500191) in
  let _w17 = wr64(b, 520, 5719376111390883959) in
  let _w18 = wr64(b, 528, 5641123903353085778) in
  let _w19 = wr64(b, 536, 8534144716578357323) in
  let _w20 = wr64(b, 544, 3773846589189354085) in
  let _w21 = wr64(b, 552, 6868905612695202157) in
  let _w22 = wr64(b, 560, 4997387358732375631) in
  let _w23 = wr64(b, 568, 7308779529966531679) in
  let _w24 = wr64(b, 576, 6873459967646654311) in
  let _w25 = wr64(b, 584, 7236837561113796962) in
  let _w26 = wr64(b, 592, 4782615337151844864) in
  let _w27 = wr64(b, 600, 19226375120438337) in
  let _w28 = wr64(b, 608, 8028903777596040558) in
  let _w29 = wr64(b, 616, 4995055359483666275) in
  let _w30 = wr64(b, 624, 18664550782160716) in
  let _w31 = wr64(b, 632, 6875134476509734254) in
  let _w32 = wr64(b, 640, 7596833048393379941) in
  let _w33 = wr64(b, 648, 4683858388828908915) in
  let _w34 = wr64(b, 656, 5207092800350275906) in
  let _w35 = wr64(b, 664, 4851574498950466911) in
  let _w36 = wr64(b, 672, 7017276067084632136) in
  let _w37 = wr64(b, 680, 7016436040418287460) in
  let _w38 = wr64(b, 688, 28539402386891886) in
  let _w39 = wr64(b, 696, 7782342697539219820) in
  let _w40 = wr64(b, 704, 3633279478058659378) in
  let _w41 = wr64(b, 712, 8461982703529963117) in
  let _w42 = wr64(b, 720, 7955998168237170548) in
  let _w43 = wr64(b, 728, 7237123382950850304) in
  let _w44 = wr64(b, 736, 7953758265532834350) in
  let _w45 = wr64(b, 744, 7020267894377557554) in
  let _w46 = wr64(b, 752, 32783537688883822) in
  let _w47 = wr64(b, 760, 8315666310121025141) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_2(b:int) -> int =
  let _w0 = wr64(b, 768, 8392585648492314735) in
  let _w1 = wr64(b, 776, 8679613442390519040) in
  let _w2 = wr64(b, 784, 3328841153454932084) in
  let _w3 = wr64(b, 792, 3344875368550986599) in
  let _w4 = wr64(b, 800, 3630586772153727092) in
  let _w5 = wr64(b, 808, 8029756509262145326) in
  let _w6 = wr64(b, 816, 7022238219214532194) in
  let _w7 = wr64(b, 824, 7854400291577163885) in
  let _w8 = wr64(b, 832, 8751339001148092020) in
  let _w9 = wr64(b, 840, 31370609411972973) in
  let _w10 = wr64(b, 848, 8286751375055811437) in
  let _w11 = wr64(b, 856, 8392585648357207417) in
  let _w12 = wr64(b, 864, 5641123980494718720) in
  let _w13 = wr64(b, 872, 4995142087487931723) in
  let _w14 = wr64(b, 880, 17261595218760799) in
  let _w15 = wr64(b, 888, 8032016413611682156) in
  let _w16 = wr64(b, 896, 6877959178085229407) in
  let _w17 = wr64(b, 904, 7741253900694481775) in
  let _w18 = wr64(b, 912, 7306086967034396019) in
  let _w19 = wr64(b, 920, 8317708033332359997) in
  let _w20 = wr64(b, 928, 7810774611317046644) in
  let _w21 = wr64(b, 936, 7955890436800996207) in
  let _w22 = wr64(b, 944, 7022359100883563107) in
  let _w23 = wr64(b, 952, 6874014147276529516) in
  let _w24 = wr64(b, 960, 7160553448808540531) in
  let _w25 = wr64(b, 968, 7237123382799398248) in
  let _w26 = wr64(b, 976, 8245657020379000320) in
  let _w27 = wr64(b, 984, 6873730490574009189) in
  let _w28 = wr64(b, 992, 6125014718872385907) in
  let _w29 = wr64(b, 1000, 4996264740197323342) in
  let _w30 = wr64(b, 1008, 5498686570021216068) in
  let _w31 = wr64(b, 1016, 8103493465442446848) in
  let _w32 = wr64(b, 1024, 7376726265180678508) in
  let _w33 = wr64(b, 1032, 5788607664529956718) in
  let _w34 = wr64(b, 1040, 5070847933616965964) in
  let _w35 = wr64(b, 1048, 7450482105979068238) in
  let _w36 = wr64(b, 1056, 7810774882775556703) in
  let _w37 = wr64(b, 1064, 28268896723100527) in
  let _w38 = wr64(b, 1072, 8101238457154102638) in
  let _w39 = wr64(b, 1080, 8460121161372889701) in
  let _w40 = wr64(b, 1088, 7160555617877257070) in
  let _w41 = wr64(b, 1096, 7888463075977622888) in
  let _w42 = wr64(b, 1104, 7381239670386878828) in
  let _w43 = wr64(b, 1112, 5207006107140910191) in
  let _w44 = wr64(b, 1120, 5640002410182823509) in
  let _w45 = wr64(b, 1128, 5498148934705631071) in
  let _w46 = wr64(b, 1136, 6874574879330094665) in
  let _w47 = wr64(b, 1144, 8391162021251277165) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35 + _w36 + _w37 + _w38 + _w39 + _w40 + _w41 + _w42 + _w43 + _w44 + _w45 + _w46 + _w47) != 999999999 ? b : b;
fn init_pool_3(b:int) -> int =
  let _w0 = wr64(b, 1152, 7741240723910521695) in
  let _w1 = wr64(b, 1160, 8028911461410500191) in
  let _w2 = wr64(b, 1168, 4991757837438615671) in
  let _w3 = wr64(b, 1176, 6867502693017932883) in
  let _w4 = wr64(b, 1184, 5281681509044933199) in
  let _w5 = wr64(b, 1192, 3328213113467063118) in
  let _w6 = wr64(b, 1200, 6878251650511042676) in
  let _w7 = wr64(b, 1208, 8461982699066895969) in
  let _w8 = wr64(b, 1216, 31078117844082548) in
  let _w9 = wr64(b, 1224, 7074645259417056623) in
  let _w10 = wr64(b, 1232, 3845912975185571433) in
  let _w11 = wr64(b, 1240, 6000765507171986992) in
  let _w12 = wr64(b, 1248, 6864985880937062223) in
  let _w13 = wr64(b, 1256, 6000294846702829895) in
  let _w14 = wr64(b, 1264, 8388364917739967316) in
  let _w15 = wr64(b, 1272, 7521960463210471269) in
  let _w16 = wr64(b, 1280, 8314034549200481909) in
  let _w17 = wr64(b, 1288, 7305964931145886821) in
  let _w18 = wr64(b, 1296, 5565722836459085684) in
  let _w19 = wr64(b, 1304, 7599106391307146305) in
  let _w20 = wr64(b, 1312, 6873741446044673396) in
  let _w21 = wr64(b, 1320, 7234303152485513529) in
  let _w22 = wr64(b, 1328, 7450482106786210911) in
  let _w23 = wr64(b, 1336, 7304668671278150495) in
  let _w24 = wr64(b, 1344, 8316298443456999280) in
  let _w25 = wr64(b, 1352, 4702602884250100077) in
  let _w26 = wr64(b, 1360, 4995689661457582147) in
  let _w27 = wr64(b, 1368, 6870599987257235039) in
  let _w28 = wr64(b, 1376, 7926410408595374406) in
  let _w29 = wr64(b, 1384, 7310584048296879973) in
  let _w30 = wr64(b, 1392, 7454127395585483359) in
  let _w31 = wr64(b, 1400, 6864971552892715107) in
  let _w32 = wr64(b, 1408, 7450482105962156609) in
  let _w33 = wr64(b, 1416, 8313474987809141599) in
  let _w34 = wr64(b, 1424, 7160560054501666169) in
  let _w35 = wr64(b, 1432, 1802401128) in
  (_w0 + _w1 + _w2 + _w3 + _w4 + _w5 + _w6 + _w7 + _w8 + _w9 + _w10 + _w11 + _w12 + _w13 + _w14 + _w15 + _w16 + _w17 + _w18 + _w19 + _w20 + _w21 + _w22 + _w23 + _w24 + _w25 + _w26 + _w27 + _w28 + _w29 + _w30 + _w31 + _w32 + _w33 + _w34 + _w35) != 999999999 ? b : b;
fn init_shak(b:int) -> int =
  let _k0 = wr32(b, 33024, 1116352408) in
  let _k1 = wr32(b, 33028, 1899447441) in
  let _k2 = wr32(b, 33032, 3049323471) in
  let _k3 = wr32(b, 33036, 3921009573) in
  let _k4 = wr32(b, 33040, 961987163) in
  let _k5 = wr32(b, 33044, 1508970993) in
  let _k6 = wr32(b, 33048, 2453635748) in
  let _k7 = wr32(b, 33052, 2870763221) in
  let _k8 = wr32(b, 33056, 3624381080) in
  let _k9 = wr32(b, 33060, 310598401) in
  let _k10 = wr32(b, 33064, 607225278) in
  let _k11 = wr32(b, 33068, 1426881987) in
  let _k12 = wr32(b, 33072, 1925078388) in
  let _k13 = wr32(b, 33076, 2162078206) in
  let _k14 = wr32(b, 33080, 2614888103) in
  let _k15 = wr32(b, 33084, 3248222580) in
  let _k16 = wr32(b, 33088, 3835390401) in
  let _k17 = wr32(b, 33092, 4022224774) in
  let _k18 = wr32(b, 33096, 264347078) in
  let _k19 = wr32(b, 33100, 604807628) in
  let _k20 = wr32(b, 33104, 770255983) in
  let _k21 = wr32(b, 33108, 1249150122) in
  let _k22 = wr32(b, 33112, 1555081692) in
  let _k23 = wr32(b, 33116, 1996064986) in
  let _k24 = wr32(b, 33120, 2554220882) in
  let _k25 = wr32(b, 33124, 2821834349) in
  let _k26 = wr32(b, 33128, 2952996808) in
  let _k27 = wr32(b, 33132, 3210313671) in
  let _k28 = wr32(b, 33136, 3336571891) in
  let _k29 = wr32(b, 33140, 3584528711) in
  let _k30 = wr32(b, 33144, 113926993) in
  let _k31 = wr32(b, 33148, 338241895) in
  let _k32 = wr32(b, 33152, 666307205) in
  let _k33 = wr32(b, 33156, 773529912) in
  let _k34 = wr32(b, 33160, 1294757372) in
  let _k35 = wr32(b, 33164, 1396182291) in
  let _k36 = wr32(b, 33168, 1695183700) in
  let _k37 = wr32(b, 33172, 1986661051) in
  let _k38 = wr32(b, 33176, 2177026350) in
  let _k39 = wr32(b, 33180, 2456956037) in
  let _k40 = wr32(b, 33184, 2730485921) in
  let _k41 = wr32(b, 33188, 2820302411) in
  let _k42 = wr32(b, 33192, 3259730800) in
  let _k43 = wr32(b, 33196, 3345764771) in
  let _k44 = wr32(b, 33200, 3516065817) in
  let _k45 = wr32(b, 33204, 3600352804) in
  let _k46 = wr32(b, 33208, 4094571909) in
  let _k47 = wr32(b, 33212, 275423344) in
  let _k48 = wr32(b, 33216, 430227734) in
  let _k49 = wr32(b, 33220, 506948616) in
  let _k50 = wr32(b, 33224, 659060556) in
  let _k51 = wr32(b, 33228, 883997877) in
  let _k52 = wr32(b, 33232, 958139571) in
  let _k53 = wr32(b, 33236, 1322822218) in
  let _k54 = wr32(b, 33240, 1537002063) in
  let _k55 = wr32(b, 33244, 1747873779) in
  let _k56 = wr32(b, 33248, 1955562222) in
  let _k57 = wr32(b, 33252, 2024104815) in
  let _k58 = wr32(b, 33256, 2227730452) in
  let _k59 = wr32(b, 33260, 2361852424) in
  let _k60 = wr32(b, 33264, 2428436474) in
  let _k61 = wr32(b, 33268, 2756734187) in
  let _k62 = wr32(b, 33272, 3204031479) in
  let _k63 = wr32(b, 33276, 3329325298) in
  (_k0 + _k1 + _k2 + _k3 + _k4 + _k5 + _k6 + _k7 + _k8 + _k9 + _k10 + _k11 + _k12 + _k13 + _k14 + _k15 + _k16 + _k17 + _k18 + _k19 + _k20 + _k21 + _k22 + _k23 + _k24 + _k25 + _k26 + _k27 + _k28 + _k29 + _k30 + _k31 + _k32 + _k33 + _k34 + _k35 + _k36 + _k37 + _k38 + _k39 + _k40 + _k41 + _k42 + _k43 + _k44 + _k45 + _k46 + _k47 + _k48 + _k49 + _k50 + _k51 + _k52 + _k53 + _k54 + _k55 + _k56 + _k57 + _k58 + _k59 + _k60 + _k61 + _k62 + _k63) != 999999999 ? b : b;

fn step_copy_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, buf_byte(b, rd64(b, 8192) + i))
in _sr != 999999999 ? b : b;

fn copy_mem(b:int, dst:int, src:int, n:int) -> int =
  n <= 0 ? 0 : (
    let z = wr64(b, 8200, dst) + wr64(b, 8192, src) in
    let z1 = z != 999999999 ? iterate(step_copy_mem, n, b) : 0 in
    z1 != 999999999 ? n : 0
  );

fn step_zero_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, 0)
in _sr != 999999999 ? b : b;

fn step_fill_mem(b:int, i:int) -> int =
let _sr = buf_set_byte(b, rd64(b, 8200) + i, rd64(b, 8264))
in _sr != 999999999 ? b : b;

fn fill_mem(b:int, dst:int, n:int, val:int) -> int =
  n <= 0 ? 0 : (
    let z = wr64(b, 8200, dst) + wr64(b, 8264, val) in
    let z1 = z != 999999999 ? iterate(step_fill_mem, n, b) : 0 in
    z1 != 999999999 ? n : 0
  );

fn step_sha_w_init(b:int, i:int) -> int =
let _sr = (
  let bo = 34816 + i * 4 in
  let v = (buf_byte(b, bo) << 24) | (buf_byte(b, bo + 1) << 16) | (buf_byte(b, bo + 2) << 8) | buf_byte(b, bo + 3) in
  wr32(b, 33312 + i * 4, v)
) in _sr != 999999999 ? b : b;

fn step_sha_w_ext(b:int, idx:int) -> int =
let _sr = (
  let i = idx + 16 in
  let wm15 = rd32(b, 33312 + (i - 15) * 4) in
  let wm2 = rd32(b, 33312 + (i - 2) * 4) in
  let s0 = rotr32(wm15, 7) ^ rotr32(wm15, 18) ^ (wm15 >> 3) in
  let s1 = rotr32(wm2, 17) ^ rotr32(wm2, 19) ^ (wm2 >> 10) in
  let v = (rd32(b, 33312 + (i - 16) * 4) + s0 + rd32(b, 33312 + (i - 7) * 4) + s1) & 4294967295 in
  wr32(b, 33312 + i * 4, v)
) in _sr != 999999999 ? b : b;

fn step_sha_round(b:int, i:int) -> int =
let _sr = (
  let a = rd32(b, 33280) in
  let b0 = rd32(b, 33280 + 4) in
  let c = rd32(b, 33280 + 8) in
  let d = rd32(b, 33280 + 12) in
  let e = rd32(b, 33280 + 16) in
  let f = rd32(b, 33280 + 20) in
  let g = rd32(b, 33280 + 24) in
  let h = rd32(b, 33280 + 28) in
  let s1 = rotr32(e, 6) ^ rotr32(e, 11) ^ rotr32(e, 25) in
  let ch = (e & f) ^ ((e ^ 4294967295) & g) in
  let t1 = (h + s1 + ch + rd32(b, 33024 + i * 4) + rd32(b, 33312 + i * 4)) & 4294967295 in
  let s0 = rotr32(a, 2) ^ rotr32(a, 13) ^ rotr32(a, 22) in
  let mj = (a & b0) ^ (a & c) ^ (b0 & c) in
  let t2 = (s0 + mj) & 4294967295 in
  wr32(b, 33280 + 28, g) +
  wr32(b, 33280 + 24, f) +
  wr32(b, 33280 + 20, e) +
  wr32(b, 33280 + 16, (d + t1) & 4294967295) +
  wr32(b, 33280 + 12, c) +
  wr32(b, 33280 + 8, b0) +
  wr32(b, 33280 + 4, a) +
  wr32(b, 33280, (t1 + t2) & 4294967295)
) in _sr != 999999999 ? b : b;

fn step_sha_out(b:int, i:int) -> int =
let _sr = (
  let v = rd32(b, 33280 + i * 4) in
  buf_set_byte(b, 33568 + i * 4, (v >> 24) & 255) +
  buf_set_byte(b, 33568 + i * 4 + 1, (v >> 16) & 255) +
  buf_set_byte(b, 33568 + i * 4 + 2, (v >> 8) & 255) +
  buf_set_byte(b, 33568 + i * 4 + 3, v & 255)
) in _sr != 999999999 ? b : b;

fn step_hex32(b:int, i:int) -> int =
let _sr = (
  let v = buf_byte(b, 33568 + i) in
  let hi = (v >> 4) & 15 in
  let lo = v & 15 in
  let hc = hi < 10 ? (48 + hi) : (87 + hi) in
  let lc = lo < 10 ? (48 + lo) : (87 + lo) in
  buf_set_byte(b, rd64(b, 8200) + i * 2, hc) +
  buf_set_byte(b, rd64(b, 8200) + i * 2 + 1, lc)
) in _sr != 999999999 ? b : b;

fn hex_encode_32(b:int, dst_off:int) -> int =
  let z = wr64(b, 8200, dst_off) in
  let z1 = z != 999999999 ? iterate(step_hex32, 32, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst_off + 64, 0) : 0 in
  z2 != 999999999 ? 64 : 0;

fn step_sha_copy_in(b:int, i:int) -> int =
let _sr = buf_set_byte(b, 34816 + i, buf_byte(b, rd64(b, 8424) + i))
in _sr != 999999999 ? b : b;

fn step_sha_zero_pad(b:int, i:int) -> int =
let _sr = buf_set_byte(b, 34816 + i, 0)
in _sr != 999999999 ? b : b;

fn sha256_small(b:int, src_off:int, ln:int) -> int =
  let z0 = wr32(b, 33280, 1779033703) + wr32(b, 33280+4, 3144134277) +
           wr32(b, 33280+8, 1013904242) + wr32(b, 33280+12, 2773480762) +
           wr32(b, 33280+16, 1359893119) + wr32(b, 33280+20, 2600822924) +
           wr32(b, 33280+24, 528734635) + wr32(b, 33280+28, 1541459225) in
  let z1 = z0 != 999999999 ? iterate(step_sha_zero_pad, 128, b) : 0 in
  let z2 = z1 != 999999999 ? (wr64(b, 8424, src_off) + iterate(step_sha_copy_in, ln, b)) : 0 in
  let z3 = z2 != 999999999 ? buf_set_byte(b, 34816 + ln, 128) : 0 in
  let blks = ln + 9 <= 64 ? 1 : 2 in
  let tot = blks * 64 in
  let bits = ln * 8 in
  let z4 = z3 != 999999999 ? (
    buf_set_byte(b, 34816 + tot - 1, bits & 255) +
    buf_set_byte(b, 34816 + tot - 2, (bits >> 8) & 255) +
    buf_set_byte(b, 34816 + tot - 3, (bits >> 16) & 255) +
    buf_set_byte(b, 34816 + tot - 4, (bits >> 24) & 255)
  ) : 0 in
  let s0 = z4 != 999999999 ? (
    let h0 = rd32(b, 33280) in let h1 = rd32(b, 33280+4) in
    let h2 = rd32(b, 33280+8) in let h3 = rd32(b, 33280+12) in
    let h4 = rd32(b, 33280+16) in let h5 = rd32(b, 33280+20) in
    let h6 = rd32(b, 33280+24) in let h7 = rd32(b, 33280+28) in
    let hg = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 in
    let w1 = hg != 999999999 ? iterate(step_sha_w_init, 16, b) : 0 in
    let w2 = w1 != 999999999 ? iterate(step_sha_w_ext, 48, b) : 0 in
    let r1 = w2 != 999999999 ? iterate(step_sha_round, 64, b) : 0 in
    r1 != 999999999 ? (
      wr32(b, 33280, (h0 + rd32(b, 33280)) & 4294967295) +
      wr32(b, 33280+4, (h1 + rd32(b, 33280+4)) & 4294967295) +
      wr32(b, 33280+8, (h2 + rd32(b, 33280+8)) & 4294967295) +
      wr32(b, 33280+12, (h3 + rd32(b, 33280+12)) & 4294967295) +
      wr32(b, 33280+16, (h4 + rd32(b, 33280+16)) & 4294967295) +
      wr32(b, 33280+20, (h5 + rd32(b, 33280+20)) & 4294967295) +
      wr32(b, 33280+24, (h6 + rd32(b, 33280+24)) & 4294967295) +
      wr32(b, 33280+28, (h7 + rd32(b, 33280+28)) & 4294967295)
    ) : 0
  ) : 0 in
  let s1 = (s0 != 999999999 && blks == 2) ? (
    let c1 = wr64(b, 8200, 34816) + wr64(b, 8192, 34816 + 64) in
    let c2 = c1 != 999999999 ? iterate(step_copy_mem, 64, b) : 0 in
    let h0 = rd32(b, 33280) in let h1 = rd32(b, 33280+4) in
    let h2 = rd32(b, 33280+8) in let h3 = rd32(b, 33280+12) in
    let h4 = rd32(b, 33280+16) in let h5 = rd32(b, 33280+20) in
    let h6 = rd32(b, 33280+24) in let h7 = rd32(b, 33280+28) in
    let hg = h0 + h1 + h2 + h3 + h4 + h5 + h6 + h7 in
    let w1 = (c2 != 999999999 && hg != 999999999) ? iterate(step_sha_w_init, 16, b) : 0 in
    let w2 = w1 != 999999999 ? iterate(step_sha_w_ext, 48, b) : 0 in
    let r1 = w2 != 999999999 ? iterate(step_sha_round, 64, b) : 0 in
    r1 != 999999999 ? (
      wr32(b, 33280, (h0 + rd32(b, 33280)) & 4294967295) +
      wr32(b, 33280+4, (h1 + rd32(b, 33280+4)) & 4294967295) +
      wr32(b, 33280+8, (h2 + rd32(b, 33280+8)) & 4294967295) +
      wr32(b, 33280+12, (h3 + rd32(b, 33280+12)) & 4294967295) +
      wr32(b, 33280+16, (h4 + rd32(b, 33280+16)) & 4294967295) +
      wr32(b, 33280+20, (h5 + rd32(b, 33280+20)) & 4294967295) +
      wr32(b, 33280+24, (h6 + rd32(b, 33280+24)) & 4294967295) +
      wr32(b, 33280+28, (h7 + rd32(b, 33280+28)) & 4294967295)
    ) : 0
  ) : s0 in
  s1 != 999999999 ? iterate(step_sha_out, 8, b) : 0;

effect(write)
fn put_s(b:int, fd:int, off:int, ln:int) -> int =
  ln <= 0 ? 0 : fx_write(fd, b + off, ln);

fn step_u64_fmt(b:int, i:int) -> int =
let _sr = (
  let v = rd64(b, 8408) in
  v == 0 ? 0 : (
    let cnt = rd64(b, 8416) in
    let w1 = buf_set_byte(b, 32768 + cnt, 48 + (v % 10)) in
    let w2 = w1 != 999999999 ? wr64(b, 8416, cnt + 1) : 0 in
    w2 != 999999999 ? wr64(b, 8408, v / 10) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_u64_rev(b:int, i:int) -> int =
let _sr = (
  let cnt = rd64(b, 8416) in
  buf_set_byte(b, 32832 + i, buf_byte(b, 32768 + cnt - 1 - i))
) in _sr != 999999999 ? b : b;

effect(write)
fn put_u64(b:int, fd:int, v:int) -> int =
  v == 0 ? (
    let w = buf_set_byte(b, 32832, 48) in
    w != 999999999 ? fx_write(fd, b + 32832, 1) : 0
  ) : (
    let z = wr64(b, 8408, v) + wr64(b, 8416, 0) in
    let z1 = z != 999999999 ? iterate(step_u64_fmt, 24, b) : 0 in
    let cnt = z1 != 999999999 ? rd64(b, 8416) : 0 in
    let z2 = z1 != 999999999 ? iterate(step_u64_rev, cnt, b) : 0 in
    z2 != 999999999 ? fx_write(fd, b + 32832, cnt) : 0
  );

fn step_copy_argv(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let c = cli_argv_byte(rd64(b, 8256), i) in
    let w = buf_set_byte(b, rd64(b, 8200) + i, c) in
    c == 0 ? (w + wr64(b, 8264, i) + wr64(b, 8224, 1)) : w
  )
) in _sr != 999999999 ? b : b;

fn copy_argv(b:int, idx:int, dst:int) -> int =
  let z = wr64(b, 8256, idx) + wr64(b, 8200, dst) + wr64(b, 8224, 0) + wr64(b, 8264, 0) in
  let z1 = z != 999999999 ? iterate(step_copy_argv, 510, b) : 0 in
  let z2 = z1 != 999999999 ? buf_set_byte(b, dst + 510, 0) : 0 in
  z2 != 999999999 ? rd64(b, 8264) : 0;

fn step_seq(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let ca = buf_byte(b, rd64(b, 8232) + i) in
    let cb = buf_byte(b, rd64(b, 8240) + i) in
    ca != cb ? (wr64(b, 8248, 0) + wr64(b, 8224, 1)) : (
      ca == 0 ? wr64(b, 8224, 1) : 0
    )
  )
) in _sr != 999999999 ? b : b;

fn s_eq(b:int, a:int, c:int) -> int =
  let z = wr64(b, 8232, a) + wr64(b, 8240, c) + wr64(b, 8248, 1) + wr64(b, 8224, 0) in
  let z1 = z != 999999999 ? iterate(step_seq, 512, b) : 0 in
  z1 != 999999999 ? rd64(b, 8248) : 0;

fn step_cstr_copy(b:int, k:int) -> int =
let _sr = (
  rd64(b, 8224) != 0 ? 0 : (
    let pos = rd64(b, 8208) in
    pos >= rd64(b, 8216) ? wr64(b, 8224, 1) : (
      let c = buf_byte(b, rd64(b, 8192) + k) in
      c == 0 ? wr64(b, 8224, 1) : (
        buf_set_byte(b, rd64(b, 8200) + pos, c) + wr64(b, 8208, pos + 1)
      )
    )
  )
) in _sr != 999999999 ? b : b;

fn pjoin(b:int, dst:int, dir_off:int, name_off:int) -> int =
  let z0 = wr64(b, 8192, dir_off) + wr64(b, 8200, dst) + wr64(b, 8208, 0) + wr64(b, 8216, 510) + wr64(b, 8224, 0) in
  let z1 = z0 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i1 = z1 != 999999999 ? rd64(b, 8208) : 0 in
  let z2 = (i1 > 0 && buf_byte(b, dst + i1 - 1) != 47) ? (
    buf_set_byte(b, dst + i1, 47) + wr64(b, 8208, i1 + 1)
  ) : wr64(b, 8208, i1) in
  let z3 = z2 != 999999999 ? (wr64(b, 8192, name_off) + wr64(b, 8224, 0)) : 0 in
  let z4 = z3 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  let i2 = z4 != 999999999 ? rd64(b, 8208) : 0 in
  let z5 = z4 != 999999999 ? buf_set_byte(b, dst + i2, 0) : 0 in
  z5 != 999999999 ? i2 : 0;

fn append_cstr_man(b:int, src_off:int) -> int =
  let z0 = wr64(b, 8192, src_off) + wr64(b, 8200, 65536) + wr64(b, 8208, rd64(b, 8432)) + wr64(b, 8216, 65500) + wr64(b, 8224, 0) in
  let z1 = z0 != 999999999 ? iterate(step_cstr_copy, 510, b) : 0 in
  z1 != 999999999 ? wr64(b, 8432, rd64(b, 8208)) : 0;

fn append_byte_man(b:int, c:int) -> int =
  let mp = rd64(b, 8432) in
  buf_set_byte(b, 65536 + mp, c) + wr64(b, 8432, mp + 1);

fn step_contains_in(b:int, j:int) -> int =
let _sr = (
  rd64(b, 8248) == 0 ? 0 : (
    buf_byte(b, rd64(b, 8344) + rd64(b, 8360) + j) != buf_byte(b, rd64(b, 8368) + j) ? wr64(b, 8248, 0) : 0
  )
) in _sr != 999999999 ? b : b;

fn step_contains_out(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8384) != 0 ? 0 : (
    let nl = rd64(b, 8376) in
    (i + nl > rd64(b, 8352)) ? 0 : (
      let z0 = wr64(b, 8360, i) + wr64(b, 8248, 1) in
      let z1 = z0 != 999999999 ? iterate(step_contains_in, nl, b) : 0 in
      (z1 != 999999999 && rd64(b, 8248) == 1) ? wr64(b, 8384, 1) : 0
    )
  )
) in _sr != 999999999 ? b : b;

fn has_sub(b:int, hoff:int, hlen:int, noff:int, nlen:int) -> int =
  nlen == 0 ? 1 : (
    nlen > hlen ? 0 : (
      let z0 = wr64(b, 8344, hoff) + wr64(b, 8352, hlen) + wr64(b, 8368, noff) + wr64(b, 8376, nlen) + wr64(b, 8384, 0) in
      let z1 = z0 != 999999999 ? iterate(step_contains_out, hlen - nlen + 1, b) : 0 in
      z1 != 999999999 ? rd64(b, 8384) : 0
    )
  );

effect(read)
fn step_read_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8296) != 0 ? 0 : (
    let got = rd64(b, 8280) in
    let cap = rd64(b, 8288) in
    got >= cap ? wr64(b, 8296, 1) : (
      let r = fx_read(rd64(b, 8272), b + rd64(b, 8304) + got, cap - got) in
      r <= 0 ? wr64(b, 8296, 1) : wr64(b, 8280, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, read, close)
fn read_file(b:int, path_off:int, buf_off:int, cap:int) -> int =
  let fd = fx_open_ro_nf(b + path_off) in
  fd < 0 ? 0 : (
    let z0 = wr64(b, 8272, fd) + wr64(b, 8304, buf_off) + wr64(b, 8280, 0) + wr64(b, 8288, cap) + wr64(b, 8296, 0) in
    let z1 = z0 != 999999999 ? iterate(step_read_buf, 128, b) : 0 in
    let got = z1 != 999999999 ? rd64(b, 8280) : 0 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    cl != 999999999 ? got : 0
  );

effect(write)
fn step_write_buf(b:int, i:int) -> int =
let _sr = (
  rd64(b, 8296) != 0 ? 0 : (
    let got = rd64(b, 8280) in
    let tot = rd64(b, 8320) in
    got >= tot ? wr64(b, 8296, 1) : (
      let r = fx_write(rd64(b, 8272), b + rd64(b, 8312) + got, tot - got) in
      r <= 0 ? wr64(b, 8296, 2) : wr64(b, 8280, got + r)
    )
  )
) in _sr != 999999999 ? b : b;

effect(openat, write, close, unlink)
fn write_file(b:int, path_off:int, buf_off:int, length:int) -> int =
  let u = fx_unlink(b + path_off) in
  let fd = u != 999999999 ? fx_open_wr_nf(b + path_off) : (0 - 1) in
  fd < 0 ? 0 : (
    let z0 = wr64(b, 8272, fd) + wr64(b, 8312, buf_off) + wr64(b, 8320, length) + wr64(b, 8280, 0) + wr64(b, 8296, 0) in
    let z1 = z0 != 999999999 ? iterate(step_write_buf, 128, b) : 0 in
    let cl = z1 != 999999999 ? fx_close(fd) : 0 in
    cl != 999999999 ? 1 : 0
  );

fn step_diff_bytes(b:int, i:int) -> int =
let _sr = (
  buf_byte(b, 40960 + i) != buf_byte(b, 45056 + i) ? wr64(b, 8464, 1) : 0
) in _sr != 999999999 ? b : b;

effect(openat, read, close)
fn files_diff(b:int, pa:int, pb:int) -> int =
  let na = read_file(b, pa, 40960, 4096) in
  let nb = wr64(b, 8448, na) != 999999999 ? read_file(b, pb, 45056, 4096) : 0 in
  let n0 = rd64(b, 8448) in
  n0 != nb ? 1 : (
    let z0 = wr64(b, 8464, 0) in
    let z1 = z0 != 999999999 ? iterate(step_diff_bytes, n0, b) : 0 in
    z1 != 999999999 ? rd64(b, 8464) : 0
  );

effect(read, close, proc)
fn run_bin(b:int, exe_off:int) -> int =
  let z0 = wr64(b, 8328, 0) + wr64(b, 8336, 0) + wr64(b, 12608, b + 68) + wr64(b, 12608+8, 0) in
  let p1 = z0 != 999999999 ? fx_pipe2(b + 12288, 0) : (0 - 1) in
  p1 < 0 ? (0 - 1) : (
    let p2 = fx_pipe2(b + 12304, 0) in
    p2 < 0 ? (
      let _c = fx_close(rd32(b, 12288)) + fx_close(rd32(b, 12288+4)) in
      _c != 999999999 ? (0 - 1) : (0 - 1)
    ) : (
      let o0 = rd32(b, 12288) in
      let o1 = rd32(b, 12288+4) in
      let e0 = rd32(b, 12304) in
      let e1 = rd32(b, 12304+4) in
      let pid = fx_fork() in
      pid < 0 ? (0 - 1) : (
        pid == 0 ? (
          let c1 = fx_close(o0) in
          let c2 = c1 != 999999999 ? fx_close(e0) : 0 in
          let c3 = c2 != 999999999 ? fx_dup2(o1, 1) : 0 in
          let c4 = c3 != 999999999 ? fx_dup2(e1, 2) : 0 in
          let c5 = c4 != 999999999 ? fx_close(o1) : 0 in
          let c6 = c5 != 999999999 ? fx_close(e1) : 0 in
          let ex = c6 != 999999999 ? fx_execve(b + exe_off, b + 12352, b + 12608) : 0 in
          ex != 999999999 ? fx_exit(127) : 127
        ) : (
          let c1 = fx_close(o1) in
          let c2 = c1 != 999999999 ? fx_close(e1) : 0 in
          let d1 = c2 != 999999999 ? (wr64(b, 8272, o0) + wr64(b, 8304, 24576) + wr64(b, 8280, 0) + wr64(b, 8288, 4095) + wr64(b, 8296, 0)) : 0 in
          let d2 = d1 != 999999999 ? iterate(step_read_buf, 64, b) : 0 in
          let olen = d2 != 999999999 ? rd64(b, 8280) : 0 in
          let d3 = d2 != 999999999 ? (wr64(b, 8328, olen) + buf_set_byte(b, 24576 + olen, 0)) : 0 in
          let d4 = d3 != 999999999 ? (wr64(b, 8272, e0) + wr64(b, 8304, 28672) + wr64(b, 8280, 0) + wr64(b, 8288, 4095) + wr64(b, 8296, 0)) : 0 in
          let d5 = d4 != 999999999 ? iterate(step_read_buf, 64, b) : 0 in
          let elen = d5 != 999999999 ? rd64(b, 8280) : 0 in
          let d6 = d5 != 999999999 ? (wr64(b, 8336, elen) + buf_set_byte(b, 28672 + elen, 0)) : 0 in
          let cl1 = d6 != 999999999 ? fx_close(o0) : 0 in
          let cl2 = cl1 != 999999999 ? fx_close(e0) : 0 in
          let zs = cl2 != 999999999 ? wr64(b, 12320, 0) : 0 in
          let wr = zs != 999999999 ? fx_wait4(pid, b + 12320) : (0 - 1) in
          wr < 0 ? (0 - 1) : (
            let st = rd32(b, 12320) in
            (st & 127) == 0 ? ((st >> 8) & 255) : (0 - 1)
          )
        )
      )
    )
  );

effect(write)
fn chk(b:int, noff:int, nlen:int, cond:int) -> int =
  let t1 = wr64(b, 8400, rd64(b, 8400) + 1) in
  cond != 0 ? (
    let p1 = t1 != 999999999 ? wr64(b, 8392, rd64(b, 8392) + 1) : 0 in
    let w1 = p1 != 999999999 ? put_s(b, 1, 99, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 1, noff, nlen) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 1, 123, 1) : 0 in
    w3 != 999999999 ? 1 : 1
  ) : (
    let w1 = t1 != 999999999 ? put_s(b, 2, 105, 5) : 0 in
    let w2 = w1 != 999999999 ? put_s(b, 2, noff, nlen) : 0 in
    let w3 = w2 != 999999999 ? put_s(b, 2, 111, 5) : 0 in
    let w4 = w3 != 999999999 ? put_s(b, 2, 24576, rd64(b, 8328)) : 0 in
    let w5 = w4 != 999999999 ? put_s(b, 2, 117, 5) : 0 in
    let w6 = w5 != 999999999 ? put_s(b, 2, 28672, rd64(b, 8336)) : 0 in
    let w7 = w6 != 999999999 ? put_s(b, 2, 123, 1) : 0 in
    w7 != 999999999 ? 0 : 0
  );

effect(write)
fn emit_sum(b:int, pfx_off:int, pfx_len:int) -> int =
  let p = rd64(b, 8392) in
  let t = rd64(b, 8400) in
  let w0 = put_s(b, 1, pfx_off, pfx_len) in
  let w1 = w0 != 999999999 ? put_u64(b, 1, p) : 0 in
  let w2 = w1 != 999999999 ? put_s(b, 1, 125, 1) : 0 in
  let w3 = w2 != 999999999 ? put_u64(b, 1, t) : 0 in
  let w4 = w3 != 999999999 ? put_s(b, 1, 127, 6) : 0 in
  w4 != 999999999 ? (p == t ? 0 : 1) : 1;

fn pack_reloc(b:int, roff:int, off:int, kind:int, sec:int, sym:int, add:int) -> int =
  wr32(b, roff, off) + wr16(b, roff + 4, kind) + wr16(b, roff + 6, sec) + wr32(b, roff + 8, sym) + wr32(b, roff + 12, add);

fn make_gso(b:int, magic_off:int, flags:int, epoch:int, fn_id:int, code_off:int, clen:int, rel_off:int, rlen:int, k_off:int, klen:int, bad_sha:int) -> int =
  let z0 = wr64(b, 8200, 36864) + iterate(step_zero_mem, 160, b) in
  let m0 = z0 != 999999999 ? copy_mem(b, 36864, magic_off, 4) : 0 in
  let h0 = m0 != 999999999 ? (wr16(b, 36864+4, 1) + wr16(b, 36864+6, flags) + wr32(b, 36864+8, epoch) + wr32(b, 36864+12, fn_id)) : 0 in
  let f1 = h0 != 999999999 ? fill_mem(b, 36864+16, 32, 17) : 0 in
  let f2 = f1 != 999999999 ? fill_mem(b, 36864+48, 32, 34) : 0 in
  let f3 = f2 != 999999999 ? fill_mem(b, 36864+80, 32, 51) : 0 in
  let pc = f3 != 999999999 ? (clen > 0 ? copy_mem(b, 36864+160, code_off, clen) : 0) : 0 in
  let pr = pc != 999999999 ? (rlen > 0 ? copy_mem(b, 36864+160+clen, rel_off, rlen) : 0) : 0 in
  let pk = pr != 999999999 ? (klen > 0 ? copy_mem(b, 36864+160+clen+rlen, k_off, klen) : 0) : 0 in
  let sh = pk != 999999999 ? sha256_small(b, 36864+160, clen+rlen+klen) : 0 in
  let bs = (sh != 999999999 && bad_sha != 0) ? buf_set_byte(b, 33568, buf_byte(b, 33568) ^ 255) : 0 in
  let cp = bs != 999999999 ? copy_mem(b, 36864+112, 33568, 32) : 0 in
  let sz = cp != 999999999 ? (wr32(b, 36864+144, clen) + wr32(b, 36864+148, rlen) + wr32(b, 36864+152, klen) + wr32(b, 36864+156, 0)) : 0 in
  sz != 999999999 ? (160 + clen + rlen + klen) : 0;

// === --cache ===
effect(openat, read, write, close, ftruncate, unlink, symlink, proc)
fn c_part1(b:int) -> int =
  let fc = fill_mem(b, 22144, 16, 144) in
  // 1. valid_no_relocs
  let j1 = fc != 999999999 ? pjoin(b, 14336, 13824, 206) : 0 in
  let n1 = j1 != 999999999 ? make_gso(b, 134, 4, 7, 42, 22144, 16, 0, 0, 170, 6, 0) : 0 in
  let w1 = n1 != 999999999 ? write_file(b, 14336, 36864, n1) : 0 in
  let sh = w1 != 999999999 ? sha256_small(b, 36864+160, 22) : 0 in
  let hx = sh != 999999999 ? hex_encode_32(b, 33632) : 0 in
  let a1 = hx != 999999999 ? (wr64(b, 12352, b+13312) + wr64(b, 12352+8, b+144) + wr64(b, 12352+16, b+14336) + wr64(b, 12352+24, b+202) + wr64(b, 12352+32, 0)) : 0 in
  let r1 = a1 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k1 = chk(b, 317, 15, (r1 == 0 && has_sub(b, 24576, rd64(b, 8328), 33632, 64) == 1 && has_sub(b, 24576, rd64(b, 8328), 333, 8) == 1) ? 1 : 0) in
  // 2. valid_with_relocs
  let pr2 = k1 != 999999999 ? pack_reloc(b, 22272, 1, 1, 0, 99, 0) : 0 in
  let j2 = pr2 != 999999999 ? pjoin(b, 14848, 13824, 216) : 0 in
  let n2 = j2 != 999999999 ? make_gso(b, 134, 1, 7, 42, 22144, 16, 22272, 16, 170, 6, 0) : 0 in
  let w2 = n2 != 999999999 ? write_file(b, 14848, 36864, n2) : 0 in
  let a2 = w2 != 999999999 ? wr64(b, 12352+16, b+14848) : 0 in
  let r2 = a2 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k2 = chk(b, 342, 17, (r2 == 0 && has_sub(b, 24576, rd64(b, 8328), 360, 8) == 1) ? 1 : 0) in
  // 3. hashkey_parity
  let a3 = k2 != 999999999 ? (wr64(b, 12352+8, b+151) + wr64(b, 12352+16, b+14336) + wr64(b, 12352+24, b+200)) : 0 in
  let r3 = a3 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k3 = chk(b, 369, 14, (r3 == 0 && has_sub(b, 24576, rd64(b, 8328), 384, 10) == 1) ? 1 : 0) in
  // 4. neg_bad_magic
  let j4 = k3 != 999999999 ? pjoin(b, 14848, 13824, 230) : 0 in
  let n4 = j4 != 999999999 ? make_gso(b, 139, 4, 7, 42, 22144, 16, 0, 0, 170, 6, 0) : 0 in
  let w4 = n4 != 999999999 ? write_file(b, 14848, 36864, n4) : 0 in
  let a4 = w4 != 999999999 ? (wr64(b, 12352+8, b+144) + wr64(b, 12352+16, b+14848) + wr64(b, 12352+24, b+202)) : 0 in
  let r4 = a4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k4 = chk(b, 395, 13, (r4 == 20 && has_sub(b, 28672, rd64(b, 8336), 409, 9) == 1) ? 1 : 0) in
  // 5. neg_truncated_header
  let j5 = k4 != 999999999 ? pjoin(b, 14848, 13824, 243) : 0 in
  let w5 = j5 != 999999999 ? write_file(b, 14848, 134, 4) : 0 in
  let r5 = w5 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k5 = chk(b, 419, 20, (r5 == 13 && has_sub(b, 28672, rd64(b, 8336), 440, 16) == 1) ? 1 : 0) in
  // 6. neg_flipped_payload
  let j6 = k5 != 999999999 ? pjoin(b, 14848, 13824, 253) : 0 in
  let n6 = j6 != 999999999 ? make_gso(b, 134, 4, 7, 42, 22144, 16, 0, 0, 170, 6, 1) : 0 in
  let w6 = n6 != 999999999 ? write_file(b, 14848, 36864, n6) : 0 in
  let r6 = w6 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 457, 19, (r6 == 40 && has_sub(b, 28672, rd64(b, 8336), 477, 23) == 1) ? 1 : 0);

effect(openat, read, write, close, ftruncate, unlink, symlink, proc)
fn c_part2(b:int) -> int =
  // 7. neg_symlink_nofollow
  let j7 = pjoin(b, 14848, 13824, 262) in
  let u7 = j7 != 999999999 ? fx_unlink(b + 14848) : 0 in
  let s7 = u7 != 999999999 ? fx_symlink(b + 14336, b + 14848) : 0 in
  let r7 = s7 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k7 = chk(b, 501, 20, (r7 == 10 && has_sub(b, 28672, rd64(b, 8336), 522, 15) == 1) ? 1 : 0) in
  // 8. neg_oversize_4mib
  let j8 = k7 != 999999999 ? pjoin(b, 14848, 13824, 270) : 0 in
  let u8 = j8 != 999999999 ? fx_unlink(b + 14848) : 0 in
  let fd8 = u8 != 999999999 ? fx_open_wr_nf(b + 14848) : (0 - 1) in
  let tr8 = fd8 >= 0 ? fx_ftrunc(fd8, 4194305) : 0 in
  let cl8 = fd8 >= 0 ? (tr8 != 999999999 ? fx_close(fd8) : 0) : 0 in
  let r8 = cl8 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k8 = chk(b, 538, 17, (r8 == 14 && has_sub(b, 28672, rd64(b, 8336), 556, 17) == 1) ? 1 : 0) in
  // 9. neg_reloc_bad_kind
  let pr9 = k8 != 999999999 ? pack_reloc(b, 22272, 1, 9, 0, 99, 0) : 0 in
  let j9 = pr9 != 999999999 ? pjoin(b, 14848, 13824, 278) : 0 in
  let n9 = j9 != 999999999 ? make_gso(b, 134, 1, 7, 42, 22144, 16, 22272, 16, 170, 6, 0) : 0 in
  let w9 = n9 != 999999999 ? write_file(b, 14848, 36864, n9) : 0 in
  let r9 = w9 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k9 = chk(b, 574, 18, (r9 == 32 && has_sub(b, 28672, rd64(b, 8336), 593, 14) == 1) ? 1 : 0) in
  // 10. neg_reloc_oob
  let pr10 = k9 != 999999999 ? pack_reloc(b, 22272, 15, 1, 0, 99, 0) : 0 in
  let j10 = pr10 != 999999999 ? pjoin(b, 14848, 13824, 287) : 0 in
  let n10 = j10 != 999999999 ? make_gso(b, 134, 1, 7, 42, 22144, 16, 22272, 16, 170, 6, 0) : 0 in
  let w10 = n10 != 999999999 ? write_file(b, 14848, 36864, n10) : 0 in
  let r10 = w10 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k10 = chk(b, 608, 13, (r10 == 31 && has_sub(b, 28672, rd64(b, 8336), 622, 9) == 1) ? 1 : 0) in
  // 11. neg_abi_epoch_mismatch
  let a11 = k10 != 999999999 ? (wr64(b, 12352+16, b+14336) + wr64(b, 12352+24, b+204)) : 0 in
  let r11 = a11 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k11 = chk(b, 632, 22, (r11 == 23 && has_sub(b, 28672, rd64(b, 8336), 655, 18) == 1) ? 1 : 0) in
  // 12. neg_bad_argc_and_mode
  let a12a = k11 != 999999999 ? wr64(b, 12352+16, 0) : 0 in
  let r12a = a12a != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let sv = wr64(b, 8440, r12a) in
  let a12b = sv != 999999999 ? (wr64(b, 12352+8, b+164) + wr64(b, 12352+16, b+14336) + wr64(b, 12352+24, 0)) : 0 in
  let r12b = a12b != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 674, 21, (r12b != 999999999 && rd64(b, 8440) == 2 && r12b == 2) ? 1 : 0);

effect(openat, read, write, close, ftruncate, unlink, symlink, proc)
fn run_cache_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) in
  let p1 = z0 != 999999999 ? c_part1(b) : 0 in
  let p2 = p1 != 999999999 ? c_part2(b) : 0 in
  p2 != 999999999 ? emit_sum(b, 295, 21) : 1;

// === --linker ===
effect(openat, read, write, close, unlink, symlink, proc)
fn l_part1(b:int) -> int =
  let fc = fill_mem(b, 22144, 16, 144) + fill_mem(b, 22208, 16, 144) in
  let pc = fc != 999999999 ? (buf_set_byte(b, 22144, 232) + buf_set_byte(b, 22144+10, 72) + buf_set_byte(b, 22144+11, 141)) : 0 in
  let pr = pc != 999999999 ? (pack_reloc(b, 22272, 1, 1, 0, 2, 0) + pack_reloc(b, 22272+16, 12, 2, 0, 1, 0) + pack_reloc(b, 22336, 1, 1, 0, 1, 0)) : 0 in
  let j1 = pr != 999999999 ? pjoin(b, 15360, 13824, 696) : 0 in
  let n1 = j1 != 999999999 ? make_gso(b, 134, 3, 7, 1, 22144, 16, 22272, 32, 177, 5, 0) : 0 in
  let w1 = n1 != 999999999 ? write_file(b, 15360, 36864, n1) : 0 in
  let j2 = w1 != 999999999 ? pjoin(b, 15872, 13824, 703) : 0 in
  let n2 = j2 != 999999999 ? make_gso(b, 134, 1, 7, 2, 22208, 14, 22336, 16, 183, 5, 0) : 0 in
  let w2 = n2 != 999999999 ? write_file(b, 15872, 36864, n2) : 0 in
  let jo = w2 != 999999999 ? (pjoin(b, 17408, 13824, 718) + pjoin(b, 17920, 13824, 729)) : 0 in
  // 1. link_two_chunks_ok
  let m1 = jo != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 15360) + append_byte_man(b, 10) + append_cstr_man(b, 15872) + append_byte_man(b, 10)) : 0 in
  let jm1 = m1 != 999999999 ? pjoin(b, 16896, 13824, 741) : 0 in
  let wm1 = jm1 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let a1 = wm1 != 999999999 ? (wr64(b, 12352, b+13312) + wr64(b, 12352+8, b+159) + wr64(b, 12352+16, b+16896) + wr64(b, 12352+24, b+17408) + wr64(b, 12352+32, b+202) + wr64(b, 12352+40, 0)) : 0 in
  let r1 = a1 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k1 = chk(b, 888, 18, (r1 == 0 && has_sub(b, 24576, rd64(b, 8328), 907, 34) == 1) ? 1 : 0) in
  // 2. incremental_merge_single_chunk_mod
  let mod2 = k1 != 999999999 ? buf_set_byte(b, 22208+5, 204) : 0 in
  let j2m = mod2 != 999999999 ? pjoin(b, 16384, 13824, 710) : 0 in
  let n2m = j2m != 999999999 ? make_gso(b, 134, 1, 7, 2, 22208, 14, 22336, 16, 183, 5, 0) : 0 in
  let w2m = n2m != 999999999 ? write_file(b, 16384, 36864, n2m) : 0 in
  let m2 = w2m != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 15360) + append_byte_man(b, 10) + append_cstr_man(b, 16384) + append_byte_man(b, 10)) : 0 in
  let jm2 = m2 != 999999999 ? pjoin(b, 16896, 13824, 750) : 0 in
  let wm2 = jm2 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let a2 = wm2 != 999999999 ? wr64(b, 12352+24, b+17920) : 0 in
  let r2 = a2 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k2 = chk(b, 942, 34, (r2 == 0 && files_diff(b, 17408, 17920) == 1) ? 1 : 0) in
  // 3. neg_unresolved_symbol
  let pr3 = k2 != 999999999 ? pack_reloc(b, 22272, 1, 1, 0, 999, 0) : 0 in
  let j3 = pr3 != 999999999 ? pjoin(b, 18432, 13824, 760) : 0 in
  let n3 = j3 != 999999999 ? make_gso(b, 134, 3, 7, 1, 22144, 16, 22272, 16, 189, 2, 0) : 0 in
  let w3 = n3 != 999999999 ? write_file(b, 18432, 36864, n3) : 0 in
  let m3 = w3 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 18432) + append_byte_man(b, 10)) : 0 in
  let jm3 = m3 != 999999999 ? pjoin(b, 16896, 13824, 770) : 0 in
  let wm3 = jm3 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r3 = wm3 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k3 = chk(b, 977, 21, (r3 == 34 && has_sub(b, 28672, rd64(b, 8336), 999, 17) == 1) ? 1 : 0) in
  // 4. neg_duplicate_fn_id
  let m4 = k3 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 15360) + append_byte_man(b, 10) + append_cstr_man(b, 15360) + append_byte_man(b, 10)) : 0 in
  let jm4 = m4 != 999999999 ? pjoin(b, 16896, 13824, 777) : 0 in
  let wm4 = jm4 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r4 = wm4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 1017, 19, (r4 == 33 && has_sub(b, 28672, rd64(b, 8336), 1037, 15) == 1) ? 1 : 0);

effect(openat, read, write, close, unlink, symlink, proc)
fn l_part2(b:int) -> int =
  // 5. neg_bad_reloc_kind
  let pr5 = pack_reloc(b, 22272, 1, 9, 0, 1, 0) in
  let j5 = pr5 != 999999999 ? pjoin(b, 18432, 13824, 786) : 0 in
  let n5 = j5 != 999999999 ? make_gso(b, 134, 3, 7, 1, 22144, 16, 22272, 16, 189, 2, 0) : 0 in
  let w5 = n5 != 999999999 ? write_file(b, 18432, 36864, n5) : 0 in
  let m5 = w5 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 18432) + append_byte_man(b, 10)) : 0 in
  let jm5 = m5 != 999999999 ? pjoin(b, 16896, 13824, 796) : 0 in
  let wm5 = jm5 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r5 = wm5 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k5 = chk(b, 1053, 18, (r5 == 32 && has_sub(b, 28672, rd64(b, 8336), 593, 14) == 1) ? 1 : 0) in
  // 6. neg_reloc_oob
  let pr6 = k5 != 999999999 ? pack_reloc(b, 22272, 15, 1, 0, 1, 0) : 0 in
  let j6 = pr6 != 999999999 ? pjoin(b, 18432, 13824, 804) : 0 in
  let n6 = j6 != 999999999 ? make_gso(b, 134, 3, 7, 1, 22144, 16, 22272, 16, 189, 2, 0) : 0 in
  let w6 = n6 != 999999999 ? write_file(b, 18432, 36864, n6) : 0 in
  let m6 = w6 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 18432) + append_byte_man(b, 10)) : 0 in
  let jm6 = m6 != 999999999 ? pjoin(b, 16896, 13824, 813) : 0 in
  let wm6 = jm6 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r6 = wm6 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k6 = chk(b, 608, 13, (r6 == 31 && has_sub(b, 28672, rd64(b, 8336), 622, 9) == 1) ? 1 : 0) in
  // 7. neg_tampered_chunk
  let j7 = k6 != 999999999 ? pjoin(b, 18432, 13824, 822) : 0 in
  let n7 = j7 != 999999999 ? make_gso(b, 134, 4, 7, 1, 22144, 16, 0, 0, 189, 2, 1) : 0 in
  let w7 = n7 != 999999999 ? write_file(b, 18432, 36864, n7) : 0 in
  let m7 = w7 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 18432) + append_byte_man(b, 10)) : 0 in
  let jm7 = m7 != 999999999 ? pjoin(b, 16896, 13824, 831) : 0 in
  let wm7 = jm7 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r7 = wm7 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k7 = chk(b, 1072, 18, (r7 == 40 && has_sub(b, 28672, rd64(b, 8336), 477, 23) == 1) ? 1 : 0) in
  // 8. neg_chunk_symlink_nofollow
  let j8 = k7 != 999999999 ? pjoin(b, 18944, 13824, 838) : 0 in
  let u8 = j8 != 999999999 ? fx_unlink(b+18944) : 0 in
  let sy8 = u8 != 999999999 ? fx_symlink(b+15360, b+18944) : 0 in
  let m8 = sy8 != 999999999 ? (wr64(b, 8432, 0) + append_cstr_man(b, 18944) + append_byte_man(b, 10)) : 0 in
  let jm8 = m8 != 999999999 ? pjoin(b, 16896, 13824, 848) : 0 in
  let wm8 = jm8 != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let r8 = wm8 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k8 = chk(b, 1091, 26, (r8 == 10 && has_sub(b, 28672, rd64(b, 8336), 1118, 21) == 1) ? 1 : 0) in
  // 9. neg_manifest_symlink_nofollow
  let j9 = k8 != 999999999 ? pjoin(b, 18944, 13824, 855) : 0 in
  let u9 = j9 != 999999999 ? fx_unlink(b+18944) : 0 in
  let sy9 = u9 != 999999999 ? fx_symlink(b+16896, b+18944) : 0 in
  let a9 = sy9 != 999999999 ? wr64(b, 12352+16, b+18944) : 0 in
  let r9 = a9 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k9 = chk(b, 1140, 29, (r9 == 10 && has_sub(b, 28672, rd64(b, 8336), 1170, 24) == 1) ? 1 : 0) in
  // 10. neg_abi_epoch_mismatch
  let j10 = k9 != 999999999 ? pjoin(b, 16896, 13824, 741) : 0 in
  let a10 = j10 != 999999999 ? (wr64(b, 12352+16, b+16896) + wr64(b, 12352+32, b+204)) : 0 in
  let r10 = a10 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k10 = chk(b, 632, 22, (r10 == 23 && has_sub(b, 28672, rd64(b, 8336), 655, 18) == 1) ? 1 : 0) in
  // 11. neg_bad_argc_and_mode
  let a11a = k10 != 999999999 ? wr64(b, 12352+16, 0) : 0 in
  let r11a = a11a != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let sv = wr64(b, 8440, r11a) in
  let a11b = sv != 999999999 ? (wr64(b, 12352+8, b+164) + wr64(b, 12352+16, b+16896) + wr64(b, 12352+24, 0)) : 0 in
  let r11b = a11b != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  chk(b, 674, 21, (r11b != 999999999 && rd64(b, 8440) == 2 && r11b == 2) ? 1 : 0);

effect(openat, read, write, close, unlink, symlink, proc)
fn run_linker_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) in
  let p1 = z0 != 999999999 ? l_part1(b) : 0 in
  let p2 = p1 != 999999999 ? l_part2(b) : 0 in
  p2 != 999999999 ? emit_sum(b, 865, 22) : 1;

// === --suite ===
effect(openat, write, close, unlink)
fn step_make_chunk(b:int, i:int) -> int =
let _sr = (
  let d2 = i / 100 in
  let d1 = (i / 10) % 10 in
  let d0 = i % 10 in
  // c_NNN.gso
  let f = buf_set_byte(b, 22016, 99) + buf_set_byte(b, 22016+1, 95) +
          buf_set_byte(b, 22016+2, 48 + d2) + buf_set_byte(b, 22016+3, 48 + d1) +
          buf_set_byte(b, 22016+4, 48 + d0) + buf_set_byte(b, 22016+5, 46) +
          buf_set_byte(b, 22016+6, 103) + buf_set_byte(b, 22016+7, 115) +
          buf_set_byte(b, 22016+8, 111) + buf_set_byte(b, 22016+9, 0) in
  // fn_NNN 
  let k = buf_set_byte(b, 22080, 102) + buf_set_byte(b, 22080+1, 110) +
          buf_set_byte(b, 22080+2, 95) + buf_set_byte(b, 22080+3, 48 + d2) +
          buf_set_byte(b, 22080+4, 48 + d1) + buf_set_byte(b, 22080+5, 48 + d0) +
          buf_set_byte(b, 22080+6, 0) in
  let pr = (f + k) != 999999999 ? pack_reloc(b, 22272, 1, 1, 0, ((i + 1) % 100) + 1000, 0) : 0 in
  let jp = pr != 999999999 ? pjoin(b, 14336, 13824, 22016) : 0 in
  let fl = i == 0 ? 3 : 1 in
  let ng = jp != 999999999 ? make_gso(b, 134, fl, 7, 1000 + i, 22144, 32, 22272, 16, 22080, 7, 0) : 0 in
  let wf = ng != 999999999 ? write_file(b, 14336, 36864, ng) : 0 in
  let sp = (wf != 999999999 && i == 50) ? copy_mem(b, 19456, 14336, 510) : 0 in
  sp != 999999999 ? (append_cstr_man(b, 14336) + append_byte_man(b, 10)) : 0
) in _sr != 999999999 ? b : b;

effect(openat, read, write, close, unlink, symlink, proc)
fn run_suite_suite(b:int) -> int =
  let z0 = wr64(b, 8392, 0) + wr64(b, 8400, 0) + wr64(b, 8432, 0) in
  let fc = z0 != 999999999 ? (fill_mem(b, 22144, 32, 144) + buf_set_byte(b, 22144, 232)) : 0 in
  let mk = fc != 999999999 ? iterate(step_make_chunk, 100, b) : 0 in
  let jm = mk != 999999999 ? pjoin(b, 16896, 13824, 1195) : 0 in
  let wm = jm != 999999999 ? write_file(b, 16896, 65536, rd64(b, 8432)) : 0 in
  let jo = wm != 999999999 ? (pjoin(b, 19968, 13824, 1204) + pjoin(b, 20480, 13824, 1214) + pjoin(b, 20992, 13824, 1224)) : 0 in
  // 1. suite_100_chunks_baseline
  let a1 = jo != 999999999 ? (wr64(b, 12352, b+13312) + wr64(b, 12352+8, b+16896) + wr64(b, 12352+16, b+19456) + wr64(b, 12352+24, b+19968) + wr64(b, 12352+32, b+20480) + wr64(b, 12352+40, b+202) + wr64(b, 12352+48, 0)) : 0 in
  let r1 = a1 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k1 = chk(b, 1268, 25, (r1 == 0 && has_sub(b, 24576, rd64(b, 8328), 1294, 14) == 1) ? 1 : 0) in
  // save out_a.bin -> out_a0.bin
  let n0 = k1 != 999999999 ? read_file(b, 19968, 40960, 4096) : 0 in
  let w0 = n0 >= 0 ? write_file(b, 20992, 40960, n0) : 0 in
  // 2. suite_1mod_99cached_det
  let mod50 = w0 != 999999999 ? (fill_mem(b, 22144+5, 27, 204) + pack_reloc(b, 22272, 1, 1, 0, 1051, 0)) : 0 in
  let n50 = mod50 != 999999999 ? make_gso(b, 134, 1, 7, 1050, 22144, 32, 22272, 16, 192, 7, 0) : 0 in
  let w50 = n50 != 999999999 ? write_file(b, 19456, 36864, n50) : 0 in
  let r2 = w50 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k2 = chk(b, 1309, 23, (r2 == 0 && has_sub(b, 24576, rd64(b, 8328), 1294, 14) == 1 && files_diff(b, 20992, 19968) == 1) ? 1 : 0) in
  // 3. neg_suite_epoch_mismatch
  let a3 = k2 != 999999999 ? wr64(b, 12352+40, b+204) : 0 in
  let r3 = a3 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k3 = chk(b, 1333, 24, (r3 == 20 && has_sub(b, 28672, rd64(b, 8336), 1358, 24) == 1) ? 1 : 0) in
  // 4. neg_suite_bad_argc
  let a4 = k3 != 999999999 ? wr64(b, 12352+24, 0) : 0 in
  let r4 = a4 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k4 = chk(b, 1383, 18, (r4 == 2 && has_sub(b, 28672, rd64(b, 8336), 1402, 10) == 1) ? 1 : 0) in
  // 5. neg_suite_symlink_chunk
  let js = k4 != 999999999 ? pjoin(b, 21504, 13824, 1235) : 0 in
  let us = js != 999999999 ? fx_unlink(b+21504) : 0 in
  let sy = us != 999999999 ? fx_symlink(b+19456, b+21504) : 0 in
  let a5 = sy != 999999999 ? (wr64(b, 12352+16, b+21504) + wr64(b, 12352+24, b+19968) + wr64(b, 12352+32, b+20480) + wr64(b, 12352+40, b+202) + wr64(b, 12352+48, 0)) : 0 in
  let r5 = a5 != 999999999 ? run_bin(b, 13312) : (0 - 1) in
  let k5 = chk(b, 1413, 23, (r5 == 20 && has_sub(b, 28672, rd64(b, 8336), 1358, 24) == 1) ? 1 : 0) in
  k5 != 999999999 ? emit_sum(b, 1246, 21) : 1;

effect(mmap, openat, read, write, close, ftruncate, unlink, symlink, proc)
fn do_main(b:int) -> int =
  let _ip0 = init_pool_0(b) in
  let _ip1 = _ip0 != 999999999 ? init_pool_1(b) : 0 in
  let _ip2 = _ip1 != 999999999 ? init_pool_2(b) : 0 in
  let _ip3 = _ip2 != 999999999 ? init_pool_3(b) : 0 in
  let _ip4 = _ip3 != 999999999 ? init_shak(b) : 0 in
  let ac = cli_argc() in
  let l1 = (_ip4 != 999999999 && ac == 4) ? copy_argv(b, 1, 12800) : 0 in
  (ac == 4 && l1 != 999999999) ? (
    let c2 = copy_argv(b, 2, 13312) in
    let c3 = c2 != 999999999 ? copy_argv(b, 3, 13824) : 0 in
    c3 != 999999999 ? (
      s_eq(b, 12800, 74) == 1 ? run_cache_suite(b) : (
        s_eq(b, 12800, 82) == 1 ? run_linker_suite(b) : (
          s_eq(b, 12800, 91) == 1 ? run_suite_suite(b) : (
            let e = put_s(b, 2, 0, 67) in
            e != 999999999 ? 2 : 2
          )
        )
      )
    ) : 2
  ) : (
    let e = _ip4 != 999999999 ? put_s(b, 2, 0, 67) : 0 in
    e != 999999999 ? 2 : 2
  );

effect(mmap, openat, read, write, close, ftruncate, unlink, symlink, proc, exit_group)
fn main() -> int =
  let b = sys_mmap_rw(1048576) in
  b <= 0 ? fx_exit(127) : fx_exit(do_main(b));
