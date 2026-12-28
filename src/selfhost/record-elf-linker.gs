// Pure-GS Linux x86-64 ELF executable linker for s32 record kernels.
// Consumes raw machine bytes emitted by record-emitter.gs and produces
// a standalone executable ELF64 binary with optional seccomp-BPF isolation.
//
// Input g (magic 92001 — single-entry kernel):
//   g[0] = 92001 (magic)
//   g[1] = nBytes (kernel machine byte length)
//   g[2] = entryOffset (entry offset within kernel bytes)
//   g[3] = regions (1..3)
//   g[4] = scalars (0..4)
//   g[5] = boolMask (bit k = 1 if scalar k is bool)
//   g[6] = flags (bit 0: zeroOwned, bit 1: resultIsScalar, bit 2: isolate, bit 9: net_udp, bit 12: strict_ceiling)
//   g[7] = 0
//   g[8 .. 8+nBytes-1] = raw x86-64 kernel machine bytes (0..255)
//
// Input g (magic 92002 — multi-entry frontend-image, 15 entries):
//   g[0] = 92002 (magic)
//   g[1] = klen (kernel machine byte length)
//   g[2] = ecnt (entry count; must be 15)
//   g[3] = slen (header_stub.bin byte length; >= 5289)
//   g[4] = glen (grammar.s32 byte length)
//   g[5] = tlen (diag_strings.bin byte length)
//   g[6 .. 20] = entry_off[0..14]
//   g[21 .. 21+total-1] = raw bytes (stub || kernel || grammar || strings)
//
// Output s (262144 words, zero-initialized):
//   s[0] = status (1 = ok, 0 = error)
//   s[1] = total ELF byte length
//   s[2] = entry stub byte length (92001) or entry count (92002)
//   s[3] = kernel offset in ELF file
//   s[64 .. 64+elfBytes-1] = executable Linux x86-64 ELF bytes (0..255)

/// Updates state for record-elf-linker el byte 1.
fn el_b1(s:ints,a:int) -> ints = let p=ints_get(s, 4, 0) in ints_set(ints_set(s,64+p,a),4,p+1);
/// Computes updated state for record-elf-linker el byte 2.
fn el_b2(s:ints,a:int,b:int) -> ints = el_b1(el_b1(s,a),b);
/// Computes updated state for record-elf-linker el byte 3.
fn el_b3(s:ints,a:int,b:int,c:int) -> ints = el_b1(el_b2(s,a,b),c);
/// Computes updated state for record-elf-linker el byte 4.
fn el_b4(s:ints,a:int,b:int,c:int,d:int) -> ints = el_b2(el_b2(s,a,b),c,d);
/// Computes updated state for record-elf-linker el byte 5.
fn el_b5(s:ints,a:int,b:int,c:int,d:int,e:int) -> ints = el_b1(el_b4(s,a,b,c,d),e);

/// Updates state for record-elf-linker el w32 at.
fn el_w32_at(s:ints,pos:int,v:int) -> ints =
 ints_set(ints_set(ints_set(ints_set(s,64+pos,v&255),65+pos,(v>>8)&255),66+pos,(v>>16)&255),67+pos,(v>>24)&255);

/// Updates state for record-elf-linker el u32.
fn el_u32(s:ints,v:int) -> ints = let p=ints_get(s, 4, 0) in ints_set(el_w32_at(s,p,v),4,p+4);
/// Emit eight packed recipe bytes in little-endian order.
fn el_u64(s:ints,v:int) -> ints = el_u32(el_u32(s,v),v>>32);
/// Updates state for record-elf-linker el rel.
fn el_rel(s:ints,lbl:int) -> ints =
 let p=ints_get(s, 4, 0),r=ints_get(s, 5, 0) in
 ints_set(ints_set(ints_set(ints_set(s,16+2*r,p),17+2*r,lbl),5,r+1),4,p+4);
