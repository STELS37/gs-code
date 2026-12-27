import "std/slice.gs"
// tools/mcp-webagents-hot/mcp_webagents_hot.gs
// Stage 3 / Priority #1-2: Zero-libc pure-GS hot-path HTTP/1.1 + JSON-RPC 2.0 front server
// for mcp-webagents (GET /health, /control-health, /ready, POST /mcp).
// Mirrors std/http1 framing rules, std/json_rpc2_hdr envelope rules, and std/fs_io O_NOFOLLOW contract.
// Single fixed 64 KiB mmap arena, zero heap, zero libc, fail-closed bounds/path/symlink checks.
//
// Usage:
//   mcp_webagents_hot.elf --selftest
//   mcp_webagents_hot.elf <port> [max_requests] [allowed_root_prefix]

/// Helper function mh_gb handling gb.
effect(mmap) fn mh_gb(b:int, o:int) -> int = buf_byte(b, o) & 255;
/// Helper function mh_sb handling sb.
effect(mmap) fn mh_sb(b:int, o:int, v:int) -> int = buf_set_byte(b, o, v & 255);

/// Write or encode put16 be.
effect(mmap) fn mh_put16_be(b:int, o:int, v:int) -> int =
  let _0 = mh_sb(b, o, (v >> 8) & 255) in let _1 = mh_sb(b, o + 1, v & 255) in
  (_0 + _1) & 0;

/// Write or encode put16 le.
effect(mmap) fn mh_put16_le(b:int, o:int, v:int) -> int =
  let _0 = mh_sb(b, o, v & 255) in let _1 = mh_sb(b, o + 1, (v >> 8) & 255) in
  (_0 + _1) & 0;


/// Read or parse get32 le.
effect(mmap) fn mh_get32_le(b:int, o:int) -> int = buf_byte(b, o) | (buf_byte(b, o + 1) << 8) | (buf_byte(b, o + 2) << 16) | (buf_byte(b, o + 3) << 24);

/// Write or encode put32 le.
effect(mmap) fn mh_put32_le(b:int, o:int, v:int) -> int =
  let _0 = mh_sb(b, o, v & 255) in let _1 = mh_sb(b, o + 1, (v >> 8) & 255) in let _2 = mh_sb(b, o + 2, (v >> 16) & 255) in let _3 = mh_sb(b, o + 3, (v >> 24) & 255) in
  (_0 + _1 + _2 + _3) & 0;

/// Read or parse get64.
effect(mmap) fn mh_get64(b:int, o:int) -> int = buf_u64(b, o);

/// Write or encode put64.
effect(mmap) fn mh_put64(b:int, o:int, v:int) -> int = buf_set_u64(b, o, v) & 0;

// Word-packed immutable string pool (1648 bytes) in arena at mem + 58368
/// Helper function mh_ip0 handling ip0.
effect(mmap) fn mh_ip0(sp:int) -> int =
  let z0 = buf_set_u64(sp, 0, 168626701) in let z1 = buf_set_u64(sp, 8, 8243107338930713204) in let z2 = buf_set_u64(sp, 16, 7956000646299018541) in let z3 = buf_set_u64(sp, 24, 14951) in
  let z4 = buf_set_u64(sp, 32, 3275364211029340003) in let z5 = buf_set_u64(sp, 40, 16440397810001260) in let z6 = buf_set_u64(sp, 48, 542393671) in let z7 = buf_set_u64(sp, 56, 138853699408) in
  let z8 = buf_set_u64(sp, 64, 2335244415630927919) in let z9 = buf_set_u64(sp, 72, 7813589722905666351) in let z10 = buf_set_u64(sp, 80, 2335244415630927917) in let z11 = buf_set_u64(sp, 88, 9140671292469807) in
  let z12 = buf_set_u64(sp, 96, 139324517679) in let z13 = buf_set_u64(sp, 104, 6874584755139080820) in let z14 = buf_set_u64(sp, 112, 6447468) in let z15 = buf_set_u64(sp, 120, 8587853716574401071) in
  let z16 = buf_set_u64(sp, 128, 6647401) in let z17 = buf_set_u64(sp, 136, 7578825225578899055) in let z18 = buf_set_u64(sp, 144, 3273098156185056366) in let z19 = buf_set_u64(sp, 152, 8318822956397388141) in
  let z20 = buf_set_u64(sp, 160, 7867055601730610799) in let z21 = buf_set_u64(sp, 168, 8389772289086613857) in let z22 = buf_set_u64(sp, 176, 6647145) in let z23 = buf_set_u64(sp, 184, 37832024485922) in
  let z24 = buf_set_u64(sp, 192, 577005858) in let z25 = buf_set_u64(sp, 200, 58) in let z26 = buf_set_u64(sp, 208, 34) in let z27 = buf_set_u64(sp, 216, 7165352825788262946) in
  let z28 = buf_set_u64(sp, 224, 9623124175895074) in let z29 = buf_set_u64(sp, 232, 7165352825788262946) in let z30 = buf_set_u64(sp, 240, 2463519789027441186) in let z31 = buf_set_u64(sp, 248, 2478228189380701474) in
  (z0 + z1 + z2 + z3 + z4 + z5 + z6 + z7 + z8 + z9 + z10 + z11 + z12 + z13 + z14 + z15 + z16 + z17 + z18 + z19 + z20 + z21 + z22 + z23 + z24 + z25 + z26 + z27 + z28 + z29 + z30 + z31) & 0;

/// Helper function mh_ip1 handling ip1.
effect(mmap) fn mh_ip1(sp:int) -> int =
  let z32 = buf_set_u64(sp, 256, 2482728546290987554) in let z33 = buf_set_u64(sp, 264, 9695972195198242) in let z34 = buf_set_u64(sp, 272, 37827629379618) in let z35 = buf_set_u64(sp, 280, 7809639177543117090) in
  let z36 = buf_set_u64(sp, 288, 577075817) in let z37 = buf_set_u64(sp, 296, 7022364572722097442) in let z38 = buf_set_u64(sp, 304, 577992052) in let z39 = buf_set_u64(sp, 312, 7018141348559809826) in
  let z40 = buf_set_u64(sp, 320, 8804) in let z41 = buf_set_u64(sp, 328, 1886221359) in let z42 = buf_set_u64(sp, 336, 3543824036068086856) in let z43 = buf_set_u64(sp, 344, 21197622919311904) in
  let z44 = buf_set_u64(sp, 352, 3543824036068086856) in let z45 = buf_set_u64(sp, 360, 7233135182548579360) in let z46 = buf_set_u64(sp, 368, 8391162085809410592) in let z47 = buf_set_u64(sp, 376, 3543824036068086856) in
  let z48 = buf_set_u64(sp, 384, 8390010531036017696) in let z49 = buf_set_u64(sp, 392, 110425579406880) in let z50 = buf_set_u64(sp, 400, 3543824036068086856) in let z51 = buf_set_u64(sp, 408, 8387194681774060576) in
  let z52 = buf_set_u64(sp, 416, 2338616487853715304) in let z53 = buf_set_u64(sp, 424, 28259061315955777) in let z54 = buf_set_u64(sp, 432, 3543824036068086856) in let z55 = buf_set_u64(sp, 440, 8746360050558252064) in
  let z56 = buf_set_u64(sp, 448, 8029729158724677484) in let z57 = buf_set_u64(sp, 456, 111494975015968) in let z58 = buf_set_u64(sp, 464, 7954892334481738253) in let z59 = buf_set_u64(sp, 472, 2322280091609214324) in
  let z60 = buf_set_u64(sp, 480, 8386093285582598241) in let z61 = buf_set_u64(sp, 488, 7957705966486450025) in let z62 = buf_set_u64(sp, 496, 7954892334481738253) in let z63 = buf_set_u64(sp, 504, 7526754601086496116) in
  (z32 + z33 + z34 + z35 + z36 + z37 + z38 + z39 + z40 + z41 + z42 + z43 + z44 + z45 + z46 + z47 + z48 + z49 + z50 + z51 + z52 + z53 + z54 + z55 + z56 + z57 + z58 + z59 + z60 + z61 + z62 + z63) & 0;

/// Helper function mh_ip2 handling ip2.
effect(mmap) fn mh_ip2(sp:int) -> int =
  let z64 = buf_set_u64(sp, 512, 8250) in let z65 = buf_set_u64(sp, 520, 7162252202994764301) in let z66 = buf_set_u64(sp, 528, 7810121614123559284) in let z67 = buf_set_u64(sp, 536, 2829086592693103) in
  let z68 = buf_set_u64(sp, 544, 8102660104549704315) in let z69 = buf_set_u64(sp, 552, 2463519789029139043) in let z70 = buf_set_u64(sp, 560, 63919387910700) in let z71 = buf_set_u64(sp, 568, 1819047278) in
  let z72 = buf_set_u64(sp, 576, 44) in let z73 = buf_set_u64(sp, 584, 7018360988809241211) in let z74 = buf_set_u64(sp, 592, 8246765065116939116) in let z75 = buf_set_u64(sp, 600, 7233170375677473391) in
  let z76 = buf_set_u64(sp, 608, 8391162085809418847) in let z77 = buf_set_u64(sp, 616, 32034) in let z78 = buf_set_u64(sp, 624, 7018360988809241211) in let z79 = buf_set_u64(sp, 632, 8246765065116939116) in
  let z80 = buf_set_u64(sp, 640, 7021787066214281839) in let z81 = buf_set_u64(sp, 648, 7957688327995287917) in let z82 = buf_set_u64(sp, 656, 35222255368236134) in let z83 = buf_set_u64(sp, 664, 7018360988809241211) in
  let z84 = buf_set_u64(sp, 672, 8246765065116939116) in let z85 = buf_set_u64(sp, 680, 8387229874819068527) in let z86 = buf_set_u64(sp, 688, 6878245050739093352) in let z87 = buf_set_u64(sp, 696, 2478217258605505633) in
  let z88 = buf_set_u64(sp, 704, 125) in let z89 = buf_set_u64(sp, 712, 7018360988809241211) in let z90 = buf_set_u64(sp, 720, 8246765065116939116) in let z91 = buf_set_u64(sp, 728, 8390045724097802863) in
  let z92 = buf_set_u64(sp, 736, 9016879829528569439) in let z93 = buf_set_u64(sp, 744, 7018360988809241211) in let z94 = buf_set_u64(sp, 752, 8246765065116939116) in let z95 = buf_set_u64(sp, 760, 8746395243636748911) in
  (z64 + z65 + z66 + z67 + z68 + z69 + z70 + z71 + z72 + z73 + z74 + z75 + z76 + z77 + z78 + z79 + z80 + z81 + z82 + z83 + z84 + z85 + z86 + z87 + z88 + z89 + z90 + z91 + z92 + z93 + z94 + z95) & 0;

