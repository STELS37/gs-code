import "std/slice.gs"
import "std/unicode_text.gs"
import "selfhost-pure-gs/src-clusters/shared_sha256_pure.gs"

// Bounded, read-only supplied-byte consistency only. Not a repository/source lookup.
// GSDOCB1 packet: fixed 576-byte header, sequential bounded explicit data fields.
// No parser binding, physical source-line proof, attachment, uniqueness or current claim.
// All ranges and reference identity are caller-declared. No referenced paths are opened.

/// Read one little-endian fixed header slot in the supplied fixture buffer.
effect(mmap) fn dvb_get(p:int,i:int)->int = buf_u64(p,i*8);
/// Write one private fixture-state slot and return its base for sequencing.
effect(mmap) fn dvb_put(p:int,i:int,v:int)->int = p+(buf_set_u64(p,i*8,v)&0);
/// Read one explicitly bounded source byte.
effect(mmap) fn dvb_ub(p:int,i:int)->int = buf_byte(p,i)&255;
/// Return 1 when a length fits its explicit nonnegative bound.
fn dvb_len(n:int,cap:int)->int = n>=0&&n<=cap?1:0;
/// Return 1 for an ordered half-open range within the supplied byte count.
fn dvb_span(lo:int,hi:int,cap:int)->int = lo>=0&&hi>=lo&&hi<=cap?1:0;
/// Compare one byte in two already length-checked spans.
effect(mmap) fn dvb_eq_step(ok:int,i:int,a:int,b:int)->int = ok!=1?0:dvb_ub(a,i)==dvb_ub(b,i)?1:0;
/// Compare two already bounded byte spans exactly.
effect(mmap) fn dvb_eq(a:int,b:int,n:int)->int = iterate(dvb_eq_step,n,1,a,b);
/// Predicate for one lower-case hexadecimal ASCII byte.
fn dvb_hex_char(c:int)->int = (c>=48&&c<=57)||(c>=97&&c<=102)?1:0;
/// Accumulate lower-case hex shape over a supplied bounded span.
effect(mmap) fn dvb_hex_step(ok:int,i:int,p:int)->int = ok!=1?0:dvb_hex_char(dvb_ub(p,i));
/// Check lower-case hexadecimal text in an already bounded span.
effect(mmap) fn dvb_hex(p:int,n:int)->int = iterate(dvb_hex_step,n,1,p);
/// Ordinary fixture identifier start byte (ASCII letter or underscore).
fn dvb_name_start(c:int)->int = (c>=65&&c<=90)||(c>=97&&c<=122)||c==95?1:0;
/// Accumulate an ordinary identifier over its explicitly supplied token bytes.
effect(mmap) fn dvb_name_step(ok:int,i:int,p:int)->int =
 ok!=1?0:let c=dvb_ub(p,i) in dvb_name_start(c)==1||(i>0&&c>=48&&c<=57)?1:0;
/// Verify identifier bytes only; this does not bind a declaration.
effect(mmap) fn dvb_name(p:int,n:int)->int = n<=0?0:iterate(dvb_name_step,n,1,p);
/// Recognize a bounded ordinary path-text profile, without resolving any path.
effect(mmap) fn dvb_path_step(ok:int,i:int,p:int)->int =
 ok!=1?0:let c=dvb_ub(p,i) in dvb_name_start(c)==1||(c>=48&&c<=57)||c==46||c==45||c==47?1:0;
/// Recompute SHA-256 using the existing canonical buffer-only digest helpers.
effect(mmap) fn dvb_hash(c:int,p:int,n:int,expected:int)->int =
 let a=s256_init(c) in let b=s256_update(c+(a&0),p,n) in
 let z=s256_final_hex(c+(b&0)) in dvb_eq(c+240+(z&0),expected,64);