/// Updates state for record-elf-linker el mark.
fn el_mark(s:ints,lbl:int) -> ints = ints_set(s,6+lbl,ints_get(s, 4, 0));


// Constant ELF and non-policy wrapper byte runs use packed LE words, preserving exact emissions.
/// Write one exact sparse immutable ELF header byte.
fn el_header_step(s:ints,i:int,t:text) -> ints ensures ints_len(result)==ints_len(s) =
 let j=4*i,a=el_hex_digit(text_get(t,j,-1)),b=el_hex_digit(text_get(t,j+1,-1)),
 c=el_hex_digit(text_get(t,j+2,-1)),d=el_hex_digit(text_get(t,j+3,-1)) in
 a<0||b<0||c<0||d<0?ints_set(s,0,0):ints_set(s,16*a+b,16*c+d);
/// Updates state for record-elf-linker el header.
fn el_header(s:ints) -> ints =
 iterate(el_header_step,28,s,"04b0407f4145424c43464402450146015002523e540158b05a4060407440763878028001840592409a40b110b851b9e5ba74bb64bc06e810");
/// Computes updated state for record-elf-linker el exit.
fn el_exit(s:ints,code:int) -> ints =
 el_b1(el_u64(el_b5(s,191,code,0,0,0),1082287778126904504),11);

/// Computes updated state for record-elf-linker el bpf.
fn el_bpf(s:ints,op:int,jt:int,jf:int,k:int) -> ints =
 el_u32(el_b4(s,op,0,jt,jf),k);
/// Computes updated state for record-elf-linker el bpf return.
fn el_bpf_ret(s:ints,hi:int) -> ints = el_b4(el_b4(s,6,0,0,0),0,0,hi==1 ? 255 : 0,hi==1 ? 127 : 128);
/// Computes updated state for record-elf-linker el bpf check.
fn el_bpf_check(s:ints,off:int,val:int) -> ints =
 el_bpf_ret(el_bpf(el_bpf(s,32,0,0,off),21,1,0,val),0);
/// Computes updated state for record-elf-linker el bpf check neg1.
fn el_bpf_check_neg1(s:ints,off:int) -> ints =
 el_bpf_ret(el_b4(el_b4(el_bpf(s,32,0,0,off),21,0,1,0),255,255,255,255),0);
/// Computes updated state for record-elf-linker el bpf and compare equal.
fn el_bpf_and_eq(s:ints,off:int,mask:int,want:int) -> ints =
 el_bpf_ret(el_bpf_ret(el_bpf(el_bpf(el_bpf(s,32,0,0,off),84,0,0,mask),21,1,0,want),0),1);
/// Computes updated state for record-elf-linker el bpf any fd.
fn el_bpf_any_fd(s:ints,nr:int) -> ints =
 el_bpf_ret(el_bpf_check(el_bpf(s,21,0,4,nr),20,0),1);
/// Computes updated state for record-elf-linker el bpf fixed fd.
fn el_bpf_fixed_fd(s:ints,nr:int,fd:int) -> ints =
 el_bpf_ret(el_bpf_check(el_bpf_check(el_bpf(s,21,0,7,nr),16,fd),20,0),1);

/// Computes updated state for record-elf-linker el bpf rw mut.
fn el_bpf_rw_mut(s:ints,allow_fs_rw:int) -> ints =
 allow_fs_rw==1?el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,16),1),21,0,1,306),1),21,0,1,266),1),21,0,1,95),1),21,0,1,285),1),21,0,1,94),1),21,0,1,76),1),21,0,1,86),1),21,0,1,319),1),21,0,1,268),1),21,0,1,258),1),21,0,1,263),1),21,0,1,316),1),21,0,1,82),1),21,0,1,83),1),21,0,1,84),1),21,0,1,87),1),21,0,1,90),1),21,0,1,77),1),21,0,1,88),1),21,0,1,91),1),21,0,1,92),1),21,0,1,93),1),21,0,1,280),1),21,0,1,75),1),21,0,1,18),1):s;
