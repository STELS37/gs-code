import "tools/gs-lsp/lsp_inventory_observation.gs"
import "tools/gs-lsp/gs_lsp_diagnostic_publication_gate.gs"

// Test-only actual private path table observation and exact declared graph
// comparison. No actual inventory equality or editor/host integration.

/// Allocate distinct bounded native fixture arena.
effect(mmap) fn lig_alloc(ok:int,i:int,c:int)->int =
  ok==0 ? 0 : let n=i==0 ? lsc_cache_bytes() : i==1 ? lsc_work_bytes() : i==3 ? ldm_manifest_bytes() :
    i==4 ? lio_work_bytes() : i==6 ? 256 : i==7 ? 16384 : i==10 ? 524289 : 4096 in
  lpg_allocate(c,i,n);
/// Validate one portable basename fixture, never an imported filesystem path.
fn lig_suffix_step(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i) in ok!=0 && ((c>=97 && c<=122) || (c>=65 && c<=90) || (c>=48 && c<=57) || c==46 || c==45 || c==95) ? 1 : 0;
/// Decode exact fixture member and build independently supplied physical path prefix.
effect(mmap) fn lig_member(ok:int,i:int,c:int,b:int,f:int)->int =
  ok!=1 ? 0 : let s=lpg_ctx(c,7)+i*4096,j=7+i*4,r=lpg_ctx(c,5)+256+i*64 in
  let pn=lpg_field_hex(b,f,j,s+3584,63),un=lpg_field_hex(b,f,j+1,s+3664,63),tn=lpg_field_hex(b,f,j+2,s+1536,2048),edge=lpg_num(b,f,j+3),
    prefix=ldp_get(c,16),pl=ldp_get(c,17),mode=ldp_get(c,18) in
  pn<=0 || un<=0 || tn<2 || edge<0 || pl<=0 || pl+1+pn>511 || pl+8+un>1024 ||
    iterate(lig_suffix_step,pn,1,s+3584)!=1 || iterate(lig_suffix_step,un,1,s+3664)!=1 ? 0 :
  let pbase=mode==11 ? 0 : pl+1 in
  let z=mode==11 ? 0 : buf_copy(s,prefix,pl)+buf_set_byte(s,pl,47) in
  let q=buf_copy(s+pbase,s+3584,pn)+buf_set_u64(s+512,0,13281251761613158)+
    buf_copy(s+519,prefix,pl)+buf_set_byte(s+519,pl,47)+buf_copy(s+520+pl,s+3664,un) in
  let plen=pbase+pn,ulen=8+pl+un in
  lsc_open(lpg_ctx(c,0),s+512,ulen,1,s+1536,tn,lpg_ctx(c,1)+((z+q)&0))!=0 ||
    lsb_mark(lpg_ctx(c,2),lpg_ctx(c,0),s+512,ulen)!=1 ? 0 :
  1+((buf_set_u64(r,0,s+512)+buf_set_u64(r,8,ulen)+buf_set_u64(r,16,s)+buf_set_u64(r,24,plen)+
    buf_set_u64(r,32,edge)+buf_set_u64(s,4080,tn))&0);
/// Advance one complete LF-terminated observation line.
fn lig_skip(pos:int,i:int,b:int,n:int)->int = pos>=n ? n : lio_find(b,pos,n,10)+1;
/// Apply explicit local malformed fixture witness, never modify real source.
fn lig_bad(b:int,n:int,mode:int,f:int)->int =
  mode==3 ? (buf_set_byte(b,0,88)&0) :
  mode==12 ? (
    let p=iterate(lig_skip,2,0,b,n),hi=lio_find(b,p,n,10) in
    iterate(lio_field_step,4,p,b,hi,f,4)!=hi+1 ? 1 :
    buf_set_byte(b,ldp_get(f,5)-4,97)&0) :
  mode==13 ? (
    let p=iterate(lig_skip,5,0,b,n),hi=lio_find(b,p,n,10) in
    iterate(lio_field_step,6,p,b,hi,f,6)!=hi+1 ? 1 :
    buf_set_byte(b,ldp_get(f,6),57)&0) :
  mode==14 ? (buf_set_byte(b,n,10)&0) : 0;
