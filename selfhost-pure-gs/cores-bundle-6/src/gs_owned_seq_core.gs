fn os_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn os_scalar_domain(lo:int,hi:int) -> int =
  lo>hi?0-1:
  (lo>=0?(hi<=255?0:0-1):0-1)>=0?0:
  (lo>=0-128?(hi<=127?1:0-1):0-1)>=0?1:
  (lo>=0?(hi<=65535?2:0-1):0-1)>=0?2:
  (lo>=0-32768?(hi<=32767?3:0-1):0-1)>=0?3:
  (lo>=0?(hi<=2147483647?4:0-1):0-1)>=0?4:
  (lo>=0-2147483648?(hi<=2147483647?5:0-1):0-1)>=0?5:
  (lo>=0?(hi<=4294967295?6:0-1):0-1)>=0?6:
  (lo>=0?(hi<=9007199254740991?7:0-1):0-1)>=0?7:
  (lo>=0-9007199254740991?(hi<=9007199254740991?8:0-1):0-1)>=0?8:
  0-1;

fn os_work_worthwhile(iter:int,copies:int) -> int =
  iter>=2048?1:
  (copies>=131072?(iter>=64?1:0):0);

fn os_work_copies(n:int,len:int,simple:int) -> int =
  n<=0?0:len<0?0:simple!=0?0:n*len;

fn os_seq_format(lo:int,hi:int) -> int =
  lo>hi?0-1:
  (lo>=0-2147483648?(hi<=2147483647?0:0-1):0-1)>=0?0:
  (lo>=0?(hi<=4294967295?1:0-1):0-1)>=0?1:
  (lo>=0-9007199254740991?(hi<=9007199254740991?2:0-1):0-1)>=0?2:
  0-1;

fn os_format_bytes(fmt:int,len:int) -> int =
  len<0?0-1:
  fmt==0?len*4:
  fmt==1?len*4:
  fmt==2?len*8:
  0-1;

fn os_region_admit(is_total:int,one_arr:int,valid_t:int,cut_ok:int,has_loops:int,has_req:int) -> int =
  is_total==0?0:
  one_arr==0?0:
  valid_t==0?0:
  cut_ok==0?0:
  has_loops==0?0:
  has_req!=0?0:1;

fn os_region_budget_ok(iter:int,copies:int,insp:int,max_insp:int) -> int =
  insp>=max_insp?0:
  os_work_worthwhile(iter,copies);

fn os_work_decision(n:int,len:int,simple:int,base_it:int,base_cp:int) -> int =
  let it=n>0?base_it+n:base_it in
  let cp=base_cp+os_work_copies(n,len,simple) in
  os_work_worthwhile(it,cp);

fn gs_owned_seq_core(g:ints) -> int =
  ints_len(g)!=16?999:
  let op=os_g(g,0) in
  op==0?os_scalar_domain(os_g(g,1),os_g(g,2)):
  op==1?os_work_worthwhile(os_g(g,1),os_g(g,2)):
  op==2?os_work_copies(os_g(g,1),os_g(g,2),os_g(g,3)):
  op==3?os_seq_format(os_g(g,1),os_g(g,2)):
  op==4?os_format_bytes(os_g(g,1),os_g(g,2)):
  op==5?os_region_admit(os_g(g,1),os_g(g,2),os_g(g,3),os_g(g,4),os_g(g,5),os_g(g,6)):
  op==6?os_region_budget_ok(os_g(g,1),os_g(g,2),os_g(g,3),os_g(g,4)):
  op==7?os_work_decision(os_g(g,1),os_g(g,2),os_g(g,3),os_g(g,4),os_g(g,5)):
  0-2;