/// Computes updated state for record-elf-linker el bpf fs ext.
fn el_bpf_fs_ext(s:ints) -> ints =
 el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,5),1),21,0,1,137),1),21,0,1,4),1),21,0,1,21),1),21,0,1,267),1),21,0,1,79),1),21,0,1,72),1),21,0,1,332),1),21,0,1,437),1),21,0,1,17),1),21,0,1,138),1);
/// Computes updated state for record-elf-linker el bpf time ext.
fn el_bpf_time_ext(s:ints) -> ints =
 el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,318),1),21,0,1,35),1),21,0,1,230),1);
/// Computes updated state for record-elf-linker el bpf proc arg2.
fn el_bpf_proc_arg2(s:ints,nr:int,a0:int,a1:int) -> ints =
 el_bpf_ret(el_bpf_check(el_bpf_check(el_bpf_check(el_bpf_check(el_bpf(s,21,0,13,nr),16,a0),20,0),24,a1),28,0),1);
/// Computes updated state for record-elf-linker el bpf proc ext.
fn el_bpf_proc_ext(s:ints) -> ints =
 el_bpf_proc_arg2(el_bpf_proc_arg2(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,107),1),21,0,1,56),1),21,0,1,62),1),21,0,1,247),1),21,0,1,39),1),21,0,1,102),1),21,0,1,22),1),157,38,1),317,1,0);
/// Computes updated state for record-elf-linker el bpf net ext.
fn el_bpf_net_ext(s:ints) -> ints =
 el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,42),1),21,0,1,44),1),21,0,1,45),1),21,0,1,49),1),21,0,1,50),1),21,0,1,51),1),21,0,1,54),1),21,0,1,55),1),21,0,1,288),1),21,0,1,291),1),21,0,1,233),1),21,0,1,7),1),21,0,1,43),1);
/// Computes updated state for record-elf-linker el bpf udp ext.
fn el_bpf_udp_ext(s:ints) -> ints =
 el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,44),1),21,0,1,45),1),21,0,1,49),1),21,0,1,51),1),21,0,1,54),1);
/// Computes updated state for record-elf-linker el bpf sock tcp.
fn el_bpf_sock_tcp(s:ints) -> ints =
 el_bpf_ret(el_bpf_ret(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(s,21,0,9,41),32,0,0,16),21,2,0,1),21,1,0,2),21,0,4,10),32,0,0,24),84,0,0,4294440959),21,0,1,1),1),0);
/// Computes updated state for record-elf-linker el bpf sock udp.
fn el_bpf_sock_udp(s:ints) -> ints =
 el_bpf_ret(el_bpf_ret(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(s,21,0,8,41),32,0,0,16),21,1,0,2),21,0,4,10),32,0,0,24),84,0,0,4294440959),21,0,1,2),1),0);
/// Computes updated state for record-elf-linker el bpf sock both.
fn el_bpf_sock_both(s:ints) -> ints =
 el_bpf_ret(el_bpf_ret(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(el_bpf(s,21,0,10,41),32,0,0,16),21,2,0,1),21,1,0,2),21,0,5,10),32,0,0,24),84,0,0,4294440959),21,1,0,1),21,0,1,2),1),0);
/// Computes updated state for record-elf-linker el bpf net all.
fn el_bpf_net_all(s:ints,m:int) -> ints =
 m==3?el_bpf_net_ext(el_bpf_ret(el_bpf(el_bpf_sock_both(s),21,0,1,232),1)):
 m==2?el_bpf_udp_ext(el_bpf_sock_udp(s)):
 m==1?el_bpf_net_ext(el_bpf_ret(el_bpf(el_bpf_sock_tcp(s),21,0,1,232),1)):s;
/// Computes updated state for record-elf-linker el sc fd.
fn el_sc_fd(s:ints,nr:int,any_f:int) -> ints =
 any_f==1?el_bpf_any_fd(s,nr):el_bpf_fixed_fd(s,nr,nr);
