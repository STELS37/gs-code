import "tools/gs-cli/gs_dep_resolver.gs"

// GS native Linux-only explicit physical dependency closure pilot.
// Reuses the existing public resolver's byte/path primitives, but does not
// replace its main, atlas inference, installed binary or historical targets.
// Only actual authored source import paths, D22 cwd/std/actual-parent order.
// No cache write, no source write, no compiler execution, no actual consumed
// graph receipt or portable cross-target physical identity claim.

/// Read exact bounded file bytes with explicit read/size failure.
effect(read,mmap) fn dpc_read_step(pos:int,i:int,fd:int,b:int,n:int)->int =
  pos<0 || pos>=n ? pos : let got=sys_read(fd,b+pos,n-pos) in
  got<=0 || got>n-pos ? -1 : pos+got;
/// Read one opened regular file and require exact bounded EOF before accepting bytes.
effect(mmap,fs_ro,openat,read,close,fstat) fn dpc_read_exact(path:int,cap:int,cfg:int)->int =
  let fd=sys_openat(-100,path,131072,0) in fd<0 ? -1 :
  let st=cfg+128,fr=sys_fstat(fd,st),n=buf_u64(st,48) in
  fr!=0 || (buf_u64(st,24)&61440)!=32768 || n<0 ? (let cl=sys_close(fd) in -1+(cl&0)) :
  n>=cap ? (let cl=sys_close(fd) in -2+(cl&0)) :
  let b=sys_mmap_rw(n+1) in b<=0 ? (let cl=sys_close(fd) in -1+(cl&0)) :
  let got=iterate(dpc_read_step,128,0,fd,b,n) in
  let eof=got==n ? sys_read(fd,cfg+64,1) : -1,cl=sys_close(fd) in
  got!=n || eof!=0 || cl!=0 ? -1 : n+(buf_set_u64(cfg,8,b)&0);
/// Bounded physical path C-string length for the explicit closure worklist.
effect(mmap) fn dpc_path_len_step(v:int,i:int,p:int)->int =
  v<0 ? v : buf_byte(p,v)==0 ? -v-1 : v+1;
/// Return bounded terminated path length, or invalid sentinel.
effect(mmap) fn dpc_path_len(p:int)->int =
  p<=0 ? -1 : let v=iterate(dpc_path_len_step,512,0,p) in v<0 ? -v-1 : -1;
/// Reject output paths that cannot be represented unambiguously as --dep tokens.
effect(mmap) fn dpc_path_token_step(ok:int,i:int,p:int)->int =
  let c=buf_byte(p,i)&255 in ok!=0 && c>32 && c!=127 ? 1 : 0;
/// Mark an incomplete explicit closure, including resolution/capacity failure.
effect(mmap) fn dpc_q_fail(q:int)->int = buf_set_u64(q,56,buf_u64(q,56)+1)&0;
/// Resolve opened physical file identity to canonical working-directory-relative key.
effect(mmap,fs_ro,openat,close,fstat,readlink) fn dpc_candidate(q:int,path:int)->int =
  let w=buf_u64(q,816),cwdn=buf_u64(q,824) in w<=0 || dpc_path_len(path)<=0 || cwdn<=0 ? -1 :
  let fd=sys_openat(-100,path,131072,0) in fd<0 ? 0 :
  let st=w+5632,fr=sys_fstat(fd,st) in
  fr!=0 || (buf_u64(st,24)&61440)!=32768 ? (let cl=sys_close(fd) in -1+(cl&0)) :
  let link=w+2048,phys=w+2304 in
  let z=buf_set_u64(link,0,7310238724270485551)+buf_set_u64(link,8,52108257617516) in
  let end=dr_wr_dec(link+(z&0),14,fd),term=buf_set_byte(link,end,0) in
  let n=sys_readlink(link+(term&0),phys,1023),cl=sys_close(fd) in
  n<=0 || n>511 || cl!=0 || buf_byte(phys,0)!=47 ? -1 :
  let skip=cwdn==1 ? 1 : n>cwdn && buf_byte(phys,cwdn)==47 &&
    dr_eq_bytes(phys,w+4096,cwdn,w+6144)==1 ? cwdn+1 : 0 in
  let len=n-skip in len<=0 || len>511 || iterate(dpc_path_token_step,len,1,phys+skip)!=1 ? -1 :
  len+((buf_copy(w+5120,phys+skip,len)+buf_set_byte(w+5120,len,0))&0);