/// Helper function mh_ip3 handling ip3.
effect(mmap) fn mh_ip3(sp:int) -> int =
  let z96 = buf_set_u64(sp, 768, 8029764613679705964) in let z97 = buf_set_u64(sp, 776, 9016880898924178527) in let z98 = buf_set_u64(sp, 784, 8247280737127965307) in let z99 = buf_set_u64(sp, 792, 7233174017407739253) in
  let z100 = buf_set_u64(sp, 800, 3199092244753293945) in let z101 = buf_set_u64(sp, 808, 2482456962322952994) in let z102 = buf_set_u64(sp, 816, 7526760042811892282) in let z103 = buf_set_u64(sp, 824, 8534995788989473401) in
  let z104 = buf_set_u64(sp, 832, 7741443917553689449) in let z105 = buf_set_u64(sp, 840, 8317692706002447394) in let z106 = buf_set_u64(sp, 848, 7431566254771695472) in let z107 = buf_set_u64(sp, 856, 7795009067167657331) in
  let z108 = buf_set_u64(sp, 864, 7311068618033422953) in let z109 = buf_set_u64(sp, 872, 2466321603649696626) in let z110 = buf_set_u64(sp, 880, 2465502217284824624) in let z111 = buf_set_u64(sp, 888, 125) in
  let z112 = buf_set_u64(sp, 896, 8247280737127965307) in let z113 = buf_set_u64(sp, 904, 7233174017407739253) in let z114 = buf_set_u64(sp, 912, 3199092244753293945) in let z115 = buf_set_u64(sp, 920, 2482456962322952994) in
  let z116 = buf_set_u64(sp, 928, 7526760042811892282) in let z117 = buf_set_u64(sp, 936, 8534995788989473401) in let z118 = buf_set_u64(sp, 944, 7741443917553689449) in let z119 = buf_set_u64(sp, 952, 8317692706002447394) in
  let z120 = buf_set_u64(sp, 960, 7431566254771695472) in let z121 = buf_set_u64(sp, 968, 7795009067167657331) in let z122 = buf_set_u64(sp, 976, 7020867917044736617) in let z123 = buf_set_u64(sp, 984, 8224271359147537525) in
  let z124 = buf_set_u64(sp, 992, 8247280737362141541) in let z125 = buf_set_u64(sp, 1000, 8243124582118942069) in let z126 = buf_set_u64(sp, 1008, 3468398582584797555) in let z127 = buf_set_u64(sp, 1016, 9016830122777260846) in
  (z96 + z97 + z98 + z99 + z100 + z101 + z102 + z103 + z104 + z105 + z106 + z107 + z108 + z109 + z110 + z111 + z112 + z113 + z114 + z115 + z116 + z117 + z118 + z119 + z120 + z121 + z122 + z123 + z124 + z125 + z126 + z127) & 0;

/// Helper function mh_ip4 handling ip4.
effect(mmap) fn mh_ip4(sp:int) -> int =
  let z128 = buf_set_u64(sp, 1024, 4189036426395018530) in let z129 = buf_set_u64(sp, 1032, 4189022085447885435) in let z130 = buf_set_u64(sp, 1040, 2462396079890641709) in let z131 = buf_set_u64(sp, 1048, 2478500838183757165) in
  let z132 = buf_set_u64(sp, 1056, 7596553832753603130) in let z133 = buf_set_u64(sp, 1064, 8315181416903237476) in let z134 = buf_set_u64(sp, 1072, 2105352820) in let z135 = buf_set_u64(sp, 1080, 2482728546290987554) in
  let z136 = buf_set_u64(sp, 1088, 2105375546) in let z137 = buf_set_u64(sp, 1096, 2482728546290987554) in let z138 = buf_set_u64(sp, 1104, 8031166572806699834) in let z139 = buf_set_u64(sp, 1112, 7598542775871369059) in
  let z140 = buf_set_u64(sp, 1120, 3616445623364120175) in let z141 = buf_set_u64(sp, 1128, 2465213015745637685) in let z142 = buf_set_u64(sp, 1136, 7593739056998195756) in let z143 = buf_set_u64(sp, 1144, 4189037482806110572) in
  let z144 = buf_set_u64(sp, 1152, 2482447045478326907) in let z145 = buf_set_u64(sp, 1160, 7310224194631727930) in let z146 = buf_set_u64(sp, 1168, 8027224647565407858) in let z147 = buf_set_u64(sp, 1176, 7308604895944981026) in
  let z148 = buf_set_u64(sp, 1184, 8587643636800436770) in let z149 = buf_set_u64(sp, 1192, 8319395793465336421) in let z150 = buf_set_u64(sp, 1200, 2482731787817805613) in let z151 = buf_set_u64(sp, 1208, 8028074745930326572) in
  let z152 = buf_set_u64(sp, 1216, 3329055333824471662) in let z153 = buf_set_u64(sp, 1224, 35322348487260468) in let z154 = buf_set_u64(sp, 1232, 2482728546290987554) in let z155 = buf_set_u64(sp, 1240, 8375044301870234426) in
  let z156 = buf_set_u64(sp, 1248, 7022364309588374898) in let z157 = buf_set_u64(sp, 1256, 7307128028490069364) in let z158 = buf_set_u64(sp, 1264, 2462381001103666273) in let z159 = buf_set_u64(sp, 1272, 8245933083814097524) in
  (z128 + z129 + z130 + z131 + z132 + z133 + z134 + z135 + z136 + z137 + z138 + z139 + z140 + z141 + z142 + z143 + z144 + z145 + z146 + z147 + z148 + z149 + z150 + z151 + z152 + z153 + z154 + z155 + z156 + z157 + z158 + z159) & 0;

/// Helper function mh_ip5 handling ip5.
effect(mmap) fn mh_ip5(sp:int) -> int =
  let z160 = buf_set_u64(sp, 1280, 8803819733372248692) in let z161 = buf_set_u64(sp, 1288, 7161402270812172901) in let z162 = buf_set_u64(sp, 1296, 7598542776403373090) in let z163 = buf_set_u64(sp, 1304, 3687938068425371247) in
  let z164 = buf_set_u64(sp, 1312, 35321957997687854) in let z165 = buf_set_u64(sp, 1320, 4189036426395018530) in let z166 = buf_set_u64(sp, 1328, 4189022085447885435) in let z167 = buf_set_u64(sp, 1336, 2462398278913897261) in
  let z168 = buf_set_u64(sp, 1344, 2478500838183757165) in let z169 = buf_set_u64(sp, 1352, 7376729563716395578) in let z170 = buf_set_u64(sp, 1360, 7954874699247415919) in let z171 = buf_set_u64(sp, 1368, 8224034) in
  let z172 = buf_set_u64(sp, 1376, 4189036426395018530) in let z173 = buf_set_u64(sp, 1384, 4189022085447885435) in let z174 = buf_set_u64(sp, 1392, 2462397179301606189) in let z175 = buf_set_u64(sp, 1400, 2478500838183757165) in
  let z176 = buf_set_u64(sp, 1408, 7953196848916668986) in let z177 = buf_set_u64(sp, 1416, 6879089467298113135) in let z178 = buf_set_u64(sp, 1424, 9016879790722474342) in let z179 = buf_set_u64(sp, 1432, 125) in
  let z180 = buf_set_u64(sp, 1440, 2482728546290987554) in let z181 = buf_set_u64(sp, 1448, 8375044301870234426) in let z182 = buf_set_u64(sp, 1456, 7381239407336322418) in let z183 = buf_set_u64(sp, 1464, 8375044353414687855) in
  let z184 = buf_set_u64(sp, 1472, 8392847279494886770) in let z185 = buf_set_u64(sp, 1480, 975336293) in let z186 = buf_set_u64(sp, 1488, 32125) in let z187 = buf_set_u64(sp, 1496, 4189036426395018530) in
  let z188 = buf_set_u64(sp, 1504, 4189022085447885435) in let z189 = buf_set_u64(sp, 1512, 2462397179402269485) in let z190 = buf_set_u64(sp, 1520, 2478500838183757165) in let z191 = buf_set_u64(sp, 1528, 7237117975334822458) in
  (z160 + z161 + z162 + z163 + z164 + z165 + z166 + z167 + z168 + z169 + z170 + z171 + z172 + z173 + z174 + z175 + z176 + z177 + z178 + z179 + z180 + z181 + z182 + z183 + z184 + z185 + z186 + z187 + z188 + z189 + z190 + z191) & 0;