/// Validate fixed header and bounded lengths before using any variable pointer or sum.
effect(mmap) fn dvb_envelope(b:int,n:int)->int =
 n<576||n>262144?0:
 dvb_get(b,0)!=734441071098221383||dvb_get(b,1)!=n||dvb_get(b,23)!=0?0:
 let sn=dvb_get(b,2),rr=dvb_get(b,3),dr=dvb_get(b,4),rp=dvb_get(b,5),dp=dvb_get(b,6),rs=dvb_get(b,7),ds=dvb_get(b,8),q=dvb_get(b,9),raw=dvb_get(b,20),disp=dvb_get(b,21),lines=dvb_get(b,22) in
 dvb_len(sn,131072)==0||dvb_len(rr,40)==0||dvb_len(dr,40)==0||
 dvb_len(rp,256)==0||dvb_len(dp,256)==0||dvb_len(rs,128)==0||dvb_len(ds,128)==0||
 dvb_len(q,386)==0||dvb_len(raw,8192)==0||dvb_len(disp,8192)==0||dvb_len(lines,64)==0?0:
 n==576+rr+dr+rp+dp+rs+ds+q+sn+raw+lines*24+disp?1:0;
/// Validate the explicit qualified label as exactly the supplied path, separator, and name.
effect(mmap) fn dvb_qualified(qp:int,qn:int,p:int,pn:int,s:int,sn:int)->int =
 qn!=pn+2+sn?0:
 dvb_eq(qp,p,pn)!=1||dvb_ub(qp,pn)!=58||dvb_ub(qp,pn+1)!=58?0:dvb_eq(qp+pn+2,s,sn);
/// Verify horizontal separator bytes in the supplied token/name reference.
effect(mmap) fn dvb_gap_step(ok:int,i:int,p:int)->int =
 ok!=1?0:let x=dvb_ub(p,i) in x==32||x==9?1:0;
/// Check a span declared as the function token/name and containing physical header/body.
effect(mmap) fn dvb_anchor(b:int,p:int,sn:int,name:int,nn:int,c:int)->int =
 let fl=dvb_get(b,10),fh=dvb_get(b,11),nl=dvb_get(b,12),nh=dvb_get(b,13),
 hl=dvb_get(b,14),hh=dvb_get(b,15),dl=dvb_get(b,16),dh=dvb_get(b,17) in
 dvb_span(fl,fh,sn)==0||dvb_span(nl,nh,sn)==0||dvb_span(hl,hh,sn)==0||dvb_span(dl,dh,sn)==0?0:
 dl>hl||hl>fl||fh>nl||nh>=hh||hh>dh||fh-fl!=2||nh-nl!=nn||nl<=fh||nh>=sn?0:
 dvb_ub(p,fl)!=102||dvb_ub(p,fl+1)!=110||dvb_ub(p,nh)!=40||dvb_eq(p+nl,name,nn)!=1?0:
 iterate(dvb_gap_step,nl-fh,1,p+fh)!=1?0:
 dvb_hash(c,p+nl,nh-nl,b+320)!=1?0:
 dvb_hash(c,p+hl,hh-hl,b+384)!=1?0:
 dvb_hash(c,p+dl,dh-dl,b+448);
/// Advance strict UTF-8 shape state using the existing lead/first-tail predicates.
effect(mmap) fn dvb_utf8_step(st:int,i:int,p:int)->int =
 st<0?st:let x=dvb_ub(p,i),rem=st&7,lead=st>>8 in
 rem==0?(let k=std_utf8_seq_len(x) in k==0?0-1:k==1?0:((k-1)|(x<<8))):
 lead!=0?(std_utf8_first_tail_ok(lead,x)!=1?0-1:rem-1):
 x<128||x>191?0-1:rem-1;
/// Return 1 only when the exact supplied doc bytes are strict complete UTF-8.
effect(mmap) fn dvb_utf8(p:int,n:int)->int = iterate(dvb_utf8_step,n,0,p)==0?1:0;
/// Detect an interior LF, which cannot belong to a single display line.
effect(mmap) fn dvb_no_lf_step(ok:int,i:int,p:int)->int =
 ok!=1?0:dvb_ub(p,i)==10?0:1;