/// Initialize one caller-owned path graph arena and canonical original root.
effect(mmap,fs_ro,openat,close,fstat,readlink) fn dpc_q_init(q:int,root:int)->int =
  buf_u64(q,816)!=0 ? (buf_u64(q,864)==1 ? 1 : 0) : buf_u64(q,8)<=0 ? 0 :
  let w=sys_mmap_rw(16384) in w<=0 ? 0 :
  let z=buf_set_u64(q,816,w) in
  let p=w+2048,u=buf_set_u64(p,0,7310238724270485551)+buf_set_u64(p,8,110463927936620) in
  let n=sys_readlink(p+((z+u)&0),w+4096,1023) in n<=0 || n>=1023 ? 0 :
  let a=buf_set_u64(q,824,n),len=dpc_candidate(q+(a&0),root) in
  len<=0 ? 0 : 1+((buf_copy(w+7680,w+5120,len)+buf_set_byte(w+7680,len,0)+buf_set_u64(q,848,len)+buf_set_u64(q,864,1))&0);
/// Match canonical path in one fixed path table; no raw-token aliasing.
effect(mmap) fn dpc_path_has_step(v:int,i:int,paths:int,lens:int,p:int,n:int,sc:int)->int =
  v!=0 ? v : buf_u64(lens,i*8)==n && dr_eq_bytes(paths+i*512,p,n,sc)==1 ? 1 : 0;
/// Enqueue canonical physical identity once in bounded exact source closure.
effect(mmap) fn dpc_enqueue_key(q:int,n:int)->int =
  let w=buf_u64(q,816),p=w+5120,paths=buf_u64(q,8),lens=buf_u64(q,16),tail=buf_u64(q,72),sc=w+6144 in
  n<=0 || n>511 ? dpc_q_fail(q) :
  n==buf_u64(q,848) && dr_eq_bytes(p,w+7680,n,sc)==1 ? 0 :
  iterate(dpc_path_has_step,tail,0,paths,lens,p,n,sc)!=0 ? 0 :
  tail>=63 ? dpc_q_fail(q) :
  (buf_copy(paths+tail*512,p,n)+buf_set_byte(paths+tail*512,n,0)+
    buf_set_u64(lens,tail*8,n)+buf_set_u64(q,72,tail+1))&0;
/// Find half-open first delimiter for bounded import or manifest line.
effect(mmap) fn dpc_path_find_step(pos:int,i:int,b:int,hi:int,d:int)->int =
  pos<hi && buf_byte(b,pos)!=d ? pos+1 : pos;
/// Return delimiter or exclusive end.
effect(mmap) fn dpc_path_find(b:int,lo:int,hi:int,d:int)->int =
  lo<0 || lo>hi ? hi : iterate(dpc_path_find_step,hi-lo,lo,b,hi,d);
/// Scan a manifest row for exact std alias and capture its target path.
effect(mmap) fn dpc_alias_line(pos:int,i:int,q:int,b:int,n:int,key:int,kn:int)->int =
  pos>=n ? pos : let end=dpc_path_find(b,pos,n,10),first=dpc_path_find(b,pos,end,9),w=buf_u64(q,816) in
  first-pos!=kn || dr_eq_bytes(b+pos,key,kn,w+6144)!=1 ? end+1 :
  let second=dpc_path_find(b,first+1,end,9),len=second-first-1,old=buf_u64(q,888) in
  old!=0 || len<=0 || len>511 || iterate(dpc_path_token_step,len,1,b+first+1)!=1 ?
    end+1+(buf_set_u64(q,888,-1)&0) :
  end+1+((buf_copy(w+1024,b+first+1,len)+buf_set_byte(w+1024,len,0)+buf_set_u64(q,888,len))&0);
/// Resolve optional std manifest alias using exact current manifest bytes.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_std_alias(q:int,raw:int,n:int)->int =
  let w=buf_u64(q,816),cfg=w+8192,p=w+2048 in
  let ready=buf_u64(q,880) in
  let z=ready!=0 ? 0 : (
    let a=buf_set_u64(p,0,7597116742995047539)+buf_set_u64(p,8,8535293461668259174)+buf_set_byte(p,16,0) in
    let size=dpc_read_exact(p+(a&0),65536,cfg) in
    buf_set_u64(q,880,size>0 ? 1 : size== -2 ? 3 : 2)+buf_set_u64(q,896,size)) in
  buf_u64(q,880)+(z&0)==3 ? -1 : buf_u64(q,880)!=1 ? 0 :
  let kn=n-3,sz=buf_u64(q,896),b=buf_u64(cfg,8),clear=buf_set_u64(q,888,0) in
  let end=iterate(dpc_alias_line,512,0,q+(clear&0),b,sz,raw,kn) in
  let len=buf_u64(q,888) in end<sz || len<0 ? -1 : len==0 ? 0 : dpc_candidate(q,w+1024);
