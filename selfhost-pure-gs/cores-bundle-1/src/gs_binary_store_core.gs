fn bs_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn bs_check_range_out(st:int,ln:int,pt:int,es:int,el:int,ep:int) -> int =
 st!=es?3:ln!=el?3:pt!=ep?3:0;

fn bs_range_suffix(sz:int,a:int,es:int,el:int,ep:int) -> int =
 a<=0?2:
 a>=sz?bs_check_range_out(0,sz,1,es,el,ep):
 bs_check_range_out(sz-a,a,1,es,el,ep);

fn bs_range_closed(sz:int,a:int,b:int,es:int,el:int,ep:int) -> int =
 a<0?2:a>=sz?2:b<a?2:
 b>=sz?bs_check_range_out(a,sz-a,1,es,el,ep):
 bs_check_range_out(a,b-a+1,1,es,el,ep);

fn bs_range(g:ints) -> int =
 let sz=bs_g(g,1),k=bs_g(g,2),a=bs_g(g,3),b=bs_g(g,4),es=bs_g(g,5),el=bs_g(g,6),ep=bs_g(g,7) in
 sz<0?1:
 k==0?bs_check_range_out(0,sz,0,es,el,ep):
 sz==0?2:
 k==1?bs_range_suffix(sz,a,es,el,ep):
 k==2?a<0?2:a>=sz?2:bs_check_range_out(a,sz-a,1,es,el,ep):
 k==3?bs_range_closed(sz,a,b,es,el,ep):
 1;

fn bs_phys_ok(sz:int,ps:int,blks:int) -> int =
 sz==0?blks!=0?0:ps!=120?0:1:
 blks<=0?0:
 sz<=(blks-1)*65536?0:
 sz>blks*65536?0:
 ps!=120+sz+blks*16?0:1;

fn bs_rec_len(sz:int,idx:int) -> int =
 let rem=sz-idx*65536 in
 rem<=0?0:rem>65536?65536:rem;

fn bs_hdr(g:ints) -> int =
 let mlo=bs_g(g,1),mhi=bs_g(g,2),bb=bs_g(g,3),rsv=bs_g(g,4),sz=bs_g(g,5),ps=bs_g(g,6),mac=bs_g(g,7),hk=bs_g(g,8),idx=bs_g(g,9),rl=bs_g(g,10),ro=bs_g(g,11),blks=bs_g(g,12) in
 ps<120?10:
 mlo!=1161974599?11:
 mhi!=825246542?11:
 bb!=65536?11:
 rsv!=0?11:
 mac!=1?12:
 sz<0?13:
 hk!=1?13:
 bs_phys_ok(sz,ps,blks)!=1?13:
 idx<0?14:
 sz==0?idx!=0?14:rl!=0?14:ro!=120?14:0:
 bs_rec_len(sz,idx)!=rl?14:
 rl<=0?14:
 ro!=120+idx*65552?14:0;

fn bs_profile(g:ints) -> int =
 let hk=bs_g(g,1),kl=bs_g(g,2),hp=bs_g(g,3),so=bs_g(g,4),em=bs_g(g,5),km=bs_g(g,6),leg=bs_g(g,7) in
 hk==1?kl!=32?20:hp==0?leg==1?21:0:so!=1?22:em!=1?22:km!=1?22:0:
 hp==0?0:so!=1?22:em!=1?22:km!=1?22:0;

fn bs_acquire(g:ints) -> int =
 let er=bs_g(g,1),ow=bs_g(g,2),sz=bs_g(g,3),st=bs_g(g,4),ln=bs_g(g,5),cf=bs_g(g,6),rb=bs_g(g,7) in
 er==1?30:
 ow!=1?31:
 sz<0?32:
 st<0?32:
 ln<0?32:
 st>sz?32:
 ln>sz-st?32:
 cf==1?rb<16?33:34:0;

fn gs_binary_store_core(g:ints) -> int =
 let op=bs_g(g,0) in
 ints_len(g)!=16?99:
 op==0?bs_range(g):
 op==1?bs_hdr(g):
 op==2?bs_profile(g):
 op==3?bs_acquire(g):
 98;