/// Helper function mh_ip6 handling ip6.
effect(mmap) fn mh_ip6(sp:int) -> int =
  let z192 = buf_set_u64(sp, 1536, 8462094785013837407) in let z193 = buf_set_u64(sp, 1544, 538970317934) in let z194 = buf_set_u64(sp, 1552, 3344889397793092655) in let z195 = buf_set_u64(sp, 1560, 7633012) in
  let z196 = buf_set_u64(sp, 1568, 3399705549995865135) in let z197 = buf_set_u64(sp, 1576, 8319100071142716517) in let z198 = buf_set_u64(sp, 1584, 25719) in let z199 = buf_set_u64(sp, 1592, 8587853716574401071) in
  let z200 = buf_set_u64(sp, 1600, 516191252073) in let z201 = buf_set_u64(sp, 1608, 7021802516223521583) in let z202 = buf_set_u64(sp, 1616, 7089066445470853476) in let z203 = buf_set_u64(sp, 1624, 24879) in
  let z204 = buf_set_u64(sp, 1632, 7526748011702805874) in let z205 = buf_set_u64(sp, 1640, 47) in
  (z192 + z193 + z194 + z195 + z196 + z197 + z198 + z199 + z200 + z201 + z202 + z203 + z204 + z205) & 0;

/// Helper function mh_ip7 handling ip7.
effect(mmap) fn mh_ip7(sp:int) -> int =
  let y0 = buf_set_u64(sp, 1656, 7162252202994764301) in let y1 = buf_set_u64(sp, 1664, 7307970255671748980) in let y2 = buf_set_u64(sp, 1672, 7311146959290331237) in let y3 = buf_set_u64(sp, 1680, 168626701) in
  let y4 = buf_set_u64(sp, 1688, 7598807758576447331) in let y5 = buf_set_u64(sp, 1696, 8317986209774857839) in let y6 = buf_set_u64(sp, 1704, 101) in let y7 = buf_set_u64(sp, 1712, 7310238724270485551) in
  let y8 = buf_set_u64(sp, 1720, 7887036000209167980) in let y10 = buf_set_u64(sp, 1736, 7238242479528833583) in let y11 = buf_set_u64(sp, 1744, 7165072175260722991) in let y12 = buf_set_u64(sp, 1752, 107) in
  let y13 = buf_set_u64(sp, 1760, 2482728546290987554) in let y14 = buf_set_u64(sp, 1768, 8375044301870234426) in let y15 = buf_set_u64(sp, 1776, 7022364309588374898) in let y16 = buf_set_u64(sp, 1784, 7307128028490069364) in
  let y17 = buf_set_u64(sp, 1792, 2462381001103666273) in let y18 = buf_set_u64(sp, 1800, 8245933083814097524) in let y19 = buf_set_u64(sp, 1808, 8803819733372248692) in let y20 = buf_set_u64(sp, 1816, 7161402270812172901) in
  let y21 = buf_set_u64(sp, 1824, 3180223499858896173) in let y22 = buf_set_u64(sp, 1832, 7165072385714120482) in let y23 = buf_set_u64(sp, 1840, 3809899) in let y24 = buf_set_u64(sp, 1848, 7021216768533340716) in
  let y25 = buf_set_u64(sp, 1856, 249686091111) in let y26 = buf_set_u64(sp, 1864, 7234318610140963372) in let y27 = buf_set_u64(sp, 1872, 14882) in let y28 = buf_set_u64(sp, 1880, 8028074745930326572) in
  let y29 = buf_set_u64(sp, 1888, 3329055333824471662) in let y30 = buf_set_u64(sp, 1896, 137976398428468) in
  (y0 + y1 + y2 + y3 + y4 + y5 + y6 + y7 + y8 + y10 + y11 + y12 + y13 + y14 + y15 + y16 + y17 + y18 + y19 + y20 + y21 + y22 + y23 + y24 + y25 + y26 + y27 + y28 + y29 + y30) & 0;

/// Helper function mh_ip8 handling ip8.
effect(mmap) fn mh_ip8(sp:int) -> int =
  let _q1904_0 = buf_set_u64(sp, 1904, 6877953616018369826) in let _q1904_1 = buf_set_u64(sp, 1912, 9684925538198899) in let _q1920_0 = buf_set_u64(sp, 1920, 7958535042360242210) in let _q1920_1 = buf_set_u64(sp, 1928, 34) in
  let _q1936_0 = buf_set_u64(sp, 1936, 2482728546290987554) in let _q1936_1 = buf_set_u64(sp, 1944, 8375044301870234426) in let _q1936_2 = buf_set_u64(sp, 1952, 8388350276937282930) in let _q1936_3 = buf_set_u64(sp, 1960, 3809907) in
  let _q1968_0 = buf_set_u64(sp, 1968, 2482439370538361388) in let _q1968_1 = buf_set_u64(sp, 1976, 58) in let _q1984_0 = buf_set_u64(sp, 1984, 8030867445569233452) in let _q1984_1 = buf_set_u64(sp, 1992, 975334243) in
  let _q2000_0 = buf_set_u64(sp, 2000, 32125) in
  (_q1904_0 + _q1904_1 + _q1920_0 + _q1920_1 + _q1936_0 + _q1936_1 + _q1936_2 + _q1936_3 + _q1968_0 + _q1968_1 + _q1984_0 + _q1984_1 + _q2000_0) & 0;

/// Helper function mh_init_pool handling init pool.
effect(mmap) fn mh_init_pool(sp:int) -> int =
  let p0 = mh_ip0(sp) in let p1 = mh_ip1(sp) in let p2 = mh_ip2(sp) in let p3 = mh_ip3(sp) in let p4 = mh_ip4(sp) in let p5 = mh_ip5(sp) in let p6 = mh_ip6(sp) in let p7 = mh_ip7(sp) in let p8 = mh_ip8(sp) in
  (p0 + p1 + p2 + p3 + p4 + p5 + p6 + p7 + p8) & 0;

// ---- String & decimal helpers ----
/// Execute one iteration step for strlen.
effect(mmap) fn mh_strlen_step(acc:int, i:int, ptr:int) -> int = acc != i ? acc : (buf_byte(ptr, i) == 0 ? acc : (acc + 1));

/// Helper function mh_strlen handling strlen.
effect(mmap) fn mh_strlen(ptr:int, maxn:int) -> int = ptr == 0 ? 0 : iterate(mh_strlen_step, maxn, 0, ptr);

/// Helper function mh_d handling d.
effect(mmap) fn mh_d(p:int, i:int) -> int =
  let c = buf_byte(p, i) in (c >= 48 && c <= 57) ? (c - 48) : (0 - 1);

/// Read or parse parse u.
effect(mmap) fn mh_parse_u(ptr:int, off:int, maxn:int) -> int =
  ptr == 0 ? 0 :
  (let p = ptr + off in
   let d0 = mh_d(p, 0) in d0 < 0 ? 0 :
   (let d1 = mh_d(p, 1) in d1 < 0 ? d0 :
    (let v1 = d0 * 10 + d1 in
     let d2 = mh_d(p, 2) in d2 < 0 ? v1 :
     (let v2 = v1 * 10 + d2 in
      let d3 = mh_d(p, 3) in d3 < 0 ? v2 :
      (let v3 = v2 * 10 + d3 in
       let d4 = mh_d(p, 4) in d4 < 0 ? v3 :
       (let v4 = v3 * 10 + d4 in
        let d5 = mh_d(p, 5) in d5 < 0 ? v4 :
        (v4 * 10 + d5)))))));

/// Execute one iteration step for copy bytes.
effect(mmap) fn mh_copy_bytes_step(acc:int, i:int, ctx:int) -> int =
  let dst = buf_u64(ctx, 0) in let src = buf_u64(ctx, 8) in let _w = mh_sb(dst, i, buf_byte(src, i)) in
  acc + 1 + (_w & 0);

/// Helper function mh_copy_bytes handling copy bytes.
effect(mmap) fn mh_copy_bytes(dst:int, src:int, len:int, ctx:int) -> int =
  let _0 = buf_set_u64(ctx, 0, dst) in let _1 = buf_set_u64(ctx, 8, src) in
  len <= 0 ? 0 : iterate(mh_copy_bytes_step, len, 0, ctx + ((_0 + _1) & 0));

/// Helper function mh_append handling append.
effect(mmap) fn mh_append(buf:int, pos:int, lit:int, len:int, ctx:int) -> int =
  let _c = mh_copy_bytes(buf + pos, lit, len, ctx) in
  pos + len + (_c & 0);

/// Helper function mh_dec_len handling dec len.
effect(mmap) fn mh_dec_len(v:int) -> int =
  v >= 1000000 ? 7 :
  (v >= 100000 ? 6 :
  (v >= 10000 ? 5 :
  (v >= 1000 ? 4 :
  (v >= 100 ? 3 :
  (v >= 10 ? 2 : 1)))));

/// Write or encode put dec.
effect(mmap) fn mh_put_dec(dst:int, pos:int, v:int, ctx:int) -> int =
  let vv = v < 0 ? 0 : (v > 9999999 ? 9999999 : v) in let dl = mh_dec_len(vv) in let d0 = vv % 10 in let q1 = vv / 10 in let d1 = q1 % 10 in let q2 = q1 / 10 in let d2 = q2 % 10 in let q3 = q2 / 10 in
  let d3 = q3 % 10 in let q4 = q3 / 10 in let d4 = q4 % 10 in let q5 = q4 / 10 in let d5 = q5 % 10 in let d6 = (q5 / 10) % 10 in
  let w6 = dl >= 7 ? mh_sb(dst, pos + dl - 7, 48 + d6) : 0 in let w5 = dl >= 6 ? mh_sb(dst, pos + dl - 6, 48 + d5) : 0 in
  let w4 = dl >= 5 ? mh_sb(dst, pos + dl - 5, 48 + d4) : 0 in let w3 = dl >= 4 ? mh_sb(dst, pos + dl - 4, 48 + d3) : 0 in
  let w2 = dl >= 3 ? mh_sb(dst, pos + dl - 3, 48 + d2) : 0 in let w1 = dl >= 2 ? mh_sb(dst, pos + dl - 2, 48 + d1) : 0 in let w0 = mh_sb(dst, pos + dl - 1, 48 + d0) in
  pos + dl + ((w6 + w5 + w4 + w3 + w2 + w1 + w0 + (ctx & 0)) & 0);

