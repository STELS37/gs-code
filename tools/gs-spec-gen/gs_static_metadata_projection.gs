// Static metadata projection v0: four explicit local data input paths.
// Validates supplied summary/roadmap/boot and tracked-path inventory bytes;
// does not read referenced files, verify snapshot identity, execute gate text,
// select work, modify source, use live state or certify hosted acceptance.
// Each file <=262144 bytes, line <=8192 bytes, roadmap<=1024, inventory<=4096.
// Context offsets: 0 error; 8 buffer;16 len;24 cursor;32 line;40 line length;
// 48 field count;56 field start;64 summary seen;72 road count;80 snapshot state;
// 88 boot count flags;96 excerpt state;104 next display seen;112 excerpt count;
// 120 boot cursor;136 boot mismatch;144 inventory count;152 line count.
// 256..415 TSV fields; 512..607 summary values; 640..679 roadmap counts.
// Rows m+8192 1024*64B; inventory m+73728 4096*16B;
// explicit input buffers at 147456,413696,679936,946176, each cap +1.

/// Read one context word.
effect(mmap) fn g(m:int,o:int)->int = buf_u64(m,o);
/// Store a context word and return the context for sequencing.
effect(mmap) fn put(m:int,o:int,v:int)->int = m+(buf_set_u64(m,o,v)&0);
/// Keep the first error code, not later errors.
effect(mmap) fn bad(m:int,code:int)->int = g(m,0)!=0?m:put(m,0,code);
/// Read one byte as unsigned.
effect(mmap) fn ub(p:int,i:int)->int = buf_byte(p,i)&255;
/// Compare one byte in two bounded spans.
effect(mmap) fn eq_step(ok:int,i:int,a:int,b:int)->int = ok!=1?0:ub(a,i)==ub(b,i)?1:0;
/// Compare two complete byte spans without dereferencing any path string.
effect(mmap) fn eq(a:int,na:int,b:int,nb:int)->int = na!=nb?0:iterate(eq_step,na,1,a,b);
/// Find the first matching byte in a bounded span.
effect(mmap) fn find_s(found:int,i:int,p:int,c:int)->int = found>=0?found:ub(p,i)==c?i:0-1;
/// Return smaller integer.
fn mn(a:int,b:int)->int = a<b?a:b;
/// Read fixed input chunk; state at m+768: fd, count, EOF/error.
effect(mmap,read) fn read_s(st:int,_i:int,b:int)->int =
 g(st,16)!=0?st:
 let pos=g(st,8),rem=262145-pos in rem<=0?put(st,16,2):
 let want=mn(rem,4096) in let got=sys_read(g(st,0),b+pos,want) in
 got<0||got>want?put(st,16,2):got==0?put(st,16,1):put(st,8,pos+got);
/// Read one explicit local path through complete EOF, rejecting oversized input.
effect(mmap,openat,read,close) fn read_data(m:int,path:int,b:int)->int =
 let fd=sys_openat(0-100,path,655360,0) in fd<0?0-1:
 let st=m+768 in let a=put(put(put(st,0,fd),8,0),16,0) in
 let z=iterate(read_s,128,a,b) in let c=sys_close(fd) in
 g(z,16)!=1||g(z,8)>262144?0-1:g(z,8+(c&0));
/// Reset line cursor for another explicit data file.
effect(mmap) fn start(m:int,p:int,n:int)->int =
 put(put(put(put(m,8,p),16,n),24,0),152,0);
/// Read next bounded line (without LF); final LF is optional.
effect(mmap) fn line(m:int)->int =
 let pos=g(m,24),n=g(m,16),base=g(m,8) in pos>=n?m:
 let rem=n-pos, steps=mn(rem,8193) in
 let k=iterate(find_s,steps,0-1,base+pos,10) in
 k<0&&rem>8192?bad(m,11):
 let len=k<0?rem:k in
 put(put(put(put(m,32,base+pos),40,len),24,pos+len+(k>=0?1:0)),152,g(m,152)+1);
/// Store one TSV field from the current line.
effect(mmap) fn field_store(m:int,end:int)->int =
 let i=g(m,48),a=g(m,56) in i>=10?put(m,48,11):
 put(put(put(m,256+i*16,g(m,32)+a),264+i*16,end-a),48,i+1);
/// Capture split positions; no decoding or interpretation of field text.
effect(mmap) fn split_s(m:int,i:int,_unused:int)->int =
 g(m,0)!=0||g(m,48)>10?m:ub(g(m,32),i)!=9?m:put(field_store(m,i),56,i+1);
/// Parse current line into at most ten fields.
effect(mmap) fn split_fields(m:int)->int =
 let a=put(put(m,48,0),56,0) in
 let b=iterate(split_s,g(a,40),a,0) in g(b,0)!=0||g(b,48)>10?b:field_store(b,g(b,40));
/// Return field data pointer.
effect(mmap) fn fp(m:int,i:int)->int = g(m,256+i*16);
/// Return field byte length.
effect(mmap) fn fl(m:int,i:int)->int = g(m,264+i*16);
/// One decimal digit transition, invalid value sticky -1.
effect(mmap) fn dec_s(s:int,i:int,p:int)->int =
 s<0?s:let c=ub(p,i) in c<48||c>57?0-1:s*10+c-48;
/// Canonical nonnegative decimal, bounded to twelve digits.
effect(mmap) fn dec(p:int,n:int)->int =
 n<=0||n>12||(n>1&&ub(p,0)==48)?0-1:iterate(dec_s,n,0,p);
/// ASCII alphanumeric predicate for a data identifier.
fn alnum(c:int)->int = (c>=48&&c<=57)||(c>=65&&c<=90)||(c>=97&&c<=122)?1:0;
/// Validate one roadmap identifier byte.
effect(mmap) fn id_s(ok:int,i:int,p:int)->int =
 ok!=1?0:let c=ub(p,i) in alnum(c)!=0||c==95||c==45?1:0;
/// Exact simple identifier token, not interpreted as a command.
effect(mmap) fn id_ok(p:int,n:int)->int =
 n<=0||alnum(ub(p,0))==0?0:iterate(id_s,n,1,p);