/// Reopen same local source bytes and version, changing open epoch only.
effect(mmap) fn lig_stale(c:int)->int =
  let r=lpg_ctx(c,5)+256,s=lpg_ctx(c,7) in
  let uri=ldp_get(r,0),u=ldp_get(r,1),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2) in
  lsc_close(cache,uri,u)!=0 || lsc_open(cache,uri,u,1,s+1536,ldp_get(s,510),lpg_ctx(c,1))!=0 ||
    lsb_mark(bar,cache,uri,u)!=1 ? 0 : 1;
/// Assert the exact output never grants actual inventory equality.
fn lig_out(out:int,status:int)->int =
  ldp_get(out,0)!=status || ldp_get(out,1)!=0 ? 0 :
  status==18 ? (ldp_get(out,2)==4 && ldp_get(out,3)==1 && ldp_get(out,4)==1 &&
    ldp_get(out,5)==1 && ldp_get(out,6)==7 ? 1 : 0) :
  status==21 ? (ldp_get(out,4)==1 && ldp_get(out,6)==7 &&
    (ldp_get(out,3)!=1 || ldp_get(out,5)!=1) ? 1 : 0) :
  iterate(ldm_zero_byte_step,248,1,out+8);
/// Capture first declaration identity, then require rewired source+edge difference with same observation.
fn lig_pair(id:int,m:int,out:int,o:int)->int =
  id==0 ? 1+((buf_copy(o+128,m+160,32)+buf_copy(o+160,ldm_ticket(m,2)+128,32)+
    buf_copy(o+192,out+128,64)+buf_set_u64(o,256,ldp_get(m,10)))&0) :
  id!=1 ? 1 :
  lsc_equal(o+128,m+160,32)==0 && lsc_equal(o+160,ldm_ticket(m,2)+128,32)==0 &&
    lsc_equal(o+192,out+128,64)==1 && ldp_get(o,32)!=ldp_get(m,10) ? 1 : 0;
/// Replay one exact declaration and compare only passive local observation paths.
effect(mmap) fn lig_row(b:int,lo:int,hi:int,id:int,o:int)->int =
  let c=sys_mmap_rw(4096) in c<=0 || iterate(lig_alloc,11,1,c)!=1 ? 0 :
  let f=lpg_ctx(c,9) in iterate(lpg_fields_step,23,lo,b,hi,f,23)!=hi+1 || lpg_num(b,f,0)!=id ? 0 :
  let mode=lpg_num(b,f,2),status=lpg_num(b,f,3),count=lpg_num(b,f,4),root=lpg_num(b,f,5),
    compiler=lpg_ctx(c,8),cache=lpg_ctx(c,0),bar=lpg_ctx(c,2),input=lpg_ctx(c,5),m=lpg_ctx(c,3),w=lpg_ctx(c,4),out=lpg_ctx(c,6) in
  let prefix=buf_set_u64(c,128,ldp_get(o,6))+buf_set_u64(c,136,ldp_get(o,7))+buf_set_u64(c,144,mode) in
  count<1 || count>4 || root<0 || root>=count || lpg_field_hex(b,f,6,compiler,32)!=32 ||
    lsc_init(cache,51)!=0 || lsb_init(bar,cache,51)!=0 || iterate(lig_member,count,1,c+(prefix&0),b,f)!=1 ? 0 :
  let z=buf_set_u64(input,0,count)+buf_set_u64(input,8,root)+buf_set_u64(input,16,compiler)+buf_set_u64(input,24,100) in
  ldm_bind(bar,cache,input+(z&0),m,w)!=0 || (mode==7 && lig_stale(c)!=1) ? 0 :
  let obs=ldp_get(o,0),n=ldp_get(o,1),tmp=lpg_ctx(c,10),copy=buf_copy(tmp,obs,n) in
  lig_bad(tmp+(copy&0),n,mode,f)!=0 ? 0 :
  let raw=mode==1 || mode==15 ? 0 : mode==5 ? ldp_get(o,2) : mode==6 ? ldp_get(o,4) : tmp,
    len=mode==1 ? 0 : mode==15 ? 1 : mode==5 ? ldp_get(o,3) : mode==6 ? ldp_get(o,5) : mode==2 ? n-1 : mode==14 ? n+1 : n in
  s256f_digest_buf(cache,lsc_cache_bytes(),f)!=0 || s256f_digest_buf(bar,4096,f+32)!=0 ||
    s256f_digest_buf(m,ldm_manifest_bytes(),f+64)!=0 ? 0 :
  let rc=lio_compare(bar,cache,m,raw,len,w,out) in
  rc!=status || lig_out(out,status)!=1 || lig_pair(id,m,out,o)!=1 ? 0 :
  s256f_digest_buf(cache,lsc_cache_bytes(),f+96)!=0 || s256f_digest_buf(bar,4096,f+128)!=0 ||
    s256f_digest_buf(m,ldm_manifest_bytes(),f+160)!=0 ? 0 :
  lsc_equal(f,f+96,96);