/// Computes updated state for record-elf-linker el sc time.
fn el_sc_time(s:ints,en:int) -> ints =
 en==1?el_bpf_time_ext(el_bpf_ret(el_bpf_check(el_bpf_ret(el_bpf(el_bpf(el_bpf(el_bpf(s,21,0,8,228),32,0,0,16),21,2,0,0),21,1,0,1),0),20,0),1)):s;
/// Computes updated state for record-elf-linker el sc fd3.
fn el_sc_fd3(s:ints,en:int) -> ints =
 en==1?el_bpf_any_fd(s,3):s;
/// Computes updated state for record-elf-linker el sc fs.
fn el_sc_fs(s:ints,rw:int,ro:int) -> ints =
 rw==1?el_bpf_fs_ext(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_and_eq(el_bpf(s,21,0,5,257),32,131072,131072),21,0,1,5),1),21,0,1,6),1),21,0,1,8),1),21,0,1,74),1),21,0,1,73),1),21,0,1,89),1),21,0,1,262),1)):
 ro==1?el_bpf_fs_ext(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_and_eq(el_bpf(s,21,0,5,257),32,131075,131072),21,0,1,5),1),21,0,1,6),1),21,0,1,8),1),21,0,1,73),1),21,0,1,89),1),21,0,1,262),1)):s;
/// Computes updated state for record-elf-linker el sc mem.
fn el_sc_mem(s:ints,en:int) -> ints =
 en==1?el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,11),1),21,0,1,12),1):s;
/// Computes updated state for record-elf-linker el sc dir.
fn el_sc_dir(s:ints,en:int) -> ints =
 en==1?el_bpf_ret(el_bpf(s,21,0,1,217),1):s;
/// Computes updated state for record-elf-linker el sc proc.
fn el_sc_proc(s:ints,en:int) -> ints =
 en==1?el_bpf_proc_ext(el_bpf_and_eq(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(s,21,0,1,33),1),21,0,1,13),1),21,0,1,7),1),21,0,1,80),1),21,0,1,58),1),21,0,1,59),1),21,0,1,61),1),21,0,1,57),1),21,0,5,293),24,4294440959,0)):s;
/// Computes updated state for record-elf-linker el seccomp filter caps.
fn el_seccomp_filter_caps(s:ints,allow_time:int,allow_fs_ro:int,allow_fs_rw:int,allow_net_tcp:int,allow_mem:int,allow_fs_dir:int,allow_proc:int) -> ints =
 let any_rd=(allow_fs_ro==1||allow_fs_rw==1||allow_net_tcp>0)?1:0,
     any_wr=(allow_fs_rw==1||allow_net_tcp>0)?1:0,
     s1=el_bpf(el_bpf_ret(el_b4(el_b4(el_bpf(s,32,0,0,4),21,0,1,0),62,0,0,192),0),32,0,0,0),
     s2=el_sc_fd(s1,0,any_rd),
     s3=el_sc_fd(s2,1,any_wr),
     s4=el_bpf_check(el_bpf_check(el_bpf_check(el_bpf_check(el_bpf(s3,21,0,31,9),16,0),20,0),32,3),36,0),
     s5=el_bpf_check_neg1(el_bpf_check_neg1(el_bpf_check(el_bpf_check(s4,40,34),44,0),48),52),
     s6=el_bpf_ret(el_bpf_check(el_bpf_check(s5,56,0),60,0),1),
     s7=el_sc_time(s6,allow_time),
     s8=el_sc_fd3(s7,any_rd),
     s9=el_sc_fs(s8,allow_fs_rw,allow_fs_ro),
     s10=el_bpf_net_all(s9,allow_net_tcp),
     s11=el_sc_mem(s10,allow_mem),
     s12=el_sc_dir(s11,allow_fs_dir),
     s13=el_sc_proc(s12,allow_proc) in
 el_bpf_ret(el_bpf_ret(el_bpf(el_bpf_ret(el_bpf(el_bpf_rw_mut(s13,allow_fs_rw),21,0,1,60),1),21,0,1,231),1),0);





