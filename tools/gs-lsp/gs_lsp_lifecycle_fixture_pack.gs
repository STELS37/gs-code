import "tools/gs-lsp/gs_lsp_root_fixture_pack.gs"

// Reuse exact native 25-column/93-row fixture packing contract; only first
// owner capacity differs for bounded local request lifecycle raw receipts.

/// Pack the independent lifecycle TSV into an enlarged first-owner region ABI.
effect(openat,read,close,mmap,write,exit_group) fn lifecycle_pack()->int =
  cli_argc()!=2 ? sys_exit(201) :
  let inbuf=sys_mmap_rw(131073),tmp=sys_mmap_rw(4096),rs=sys_mmap_rw(4096),out=sys_mmap_rw(4844312) in
  inbuf<=0 || tmp<=0 || rs<=0 || out<=0 ? sys_exit(201) :
  let n=lrpck_read(cli_argv_ptr(1),inbuf,rs) in n<0 ? sys_exit(201) :
  let corpus=out+16+1080000*4 in let z=buf_set_u64(tmp,2288,1) in
  let end=iterate(lrpck_rows_step,128,0+(z&0),inbuf,n,tmp,corpus) in
  buf_u64(tmp,2304)!=0 ? sys_exit(20+(buf_u64(tmp,2304)%100)) :
  end<n || buf_u64(tmp,2296)!=93 ? sys_exit(11) :
  let words=buf_u64(tmp,2288),a=buf_set_u64(out,0,1080000)+buf_set_u64(out,8,words)+lrpck_word(corpus,0,93) in
  let size=16+1080000*4+words*4 in
  let done=iterate(lrpck_write_step,8192,0+(a&0),out,size) in sys_exit(done==size ? 0 : 201);
