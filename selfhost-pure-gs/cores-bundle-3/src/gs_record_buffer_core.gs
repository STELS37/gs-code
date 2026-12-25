fn rb_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn rb_sub(v:int,p:int) -> int = v>=p?v-p:v;

fn rb_mod8(v:int) -> int =
  let a=rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(v,1073741824),536870912),268435456),134217728),67108864),33554432) in
  let b=rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(a,16777216),8388608),4194304),2097152),1048576),524288) in
  let c=rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(b,262144),131072),65536),32768),16384),8192) in
  let d=rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(rb_sub(c,4096),2048),1024),512),256),128) in
  rb_sub(rb_sub(rb_sub(rb_sub(d,64),32),16),8);

fn rb_unaligned(v:int,b:int) -> int =
  b==1?0:
  let r8=rb_mod8(v) in
  let r4=rb_sub(r8,4) in
  let r2=rb_sub(r4,2) in
  b==8?(r8!=0?1:0):
  b==4?(r4!=0?1:0):
  (r2!=0?1:0);

fn rb_valid_bytes(b:int) -> int =
  b==1?1:b==2?1:b==4?1:b==8?1:0;

fn rb_field_layout_ok(base:int,stride:int,offset:int,bytes:int) -> int =
  rb_valid_bytes(bytes)!=1?101:
  base<0?101:
  stride<0?101:
  offset<0?101:
  stride<bytes?101:
  offset+bytes>stride?101:
  rb_unaligned(base,bytes)!=0?101:
  rb_unaligned(stride,bytes)!=0?101:
  rb_unaligned(offset,bytes)!=0?101:0;

fn rb_slot_overlap(off1:int,end1:int,off2:int,end2:int) -> int =
  off1>=end2?0:
  off2>=end1?0:102;

fn rb_group_check(b1:int,s1:int,b2:int,s2:int) -> int =
  b1<0?103:
  s1<=0?103:
  b2<0?103:
  s2<=0?103:
  b1+s1>b2?103:
  b2+s2;

fn rb_domain_bucket(lo:int,hi:int) -> int =
  lo>hi?201:
  (lo>=0 && hi<=255)?0:
  (lo>=0-128 && hi<=127)?1:
  (lo>=0 && hi<=65535)?2:
  (lo>=0-32768 && hi<=32767)?3:
  (lo>=0 && hi<=2147483647)?4:
  5;

fn rb_record_limit(rec_bytes:int,requested:int) -> int =
  rec_bytes<=0?301:
  requested<=0?302:
  requested>4294967295?302:
  requested*rec_bytes>4294967296?302:
  requested;

fn rb_addr_slack(max_rec:int,extent:int,base:int,stride:int,offset:int,bytes:int) -> int =
  max_rec<=0?401:
  extent<=0?401:
  stride<0?401:
  base<0?401:
  offset<0?401:
  bytes<=0?401:
  let total=max_rec*extent in
  let end_pos=base+(max_rec-1)*stride+offset+bytes in
  let slack=total-end_pos in
  slack<0?401:
  end_pos>4294967296?401:
  slack;

fn gs_record_buffer_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=rb_g(g,0) in
  op==0?rb_field_layout_ok(rb_g(g,1),rb_g(g,2),rb_g(g,3),rb_g(g,4)):
  op==1?rb_slot_overlap(rb_g(g,1),rb_g(g,2),rb_g(g,3),rb_g(g,4)):
  op==2?rb_group_check(rb_g(g,1),rb_g(g,2),rb_g(g,3),rb_g(g,4)):
  op==3?rb_domain_bucket(rb_g(g,1),rb_g(g,2)):
  op==4?rb_record_limit(rb_g(g,1),rb_g(g,2)):
  op==5?rb_addr_slack(rb_g(g,1),rb_g(g,2),rb_g(g,3),rb_g(g,4),rb_g(g,5),rb_g(g,6)):
  999;