/// Computes updated state for record-elf-linker el transfer.
fn el_transfer(s:ints,fd:int,dyn:int) -> ints =
 let s1=dyn==1?el_b1(el_u64(s,47846201132360),0):s,
     s2=el_u32(el_b1(s1,191),fd),
     s3=el_b2(el_u32(el_u32(el_b1(s2,184),fd),-2092432113),248,252),
     s4=el_b2(el_u32(s3,-1080305),255,255),
     s5=el_rel(el_b5(s4,72,133,192,15,142),0),
     s6=el_u64(s5,-8858648459444092600) in
 el_u32(s6,-38);

/// Computes updated state for record-elf-linker el region one byte.
fn el_region_one_b(s:ints,i:int,hdr:int) -> ints =
 let s5=el_rel(el_u32(el_u64(el_u32(el_u32(s,614762828),hdr+i*16+8),5315374873296552264),-2029007815),1) in
 i==0?el_b3(s5,77,137,230):s5;

/// Computes updated state for record-elf-linker el region one.
fn el_region_one(s:ints,i:int,hdr:int) -> ints =
 el_region_one_b(el_u32(el_u32(el_rel(el_b5(el_u32(el_u32(s,612666184),i*8),72,57,200,15,135),1),612665672),hdr+i*16),i,hdr);

/// Computes updated state for record-elf-linker el scalar one.
fn el_scalar_one(s:ints,i:int,g:ints) -> ints =
 let reg=ints_get(g, 3, 0),sca=ints_get(g, 4, 0),bmask=ints_get(g, 5, 0),hdr=(reg+sca)*8,
     s1=el_u32(el_u32(s,612666184),(reg+i)*8),
     isb=(bmask>>i)&1,
     s2=isb==1?el_rel(el_b2(el_u32(s1,33063752),15,135),1):s1 in
 el_u32(el_u32(s2,612665672),hdr+reg*16+i*8);

/// Computes updated state for record-elf-linker el map.
fn el_map(s:ints) -> ints =
 el_b3(el_rel(el_fixed(s,"31ff4c89e64885f67505be00000200ba0300000041ba2200000049c7c0ffffffff4531c9b8090000000f054885c00f88"),2),73,137,197);

/// Updates state for record-elf-linker el copy byte.
fn el_copy_byte(s:ints,i:int,g:ints,base:int,sbase:int,off:int) -> ints =
 ints_set(s,base+off+i,ints_get(g, sbase+off+i, 0));
/// Computes updated state for record-elf-linker el copy seg step.
fn el_copy_seg_step(s:ints,k:int,g:ints,base:int,sbase:int,nb:int) -> ints =
 (let __ia1003_5=262144*k in let __lv1003_0=nb-__ia1003_5,__lv1003_1=__lv1003_0<=0?0:__lv1003_0>262144?262144:__lv1003_0 in
 __lv1003_1==0?s:iterate(el_copy_byte,__lv1003_1,s,g,base,sbase,__ia1003_5));

/// Computes updated state for record-elf-linker el patch one.
fn el_patch_one(s:ints,i:int) -> ints =
 let pos=ints_get(s, 16+2*i, 0),lbl=ints_get(s, 17+2*i, 0),target=ints_get(s, 6+lbl, 0) in
 el_w32_at(s,pos,target-pos-4);


/// Decode one immutable hexadecimal digit of a fixed wrapper recipe.
fn el_hex_digit(c:int) -> int = c>=48&&c<=57?c-48:c>=97&&c<=102?c-87:-1;
/// Append one fixed literal byte at the canonical current ELF cursor.
fn el_fixed_step(s:ints,i:int,t:text) -> ints ensures ints_len(result)==ints_len(s) =
 let a=el_hex_digit(text_get(t,2*i,-1)),b=el_hex_digit(text_get(t,2*i+1,-1)) in
 a<0||b<0?ints_set(s,0,0):el_b1(s,16*a+b);
