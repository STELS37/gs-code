import "selfhost-pure-gs/src-clusters/driver-core-cli/gs_driver_core_cli.gs"

// TEST ONLY: direct passive observation of exact authored driver bundler.
// This is private path-table and map state; no consumed raw member hash or
// actual graph edge receipt exists. No production compile or editor mutation.

/// Write one bounded decimal scalar from caller-owned scratch.
effect(mmap,write) fn ip_num(t:int,n:int)->int =
  let z=gdcc18_sbuf_u64(t,0,n,t+64) in sys_write(1,t,z);
/// Emit exact driver module registration identity and emitted marker.
effect(mmap,write) fn ip_module(acc:int,i:int,m:int,t:int)->int =
  let p=m+6320128+i*512,fl=rd_u64_le(m+6352896,i*8) in
  let a=sys_write(1,"MODULE\t",7) in let b=ip_num(t+(a&0),i) in
  let c=sys_write(1,"\t",1) in let d=sys_write(1,p+(c&0),cstr_len(p)) in
  let e=sys_write(1,"\t",1) in let f=ip_num(t+(e&0),fl) in
  let g=sys_write(1,"\n",1) in acc+((a+b+c+d+e+f+g)&0);
/// Emit exact half-open private source-map row, no inferred edge.
effect(mmap,write) fn ip_map(acc:int,i:int,m:int,t:int)->int =
  let p=sm_rows(m)+16*i,span=rd_u64_le(p,0),org=rd_u64_le(p,8) in
  let a=sys_write(1,"MAP\t",4) in let b=ip_num(t+(a&0),span&4294967295) in
  let c=sys_write(1,"\t",1) in let d=ip_num(t+(c&0),span>>32) in
  let e=sys_write(1,"\t",1) in let f=ip_num(t+(e&0),org&255) in
  let g=sys_write(1,"\t",1) in let h=ip_num(t+(g&0),(org>>8)&65535) in
  let j=sys_write(1,"\t",1) in let k=ip_num(t+(j&0),org>>24) in
  let l=sys_write(1,"\n",1) in acc+((a+b+c+d+e+f+g+h+j+k+l)&0);
/// Observe exact current private bundler source table and merged bytes only.
effect(mmap,openat,read,write,close,fstat,getpid,readlink,unlinkat,exit_group) fn inventory_probe()->int =
  let argc=cli_argc(),m=sys_mmap_rw(16777216),t=sys_mmap_rw(4096) in
  argc<2 || m<=0 || t<=0 ? sys_exit(201) :
  bnd_prepare(m,cli_argv_ptr(1),2,argc)!=1 ? sys_exit(20) :
  let meta=sm_meta(m),n=rd_u64_le(m+6320000,0),root=rd_u64_le(meta,32),
    initial=rd_u64_le(meta,40),floor=rd_u64_le(meta,48),extent=rd_u64_le(meta,0),rows=rd_u64_le(meta,8) in
  let bp=m+6353408,size=read_file_only(m,bp),del=sys_unlinkat(-100,bp+(size&0),0) in
  n<1 || n>64 || root<0 || root>=n || initial<1 || initial>n || floor<0 || floor>=extent ||
    size!=extent || del!=0 || rows<0 || rows>250000 ? sys_exit(21) :
  let a=sys_write(1,"META\t",5) in let b=ip_num(t+(a&0),n) in
  let c=sys_write(1,"\t",1) in let d=ip_num(t+(c&0),root) in
  let e=sys_write(1,"\t",1) in let f=ip_num(t+(e&0),initial) in
  let g=sys_write(1,"\t",1) in let h=ip_num(t+(g&0),floor) in
  let j=sys_write(1,"\t",1) in let k=ip_num(t+(j&0),extent) in
  let l=sys_write(1,"\t",1) in let u=ip_num(t+(l&0),rows) in
  let v=sys_write(1,"\n",1) in
  let mods=iterate(ip_module,n,0,m,t+((a+b+c+d+e+f+g+h+j+k+l+u+v)&0)) in
  let maps=iterate(ip_map,rows,0,m,t+(mods&0)) in
  let mark=sys_write(1,"BUNDLE\n",7) in let written=sys_write(1,gdcc18_o_fbuf(m)+((maps+mark)&0),size) in
  sys_exit(written==size ? 0 : 22);