/// Helper function mh_mb handling mb.
effect(mmap) fn mh_mb(b:int, off:int, p:int, plen:int, i:int) -> int = i >= plen ? 1 : (buf_byte(b, off + i) == buf_byte(p, i) ? 1 : 0);

/// Compare or query eq n.
effect(mmap) fn mh_eq_n(b:int, off:int, blen:int, p:int, plen:int) -> int =
  off < 0 || off + plen > blen || plen > 24 ? 0 :
  (mh_mb(b, off, p, plen, 0) & mh_mb(b, off, p, plen, 1) & mh_mb(b, off, p, plen, 2) & mh_mb(b, off, p, plen, 3)
   & mh_mb(b, off, p, plen, 4) & mh_mb(b, off, p, plen, 5) & mh_mb(b, off, p, plen, 6) & mh_mb(b, off, p, plen, 7)
   & mh_mb(b, off, p, plen, 8) & mh_mb(b, off, p, plen, 9) & mh_mb(b, off, p, plen, 10) & mh_mb(b, off, p, plen, 11)
   & mh_mb(b, off, p, plen, 12) & mh_mb(b, off, p, plen, 13) & mh_mb(b, off, p, plen, 14) & mh_mb(b, off, p, plen, 15)
   & mh_mb(b, off, p, plen, 16) & mh_mb(b, off, p, plen, 17) & mh_mb(b, off, p, plen, 18) & mh_mb(b, off, p, plen, 19)
   & mh_mb(b, off, p, plen, 20) & mh_mb(b, off, p, plen, 21) & mh_mb(b, off, p, plen, 22) & mh_mb(b, off, p, plen, 23));

/// Compare or query eq.
effect(mmap) fn mh_eq(b:int, off:int, blen:int, pat:int, plen:int, ctx:int) -> int = mh_eq_n(b, off, blen, pat, plen) + (ctx & 0);

/// Execute one iteration step for find.
effect(mmap) fn mh_find_step(acc:int, i:int, ctx:int) -> int =
  let prev = buf_u64(ctx, 64) in
  prev != 0 ? (acc & 0) :
  (let b = buf_u64(ctx, 16) in
   let blen = buf_u64(ctx, 24) in let pat = buf_u64(ctx, 32) in let plen = buf_u64(ctx, 40) in let pos = buf_u64(ctx, 48) + i in
   let m = (buf_byte(b, pos) & 255) != (buf_byte(pat, 0) & 255) ? 0 : mh_eq_n(b, pos, blen, pat, plen) in let _w = m == 1 ? buf_set_u64(ctx, 64, pos + 1) : 0 in
   (acc + _w) & 0);

/// Compare or query find.
effect(mmap) fn mh_find(b:int, start:int, blen:int, pat:int, plen:int, ctx:int) -> int =
  plen <= 0 || start < 0 || start + plen > blen ? (0 - 1) :
  (let limit = blen - start - plen + 1 in
   let _0 = buf_set_u64(ctx, 16, b) in let _1 = buf_set_u64(ctx, 24, blen) in let _2 = buf_set_u64(ctx, 32, pat) in let _3 = buf_set_u64(ctx, 40, plen) in let _4 = buf_set_u64(ctx, 48, start) in let _5 = buf_set_u64(ctx, 64, 0) in
   let _it = iterate(mh_find_step, limit, 0, ctx + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)) in let res = buf_u64(ctx, 64 + (_it & 0)) in
   res > 0 ? (res - 1) : (0 - 1));


/// Compare or query ieq b.
effect(mmap) fn mh_ieq_b(b:int, off:int, blen:int, p:int, i:int) -> int = off + i >= blen ? 0 : (bslice_to_lower(buf_byte(b, off + i)) == bslice_to_lower(buf_byte(p, i)) ? 1 : 0);

/// Compare or query ieq te.
effect(mmap) fn mh_ieq_te(b:int, off:int, blen:int, p:int) -> int =
  off + 18 > blen ? 0 :
  (let w0 = buf_u64(b, off) in
   let m0 = w0 & 9187201950435737471 in let l0 = w0 | (((((m0 + 4557430888798830399) & ((m0 + 2676586395008836901) ^ -1)) & (w0 ^ -1)) >> 2) & 2314885530818453536) in let q0 = buf_u64(p, 0) in
   let mq0 = q0 & 9187201950435737471 in let lp0 = q0 | (((((mq0 + 4557430888798830399) & ((mq0 + 2676586395008836901) ^ -1)) & (q0 ^ -1)) >> 2) & 2314885530818453536) in
   l0 != lp0 ? 0 :
   let w1 = buf_u64(b, off + 8) in let m1 = w1 & 9187201950435737471 in
   let l1 = w1 | (((((m1 + 4557430888798830399) & ((m1 + 2676586395008836901) ^ -1)) & (w1 ^ -1)) >> 2) & 2314885530818453536) in let q1 = buf_u64(p, 8) in let mq1 = q1 & 9187201950435737471 in
   let lp1 = q1 | (((((mq1 + 4557430888798830399) & ((mq1 + 2676586395008836901) ^ -1)) & (q1 ^ -1)) >> 2) & 2314885530818453536) in
   l1 != lp1 ? 0 :
   (mh_ieq_b(b, off, blen, p, 16) & mh_ieq_b(b, off, blen, p, 17)));

/// Compare or query ieq cc.
effect(mmap) fn mh_ieq_cc(b:int, off:int, blen:int, p:int) -> int =
  off + 17 > blen ? 0 :
  (let w0 = buf_u64(b, off) in
   let m0 = w0 & 9187201950435737471 in let l0 = w0 | (((((m0 + 4557430888798830399) & ((m0 + 2676586395008836901) ^ -1)) & (w0 ^ -1)) >> 2) & 2314885530818453536) in let q0 = buf_u64(p, 0) in
   let mq0 = q0 & 9187201950435737471 in let lp0 = q0 | (((((mq0 + 4557430888798830399) & ((mq0 + 2676586395008836901) ^ -1)) & (q0 ^ -1)) >> 2) & 2314885530818453536) in
   l0 != lp0 ? 0 :
   let w1 = buf_u64(b, off + 8) in let m1 = w1 & 9187201950435737471 in
   let l1 = w1 | (((((m1 + 4557430888798830399) & ((m1 + 2676586395008836901) ^ -1)) & (w1 ^ -1)) >> 2) & 2314885530818453536) in let q1 = buf_u64(p, 8) in let mq1 = q1 & 9187201950435737471 in
   let lp1 = q1 | (((((mq1 + 4557430888798830399) & ((mq1 + 2676586395008836901) ^ -1)) & (q1 ^ -1)) >> 2) & 2314885530818453536) in
   l1 != lp1 ? 0 :
   mh_ieq_b(b, off, blen, p, 16));

/// Compare or query ieq cl.
effect(mmap) fn mh_ieq_cl(b:int, off:int, blen:int, p:int) -> int =
  off + 15 > blen ? 0 :
  (let w0 = buf_u64(b, off) in
   let m0 = w0 & 9187201950435737471 in let l0 = w0 | (((((m0 + 4557430888798830399) & ((m0 + 2676586395008836901) ^ -1)) & (w0 ^ -1)) >> 2) & 2314885530818453536) in let q0 = buf_u64(p, 0) in
   let mq0 = q0 & 9187201950435737471 in let lp0 = q0 | (((((mq0 + 4557430888798830399) & ((mq0 + 2676586395008836901) ^ -1)) & (q0 ^ -1)) >> 2) & 2314885530818453536) in
   l0 != lp0 ? 0 :
   let w1 = buf_u64(b, off + 7) in let m1 = w1 & 9187201950435737471 in
   let l1 = w1 | (((((m1 + 4557430888798830399) & ((m1 + 2676586395008836901) ^ -1)) & (w1 ^ -1)) >> 2) & 2314885530818453536) in let q1 = buf_u64(p, 7) in let mq1 = q1 & 9187201950435737471 in
   let lp1 = q1 | (((((mq1 + 4557430888798830399) & ((mq1 + 2676586395008836901) ^ -1)) & (q1 ^ -1)) >> 2) & 2314885530818453536) in
   l1 == lp1 ? 1 : 0);

/// Execute one iteration step for ifind.
effect(mmap) fn mh_ifind_step(acc:int, i:int, ctx:int) -> int =
  let prev = buf_u64(ctx, 56) in
  prev != 0 ? (acc & 0) :
  (let b = buf_u64(ctx, 16) in
   let blen = buf_u64(ctx, 24) in let pat = buf_u64(ctx, 32) in let plen = buf_u64(ctx, 40) in let pos = buf_u64(ctx, 48) + i in
   let m = bslice_to_lower(buf_byte(b, pos) & 255) != bslice_to_lower(buf_byte(pat, 0) & 255) ? 0 :
           (plen == 18 ? mh_ieq_te(b, pos, blen, pat) : (plen == 17 ? mh_ieq_cc(b, pos, blen, pat) : mh_ieq_cl(b, pos, blen, pat))) in
   let _w = m == 1 ? buf_set_u64(ctx, 56, pos + 1) : 0 in
   (acc + _w) & 0);

/// Compare or query ifind.
effect(mmap) fn mh_ifind(b:int, start:int, blen:int, pat:int, plen:int, ctx:int) -> int =
  plen <= 0 || start < 0 || start + plen > blen ? 0 :
  (let limit = blen - start - plen + 1 in
   let _0 = buf_set_u64(ctx, 16, b) in let _1 = buf_set_u64(ctx, 24, blen) in let _2 = buf_set_u64(ctx, 32, pat) in let _3 = buf_set_u64(ctx, 40, plen) in let _4 = buf_set_u64(ctx, 48, start) in let _5 = buf_set_u64(ctx, 56, 0) in
   let _it = iterate(mh_ifind_step, limit, 0, ctx + ((_0 + _1 + _2 + _3 + _4 + _5) & 0)) in
   buf_u64(ctx, 56 + (_it & 0)));