/// Validate one lexical reference byte and complete dot segments.
effect(mmap) fn path_s(ok:int,i:int,p:int,n:int)->int =
 ok!=1?0:
 let c=ub(p,i),prev=i==0?0:ub(p,i-1),next=i+1<n?ub(p,i+1):0,next2=i+2<n?ub(p,i+2):0 in
 let boundary=i==0||prev==47 in
 let dotseg=c==46&&boundary&&(i+1==n||next==47||(next==46&&(i+2==n||next2==47))) in
 (alnum(c)!=0||c==95||c==46||c==45||c==47)&&!(c==47&&prev==47)&&!dotseg?1:0;
/// Validate only a data reference's shape; never open it.
effect(mmap) fn path_ok(p:int,n:int)->int =
 n<=0||n>4095||ub(p,0)==47||ub(p,0)==45?0:iterate(path_s,n,1,p,n);
/// Return summary count by fixed key index.
effect(mmap) fn sv(m:int,i:int)->int = g(m,512+i*8);
/// Return roadmap status count by fixed status index.
effect(mmap) fn rv(m:int,i:int)->int = g(m,640+i*8);
/// Address one stored roadmap tuple (id/path/gate spans and status).
fn row(m:int,i:int)->int = m+8192+i*64;
/// Address one stored inventory path span.
fn inv(m:int,i:int)->int = m+73728+i*16;
/// Match exact sum header bytes, within a supplied span.
effect(mmap) fn am_sum_header(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==7022811085928079395 && buf_byte(p,8)==108 && buf_byte(p,9)==117 && buf_byte(p,10)==101 ? 1:0;

/// Match exact road header bytes, within a supplied span.
effect(mmap) fn am_road_header(p:int,n:int)->int =
  n==94 && buf_u64(p,0)==7022364203153956899 && buf_u64(p,8)==7454127484254254452 && buf_u64(p,16)==677919705765213285 && buf_u64(p,24)==8388363364659913063 && buf_u64(p,32)==7598263500297299308 && buf_u64(p,40)==8387223622006366051 && buf_u64(p,48)==7164775539133539593 && buf_u64(p,56)==7311041359051448165 && buf_u64(p,64)==7378429318900640114 && buf_u64(p,72)==8314892193989223433 && buf_u64(p,80)==7308910564052201311 && buf_byte(p,88)==114 && buf_byte(p,89)==95 && buf_byte(p,90)==108 && buf_byte(p,91)==111 && buf_byte(p,92)==99 && buf_byte(p,93)==107 ? 1:0;

/// Match exact boot header bytes, within a supplied span.
effect(mmap) fn am_boot_header(p:int,n:int)->int =
  n==55 && buf_u64(p,0)==5485475911085931837 && buf_u64(p,8)==6071169263300335177 && buf_u64(p,16)==5570745103700672844 && buf_u64(p,24)==5714859158776529232 && buf_u64(p,32)==5500394124060336212 && buf_u64(p,40)==6061927777569877061 && buf_byte(p,48)==79 && buf_byte(p,49)==75 && buf_byte(p,50)==41 && buf_byte(p,51)==32 && buf_byte(p,52)==61 && buf_byte(p,53)==61 && buf_byte(p,54)==61 ? 1:0;

/// Match exact snapshot bytes, within a supplied span.
effect(mmap) fn am_snapshot(p:int,n:int)->int =
  n==23 && buf_u64(p,0)==7237076932627949900 && buf_u64(p,8)==7949733387338605157 && buf_byte(p,16)==97 && buf_byte(p,17)==112 && buf_byte(p,18)==115 && buf_byte(p,19)==104 && buf_byte(p,20)==111 && buf_byte(p,21)==116 && buf_byte(p,22)==58 ? 1:0;

/// Match exact active bytes, within a supplied span.
effect(mmap) fn am_active(p:int,n:int)->int =
  n==47 && buf_u64(p,0)==5917841469614613313 && buf_u64(p,8)==2891434524521292143 && buf_u64(p,16)==7358947128034667828 && buf_u64(p,24)==3275074742145281141 && buf_u64(p,32)==8030516765482841185 && buf_byte(p,40)==97 && buf_byte(p,41)==100 && buf_byte(p,42)==109 && buf_byte(p,43)==97 && buf_byte(p,44)==112 && buf_byte(p,45)==41 && buf_byte(p,46)==58 ? 1:0;

/// Match exact gs files bytes, within a supplied span.
effect(mmap) fn am_gs_files(p:int,n:int)->int =
  n==8 && buf_u64(p,0)==8315171486954386279 ? 1:0;

/// Match exact std modules bytes, within a supplied span.
effect(mmap) fn am_std_modules(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==8459008515651171443 && buf_byte(p,8)==108 && buf_byte(p,9)==101 && buf_byte(p,10)==115 ? 1:0;

/// Match exact parts dirs bytes, within a supplied span.
effect(mmap) fn am_parts_dirs(p:int,n:int)->int =
  n==10 && buf_u64(p,0)==7594299821133029744 && buf_byte(p,8)==114 && buf_byte(p,9)==115 ? 1:0;

/// Match exact foreign files bytes, within a supplied span.
effect(mmap) fn am_foreign_files(p:int,n:int)->int =
  n==13 && buf_u64(p,0)==6876547383412551526 && buf_byte(p,8)==102 && buf_byte(p,9)==105 && buf_byte(p,10)==108 && buf_byte(p,11)==101 && buf_byte(p,12)==115 ? 1:0;

/// Match exact symbols bytes, within a supplied span.
effect(mmap) fn am_symbols(p:int,n:int)->int =
  n==7 && buf_byte(p,0)==115 && buf_byte(p,1)==121 && buf_byte(p,2)==109 && buf_byte(p,3)==98 && buf_byte(p,4)==111 && buf_byte(p,5)==108 && buf_byte(p,6)==115 ? 1:0;

/// Match exact documented symbols bytes, within a supplied span.
effect(mmap) fn am_documented_symbols(p:int,n:int)->int =
  n==18 && buf_u64(p,0)==8389754676633104228 && buf_u64(p,8)==8026097854321747045 && buf_byte(p,16)==108 && buf_byte(p,17)==115 ? 1:0;

/// Match exact code debt tags bytes, within a supplied span.
effect(mmap) fn am_code_debt_tags(p:int,n:int)->int =
  n==14 && buf_u64(p,0)==7090183549250465635 && buf_byte(p,8)==116 && buf_byte(p,9)==95 && buf_byte(p,10)==116 && buf_byte(p,11)==97 && buf_byte(p,12)==103 && buf_byte(p,13)==115 ? 1:0;

/// Match exact roadmap done bytes, within a supplied span.
effect(mmap) fn am_roadmap_done(p:int,n:int)->int =
  n==12 && buf_u64(p,0)==6877103753458184050 && buf_byte(p,8)==100 && buf_byte(p,9)==111 && buf_byte(p,10)==110 && buf_byte(p,11)==101 ? 1:0;

/// Match exact roadmap open bytes, within a supplied span.
effect(mmap) fn am_roadmap_open(p:int,n:int)->int =
  n==12 && buf_u64(p,0)==6877103753458184050 && buf_byte(p,8)==111 && buf_byte(p,9)==112 && buf_byte(p,10)==101 && buf_byte(p,11)==110 ? 1:0;

/// Match exact dangling roadmap refs bytes, within a supplied span.
effect(mmap) fn am_dangling_roadmap_refs(p:int,n:int)->int =
  n==21 && buf_u64(p,0)==7453010347657421156 && buf_u64(p,8)==8097873882887713375 && buf_byte(p,16)==95 && buf_byte(p,17)==114 && buf_byte(p,18)==101 && buf_byte(p,19)==102 && buf_byte(p,20)==115 ? 1:0;

/// Match exact callers bytes, within a supplied span.
effect(mmap) fn am_callers(p:int,n:int)->int =
  n==7 && buf_byte(p,0)==99 && buf_byte(p,1)==97 && buf_byte(p,2)==108 && buf_byte(p,3)==108 && buf_byte(p,4)==101 && buf_byte(p,5)==114 && buf_byte(p,6)==115 ? 1:0;

/// Match exact unused files bytes, within a supplied span.
effect(mmap) fn am_unused_files(p:int,n:int)->int =
  n==12 && buf_u64(p,0)==7376725101547712117 && buf_byte(p,8)==105 && buf_byte(p,9)==108 && buf_byte(p,10)==101 && buf_byte(p,11)==115 ? 1:0;

/// Match exact done bytes, within a supplied span.
effect(mmap) fn am_done(p:int,n:int)->int =
  n==4 && buf_byte(p,0)==68 && buf_byte(p,1)==79 && buf_byte(p,2)==78 && buf_byte(p,3)==69 ? 1:0;

/// Match exact in progress bytes, within a supplied span.
effect(mmap) fn am_in_progress(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==5928794649410883145 && buf_byte(p,8)==69 && buf_byte(p,9)==83 && buf_byte(p,10)==83 ? 1:0;

/// Match exact review bytes, within a supplied span.
effect(mmap) fn am_review(p:int,n:int)->int =
  n==6 && buf_byte(p,0)==82 && buf_byte(p,1)==69 && buf_byte(p,2)==86 && buf_byte(p,3)==73 && buf_byte(p,4)==69 && buf_byte(p,5)==87 ? 1:0;

/// Match exact blocked bytes, within a supplied span.
effect(mmap) fn am_blocked(p:int,n:int)->int =
  n==7 && buf_byte(p,0)==66 && buf_byte(p,1)==76 && buf_byte(p,2)==79 && buf_byte(p,3)==67 && buf_byte(p,4)==75 && buf_byte(p,5)==69 && buf_byte(p,6)==68 ? 1:0;

/// Match exact open bytes, within a supplied span.
effect(mmap) fn am_open(p:int,n:int)->int =
  n==4 && buf_byte(p,0)==79 && buf_byte(p,1)==80 && buf_byte(p,2)==69 && buf_byte(p,3)==78 ? 1:0;

/// Match exact p gs bytes, within a supplied span.
effect(mmap) fn am_p_gs(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==7811887588794900512 && buf_byte(p,8)==101 && buf_byte(p,9)==115 && buf_byte(p,10)==61 ? 1:0;

/// Match the gs prefix, without reading beyond the span.
effect(mmap) fn ap_gs(p:int,n:int)->int = n<11?0:am_p_gs(p,11);

/// Consume the exact gs literal in a static boot count line.
effect(mmap) fn ae_gs(m:int)->int = g(m,0)!=0?m:ap_gs(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+11);

/// Match exact p std bytes, within a supplied span.
effect(mmap) fn am_p_std(p:int,n:int)->int =
  n==12 && buf_u64(p,0)==3039758724808866848 && buf_byte(p,8)==46 && buf_byte(p,9)==103 && buf_byte(p,10)==115 && buf_byte(p,11)==61 ? 1:0;

/// Match the std prefix, without reading beyond the span.
effect(mmap) fn ap_std(p:int,n:int)->int = n<12?0:am_p_std(p,12);

/// Consume the exact std literal in a static boot count line.
effect(mmap) fn ae_std(m:int)->int = g(m,0)!=0?m:ap_std(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+12);

/// Match exact p parts bytes, within a supplied span.
effect(mmap) fn am_p_parts(p:int,n:int)->int =
  n==12 && buf_u64(p,0)==8241992132347329568 && buf_byte(p,8)==116 && buf_byte(p,9)==115 && buf_byte(p,10)==47 && buf_byte(p,11)==61 ? 1:0;

/// Match the parts prefix, without reading beyond the span.
effect(mmap) fn ap_parts(p:int,n:int)->int = n<12?0:am_p_parts(p,12);

/// Consume the exact parts literal in a static boot count line.
effect(mmap) fn ae_parts(m:int)->int = g(m,0)!=0?m:ap_parts(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+12);

/// Match exact p foreign bytes, within a supplied span.
effect(mmap) fn am_p_foreign(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==7594602169410550816 && buf_byte(p,8)==103 && buf_byte(p,9)==110 && buf_byte(p,10)==61 ? 1:0;

/// Match the foreign prefix, without reading beyond the span.
effect(mmap) fn ap_foreign(p:int,n:int)->int = n<11?0:am_p_foreign(p,11);

/// Consume the exact foreign literal in a static boot count line.
effect(mmap) fn ae_foreign(m:int)->int = g(m,0)!=0?m:ap_foreign(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+11);

/// Match exact p symbols bytes, within a supplied span.
effect(mmap) fn am_p_symbols(p:int,n:int)->int =
  n==10 && buf_u64(p,0)==7813572100839645216 && buf_byte(p,8)==115 && buf_byte(p,9)==61 ? 1:0;

/// Match the symbols prefix, without reading beyond the span.
effect(mmap) fn ap_symbols(p:int,n:int)->int = n<10?0:am_p_symbols(p,10);

/// Consume the exact symbols literal in a static boot count line.
effect(mmap) fn ae_symbols(m:int)->int = g(m,0)!=0?m:ap_symbols(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+10);

/// Match exact p docs bytes, within a supplied span.
effect(mmap) fn am_p_docs(p:int,n:int)->int =
  n==13 && buf_u64(p,0)==7308626840223229984 && buf_byte(p,8)==110 && buf_byte(p,9)==116 && buf_byte(p,10)==101 && buf_byte(p,11)==100 && buf_byte(p,12)==61 ? 1:0;

/// Match the docs prefix, without reading beyond the span.
effect(mmap) fn ap_docs(p:int,n:int)->int = n<13?0:am_p_docs(p,13);

/// Consume the exact docs literal in a static boot count line.
effect(mmap) fn ae_docs(m:int)->int = g(m,0)!=0?m:ap_docs(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+13);

/// Match exact p cov bytes, within a supplied span.
effect(mmap) fn am_p_cov(p:int,n:int)->int =
  n==10 && buf_u64(p,0)==8026363841579589676 && buf_byte(p,8)==118 && buf_byte(p,9)==61 ? 1:0;

/// Match the cov prefix, without reading beyond the span.
effect(mmap) fn ap_cov(p:int,n:int)->int = n<10?0:am_p_cov(p,10);

/// Consume the exact cov literal in a static boot count line.
effect(mmap) fn ae_cov(m:int)->int = g(m,0)!=0?m:ap_cov(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+10);

/// Match exact p cov end bytes, within a supplied span.
effect(mmap) fn am_p_cov_end(p:int,n:int)->int =
  n==2 && buf_byte(p,0)==37 && buf_byte(p,1)==41 ? 1:0;

/// Match the cov end prefix, without reading beyond the span.
effect(mmap) fn ap_cov_end(p:int,n:int)->int = n<2?0:am_p_cov_end(p,2);

/// Consume the exact cov end literal in a static boot count line.
effect(mmap) fn ae_cov_end(m:int)->int = g(m,0)!=0?m:ap_cov_end(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+2);

/// Match exact p debt bytes, within a supplied span.
effect(mmap) fn am_p_debt(p:int,n:int)->int =
  n==13 && buf_u64(p,0)==6878230718512659488 && buf_byte(p,8)==116 && buf_byte(p,9)==97 && buf_byte(p,10)==103 && buf_byte(p,11)==115 && buf_byte(p,12)==61 ? 1:0;

/// Match the debt prefix, without reading beyond the span.
effect(mmap) fn ap_debt(p:int,n:int)->int = n<13?0:am_p_debt(p,13);

/// Consume the exact debt literal in a static boot count line.
effect(mmap) fn ae_debt(m:int)->int = g(m,0)!=0?m:ap_debt(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+13);

/// Match exact p callers bytes, within a supplied span.
effect(mmap) fn am_p_callers(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==7308335460846173216 && buf_byte(p,8)==114 && buf_byte(p,9)==115 && buf_byte(p,10)==61 ? 1:0;

/// Match the callers prefix, without reading beyond the span.
effect(mmap) fn ap_callers(p:int,n:int)->int = n<11?0:am_p_callers(p,11);

/// Consume the exact callers literal in a static boot count line.
effect(mmap) fn ae_callers(m:int)->int = g(m,0)!=0?m:ap_callers(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+11);

/// Match exact p dangling bytes, within a supplied span.
effect(mmap) fn am_p_dangling(p:int,n:int)->int =
  n==17 && buf_u64(p,0)==7811333443268148256 && buf_u64(p,8)==8315445303887490665 && buf_byte(p,16)==61 ? 1:0;

/// Match the dangling prefix, without reading beyond the span.
effect(mmap) fn ap_dangling(p:int,n:int)->int = n<17?0:am_p_dangling(p,17);

/// Consume the exact dangling literal in a static boot count line.
effect(mmap) fn ae_dangling(m:int)->int = g(m,0)!=0?m:ap_dangling(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+17);

/// Match exact p unused bytes, within a supplied span.
effect(mmap) fn am_p_unused(p:int,n:int)->int =
  n==10 && buf_u64(p,0)==7310315737424362528 && buf_byte(p,8)==100 && buf_byte(p,9)==61 ? 1:0;

/// Match the unused prefix, without reading beyond the span.
effect(mmap) fn ap_unused(p:int,n:int)->int = n<10?0:am_p_unused(p,10);

/// Consume the exact unused literal in a static boot count line.
effect(mmap) fn ae_unused(m:int)->int = g(m,0)!=0?m:ap_unused(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+10);

/// Match exact p done bytes, within a supplied span.
effect(mmap) fn am_p_done(p:int,n:int)->int =
  n==16 && buf_u64(p,0)==7020377763784826912 && buf_u64(p,8)==4415021112058985072 ? 1:0;

/// Match the done prefix, without reading beyond the span.
effect(mmap) fn ap_done(p:int,n:int)->int = n<16?0:am_p_done(p,16);

/// Consume the exact done literal in a static boot count line.
effect(mmap) fn ae_done(m:int)->int = g(m,0)!=0?m:ap_done(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+16);

/// Match exact p in progress bytes, within a supplied span.
effect(mmap) fn am_p_in_progress(p:int,n:int)->int =
  n==13 && buf_u64(p,0)==5138416205002852640 && buf_byte(p,8)==82 && buf_byte(p,9)==69 && buf_byte(p,10)==83 && buf_byte(p,11)==83 && buf_byte(p,12)==61 ? 1:0;

/// Match the in progress prefix, without reading beyond the span.
effect(mmap) fn ap_in_progress(p:int,n:int)->int = n<13?0:am_p_in_progress(p,13);

/// Consume the exact in progress literal in a static boot count line.
effect(mmap) fn ae_in_progress(m:int)->int = g(m,0)!=0?m:ap_in_progress(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+13);

/// Match exact p review bytes, within a supplied span.
effect(mmap) fn am_p_review(p:int,n:int)->int =
  n==8 && buf_u64(p,0)==4420077740569743904 ? 1:0;

/// Match the review prefix, without reading beyond the span.
effect(mmap) fn ap_review(p:int,n:int)->int = n<8?0:am_p_review(p,8);

/// Consume the exact review literal in a static boot count line.
effect(mmap) fn ae_review(m:int)->int = g(m,0)!=0?m:ap_review(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+8);

/// Match exact p blocked bytes, within a supplied span.
effect(mmap) fn am_p_blocked(p:int,n:int)->int =
  n==9 && buf_u64(p,0)==4919420920437424672 && buf_byte(p,8)==61 ? 1:0;

/// Match the blocked prefix, without reading beyond the span.
effect(mmap) fn ap_blocked(p:int,n:int)->int = n<9?0:am_p_blocked(p,9);

/// Consume the exact blocked literal in a static boot count line.
effect(mmap) fn ae_blocked(m:int)->int = g(m,0)!=0?m:ap_blocked(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+9);

/// Match exact p open bytes, within a supplied span.
effect(mmap) fn am_p_open(p:int,n:int)->int =
  n==6 && buf_byte(p,0)==32 && buf_byte(p,1)==79 && buf_byte(p,2)==80 && buf_byte(p,3)==69 && buf_byte(p,4)==78 && buf_byte(p,5)==61 ? 1:0;

/// Match the open prefix, without reading beyond the span.
effect(mmap) fn ap_open(p:int,n:int)->int = n<6?0:am_p_open(p,6);

/// Consume the exact open literal in a static boot count line.
effect(mmap) fn ae_open(m:int)->int = g(m,0)!=0?m:ap_open(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+6);

/// Match exact p schema bytes, within a supplied span.
effect(mmap) fn am_p_schema(p:int,n:int)->int =
  n==13 && buf_u64(p,0)==7882821499124481056 && buf_byte(p,8)==97 && buf_byte(p,9)==61 && buf_byte(p,10)==118 && buf_byte(p,11)==49 && buf_byte(p,12)==48 ? 1:0;

/// Match the schema prefix, without reading beyond the span.
effect(mmap) fn ap_schema(p:int,n:int)->int = n<13?0:am_p_schema(p,13);

/// Consume the exact schema literal in a static boot count line.
effect(mmap) fn ae_schema(m:int)->int = g(m,0)!=0?m:ap_schema(g(m,32)+g(m,120),g(m,40)-g(m,120))!=1?bad(m,5):put(m,120,g(m,120)+13);

/// Match exact p next bytes, within a supplied span.
effect(mmap) fn am_p_next(p:int,n:int)->int =
  n==14 && buf_u64(p,0)==5935555571994206240 && buf_byte(p,8)==69 && buf_byte(p,9)==65 && buf_byte(p,10)==68 && buf_byte(p,11)==89 && buf_byte(p,12)==58 && buf_byte(p,13)==32 ? 1:0;

/// Match the next prefix, without reading beyond the span.
effect(mmap) fn ap_next(p:int,n:int)->int = n<14?0:am_p_next(p,14);

/// Match exact p ext bytes, within a supplied span.
effect(mmap) fn am_p_ext(p:int,n:int)->int =
  n==5 && buf_byte(p,0)==69 && buf_byte(p,1)==120 && buf_byte(p,2)==116 && buf_byte(p,3)==58 && buf_byte(p,4)==32 ? 1:0;

/// Match the ext prefix, without reading beyond the span.
effect(mmap) fn ap_ext(p:int,n:int)->int = n<5?0:am_p_ext(p,5);

/// Map an exact summary key to its fixed offset.
effect(mmap) fn sum_key(p:int,n:int)->int =
 am_gs_files(p,n)!=0?0:am_std_modules(p,n)!=0?1:am_parts_dirs(p,n)!=0?2:
 am_foreign_files(p,n)!=0?3:am_symbols(p,n)!=0?4:am_documented_symbols(p,n)!=0?5:
 am_code_debt_tags(p,n)!=0?6:am_roadmap_done(p,n)!=0?7:am_roadmap_open(p,n)!=0?8:
 am_dangling_roadmap_refs(p,n)!=0?9:am_callers(p,n)!=0?10:am_unused_files(p,n)!=0?11:0-1;
/// Consume one summary row and retain unique numeric keys.
effect(mmap) fn sum_step(m:int,_i:int,_u:int)->int =
 g(m,0)!=0||g(m,24)>=g(m,16)?m:
 let a=line(m) in g(a,0)!=0?a:
 g(a,152)==1?(am_sum_header(g(a,32),g(a,40))!=1?bad(a,1):a):
 let b=split_fields(a) in g(b,48)!=2?bad(b,1):
 let k=sum_key(fp(b,0),fl(b,0)),v=dec(fp(b,1),fl(b,1)) in
 k<0||v<0||(g(b,64)&(1<<k))!=0?bad(b,1):
 put(put(b,512+k*8,v),64,g(b,64)|(1<<k));
/// Parse summary and require all twelve keys.
effect(mmap) fn parse_sum(m:int,p:int,n:int)->int =
 let a=start(m,p,n) in let b=iterate(sum_step,64,a,0) in
 g(b,0)!=0?b:g(b,24)!=n?bad(b,11):g(b,64)!=4095?bad(b,2):b;
/// Map exact displayed roadmap status names; not a task selection.
effect(mmap) fn status_idx(p:int,n:int)->int =
 am_done(p,n)!=0?0:am_in_progress(p,n)!=0?1:am_review(p,n)!=0?2:
 am_blocked(p,n)!=0?3:am_open(p,n)!=0?4:0-1;
/// Find first exact ID among already stored tuples, not a hash-only comparison.
effect(mmap) fn find_row_s(found:int,i:int,m:int,p:int,n:int)->int =
 found>=0?found:let q=row(m,i) in eq(g(q,0),g(q,8),p,n)!=0?i:0-1;
/// Resolve data reference to an exact roadmap tuple.
effect(mmap) fn find_row(m:int,p:int,n:int)->int = iterate(find_row_s,g(m,72),0-1,m,p,n);
/// Store one static roadmap row and count its displayed status.
effect(mmap) fn store_road(m:int,status:int)->int =
 let i=g(m,72),q=row(m,i) in
 let a=put(put(put(put(put(put(put(put(q,0,fp(m,0)),8,fl(m,0)),16,status),24,fp(m,2)),32,fl(m,2)),40,fp(m,3)),48,fl(m,3)),56,0) in
 put(put(m+(a&0),72,i+1),640+status*8,rv(m,status)+1);
/// Parse one v10 roadmap row, treating gate text as inert bytes.
effect(mmap) fn road_step(m:int,_i:int,_u:int)->int =
 g(m,0)!=0||g(m,24)>=g(m,16)?m:
 let a=line(m) in g(a,0)!=0?a:
 g(a,152)==1?(am_road_header(g(a,32),g(a,40))!=1?bad(a,3):a):
 let b=split_fields(a) in g(b,48)!=10||g(b,72)>=1024||id_ok(fp(b,0),fl(b,0))!=1||
 path_ok(fp(b,2),fl(b,2))!=1||fl(b,3)==0?bad(b,3):
 let kind=status_idx(fp(b,1),fl(b,1)) in
 kind<0||find_row(b,fp(b,0),fl(b,0))>=0?bad(b,3):store_road(b,kind);
/// Parse a bounded static roadmap.
effect(mmap) fn parse_road(m:int,p:int,n:int)->int =
 let a=start(m,p,n) in let b=iterate(road_step,1025,a,0) in
 g(b,0)!=0?b:g(b,24)!=n?bad(b,11):b;
/// Inventory records are inert supplied file-name bytes, not filesystem checks.
effect(mmap) fn inv_step(m:int,_i:int,_u:int)->int =
 g(m,0)!=0||g(m,24)>=g(m,16)?m:
 let a=line(m) in g(a,0)!=0?a:g(a,40)==0?a:
 let i=g(a,144) in i>=4096?bad(a,11):
 let q=inv(a,i) in let b=put(put(q,0,g(a,32)),8,g(a,40)) in put(a+(b&0),144,i+1);
/// Parse explicit tracked-file inventory, bounded and not independently authenticated.
effect(mmap) fn parse_inv(m:int,p:int,n:int)->int =
 let a=start(m,p,n) in let b=iterate(inv_step,4096,a,0) in
 g(b,0)!=0?b:g(b,24)!=n?bad(b,11):b;
/// Match exact tracked filename or a legitimate directory boundary.
effect(mmap) fn inv_match_s(hit:int,i:int,m:int,p:int,n:int)->int =
 hit!=0?hit:
 let q=inv(m,i),t=g(q,0),l=g(q,8) in
 n<=0||l<n?0:
 ub(p,n-1)==47?(l>n&&eq(p,n,t,n)!=0?1:0):
 l==n?eq(p,n,t,l):(ub(t,n)==47&&eq(p,n,t,n)!=0?1:0);
/// Check a single declared reference against provided data inventory only.
effect(mmap) fn ref_step(m:int,i:int,_u:int)->int =
 g(m,0)!=0?m:let q=row(m,i) in
 iterate(inv_match_s,g(m,144),0,m,g(q,24),g(q,32))!=1?bad(m,8):m;
/// Track first nondigit offset.
effect(mmap) fn nd_s(found:int,i:int,p:int)->int =
 found>=0?found:let c=ub(p,i) in c<48||c>57?i:0-1;
/// Parse a decimal at current boot field cursor without advancing on malformed data.
effect(mmap) fn boot_dec(m:int)->int =
 g(m,0)!=0?m:
 let off=g(m,120),remain=g(m,40)-off,p=g(m,32)+off in remain<=0?bad(m,5):
 let k=iterate(nd_s,mn(remain,13),0-1,p) in
 let n=k<0?mn(remain,13):k in let value=dec(p,n) in
 value<0?bad(m,5):put(put(m,120,off+n),128,value);
/// Parse and compare one numeric boot counter, keeping grammar vs value distinct.
effect(mmap) fn num_eq(m:int,want:int)->int =
 let a=boot_dec(m) in g(a,0)!=0?a:g(a,128)!=want?put(a,136,1):a;
/// Consume one exact literal byte at boot field cursor.
effect(mmap) fn eat_byte(m:int,c:int)->int =
 g(m,0)!=0?m:let off=g(m,120) in
 off>=g(m,40)||ub(g(m,32),off)!=c?bad(m,5):put(m,120,off+1);
/// Consume exactly one fraction digit and compare its expected value.
effect(mmap) fn frac_eq(m:int,want:int)->int =
 g(m,0)!=0?m:let off=g(m,120) in off>=g(m,40)?bad(m,5):
 let c=ub(g(m,32),off) in c<48||c>57?bad(m,5):
 let a=put(m,120,off+1) in c-48!=want?put(a,136,1):a;
/// Begin a required count line within the single Snapshot section.
effect(mmap) fn boot_begin(m:int,bit:int)->int =
 g(m,80)!=1||(g(m,88)&bit)!=0?bad(m,5):put(put(m,120,0),136,0);
/// Finish count line; preserve shape or mismatched count error category.
effect(mmap) fn boot_end(m:int,bit:int)->int =
 g(m,0)!=0?m:g(m,120)!=g(m,40)?bad(m,5):g(m,136)!=0?bad(m,6):put(m,88,g(m,88)|bit);
/// Check first summary-counter projection line.
effect(mmap) fn boot_files(m:int)->int =
 let a=boot_begin(m,1) in let b=num_eq(ae_gs(a),sv(a,0)) in
 let c=num_eq(ae_std(b),sv(b,1)) in let d=num_eq(ae_parts(c),sv(c,2)) in
 let e=num_eq(ae_foreign(d),sv(d,3)) in boot_end(e,1);
/// Split a boot line on exact space-pipe-space separators, without interpreting field text.
effect(mmap) fn boot_bar_split_s(m:int,i:int,_u:int)->int =
 g(m,0)!=0||g(m,48)>10||i<g(m,56)||i+2>=g(m,40)?m:
 let p=g(m,32) in ub(p,i)!=32||ub(p,i+1)!=124||ub(p,i+2)!=32?m:
 put(field_store(m,i),56,i+3);
/// Capture the outer boot field shape before checking counter values.
effect(mmap) fn boot_bar_fields(m:int)->int =
 let a=put(put(m,48,0),56,0) in
 let b=iterate(boot_bar_split_s,g(a,40),a,0) in
 g(b,0)!=0||g(b,48)>10?b:field_store(b,g(b,40));
/// Locate the fixed documented-counter delimiter in a bounded span.
effect(mmap) fn docs_sep_s(found:int,i:int,p:int,n:int)->int =
 found>=0?found:ap_docs(p+i,n-i)!=0?i:0-1;
/// Locate the fixed coverage delimiter in a bounded span.
effect(mmap) fn cov_sep_s(found:int,i:int,p:int,n:int)->int =
 found>=0?found:ap_cov(p+i,n-i)!=0?i:0-1;
/// Check one decimal glyph without assigning numeric meaning.
effect(mmap) fn cov_digits_s(ok:int,i:int,p:int)->int =
 ok!=1?0:let c=ub(p,i) in c>=48&&c<=57?1:0;
/// Compare coverage only after checking its full lexical form.
effect(mmap) fn boot_cov_field(m:int,p:int,n:int)->int =
 n<5?bad(m,5):
 let k=n-4,f=ub(p,n-3) in
 ub(p,k)!=46||f<48||f>57||ub(p,n-2)!=37||ub(p,n-1)!=41||
 iterate(cov_digits_s,k,1,p)!=1?bad(m,5):
 let bp=sv(m,4)>0?sv(m,5)*1000/sv(m,4):0 in
 dec(p,k)!=bp/10||f-48!=bp%10?bad(m,6):m;
/// Validate the symbols/documented/coverage subfield using V3 error precedence.
effect(mmap) fn boot_symbol_head(m:int)->int =
 let p=fp(m,0),n=fl(m,0) in
 let j=iterate(docs_sep_s,n,0-1,p,n) in j<0?bad(m,5):
 let q=p+j+13,qn=n-j-13 in
 iterate(docs_sep_s,qn,0-1,q,qn)>=0?bad(m,5):
 let k=iterate(cov_sep_s,qn,0-1,q,qn) in k<0?bad(m,5):
 let t=q+k+10,tn=qn-k-10 in
 iterate(cov_sep_s,tn,0-1,t,tn)>=0||ap_symbols(p,j)!=1?bad(m,5):
 let actual=dec(p+10,j-10) in actual<0?bad(m,5):
 let docs=dec(q,k) in actual!=sv(m,4)||docs<0||docs!=sv(m,5)?bad(m,6):
 boot_cov_field(m,t,tn);
/// Check one existing boot counter field; prefix is a static shape check.
effect(mmap) fn boot_counter_field(m:int,p:int,n:int,prefix:int,matched:int,want:int)->int =
 g(m,0)!=0?m:matched!=1?bad(m,5):
 let v=dec(p+prefix,n-prefix) in v<0?bad(m,5):v!=want?bad(m,6):m;
/// Check second summary-counter line with separate shape and value classifications.
effect(mmap) fn boot_symbols(m:int)->int =
 let a=boot_begin(m,2) in g(a,0)!=0?a:
 let b=boot_bar_fields(a) in g(b,48)!=5?bad(b,5):
 let c=boot_symbol_head(b) in
 let p1=fp(c,1)-3,n1=fl(c,1)+3 in
 let d=boot_counter_field(c,p1,n1,13,ap_debt(p1,n1),sv(c,6)) in
 let p2=fp(d,2)-3,n2=fl(d,2)+3 in
 let e=boot_counter_field(d,p2,n2,11,ap_callers(p2,n2),sv(d,10)) in
 let p3=fp(e,3)-3,n3=fl(e,3)+3 in
 let f=boot_counter_field(e,p3,n3,17,ap_dangling(p3,n3),sv(e,9)) in
 let p4=fp(f,4)-3,n4=fl(f,4)+3 in
 let h=boot_counter_field(f,p4,n4,10,ap_unused(p4,n4),sv(f,11)) in
 g(h,0)!=0?h:put(h,88,g(h,88)|2);
/// Compare five exact displayed roadmap status counts.
effect(mmap) fn boot_road(m:int)->int =
 let a=boot_begin(m,4) in let b=num_eq(ae_done(a),rv(a,0)) in
 let c=num_eq(ae_in_progress(b),rv(b,1)) in let d=num_eq(ae_review(c),rv(c,2)) in
 let e=num_eq(ae_blocked(d),rv(d,3)) in let f=num_eq(ae_open(e),rv(e,4)) in
 boot_end(ae_schema(f),4);
/// Find the first static pipe separator space-pipe-space.
effect(mmap) fn bar_s(found:int,i:int,p:int,n:int)->int =
 found>=0?found:i+2>=n?0-1:ub(p,i)==32&&ub(p,i+1)==124&&ub(p,i+2)==32?i:0-1;
/// Validate optional displayed NEXT_READY tuple as text only; no eligibility decision.
effect(mmap) fn boot_next(m:int)->int =
 g(m,80)!=1||g(m,104)!=0?bad(m,7):
 let p=g(m,32)+14,n=g(m,40)-14 in
 let k=iterate(bar_s,n,0-1,p,n) in k<0?bad(m,7):
 let id=find_row(m,p,k) in id<0?bad(m,7):
 let a=p+k+3,an=n-k-3 in let t=iterate(bar_s,an,0-1,a,an) in t<0?bad(m,7):
 let q=row(m,id),b=a+t+3,bn=an-t-3 in
 eq(a,t,g(q,24),g(q,32))!=1||eq(b,bn,g(q,40),g(q,48))!=1||
 iterate(bar_s,bn,0-1,b,bn)>=0?bad(m,7):put(m,104,1);
/// Validate one active excerpt tuple as display data, never decide readiness.
effect(mmap) fn boot_excerpt(m:int)->int =
 let a=split_fields(m) in g(a,48)!=4?bad(a,7):
 let i=find_row(a,fp(a,0),fl(a,0)),st=status_idx(fp(a,1),fl(a,1)) in i<0||st<=0?bad(a,7):
 let q=row(a,i) in g(q,56)!=0||g(q,16)!=st||eq(fp(a,2),fl(a,2),g(q,24),g(q,32))!=1||
 eq(fp(a,3),fl(a,3),g(q,40),g(q,48))!=1?bad(a,7):
 let b=put(q,56,1) in put(a+(b&0),112,g(a,112)+1);
/// Match the complete static roadmap counter line prefix, including malformed first status.
effect(mmap) fn am_road_prefix(p:int,n:int)->int =
  n==11 && buf_u64(p,0)==7020377763784826912 && buf_byte(p,8)==112 && buf_byte(p,9)==58 && buf_byte(p,10)==32 ? 1:0;

/// Recognize any displayed roadmap counter line, not only a valid DONE-first line.
effect(mmap) fn ap_road_prefix(p:int,n:int)->int = n<11?0:am_road_prefix(p,11);

/// Parse boot projection sections; ignore unrelated prose outside them.
effect(mmap) fn boot_line(m:int)->int =
 let p=g(m,32),n=g(m,40) in
 g(m,152)==1?(am_boot_header(p,n)!=1?bad(m,5):m):
 am_snapshot(p,n)!=0?(g(m,80)!=0?bad(m,5):put(m,80,1)):
 g(m,80)==1&&n==0?(g(m,88)!=7?bad(m,5):put(m,80,2)):
 ap_gs(p,n)!=0?boot_files(m):
 ap_symbols(p,n)!=0?boot_symbols(m):
 ap_road_prefix(p,n)!=0?boot_road(m):
 ap_next(p,n)!=0?boot_next(m):
 g(m,80)==1?bad(m,5):
 am_active(p,n)!=0?(g(m,80)!=2||g(m,96)!=0?bad(m,5):put(m,96,1)):
 g(m,96)==1&&ap_ext(p,n)!=0?put(m,96,2):
 g(m,96)==1?boot_excerpt(m):m;
/// Consume one bounded static boot line.
effect(mmap) fn boot_step(m:int,_i:int,_u:int)->int =
 g(m,0)!=0||g(m,24)>=g(m,16)?m:let a=line(m) in g(a,0)!=0?a:boot_line(a);
/// Parse static boot projection.
effect(mmap) fn parse_boot(m:int,p:int,n:int)->int =
 let a=start(m,p,n) in let b=iterate(boot_step,2048,a,0) in
 g(b,0)!=0?b:g(b,24)!=n?bad(b,11):b;
/// Check actual projection coherence and tracked-reference data membership.
effect(mmap) fn finish(m:int)->int =
 g(m,0)!=0?m:
 sv(m,5)>sv(m,4)||sv(m,1)>sv(m,0)?bad(m,9):
 g(m,72)==0||sv(m,7)!=rv(m,0)||sv(m,8)!=rv(m,4)?bad(m,4):
 g(m,80)!=2||g(m,88)!=7||g(m,96)!=2?bad(m,5):
 iterate(ref_step,g(m,72),m,0);

/// Decimal width for bounded nonnegative row/line counts.
fn count_width(n:int)->int = n<10?1:n<100?2:n<1000?3:n<10000?4:5;

/// Report static data validation only; never claim an operational or hosted result.
effect(write,mmap) fn report(m:int)->int =
 let err=g(m,0) in err==0?(
 let a=sys_write(1,"GS_STATIC_METADATA=PASS summary_keys=12 roadmap_rows=",53) in
 let b=sys_write_i64(1,g(m,72)+(a&0)) in let c=sys_write(1," boot_excerpt_rows=",19) in
 let z=sys_write_i64(1,g(m,112)+(c&0)) in let e=sys_write(1," source_reference_presence=PASS\n",32) in (a!=53||b!=count_width(g(m,72))||c!=19||z!=count_width(g(m,112))||e!=32)?2:0 ) : (
 let w=err==1? sys_write(2,"GS_STATIC_METADATA=FAIL code=SUMMARY_SHAPE\n",43):
 err==2? sys_write(2,"GS_STATIC_METADATA=FAIL code=SUMMARY_KEYS\n",42):
 err==3? sys_write(2,"GS_STATIC_METADATA=FAIL code=ROADMAP_SHAPE\n",43):
 err==4? sys_write(2,"GS_STATIC_METADATA=FAIL code=ROADMAP_COUNTS\n",44):
 err==5? sys_write(2,"GS_STATIC_METADATA=FAIL code=BOOT_SHAPE\n",40):
 err==6? sys_write(2,"GS_STATIC_METADATA=FAIL code=BOOT_COUNTS\n",41):
 err==7? sys_write(2,"GS_STATIC_METADATA=FAIL code=BOOT_REFERENCE\n",44):
 err==8? sys_write(2,"GS_STATIC_METADATA=FAIL code=SOURCE_REFERENCE\n",46):
 err==9? sys_write(2,"GS_STATIC_METADATA=FAIL code=SUMMARY_COUNTS\n",44):
 err==10? sys_write(2,"GS_STATIC_METADATA=FAIL code=INPUT\n",35):
 err==11? sys_write(2,"GS_STATIC_METADATA=FAIL code=LIMIT\n",35):
 sys_write(2,"GS_STATIC_METADATA=FAIL code=INPUT\n",35) in (err>=10?2:1)+(w&0));
/// Validate four explicitly supplied local input files, requiring the inventory.
effect(mmap,openat,read,close,write,exit_group) fn main(dummy:int)->int =
 cli_argc()!=5?(let w=sys_write(2,"GS_STATIC_METADATA=FAIL code=INPUT\n",35) in sys_exit(2+(w&0))):
 let m=sys_mmap_rw(2097152) in m<=0?sys_exit(2):
 let s=m+147456,r=m+413696,b=m+679936,i=m+946176 in
 let ns=read_data(m,cli_argv_ptr(1),s) in
 let nr=read_data(m,cli_argv_ptr(2),r+(ns&0)) in
 let nb=read_data(m,cli_argv_ptr(3),b+(nr&0)) in
 let ni=read_data(m,cli_argv_ptr(4),i+(nb&0)) in
 (ns<0||nr<0||nb<0||ni<0)?sys_exit(report(bad(m,10))):
 let a=parse_sum(m,s,ns) in let c=g(a,0)!=0?a:parse_road(a,r,nr) in
 let x=g(c,0)!=0?c:parse_boot(c,b,nb) in let y=g(x,0)!=0?x:parse_inv(x,i,ni) in
 sys_exit(report(finish(y)));
