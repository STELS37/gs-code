fn fv_g(g:ints,i:int) -> int = ints_get(g,i,0);

fn fv_check_ident(g:ints) -> int =
 fv_g(g,1)!=1179403647?2:
 fv_g(g,2)!=65794?2:0;

fn fv_check_ehdr(g:ints) -> int =
 fv_g(g,3)!=2?3:
 fv_g(g,4)!=62?3:
 fv_g(g,5)!=1?3:
 fv_g(g,6)!=4194480?3:
 fv_g(g,7)!=64?3:
 fv_g(g,8)!=2?3:0;

fn fv_check_phdr(g:ints) -> int =
 let sz=fv_g(g,0) in
 fv_g(g,9)!=5?4:
 fv_g(g,10)!=sz?4:
 fv_g(g,11)!=1685382481?4:
 fv_g(g,12)!=6?4:0;

fn fv_check_sec(sec:int,bpf:int,boff:int) -> int =
 sec==0?bpf!=0?6:boff!=176?6:0:
 sec!=1?6:
 bpf<=0?6:
 bpf>256?6:
 boff!=281+bpf*8?6:0;

fn fv_check_cmd_sec(mode:int,sec:int,bpf:int,boff:int) -> int =
 mode==6?sec==1?6:fv_check_sec(sec,bpf,boff):
 fv_check_sec(sec,bpf,boff);

fn fv_check_mode_sec(g:ints) -> int =
 let mode=fv_g(g,13),iso=fv_g(g,14),sec=fv_g(g,15),bpf=fv_g(g,16),boff=fv_g(g,17) in
 mode<0?5:
 mode>6?5:
 iso==1?sec==0?6:fv_check_cmd_sec(mode,sec,bpf,boff):
 fv_check_cmd_sec(mode,sec,bpf,boff);

fn fv_check_layout_cmd(g:ints) -> int =
 let sz=fv_g(g,0),mode=fv_g(g,13),boff=fv_g(g,17),koff=fv_g(g,18),klen=fv_g(g,19),tlen=fv_g(g,20),ga=fv_g(g,21),de=fv_g(g,22),cf=fv_g(g,23),toff=koff+klen in
 koff<boff?7:
 klen<=0?7:
 tlen<=0?7:
 ga!=toff?7:
 toff+tlen>sz?7:
 mode==6?cf!=524288?8:de!=sz?8:0:
 toff+tlen!=sz?8:0;

fn gs_frontend_verify_core(g:ints) -> int =
 let ci=fv_check_ident(g),ce=fv_check_ehdr(g),cp=fv_check_phdr(g),cm=fv_check_mode_sec(g) in
 ints_len(g)!=24?1:
 fv_g(g,0)<=176?1:
 ci!=0?ci:
 ce!=0?ce:
 cp!=0?cp:
 cm!=0?cm:
 fv_check_layout_cmd(g);