/// Record one sticky private line-metadata mismatch.
effect(mmap) fn dvb_line_bad(c:int)->int = dvb_put(c,7,1);
/// Validate one supplied raw line extent, ending and byte-exact display projection.
effect(mmap) fn dvb_line_step(c:int,i:int)->int =
 dvb_get(c,7)!=0?c:
 let t=dvb_get(c,2)+i*24 in let rn=dvb_get(t,0),dn=dvb_get(t,1),e=dvb_get(t,2),
 rp=dvb_get(c,5),dp=dvb_get(c,6),rmax=dvb_get(c,1),dmax=dvb_get(c,4),cnt=dvb_get(c,8) in
 dvb_len(rn,rmax-rp)==0||dvb_len(dn,dmax-dp)==0||e<0||e>2||(i+1<cnt&&e==0)||rn<3+e?dvb_line_bad(c):
 let raw=dvb_get(c,0)+rp,disp=dvb_get(c,3)+dp,visible=rn-e in
 dvb_ub(raw,0)!=47||dvb_ub(raw,1)!=47||dvb_ub(raw,2)!=47?dvb_line_bad(c):
 e==1&&(dvb_ub(raw,rn-1)!=10||(visible>0&&dvb_ub(raw,visible-1)==13))?dvb_line_bad(c):
 e==2&&(dvb_ub(raw,rn-2)!=13||dvb_ub(raw,rn-1)!=10)?dvb_line_bad(c):
 iterate(dvb_no_lf_step,visible,1,raw)!=1?dvb_line_bad(c):
 let start=visible<=3?3:dvb_ub(raw,3)==32?4:3 in
 dn!=visible-start||dvb_eq(raw+start,disp,dn)!=1?dvb_line_bad(c):
 dvb_put(dvb_put(c,5,rp+rn),6,dp+dn);
/// Match the complete ordered line table and display bytes; no parser attachment claim.
effect(mmap) fn dvb_lines(c:int,raw:int,rn:int,table:int,count:int,disp:int,dn:int)->int =
 count<=0?0:
 let z=dvb_put(dvb_put(dvb_put(dvb_put(dvb_put(dvb_put(dvb_put(dvb_put(dvb_put(c,0,raw),1,rn),2,table),3,disp),4,dn),5,0),6,0),7,0),8,count) in
 let q=iterate(dvb_line_step,count,z) in
 dvb_get(q,7)==0&&dvb_get(q,5)==rn&&dvb_get(q,6)==dn?1:0;
/// Validate declared documentation range, bytes, digest and ordered display metadata.
effect(mmap) fn dvb_doc(b:int,p:int,sn:int,raw:int,disp:int,c:int)->int =
 let rn=dvb_get(b,20),dn=dvb_get(b,21),count=dvb_get(b,22),lo=dvb_get(b,18),hi=dvb_get(b,19) in
 lo==0-1&&hi==0-1&&rn==0&&dn==0&&count==0?6:
 dvb_span(lo,hi,sn)==0?5:
 hi> dvb_get(b,14)||hi<=lo||hi-lo!=rn?5:
 dvb_eq(p+lo,raw,rn)!=1||dvb_hash(c,p+lo,rn,b+512)!=1?7:
 dvb_utf8(p+lo,rn)!=1?9:
 dvb_lines(c+1024,raw,rn,raw+rn,count,disp,dn)!=1?8:0;