// RFC 9112 smuggling conflict check (mirrors std_http1_framing_conflict)
/// Helper function mh_http_smuggling handling http smuggling.
fn mh_http_smuggling(has_cl:int, cl_count:int, has_te:int) -> int = ((has_cl == 1 && has_te == 1) || cl_count > 1 || has_te == 1) ? 1 : 0;


/// Execute one iteration step for cl.
effect(mmap) fn mh_cl_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in
  done != 0 ? acc :
  (let b = buf_u64(ctx, 16) in
   let maxo = buf_u64(ctx, 24) in let start = buf_u64(ctx, 32) in let pos = start + i in
   pos >= maxo ? (acc | 4294967296) :
   (let c = buf_byte(b, pos) in
    (c == 32 || c == 9) ? acc :
    ((c >= 48 && c <= 57) ? (((acc & 4294967295) * 10 + (c - 48)) & 4294967295) : (acc | 4294967296))));

/// Read or parse parse cl val.
effect(mmap) fn mh_parse_cl_val(rx:int, hdr_end:int, cl_pos:int, ctx:int) -> int =
  cl_pos <= 0 ? 0 :
  (let _0 = buf_set_u64(ctx, 16, rx) in
   let _1 = buf_set_u64(ctx, 24, hdr_end) in let _2 = buf_set_u64(ctx, 32, cl_pos - 1 + 15) in let r = iterate(mh_cl_step, 32, 0, ctx + ((_0 + _1 + _2) & 0)) in
   r & 4294967295);

/// Helper function mh_need_more handling need more.
fn mh_need_more(n:int, hdr_end:int, cl_val:int) -> int =
  hdr_end < 0 ? 1 :
  (cl_val > 8192 ? 0 :
   (let want = hdr_end + 4 + cl_val in
    n < want ? (want - n) : 0));

/// Execute one iteration step for read.
effect(read, mmap) fn mh_read_step(acc:int, i:int, rctx:int) -> int =
  let done = buf_u64(rctx, 48) in
  done != 0 ? acc :
  (let cfd = buf_u64(rctx, 0) in
   let rx = buf_u64(rctx, 8) in let max_n = buf_u64(rctx, 16) in let ctx = buf_u64(rctx, 24) in let sp = buf_u64(rctx, 32) in let n = buf_u64(rctx, 40) in
   n >= max_n ?
     (let _d = buf_set_u64(rctx, 48, 1) in n + (_d & 0)) :
   (let nr = sys_read(cfd, rx + n, max_n - n) in
    nr <= 0 ?
      (let _d = buf_set_u64(rctx, 48, 1) in n + (_d & 0)) :
    (let nn = n + nr in
     let _wn = buf_set_u64(rctx, 40, nn) in let he2 = nn >= 4 ? mh_find(rx, 0, nn, sp + 0, 4, ctx) : (0 - 1) in
     let cp2 = he2 >= 0 ? mh_ifind(rx, 0, he2, sp + 32, 15, ctx) : 0 in let cv2 = he2 >= 0 ? mh_parse_cl_val(rx, he2, cp2, ctx) : 0 in let nd2 = mh_need_more(nn, he2, cv2) in let _wd = nd2 == 0 ? buf_set_u64(rctx, 48, 1) : 0 in
     nn + ((_wn + _wd) & 0))));

/// Low-level syscall helper for read http.
effect(read, mmap) fn mh_read_http(cfd:int, rx:int, max_n:int, ctx:int, sp:int) -> int =
  let rctx = ctx + 7680 in let _0 = buf_set_u64(rctx, 0, cfd) in let _1 = buf_set_u64(rctx, 8, rx) in let _2 = buf_set_u64(rctx, 16, max_n) in let _3 = buf_set_u64(rctx, 24, ctx) in let _4 = buf_set_u64(rctx, 32, sp) in
  let _5 = buf_set_u64(rctx, 40, 0) in let _6 = buf_set_u64(rctx, 48, 0) in
  iterate(mh_read_step, 32, 0, rctx + ((_0 + _1 + _2 + _3 + _4 + _5 + _6) & 0));

// Fail-closed path traversal & protected path check
/// Execute one iteration step for pfx.
effect(mmap) fn mh_pfx_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 88) in let r = buf_u64(ctx, 96) in let bad = buf_byte(p, i) != buf_byte(r, i) ? 1 : 0 in
  acc | bad;

/// Compare or query prefix eq.
effect(mmap) fn mh_prefix_eq(p:int, plen:int, root:int, rlen:int, ctx:int) -> int =
  rlen <= 0 || plen < rlen ? 0 :
  (let _0 = buf_set_u64(ctx, 88, p) in
   let _1 = buf_set_u64(ctx, 96, root) in let bad = iterate(mh_pfx_step, rlen, 0, ctx + ((_0 + _1) & 0)) in
   bad == 0 ? 1 : 0);

/// Execute one iteration step for dd.
effect(mmap) fn mh_dd_step(acc:int, i:int, ctx:int) -> int =
  let p = buf_u64(ctx, 80) in let c = buf_byte(p, i) in let prev = i == 0 ? 0 : buf_byte(p, i - 1) in
  let hit = (prev == 0 || prev == 47) && c == 46 && buf_byte(p, i + 1) == 46 &&
    (buf_byte(p, i + 2) == 0 || buf_byte(p, i + 2) == 47) ? 1 : 0 in
  let _w = hit == 1 ? buf_set_u64(ctx, 72, 1) : 0 in
  (acc + _w) & 0;

/// Helper function mh_path_safe handling path safe.
effect(mmap) fn mh_path_safe(p:int, plen:int, root:int, rlen:int, ctx:int, sp:int) -> int =
  plen <= 0 || plen >= 512 ? 0 :
  (buf_byte(p, 0) != 47 ? 0 :
  (let _d0 = buf_set_u64(ctx, 72, 0) in
   let _d1 = buf_set_u64(ctx, 80, p) in let _di = iterate(mh_dd_step, plen, 0, ctx + ((_d0 + _d1) & 0)) in
   buf_u64(ctx, 72 + (_di & 0)) == 1 ? 0 :
  (mh_find(p, 0, plen, sp + 104, 11, ctx) >= 0 ? 0 :
  (mh_find(p, 0, plen, sp + 120, 11, ctx) >= 0 ? 0 :
  (mh_find(p, 0, plen, sp + 136, 24, ctx) >= 0 ? 0 :
  (mh_find(p, 0, plen, sp + 160, 19, ctx) >= 0 ? 0 :
  (rlen > 0 && mh_prefix_eq(p, plen, root, rlen, ctx) == 0 ? 0 : 1)))))));

/// Execute one iteration step for json copy str.
effect(mmap) fn mh_json_copy_str_step(acc:int, i:int, ctx:int) -> int =
  let done = (acc >> 32) & 1 in let len = acc & 4294967295 in
  done != 0 ? acc :
  (let src = buf_u64(ctx, 56) in
   let dst = buf_u64(ctx, 64) in let c = buf_byte(src, i) in
   (c == 34 || c == 0 || c == 92) ? (acc | 4294967296) :
   (let _w = mh_sb(dst, i, c) in (len + 1) + (_w & 0)));

/// Helper function mh_extract_path handling extract path.
effect(mmap) fn mh_extract_path(body:int, blen:int, dst:int, maxd:int, ctx:int, sp:int) -> int =
  let kp = mh_find(body, 0, blen, sp + 184, 6, ctx) in
  kp < 0 ? (0 - 1) :
  (let col = mh_find(body, kp + 6, blen, sp + 200, 1, ctx) in
   col < 0 ? (0 - 1) :
   (let q1 = mh_find(body, col + 1, blen, sp + 208, 1, ctx) in
    q1 < 0 ? (0 - 1) :
    (let _0 = buf_set_u64(ctx, 56, body + q1 + 1) in
     let _1 = buf_set_u64(ctx, 64, dst) in let n = iterate(mh_json_copy_str_step, maxd - 1, 0, ctx + ((_0 + _1) & 0)) & 4294967295 in let _z = buf_set_byte(dst, n, 0) in
     n + (_z & 0))));

/// Helper function mh_extract_id handling extract id.
effect(mmap) fn mh_extract_id(body:int, blen:int, ctx:int, sp:int) -> int =
  let kp = mh_find(body, 0, blen, sp + 192, 4, ctx) in
  kp < 0 ? (0 - 1) :
  (let col = mh_find(body, kp + 4, blen, sp + 200, 1, ctx) in
   col < 0 ? (0 - 1) :
   (let c1 = buf_byte(body, col + 1) in
    let off = (c1 == 32 || c1 == 9) ? (col + 2) : (col + 1) in let ch = buf_byte(body, off) in
    (ch >= 48 && ch <= 57) ? mh_parse_u(body, off, 12) : (0 - 1)));

/// Helper function mh_build_http handling build http.
effect(mmap) fn mh_build_http(tx:int, sline:int, slen:int, body:int, blen:int, ctx_sp:int) -> int =
  let ctx = buf_u64(ctx_sp, 0) in let sp = buf_u64(ctx_sp, 8) in let p0 = mh_append(tx, 0, sline, slen, ctx) in let p1 = mh_append(tx, p0, sp + 464, 50, ctx) in
  let p2 = mh_put_dec(tx, p1, blen, ctx) in let p3 = mh_append(tx, p2, sp + 520, 23, ctx) in
  mh_append(tx, p3, body, blen, ctx);