/// Replay complete immutable fixture corpus.
effect(mmap) fn lig_rows(pos:int,i:int,b:int,n:int,o:int)->int =
  pos>=n || ldp_get(o,35)!=0 ? pos :
  let hi=lpg_find(b,pos,n,10) in hi>=n ? pos : hi==pos || buf_byte(b,pos)==35 ? hi+1 :
  let id=ldp_get(o,34) in id>=16 ? pos+(buf_set_u64(o,280,id+1)&0) :
  let ok=lig_row(b,pos,hi,id,o) in
  hi+1+((buf_set_u64(o,272,id+1)+buf_set_u64(o,280,ok==1 ? 0 : id+1))&0);
/// Read one exact local fixture file into a caller-owned bounded buffer.
effect(openat,read,close,mmap) fn lig_read(o:int,slot:int,path:int,rs:int)->int =
  let b=sys_mmap_rw(524289) in b<=0 ? 0 :
  let n=lpg_read(path,b,rs) in n<=0 ? 0 :
  1+((buf_set_u64(o,slot*8,b)+buf_set_u64(o,slot*8+8,n))&0);
/// Bounded C-string length for caller-supplied fixture root and mode.
fn lig_cstr_step(v:int,i:int,p:int)->int = v<0 ? v : buf_byte(p,v)==0 ? -v-1 : v+1;
/// Return bounded terminated length, or invalid sentinel.
fn lig_cstr(p:int)->int =
  let v=iterate(lig_cstr_step,512,0,p) in v<0 ? -v-1 : -1;
/// Check exact fixture packer mode flag.
fn lig_mode(p:int,k:int)->int =
  lig_cstr(p)!=10 ? 0 : iterate(lio_tag_step,3,1,p,7548205)!=1 ? 0 :
  buf_byte(p,3)==48+k && iterate(lio_tag_step,6,1,p+4,128047746279725)==1 ? 1 : 0;
/// Expand one exact emitted source byte to native S1 little-endian word.
fn lig_expand(z:int,i:int,b:int,o:int)->int = z+(buf_set_u64(o,32+i*4,buf_byte(b,i)&255)&0);
/// Validate exact GSIP raw stage geometry and payload magic, never member identity.
fn lig_stage_shape(b:int,n:int,magic:int)->int =
  n<8196 ? 0 : let h=buf_u64(b,0),words=h>>32,tail=buf_u64(b,8188) in
  (h&4294967295)==1 && words>0 && words<=131072 && n==8192+4*words &&
    (tail&4294967295)==1346982727 && tail>>32==magic ? 1 : 0;
/// Generate exact local native S1 input only from the previously observed merged bytes.
effect(openat,read,close,mmap,write) fn lig_pack1(path:int)->int =
  let b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096),w=sys_mmap_rw(660000) in
  b<=0 || rs<=0 || w<=0 ? 201 : let n=lpg_read(path,b,rs),t=w+640000 in
  lio_parse(b,n,t,w)!=1 ? 20 : let extent=ldp_get(t,5),size=32+4*extent,o=sys_mmap_rw(size+8) in
  o<=0 ? 201 :
  let z=buf_set_u64(o,0,1048576)+buf_set_u64(o,8,extent)+buf_set_u64(o,16,extent)+buf_set_u64(o,24,-1000000000-ldp_get(t,4)) in
  let q=iterate(lig_expand,extent,0,b+ldp_get(t,9),o+(z&0)) in sys_write(1,o+(q&0),size)==size ? 0 : 201;