/// Copy an immutable bounded wrapper byte sequence without modifying its instructions.
fn el_fixed(s:ints,t:text) -> ints ensures ints_len(result)==ints_len(s) =
 let n=text_len(t) in n<2||n>2048||n%2!=0?ints_set(s,0,0):iterate(el_fixed_step,n/2,s,t);
/// Trim compiler inventory results only under an explicit GSIP receipt.
/// Validate success, typed/raw magic, raw total, positive words and actual owner extent.
/// The unmarked legacy region/S3/S4/S5 output paths retain their original semantics.
fn el_trim_z(s:ints) -> ints =
 el_fixed(s,"4881fa0000400074164881fa00000001740d4881fa000080000f85c200000081befc1f0000475349500f94c174314881fa00008000742881bef0ab000079630100751c8b86f4ab000085c00f8490000000488d0480488d048500ac0000eb68833e0175308b460485c0742984c9752b837e0c01740b4881fa00008000740ceb3f488d048500001000eb3d488d048500010000eb3384c9753feb4783f809723881be00200000adee0000741481be00200000efef000075203986142000007518488d0485002000004839d0760684c97507eb2d4889c2eb286a035f6a3c580f050f0b4881fa00000100761548837c16f800750d4883ea084881fa0000010077eb");

/// Computes updated state for record-elf-linker el emit mid3.
fn el_emit_mid3(s:ints,resSca:int) -> ints =
 el_exit(el_mark(el_exit(el_mark(el_exit(el_mark(el_exit(el_transfer(resSca==1?el_u32(el_u64(s,-4979141395076576952),8):el_trim_z(el_b2(el_u32(s,1290701132),137,242)),1,resSca==1?0:1),0),0),2),1),3),2),4);


/// Computes updated state for record-elf-linker el byte 3.
fn el_b3_3(s:ints,b:int) -> ints = el_b3(el_b3(el_b3(s,77,b,244),77,b,244),77,b,244);
/// Computes updated state for record-elf-linker el emit mid.
fn el_emit_mid(s:ints,hdr:int,zo:int,resSca:int) -> ints =
 let s8=el_map(zo==0&&resSca==0?el_b3_3(s,1):s),
     s9=zo==0&&resSca==0?el_b3_3(s8,41):s8 in
 (el_emit_mid3(el_rel(el_u32(el_u64(el_rel(el_b1(el_u32(el_b3(el_u64(el_u64(el_u64(el_transfer((zo==1?el_u32(el_u64(s9,-8553191106837313204),-232174366):
                    el_b2(el_u32(s9,1290701132),137,226)),0,1),5500655829303705939),-683059613493563511),5188148969766520181),141,148,36),hdr+32),232),3),5213862429418675777),-2062560635),1),resSca));
/// Updates state for record-elf-linker el emit tail3.
fn el_emit_tail3(s:ints,koff:int,tot:int) -> ints =
 ints_set(ints_set(ints_set(ints_set(el_w32_at(el_w32_at(iterate(el_patch_one,ints_get(s, 5, 0),ints_set(s,4,tot)),96,tot),104,tot),3,koff),2,koff-176),1,tot),0,1);

/// Updates state for record-elf-linker el emit tail.
fn el_emit_tail(s:ints,g:ints,nb:int,eoff:int) -> ints =
 let koff=ints_get(s, 4, 0) in
 (el_emit_tail3(iterate(el_copy_seg_step,7,(ints_set(s,9,koff+eoff)),g,64+koff,8,nb),koff,(koff+nb)));




