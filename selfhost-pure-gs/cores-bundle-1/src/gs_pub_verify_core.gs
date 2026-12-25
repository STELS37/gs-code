fn pv_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn pv_check_ident(g:ints) -> int =
 pv_g(g,1)!=1179403647?2:
 pv_g(g,2)!=65794?2:0;

fn pv_check_ehdr(g:ints) -> int =
 pv_g(g,3)!=2?3:
 pv_g(g,4)!=62?3:
 pv_g(g,5)!=1?3:
 pv_g(g,6)!=4194480?3:
 pv_g(g,7)!=64?3:
 pv_g(g,8)!=2?3:0;

fn pv_check_phdr(g:ints) -> int =
 let sz=pv_g(g,0) in
 pv_g(g,9)!=5?4:
 pv_g(g,10)!=sz?4:
 pv_g(g,11)!=sz?4:
 pv_g(g,12)!=1685382481?4:
 pv_g(g,13)!=6?4:0;

fn pv_check_boundary(g:ints) -> int =
 let sz=pv_g(g,0),cnt=pv_g(g,15),boff=pv_g(g,16) in
 pv_g(g,14)!=184?5:
 pv_g(g,17)!=1?5:
 cnt!=82?6:
 boff!=281+cnt*8?6:
 boff>=sz?6:
 pv_g(g,18)!=1?6:
 pv_g(g,19)!=1?6:0;

fn gs_pub_verify_core(g:ints) -> int =
 let ci=pv_check_ident(g),ce=pv_check_ehdr(g),cp=pv_check_phdr(g) in
 ints_len(g)!=20?1:
 pv_g(g,0)<=176?1:
 ci!=0?ci:
 ce!=0?ce:
 cp!=0?cp:
 pv_check_boundary(g);