/// Helper function mh_build_http_ka handling build http ka.
effect(mmap) fn mh_build_http_ka(tx:int, sline:int, slen:int, body:int, blen:int, ctx_sp:int) -> int =
  let ctx = buf_u64(ctx_sp, 0) in let sp = buf_u64(ctx_sp, 8) in let ka = buf_u64(ctx_sp, 16) in let p0 = mh_append(tx, 0, sline, slen, ctx) in
  let p1 = mh_append(tx, p0, sp + 464, 50, ctx) in let p2 = mh_put_dec(tx, p1, blen, ctx) in let p3 = ka == 1 ? mh_append(tx, p2, sp + 1656, 28, ctx) : mh_append(tx, p2, sp + 520, 23, ctx) in
  mh_append(tx, p3, body, blen, ctx);

/// Low-level syscall helper for read rss pages.
effect(openat, read, close, mmap) fn mh_read_rss_pages(mem:int, sp:int, ctx:int) -> int =
  let sbuf = mem + 60416 in let fd = sys_openat(0 - 100, sp + 1712, 131072, 0) in
  fd < 0 ? 0 :
  (let nr = sys_read(fd, sbuf, 128) in
   let _cl = sys_close(fd + (nr & 0)) in
   nr <= 0 ? 0 :
   (let sp_pos = mh_find(sbuf, 0, nr, sp + 48 + 3, 1, ctx) in
    sp_pos < 0 ? 0 : (mh_parse_u(sbuf, sp_pos + 1, 10) + (_cl & 0))));

/// Helper function mh_probe_gsd handling probe gsd.
effect(net_tcp, close, mmap) fn mh_probe_gsd(mem:int, sp:int, ctx:int) -> int =
  let sau = mem + 57856 in let _f = mh_put16_le(sau, 0, 1) in let _c = mh_copy_bytes(sau + 2, sp + 1736, 17, ctx) in let _z = buf_set_byte(sau, 19, 0) in let ufd = sys_socket(1, 1, 0 + ((_f + _c + _z) & 0)) in
  ufd < 0 ? 0 :
  (let rc = sys_connect(ufd, sau, 20) in
   let _cl = sys_close(ufd + (rc & 0)) in
   rc == 0 ? (1 + (_cl & 0)) : (0 + (_cl & 0)));

/// Execute one iteration step for write all.
effect(write, mmap) fn mh_write_all_step(acc:int, i:int, wctx:int) -> int =
  let err = buf_u64(wctx, 32) in
  let off = buf_u64(wctx, 24) in
  let total = buf_u64(wctx, 16) in
  (err != 0 || off >= total) ? acc : (
    let fd = buf_u64(wctx, 0) in
    let buf = buf_u64(wctx, 8) in
    let nw = sys_write(fd, buf + off, total - off) in
    nw > 0 ? (let _o = buf_set_u64(wctx, 24, off + nw) in acc + nw + (_o & 0) + (i & 0)) :
    (nw == (0 - 4) || nw == (0 - 11)) ? acc : (let _e = buf_set_u64(wctx, 32, 1) in acc + (_e & 0))
  );
/// Low-level syscall helper for write all.
effect(write, mmap) fn mh_write_all(fd:int, buf:int, total:int) -> int =
  total <= 0 ? 0 : (
    let wctx = buf + 49088 in
    let _i = buf_set_u64(wctx, 0, fd) + buf_set_u64(wctx, 8, buf) + buf_set_u64(wctx, 16, total) + buf_set_u64(wctx, 24, 0) + buf_set_u64(wctx, 32, 0) in
    let _n = iterate(mh_write_all_step, 32, 0 + (_i & 0), wctx) in
    let err = buf_u64(wctx, 32) in
    let off = buf_u64(wctx, 24) in
    (err == 0 && off == total) ? (off + (_n & 0)) : (0 - 1)
  );

/// Helper function mh_jrpc_head handling jrpc head.
effect(mmap) fn mh_jrpc_head(jbuf:int, idv:int, ctx:int, sp:int) -> int =
  let p0 = mh_append(jbuf, 0, sp + 544, 22, ctx) in let p1 = idv < 0 ? mh_append(jbuf, p0, sp + 568, 4, ctx) : mh_put_dec(jbuf, p0, idv, ctx) in
  mh_append(jbuf, p1, sp + 576, 1, ctx);

/// Format or send send ret response.
effect(write, mmap) fn mh_send_ret(cfd:int, tx:int, hl:int, rv:int) -> int =
  let _w = mh_write_all(cfd, tx, hl) in rv + (_w & 0);


/// Helper function mh_query_safe handling query safe.
fn mh_query_safe(qlen:int) -> int = (qlen > 0 && qlen <= 128) ? 1 : 0;

/// Helper function mh_extract_pattern handling extract pattern.
effect(mmap) fn mh_extract_pattern(body:int, blen:int, dst:int, maxd:int, ctx:int, sp:int) -> int =
  let kp = mh_find(body, 0, blen, sp + 1920, 9, ctx) in
  kp < 0 ? (0 - 1) :
  (let col = mh_find(body, kp + 9, blen, sp + 200, 1, ctx) in
   col < 0 ? (0 - 1) :
   (let q1 = mh_find(body, col + 1, blen, sp + 208, 1, ctx) in
    q1 < 0 ? (0 - 1) :
    (let _0 = buf_set_u64(ctx, 56, body + q1 + 1) in
     let _1 = buf_set_u64(ctx, 64, dst) in let n = iterate(mh_json_copy_str_step, maxd - 1, 0, ctx + ((_0 + _1) & 0)) & 4294967295 in let _z = buf_set_byte(dst, n, 0) in
     n + (_z & 0))));

/// Execute one iteration step for hits.
effect(mmap) fn mh_hits_step(acc:int, i:int, hctx:int) -> int =
  let hay = buf_u64(hctx, 0) in let hlen = buf_u64(hctx, 8) in let ndl = buf_u64(hctx, 16) in let nlen = buf_u64(hctx, 24) in let next_i = buf_u64(hctx, 32) in
  i < next_i ? acc :
  (let p = mh_find(hay, i, hlen, ndl, nlen, hctx + 64) in
   p < 0 ? (let _w = buf_set_u64(hctx, 32, hlen) in acc + (_w & 0)) :
   (let _w = buf_set_u64(hctx, 32, p + nlen) in acc + 1 + (_w & 0)));

/// Helper function mh_count_hits handling count hits.
effect(mmap) fn mh_count_hits(hay:int, hlen:int, ndl:int, nlen:int, hctx:int) -> int =
  (hlen <= 0 || nlen <= 0 || nlen > hlen) ? 0 :
  (let _0 = buf_set_u64(hctx, 0, hay) in
   let _1 = buf_set_u64(hctx, 8, hlen) in let _2 = buf_set_u64(hctx, 16, ndl) in let _3 = buf_set_u64(hctx, 24, nlen) in let _4 = buf_set_u64(hctx, 32, 0) in
   iterate(mh_hits_step, hlen - nlen + 1, 0, hctx + ((_0 + _1 + _2 + _3 + _4) & 0)));

/// Format or send reply fs search response.
effect(net_tcp, openat, read, write, close, mmap) fn mh_reply_fs_search(cfd:int, mem:int, idv:int, body:int, blen:int, cspp:int) -> int =
  let tx = mem + 16384 in let jbuf = mem + 32768 in let pbuf = mem + 40960 in let fbuf = mem + 45056 in let qbuf = mem + 49152 in let ctx = mem + 53248 in let sp = mem + 58368 in let ka = buf_u64(cspp, 16) in
  let root = buf_u64(cspp, 24) in let rlen = buf_u64(cspp, 32) in let plen = mh_extract_path(body, blen, pbuf, 512, ctx, sp) in let qlen = mh_extract_pattern(body, blen, qbuf, 130, ctx, sp) in
  (mh_path_safe(pbuf, plen, root, rlen, ctx, sp) == 0 || mh_query_safe(qlen) == 0) ?
    (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
     let jl = mh_append(jbuf, jp, sp + 1320, 51, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp) in
     mh_send_ret(cfd, tx, hl, ka)) :
  (let fd = sys_openat(0 - 100, pbuf, 131072, 0) in
   fd < 0 ?
     (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
      let jl = mh_append(jbuf, jp, sp + 1376, 57, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp) in
      mh_send_ret(cfd, tx, hl, ka)) :
   (let nr = sys_read(fd, fbuf, 4096) in
    let _cl = sys_close(fd + (nr & 0)) in let nb = nr < 0 ? 0 : nr in let hits = mh_count_hits(fbuf, nb, qbuf, qlen, mem + 61440) in let gsd_ok = mh_probe_gsd(mem, sp, ctx) in
    let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in let j1 = mh_append(jbuf, jp, sp + 1936, 27, ctx) in let j2 = mh_put_dec(jbuf, j1, hits, ctx) in let j3 = mh_append(jbuf, j2, sp + 1968, 9, ctx) in
    let j4 = mh_put_dec(jbuf, j3, nb, ctx) in let j5 = mh_append(jbuf, j4, sp + 1984, 12, ctx) in let j6 = mh_put_dec(jbuf, j5, gsd_ok, ctx) in let jl = mh_append(jbuf, j6, sp + 2000, 2, ctx) in
    let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp) in
    mh_send_ret(cfd, tx, hl + (_cl & 0), ka)));

/// Low-level syscall helper for reply status.
effect(net_tcp, openat, read, write, close, mmap) fn mh_reply_status(cfd:int, mem:int, idv:int, sctx:int, cspp:int) -> int =
  let tx = mem + 16384 in let jbuf = mem + 32768 in let ctx = mem + 53248 in let sp = mem + 58368 in let ka = buf_u64(cspp, 16) in let gsd_ok = mh_probe_gsd(mem, sp, ctx) in
  let rss_pg = mh_read_rss_pages(mem, sp, ctx) in let srv_n = buf_u64(sctx, 40) in let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in let j1 = mh_append(jbuf, jp, sp + 1760, 83, ctx) in
  let j2 = mh_put_dec(jbuf, j1, gsd_ok, ctx) in let j3 = mh_append(jbuf, j2, sp + 1848, 13, ctx) in let j4 = mh_put_dec(jbuf, j3, rss_pg, ctx) in let j5 = mh_append(jbuf, j4, sp + 1864, 10, ctx) in
  let j6 = mh_put_dec(jbuf, j5, srv_n, ctx) in let jl = mh_append(jbuf, j6, sp + 1880, 22, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp) in
  mh_send_ret(cfd, tx, hl, ka);