/// Pure supplied-byte validation aside from private buffer access: no name resolution or source lookup.
effect(mmap) fn dvb_validate(b:int,n:int,c:int)->int =
 dvb_envelope(b,n)!=1?1:
 let sn=dvb_get(b,2),rr=dvb_get(b,3),dr=dvb_get(b,4),rp=dvb_get(b,5),dp=dvb_get(b,6),rs=dvb_get(b,7),ds=dvb_get(b,8),qn=dvb_get(b,9) in
 sn==0||rr==0||dr==0||rp==0||dp==0||rs==0||ds==0||qn==0?2:
 rr!=40||dr!=40||rp!=dp||rs!=ds?3:
 let r=b+576,d=r+rr,pr=d+dr,pd=pr+rp,sr=pd+dp,sd=sr+rs,q=sd+ds,p=q+qn,raw=p+sn,disp=raw+dvb_get(b,20)+dvb_get(b,22)*24 in
 dvb_hex(r,rr)!=1||dvb_hex(d,dr)!=1||
 dvb_eq(r,d,rr)!=1||dvb_eq(pr,pd,rp)!=1||dvb_eq(sr,sd,rs)!=1||
 iterate(dvb_path_step,rp,1,pr)!=1||dvb_name(sr,rs)!=1||
 dvb_qualified(q,qn,pr,rp,sr,rs)!=1?3:
 dvb_hex(b+192,64)!=1||dvb_hex(b+256,64)!=1||dvb_hex(b+320,64)!=1||dvb_hex(b+384,64)!=1||dvb_hex(b+448,64)!=1||dvb_hex(b+512,64)!=1?1:
 dvb_eq(b+192,b+256,64)!=1||dvb_hash(c,p,sn,b+192)!=1?4:
 dvb_anchor(b,p,sn,sr,rs,c)!=1?5:
 dvb_doc(b,p,sn,raw,disp,c);

// Stdin-only passive data adapter. Core above sees exclusively caller-supplied bytes and explicit references.
/// Read at most the fixed bounded input packet plus one overlength sentinel byte from stdin.
effect(mmap,read) fn dvb_read_step(c:int,_i:int,b:int)->int =
 dvb_get(c,1)!=0?c:
 let pos=dvb_get(c,0),rem=262145-pos in rem<=0?dvb_put(c,1,2):
 let want=rem<4096?rem:4096 in let got=sys_read(0,b+pos,want) in
 got<0||got>want?dvb_put(c,1,2):got==0?dvb_put(c,1,1):dvb_put(c,0,pos+got);
/// Emit one exact scoped supplied-byte relation; no partial success on output error.
effect(write) fn dvb_report(why:int)->int =
 why==0?(let w=sys_write(1,"GS_PINNED_DOC_BYTEPROOF=MATCH relation=MATCH_SUPPLIED_DOC_BYTES scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",196) in w==196?0:10):
 why==1?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=MALFORMED_ENVELOPE scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",191) in w==191?1:10):
 why==2?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=HOLD relation=QUALIFIED_CONTEXT_MISSING scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",196) in w==196?2:10):
 why==3?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=SUPPLIED_IDENTITY_MISMATCH scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",199) in w==199?3:10):
 why==4?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=SOURCE_DIGEST_MISMATCH scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",195) in w==195?4:10):
 why==5?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=DECLARED_SPAN_MISMATCH scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",195) in w==195?5:10):
 why==6?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=HOLD relation=DOC_RANGE_NOT_DECLARED scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",193) in w==193?6:10):
 why==7?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=DOC_BYTES_OR_HASH_MISMATCH scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",199) in w==199?7:10):
 why==8?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=ORDERED_LINES_MISMATCH scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",195) in w==195?8:10):
 why==9?(let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=INVALID_UTF8_DOC scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",189) in w==189?9:10):
 (let w=sys_write(2,"GS_PINNED_DOC_BYTEPROOF=REJECT relation=FIXTURE_IO_OR_LIMIT scope=SUPPLIED_BYTE_CONSISTENCY_ONLY binding=NOT_ASSERTED current=NOT_ASSERTED authority=NOT_VERIFIED physical_ranges=DECLARED_ONLY\n",192) in w==192?10:10);
/// Validate one explicit stdin packet without arguments; report a scoped byte relation only.
effect(mmap,read,write,exit_group) fn main(dummy:int)->int =
 cli_argc()!=1?sys_exit(dvb_report(10)):
 let b=sys_mmap_rw(266240) in let c=sys_mmap_rw(4096) in
 b<=0||c<=0?sys_exit(dvb_report(10)):
 let z=dvb_put(dvb_put(c+2048,0,0),1,0) in let x=iterate(dvb_read_step,256,z,b) in
 dvb_get(x,1)!=1||dvb_get(x,0)>262144?sys_exit(dvb_report(10)):sys_exit(dvb_report(dvb_validate(b,dvb_get(x,0),c)));