/// Computes updated state for record-elf-linker el patch 92002 one.
fn el_patch_92002_one(s:ints,i:int,g:ints,slen:int,klen:int) -> ints =
 let site=(i==0?1747:i==1?1986:i==2?2228:i==3?2390:i==4?2569:i==5?2780:i==6?3054:i==7?3326:i==8?3597:i==9?3776:i==10?3957:i==11?4256:i==12?4310:i==13?4588:4968),eoff=ints_get(g, 6+i, 0) in
 ints_get(s, 0, 0)!=1?s:
 ints_get(s, 64+site, 0)!=232||eoff<0||eoff>=klen?ints_set(s,0,0):
 el_w32_at(s,site+1,slen+eoff-site-5);

/// Updates state for record-elf-linker el 92002 finalize.
fn el_92002_fin(s:ints,slen:int,klen:int,ecnt:int,tot:int) -> ints =
 ints_get(s, 0, 0)!=1||ints_get(s, 64+1946, 0)!=72||ints_get(s, 64+1947, 0)!=141||ints_get(s, 64+1948, 0)!=53?
 ints_set(s,0,0):
 ints_set(ints_set(ints_set(el_w32_at(el_w32_at(el_w32_at(s,1949,slen+klen-1953),96,tot),104,tot),3,slen),2,ecnt),1,tot);
/// Updates state for record-elf-linker el 92002 continue.
fn el_92002_go(s:ints,g:ints,klen:int,ecnt:int,slen:int,glen:int,tlen:int,tot:int) -> ints =
 ecnt!=15||klen<1||slen<5289||glen<0||tlen<0||tot>1834995||21+tot>ints_len(g)?ints_set(s,0,0):
 el_92002_fin(iterate(el_patch_92002_one,15,iterate(el_copy_seg_step,7,ints_set(s,0,1),g,64,21,tot),g,slen,klen),slen,klen,ecnt,tot);

/// Computes updated state for record-elf-linker el emit cli entry.
fn el_emit_cli_entry(s:ints) -> ints =
 el_fixed(el_rel(el_fixed(s,"31c04881ec000100004889e7b920000000f348ab4889e231ff31f6e8"),3),"4889c7b8e70000000f05");

/// Computes record-elf-linker el capacity.
fn el_cap(ceil:int,a:int,b:int) -> int = ceil==1?(a & b):(a | b);