/// Helper function mh_handle_conn handling handle conn.
effect(net_tcp, openat, read, write, close, mmap) fn mh_handle_conn(cfd:int, mem:int, allowed_root:int, allowed_len:int, sctx:int) -> int =
  let rx = mem in let tx = mem + 16384 in let jbuf = mem + 32768 in let pbuf = mem + 40960 in let fbuf = mem + 45056 in let ctx = mem + 53248 in let csp = mem + 53504 in let sp = mem + 58368 in
  let _cs0 = buf_set_u64(csp, 0, ctx) in let _cs1 = buf_set_u64(csp, 8, sp) in let cspp = csp + ((_cs0 + _cs1) & 0) in let n = mh_read_http(cfd, rx, 16384, ctx, sp) in
  n <= 0 ? 0 :
  (let hdr_end = mh_find(rx, 0, n, sp + 0, 4, ctx) in
   hdr_end < 0 ?
     (let hl = mh_build_http(tx, sp + 352, 24, sp + 584, 34, cspp) in
      mh_send_ret(cfd, tx, hl, 0)) :
   (let te_pos = mh_ifind(rx, 0, hdr_end, sp + 8, 18, ctx) in
    let cl_pos = mh_ifind(rx, 0, hdr_end, sp + 32, 15, ctx) in let cl_pos2 = cl_pos > 0 ? mh_ifind(rx, cl_pos - 1 + 15, hdr_end, sp + 32, 15, ctx) : 0 in let has_te = te_pos > 0 ? 1 : 0 in let has_cl = cl_pos > 0 ? 1 : 0 in
    let cl_cnt = cl_pos > 0 ? (cl_pos2 > 0 ? 2 : 1) : 0 in
    mh_http_smuggling(has_cl, cl_cnt, has_te) == 1 ?
      (let hl = mh_build_http(tx, sp + 352, 24, sp + 624, 39, cspp) in
       mh_send_ret(cfd, tx, hl, 0)) :
    (let cc_pos = mh_ifind(rx, 0, hdr_end, sp + 1688, 17, ctx) in
     let ka = cc_pos > 0 ? 0 : 1 in let _csk = buf_set_u64(csp, 16, ka) in let is_get = mh_eq(rx, 0, n, sp + 48, 4, ctx) in let is_post = mh_eq(rx, 0, n, sp + 56, 5, ctx) in
     (is_get == 0 && is_post == 0) ?
       (let hl = mh_build_http(tx, sp + 400, 31, sp + 664, 41, cspp) in
        mh_send_ret(cfd, tx, hl, 0)) :
     (is_get == 1 ?
       (mh_eq(rx, 4, hdr_end, sp + 64, 8, ctx) == 1 || mh_eq(rx, 4, hdr_end, sp + 72, 16, ctx) == 1 ?
          (let hl = mh_build_http_ka(tx, sp + 336, 15, sp + 784, 105, cspp + (_csk & 0)) in
           mh_send_ret(cfd, tx, hl, ka)) :
        mh_eq(rx, 4, hdr_end, sp + 88, 7, ctx) == 1 ?
          (let hl = mh_build_http_ka(tx, sp + 336, 15, sp + 896, 128, cspp + (_csk & 0)) in
           mh_send_ret(cfd, tx, hl, ka)) :
          (let hl = mh_build_http(tx, sp + 376, 22, sp + 712, 32, cspp) in
           mh_send_ret(cfd, tx, hl, 0))) :
     (mh_eq(rx, 5, hdr_end, sp + 96, 5, ctx) == 0 ?
        (let hl = mh_build_http(tx, sp + 376, 22, sp + 712, 32, cspp) in
         mh_send_ret(cfd, tx, hl, 0)) :
      (let body = rx + hdr_end + 4 in
       let blen = n - hdr_end - 4 in let cl_val = mh_parse_cl_val(rx, hdr_end, cl_pos, ctx) in
      (blen > 8192 || cl_val > 8192) ?
         (let hl = mh_build_http(tx, sp + 432, 30, sp + 744, 40, cspp) in
          mh_send_ret(cfd, tx, hl, 0)) :
       (let idv = mh_extract_id(body, blen, ctx, sp) in
        let has_ver = mh_find(body, 0, blen, sp + 216, 15, ctx) >= 0 || mh_find(body, 0, blen, sp + 232, 16, ctx) >= 0 ? 1 : 0 in
        let has_method = mh_find(body, 0, blen, sp + 248, 8, ctx) >= 0 ? 1 : 0 in let has_res = mh_find(body, 0, blen, sp + 256, 8, ctx) >= 0 ? 1 : 0 in let has_err = mh_find(body, 0, blen, sp + 264, 7, ctx) >= 0 ? 1 : 0 in
        (has_ver == 0 || has_method == 0 || has_res == 1 || has_err == 1) ?
          (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
           let jl = mh_append(jbuf, jp, sp + 1024, 52, ctx) in let hl = mh_build_http(tx, sp + 336, 15, jbuf, jl, cspp) in
           mh_send_ret(cfd, tx, hl, 0)) :
        (mh_find(body, 0, blen, sp + 272, 6, ctx) >= 0 ?
           (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
            let jl = mh_append(jbuf, jp, sp + 1080, 12, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp + (_csk & 0)) in
            mh_send_ret(cfd, tx, hl, ka)) :
         mh_find(body, 0, blen, sp + 280, 12, ctx) >= 0 ?
           (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
            let jl = mh_append(jbuf, jp, sp + 1096, 135, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp + (_csk & 0)) in
            mh_send_ret(cfd, tx, hl, ka)) :
        mh_find(body, 0, blen, sp + 296, 12, ctx) >= 0 ?
          mh_reply_status(cfd, mem, idv, sctx, cspp + (_csk & 0)) :
         mh_find(body, 0, blen, sp + 1904, 15, ctx) >= 0 ?
          (let _r0 = buf_set_u64(csp, 24, allowed_root) in
           let _r1 = buf_set_u64(csp, 32, allowed_len) in
           mh_reply_fs_search(cfd, mem, idv, body, blen, cspp + ((_csk + _r0 + _r1) & 0))) :
        mh_find(body, 0, blen, sp + 312, 10, ctx) >= 0 ?
           (let plen = mh_extract_path(body, blen, pbuf, 512, ctx, sp) in
            mh_path_safe(pbuf, plen, allowed_root, allowed_len, ctx, sp) == 0 ?
              (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
               let jl = mh_append(jbuf, jp, sp + 1320, 51, ctx) in let hl = mh_build_http(tx, sp + 336, 15, jbuf, jl, cspp) in
               mh_send_ret(cfd, tx, hl, 0)) :
            (let fd = sys_openat(0 - 100, pbuf, 131072, 0) in
             fd < 0 ?
               (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
                let jl = mh_append(jbuf, jp, sp + 1376, 57, ctx) in let hl = mh_build_http(tx, sp + 336, 15, jbuf, jl, cspp) in
                mh_send_ret(cfd, tx, hl, 0)) :
             (let rlen = sys_read(fd, fbuf, 4096) in
              let _cl = sys_close(fd + (rlen & 0)) in let nb = rlen < 0 ? 0 : rlen in let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in let j1 = mh_append(jbuf, jp, sp + 1440, 44, ctx) in
              let j2 = mh_put_dec(jbuf, j1, nb, ctx) in let jl = mh_append(jbuf, j2, sp + 1488, 2, ctx) in let hl = mh_build_http(tx, sp + 336, 15, jbuf, jl, cspp) in
              mh_send_ret(cfd, tx, hl + (_cl & 0), 0)))) :
           (let jp = mh_jrpc_head(jbuf, idv, ctx, sp) in
            let jl = mh_append(jbuf, jp, sp + 1496, 53, ctx) in let hl = mh_build_http_ka(tx, sp + 336, 15, jbuf, jl, cspp + (_csk & 0)) in
            mh_send_ret(cfd, tx, hl, ka))))))))));

/// Low-level syscall helper for epoll add.
effect(net_tcp, mmap) fn mh_epoll_add(efd:int, fd:int, events:int, data:int, ev:int) -> int =
  let w0 = mh_put32_le(ev, 0, events) in let w1 = buf_set_u64(ev, 4, data) in
  sys_epoll_ctl(efd, 1, fd, ev + ((w0 + w1) & 0));

/// Helper function mh_dispatch_ev handling dispatch ev.
effect(net_tcp, openat, read, write, close, mmap) fn mh_dispatch_ev(acc:int, k:int, sctx:int) -> int =
  let lfd = buf_u64(sctx, 0) in let mem = buf_u64(sctx, 8) in let root = buf_u64(sctx, 16) in let rlen = buf_u64(sctx, 24) in let efd = buf_u64(sctx, 32) in let ev = mem + 57728 in
  let evs = mem + 57984 in let eoff = evs + k * 12 in let events = mh_get32_le(eoff, 0) in let fd = buf_u64(eoff, 4) in
  fd == lfd ?
    (let cfd = sys_accept(lfd, 0, 0) in
     cfd < 0 ? acc :
     (let _to = mh_set_client_to(cfd, mem + 60672) in
      let _ea = mh_epoll_add(efd, cfd + (_to & 0), 8193, cfd, ev) in
      acc + (_ea & 0))) :
    ((events & 8216) != 0 ?
       (let _ed = sys_epoll_ctl(efd, 2, fd, 0) in
        let _cl = sys_close(fd + (_ed & 0)) in
        acc + (_cl & 0)) :
       (let ka = mh_handle_conn(fd, mem, root, rlen, sctx) in
        let srv = buf_u64(sctx, 40) in let _ws = buf_set_u64(sctx, 40, srv + 1) in
        ka == 1 ? (acc + 1 + (_ws & 0)) :
        (let _ed = sys_epoll_ctl(efd, 2, fd, 0) in
         let _cl = sys_close(fd + (_ed & 0)) in
         acc + 1 + ((_ws + _cl) & 0))));