/// Canonical D22 path selection: cwd as supplied, std fallback/alias, actual importer directory.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_resolve_token(q:int,b:int,lo:int,len:int)->int =
  let w=buf_u64(q,816),raw=w,alt=w+1024 in
  len<=0 || len>500 || iterate(dpc_path_token_step,len,1,b+lo)!=1 ? dpc_q_fail(q) :
  let z=buf_copy(raw,b+lo,len),has=len>=3 && buf_byte(raw+(z&0),len-3)==46 &&
    buf_byte(raw,len-2)==103 && buf_byte(raw,len-1)==115 in
  let n=has ? len : len+3 in
  let ex=has ? buf_set_byte(raw,len,0) :
    buf_set_byte(raw,len,46)+buf_set_byte(raw,len+1,103)+buf_set_byte(raw,len+2,115)+buf_set_byte(raw,len+3,0) in
  let direct=dpc_candidate(q+(ex&0),raw) in direct>0 ? dpc_enqueue_key(q,direct) : direct<0 ? dpc_q_fail(q) :
  let isstd=n>4 && buf_byte(raw,0)==115 && buf_byte(raw,1)==116 && buf_byte(raw,2)==100 && buf_byte(raw,3)==47 in
  let st=isstd && n+26<512 ? (
    let p=buf_set_u64(alt,0,8391173024907027827)+buf_set_u64(alt,8,8315665150698156077)+
      buf_set_u64(alt,16,8461246846515442479)+buf_set_u64(alt,24,52172886996083) in
    let c=buf_copy(alt+30+(p&0),raw+4,n-3) in dpc_candidate(q+(c&0),alt)) : 0 in
  st>0 ? dpc_enqueue_key(q,st) : st<0 ? dpc_q_fail(q) :
  let alias=isstd ? dpc_std_alias(q,raw,n) : 0 in
  alias>0 ? dpc_enqueue_key(q,alias) : alias<0 ? dpc_q_fail(q) :
  buf_byte(raw,0)==47 ? dpc_q_fail(q) :
  let parent=w+7168,pn=buf_u64(q,856),slash=iterate(dr_dir_slash_step,512,0,parent)&65535 in
  slash<=0 || slash>pn || slash+n>=512 ? dpc_q_fail(q) :
  let cp=buf_copy(alt,parent,slash)+buf_copy(alt+slash,raw,n+1) in
  let rel=dpc_candidate(q+(cp&0),alt) in rel>0 ? dpc_enqueue_key(q,rel) : dpc_q_fail(q);
/// Consume ASCII import-specific whitespace, including CRLF.
effect(mmap) fn dpc_import_ws_step(pos:int,i:int,b:int,end:int)->int =
  pos>=end ? pos : let c=buf_byte(b,pos) in c==32 || c==9 || c==13 ? pos+1 : pos;
/// Return first non-whitespace byte within this source line.
effect(mmap) fn dpc_import_ws(b:int,pos:int,end:int)->int = pos>=end ? pos : iterate(dpc_import_ws_step,end-pos,pos,b,end);
/// Scan bounded path token to exact D22 delimiters.
effect(mmap) fn dpc_import_token_step(pos:int,i:int,b:int,end:int)->int =
  pos>=end ? pos : let c=buf_byte(b,pos) in c==32 || c==9 || c==13 || c==59 || c==34 || c==39 || c==0 ? pos : pos+1;
/// Parse exact recognized column-one authored import, optional quote/semicolon/comment.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_import_line(q:int,b:int,lo:int,hi:int)->int =
  hi-lo<7 || buf_byte(b,lo)!=105 || buf_byte(b,lo+1)!=109 || buf_byte(b,lo+2)!=112 ||
    buf_byte(b,lo+3)!=111 || buf_byte(b,lo+4)!=114 || buf_byte(b,lo+5)!=116 ||
    (buf_byte(b,lo+6)!=32 && buf_byte(b,lo+6)!=9) ? 0 :
  let p=dpc_import_ws(b,lo+7,hi) in p>=hi ? dpc_q_fail(q) :
  let ch=buf_byte(b,p),quote=ch==34 || ch==39 ? ch : 0,start=p+(quote==0 ? 0 : 1) in
  let end=iterate(dpc_import_token_step,501,start,b,hi),len=end-start in
  len<=0 || len>500 || (quote!=0 && (end>=hi || buf_byte(b,end)!=quote)) ? dpc_q_fail(q) :
  let tail=dpc_import_ws(b,end+(quote==0 ? 0 : 1),hi) in
  let after=tail<hi && buf_byte(b,tail)==59 ? dpc_import_ws(b,tail+1,hi) : tail in
  after<hi && !(after+1<hi && buf_byte(b,after)==47 && buf_byte(b,after+1)==47) ? dpc_q_fail(q) :
  dpc_resolve_token(q,b,start,len);
