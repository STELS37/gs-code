fn nt_g(g:ints,i:int) -> int = ints_get(g,i,0);
fn nt_max(a:int,b:int) -> int = a>=b?a:b;

fn nt_sub_m(a:int,m:int) -> int = a>=m?a-m:a;

fn nt_mod_pos(a:int,b:int) -> int =
  let r0=nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(a,b*16384),b*8192),b*4096),b*2048),b*1024) in
  let r1=nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(r0,b*512),b*256),b*128),b*64),b*32) in
  nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(nt_sub_m(r1,b*16),b*8),b*4),b*2),b);

fn nt_divisible(a:int,b:int) -> int =
  a<0?0:b<=0?0:
  nt_mod_pos(a,b)==0?1:0;

fn nt_broadcast_dim(x:int,y:int) -> int =
  x<=0?0-1:y<=0?0-1:
  x==y?x:
  x==1?y:
  y==1?x:
  0-1;

fn nt_storage_bytes(d0:int,d1:int,d2:int,d3:int) -> int =
  d0<=0?0-1:d1<=0?0-1:d2<=0?0-1:d3<=0?0-1:
  d0*d1*d2*d3*4;

fn nt_matmul_shape(m:int,k1:int,k2:int,n:int,fld:int) -> int =
  let ok=(m>0?(k1>0?(k2>0?(n>0?(k1==k2?1:0):0):0):0):0) in
  fld==0?ok:
  ok==0?0-1:
  fld==1?m*n:
  fld==2?m*n*4:
  fld==3?2*m*k1*n:
  0-1;

fn nt_matmul_rows_ok(r1:int,w1:int,r2:int,w2:int) -> int =
  r1<=0?0-1:w1<=0?0-1:r2<=0?0-1:w2<=0?0-1:
  w1!=w2?0-1:
  r1*r2;

fn nt_gather_ok(tr:int,tc:int,idx:int,is_cols:int) -> int =
  tr<=0?0-1:tc<=0?0-1:idx<=0?0-1:
  let axis=is_cols!=0?tc:tr in
  let outw=is_cols!=0?tr:tc in
  axis>16777216?0-1:
  idx*outw;

fn nt_rotary_ok(x0:int,x1:int,c0:int,c1:int) -> int =
  x0<=0?0-1:x1<=0?0-1:c0<=0?0-1:c1<=0?0-1:
  x0!=c0?0-1:
  nt_divisible(x1,c1+c1)!=1?0-1:
  x1;

fn nt_rmsnorm_mode(last:int,width:int,is_heads:int) -> int =
  last<=0?0-1:width<=0?0-1:
  width==last?1:
  is_heads!=0?(nt_divisible(last,width)==1?2:0-1):
  0-1;

fn nt_bcast_off_2d(i:int,j:int,rows:int,cols:int,rr:int,rc:int) -> int =
  rows<=0?0-1:cols<=0?0-1:rr<=0?0-1:rc<=0?0-1:
  i<0?0-1:j<0?0-1:i>=rr?0-1:j>=rc?0-1:
  let rok=(rows==1?1:rows==rr?1:0) in
  let cok=(cols==1?1:cols==rc?1:0) in
  rok==0?0-1:cok==0?0-1:
  (rows==1?0:i)*cols+(cols==1?0:j);

fn gs_tensor_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=nt_g(g,0) in
  op==0?nt_broadcast_dim(nt_g(g,1),nt_g(g,2)):
  op==1?nt_storage_bytes(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4)):
  op==2?nt_matmul_shape(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4),nt_g(g,5)):
  op==3?nt_matmul_rows_ok(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4)):
  op==4?nt_gather_ok(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4)):
  op==5?nt_rotary_ok(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4)):
  op==6?nt_rmsnorm_mode(nt_g(g,1),nt_g(g,2),nt_g(g,3)):
  op==7?nt_bcast_off_2d(nt_g(g,1),nt_g(g,2),nt_g(g,3),nt_g(g,4),nt_g(g,5),nt_g(g,6)):
  0-2;