/// Execute one iteration step for epoll.
effect(net_tcp, openat, read, write, close, mmap) fn mh_epoll_step(acc:int, i:int, sctx:int) -> int =
  let max_req = buf_u64(sctx, 48) in let served = buf_u64(sctx, 40) in
  (max_req > 0 && served >= max_req) ? acc :
  (let efd = buf_u64(sctx, 32) in
   let mem = buf_u64(sctx, 8) in let evs = mem + 57984 in let nev = sys_epoll_wait(efd, evs, 32, 200) in
   nev <= 0 ? (acc + (i & 0) * 0) :
   (let _d = iterate(mh_dispatch_ev, nev, 0, sctx) in
    acc + _d));

/// Run verification check for selftest.
effect(write, mmap) fn mh_selftest(mem:int) -> int =
  let ctx = mem + 53248 in let sp = mem + 58368 in let ok1 = mh_http_smuggling(1, 1, 1) == 1 ? 1 : 0 in let ok2 = mh_http_smuggling(1, 2, 0) == 1 ? 1 : 0 in
  let ok3 = mh_http_smuggling(1, 1, 0) == 0 ? 1 : 0 in let ok4 = mh_path_safe(sp + 1552, 11, sp + 328, 4, ctx, sp) == 1 ? 1 : 0 in
  let ok5 = mh_path_safe(sp + 1568, 18, sp + 328, 4, ctx, sp) == 0 ? 1 : 0 in let ok6 = mh_path_safe(sp + 1592, 13, sp + 1640, 1, ctx, sp) == 0 ? 1 : 0 in
  let ok7 = mh_path_safe(sp + 1608, 18, sp + 1640, 1, ctx, sp) == 0 ? 1 : 0 in let ok8 = mh_path_safe(sp + 1632, 8, sp, 0, ctx, sp) == 0 ? 1 : 0 in let tb = mem + 61184 in let _t0 = buf_set_u64(tb, 0, 3275364211029339971) in
  let _t1 = buf_set_u64(tb, 8, 2322283407023695180) in let _t2 = buf_set_u64(tb, 16, 221329696) in
  let cp_t = mh_ifind(tb, 0, 20, sp + 32, 15, ctx + ((_t0 + _t1 + _t2) & 0)) in let ok9 = mh_parse_cl_val(tb, 20, cp_t, ctx) == 91 ? 1 : 0 in
  let ok10 = (mh_need_more(104, 100, 91) == 91 && mh_need_more(195, 100, 91) == 0 && mh_need_more(50, 0 - 1, 0) == 1) ? 1 : 0 in let hb = mem + 61248 in
  let nb_t = mem + 61264 in let _h0 = buf_set_u64(hb, 0, 4209580512303016815) in let _h1 = buf_set_u64(hb, 8, 50) in let _n0 = buf_set_u64(nb_t, 0, 27503) in
  let ok11 = mh_count_hits(hb + ((_h0 + _h1) & 0), 9, nb_t + (_n0 & 0), 2, mem + 61440) == 2 ? 1 : 0 in
  let ok12 = (mh_query_safe(0) == 0 && mh_query_safe(129) == 0 && mh_query_safe(4) == 1) ? 1 : 0 in let long_p = mem + 61440 in
  let _lp0 = buf_set_u64(long_p, 0, 3275074807543131951) in let _lp1 = buf_set_u64(long_p, 8, 7959393455747395427) in
  let _lp2 = buf_set_u64(long_p, 16, 7165055686897658228) in let _lp3 = buf_set_u64(long_p, 24, 8030604434590543219) in let _lp4 = buf_set_u64(long_p, 32, 431328486754) in let _lpd = (_lp0 + _lp1 + _lp2 + _lp3 + _lp4) & 0 in
  let ok13 = mh_path_safe(long_p + _lpd, 37, long_p, 28, ctx, sp) == 1 ? 1 : 0 in let sum = ok1 + ok2 + ok3 + ok4 + ok5 + ok6 + ok7 + ok8 + ok9 + ok10 + ok11 + ok12 + ok13 in
  let _w = sys_write(1, sum == 13 ? "MCP_HOT_SELFTEST_OK checks=13\n" : "MCP_HOT_SELFTEST_FAIL\n", sum == 13 ? 30 : 22) in
  sum == 13 ? 0 : (1 + (_w & 0));

/// Helper function mh_run_server handling run server.
effect(net_tcp, openat, read, write, close, mmap) fn mh_run_server(mem:int, port:int, max_req:int, root:int, rlen:int) -> int =
  let sa = mem + 57344 in let sctx = mem + 57600 in let ev = mem + 57728 in let _f = mh_put16_le(sa, 0, 2) in let _p = mh_put16_be(sa, 2, port) in let _i0 = buf_set_byte(sa, 4, 127) in
  let _i1 = buf_set_byte(sa, 5, 0) in let _i2 = buf_set_byte(sa, 6, 0) in let _i3 = buf_set_byte(sa, 7, 1) in let lfd = sys_socket(2, 1, 0 + ((_f + _p + _i0 + _i1 + _i2 + _i3) & 0)) in
  let _ro = mh_put32_le(mem + 60672, 0, 1) in let _so = lfd >= 0 ? sys_setsockopt(lfd, 1, 2, mem + 60672 + (_ro & 0), 4) : 0 in
  let br = lfd >= 0 ? sys_bind(lfd, sa, 16 + (_so & 0)) : (0 - 1) in let lr = br == 0 ? sys_listen(lfd, 128) : (0 - 1) in
  let efd = lr == 0 ? sys_epoll_create1(524288) : (0 - 1) in let ea = efd >= 0 ? mh_epoll_add(efd, lfd, 1, lfd, ev) : (0 - 1) in
  ea != 0 ?
    (let _w = sys_write(2, "MCP_HOT_BIND_FAIL\n", 18) in 2 + (_w & 0)) :
  (let _c0 = buf_set_u64(sctx, 0, lfd) in
   let _c1 = buf_set_u64(sctx, 8, mem) in let _c2 = buf_set_u64(sctx, 16, root) in let _c3 = buf_set_u64(sctx, 24, rlen) in let _c4 = buf_set_u64(sctx, 32, efd) in
   let _c5 = buf_set_u64(sctx, 40, 0) in let _c6 = buf_set_u64(sctx, 48, max_req) in let nloop = max_req > 0 ? (max_req * 4 + 64) : 1000000000 in
   let served = iterate(mh_epoll_step, nloop, 0, sctx + ((_c0 + _c1 + _c2 + _c3 + _c4 + _c5 + _c6) & 0)) in let _ce = sys_close(efd + (served & 0)) in let _cl = sys_close(lfd + (_ce & 0)) in
   0 + (_cl & 0));

/// Write or encode set client to.
effect(net_tcp, mmap) fn mh_set_client_to(cfd:int, tv:int) -> int =
  let u0 = buf_set_u64(tv, 0, 5) in
  let u1 = buf_set_u64(tv, 8, 0) in
  let s1 = sys_setsockopt(cfd, 1, 20, tv + ((u0 + u1) & 0), 16) in
  let s2 = sys_setsockopt(cfd, 1, 21, tv + (s1 & 0), 16) in
  (s1 + s2) & 0;

/// Helper function mh_ignore_sigpipe handling ignore sigpipe.
effect(mmap, proc) fn mh_ignore_sigpipe(act:int) -> int =
  let z0 = buf_set_u64(act, 0, 1) in
  let z1 = buf_set_u64(act, 8, 0) in
  let z2 = buf_set_u64(act, 16, 0) in
  let z3 = buf_set_u64(act, 24, 0) in
  sys_rt_sigaction(13, act + ((z0 + z1 + z2 + z3) & 0), 0, 8) & 0;

/// Helper function mh_cli_start handling cli start.
effect(net_tcp, openat, read, write, close, mmap) fn mh_cli_start(mem:int, sp:int, argc:int, a1:int) -> int =
  let port = a1 != 0 ? mh_parse_u(a1, 0, 6) : 18411 in let max_req = argc >= 3 ? mh_parse_u(cli_argv_ptr(2), 0, 10) : 0 in
  let root = argc >= 4 ? cli_argv_ptr(3) : (sp + 328) in let rlen = argc >= 4 ? mh_strlen(root, 256) : 4 in
  mh_run_server(mem, port, max_req, root, rlen);

/// Entry point for mcp_webagents_hot daemon.
effect(net_tcp, proc, openat, read, write, close, mmap, exit_group) fn main(x:int) -> int =
  let mem = sys_mmap_rw(65536) in let _sig = mh_ignore_sigpipe(mem + 60672) in let sp = mem + 58368 in let _ip = mh_init_pool(sp) in let argc = cli_argc() in
  let a1 = argc >= 2 ? cli_argv_ptr(1) : 0 in let is_st = a1 != 0 && (buf_byte(a1, 0) == 45 && buf_byte(a1, 1) == 45 && buf_byte(a1, 2) == 115 && buf_byte(a1, 3) == 101 && buf_byte(a1, 4) == 108 && buf_byte(a1, 5) == 102 && buf_byte(a1, 6) == 116 && buf_byte(a1, 7) == 101 && buf_byte(a1, 8) == 115 && buf_byte(a1, 9) == 116 && buf_byte(a1, 10) == 0) ? 1 : 0 in
  is_st == 1 ? mh_selftest(mem + (_ip & 0)) : mh_cli_start(mem, sp + (_ip & 0), argc, a1);