/// Scan source once, resolving each complete authored line against its actual importer.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_import_byte_step(lo:int,i:int,q:int,b:int,n:int)->int =
  i<n && buf_byte(b,i)==0 ? lo+(dpc_q_fail(q)&0) :
  i==n || buf_byte(b,i)==10 ? (
    (lo>=n ? i+1 : let lines=buf_u64(q,872)+1,z=buf_set_u64(q,872,lines) in
      i+1+((lines>16384 ? dpc_q_fail(q) : dpc_import_line(q+(z&0),b,lo,i))&0))) : lo;
/// Select current physical importer identity and resolve all its authored imports.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_import_scan(q:int,b:int,n:int,parent:int)->int =
  buf_u64(q,816)<=0 ? dpc_q_fail(q) :
  let w=buf_u64(q,816),len=dpc_candidate(q,parent) in len<=0 ? dpc_q_fail(q) :
  let z=buf_copy(w+7168,w+5120,len)+buf_set_byte(w+7168,len,0)+buf_set_u64(q,856,len)+buf_set_u64(q,872,0) in
  iterate(dpc_import_byte_step,n+1,0,q+(z&0),b,n)&0;

/// Read and resolve one already-canonical imported module, including empty sources.
effect(mmap,fs_ro,openat,read,close,fstat,readlink) fn dpc_bfs_step(acc:int,i:int,q:int)->int =
  let head=buf_u64(q,64),tail=buf_u64(q,72),paths=buf_u64(q,8),cfg=q+1024 in
  head>=tail ? acc :
  let p=paths+head*512,z=buf_set_u64(q,64,head+1),n=dpc_read_exact(p+(z&0),1048576,cfg) in
  n<0 ? acc+(dpc_q_fail(q)&0) : n==0 ? acc :
  acc+(dpc_import_scan(q,buf_u64(cfg,8),n,p)&0);
/// Emit one exact canonical physical path without atlas inference.
effect(mmap) fn dpc_emit_step(pos:int,i:int,q:int,out:int)->int =
  let path=buf_u64(q,8)+i*512,n=buf_u64(buf_u64(q,16),i*8) in
  let z=buf_set_byte(out,pos,45)+buf_set_byte(out,pos+1,45)+buf_set_byte(out,pos+2,100)+
    buf_set_byte(out,pos+3,101)+buf_set_byte(out,pos+4,112)+buf_set_byte(out,pos+5,32) in
  pos+7+n+((buf_copy(out+pos+6+(z&0),path,n)+buf_set_byte(out,pos+6+n,10))&0);
/// Emit deterministic explicit closure or fail closed with no partial stdout.
effect(mmap,write) fn dpc_result(q:int,out:int)->int =
  let failed=buf_u64(q,56),count=buf_u64(q,72) in
  failed>0 ? (let z=buf_set_u64(out,0,4998802369834603335)+buf_set_u64(out,8,6869195884988223576)+buf_set_u64(out,16,6864983733419592771)+buf_set_u64(out,24,8245656749341229382)+buf_set_u64(out,32,4423772293284459365) in let end=dr_wr_dec(out+(z&0),40,failed) in let lf=buf_set_byte(out,end,10) in 1+(sys_write(2,out+(lf&0),end+1)&0)) :
  let z=buf_set_u64(out,0,4998802369834603335)+buf_set_u64(out,8,6869195884988223576)+buf_set_u64(out,16,2325355309030132803)+buf_set_u64(out,24,263929750884) in let end=dr_wr_dec(out+(z&0),29,count),lf=buf_set_byte(out,end,10) in
  let size=iterate(dpc_emit_step,count,end+1+(lf&0),q,out) in sys_write(1,out,size)==size ? 0 : 201;

/// Linux-only read-only explicit closure pilot entry, independent of public resolver main.
effect(mmap,fs_ro,openat,read,close,fstat,readlink,write,exit_group) fn closure_main()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let q=sys_mmap_rw(2048),paths=sys_mmap_rw(32768),lens=sys_mmap_rw(512),out=sys_mmap_rw(65536),cfg=sys_mmap_rw(4096) in
  q<=0 || paths<=0 || lens<=0 || out<=0 || cfg<=0 ? sys_exit(201) :
  let path=cli_argv_ptr(1),z=buf_set_u64(q,8,paths)+buf_set_u64(q,16,lens) in
  dpc_q_init(q+(z&0),path)!=1 ? sys_exit(dpc_result(q+(dpc_q_fail(q)&0),out)) :
  let n=dpc_read_exact(path,1048576,cfg) in
  n<0 ? sys_exit(dpc_result(q+(dpc_q_fail(q)&0),out)) :
  let scan=n==0 ? 0 : dpc_import_scan(q,buf_u64(cfg,8),n,path) in
  let run=iterate(dpc_bfs_step,64,0,q+(scan&0)) in sys_exit(dpc_result(q+(run&0),out));
