fn vm_g(g:ints,i:int) -> int = ints_get(g,i,0);
fn vm_min(a:int,b:int) -> int = a<=b?a:b;
fn vm_max(a:int,b:int) -> int = a>=b?a:b;
fn vm_in(lo:int,hi:int,rlo:int,rhi:int) -> int =
  lo>=rlo?(hi<=rhi?1:0):0;

fn vm_count_ok(c:int) -> int =
  c>=8?(c<=4294967295?1:0):0;

fn vm_work_ok(work:int,nodes:int) -> int =
  work<0?0:nodes<0?0:
  work<=32768?(nodes<256?1:0):0;

fn vm_range_add(a0:int,a1:int,b0:int,b1:int,hi:int) -> int =
  hi!=0?a1+b1:a0+b0;

fn vm_range_sub(a0:int,a1:int,b0:int,b1:int,hi:int) -> int =
  hi!=0?a1-b0:a0-b1;

fn vm_range_mul(a0:int,a1:int,b0:int,b1:int,hi:int) -> int =
  let p0=a0*b0 in
  let p1=a0*b1 in
  let p2=a1*b0 in
  let p3=a1*b1 in
  hi!=0?vm_max(vm_max(p0,p1),vm_max(p2,p3)):
        vm_min(vm_min(p0,p1),vm_min(p2,p3));

fn vm_range_if(a0:int,a1:int,b0:int,b1:int,hi:int) -> int =
  hi!=0?vm_max(a1,b1):vm_min(a0,b0);

fn vm_cmp_mode(a0:int,a1:int,b0:int,b1:int,op:int) -> int =
  op<0?0-1:op>5?0-1:
  let s_ok=(vm_in(a0,a1,0-2147483648,2147483647)!=0?(vm_in(b0,b1,0-2147483648,2147483647)!=0?1:0):0) in
  let u_ok=(vm_in(a0,a1,0,4294967295)!=0?(vm_in(b0,b1,0,4294967295)!=0?1:0):0) in
  s_ok!=0?1:
  u_ok==0?0:
  (op==0?3:op==1?3:2);

fn vm_cmp_lower(op:int,fld:int) -> int =
  op<0?0-1:op>5?0-1:
  fld==0?(op==0?0:op==1?0:1):
  fld==1?(op==1?1:op==3?1:op==5?1:0):
  fld==2?(op==2?1:op==5?1:0):
  0-1;

fn gs_record_vm_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=vm_g(g,0) in
  op==0?vm_count_ok(vm_g(g,1)):
  op==1?vm_work_ok(vm_g(g,1),vm_g(g,2)):
  op==2?vm_range_add(vm_g(g,1),vm_g(g,2),vm_g(g,3),vm_g(g,4),vm_g(g,5)):
  op==3?vm_range_sub(vm_g(g,1),vm_g(g,2),vm_g(g,3),vm_g(g,4),vm_g(g,5)):
  op==4?vm_range_mul(vm_g(g,1),vm_g(g,2),vm_g(g,3),vm_g(g,4),vm_g(g,5)):
  op==5?vm_range_if(vm_g(g,1),vm_g(g,2),vm_g(g,3),vm_g(g,4),vm_g(g,5)):
  op==6?vm_cmp_mode(vm_g(g,1),vm_g(g,2),vm_g(g,3),vm_g(g,4),vm_g(g,5)):
  op==7?vm_cmp_lower(vm_g(g,1),vm_g(g,2)):
  0-2;