/// Generate exact native S2 input from a valid directly produced S1 artifact.
effect(openat,read,close,mmap,write) fn lig_pack2(path:int)->int =
  let b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096) in b<=0 || rs<=0 ? 201 :
  let n=lpg_read(path,b,rs) in lig_stage_shape(b,n,61423)!=1 || (buf_u64(b,8180)>>32)!=1346720583 ? 20 :
  let words=buf_u64(b,0)>>32,size=80+words*4,o=sys_mmap_rw(size) in o<=0 ? 201 :
  let z=buf_set_u64(o,0,1048576)+buf_set_u64(o,8,words)+buf_set_u64(o,16,32)+buf_copy(o+80,b+8192,words*4) in
  sys_write(1,o+(z&0),size)==size ? 0 : 201;
/// Locate exact selected authored byte within the private root map span.
fn lig_entry_step(v:int,i:int,b:int,n:int,t:int,w:int,entry:int)->int =
  let p=v>>1,hit=v&1,hi=lio_find(b,p,n,10),f=w+644096 in
  hi>=n || iterate(lio_field_step,6,p,b,hi,f,6)!=hi+1 ? v :
  let s=lio_num(b,f,1),len=lio_num(b,f,2),idx=lio_num(b,f,3) in
  ((hi+1)<<1)|(hit==1 || (idx==ldp_get(t,2) && entry>=s && entry<s+len) ? 1 : 0);
/// Bind direct local S1 selected root receipt and S2 header to exact observed source.
effect(mmap) fn lig_stage_receipts(o:int)->int =
  let b=ldp_get(o,0),n=ldp_get(o,1),s1=ldp_get(o,2),s2=ldp_get(o,4),w=sys_mmap_rw(660000) in
  w<=0 || lig_stage_shape(s1,ldp_get(o,3),61423)!=1 || lig_stage_shape(s2,ldp_get(o,5),61101)!=1 ||
    buf_u64(s1,8180)>>32!=1346720583 ? 0 : let t=w+640000 in
  lio_parse(b,n,t,w)!=1 ? 0 :
  let entry=(buf_u64(s1,8180)&4294967295)-1,p=iterate(lig_skip,ldp_get(t,1)+1,0,b,n) in
  entry<ldp_get(t,4) || entry>=ldp_get(t,5) ? 0 :
  (iterate(lig_entry_step,ldp_get(t,6),p<<1,b,n,t,w,entry)&1)==1 ? 1 : 0;
/// Run local exact passive-observation corpus against actual S1/S2 artifacts and graph cases.
effect(openat,read,close,mmap,write,exit_group) fn observation_main()->int =
  cli_argc()==3 ? (lig_mode(cli_argv_ptr(1),1)==1 ? sys_exit(lig_pack1(cli_argv_ptr(2))) :
    lig_mode(cli_argv_ptr(1),2)==1 ? sys_exit(lig_pack2(cli_argv_ptr(2))) : sys_exit(201)) :
  cli_argc()!=6 ? sys_exit(201) :
  let o=sys_mmap_rw(4096),b=sys_mmap_rw(524289),rs=sys_mmap_rw(4096),prefix=cli_argv_ptr(5),pl=lig_cstr(prefix) in
  o<=0 || b<=0 || rs<=0 || pl<=0 || pl>447 || lig_read(o,0,cli_argv_ptr(1),rs)!=1 ||
    lig_read(o,2,cli_argv_ptr(2),rs)!=1 || lig_read(o,4,cli_argv_ptr(3),rs)!=1 ? sys_exit(201) :
  let p=buf_set_u64(o,48,prefix)+buf_set_u64(o,56,pl) in
  lig_stage_receipts(o+(p&0))!=1 ? sys_exit(12) :
  let n=lpg_read(cli_argv_ptr(4),b,rs) in n<=0 ? sys_exit(201) :
  let end=iterate(lig_rows,64,0,b,n,o) in
  ldp_get(o,35)!=0 ? sys_exit(20+ldp_get(o,35)) : end!=n || ldp_get(o,34)!=16 ? sys_exit(11) :
  let q=sys_write(1,"GS_LSP_INVENTORY_OBSERVATION=PASS_ROWS16_ACTUAL_EQUALITY_UNAVAILABLE\n",69) in sys_exit(q==69 ? 0 : 201);
