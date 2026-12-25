fn mf_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn mf_max(a:int,b:int) -> int = a>=b?a:b;

fn mf_check_gain(mr:int,cmr:int,ur:int,cur:int) -> int =
 mf_max(ur,cur)>9500?3:
 mf_max(mr,cmr)>=10000?3:0;

fn mf_check_guid(hg:int,meas:int,nom:int,n:int) -> int =
 hg==0?0:
 meas!=n?6:
 nom<=0?6:
 nom>6?6:
 meas>nom?6:0;

fn mf_receipt(g:ints) -> int =
 let samp=mf_g(g,1),rep=mf_g(g,2),n=mf_g(g,3),sel_eq=mf_g(g,4),outc=mf_g(g,5),
     lps=mf_g(g,6),mps=mf_g(g,7),ups=mf_g(g,8),
     mr=mf_g(g,9),cmr=mf_g(g,10),ur=mf_g(g,11),cur=mf_g(g,12),
     w=mf_g(g,13),itp=mf_g(g,14),hg=mf_g(g,15) in
 samp!=512?1:
 rep!=9?1:
 n<2?1:
 n>6?1:
 outc==0?sel_eq!=1?2:lps>mps?4:mps>ups?4:w!=32?w!=64?5:itp!=0?5:0:0:
 outc==1?sel_eq!=0?2:
   mf_check_gain(mr,cmr,ur,cur)!=0?3:
   lps>mps?4:mps>ups?4:
   w!=32?w!=64?5:itp!=0?5:0:0:
 2;

fn mf_elig(r:int,u:int,cr:int,cu:int) -> int =
 mf_max(u,cu)>9500?0:
 mf_max(r,cr)>=10000?0:1;

fn mf_select(g:ints) -> int =
 let ra=mf_g(g,1),ua=mf_g(g,2),cra=mf_g(g,3),cua=mf_g(g,4),
     rb=mf_g(g,5),ub=mf_g(g,6),crb=mf_g(g,7),cub=mf_g(g,8),
     ea=mf_elig(ra,ua,cra,cua),eb=mf_elig(rb,ub,crb,cub),
     ma=mf_max(ra,cra),mb=mf_max(rb,crb),
     mua=mf_max(ua,cua),mub=mf_max(ub,cub) in
 ea==0?eb==0?0:2:
 eb==0?1:
 ma<mb?1:
 mb<ma?2:
 mua<=mub?1:2;

fn mf_is_pow2_hi(x:int) -> int =
 x==256?1:x==512?1:x==1024?1:x==2048?1:x==4096?1:x==8192?1:x==16384?1:x==32768?1:x==65536?1:x==131072?1:x==262144?1:x==524288?1:x==1048576?1:x==2097152?1:x==4194304?1:x==8388608?1:x==16777216?1:x==33554432?1:x==67108864?1:x==134217728?1:x==268435456?1:x==536870912?1:x==1073741824?1:0;

fn mf_is_pow2(x:int) -> int =
 x==2?1:x==4?1:x==8?1:x==16?1:x==32?1:x==64?1:x==128?1:mf_is_pow2_hi(x);

fn mf_coeff_class(g:ints) -> int =
 let v=mf_g(g,1),x=v<0?0-v:v in
 x==0?0:
 x==1?1:
 mf_is_pow2(x)==1?2:
 x==3?3:x==5?3:x==9?3:
 x<=127?4:5;

fn mf_recipe(g:ints) -> int =
 let w=mf_g(g,1),itp=mf_g(g,2),jlen=mf_g(g,3),lreg=mf_g(g,4),lv=mf_g(g,5),ob=mf_g(g,6),gd=mf_g(g,7) in
 w!=32?w!=64?30:itp!=0?30:jlen>4096?31:lreg<-1?32:lreg>63?32:lv<1?33:lv>512?33:ob<0?34:ob>6?34:gd<0?35:gd>512?35:0:
 itp!=0?itp!=1?30:jlen>4096?31:lreg<-1?32:lreg>63?32:lv<1?33:lv>512?33:ob<0?34:ob>6?34:gd<0?35:gd>512?35:0:
 jlen>4096?31:lreg<-1?32:lreg>63?32:lv<1?33:lv>512?33:ob<0?34:ob>6?34:gd<0?35:gd>512?35:0;

fn gs_machine_feedback_core(g:ints) -> int =
 let op=mf_g(g,0) in
 ints_len(g)!=16?99:
 op==0?mf_receipt(g):
 op==1?mf_select(g):
 op==2?mf_coeff_class(g):
 op==3?mf_recipe(g):
 98;