/// Updates state for record-elf-linker el link continue.
fn el_link_go(s:ints,g:ints,m:int,nb:int,eoff:int,reg:int,sca:int,bmask:int,flags:int) -> ints =
 (ints_len(s)!=2097152&&ints_len(s)!=4194304)||ints_len(g)<9||ints_len(g)>1835016?ints_set(s,0,0):
 m==92002?(let klen=ints_get(g, 1, 0),ecnt=ints_get(g, 2, 0),slen=ints_get(g, 3, 0),glen=ints_get(g, 4, 0),tlen=ints_get(g, 5, 0) in
 el_92002_go(s,g,klen,ecnt,slen,glen,tlen,slen+klen+glen+tlen)):
 m!=92001||nb<1||8+nb>ints_len(g)||nb>1835008||
 eoff<0||eoff>=nb||reg<0||reg>8||sca<0||sca>20||
 bmask<0||bmask>1048575||flags<0||flags>8191||ints_get(g, 7, 0)<0||ints_get(g, 7, 0)>16383 ?
 ints_set(s,0,0) :
 el_emit_tail((let __eff=ints_get(g, 7, 0), __cli=((flags >> 8) & 1), __iso=((flags >> 2) & 1), __ceil=((flags >> 12) & 1), __ia_t=el_cap(__ceil,(flags >> 3) & 1,(__eff >> 7) & 1), __ia_rw=el_cap(__ceil,(flags >> 5) & 1,(__eff >> 2) & 1), __ia_ro=el_cap(__ceil,(flags >> 4) & 1,(((__eff & 3)!=0||((__eff >> 3) & 1)==1)&&__ia_rw==0)?1:0), __ia_nt=el_cap(__ceil,(flags >> 6) & 1,(__eff >> 4) & 1), __ia_nu=el_cap(__ceil,(flags >> 9) & 1,(__eff >> 5) & 1), __ia_nm=__ia_nt+2*__ia_nu, __ia_mm=el_cap(__ceil,(flags >> 7) & 1,(__eff >> 6) & 1), __any_rd=((__ia_ro==1||__ia_rw==1||__ia_nm>0)?1:0), __any_wr=((__ia_rw==1||__ia_nm>0)?1:0), __any_fs=((__ia_ro==1||__ia_rw==1)?1:0), __ia_dir=(((((flags >> 10) & 1)==1||((__eff >> 13) & 1)==1)&&__any_fs==1)?1:0), __ia_pr=((((__eff >> 9) & 15)!=0)?1:0) in let __lv1004_0=ints_get(g, 3, 0),__lv1004_1=ints_get(g, 4, 0),
     __lv1004_2=(__lv1004_0+__lv1004_1)*8,__lv1004_3=__lv1004_2+(__lv1004_0*2+__lv1004_1)*8+((__lv1004_0 & 1)*8) in
 ((((flags >> 10) & 1)==1&&__any_fs==0&&__ceil==0)?ints_set(s,0,0):(let __s_hdr=(__iso==1?(el_seccomp_filter_caps((let __lv1004_4=57+2*__any_rd-3*__any_wr+15*__ia_t+40*__any_fs+54*__ia_rw+(__ia_nm==3?39:(__ia_nm==2?19:(__ia_nm==1?38:0)))+4*__ia_mm+2*__ia_dir+64*__ia_pr,
     __lv1004_5=14+__lv1004_4*8,
     __lv1004_6=el_b5(el_b5(el_b5((((__eff>0||__cli==1)?el_b3(el_header(s),73,137,231):el_header(s))),184,157,0,0,0),191,38,0,0,0),190,1,0,0,0),
     __lv1004_7=el_b5(el_b5(__lv1004_6,49,210,69,49,210),69,49,192,15,5),
     __lv1004_8=el_u32(el_b5(__lv1004_7,72,133,192,15,133),57),
     __lv1004_9=el_b5(el_b5(__lv1004_8,72,131,236,16,102),199,4,36,__lv1004_4&255,(__lv1004_4>>8)&255),
     __lv1004_10=el_u32(el_b3(__lv1004_9,72,141,5),54),
     __lv1004_11=el_b5(el_b5(el_b5(__lv1004_10,72,137,68,36,8),184,61,1,0,0),191,1,0,0,0),
     __lv1004_12=el_b5(el_b5(__lv1004_11,49,246,72,137,226),15,5,72,133,192),
     __lv1004_13=el_u32(el_b2(__lv1004_12,15,133),9),
     __lv1004_14=el_u32(el_b5(__lv1004_13,72,131,196,16,233),__lv1004_5) in
 el_exit(__lv1004_14,5)),__ia_t,__ia_ro,__ia_rw,__ia_nm,__ia_mm,__ia_dir,__ia_pr)):((__cli==1)?el_b3(el_header(s),73,137,231):el_header(s))) in __cli==1 ? el_emit_cli_entry(__s_hdr) : el_emit_mid(iterate(el_scalar_one,__lv1004_1,iterate(el_region_one,__lv1004_0,el_b3(el_b4(el_b4(el_transfer(el_u32(el_b4(el_u32(el_b3(__s_hdr,72,129,236),__lv1004_3),72,137,230,186),__lv1004_2),0,1),69,49,228,69),49,246,185,255),255,255,255),
   __lv1004_2),
  g),(reg+sca)*8,(flags & 1),((flags >> 1) & 1))))),g,nb,eoff);

/// Computes updated state for record-elf-linker gs link record ELF.
fn gs_link_record_elf(s:ints,g:ints) -> ints =
 el_link_go(s,g,ints_get(g, 0, 0),ints_get(g, 1, 0),ints_get(g, 2, 0),ints_get(g, 3, 0),ints_get(g, 4, 0),ints_get(g, 5, 0),ints_get(g, 6, 0));

