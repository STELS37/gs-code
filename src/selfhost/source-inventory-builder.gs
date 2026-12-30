// Native GS source-to-inventory compiler (raw ASCII bytes -> 61423 inventory).
// Self-contained Stage 1 frontend enabling full 5-stage self-reproduction with zero Stage-0 seed.
// S1 cap codes (s[0] != 1, fail-closed): -101 E_S1_CAP_EXCEEDED:row_effect_cap(nr>=8192), -102 E_S1_CAP_EXCEEDED:inventory_out_buf(oc>375000), -103 E_S1_CAP_EXCEEDED:ir_row_cap(tr>33600), -104 E_S1_CAP_EXCEEDED:literal_pool_cap(pl>131072), -105 E_S1_CAP_EXCEEDED:oc_plus_pl_buf(oc+pl>380000).
/// Computes inventory-builder get.
fn ib_g(s:ints,i:int) -> int = ints_get(s,i,-1);
/// Updates state for inventory-builder mark error status.
fn ib_fail(s:ints) -> ints = ints_set(s,0,0);
/// Computes inventory-builder region-1 offset.
fn ib_d1(s:ints,o:int) -> int = ints_len(s)==4194304 ? o+1550000 : ints_len(s)==2097152 ? o+524288 : o;
/// Computes inventory-builder function capacity.
fn ib_fcap(s:ints) -> int = ints_len(s)==4194304 ? 8192 : ints_len(s)==2097152 ? 2048 : 1024;
/// Computes inventory-builder function slot base.
fn ib_fb(s:ints,fi:int) -> int = (ints_len(s)==4194304&&fi>=4096) ? 1600000+48*(fi-4096) : (ints_len(s)==4194304&&fi>=1024) ? 3530000+48*(fi-1024) : (ints_len(s)==2097152&&fi>=1024) ? 850000+48*(fi-1024) : ib_d1(s,380000)+48*fi;
/// Computes inventory-builder q.
fn ib_q(s:ints,qc:int) -> int = (ints_len(s)==4194304&&qc>=4096) ? 1797000+(qc-4096) : (ints_len(s)==4194304&&qc>=1024) ? 3680000+(qc-1024) : (ints_len(s)==2097152&&qc>=1024) ? 1878000+(qc-1024) : ib_d1(s,430000)+qc;
/// Computes inventory-builder fe.
fn ib_fe(s:ints,fi:int) -> int = (ints_len(s)==4194304&&fi>=4096) ? 1802000+(fi-4096) : (ints_len(s)==4194304&&fi>=1024) ? 3685000+(fi-1024) : (ints_len(s)==2097152&&fi>=1024) ? 1879024+(fi-1024) : ib_d1(s,472256)+fi;
/// Computes inventory-builder lp.
fn ib_lp(s:ints) -> int = ints_len(s)==4194304 ? 3740000 : ints_len(s)==2097152 ? 1881000 : 917504;
/// Computes inventory-builder region-2 offset.
fn ib_d2(s:ints,o:int) -> int = ints_len(s)==4194304 ? o+1650000 : ints_len(s)==2097152 ? o+560000 : o;
/// Computes inventory-builder region-3 offset.
fn ib_d3(s:ints,o:int) -> int = ints_len(s)==4194304 ? o+2610000 : ints_len(s)==2097152 ? o+960000 : o;
/// Computes inventory-builder opcode at.
fn ib_op_at(s:ints,sp:int) -> int = ints_len(s)==4194304 ? 4162000+4*sp : ib_d1(s,455000)+4*sp;
/// Computes inventory-builder compare equal step.
fn ib_eq_step(ok:int,i:int,src:ints,a:int,b:int) -> int =
  ok==1&&ints_get(src,a+i,-1)==ints_get(src,b+i,-2) ? 1 : 0;
/// Returns whether inventory-builder compare equal.
fn ib_eq(src:ints,a:int,al:int,b:int,bl:int) -> bool =
  al==bl&&(al==0||(ints_get(src,a,-1)==ints_get(src,b,-2)&&(al==1||(ints_get(src,a+al-1,-1)==ints_get(src,b+al-1,-2)&&iterate(ib_eq_step,al-2,1,src,a+1,b+1)==1))));

/// Computes inventory-builder p2.
fn ib_p2(src:ints,p:int) -> int = ints_get(src,p,-1)+128*ints_get(src,p+1,-1);
/// Computes inventory-builder p3.
fn ib_p3(src:ints,p:int) -> int = ints_get(src,p,-1)+128*ints_get(src,p+1,-1)+16384*ints_get(src,p+2,-1);
/// Computes inventory-builder keyword continue.
fn ib_kw_go(src:ints,p:int,l:int,a:int,a2:int) -> int =
  l==2 ? (a2==14182 ? 10 : a2==14185 ? 12 : 1) :
  l==3 ? (a==1913580 ? 11 : a==1914729 ? 15 : a==1962220 ? 54 : 1) :
  l==4 ? (let c=ints_get(src,p+3,-1) in a==1931636&&c==101 ? 13 : a==1832930&&c==108 ? 16 : a==1914729&&c==115 ? 17 : a==1668342&&c==119 ? 50 : a==1931109&&c==109 ? 55 : a==1832940&&c==112 ? 57 : 1) :
  l==5&&a==1781990&&ib_p2(src,p+3)==13043 ? 14 :
  l==5&&a==1913069&&ib_p2(src,p+3)==13411 ? 56 :
  l==5&&a==1733751&&ib_p2(src,p+3)==13036 ? 58 :
  l==5&&a==1669474&&ib_p2(src,p+3)==13793 ? 59 :
  l==6&&a==1635058&&ib_p3(src,p+3)==1653103 ? 51 :
  l==6&&a==1684325&&ib_p3(src,p+3)==1913317 ? 53 :
  l==6&&a==1882739&&ib_p3(src,p+3)==1913333 ? 66 :
  l==8&&a==1864434&&ib_p3(src,p+3)==1881333&&ib_p2(src,p+6)==14821 ? 18 :
  l==8&&a==1914082&&ib_p3(src,p+3)==1668326&&ib_p2(src,p+6)==12908 ? 52 :
  l==8&&a==1816547&&ib_p3(src,p+3)==1815796&&ib_p2(src,p+6)==13045 ? 65 :
  l==7&&a==1898341&&ib_p3(src,p+3)==1669493&&ints_get(src,p+6,-1)==115 ? 19 : 1;

/// Computes inventory-builder builtin.
fn ib_builtin(src:ints,p:int,l:int) -> int =
  l<3 || l==5 || l>17 ? 1 :
  let a=ib_p3(src,p) in
  a==1914729&&ib_p2(src,p+3)==12275 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?2:t==1913575?3:t==1913587?4:1) :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 29 : 1) :
  l==7&&a==1669737&&ib_p3(src,p+3)==1913074&&ints_get(src,p+6,-1)==101 ? 5 :
  l==4&&a==1783782&&ints_get(src,p+3,-1)==100 ? 30 :
  a==825845 ?
    (l==3 ? 23 : ints_get(src,p+3,-1)!=95 ? 1 :
      let t=ib_p3(src,p+4) in
      l==7 ? (t==1652577?6:t==1782899?8:t==1881203?9:t==1882104?18:t==1914862?19:t==1651297?20:t==1620723?22:t==1784557?24:1) :
      l==6&&ib_p2(src,p+4)==14703 ? 7 :
      l==8&&t==1914866 ? (let c=ints_get(src,p+7,-1) in c==114?25:c==108?26:1) :
      l==10&&t==1784557&&ib_p3(src,p+7)==1733727 ? 28 :
      l==13&&t==1914866&&ib_p2(src,p+7)==12268&&ib_p3(src,p+9)==1732848&&ints_get(src,p+12,-1)==114 ? 27 : 1) :
  a==1979124&&ib_p2(src,p+3)==12276 ?
    (let t=ib_p3(src,p+5) in
      l==8 ? (t==1815276?10:t==1913575?12:1) :
      l==7&&ib_p2(src,p+5)==14945 ? 11 :
      l==11&&t==1816547&&ib_p3(src,p+8)==1913059 ? 13 :
      l==10&&t==1734259&&ib_p2(src,p+8)==13027 ? 14 : 1) :
  a==1864435 ?
    (l==3 ? 15 : l==7&&ints_get(src,p+3,-1)==95 ? (let t=ib_p3(src,p+4) in t==1815276?16:t==1913575?17:1) : 1) :
  a==1734243 ?
    (l==8&&ib_p3(src,p+3)==1880287&&ib_p2(src,p+6)==12775 ? 31 :
     l==13&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1916130&&ints_get(src,p+12,-1)==101 ? 32 :
     l==12&&ib_p3(src,p+3)==1880287&&ib_p3(src,p+6)==1571687&&ib_p3(src,p+9)==1882736 ? 38 :
    l==8&&ib_p3(src,p+3)==1815263&&ib_p2(src,p+6)==14454 ? 81 : 1) :
  a==1686242 ?
    (l==8&&ib_p3(src,p+3)==1995103&&ib_p2(src,p+6)==13044 ? 44 :
     l==12&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1617908&&ib_p3(src,p+9)==1669753 ? 45 :
     l==7&&ib_p3(src,p+3)==899807&&ints_get(src,p+6,-1)==52 ? 128 :
     l==11&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1929204&&ib_p2(src,p+9)==6710 ? 129 :
     l==8&&ib_p3(src,p+3)==1831391&&ib_p2(src,p+6)==15600 ? 130 : 1) :
  a==1899763 ?
    (l==8&&ib_p3(src,p+3)==1979103&&ib_p2(src,p+6)==14953 ? 33 :
     l==9&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1669615 ? 34 :
     l==8&&ib_p3(src,p+3)==1669471&&ib_p2(src,p+6)==12897 ? 35 :
     l==9&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737 ? 36 :
     l==10&&ib_p3(src,p+3)==1849311&&ib_p3(src,p+6)==1603429&&ints_get(src,p+9,-1)==116 ? 37 :
     l==14&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737&&ib_p3(src,p+9)==1995103&&ib_p2(src,p+12)==13044 ? 39 :
     l==13&&ib_p3(src,p+3)==1883103&&ib_p3(src,p+6)==1669737&&ib_p3(src,p+9)==898271&&ints_get(src,p+12,-1)==52 ? 40 :
     l==9&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1913076 ? 41 :
     l==11&&ib_p3(src,p+3)==1799903&&ib_p3(src,p+6)==1570913&&ib_p2(src,p+9)==15346 ? 42 :
     l==14&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1667700&&ib_p3(src,p+9)==1899118&&ib_p2(src,p+12)==6710 ? 43 :
     l==11&&ib_p3(src,p+3)==1767135&&ib_p3(src,p+6)==1881316&&ib_p2(src,p+9)==14945 ? 46 :
     l==12&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ib_p3(src,p+9)==1913067 ? 47 :
     l==13&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1798382&&ib_p3(src,p+9)==1913061&&ints_get(src,p+12,-1)==50 ? 48 :
     l==9&&ib_p3(src,p+3)==1734751&&ib_p3(src,p+6)==832240 ? 49 :
     l==9&&ib_p3(src,p+3)==1686367&&ib_p3(src,p+6)==1767791 ? 50 :
     l==10&&ib_p3(src,p+3)==1979103&&ib_p3(src,p+6)==1946085&&ints_get(src,p+9,-1)==101 ? 51 :
     l==9&&ib_p3(src,p+3)==1604575&&ib_p3(src,p+6)==866921 ? 52 :
     l==17&&ib_p3(src,p+3)==1782239&&ib_p3(src,p+6)==1765871&&ib_p3(src,p+9)==1668063&&ib_p3(src,p+12)==1735284&&ib_p2(src,p+15)==13037 ? 53 :
     l==8&&ib_p3(src,p+3)==1929823&&ib_p2(src,p+6)==6512 ? 54 :
     l==8&&ib_p3(src,p+3)==1833055&&ib_p2(src,p+6)==13932 ? 118 :
     l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1881316 ? 56 :
     l==9&&ib_p3(src,p+3)==1898079&&ib_p3(src,p+6)==1913076 ? 57 :
    l==9&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1636217 ? 58 :
    l==10&&ib_p3(src,p+3)==1817311&&ib_p3(src,p+6)==1815788&&ints_get(src,p+9,-1)==107 ? 59 :
    l==8&&ib_p3(src,p+3)==1831775&&ib_p2(src,p+6)==13810 ? 60 :
    l==10&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1798382&&ints_get(src,p+9,-1)==101 ? 61 :
    l==12&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1782369&&ib_p3(src,p+9)==1767273 ? 62 :
    l==9&&ib_p3(src,p+3)==1782623&&ib_p3(src,p+6)==1765871 ? 66 :
    l==10&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1832680&&ints_get(src,p+9,-1)==100 ? 67 :
    l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1652717 ? 68 :
    l==12&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1832680&&ib_p3(src,p+9)==1913060 ? 69 :
    l==14&&ib_p3(src,p+3)==1669471&&ib_p3(src,p+6)==1782369&&ib_p3(src,p+9)==1767273&&ib_p2(src,p+12)==14945 ? 70 :
    l==10&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1734772&&ints_get(src,p+9,-1)==100 ? 71 :
    l==9&&ib_p3(src,p+3)==1898079&&ib_p3(src,p+6)==1766117 ? 72 :
    l==10&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1962484&&ints_get(src,p+9,-1)==100 ? 73 :
    l==13&&ib_p3(src,p+3)==1603423&&ib_p3(src,p+6)==1898478&&ib_p3(src,p+9)==1667820&&ints_get(src,p+12,-1)==112 ? 74 :
    l==8&&ib_p3(src,p+3)==1734111&&ib_p2(src,p+6)==13932 ? 75 :
    l==13&&ib_p3(src,p+3)==1915615&&ib_p3(src,p+6)==1668841&&ib_p3(src,p+9)==1604078&&ints_get(src,p+12,-1)==116 ? 76 :
    l==13&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1603956&&ib_p3(src,p+9)==1831534&&ints_get(src,p+12,-1)==109 ? 77 :
    l==13&&ib_p3(src,p+3)==1913695&&ib_p3(src,p+6)==1817330&&ib_p3(src,p+9)==1913059&&ints_get(src,p+12,-1)==101 ? 78 :
    l==16&&ib_p3(src,p+3)==1668831&&ib_p3(src,p+6)==1651565&&ib_p3(src,p+9)==1880543&&ib_p3(src,p+12)==1913061&&ints_get(src,p+15,-1)==101 ? 79 :
    l==10&&ib_p3(src,p+3)==1930975&&ib_p3(src,p+6)==1603310&&ints_get(src,p+9,-1)==112 ? 80 :
    l==11&&ib_p3(src,p+3)==1799903&&ib_p3(src,p+6)==1570913&&ib_p2(src,p+9)==12902 ? 82 :
    l==9&&ib_p3(src,p+3)==1882207&&ib_p3(src,p+6)==1784419 ? 83 :
    l==11&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1831395&&ib_p2(src,p+9)==14445 ? 84 :
    l==11&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1929972&&ib_p2(src,p+9)==12905 ? 85 :
    l==8&&ib_p3(src,p+3)==1734239&&ib_p2(src,p+6)==13806 ? 86 :
    l==11&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1734253&&ib_p2(src,p+9)==13806 ? 87 :
    l==9&&ib_p3(src,p+3)==1767135&&ib_p3(src,p+6)==1881316 ? 93 :
    l==9&&ib_p3(src,p+3)==1800543&&ib_p3(src,p+6)==1881316 ? 94 :
    l==10&&ib_p3(src,p+3)==1634527&&ib_p3(src,p+6)==1897187&&ints_get(src,p+9,-1)==115 ? 95 :
    l==8&&ib_p3(src,p+3)==1915359&&ib_p2(src,p+6)==14945 ? 96 :
    l==9&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1784430 ? 97 :
    l==11&&ib_p3(src,p+3)==1882207&&ib_p3(src,p+6)==1650917&&ib_p2(src,p+9)==6710 ? 98 :
    l==12&&ib_p3(src,p+3)==1964127&&ib_p3(src,p+6)==1914098&&ib_p3(src,p+9)==858981 ? 99 :
    l==11&&ib_p3(src,p+3)==1897311&&ib_p3(src,p+6)==1913076&&ib_p2(src,p+9)==14822 ? 100 :
    l==13&&ib_p3(src,p+3)==1651551&&ib_p3(src,p+6)==1604193&&ib_p3(src,p+9)==1817843&&ints_get(src,p+12,-1)==99 ? 101 :
    l==12&&ib_p3(src,p+3)==1882719&&ib_p3(src,p+6)==1636213&&ib_p3(src,p+9)==1669729 ? 102 :
    l==9&&ib_p3(src,p+3)==1716703&&ib_p3(src,p+6)==1817583 ? 103 :
    l==10&&ib_p3(src,p+3)==1635167&&ib_p3(src,p+6)==1964008&&ints_get(src,p+9,-1)==110 ? 104 :
    l==10&&ib_p3(src,p+3)==1635935&&ib_p3(src,p+6)==1964008&&ints_get(src,p+9,-1)==110 ? 105 :
    l==10&&ib_p3(src,p+3)==1915359&&ib_p3(src,p+6)==1686113&&ints_get(src,p+9,-1)==115 ? 106 :
    l==13&&ib_p3(src,p+3)==1602399&&ib_p3(src,p+6)==1832556&&ib_p3(src,p+9)==1913059&&ints_get(src,p+12,-1)==101 ? 107 :
    l==9&&ib_p3(src,p+3)==1800927&&ib_p3(src,p+6)==1767905 ? 108 :
    l==13&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1734253&&ib_p3(src,p+9)==1603054&&ints_get(src,p+12,-1)==116 ? 109 :
    l==10&&ib_p3(src,p+3)==1997279&&ib_p3(src,p+6)==1683950&&ints_get(src,p+9,-1)==115 ? 110 :
    l==9&&ib_p3(src,p+3)==1832159&&ib_p3(src,p+6)==1784419 ? 111 :
    l==10&&ib_p3(src,p+3)==1833439&&ib_p3(src,p+6)==1668579&&ints_get(src,p+9,-1)==116 ? 112 :
    l==11&&ib_p3(src,p+3)==1831391&&ib_p3(src,p+6)==1668974&&ints_get(src,p+9,-1)==99&&ints_get(src,p+10,-1)==116 ? 113 :
    l==8&&ib_p3(src,p+3)==1732959&&ints_get(src,p+6,-1)==110&&ints_get(src,p+7,-1)==100 ? 114 :
    l==10&&ib_p3(src,p+3)==1734239&&ib_p3(src,p+6)==1669747&&ints_get(src,p+9,-1)==110 ? 115 :
    l==10&&ib_p3(src,p+3)==1634527&&ib_p3(src,p+6)==1848035&&ints_get(src,p+9,-1)==116 ? 117 :
    l==15&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1833460&&ib_p3(src,p+9)==1816035&&ib_p3(src,p+12)==1668833 ? 119 :
    l==14&&ib_p3(src,p+3)==1668063&&ib_p3(src,p+6)==1833460&&ib_p3(src,p+9)==1832419&&ib_p2(src,p+12)==14960 ? 120 :
    l==11&&ib_p3(src,p+3)==1634527&&ib_p3(src,p+6)==1848035&&ib_p2(src,p+9)==6772 ? 121 :
    l==14&&ib_p3(src,p+3)==1669599&&ib_p3(src,p+6)==1833460&&ib_p3(src,p+9)==1832419&&ib_p2(src,p+12)==14960 ? 122 :
    l==17&&ib_p3(src,p+3)==1848031&&ib_p3(src,p+6)==1783407&&ib_p3(src,p+9)==1880543&&ib_p3(src,p+12)==1913061&&ib_p2(src,p+15)==6373 ? 123 :
    l==13&&ib_p3(src,p+3)==1848031&&ib_p3(src,p+6)==1783407&&ib_p3(src,p+9)==1913311&&ints_get(src,p+12,-1)==108 ? 124 :
    l==14&&ib_p3(src,p+3)==1848031&&ib_p3(src,p+6)==1783407&&ib_p3(src,p+9)==1604575&&ib_p2(src,p+12)==14953 ? 125 : l==16&&ib_p3(src,p+3)==1915231&&ib_p3(src,p+6)==1735135&&ib_p3(src,p+9)==1634535&&ib_p3(src,p+12)==1832180&&ints_get(src,p+15,-1)==110 ? 127 : 1) :
  a==858997 ?
    (l==7&&ib_p3(src,p+3)==1733215&&ints_get(src,p+6,-1)==118 ? 131 :
     l==7&&ib_p3(src,p+3)==1832671&&ints_get(src,p+6,-1)==100 ? 132 :
     l==10&&ib_p3(src,p+3)==1930975&&ib_p3(src,p+6)==1716204&&ints_get(src,p+9,-1)==105 ? 134 :
     l==6&&ib_p3(src,p+3)==1914463 ? 136 : 1) :
  a==858985 ?
    (l==7&&ib_p3(src,p+3)==1604063&&ints_get(src,p+6,-1)==114 ? 133 :
     l==10&&ib_p3(src,p+3)==1930975&&ib_p3(src,p+6)==1716204&&ints_get(src,p+9,-1)==105 ? 135 : 1) :
  a==1882739&&l==7&&ib_p3(src,p+3)==1668703&&ints_get(src,p+6,-1)==110 ? 126 : 1;
/// Updates state for inventory-builder token.
fn ib_tok(s:ints,k:int,p:int,l:int) -> ints =
  let ln=ints_len(s),tc=ints_get(s,2,-1),cap=(ln==4194304?450000:ln==2097152?262000:131000) in
  ints_get(s,0,-1)!=1||tc>=cap ? ints_set(s,0,0) :
  let at=(ln==4194304?2170000:ln==2097152?1080000:520000)+3*tc in
  ints_set(ib_s3(s,at,k,p,l),2,tc+1);

/// Updates state for inventory-builder tok0.
fn ib_tok0(s:ints,k:int,p:int,l:int) -> ints = ib_tok(ints_set(s,4,0),k,p,l);
/// Computes updated state for inventory-builder adv.
fn ib_adv(s:ints,t:int,m:int) -> ints = ib_set2(s,11,t,13,m);
/// Computes inventory-builder tk.
fn ib_tk(s:ints,t:int,f:int) -> int = ib_g(s,ib_d2(s,520000)+f+3*t);
/// Computes inventory-builder vt.
fn ib_vt(s:ints,v:int) -> int = ib_g(s,ib_d2(s,488000)+v-1);
/// Computes inventory-builder c.
fn ib_c(src:ints,p:int) -> int = ib_g(src,p);
/// Updates state for inventory-builder vpop.
fn ib_vpop(s:ints,v:int) -> ints = ints_set(s,14,v-1);
/// Updates state for inventory-builder vp.
fn ib_vp(s:ints,v:int,k:int) -> ints = ints_set(s,14,v-k);
/// Updates state for inventory-builder opop.
fn ib_opop(s:ints,o:int) -> ints = ints_set(s,15,o-1);
/// Updates state for inventory-builder st.
fn ib_st(s:ints,v:int) -> ints = ints_set(s,20,v);
/// Updates state for inventory-builder set 2 slots.
fn ib_set2(s:ints,a:int,b:int,c:int,d:int) -> ints = ints_set(ints_set(s,a,b),c,d);
/// Updates state for inventory-builder lex start.
fn ib_lex_start(s:ints,i:int,c:int) -> ints =
  c==32||c==9||c==10||c==13 ? ints_set(s,4,0) :
  ((c>=97&&c<=122)||(c>=65&&c<=90)||c==95)||(c>=48&&c<=57) ? (ib_set2(s,4,(c>=48&&c<=57?2:1),19,i)) :
  c==47 ? ints_set(s,4,4) :
  c==34||c==45||c>=60&&c<=62||c==33||c==124||c==38 ? (ib_set2(s,4,(c==34?6:5),19,(c==34?i:c))) :
  let op=c>=40&&c<=41 ? c-20 : c==44 ? 22 : c>=58&&c<=59 ? c-35 : c==63 ? 27 : c==43 ? 36 : c==42 ? 38 : c==37 ? 43 : c==94 ? 45 : c==46 ? 60 : c==123 ? 61 : c==125 ? 62 : c==91 ? 63 : c==93 ? 64 : 0 in
  op>0 ? ib_tok0(s,op,i,1) : ints_set(s,0,0);
/// Computes updated state for inventory-builder lex flush opcode.
fn ib_lex_flush_op(s:ints,i:int,c:int,prev:int) -> ints =
  let k2=c==61?(prev>=60&&prev<=62?(prev==61?30:prev-27):prev==33?31:0):prev==45&&c==62?25:prev==124&&c==124?28:prev==38&&c==38?29:prev==62&&c==62?41:prev==60&&c==60?46:prev==61&&c==62?47:0 in
  k2>0 ? ib_tok0(s,k2,i-1,2) :
  let k=prev>=60&&prev<=62?(prev==61?26:prev-28):prev==45?37:prev==33?39:prev==38?40:prev==124?44:0 in
  k==0 ? ints_set(s,0,0) : ib_lex_start(ib_tok0(s,k,i-1,1),i,c);
/// Computes updated state for inventory-builder lex byte continue.
fn ib_lex_byte_go(s:ints,src:ints,i:int,st:int,c:int) -> ints =
  st==1 ? (((c>=97&&c<=122)||c==95||(c>=48&&c<=57)||(c>=65&&c<=90)) ? s :
    let p=ints_get(s,19,-1),l=i-p in
    ib_lex_start(ib_tok0(s,(l>=2&&l<=8 ? (let a2=ib_p2(src,p) in ib_kw_go(src,p,l,(l==2 ? 0 : a2+16384*ints_get(src,p+2,-1)),a2)) : 1),p,l),i,c)) :
  st==0 ? (c==32||c==10||c==13||c==9 ? s : ib_lex_start(s,i,c)) :
  st==2 ? (c>=48&&c<=57 ? s : let p=ints_get(s,19,-1) in ib_lex_start(ib_tok0(s,2,p,i-p),i,c)) :
  st==3 ? (c==10 ? ints_set(s,4,0) : s) :
  st==4 ? (c==47 ? ints_set(s,4,3) : ib_lex_start(ib_tok0(s,42,i-1,1),i,c)) :
  st==6 ? (c==92 ? ints_set(s,4,7) : c==34 ? let p=ints_get(s,19,-1) in ib_tok0(s,3,p,i-p+1) : s) :
  st==7 ? ints_set(s,4,6) :
  ib_lex_flush_op(s,i,c,ints_get(s,19,-1));

/// Computes updated state for inventory-builder lex byte.
fn ib_lex_byte(s:ints,i:int,src:ints) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  let st=ints_get(s,4,-1),c=ints_get(src,i,0) in
  st==1&&((c>=97&&c<=122)||c==95||(c>=48&&c<=57)||(c>=65&&c<=90)) ? s :
  st==0&&(c==32||c==10||c==13||c==9) ? s :
  ib_lex_byte_go(s,src,i,st,c);
/// Computes updated state for inventory-builder lex end continue.
fn ib_lex_end_go(s:ints,src:ints,n:int,st:int,p:int) -> ints =
  st==0||st==3 ? s :
  st>=1&&st<=2 ? ib_tok0(s,st==1?(ib_kw_go(src,p,(n-p),ib_p3(src,p),ib_p2(src,p))):2,p,n-p) :
  st==5 ? ib_lex_flush_op(s,n,32,p) : st==4 ? ib_tok0(s,42,n-1,1) : ints_set(s,0,0);

/// Computes inventory-builder type code source.
fn ib_type_code_src(src:ints,tk:int,tp:int,tl:int) -> int =
  tk==1 ? ((tl==4&&ib_p3(src,tp)==1979124&&ints_get(src,tp+3,-1)==116) ? 5 : tl==3&&ib_p3(src,tp)==1864435 ? 6 : 0) : (tk==15 ? 1 : tk==16 ? 2 : tk==17 ? 4 : 0);

/// Runs iteration for inventory-builder pf at.
fn ib_pf_at(s:ints,fi:int,k:int,m:int) -> int = k<12 ? ib_fb(s,fi)+8+12*m+k : (ints_len(s)==4194304&&fi>=4096) ? 1807000+32768*m+8*(fi-4096)+(k-12) : (ints_len(s)==4194304&&fi>=1024) ? 3690000+24576*m+8*(fi-1024)+(k-12) : ib_d1(s,431988+8192*m+8*fi+k);
/// Runs iteration for inventory-builder pdec step.
fn ib_pdec_step(acc:int,i:int,src:ints,p:int) -> int = acc*10+(ib_c(src,p+i)-48);
/// Runs iteration for inventory-builder pdec.
fn ib_pdec(src:ints,p:int,l:int) -> int = iterate(ib_pdec_step,l,0,src,p);
/// Returns whether inventory-builder is stride.
fn ib_is_stride(src:ints,p:int,l:int) -> bool = l==6&&ib_p3(src,p)==1882739&&ib_p3(src,p+3)==1667689;
/// Updates state for inventory-builder field bump.
fn ib_fld_bump(s:ints,kd:int,sc:int) -> ints =
  kd==4&&sc>0 ? ints_set(s,ib_d3(s,916710)+4*(sc-1)+3,ints_get(s,ib_d3(s,916710)+4*(sc-1)+3,-1)+1) : s;
/// Updates state for inventory-builder field commit.
fn ib_fld_commit(s:ints,off:int,sh:int,w:int) -> ints =
  let fdc=ints_get(s,29,-1),fb=ib_d3(s,913000)+8*fdc,kd=ints_get(s,ib_d3(s,915000),-1),sc=ints_get(s,ib_d3(s,916700),-1) in
  fdc>=250 ? ints_set(s,0,0) :
  ib_fld_bump(ints_set(ib_s4(ib_s4(s,fb,ints_get(s,ib_d3(s,915001),-1),ints_get(s,ib_d3(s,915004),-1),ints_get(s,ib_d3(s,915005),-1),off),fb+4,sh,w,ints_get(s,ib_d3(s,915002),-1),kd),29,fdc+1),kd,sc);
/// Computes inventory-builder find field step.
fn ib_find_fld_step(found:int,k:int,s:ints,src:ints,pl:int) -> int =
  found>=0 ? found :
  let p=pl/1048576,l=pl%1048576,fb=ib_d3(s,913000)+8*k,fl=ints_get(s,fb+2,-1) in
  fl==l&&ib_eq(src,ints_get(s,fb+1,-1),fl,p,l) ? k : -1;
/// Runs iteration for inventory-builder find field.
fn ib_find_fld(s:ints,src:ints,p:int,l:int) -> int =
  let fdc=ints_get(s,29,-1) in
  fdc<=0 ? -1 : iterate(ib_find_fld_step,fdc,-1,s,src,p*1048576+l);
/// Computes inventory-builder find struct step.
fn ib_find_struct_step(found:int,k:int,s:ints,src:ints,pl:int) -> int =
  found>=0 ? found :
  let p=pl/1048576,l=pl%1048576,sb=ib_d3(s,916710)+4*k,sl=ints_get(s,sb+1,-1) in
  sl==l&&ib_eq(src,ints_get(s,sb,-1),sl,p,l) ? k : -1;
/// Runs iteration for inventory-builder find struct.
fn ib_find_struct(s:ints,src:ints,p:int,l:int) -> int =
  let sc=ints_get(s,ib_d3(s,916700),-1) in
  sc<=0 ? -1 : iterate(ib_find_struct_step,sc,-1,s,src,p*1048576+l);
/// Computes inventory-builder find sfld step.
fn ib_find_sfld_step(found:int,k:int,s:ints,src:ints,fpl:int) -> int =
  found>=0 ? found :
  let f0=fpl/1073741824,pl=fpl%1073741824,p=pl/1024,l=pl%1024,fi=f0+k,fb=ib_d3(s,913000)+8*fi,fl=ints_get(s,fb+2,-1) in
  fl==l&&ib_eq(src,ints_get(s,fb+1,-1),fl,p,l) ? fi : -1;
/// Runs iteration for inventory-builder find sfld.
fn ib_find_sfld(s:ints,src:ints,si:int,p:int,l:int) -> int =
  let sb=ib_d3(s,916710)+4*si,f0=ints_get(s,sb+2,-1),fc=ints_get(s,sb+3,-1) in
  fc<=0 ? -1 : iterate(ib_find_sfld_step,fc,-1,s,src,f0*1073741824+p*1024+l);
/// Computes updated state for inventory-builder emit sget.
fn ib_emit_sget(s:ints,base:int,off:int) -> ints =
  ib_emit_rc(s,161,base,off*8);
/// Computes updated state for inventory-builder emit sset.
fn ib_emit_sset(s:ints,base:int,off:int,val:int) -> ints =
  let ro=ints_get(s,17,-1)+1 in
  ib_row_alloc(ib_vpop1(ib_emit_c64(s,off*8)),162,base,ro,val,0);
/// Computes updated state for inventory-builder struct copy step.
fn ib_struct_copy_step(s:ints,k:int,si:int,rptr:int,base:int) -> ints =
  let fi=ints_get(s,ib_d3(s,916710)+4*si+2,-1)+k,off=ints_get(s,ib_d3(s,913000)+8*fi+3,-1),rv=ints_get(s,17,-1)+2 in
  ib_vpop1(ib_emit_sset(ib_vpop1(ib_emit_sget(s,base,off)),rptr,off,rv));
/// Computes updated state for inventory-builder emit c64.
fn ib_emit_c64(s:ints,v:int) -> ints =
  let oc=ints_get(s,8,-1),s0=ib_row_alloc(s,2,0,0,0,0) in
  ib_s4(ib_s4(s0,oc+3,v&255,(v>>8)&255,(v>>16)&255,(v>>24)&255),oc+7,(v>>32)&255,(v>>40)&255,(v>>48)&255,(v>>56)&255);
/// Computes updated state for inventory-builder emit rc.
fn ib_emit_rc(s:ints,op:int,r:int,v:int) -> ints =
  let rc=ints_get(s,17,-1)+1 in
  ib_row_alloc(ib_vpop1(ib_emit_c64(s,v)),op,r,rc,0,0);
/// Computes updated state for inventory-builder emit bf get2.
fn ib_emit_bf_get2(s:ints,r:int,w:int) -> ints =
  w<64 ? ib_emit_rc(ib_vpop1(s),49,r,(1<<w)-1) : s;
/// Computes updated state for inventory-builder emit bf get.
fn ib_emit_bf_get(s:ints,sh:int,w:int) -> ints =
  sh>0 ? (let r=ib_vt(s,ints_get(s,14,-1)) in ib_emit_bf_get2(ib_emit_rc(ib_vpop1(s),52,r,sh),ints_get(s,17,-1)+2,w)) : ib_emit_bf_get2(s,ib_vt(s,ints_get(s,14,-1)),w);
/// Computes updated state for inventory-builder emit field idx2.
fn ib_emit_fld_idx2(s:ints,off:int) -> ints =
  off!=0 ? ib_emit_rc(ib_vpop1(s),3,ib_vt(s,ints_get(s,14,-1)),off) : s;
/// Computes updated state for inventory-builder emit field index.
fn ib_emit_fld_idx(s:ints,idx:int,off:int,st:int) -> ints =
  idx==0 ? ib_emit_c64(s,off) :
  st>1 ? ib_emit_fld_idx2(ib_emit_rc(s,5,idx,st),off) :
  (off!=0 ? ib_emit_rc(s,3,idx,off) : ib_vpush(s,idx));
/// Updates state for inventory-builder emit field get finalize.
fn ib_emit_fld_get_fin(s:ints,base:int,r_idx:int,sh:int,w:int,kd:int) -> ints =
  let r_z=ib_vt(s,ints_get(s,14,-1)),s3=ib_row_alloc(ints_set(s,14,(ints_get(s,14,-1))-(2)),26,base,r_idx,r_z,0) in
  kd==3 ? ib_emit_bf_get(s3,sh,w) : s3;
/// Computes updated state for inventory-builder emit field get2.
fn ib_emit_fld_get2(s:ints,base:int,sh:int,w:int,kd:int) -> ints =
  ib_emit_fld_get_fin(ib_emit_c64(s,0),base,ib_vt(s,ints_get(s,14,-1)),sh,w,kd);
/// Computes updated state for inventory-builder emit field get.
fn ib_emit_fld_get(s:ints,base:int,idx:int,fi:int) -> ints =
  let fb=ib_d3(s,913000)+8*fi,off=ints_get(s,fb+3,-1),sh=ints_get(s,fb+4,-1),w=ints_get(s,fb+5,-1),st=ints_get(s,fb+6,-1),kd=ints_get(s,fb+7,-1) in
  kd==4 ? ib_emit_sget(s,base,off) :
  ib_emit_fld_get2(ib_emit_fld_idx(s,idx,off,st),base,sh,w,kd);
/// Updates state for inventory-builder emit bf set end.
fn ib_emit_bf_set_end(s:ints,base:int,r_idx:int) -> ints =
  let r_m=ib_vt(s,ints_get(s,14,-1)) in
  ib_row_alloc(ints_set(s,14,(ints_get(s,14,-1))-(2)),23,base,r_idx,r_m,0);
/// Updates state for inventory-builder emit bf set finalize.
fn ib_emit_bf_set_fin(s:ints,base:int,r_idx:int,r_clr:int) -> ints =
  let r_vs=ib_vt(s,ints_get(s,14,-1)) in
  ib_emit_bf_set_end(ib_row_alloc(ints_set(s,14,(ints_get(s,14,-1))-(2)),50,r_clr,r_vs,0,0),base,r_idx);
/// Computes updated state for inventory-builder emit bf set vs.
fn ib_emit_bf_set_vs(s:ints,base:int,r_idx:int,r_clr:int,sh:int) -> ints =
  let r_vm=ib_vt(s,ints_get(s,14,-1)) in
  sh>0 ? ib_emit_bf_set_fin(ib_emit_rc(ib_vpop1(s),53,r_vm,sh),base,r_idx,r_clr) : ib_emit_bf_set_fin(s,base,r_idx,r_clr);
/// Computes updated state for inventory-builder emit bf set clear.
fn ib_emit_bf_set_clr(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int) -> ints =
  ib_emit_bf_set_vs(ib_emit_rc(s,49,val,mask),base,r_idx,ib_vt(s,ints_get(s,14,-1)),sh);
/// Computes updated state for inventory-builder emit bf set old.
fn ib_emit_bf_set_old(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int) -> ints =
  let inv=ints_get(s,ib_d3(s,915220),-1) in (ib_emit_bf_set_clr(ib_emit_rc(ib_vpop1(s),49,ib_vt(s,ints_get(s,14,-1)),inv),base,r_idx,val,sh,mask));
/// Computes updated state for inventory-builder emit bf set z.
fn ib_emit_bf_set_z(s:ints,base:int,r_idx:int,val:int,sh:int,mask:int) -> ints =
  let inv=ints_get(s,ib_d3(s,915221),-1) in (ib_emit_bf_set_old((let _s915220=ib_row_alloc(ib_vpop1(s),26,base,r_idx,ib_vt(s,ints_get(s,14,-1)),0) in ints_set(_s915220,ib_d3(_s915220,915220),inv)),base,r_idx,val,sh,mask));
/// Computes updated state for inventory-builder emit bf set.
fn ib_emit_bf_set(s:ints,base:int,r_idx:int,val:int,sh:int,w:int) -> ints =
  let mask=(1<<w)-1,inv=(0-1)^(mask<<sh) in
  ib_emit_bf_set_z((let _s915221=ib_emit_c64(s,0) in ints_set(_s915221,ib_d3(_s915221,915221),inv)),base,r_idx,val,sh,mask);
/// Computes updated state for inventory-builder emit field set 2 slots.
fn ib_emit_fld_set2(s:ints,base:int,val:int,sh:int,w:int,kd:int) -> ints =
  let r_idx=ib_vt(s,ints_get(s,14,-1)) in
  kd!=3 ? ib_row_alloc(ib_vpop1(s),23,base,r_idx,val,0) : ib_emit_bf_set(s,base,r_idx,val,sh,w);
/// Computes updated state for inventory-builder emit field set.
fn ib_emit_fld_set(s:ints,base:int,idx:int,fi:int,val:int) -> ints =
  let fb=ib_d3(s,913000)+8*fi,off=ints_get(s,fb+3,-1),sh=ints_get(s,fb+4,-1),w=ints_get(s,fb+5,-1),st=ints_get(s,fb+6,-1),kd=ints_get(s,fb+7,-1) in
  kd==4 ? ib_emit_sset(s,base,off,val) :
  ib_emit_fld_set2(ib_emit_fld_idx(s,idx,off,st),base,val,sh,w,kd);
/// Updates state for inventory-builder scan record.
fn ib_scan_rec(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==20 ? (tk==1 ? (let sc=ints_get(s,ib_d3(s,916700),-1),kd=ints_get(s,ib_d3(s,915000),-1),f0=ints_get(s,29,-1) in
    kd==4&&sc>=32 ? ints_set(s,0,0) :
    kd==4 ? ints_set(ib_s4(ints_set(ib_s2(s,ib_d3(s,915008),tp,tl),20,21),ib_d3(s,916710)+4*sc,tp,tl,f0,0),ib_d3(s,916700),sc+1) :
    ints_set(ib_s2(s,ib_d3(s,915008),tp,tl),20,21)) : ints_set(s,0,0)) :
  st==21 ? (tk==61 ? ints_set(ints_set(s,ib_d3(s,915003),0),20,22) : tk==1&&ib_is_stride(src,tp,tl) ? ints_set(s,20,26) : ints_set(s,0,0)) :
  st==26 ? (tk==2 ? ints_set(ints_set(s,ib_d3(s,915002),ib_pdec(src,tp,tl)),20,21) : ints_set(s,0,0)) :
  st==22 ? (tk==62 ? ints_set(s,20,0) : tk==22||tk==24 ? s : tk==1 ? ints_set(ib_s2(s,ib_d3(s,915004),tp,tl),20,23) : ints_set(s,0,0)) :
  st==23 ? (tk==23 ? ints_set(s,20,24) : ints_set(s,0,0)) :
  st==24 ? (tk==2 ? ints_set(ints_set(s,ib_d3(s,915006),ib_pdec(src,tp,tl)),20,25) :
    (tk>=15&&tk<=17||tk==1) ? (let ao=ints_get(s,ib_d3(s,915003),-1) in ints_set(ints_set(ib_fld_commit(s,ao,0,64),ib_d3(s,915003),ao+1),20,22)) : ints_set(s,0,0)) :
  st==25 ? (let n1=ints_get(s,ib_d3(s,915006),-1),kd=ints_get(s,ib_d3(s,915000),-1) in
    tk==60 ? ints_set(s,20,27) :
    tk==22||tk==24||tk==62 ? ints_set((kd==3 ? ib_fld_commit(s,0,n1,1) : ib_fld_commit(s,n1,0,64)),20,tk==62?0:22) : ints_set(s,0,0)) :
  st==27 ? (tk==60 ? s : tk==2 ? (let n1=ints_get(s,ib_d3(s,915006),-1),n2=ib_pdec(src,tp,tl) in
    n2<n1||n2>=64 ? ints_set(s,0,0) : ints_set(ib_fld_commit(s,0,n1,n2-n1+1),20,22)) : ints_set(s,0,0)) :
  ints_set(s,0,0);
/// Updates state for inventory-builder scan st9 continue.
fn ib_scan_st9_go(s:ints,tk:int,ti:int,fb:int,fc:int,pd:int) -> ints =
  let ld=ints_get(s,ib_d3(s,915222),-1) in (tk>=20&&tk<=21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) :
  pd!=0 ? s :
  tk==11 ? ints_set(s,28,ld+1) :
  tk==61 ? ints_set(s,28,ld+65536) :
  tk==12 ? ints_set(s,28,(ld&65535)>0 ? ld-1 : ld) :
  tk==62 ? ints_set(s,28,ld>=65536 ? ld-65536 : ld) :
  tk==19 ? ints_set(s,26,1) :
  tk==30&&ints_get(s,26,-1)==1&&ints_get(s,fb+4,-1)==0 ? ints_set(s,fb+4,ti+1) :
  tk==26&&ld==0 ? ints_set(ints_set(s,fb+4,ti+1),20,10) :
  tk==24 ? ((ld&65535)>0 ? ints_set(s,28,ld-1) : ld>=65536 ? s : ints_set(ib_set2(s,fb+5,ints_get(s,fb+4,-1)>0 ? ti : 0,5,fc+1),20,0)) : s);

/// Updates state for inventory-builder scan lo.
fn ib_scan_lo(s:ints,src:ints,ti:int,st:int,tk:int,tp:int) -> ints =
  let tl=ints_get(s,ib_d3(s,915223),-1), fc=ints_get(s,ib_d3(s,915224),-1), fb=ints_get(s,ib_d3(s,915225),-1), ar=ints_get(s,ib_d3(s,915226),-1) in (st==2||st==4||st==6 ? (tk==(st==2?20:st+19) ? ints_set(s,20,st==6?8:st+1) : st==6&&tk==53 ? ib_set2(s,ib_d3(s,915011),6,20,30) : ints_set(s,0,0)) :
  st==3 ? (tk==21 ? ints_set(s,20,6) : tk==1 ? ints_set(ar<20 ? ib_set2(s,ib_pf_at(s,fc,ar,1),tp,ib_pf_at(s,fc,ar,2),tl) : s,20,4) : ints_set(s,0,0)) :
  (st==5||st==8 ? (let tc=ib_type_code_src(src,tk,tp,tl) in
  st==5 ? ints_set(ar<20 ? ib_set2(s,ib_pf_at(s,fc,ar,0),tc,fb+2,ar+1) : ints_set(s,fb+2,ar+1),20,tc==6 ? 11 : 7) :
  ints_set(ints_set(ib_set2(ib_s2(s,fb+3,tc,0),21,0,26,0),28,0),20,tc==6 ? 12 : 9)) :
  st>=11&&st<=12 ? (tk==21 ? ints_set(s,20,st==11?7:9) : s) :
  st==7 ? (tk>=21&&tk<=22 ? ints_set(s,20,tk==22?3:6) : ints_set(s,0,0)) :
  st==9 ? (ib_scan_st9_go((let _s915222=s in ints_set(_s915222,ib_d3(_s915222,915222),ints_get(s,28,-1))),tk,ti,fb,fc,ints_get(s,21,-1))) :
  st==10 ? (let pd=ints_get(s,21,-1),ld=ints_get(s,28,-1),pv=(ti>0?ints_get(s,ib_d2(s,520000)+3*(ti-1),-1):0) in (tk==24||tk==21||tk==22||tk==62||tk==64)&&pv>=26&&pv<=47 ? ints_set(s,0,0) : tk>=20&&tk<=21 ? ints_set(s,21,tk==20 ? pd+1 : pd>0 ? pd-1 : 0) : pd!=0 ? s : tk==11 ? ints_set(s,28,ld+1) : tk==61 ? ints_set(s,28,ld+65536) : tk==12 ? ints_set(s,28,(ld&65535)>0 ? ld-1 : ld) : tk==62 ? ints_set(s,28,ld>=65536 ? ld-65536 : ld) : tk==24 ? ((ld&65535)>0 ? ints_set(s,28,ld-1) : ld>=65536 ? s : ints_set(ib_set2(s,fb+5,ti,5,fc+1),20,0)) : s) :
  ints_set(s,0,0)));

/// Computes inventory-builder byte 7.
fn ib_b7(v:int) -> int = v>=0&&v<128 ? v : 0;
/// Computes inventory-builder function slot.
fn ib_fn_slot(src:ints,p:int,l:int) -> int =
  let h0=ib_b7(ints_get(src,p,-1))*31,
      h1=ib_b7(ints_get(src,p+(l>=2?1:0),-1))*131,
      h2=ib_b7(ints_get(src,p+(l>=3?2:0),-1))*257,
      h3=ib_b7(ints_get(src,p+(l>>1),-1))*521,
      h4=ib_b7(ints_get(src,p+(l>=2?l-2:0),-1))*1031,
      h5=ib_b7(ints_get(src,p+l-1,-1))*2053 in
  (h0+h1+h2+h3+h4+h5+l*4099) & 16383;
/// Computes inventory-builder ht base offset.
fn ib_ht_base(s:ints) -> int = ints_len(s)==4194304 ? 4145000 : ib_d1(s,464000);
/// Computes inventory-builder ht mask.
fn ib_ht_mask(s:ints) -> int = ints_len(s)==4194304 ? 16383 : 4095;
/// Computes inventory-builder ht slot check ok status.
fn ib_ht_slot_ok(s:ints,src:ints,c:int,tp:int,tl:int) -> int =
  c>=0&&c<ints_get(s,5,-1)&&ints_get(s,ib_fb(s,c)+1,-1)==tl&&ib_eq(src,ints_get(s,ib_fb(s,c),-1),tl,tp,tl) ? c : -1;
/// Computes inventory-builder ht find.
fn ib_ht_find(s:ints,src:ints,tp:int,tl:int) -> int =
  let b=ib_ht_base(s),mk=ib_ht_mask(s),sl=ib_fn_slot(src,tp,tl)&mk,
      v0=ints_get(s,b+sl,-1) in
  v0==0 ? -1 : let r0=ib_ht_slot_ok(s,src,v0-1,tp,tl) in r0>=0 ? r0 :
  let v1=ints_get(s,b+((sl+1)&mk),-1) in
  v1==0 ? -1 : let r1=ib_ht_slot_ok(s,src,v1-1,tp,tl) in r1>=0 ? r1 :
  let v2=ints_get(s,b+((sl+2)&mk),-1) in
  v2==0 ? -1 : let r2=ib_ht_slot_ok(s,src,v2-1,tp,tl) in r2>=0 ? r2 :
  let v3=ints_get(s,b+((sl+3)&mk),-1) in
  v3==0 ? -1 : let r3=ib_ht_slot_ok(s,src,v3-1,tp,tl) in r3>=0 ? r3 :
  let v4=ints_get(s,b+((sl+4)&mk),-1) in
  v4==0 ? -1 : let r4=ib_ht_slot_ok(s,src,v4-1,tp,tl) in r4>=0 ? r4 :
  let v5=ints_get(s,b+((sl+5)&mk),-1) in
  v5==0 ? -1 : let r5=ib_ht_slot_ok(s,src,v5-1,tp,tl) in r5>=0 ? r5 :
  let v6=ints_get(s,b+((sl+6)&mk),-1) in
  v6==0 ? -1 : let r6=ib_ht_slot_ok(s,src,v6-1,tp,tl) in r6>=0 ? r6 :
  let v7=ints_get(s,b+((sl+7)&mk),-1) in
  v7==0 ? -1 : let r7=ib_ht_slot_ok(s,src,v7-1,tp,tl) in r7>=0 ? r7 : -2;
/// Updates state for inventory-builder ht write.
fn ib_ht_put(s:ints,b:int,mk:int,sl:int,val:int) -> ints =
  ints_get(s,b+sl,-1)==0 ? ints_set(s,b+sl,val) :
  ints_get(s,b+((sl+1)&mk),-1)==0 ? ints_set(s,b+((sl+1)&mk),val) :
  ints_get(s,b+((sl+2)&mk),-1)==0 ? ints_set(s,b+((sl+2)&mk),val) :
  ints_get(s,b+((sl+3)&mk),-1)==0 ? ints_set(s,b+((sl+3)&mk),val) :
  ints_get(s,b+((sl+4)&mk),-1)==0 ? ints_set(s,b+((sl+4)&mk),val) :
  ints_get(s,b+((sl+5)&mk),-1)==0 ? ints_set(s,b+((sl+5)&mk),val) :
  ints_get(s,b+((sl+6)&mk),-1)==0 ? ints_set(s,b+((sl+6)&mk),val) :
  ints_get(s,b+((sl+7)&mk),-1)==0 ? ints_set(s,b+((sl+7)&mk),val) : s;
/// Updates state for inventory-builder function register.
fn ib_fn_reg(s:ints,src:ints,fc:int,fb:int,tp:int,tl:int) -> ints =
  ib_ht_find(s,src,tp,tl)>=0 ? ints_set(s,0,0) :
  let mk=ib_ht_mask(s),b=ib_ht_base(s),sl=ib_fn_slot(src,tp,tl)&mk,
      s1=ints_set(ib_s2(s,fb,tp,tl),fb+7,fc+2) in
  ints_set(ib_ht_put(s1,b,mk,sl,fc+1),20,2);
/// Computes inventory-builder eff bit.
fn ib_eff_bit(src:ints,p:int,l:int) -> int =
  let a=ib_p3(src,p) in
  l==3 ? (a==1767778 ? 64 : 0) :
  l==4 ? (let c=ints_get(src,p+3,-1) in a==1602290&&c==100 ? 2 : a==1603309&&c==112 ? 64 : a==1833328&&c==99 ? 7680 : a==1850084&&c==50 ? 7680 : a==1783792&&c==108 ? 7680 : a==1882086&&c==107 ? 7680 : a==1815778&&c==100 ? 16 : a==1783019&&c==108 ? 7680 : a==1848560&&c==101 ? 7680 : 0) :
  l==5 ? (let t=ib_p2(src,p+3) in a==1735031&&t==13044 ? 4 : a==1832547&&t==13043 ? 8 : a==1848560&&t==6501 ? 512 : a==1831798&&t==13810 ? 1024 : a==1732855&&t==6772 ? 4096 : a==1651811&&t==14697 ? 7680 : a==1915366&&t==14945 ? 1 : a==1915372&&t==14945 ? 1 : a==1669612&&t==13797 ? 1 : a==1997286&&t==12782 ? 4 : a==1832550&&t==13795 ? 1 : a==1652205&&t==14697 ? 4 : a==1799267&&t==12911 ? 4 : a==1832035&&t==14199 ? 4 : a==1832547&&t==13038 ? 7680 : a==1815014&&t==13940 ? 1 : a==1604211&&t==15476 ? 1 : a==1571302&&t==14322 ? 27 : a==1571302&&t==15346 ? 47 : 0) :
  l==6 ? (let t=ib_p3(src,p+3) in a==1669231&&t==1913070 ? 1 : a==1636339&&t==1913579 ? 16 : a==1670245&&t==1669987 ? 2048 : a==1817325&&t==1847533 ? 64 : a==1783669&&t==1767273 ? 4 : a==1815282&&t==1668833 ? 4 : a==1716710&&t==1652717 ? 4 : a==1716710&&t==1817583 ? 4 : a==1897708&&t==1815284 ? 16 : a==1815283&&t==1833572 ? 16 : a==1913575&&t==1653731 ? 1 : a==1732855&&t==1651956 ? 4096 : a==1913575&&t==1651952 ? 7680 : a==1913575&&t==1651957 ? 7680 : 0) :
  l==7 ? (a==1652205&&ib_p3(src,p+3)==1603945&&ints_get(src,p+6,-1)==116 ? 4 : a==1801459&&ib_p3(src,p+3)==1815788&&ints_get(src,p+6,-1)==107 ? 4 : a==1634785&&ib_p3(src,p+3)==1914981&&ints_get(src,p+6,-1)==52 ? 16 : a==1816547&&ib_p3(src,p+3)==1635054&&ints_get(src,p+6,-1)==116 ? 16 : a==1669231&&ib_p3(src,p+3)==1913070&&ints_get(src,p+6,-1)==50 ? 1 : a==1669488&&ib_p3(src,p+3)==897633&&ints_get(src,p+6,-1)==52 ? 1 : a==1915366&&ib_p3(src,p+3)==1686113&&ints_get(src,p+6,-1)==115 ? 1 : a==1913582&&ib_p3(src,p+3)==1636959&&ints_get(src,p+6,-1)==112 ? 16 : a==1913582&&ib_p3(src,p+3)==1653471&&ints_get(src,p+6,-1)==112 ? 32 : 0) :
  l==8 ? (a==1783669&&ib_p3(src,p+3)==1767273&&ib_p2(src,p+6)==14945 ? 4 : a==1602290&&ib_p3(src,p+3)==1734244&&ib_p2(src,p+6)==13806 ? 1 : a==1635058&&ib_p3(src,p+3)==1880950&&ib_p2(src,p+6)==14063 ? 16 : a==1883120&&ib_p3(src,p+3)==1669737&&ib_p2(src,p+6)==6710 ? 4 : 0) :
  l==9 ? (a==1815282&&ib_p3(src,p+3)==1668833&&ib_p3(src,p+6)==834145 ? 4 : a==1882726&&ib_p3(src,p+3)==1636213&&ib_p3(src,p+6)==1669729 ? 4 : a==1735285&&ib_p3(src,p+3)==1815277&&ib_p3(src,p+6)==1913075 ? 4 : a==1833061&&ib_p3(src,p+3)==1570412&&ib_p3(src,p+6)==1784419 ? 16 : a==1602150&&ib_p3(src,p+3)==1896692&&ib_p3(src,p+6)==1636217 ? 4 : a==1814766&&ib_p3(src,p+3)==1784303&&ib_p3(src,p+6)==1848037 ? 128 : a==1913575&&ib_p3(src,p+3)==1814770&&ib_p3(src,p+6)==1800164 ? 8 : 0) :
  l==10 ? (let t=ib_p3(src,p+3),u=ib_p3(src,p+6),c=ints_get(src,p+9,-1) in
    a==1833061&&t==1570412&&u==1732855&&c==116 ? 16 :
    a==1735781&&t==1699828&&u==1931250&&c==112 ? 256 :
    a==1913575&&t==1815268&&u==899572&&c==52 ? 8192 :
    a==1962734&&t==1915366&&u==1604193&&c==116 ? 1 :
    a==1913587&&t==1636339&&u==1849323&&c==116 ? 16 :
    a==1602290&&t==1734244&&u==1603054&&c==116 ? 1 : 0) :
  l==12 ? (a==1798893&&ib_p3(src,p+3)==1569382&&ib_p3(src,p+6)==1669475&&ib_p3(src,p+9)==1669729 ? 4 : 0) :
  l==13 ? (a==1832547&&ib_p3(src,p+3)==1570275&&ib_p3(src,p+6)==1913575&&ib_p3(src,p+9)==1799412&&ints_get(src,p+12,-1)==101 ? 128 : a==1833061&&ib_p3(src,p+3)==1570412&&ib_p3(src,p+6)==1669475&&ib_p3(src,p+9)==1669729&&ints_get(src,p+12,-1)==49 ? 16 : 0) :
  l==15 ? (a==1832547&&ib_p3(src,p+3)==1570275&&ib_p3(src,p+6)==1814766&&ib_p3(src,p+9)==1784303&&ib_p3(src,p+12)==1848037 ? 128 : 0) : 0;
/// Updates state for inventory-builder scan eff.
fn ib_scan_eff(s:ints,src:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==30 ? (tk==20 ? ints_set(s,20,31) : ints_set(s,0,0)) :
  st==31 ? (tk==21 ? ib_set2(s,20,ints_get(s,ib_d3(s,915011),-1),ib_d3(s,915011),0) : tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ints_set(s,0,0) : ints_set(ints_set(s,ib_d3(s,915010),ints_get(s,ib_d3(s,915010),-1)|b),20,32)) : ints_set(s,0,0)) :
  st==33 ? (tk==1 ? (let b=ib_eff_bit(src,tp,tl) in b==0 ? ints_set(s,0,0) : ints_set(ints_set(s,ib_d3(s,915010),ints_get(s,ib_d3(s,915010),-1)|b),20,32)) : ints_set(s,0,0)) :
  tk==22 ? ints_set(s,20,33) : tk==21 ? ib_set2(s,20,ints_get(s,ib_d3(s,915011),-1),ib_d3(s,915011),0) : ints_set(s,0,0);
// Native enum table & exhaustive match lowering (state 916200..917499)
// 916200=ec(<=16) 916201=vc(<=64) 916202=cur_ei 916203=cur_tag 916204=md(<=16)
// 916210+4*ei=(np,nl,start_vi,count)  916280+4*vi=(np,nl,eid,tag)  916550+4*md=(subj,eid,seen,cnt)
/// Computes inventory-builder find variable step.
fn ib_find_var_step(found:int,k:int,s:ints,src:ints,pl:int) -> int =
  found>=0 ? found :
  let p=pl/1048576,l=pl%1048576,vb=ib_d3(s,916280)+4*k,vl=ints_get(s,vb+1,-1) in
  vl==l&&ib_eq(src,ints_get(s,vb,-1),vl,p,l) ? k : -1;
/// Runs iteration for inventory-builder find variable.
fn ib_find_var(s:ints,src:ints,p:int,l:int) -> int =
  let vc=ints_get(s,ib_d3(s,916201),-1) in
  vc<=0 ? -1 : iterate(ib_find_var_step,vc,-1,s,src,p*1048576+l);
/// Updates state for inventory-builder enum add variable.
fn ib_enum_add_var(s:ints,tp:int,tl:int) -> ints =
  let vc=ints_get(s,ib_d3(s,916201),-1),ei=ints_get(s,ib_d3(s,916202),-1),tg=ints_get(s,ib_d3(s,916203),-1),eb=ib_d3(s,916210)+4*ei in
  vc>=64||tg>=60 ? ints_set(s,0,0) :
  ints_set(ib_set2(ib_s4(ib_set2(s,ib_d3(s,916201),vc+1,ib_d3(s,916203),tg+1),ib_d3(s,916280)+4*vc,tp,tl,ei,tg),eb+3,ints_get(s,eb+3,-1)+1,0,1),20,43);
/// Computes updated state for inventory-builder scan enum.
fn ib_scan_enum(s:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  st==41 ? (
    tk==1 ? (let ec=ints_get(s,ib_d3(s,916200),-1) in
      ec>=16 ? ints_set(s,0,0) :
      ib_s4(ib_set2(ib_set2(s,ib_d3(s,916200),ec+1,ib_d3(s,916202),ec),ib_d3(s,916203),0,21,1),ib_d3(s,916210)+4*ec,tp,tl,ints_get(s,ib_d3(s,916201),-1),0)) :
    tk==61 ? ints_set(s,20,42) :
    tk==24 ? ints_set(s,20,0) : s
  ) :
  st==42 ? (
    tk==1 ? ib_enum_add_var(s,tp,tl) :
    tk==62 ? ints_set(s,20,0) :
    tk==22 ? s : s
  ) :
  (tk==22 ? ints_set(s,20,42) : tk==62 ? ints_set(s,20,0) : s);
/// Updates state for inventory-builder scan declaration.
fn ib_scan_decl(s:ints,st:int,tk:int,tp:int,tl:int) -> ints =
  let d=ints_get(s,21,-1) in
  st==40 ? (tk==20 ? ints_set(s,21,d+1) : tk==21 ? ints_set(s,21,d>0 ? d-1 : 0) : tk==24&&d==0 ? ints_set(s,20,0) : s) :
  ib_scan_enum(s,st,tk,tp,tl);
/// Computes updated state for inventory-builder scan token continue.
fn ib_scan_tok_go(s:ints,src:ints,ti:int,st:int,tk:int,tp:int) -> ints =
  let tl=ints_get(s,ib_d3(s,915227),-1), fc=ints_get(s,ib_d3(s,915228),-1), fb=ints_get(s,ib_d3(s,915229),-1) in (st>=40 ? ib_scan_decl(s,st,tk,tp,tl) :
  st>=30 ? ib_scan_eff(s,src,st,tk,tp,tl) :
  st>=20 ? ib_scan_rec(s,src,st,tk,tp,tl) :
  st==0 ? (tk==10&&fc<ib_fcap(s) ? ints_set(ib_set2(s,fb+2,0,fb+6,0),20,1) : (tk>=50&&tk<=52)||tk==66 ? ints_set(ib_s4(s,ib_d3(s,915000),tk==66?4:tk-49,ints_get(s,ib_d3(s,915001),-1)+1,1,0),20,20) : tk==53 ? ints_set(s,20,30) : tk==54 ? ints_set(ints_set(s,21,0),20,40) : tk==55 ? ints_set(ints_set(s,21,0),20,41) : tk==24 ? s : ints_set(s,0,0)) :
  st==1 ? (tk==1 ? ib_fn_reg(s,src,fc,fb,tp,tl) : ints_set(s,0,0)) :
  ib_scan_lo((let _s915223=s in ints_set(ints_set(ints_set(ints_set(_s915223,ib_d3(_s915223,915223),tl),ib_d3(_s915223,915224),fc),ib_d3(_s915223,915225),fb),ib_d3(_s915223,915226),ints_get(s,fb+2,-1))),src,ti,st,tk,tp));

/// Computes updated state for inventory-builder scan token.
fn ib_scan_tok(s:ints,ti:int,src:ints) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  let ln=ints_len(s),st=ints_get(s,20,-1),fc=ints_get(s,5,-1),tb=(ln==4194304?2170000:ln==2097152?1080000:520000)+3*ti,tk=ints_get(s,tb,-1) in
  let fb=(ln==4194304&&fc>=4096)?1600000+48*(fc-4096):(ln==4194304&&fc>=1024)?3530000+48*(fc-1024):(ln==2097152&&fc>=1024)?850000+48*(fc-1024):(ln==4194304?1930000:ln==2097152?904288:380000)+48*fc in
  st==9 ? ib_scan_st9_go((let _s915222=s in ints_set(_s915222,ib_d3(_s915222,915222),ints_get(s,28,-1))),tk,ti,fb,fc,ints_get(s,21,-1)) :
  ib_scan_tok_go((let _s915227=s in ints_set(ints_set(ints_set(_s915227,ib_d3(_s915227,915227),ints_get(s,tb+2,-1)),ib_d3(_s915227,915228),fc),ib_d3(_s915227,915229),fb)),src,ti,st,tk,ints_get(s,tb+1,-1));
/// Computes inventory-builder find function step.
fn ib_find_fn_step(found:int,fi:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fb=ib_fb(s,fi),l=ints_get(s,23,-1) in
  ints_get(s,fb+1,-1)==l&&ib_eq(src,ints_get(s,fb,-1),l,ints_get(s,22,-1),l) ? fi : -1;
/// Runs iteration for inventory-builder find function continue.
fn ib_find_fn_go(s:ints,src:ints) -> int =
  let r=ib_ht_find(s,src,ints_get(s,22,-1),ints_get(s,23,-1)) in
  r!=-2 ? r : iterate(ib_find_fn_step,ints_get(s,5,-1),-1,s,src);

/// Computes inventory-builder find param step.
fn ib_find_param_step(found:int,k:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let fi=ints_get(s,10,-1),p=ints_get(s,22,-1),l=ints_get(s,23,-1),bl=ints_get(s,ib_pf_at(s,fi,k,2),-1) in
  bl==l&&ib_eq(src,ints_get(s,ib_pf_at(s,fi,k,1),-1),bl,p,l) ? k : -1;
/// Runs iteration for inventory-builder find param continue.
fn ib_find_param_go(s:ints,src:ints) -> int =
  let fi=ints_get(s,10,-1),fb=ib_fb(s,fi) in
  iterate(ib_find_param_step,ints_get(s,fb+2,-1),-1,s,src);

/// Computes inventory-builder find env step.
fn ib_find_env_step(found:int,i:int,s:ints,src:ints) -> int =
  found>=0 ? found :
  let esp=ints_get(s,16,-1),p=ints_get(s,22,-1),l=ints_get(s,23,-1),eb=ib_d1(s,460000)+3*(esp-1-i),bl=ints_get(s,eb+1,-1) in
  bl==l&&ib_eq(src,ints_get(s,eb,-1),bl,p,l) ? ints_get(s,eb+2,-1) : -1;
/// Runs iteration for inventory-builder find env continue.
fn ib_find_env_go(s:ints,src:ints) -> int =
  let esp=ints_get(s,16,-1),r=iterate(ib_find_env_step,esp,-1,s,src) in
  r>0 ? r : 0;

/// Updates state for inventory-builder queue function continue.
fn ib_queue_fn_go(s:ints,fi:int,fb:int,qc:int) -> ints =
  fi<0||fi>=ints_get(s,5,-1) ? ints_set(s,0,0) :
  ints_get(s,fb+6,-1)==1 ? s :
  qc>=ib_fcap(s) ? ints_set(s,0,0) :
  ints_set(ib_set2(s,fb+6,1,ib_q(s,qc),fi),6,qc+1);

/// Computes updated state for inventory-builder queue function.
fn ib_queue_fn(s:ints,fi:int) -> ints =
  ib_queue_fn_go(s,fi,ib_fb(s,fi),ints_get(s,6,-1));
/// Updates state for inventory-builder vpush.
fn ib_vpush(s:ints,r:int) -> ints =
  let sp=ints_get(s,14,-1) in
  sp>=(ints_len(s)==4194304?32000:ints_len(s)==2097152?16384:8192) ? ints_set(s,0,0) : ib_set2(s,ib_d2(s,488000)+sp,r,14,sp+1);

/// Updates state for inventory-builder opush.
fn ib_opush(s:ints,tag:int,a1:int,a2:int,a3:int) -> ints =
  let sp=ints_get(s,15,-1),at=ib_op_at(s,sp) in
  sp>=(ints_len(s)==4194304?4096:1024) ? ints_set(s,0,0) :
  ints_set(ib_s4(s,at,tag,a1,a2,a3),15,sp+1);

/// Updates state for inventory-builder zero at.
fn ib_zero_at(s:ints,k:int,base:int) -> ints = ints_set(s,base+k,0);
/// Updates state for inventory-builder set 2 slots.
fn ib_s2(s:ints,o:int,a:int,b:int) -> ints = ints_set(ints_set(s,o,a),o+1,b);
/// Updates state for inventory-builder set 3 slots.
fn ib_s3(s:ints,o:int,a:int,b:int,c:int) -> ints = ints_set(ib_s2(s,o,a,b),o+2,c);
/// Updates state for inventory-builder set 4 slots.
fn ib_s4(s:ints,o:int,a:int,b:int,c:int,d:int) -> ints = ib_s2(ib_s2(s,o,a,b),o+2,c,d);

/// Computes updated state for inventory-builder row allocate.
fn ib_row_alloc(s:ints,t:int,w1:int,w2:int,w3:int,w4:int) -> ints =
  let nr=ints_get(s,17,-1),oc=ints_get(s,8,-1),
      ef=(t>=62&&t<=156)||(t>=160&&t<=162)||(t>=170&&t<=175)||((t>=3&&t<=15||t>=47&&t<=53)&&((w1>0&&w1<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+w1,-1)!=0)||(t!=6&&t!=15&&w2>0&&w2<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+w2,-1)!=0)))||(t==16&&((w1>0&&w1<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+w1,-1)!=0)||(w2>0&&w2<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+w2,-1)!=0)||(w3>0&&w3<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+w3,-1)!=0))) ? 1 : 0 in
  ints_get(s,0,-1)!=1 ? ints_set(s,0,0) : nr>=(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192) ? ints_set(s,0,-101) : oc+11>(ints_len(s)==4194304?1200000:ints_len(s)==2097152?768000:375000) ? ints_set(s,0,-102) :
  ib_vpush(ints_set(ints_set(ib_set2(
    ib_s4(ib_s2(ints_set(ib_s4(s,oc,t,w1,w2,w3),(oc)+4,w4),oc+5,0,0),oc+7,0,0,0,0),
    17,nr+1,9,ints_get(s,9,-1)+1),8,oc+11),ib_d1(s,473300)+nr+1,ef),nr+1);
/// Computes updated state for inventory-builder rap.
fn ib_rap(s:ints,v:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,2)),t,w1,w2,0,0));
/// Computes updated state for inventory-builder rapk.
fn ib_rapk(s:ints,v:int,k:int,t:int,w1:int,w2:int) -> ints = (ib_row_alloc((ib_vp(s,v,k)),t,w1,w2,0,0));
/// Computes updated state for inventory-builder rap3w.
fn ib_rap3w(s:ints,v:int,t:int,w1:int,w2:int,w3:int) -> ints = ib_row_alloc(ib_vp(s,v,3),t,w1,w2,w3,0);
// Decimal literal -> 8 little-endian bytes at row+3..row+10 (native & and >>)
/// Computes updated state for inventory-builder decode carry.
fn ib_dec_carry(s:ints,k:int,base:int) -> ints =
  let v=10*ints_get(s,base+k,-1)+ints_get(s,24,-1) in
  ib_set2(s,base+k,v&255,24,v>>8);

/// Updates state for inventory-builder decode digit.
fn ib_dec_digit(s:ints,i:int,src:ints,start:int) -> ints =
  let d=ints_get(src,start+i,48)-48,base=ints_get(s,25,-1) in
  iterate(ib_dec_carry,8,ints_set(s,24,d),base);

/// Updates state for inventory-builder emit integer continue.
fn ib_emit_int_go(s:ints,src:ints,p:int,l:int,oc:int) -> ints =
  ints_get(s,0,-1)!=1 ? s : iterate(ib_dec_digit,l,ints_set(s,25,oc+3),src,p);


// Operator precedence & reduction


/// Computes updated state for inventory-builder let binding seq step.
fn ib_let_seq_step(s:ints,k:int,esp:int) -> ints =
  let r=ints_get(s,ib_d1(s,460000)+3*(esp-1-k)+2,-1),vsp=ints_get(s,14,-1) in
  ints_get(s,0,-1)!=1||r<1||r>=(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)||ints_get(s,ib_d1(s,473300)+r,-1)==0||vsp<1 ? s :
  ib_row_alloc(ib_vpop(s,vsp),160,r,ib_vt(s,vsp),0,0);
/// Updates state for inventory-builder reduce continue.
fn ib_reduce_go(s:ints,min_prec:int,osp:int,vsp:int,tag:int,a1:int) -> ints =
  let a2=ints_get(s,ib_d3(s,915230),-1) in (let b1=tag==1&&a2>=min_prec,b6=tag==6&&min_prec<=0,bf=(tag==12||tag==13)&&min_prec<=0,want=b1 ? 2 : tag==2||b6||bf ? 1 : 0 in
  want>0&&vsp<want ? ints_set(s,0,0) :
  b1 ? ib_rap(ib_opop(s,osp),vsp,(a1>=36&&a1<=38 ? a1-33 : a1>=32&&a1<=35 ? a1-25 : a1>=30&&a1<=31 ? a1-19 : a1>=28&&a1<=29 ? 42-a1 : a1==40 ? 49 : a1==41 ? 52 : a1==42 ? 47 : a1==43 ? 48 : a1==44 ? 50 : a1==45 ? 51 : a1==46 ? 53 : 0),ints_get(s,ib_d2(s,488000)+vsp-2,-1),ib_vt(s,vsp)) :
  tag==2 ? (ib_row_alloc((ib_vpop(ib_opop(s,osp),vsp)),(a1==37 ? 6 : 15),(ib_vt(s,vsp)),0,0,0)) :
  b6 ? ib_row_alloc(ib_vpop(ib_opop(s,osp),vsp),16,a1,a2,ib_vt(s,vsp),0) :
  bf ? ib_emit_fld_set(ib_vpop(ib_opop(s,osp),vsp),a1,(tag==13 ? ints_get(s,ib_op_at(s,osp-1)+3,-1) : 0),a2,ib_vt(s,vsp)) :
  tag==20&&min_prec<=0 ? (vsp<1 ? ints_set(s,0,0) : ib_row_alloc(ib_vpop(ib_opop(s,osp),vsp),171,ib_vt(s,vsp),0,0,0)) :
  tag==8&&min_prec==0 ? (let esp=ints_get(s,16,-1),n=esp-a1 in
    ints_set(n>0 ? iterate(ib_let_seq_step,n,ib_opop(s,osp),esp) : ib_opop(s,osp),16,a1)) : s);

/// Computes inventory-builder can reduce.
fn ib_can_reduce(s:ints,min_prec:int) -> int =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1) in
  ints_get(s,0,-1)==1&&osp>0&&((ints_get(s,at,-1)==1&&ints_get(s,at+2,-1)>=min_prec)||ints_get(s,at,-1)==2||((ints_get(s,at,-1)==6||ints_get(s,at,-1)==12||ints_get(s,at,-1)==13||ints_get(s,at,-1)==20)&&min_prec<=0)||(ints_get(s,at,-1)==8&&min_prec==0)) ? 1 : 0;
/// Computes updated state for inventory-builder reduce step.
fn ib_reduce_step(s:ints,k:int,min_prec:int) -> ints = (let osp=ib_g(s,15),at=ib_op_at(s,osp-1) in
  ints_get(s,0,-1)!=1||osp<=0 ? s :
  ib_reduce_go((let _s915230=s in ints_set(_s915230,ib_d3(_s915230,915230),ints_get(s,at+2,-1))),min_prec,osp,ints_get(s,14,-1),ints_get(s,at,-1),ints_get(s,at+1,-1)));
/// Computes updated state for inventory-builder reduce deep.
fn ib_reduce_deep(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? iterate(ib_reduce_step,(ints_len(s)==4194304?1984:448),s,min_prec) : s;
/// Computes updated state for inventory-builder reduce tail.
fn ib_reduce_tail(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_deep(iterate(ib_reduce_step,60,s,min_prec),min_prec) : s;
/// Computes updated state for inventory-builder reduce rest.
fn ib_reduce_rest(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_tail(iterate(ib_reduce_step,3,s,min_prec),min_prec) : s;
/// Computes updated state for inventory-builder reduce.
fn ib_reduce(s:ints,min_prec:int) -> ints =
  ib_can_reduce(s,min_prec)==1 ? ib_reduce_rest(ib_reduce_step(s,0,min_prec),min_prec) : s;

// Call emission on ')'
/// Updates state for inventory-builder copy arg.
fn ib_copy_arg(s:ints,k:int,base:int,vbase:int) -> ints =
  ints_set(s,base+k,ints_get(s,vbase+k,-1));

/// Computes updated state for inventory-builder emit call second extension row.
fn ib_emit_call_ext2(s:ints,argc:int,oc2:int,vb:int) -> ints =
  let nr=ints_get(s,17,-1),oc3=oc2+11 in
  argc<=18 ? s :
  iterate(ib_copy_arg,argc-18,ints_set(ib_set2(iterate(ib_zero_at,11,s,oc3),17,nr+1,9,ints_get(s,9,-1)+1),8,oc3+11),oc3+1,vb+18);

/// Computes updated state for inventory-builder emit call ext.

/// Emits extended call rows for inventory-builder call expressions.
fn ib_emit_call_ext(s:ints,argc:int,oc:int,vb:int) -> ints =
  let nr=ints_get(s,17,-1),oc2=oc+11,rows=argc>18?2:1,c2=argc>18?10:argc-8 in
  ints_get(s,0,-1)!=1||argc<=8 ? s :
  nr+rows>(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192) ? ints_set(s,0,-101) : oc2+11*rows>(ints_len(s)==4194304?1200000:ints_len(s)==2097152?768000:375000) ? ints_set(s,0,-102) :
  ib_emit_call_ext2(iterate(ib_copy_arg,c2,ints_set(ib_set2(iterate(ib_zero_at,11,s,oc2),17,nr+1,9,ints_get(s,9,-1)+1),8,oc2+11),oc2+1,vb+8),argc,oc2,vb);

/// Computes updated state for inventory-builder emit call continue.
fn ib_emit_call_go(s:ints,argc:int,oc:int,vb:int) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  let c1=argc<=8 ? argc-1 : 7 in
  ib_emit_call_ext(iterate(ib_copy_arg,c1,s,oc+4,vb+1),argc,oc,vb);

/// Updates state for inventory-builder f255.
fn ib_f255(s:ints,k:int,b:int) -> ints = ints_set(s,b+k,255);
/// Computes updated state for inventory-builder f255 continue.
fn ib_f255_go(s:ints,n:int,oc:int) -> ints = iterate(ib_f255,n,s,oc+3);
/// Computes updated state for inventory-builder f255 n.
fn ib_f255_n(s:ints,n:int) -> ints = let oc=ib_g(s,8) in ib_f255_go((ib_row_alloc(s,2,0,0,0,0)),n,oc);

/// Updates state for inventory-builder u12v.
fn ib_u12v(s:ints,vsp:int,k:int,v:int) -> ints = ib_emit_u12(ints_set(s,14,vsp-k),v);

/// Updates state for inventory-builder emit ck27.
fn ib_emit_ck27(s:ints,a0:int,a1:int,a2:int,r0:int,vsp:int) -> ints =
  ib_rap3w(ib_rapk(ib_rapk(ib_rapk(ib_rapk(ib_rapk(ib_rapk(ib_rap3w(ib_rap3w(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_rapk(ib_u12v(ib_rapk(ib_rapk(ib_f255_n(ints_set(s,14,(vsp)-(3)),4),vsp,3,36,a0,r0),vsp,3,36,a1,r0),vsp,3,31),vsp,3,36,a2,r0+3),vsp,3,32),vsp,3,36,a2,r0+5),vsp,3,0),vsp,3,11,r0+6,r0+7),vsp,16,r0+8,r0+1,r0+2),vsp,16,r0+8,r0+2,r0+1),vsp,3,11,r0+4,r0+7),vsp,3,4,r0+5,r0+4),vsp,3,38,r0+9,r0+4),vsp,3,27,r0+10,r0+12),vsp,3,37,r0+13,r0+14),vsp,3,36,r0+15,r0),vsp,16,r0+11,r0+9,r0+16);


/// Updates state for inventory-builder ck21 set.
fn ib_ck21_s(s:ints,i:int,oc:int,vb:int) -> ints = ints_set(s,oc+5+i,ib_g(s,vb+3+i));
/// Computes updated state for inventory-builder emit ck21.
fn ib_emit_ck21(s:ints,vsp:int,vb:int,oc:int,argc:int) -> ints =
  let a1=argc>=1&&argc<=8?ints_get(s,vb,-1):0,
      a2=argc>=2&&argc<=8?ints_get(s,vb+1,-1):0,
      a3=argc>=3&&argc<=8?ints_get(s,vb+2,-1):0,
      s0=ib_row_alloc(ints_set(s,14,vsp-argc),42,argc,a1,a2,a3) in
  argc>=4&&argc<=8 ? iterate(ib_ck21_s,argc-3,s0,oc,vb) : s0;
/// Updates state for inventory-builder ck18 continue.
fn ib_ck18_go(s:ints,ck:int,vsp:int,a0:int,a1:int,rs:int) -> ints =
  ck==18 ? ib_rap(ib_rap(ib_rap(s,vsp,37,a0,a1),vsp,36,a0,a1),vsp,4,rs,rs+1) :
  ck==20||ck==22||ck==24 ? ib_rap(ib_f255_n(ints_set(ib_rap(s,vsp,ck==20?3:ck==22?4:5,a0,a1),14,vsp-2),4),vsp,36,rs,rs+1) :
  ints_set(s,0,0);
/// Updates state for inventory-builder emit ck2568.
fn ib_emit_ck2568(s:ints,ck:int,a0:int,a1:int,r0:int,vsp:int) -> ints =
  ck>=25&&ck<=26 ? (ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_u12v(ib_rap(ib_u12v(ib_rap(ib_f255_n(ints_set(s,14,(vsp)-(2)),4),vsp,36,a0,r0),vsp,2,31),vsp,36,a1,r0+2),vsp,2,32),vsp,4,r0+4,r0+3),vsp,36,r0+5,r0+2),vsp,(ck==25?27:38),r0+1,r0+3),vsp,(ck==25?38:27),r0+1,r0+6),vsp,37,r0+7,r0+8),vsp,36,r0+9,r0)) :
  (ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_rap(ib_u12v(ib_f255_n(ints_set(ib_f255_n(ints_set(s,14,(vsp)-(2)),4),14,vsp-2),2),vsp,2,16),vsp,36,a0,r0+1),vsp,36,a0,r0),vsp,27,r0+4,r0+2),vsp,36,a1,r0+1),vsp,36,a1,r0),vsp,27,r0+7,r0+2),vsp,5,r0+3,r0+6),vsp,5,r0+3,r0+8),vsp,5,r0+5,r0+6),vsp,5,r0+5,r0+8),vsp,27,r0+9,r0+2),vsp,36,r0+10,r0+1),vsp,36,r0+11,r0+1),vsp,3,r0+13,r0+14),vsp,3,r0+16,r0+15),vsp,27,r0+17,r0+2),vsp,27,r0+10,r0+2),vsp,27,r0+11,r0+2),vsp,3,r0+12,r0+19),vsp,3,r0+21,r0+20),vsp,3,r0+22,r0+18));

// Interprocedural effect-flag propagation (t==19 / iterate step_fn).
// FN_EFF[fi] lives at s[472256+fi] (fi in 0..1023), changed flag at s[473280].
/// Computes inventory-builder find function at step.
fn ib_find_fn_at_step(found:int,fi:int,s:ints,src:ints,pl:int) -> int =
  found>=0 ? found :
  let tp=pl/1048576,tl=pl%1048576,fb=ib_fb(s,fi) in
  ints_get(s,fb+1,-1)==tl&&ib_eq(src,ints_get(s,fb,-1),tl,tp,tl) ? fi : -1;
/// Runs iteration for inventory-builder find function at.
fn ib_find_fn_at(s:ints,src:ints,tp:int,tl:int) -> int =
  let r=ib_ht_find(s,src,tp,tl) in
  r!=-2 ? r : iterate(ib_find_fn_at_step,ints_get(s,5,-1),-1,s,src,tp*1048576+tl);
/// Computes inventory-builder eff direct token.
fn ib_eff_direct_tok(acc:int,k:int,s:ints,src:ints,b0:int) -> int =
  acc!=0 ? 1 :
  let ti=b0+k, tb=ib_d2(s,520000)+3*ti in
  ints_get(s,tb,-1)==1 && ints_get(s,tb+2,-1)>=6 && ti+1<ints_get(s,2,-1) && ints_get(s,tb+3,-1)==20 ?
    (let ck=ib_builtin(src,ints_get(s,tb+1,-1),ints_get(s,tb+2,-1)) in (ck>=31&&ck<=125)||(ck>=127&&ck<=139) ? 1 : 0) : 0;
/// Computes updated state for inventory-builder eff initialize function.
fn ib_eff_init_fn(s:ints,fi:int,src:ints) -> ints =
  let fb=ib_fb(s,fi), b0=ints_get(s,fb+4,-1), b1=ints_get(s,fb+5,-1),
      ef=(b0>0&&b1>=b0) ? iterate(ib_eff_direct_tok,b1-b0+1,0,s,src,b0) : 0 in
  ef!=0 ? ib_set2(s,ib_fe(s,fi),1,ib_d1(s,473280),1) : ints_set(s,ib_fe(s,fi),0);
/// Computes inventory-builder eff prop token.
fn ib_eff_prop_tok(acc:int,k:int,s:ints,src:ints,b0:int) -> int =
  acc!=0 ? 1 :
  let ti=b0+k, tb=ib_d2(s,520000)+3*ti in
  ints_get(s,tb,-1)==1 && ti+1<ints_get(s,2,-1) && ints_get(s,tb+3,-1)==20 ?
    (let tp=ints_get(s,tb+1,-1), tl=ints_get(s,tb+2,-1), ck=ib_builtin(src,tp,tl) in
     ck==5||ck==30 ? (ti+2<ints_get(s,2,-1)&&ints_get(s,tb+6,-1)==1 ? (let cfi=ib_find_fn_at(s,src,ints_get(s,tb+7,-1),ints_get(s,tb+8,-1)) in cfi>=0&&ints_get(s,ib_fe(s,cfi),-1)!=0 ? 1 : 0) : 0) :
     ck>=2 ? 0 :
     let cfi=ib_find_fn_at(s,src,tp,tl) in
     cfi>=0 && ints_get(s,ib_fe(s,cfi),-1)!=0 ? 1 : 0) : 0;
/// Computes updated state for inventory-builder eff prop function.
fn ib_eff_prop_fn(s:ints,fi:int,src:ints) -> ints =
  ints_get(s,ib_fe(s,fi),-1)!=0 ? s :
  let fb=ib_fb(s,fi), b0=ints_get(s,fb+4,-1), b1=ints_get(s,fb+5,-1),
      ef=(b0>0&&b1>=b0) ? iterate(ib_eff_prop_tok,b1-b0+1,0,s,src,b0) : 0 in
  ef!=0 ? ib_set2(s,ib_fe(s,fi),1,ib_d1(s,473280),1) : s;
/// Updates state for inventory-builder eff prop pass.
fn ib_eff_prop_pass(s:ints,k:int,src:ints) -> ints =
  ints_get(s,ib_d1(s,473280),-1)==0 ? s :
  iterate(ib_eff_prop_fn,ints_get(s,5,-1),ints_set(s,ib_d1(s,473280),0),src);
/// Updates state for inventory-builder eff prop all.
fn ib_eff_prop_all(s:ints,src:ints) -> ints =
  iterate(ib_eff_prop_pass,16,iterate(ib_eff_init_fn,ints_get(s,5,-1),ints_set(s,ib_d1(s,473280),0),src),src);
/// Updates state for inventory-builder arg eff step.
fn ib_arg_eff_step(s:ints,k:int,vb:int,dst:int) -> ints =
  let ar=ints_get(s,vb+k,-1) in
  ar>0&&ar<(ints_len(s)==4194304?65536:ints_len(s)==2097152?32768:8192)&&ints_get(s,ib_d1(s,473300)+ar,-1)!=0 ? ints_set(s,dst,1) : s;
/// Updates state for inventory-builder emit call mark eff.
fn ib_emit_call_mark_eff(s:ints,callee:int,argc:int,vb:int) -> ints =
  let dst=ib_d1(s,473300)+ints_get(s,17,-1),
      s1=callee>=0&&callee<ib_fcap(s)&&ints_get(s,ib_fe(s,callee),-1)!=0 ? ints_set(s,dst,1) : s in
  argc>0 ? iterate(ib_arg_eff_step,argc,s1,vb,dst) : s1;
/// Updates state for inventory-builder emit call mid byte.
fn ib_emit_call_mid_b(s:ints,ck:int,callee:int,argc:int,vsp:int,vb:int) -> ints =
  let oc=ints_get(s,ib_d3(s,915231),-1), need=ints_get(s,ib_d3(s,915232),-1) in (need>0 ? (argc!=need ? ints_set(s,0,0) : (ck==2&&ints_get(s,0,-1)!=1 ? s :
  let a0=ints_get(s,vb,-1) in
  ck==2||ck==10||ck==16 ? ib_row_alloc(ints_set(s,14,(vsp)-(1)),ck==2?25:ck==10?44:31,a0,0,0,0) :
  ck==13||ck==29||(ck>=6&&ck<=9) ? (ib_row_alloc((ints_set(s,14,(vsp)-(2))),(ck==13?28:ck==29?43:ck==9?27:ck+30),a0,(ints_get(s,vb+1,-1)),0,0)) :
  ck==14||ck==17||ck>=3&&ck<=4||ck==12 ? (ib_row_alloc(ints_set(s,14,(vsp)-(3)),(ck==14?29:ck==17?32:ck==3?26:ck==12?45:23),a0,ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ints_set(s,0,0))) :
  ck==11 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(ib_f255_n(ib_vp(s,vsp,2),8),14,(vsp)-(2)),45,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,17,-1)+1,0)) :
  (ck>=18&&ck<=24 ? (ck==19||ck==23 ? (argc!=1 ? ints_set(s,0,0) : (let r=ints_get(s,17,-1)+1,s0=ib_rapk(ib_f255_n(ib_vpop(s,vsp),4),vsp,1,36,ints_get(s,vb,-1),r) in
  ck==19 ? ib_rapk(s0,vsp,1,4,r,r+1) : s0)) :
  argc!=2 ? ints_set(s,0,0) : ib_ck18_go(s,ck,vsp,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,17,-1)+1)) :
  ck>=25&&ck<=26||ck==28 ? (argc!=2 ? ints_set(s,0,0) : ib_emit_ck2568(s,ck,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,17,-1)+1,vsp)) :
  ck==27 ? (argc!=3 ? ints_set(s,0,0) : ib_emit_ck27(s,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,17,-1)+1,vsp)) :
  (ib_emit_call_go(ib_emit_call_mark_eff(ib_row_alloc(ints_set(s,14,(vsp)-(argc)),ck==5 ? 61 : ck==30 ? 46 : 19,ints_get(s,ib_fb(s,callee)+7,-1),argc,ints_get(s,vb,-1),0),callee,argc,vb),argc,oc,vb))));
/// Updates state for inventory-builder emit cli.
fn ib_emit_cli(s:ints,ck:int,argc:int,vsp:int,vb:int) -> ints =
  let eff=ints_get(s,ib_d3(s,915010),-1) in
  ck==31 ? (argc!=0 ? ints_set(s,0,0) : ib_row_alloc(s,62,0,0,0,0)) :
  ck==32 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),63,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==38 ? (argc!=1 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),69,ints_get(s,vb,-1),0,0,0)) :
  ck==33 ? (argc!=1||(eff&256)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),64,ints_get(s,vb,-1),0,0,0)) :
  ck==34 ? (argc!=1||(eff&8)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),65,ints_get(s,vb,-1),0,0,0)) :
  ck==35 ? (argc!=3||(eff&2)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),66,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==36 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),67,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==37 ? (argc!=4||(eff&1)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),68,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
  ck==39 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),70,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==40 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),71,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==41 ? (argc!=2||(eff&3)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),72,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==42 ? (argc!=1||(eff&64)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),73,ints_get(s,vb,-1),0,0,0)) :
  ck==43 ? (argc!=3||(eff&3)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),74,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==44 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),75,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==45 ? (argc!=3 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),76,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==46 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),77,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==47 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),78,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==48 ? (argc!=5||(eff&4)==0 ? ints_set(s,0,0) : (let a0=ints_get(s,vb,-1),a1=ints_get(s,vb+1,-1),a2=ints_get(s,vb+2,-1),a3=ints_get(s,vb+3,-1),a4=ints_get(s,vb+4,-1),oc=ints_get(s,8,-1) in ints_set(ib_row_alloc(ints_set(s,14,(vsp)-(5)),79,a0,a1,a2,a3),oc+5,a4))) :
  ck==49 ? (argc!=2||(eff&512)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),80,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==50 ? (argc!=0||(eff&1024)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(0)),81,0,0,0,0)) :
  ck==51 ? (argc!=3||(eff&2048)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),82,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==52 ? (argc!=4||(eff&4096)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),83,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
  ck==53 ? (argc!=2||(eff&176)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),84,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==54 ? (argc!=2||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),85,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
  ck==55 ? (argc!=3||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),86,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
  ck==56 ? (argc!=1||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),87,ints_get(s,vb,-1),0,0,0)) :
  ck==57 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),88,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==58 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),89,ints_get(s,vb,-1),0,0,0)) :
ck==59 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),90,ints_get(s,vb,-1),0,0,0)) :
ck==60 ? (argc!=0||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(s,91,0,0,0,0)) :
ck==61 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),92,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==62 ? (argc!=3||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),93,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==63 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),94,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==64 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),95,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==65 ? (argc!=5||(eff&4)==0 ? ints_set(s,0,0) : (let a0=ints_get(s,vb,-1),a1=ints_get(s,vb+1,-1),a2=ints_get(s,vb+2,-1),a3=ints_get(s,vb+3,-1),a4=ints_get(s,vb+4,-1),oc=ints_get(s,8,-1) in ints_set(ib_row_alloc(ints_set(s,14,(vsp)-(5)),96,a0,a1,a2,a3),oc+5,a4))) :
ck==66 ? (argc!=2||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),97,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==67 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),98,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==68 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),99,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==69 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),100,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==70 ? (argc!=4||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),101,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==71 ? (argc!=0||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(s,102,0,0,0,0)) :
ck==72 ? (argc!=3||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),103,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==73 ? (argc!=2||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),104,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==74 ? (argc!=2||(eff&128)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),105,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==75 ? (argc!=2||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),106,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==76 ? (argc!=4||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),107,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==77 ? (argc!=3||(eff&8)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),108,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==78 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),109,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==79 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),110,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==80 ? (argc!=2||(eff&64)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),111,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==81 ? (argc!=0 ? ints_set(s,0,0) : ib_row_alloc(s,112,0,0,0,0)) :
ck==82 ? (argc!=5||(eff&64)==0 ? ints_set(s,0,0) : (let a0=ints_get(s,vb,-1),a1=ints_get(s,vb+1,-1),a2=ints_get(s,vb+2,-1),a3=ints_get(s,vb+3,-1),a4=ints_get(s,vb+4,-1),oc=ints_get(s,8,-1) in ints_set(ib_row_alloc(ints_set(s,14,(vsp)-(5)),113,a0,a1,a2,a3),oc+5,a4))) :
ck==83 ? (argc!=2||(eff&64)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),114,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==84 ? (argc!=3||(eff&64)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),115,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==85 ? (argc!=0||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(s,116,0,0,0,0)) :
ck==86 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),117,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==87 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),118,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==88 ? (argc!=2||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),119,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==89 ? (argc!=0||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(s,120,0,0,0,0)) :
ck==90 ? (argc!=3||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),121,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==91 ? (argc!=4||(eff&7680)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),122,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==92 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),123,ints_get(s,vb,-1),0,0,0)) :
ck==93 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),124,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==94 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),125,ints_get(s,vb,-1),0,0,0)) :
ck==95 ? (argc!=2||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),126,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==96 ? (argc!=2||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),127,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==97 ? (argc!=3||(eff&54)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),128,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==98 ? (argc!=4||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),129,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==99 ? (argc!=4||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),130,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==100 ? (argc!=2||(eff&6)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),131,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==101 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),132,ints_get(s,vb,-1),0,0,0)) :
ck==102 ? (argc!=2||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),133,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==103 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),134,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==104 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),135,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==105 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),136,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==106 ? (argc!=2||(eff&7)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),137,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==107 ? (argc!=4||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),138,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==108 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),139,ints_get(s,vb,-1),0,0,0)) :
ck==109 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),140,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==110 ? (argc!=1||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),141,ints_get(s,vb,-1),0,0,0)) :
ck==111 ? (argc!=3||(eff&4)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),142,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==112 ? (argc!=3||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),143,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==113 ? (argc!=3||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),144,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==114 ? (argc!=3||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),145,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==115 ? (argc!=2||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),146,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==116 ? (argc!=2||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),147,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
ck==117 ? (argc!=3||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),148,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==118 ? (argc!=3||(eff&7984)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),149,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==119 ? (argc!=3||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),150,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
ck==120 ? (argc!=5||(eff&48)==0 ? ints_set(s,0,0) : (let a0=ints_get(s,vb,-1),a1=ints_get(s,vb+1,-1),a2=ints_get(s,vb+2,-1),a3=ints_get(s,vb+3,-1),a4=ints_get(s,vb+4,-1),oc=ints_get(s,8,-1) in ints_set(ib_row_alloc(ints_set(s,14,(vsp)-(5)),151,a0,a1,a2,a3),oc+5,a4))) :
ck==121 ? (argc!=4||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),152,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==122 ? (argc!=5||(eff&48)==0 ? ints_set(s,0,0) : (let a0=ints_get(s,vb,-1),a1=ints_get(s,vb+1,-1),a2=ints_get(s,vb+2,-1),a3=ints_get(s,vb+3,-1),a4=ints_get(s,vb+4,-1),oc=ints_get(s,8,-1) in ints_set(ib_row_alloc(ints_set(s,14,(vsp)-(5)),153,a0,a1,a2,a3),oc+5,a4))) :
ck==123 ? (argc!=1||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),154,ints_get(s,vb,-1),0,0,0)) :
ck==124 ? (argc!=4||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),155,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
ck==125 ? (argc!=4||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),156,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
 ck==127 ? (argc!=4||(eff&256)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),157,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
 ck==128 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),161,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==129 ? (argc!=3 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),162,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
 ck==130 ? (argc!=3 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(3)),163,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),0)) :
 ck==131 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),164,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==132 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),165,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==133 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),166,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==134 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),167,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==135 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),168,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==136 ? (argc!=2 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),169,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==137 ? (argc!=1||(eff&32)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(1)),173,ints_get(s,vb,-1),0,0,0)) :
 ck==138 ? (argc!=2||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(2)),174,ints_get(s,vb,-1),ints_get(s,vb+1,-1),0,0)) :
 ck==139 ? (argc!=4||(eff&48)==0 ? ints_set(s,0,0) : ib_row_alloc(ints_set(s,14,(vsp)-(4)),175,ints_get(s,vb,-1),ints_get(s,vb+1,-1),ints_get(s,vb+2,-1),ints_get(s,vb+3,-1))) :
  ints_set(s,0,0);
/// Updates state for inventory-builder emit string length.
fn ib_emit_str_len(s:ints,argc:int,vsp:int,vb:int) -> ints =
  argc!=1||vsp<1 ? ints_set(s,0,0) :
  let r=ints_get(s,vb,-1), nr=ints_get(s,17,-1), oc=ints_get(s,8,-1),
      rp=oc-11*(nr-r+1) in
  r<1||r>nr||ints_get(s,rp,-1)!=40 ? ints_set(s,0,0) :
  let l=ints_get(s,rp+2,-1) in
  ib_s2(ints_set(ib_row_alloc(ints_set(s,14,vsp-1),2,0,0,0,0),oc+5,l>>16),oc+3,l&255,(l>>8)&255);
/// Updates state for inventory-builder emit call.
fn ib_emit_call(s:ints,ck:int,callee:int,argc:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  (ck>=31&&ck<=125)||(ck>=127&&ck<=139) ? (vsp<argc ? ints_set(s,0,0) : ib_emit_cli(s,ck,argc,vsp,ib_d2(s,488000)+vsp-argc)) :
  ck==126 ? ib_emit_str_len(s,argc,vsp,ib_d2(s,488000)+vsp-argc) :
  vsp<argc||argc<1 ? ints_set(s,0,0) :
  ck==15 ? (ib_row_alloc((ints_set(s,14,(vsp)-(argc))),30,argc-1,0,0,0)) :
  let vb=ib_d2(s,488000)+vsp-argc,oc=ints_get(s,8,-1) in
  ck==21 ? ib_emit_ck21(s,vsp,vb,oc,argc) :
  argc>20 ? ints_set(s,0,0) :
  (ib_emit_call_mid_b((let _s915231=s in ints_set(ints_set(_s915231,ib_d3(_s915231,915231),oc),ib_d3(_s915231,915232),ck==2||ck==10||ck==16 ? 1 : ck==13||ck==29||(ck>=6&&ck<=9) ? 2 : ck>=3&&ck<=4||ck==12||ck==14||ck==17 ? 3 : 0)),ck,callee,argc,vsp,vb));

/// Computes updated state for inventory-builder emit u12.
fn ib_emit_u12(s:ints,v:int) -> ints =
  let oc=ints_get(s,8,-1) in
  ib_s2((ib_row_alloc(s,2,0,0,0,0)),oc+3,v&255,v>>8);

/// Returns whether inventory-builder ints is zero.
fn ib_ints_is_zero(s:ints,r:int) -> bool =
  let o=ints_get(s,8,-1)-11 in
  r==ints_get(s,17,-1)&&ints_get(s,o,-1)==2&&
  (ints_get(s,o+3,-1)|ints_get(s,o+4,-1)|ints_get(s,o+5,-1)|ints_get(s,o+6,-1)|ints_get(s,o+7,-1)|ints_get(s,o+8,-1)|ints_get(s,o+9,-1)|ints_get(s,o+10,-1))==0;

/// Updates state for inventory-builder ints close.
fn ib_ints_close(s:ints,base:int,nm:int,nnz:int,ti:int) -> ints =
  let osp=ints_get(s,15,-1),vsp=ints_get(s,14,-1) in
  vsp>=1024 ? ints_set(s,0,0) :
  ib_adv(ib_vpush(ib_opop(ints_set(ib_s2(s,base-2,nm,nnz),27,base+2*nnz),osp),0),ti+1,1);

/// Updates state for inventory-builder isave slot 1.
fn ib_isave_s1(s0:ints,z:bool,base:int,nz:int,m:int,r:int) -> ints = z ? s0 : ib_s2(s0,base+2*nz,m,r);
/// Updates state for inventory-builder ints save continue.
fn ib_ints_save_go(s:ints,close:int,ti:int,z:bool,nnz:int,nm:int) -> ints =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1),base=ints_get(s,at+1,-1),m=ints_get(s,at+2,-1),nz=ints_get(s,at+3,-1),vsp=ints_get(s,14,-1),r=ib_vt(s,vsp) in
  !z&&base+2*nz+2>=ib_d1(s,452000) ? ints_set(s,0,0) :
  close==0 ? ib_adv(ib_s2(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),at+2,nm,nnz),ti+1,0) :
  ib_ints_close(ib_isave_s1(ib_vpop(s,vsp),z,base,nz,m,r),base,nm,nnz,ti);
/// Computes updated state for inventory-builder ints save.
fn ib_ints_save(s:ints,close:int,ti:int) -> ints =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1),m=ints_get(s,at+2,-1),nz=ints_get(s,at+3,-1),r=ib_vt(s,ints_get(s,14,-1)),z=ib_ints_is_zero(s,r) in
  ib_ints_save_go(s,close,ti,z,z?nz:nz+1,m+1);
/// Updates state for inventory-builder vpop1.
fn ib_vpop1(s:ints) -> ints = ints_set(s,14,ib_g(s,14)-1);

/// Computes updated state for inventory-builder ints emit step.
fn ib_ints_emit_step(s:ints,j:int,base:int,idx:int) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  let vsp=ints_get(s,14,-1),acc=ib_vt(s,vsp),
      k=ints_get(s,base+2*j,-1),rv=ints_get(s,base+2*j+1,-1),rk=ints_get(s,17,-1)+1 in
  ib_row_alloc(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_u12(ib_vpop(s,vsp),k)),11,idx,rk,0,0)),16,rk+1,rv,acc,0);

/// Computes updated state for inventory-builder ints finalize bounds.
fn ib_ints_finish_bounds(s:ints,idx:int,def:int,m:int,acc:int) -> ints =
  let r0=ints_get(s,17,-1)+1 in
  ib_row_alloc(ib_vpop1(
    ib_row_alloc(ib_vpop1(
      ib_row_alloc(ib_vpop1(
        ib_row_alloc(ib_vpop1(
          ib_emit_u12(ib_vpop1(ib_emit_u12(s,0)),m)),
        7,idx,r0,0,0)),
      10,idx,r0+1,0,0)),
    14,r0+2,r0+3,0,0)),
  16,r0+4,def,acc,0);

/// Computes updated state for inventory-builder ints finalize continue after.
fn ib_ints_finish_go_after(s:ints,idx:int,def:int,m:int) -> ints =
  let vsp=ints_get(s,14,-1),acc=ib_vt(s,vsp) in
  ib_ints_finish_bounds(ib_vpop(s,vsp),idx,def,m,acc);


/// Computes updated state for inventory-builder ints finalize continue.
fn ib_ints_finish_go(s:ints,base:int,idx:int,def:int,m:int,nz:int) -> ints =
  ib_ints_finish_go_after(iterate(ib_ints_emit_step,nz,ib_emit_u12(s,0),base,idx),idx,def,m);

/// Updates state for inventory-builder ints finalize get.
fn ib_ints_finish_get(s:ints,base:int,m:int,nz:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  vsp<3 ? ints_set(s,0,0) :
  let idx=ints_get(s,ib_d2(s,488000)+vsp-2,-1),def=ib_vt(s,vsp),s0=ints_set(s,14,(vsp)-(3)) in
  m==0 ? ib_vpush(s0,def) : ib_ints_finish_go(s0,base,idx,def,m,nz);

// Expression parser steps (prefix & infix)
/// Updates state for inventory-builder parse iter.
fn ib_parse_iter(s:ints,src:ints,ti:int,ck:int) -> ints =
  let sfi=ib_find_fn_go(s,src) in
  sfi<0 ? ints_set(s,0,0) : ib_adv(ib_opush(ib_queue_fn(s,sfi),4,ck,sfi,0),ti+4,0);



/// Computes updated state for inventory-builder parse identifier continue.
fn ib_parse_ident_go(s:ints,src:ints,ti:int,tp:int,tl:int) -> ints =
  let nextk=ti+1<ints_get(s,12,-1) ? ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1) : 0 in
  nextk==61&&ib_find_struct(s,src,tp,tl)>=0 ? (let si=ib_find_struct(s,src,tp,tl) in
    (ints_get(s,ib_d3(s,915010),-1)&64)==0 ? ints_set(s,0,0) :
    let r4=ints_get(s,17,-1)+1,rp=r4+1 in
    ib_adv(ib_opush(ib_vpop1(ib_row_alloc(ib_vpop1(ib_emit_c64(s,4096)),73,r4,0,0,0)),22,si,rp,0),ti+2,0)) :
  nextk==20 ? (let ck=ib_builtin(src,tp,tl) in
  ck==5||ck==30 ? (
    ti+3>=ints_get(s,12,-1)||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)!=1||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+3),-1)!=22 ? ints_set(s,0,0) :
    ib_parse_iter(ib_s2(s,22,ints_get(s,ib_d2(s,520000)+(1)+3*(ti+2),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+2),-1)),src,ti,ck)
  ) :
  ck>=2 ? ib_adv(ib_opush(s,4,ck,0,0),ti+2,0) :
  let cfi=ib_find_fn_go(s,src) in
  cfi<0 ? ints_set(s,0,0) : ib_adv(ib_opush(ib_queue_fn(s,cfi),4,1,cfi,0),ti+2,0)) : (let er=ib_find_env_go(s,src) in
  er>0 ? ib_adv(ib_vpush(s,er),ti+1,1) :
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1) in
  osp>0&&ints_get(s,at,-1)==4&&ints_get(s,at+1,-1)==15&&ints_get(s,at+3,-1)==0&&(tl==4&&ib_p3(src,tp)==1979124&&ints_get(src,tp+3,-1)==116) ?
    ib_adv((ib_row_alloc(s,41,5,0,0,0)),ti+1,1) :
  let pi=ib_find_param_go(s,src),pr=pi>=0 ? ints_get(s,30+pi,-1) : 0 in
  pi<0 ? (let vi=ib_find_var(s,src,tp,tl) in vi<0 ? ints_set(s,0,0) : ib_adv(ib_emit_c64(s,ints_get(s,ib_d3(s,916280)+4*vi+3,-1)),ti+1,1)) :
  pr>0 ? ib_adv(ib_vpush(s,pr),ti+1,1) :
  ib_adv(ints_set(ib_row_alloc(s,1,pi,0,0,ints_get(s,ib_pf_at(s,ib_g(s,10),pi,0),-1)),30+pi,ints_get(s,17,-1)+1),ti+1,1));
/// Computes inventory-builder unesc byte.
fn ib_unesc_byte(c:int) -> int =
  c==110 ? 10 : c==114 ? 13 : c==116 ? 9 : c==48 ? 0 : c;

/// Updates state for inventory-builder copy literal step.
fn ib_copy_lit_step(s:ints,k:int,src:ints,sp:int,dp:int) -> ints =
  let c=ints_get(src,sp+k,0), esc=ints_get(s,25,-1), ol=ints_get(s,24,-1) in
  esc==1 ? ib_set2(ints_set(s,dp+ol,ib_unesc_byte(c)),24,ol+1,25,0) :
  c==92 ? ints_set(s,25,1) :
  ib_set2(s,dp+ol,c,24,ol+1);

/// Computes inventory-builder literal hash.
fn ib_lit_hash(s:ints,p:int,olen:int) -> int =
  ((olen*131)+ints_get(s,p,-1)*31+ints_get(s,p+(olen>>1),-1)*17+ints_get(s,p+olen-1,-1))&511;

/// Computes inventory-builder literal compare equal step.
fn ib_lit_eq_step(acc:int,k:int,s:ints,pa:int,pb:int) -> int =
  acc==0 ? 0 : (ints_get(s,pa+k,-1)==ints_get(s,pb+k,-1) ? 1 : 0);

/// Computes updated state for inventory-builder emit text dedup.
fn ib_emit_text_dedup(s1:ints,lcur:int,olen:int) -> ints =
  olen==0 ? ib_row_alloc(s1,40,0,0,0,0) :
  let h=ib_lit_hash(s1,ib_lp(s1)+lcur,olen), ent=ib_d3(s1,915100)+2*h,
      mo1=ints_get(s1,ent,-1), ml=ints_get(s1,ent+1,-1) in
  mo1>0&&ml==olen&&iterate(ib_lit_eq_step,olen,1,s1,ib_lp(s1)+(mo1-1),ib_lp(s1)+lcur)==1 ?
    ib_row_alloc(s1,40,mo1-1,olen,0,0) :
  ib_row_alloc(ints_set(ib_s2(s1,ent,lcur+1,olen),ib_d3(s1,917503),lcur+olen),40,lcur,olen,0,0);

/// Updates state for inventory-builder emit text.
fn ib_emit_text(s:ints,src:ints,tp:int,tl:int) -> ints =
  let raw_len=tl>=2 ? tl-2 : 0, lcur=ints_get(s,ib_d3(s,917503),-1) in
  lcur<0||lcur+raw_len>(ints_len(s)==4194304?400000:ints_len(s)==2097152?200000:131072) ? ints_set(s,0,0) :
  let s1=iterate(ib_copy_lit_step,raw_len,ib_set2(s,24,0,25,0),src,tp+1,ib_lp(s)+lcur),
      olen=ints_get(s1,24,-1) in
  ib_emit_text_dedup(s1,lcur,olen);

/// Updates state for inventory-builder pfx 17 continue.
fn ib_pfx_17_go(s:ints,ti:int,osp:int,at:int,base:int) -> ints =
  ti+1>=ints_get(s,12,-1)||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=20 ? ints_set(s,0,0) :
  osp>0&&ints_get(s,at,-1)==4&&ints_get(s,at+1,-1)==3&&ints_get(s,at+3,-1)==0&&base+4<ib_d1(s,452000) ?
    ib_adv(ib_opush(ib_s4(s,at,9,base,0,0),10,base,0,0),ti+2,0) :
  ib_adv(ib_opush(s,4,21,0,0),ti+2,0);

/// Computes updated state for inventory-builder pfx 21 continue.
fn ib_pfx_21_go(s:ints,ti:int,osp:int,at:int) -> ints =
  let tag=osp>0?ints_get(s,at,-1):0,a1=osp>0?ints_get(s,at+1,-1):0,a2=osp>0?ints_get(s,at+2,-1):0,a3=osp>0?ints_get(s,at+3,-1):0 in
  tag==10&&a2==0&&a3==0 ? ib_adv((osp>=2&&ints_get(s,ib_op_at(s,osp-2),-1)==9 ? ib_vpush(ib_opop(ib_s2(s,a1-2,0,0),osp),0) : (ib_row_alloc((ib_opop(ib_s2(s,a1-2,0,0),osp)),42,0,0,0,0))),ti+1,1) :
  tag==4&&a1==21&&a3==0 ? ib_adv((ib_row_alloc((ib_opop(s,osp)),42,0,0,0,0)),ti+1,1) :
  tag==4&&a1==31&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),31,0,0),ti+1,1) :
  tag==4&&a1==50&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),50,0,0),ti+1,1) :
  tag==4&&a1==60&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),60,0,0),ti+1,1) :
  tag==4&&a1==71&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),71,0,0),ti+1,1) :
  tag==4&&a1==81&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),81,0,0),ti+1,1) :
  tag==4&&a1==85&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),85,0,0),ti+1,1) :
  tag==4&&a1==89&&a3==0 ? ib_adv(ib_emit_call(ib_opop(s,osp),89,0,0),ti+1,1) :
  tag==4&&a1==1&&a3==0&&ints_get(s,ib_fb(s,a2)+2,-1)==0 ?
    ib_adv(ib_emit_call((ib_row_alloc((ib_opop(s,osp)),2,0,0,0,0)),1,a2,1),ti+1,1) : ints_set(s,0,0);
/// Computes updated state for inventory-builder pfx 21 byte.
fn ib_pfx_21_b(s:ints,ti:int,osp:int,at:int) -> ints =
  ib_pfx_21_go(s,ti,osp,at);
/// Computes updated state for inventory-builder struct pfx.
fn ib_struct_pfx(s:ints,src:ints,ti:int,tk:int,tp:int,tl:int) -> ints =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1),si=ints_get(s,at+1,-1),rp=ints_get(s,at+2,-1),ed=ints_get(s,12,-1) in
  tk==62 ? ib_adv(ib_vpush(ib_opop(s,osp),rp),ti+1,1) :
  tk==1&&ti+1<ed&&ints_get(s,ib_d2(s,520000)+3*(ti+1),-1)==23 ?
    (let fi=ib_find_sfld(s,src,si,tp,tl) in fi<0 ? ints_set(s,0,0) :
     ib_adv(ib_s4(s,at,23,si,rp,fi),ti+2,0)) :
  tk==60&&ti+1<ed&&ints_get(s,ib_d2(s,520000)+3*(ti+1),-1)==60 ?
    ib_adv(ib_s4(s,at,24,si,rp,0),ti+2,0) :
  ints_set(s,0,0);
/// Computes updated state for inventory-builder struct delim finalize.
fn ib_struct_delim_fin(s:ints,ti:int,tk:int,si:int,rp:int) -> ints =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1) in
  tk==22 ? ib_adv(ib_s4(s,at,22,si,rp,0),ti+1,0) :
  ib_adv(ib_vpush(ib_opop(s,osp),rp),ti+1,1);
/// Computes updated state for inventory-builder struct delim continue.
fn ib_struct_delim_go(s:ints,ti:int,tk:int,val:int) -> ints =
  let osp=ints_get(s,15,-1),at=ib_op_at(s,osp-1),tag=ints_get(s,at,-1),si=ints_get(s,at+1,-1),rp=ints_get(s,at+2,-1),fi=ints_get(s,at+3,-1) in
  ib_struct_delim_fin(
    tag==23 ? ib_vpop1(ib_emit_sset(s,rp,ints_get(s,ib_d3(s,913000)+8*fi+3,-1),val)) :
    (ints_get(s,ib_d3(s,916710)+4*si+3,-1)>0 ? iterate(ib_struct_copy_step,ints_get(s,ib_d3(s,916710)+4*si+3,-1),s,si,rp,val) : s),
    ti,tk,si,rp);
/// Updates state for inventory-builder struct delim.
fn ib_struct_delim(s:ints,ti:int,tk:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  vsp<1 ? ints_set(s,0,0) :
  ib_struct_delim_go(ib_vpop(s,vsp),ti,tk,ib_vt(s,vsp));
/// Computes updated state for inventory-builder parse pfx continue.
fn ib_parse_pfx_go(s:ints,src:ints,ti:int,tk:int,tp:int,tl:int) -> ints =
  let osp0=ints_get(s,15,-1) in
  osp0>0&&ints_get(s,ib_op_at(s,osp0-1),-1)==22 ? ib_struct_pfx(s,src,ti,tk,tp,tl) :
  tk>=2&&tk<=3||tk>=13&&tk<=14 ? ib_adv(tk==2?(let oc=ints_get(s,8,-1) in
  ib_emit_int_go((ib_row_alloc(s,2,0,0,0,0)),src,tp,tl,oc)):tk==3?ib_emit_text(s,src,tp,tl):(ib_row_alloc(s,(31-tk),0,0,0,0)),ti+1,1) :
  tk==1 ? (ib_parse_ident_go(ib_s2(s,22,tp,tl),src,ti,tp,tl)) :
  tk==20||tk==37||tk==39||tk==11 ? (tk==11 ? (ti+2>=ints_get(s,12,-1)||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=1||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)!=26 ? ints_set(s,0,0) : ib_adv(ib_opush(s,7,ints_get(s,16,-1),ints_get(s,ib_d2(s,520000)+(1)+3*(ti+1),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+1),-1)),ti+3,0)) :
  ib_adv(ib_opush(s,tk==20?3:2,tk==20?0:tk,tk==20?0:70,0),ti+1,0)) :
  tk==17 ? (let osp=ints_get(s,15,-1) in
  ib_pfx_17_go(s,ti,osp,ib_op_at(s,osp-1),ints_get(s,27,-1)+2)) :
  tk==56 ? ib_adv(ib_opush(s,15,0,0,0),ti+1,0) :
  tk==57 ? ib_adv(ib_opush(s,17,0,0,0),ti+1,0) :
  tk==58 ? ib_adv(ib_opush(s,18,0,0,0),ti+1,0) :
  tk==59 ? (let nt=(ti+1<ints_get(s,12,-1)?ints_get(s,ib_d2(s,520000)+3*(ti+1),-1):0) in
    nt==24||nt==62||nt==22||nt==21 ? ib_emit_break0(s,ti) :
    ib_adv(ib_opush(s,20,0,0,0),ti+1,0)) :
  tk==65 ? ib_adv(ib_row_alloc(s,172,0,0,0,0),ti+1,1) :
  tk==61 ? (let osp=ints_get(s,15,-1) in osp>0&&ints_get(s,ib_op_at(s,osp-1),-1)==17 ?
    ib_adv(ib_opush(ints_set(s,ib_op_at(s,osp-1),19),14,ints_get(s,16,-1),0,0),ti+1,0) :
    ib_adv(ib_opush(s,14,ints_get(s,16,-1),0,0),ti+1,0)) :
  tk==21 ? (let sp=ints_get(s,15,-1) in ib_pfx_21_b(s,ti,sp,ib_op_at(s,sp-1))) : ints_set(s,0,0);

/// Updates state for inventory-builder env push.
fn ib_env_push(s:ints,p:int,l:int,r:int) -> ints =
  let esp=ints_get(s,16,-1),at=ib_d1(s,460000)+3*esp in
  esp>=(ints_len(s)==4194304?2048:512) ? ints_set(s,0,0) : ints_set(ib_s3(s,at,p,l,r),16,esp+1);

/// Computes updated state for inventory-builder ep vpop.
fn ib_ep_vpop(s:ints,vsp:int,a2:int,a3:int) -> ints =
  ib_env_push(ib_vpop(s,vsp),a2,a3,ib_vt(s,vsp));

/// Updates state for inventory-builder infix dot.
fn ib_infix_dot(s:ints,src:ints,ti:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  vsp<1||ti+1>=ints_get(s,12,-1)||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=1 ? ints_set(s,0,0) :
  let fi=ib_find_fld(s,src,ints_get(s,ib_d2(s,520000)+(1)+3*(ti+1),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+1),-1)) in
  fi<0 ? ints_set(s,0,0) :
  let base=ib_vt(s,vsp),s0=ib_vpop(s,vsp) in
  ti+2<ints_get(s,12,-1)&&ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)==26 ? ib_adv(ib_opush(s0,12,base,fi,0),ti+3,0) :
  ib_adv(ib_emit_fld_get(s0,base,0,fi),ti+2,1);
/// Updates state for inventory-builder infix lbr.
fn ib_infix_lbr(s:ints,ti:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  vsp<1 ? ints_set(s,0,0) : ib_adv(ib_opush(ib_vpop(s,vsp),11,ib_vt(s,vsp),0,0),ti+1,0);
/// Updates state for inventory-builder delim rbr.
fn ib_delim_rbr(s:ints,src:ints,ti:int,osp:int,vsp:int,a1:int) -> ints =
  vsp<1||ti+2>=ints_get(s,12,-1)||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=60||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)!=1 ? ints_set(s,0,0) :
  let fi=ib_find_fld(s,src,ints_get(s,ib_d2(s,520000)+(1)+3*(ti+2),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+2),-1)) in
  fi<0 ? ints_set(s,0,0) :
  let idx=ib_vt(s,vsp),s0=ib_vpop(ib_opop(s,osp),vsp) in
  ti+3<ints_get(s,12,-1)&&ints_get(s,ib_d2(s,520000)+(0)+3*(ti+3),-1)==26 ? ib_adv(ib_opush(s0,13,a1,fi,idx),ti+4,0) :
  ib_adv(ib_emit_fld_get(s0,a1,idx,fi),ti+3,1);
/// Computes updated state for inventory-builder match arm finalize.
fn ib_match_arm_fin(sc:ints,md1:int,rc:int,ti:int) -> ints =
  ib_adv(ib_opush(ib_vpop1(sc),16,md1,rc,0),ti+3,0);
/// Computes updated state for inventory-builder match arm push.
fn ib_match_arm_push(s:ints,md1:int,subj:int,tg:int,is_last:int,ti:int) -> ints =
  is_last==1 ? ib_adv(ib_opush(s,16,md1,0,0),ti+3,0) :
  ib_match_arm_fin(ib_emit_rc(s,11,subj,tg),md1,ints_get(s,17,-1)+2,ti);
/// Updates state for inventory-builder match open v.
fn ib_match_open_v(s:ints,ti:int,vi:int,subj:int,md:int) -> ints =
  let eid=ints_get(s,ib_d3(s,916280)+4*vi+2,-1),tg=ints_get(s,ib_d3(s,916280)+4*vi+3,-1),cnt=ints_get(s,ib_d3(s,916210)+4*eid+3,-1),
      all=(1<<cnt)-1,bit=1<<tg,s1=ints_set(ib_s4(s,ib_d3(s,916550)+4*md,subj,eid,bit,cnt),ib_d3(s,916204),md+1) in
  ib_match_arm_push(s1,md+1,subj,tg,bit==all ? 1 : 0,ti);
/// Computes updated state for inventory-builder while loop open.
fn ib_while_open(s:ints,ti:int,osp:int,vsp:int) -> ints =
  let cond=ib_vt(s,vsp),at=ib_op_at(s,osp-1),esp=ints_get(s,16,-1) in
  ib_adv(ib_opush(ib_set2(ib_vpop(s,vsp),at,21,at+1,cond),14,esp,0,0),ti+1,0);
/// Computes updated state for inventory-builder match open.
fn ib_match_open(s:ints,src:ints,ti:int) -> ints =
  let osp=ints_get(s,15,-1),vsp=ints_get(s,14,-1),md=ints_get(s,ib_d3(s,916204),-1),ed=ints_get(s,12,-1) in
  osp>=1&&ints_get(s,ib_op_at(s,osp-1),-1)==18&&vsp>=1 ? ib_while_open(s,ti,osp,vsp) :
  osp<1||ints_get(s,ib_op_at(s,osp-1),-1)!=15||vsp<1||md>=16||ti+2>=ed||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=1||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)!=47 ? ints_set(s,0,0) :
  let vi=ib_find_var(s,src,ints_get(s,ib_d2(s,520000)+(1)+3*(ti+1),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+1),-1)) in
  vi<0 ? ints_set(s,0,0) :
  ib_match_open_v(ib_vpop(ib_opop(s,osp),vsp),ti,vi,ib_vt(s,vsp),md);
/// Computes updated state for inventory-builder match comma v.
fn ib_match_comma_v(s:ints,ti:int,vi:int) -> ints =
  let osp=ints_get(s,15,-1),vsp=ints_get(s,14,-1),at=ib_op_at(s,osp-1),md1=ints_get(s,at+1,-1),rc=ints_get(s,at+2,-1),
      mb=ib_d3(s,916550)+4*(md1-1),subj=ints_get(s,mb,-1),eid=ints_get(s,mb+1,-1),seen=ints_get(s,mb+2,-1),cnt=ints_get(s,mb+3,-1),
      veid=ints_get(s,ib_d3(s,916280)+4*vi+2,-1),tg=ints_get(s,ib_d3(s,916280)+4*vi+3,-1),bit=1<<tg,all=(1<<cnt)-1,nseen=seen|bit in
  veid!=eid||(seen&bit)!=0 ? ints_set(s,0,0) :
  let rthen=ib_vt(s,vsp),s1=ib_opush(ib_vpop(ib_opop(ints_set(s,mb+2,nseen),osp),vsp),6,rc,rthen,0) in
  ib_match_arm_push(s1,md1,subj,tg,nseen==all ? 1 : 0,ti);
/// Updates state for inventory-builder match comma.
fn ib_match_comma(s:ints,src:ints,ti:int) -> ints =
  let osp=ints_get(s,15,-1),vsp=ints_get(s,14,-1),at=ib_op_at(s,osp-1),rc=ints_get(s,at+2,-1),ed=ints_get(s,12,-1) in
  vsp<1||rc<=0||ti+2>=ed||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)!=1||ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)!=47 ? ints_set(s,0,0) :
  let vi=ib_find_var(s,src,ints_get(s,ib_d2(s,520000)+(1)+3*(ti+1),-1),ints_get(s,ib_d2(s,520000)+(2)+3*(ti+1),-1)) in
  vi<0 ? ints_set(s,0,0) :
  ib_match_comma_v(s,ti,vi);
/// Updates state for inventory-builder match close.
fn ib_match_close(s:ints,ti:int,osp:int,vsp:int,md1:int,rc:int) -> ints =
  let mb=ib_d3(s,916550)+4*(md1-1),seen=ints_get(s,mb+2,-1),cnt=ints_get(s,mb+3,-1),all=(1<<cnt)-1 in
  vsp<1||rc!=0||seen!=all ? ints_set(s,0,0) :
  let s1=ints_set(ib_opop(s,osp),ib_d3(s,916204),md1-1),
      s2=cnt>1 ? iterate(ib_reduce_step,cnt-1,s1,0) : s1 in
  ib_adv(s2,ti+1,1);
/// Computes updated state for inventory-builder delim hi.
fn ib_delim_hi(s:ints,src:ints,ti:int,tk:int,vsp:int,at:int) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  (tk==22||tk==62)&&((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==23||(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==24) ? ib_struct_delim(s,ti,tk) :
  tk==64&&(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==11 ? ib_delim_rbr(s,src,ti,ints_get(s,15,-1),vsp,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0)) :
  tk>=21&&tk<=22&&(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==10&&vsp>=1 ? ib_ints_save(s,tk==21?1:0,ti) :
  tk==23 ? ((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)!=5||vsp<1 ? ints_set(s,0,0) : ib_adv(ib_vpop(ib_set2(s,at,6,at+2,ib_vt(s,vsp)),vsp),ti+1,0)) :
  (tk==22 ? (
    (ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==16 ? ib_match_comma(s,src,ti) :
    (ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==4||(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==9 ? ib_adv(ints_set(s,at+3,(ints_get(s,15,-1)>0?ints_get(s,at+3,-1):0)+1),ti+1,0) :
    (ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==7&&vsp>=1&&ti+2<ints_get(s,12,-1)&&ints_get(s,ib_d2(s,520000)+(0)+3*(ti+1),-1)==1&&ints_get(s,ib_d2(s,520000)+(0)+3*(ti+2),-1)==26 ?
      (let s1=ib_ep_vpop(s,vsp,(ints_get(s,15,-1)>0?ints_get(s,at+2,-1):0),(ints_get(s,15,-1)>0?ints_get(s,at+3,-1):0)) in ib_adv(ib_s2(s1,at+2,ints_get(s1,ib_d2(s,520000)+(1)+3*(ti+1),-1),ints_get(s1,ib_d2(s,520000)+(2)+3*(ti+1),-1)),ti+3,0)) : ints_set(s,0,0)
  ) :
  tk==12||(tk==24&&(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==7) ? ((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)!=7||vsp<1 ? ints_set(s,0,0) : ib_adv(ints_set(ib_ep_vpop(s,vsp,(ints_get(s,15,-1)>0?ints_get(s,at+2,-1):0),(ints_get(s,15,-1)>0?ints_get(s,at+3,-1):0)),at,8),ti+1,0)) :
  tk==62 ? ((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==16 ? ib_match_close(s,ti,ints_get(s,15,-1),vsp,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0),(ints_get(s,15,-1)>0?ints_get(s,at+2,-1):0)) : (ints_get(s,15,-1)>0?ints_get(s,at,-1):0)!=14||vsp<1 ? ints_set(s,0,0) : ib_close_loop(s,ti,ints_get(s,15,-1))) :
  (tk==21 ? (
    (ints_get(s,15,-1)>0?ints_get(s,at,-1):0)>=3&&(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)<=4 || ((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==9&&(ints_get(s,15,-1)>0?ints_get(s,at+3,-1):0)==2) ?
      (let s0=ib_opop(s,ints_get(s,15,-1)) in ib_adv((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==3?s0:(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==4?ib_emit_call(s0,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0),(ints_get(s,15,-1)>0?ints_get(s,at+2,-1):0),(ints_get(s,15,-1)>0?ints_get(s,at+3,-1):0)+1):ib_ints_finish_get(s0,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0),ints_get(s,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0)-2,-1),ints_get(s,(ints_get(s,15,-1)>0?ints_get(s,at+1,-1):0)-1,-1)),ti+1,1)) :
    ints_set(s,0,0)
  ) :
  tk==24 ? ((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==14||(ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==8 ? (vsp<1 ? ints_set(s,0,0) : ib_adv((ints_get(s,15,-1)>0?ints_get(s,at,-1):0)==8 ? ib_env_push(ib_vpop(s,vsp),0,0,ib_vt(s,vsp)) : ib_opush(ib_env_push(ib_vpop(s,vsp),0,0,ib_vt(s,vsp)),8,ints_get(s,16,-1),0,0),ti+1,0)) : ints_get(s,15,-1)!=0||vsp!=1 ? ints_set(s,0,0) : ints_set(s,11,ti+1)) : ints_set(s,0,0)));
/// Computes updated state for inventory-builder emit break0.
fn ib_emit_break0(s:ints,ti:int) -> ints =
  let z=ints_get(s,17,-1)+1,s0=ib_row_alloc(s,2,0,0,0,0) in
  ib_adv(ib_row_alloc(ib_vpop1(s0),171,z,0,0,0),ti+1,1);
/// Computes updated state for inventory-builder close while loop.
fn ib_close_while(s:ints,ti:int,o1:int,v1:int,ca:int) -> ints =
  let b=ib_vt(s,v1),c=ints_get(s,17,-1)+1 in
  ib_adv(
    ib_row_alloc(ib_vpop1(
      ib_row_alloc(ib_vpop1(
        ib_row_alloc(ib_vpop1(
          ib_row_alloc(ib_vpop1(
            ib_row_alloc(ib_vpop1(
              ib_row_alloc(ib_vpop(ib_opop(s,o1),v1),172,0,0,0,0)),
              160,b,c,0,0)),
            2,0,0,0,0)),
          171,c+2,0,0,0)),
        16,ca,c+1,c+3,0)),
      170,c+4,0,0,0),
    ti+1,1);
/// Computes updated state for inventory-builder close loop.
fn ib_close_loop(s:ints,ti:int,osp:int) -> ints =
  let s0=ib_opop(s,osp),o1=ints_get(s0,15,-1),v1=ints_get(s0,14,-1) in
  o1<1||v1<1 ? ib_adv(s0,ti+1,1) :
  let tg=ints_get(s0,ib_op_at(s,o1-1),-1),ca=ints_get(s0,ib_op_at(s,o1-1)+1,-1) in
  tg==19 ? (let b=ib_vt(s0,v1) in ib_adv(ib_row_alloc(ib_vpop(ib_opop(s0,o1),v1),170,b,0,0,0),ti+1,1)) :
  tg==21 ? ib_close_while(s0,ti,o1,v1,ca) :
  ib_adv(s0,ti+1,1);
/// Computes updated state for inventory-builder parse delim byte.
fn ib_parse_delim_b(s:ints,src:ints,ti:int,tk:int) -> ints =
  let osp=ints_get(s,15,-1),vsp=ints_get(s,14,-1),at=osp>0?ib_op_at(s,osp-1):0 in
  ib_delim_hi(s,src,ti,tk,vsp,at);
/// Computes updated state for inventory-builder parse delim continue.
fn ib_parse_delim_go(s:ints,src:ints,ti:int,tk:int) -> ints =
  let sp=ints_get(s,15,-1) in ib_parse_delim_b(s,src,ti,tk);
/// Updates state for inventory-builder parse qmark.
fn ib_parse_qmark(s:ints,ti:int) -> ints =
  let vsp=ints_get(s,14,-1) in
  vsp<1 ? ints_set(s,0,0) :
  ib_adv(ib_opush(ib_vpop(s,vsp),5,ib_vt(s,vsp),0,0),ti+1,0);

/// Computes inventory-builder input blk step.
fn ib_in_blk_step(st:int,k:int,s:ints) -> int =
  st<=0 ? st :
  let tg=ints_get(s,ib_op_at(s,st-1),-1) in
  tg==8 ? st-1 : tg==14 ? -1 : 0;
/// Returns whether inventory-builder input block.
fn ib_in_block(s:ints,o1:int) -> bool =
  o1>=2&&ints_get(s,ib_op_at(s,o1-1),-1)==8&&iterate(ib_in_blk_step,64,o1,s)==-1;
/// Computes updated state for inventory-builder parse infix.
fn ib_parse_infix(s:ints,src:ints,ti:int) -> ints =
  let tk=ints_get(s,ib_d2(s,520000)+(0)+3*(ti),-1),pr=(tk>=28&&tk<=38 ? (tk>=36 ? (tk==38?60:50) : tk>=32 ? 40 : tk>=30 ? 30 : 10*(tk-27)) : tk==44 ? 22 : tk==45 ? 23 : tk==40 ? 25 : tk==41||tk==46 ? 45 : tk>=42&&tk<=43 ? 60 : 0) in
  tk==60 ? ib_infix_dot(ib_reduce(s,70),src,ti) :
  tk==63 ? ib_infix_lbr(ib_reduce(s,70),ti) :
  pr>0 ? ib_adv(ib_opush(ib_reduce(s,pr),1,tk,pr,0),ti+1,0) :
  tk==61 ? ib_match_open(ib_reduce(s,0),src,ti) :
  tk==27 ? ib_parse_qmark(ib_reduce(s,10),ti) :
  ib_parse_delim_go(tk==24 ? (let s1=ib_reduce(s,-1),o1=ints_get(s1,15,-1) in ib_in_block(s1,o1) ? s1 : ib_reduce(s1,0)) : ib_reduce(s,0),src,ti,tk);

/// Computes updated state for inventory-builder parse step.
fn ib_parse_step(s:ints,k:int,src:ints) -> ints =
  let ti=ints_get(s,11,-1),ed=ints_get(s,12,-1) in
  ints_get(s,0,-1)!=1||ti>ed ? s :
  ints_get(s,13,-1)==0 ? (let tb=ib_d2(s,520000)+3*ti in ib_parse_pfx_go(s,src,ti,ints_get(s,tb,-1),ints_get(s,tb+1,-1),ints_get(s,tb+2,-1))) : ib_parse_infix(s,src,ti);

// Compile one queued function into 61423 format
/// Computes updated state for inventory-builder write ptypes.
fn ib_write_ptypes(s:ints,k:int,hdr:int) -> ints =
  let t=ints_get(s,ib_pf_at(s,ib_g(s,10),k,0),-1),off=k%6,
      idx=hdr+9+off,v=k<6 ? t : ints_get(s,idx,-1)+(k<12 ? 8 : k<18 ? 64 : 512)*t in
  ib_set2(s,30+k,0,idx,v);

/// Updates state for inventory-builder compile function done.
fn ib_compile_fn_done(s:ints,hdr:int) -> ints =
  let n=ints_get(s,17,-1) in
  ints_get(s,0,-1)!=1||n<1||ints_get(s,14,-1)!=1 ? ints_set(s,0,0) :
  ib_s2(s,hdr+5,n,ints_get(s,ib_d2(s,488000),-1));

/// Updates state for inventory-builder cfn slot 1.
fn ib_cfn_s1(s0:ints,hdr:int,ar:int,fi:int) -> ints =
  ar==0 ? ints_set(s0,hdr+9,1) : iterate(ib_write_ptypes,ar,ints_set(s0,10,fi),hdr);
/// Computes updated state for inventory-builder compile function run.
fn ib_compile_fn_run(s:ints,src:ints,fi:int,fb:int,hdr:int,ar:int) -> ints =
  let b0=ints_get(s,ib_d3(s,915233),-1), b1=ints_get(s,ib_d3(s,915234),-1) in (let ear=ar==0 ? 1 : ar in
  ib_compile_fn_done(
    iterate(ib_parse_step,b1-b0+1,ib_set2(ints_set(ib_s4(ib_s4(ib_cfn_s1(ib_s2(ints_set(ib_s4(s,hdr,ints_get(s,fb+7,-1),0,0,2),hdr+4,hdr-2048+15),hdr+7,ear,ints_get(s,fb+3,-1)),hdr,ar,fi),10,fi,b0,b1,0),13,0,0,0,0),(13)+4,0),8,hdr+15,27,ib_d1(s,449000)),src),
    hdr));

/// Computes updated state for inventory-builder compile function.
fn ib_compile_fn(s:ints,q:int,src:ints) -> ints =
  ints_get(s,0,-1)!=1||q>=ints_get(s,6,-1) ? s :
  let fi=ints_get(s,ib_q(s,q),-1),fb=ib_fb(s,fi),hdr=ints_get(s,8,-1),ar=ints_get(s,fb+2,-1),
      b0=ints_get(s,fb+4,-1),b1=ints_get(s,fb+5,-1) in
  hdr+15>(ints_len(s)==4194304?1200000:ints_len(s)==2097152?768000:375000) ? ints_set(s,0,-102) : ar<0||ar>20||b0<=0||b1<b0 ? ints_set(s,0,0) :
  ib_compile_fn_run((let _s915233=s in ints_set(ints_set(_s915233,ib_d3(_s915233,915233),b0),ib_d3(_s915233,915234),b1)),src,fi,fb,hdr,ar);
/// Updates state for inventory-builder copy pool output.
fn ib_copy_pool_out(s:ints,k:int,oc:int) -> ints =
  ints_set(s,oc+k,ints_get(s,ib_lp(s)+k,-1));

/// Computes updated state for inventory-builder finalize.
fn ib_finish(s:ints) -> ints =
  ints_get(s,0,-1)!=1 ? s :
  let qc=ints_get(s,6,-1),tr=ints_get(s,9,-1),oc=ints_get(s,8,-1),ln=oc-2048,
      pl=ints_get(s,ib_d3(s,917503),-1),tot=ln+pl,
      tfi=ints_get(s,21,-1),esym=ints_get(s,ib_fb(s,tfi)+7,-1) in
  tr>(ints_len(s)==4194304?131072:ints_len(s)==2097152?65536:33600) ? ints_set(s,0,-103) : pl>(ints_len(s)==4194304?400000:ints_len(s)==2097152?200000:131072) ? ints_set(s,0,-104) : oc+pl>(ints_len(s)==4194304?1600000:ints_len(s)==2097152?900000:380000) ? ints_set(s,0,-105) : qc<1||tr<1||pl<0||8+15*qc+11*tr!=ln ? ints_set(s,0,0) :
  let s1=iterate(ib_copy_pool_out,pl,s,oc) in
  ints_set(ib_s4(ib_s4(s1,2048,61423,1+(ints_get(s,ib_d3(s,915010),-1)<<8),qc,tr),2052,esym,tot,ints_get(s,5,-1)+2,pl),1,tot);

/// Updates state for inventory-builder build after scan.
fn ib_build_after_scan(s:ints,src:ints,ordinal:int) -> ints =
  let fc=ints_get(s,5,-1),tfi=ordinal<0 ? fc-1 : ordinal in
  ints_get(s,0,-1)!=1||ints_get(s,20,-1)!=0||fc<1||tfi<0||tfi>=fc ? ints_set(s,0,0) :
  ib_finish(iterate(ib_compile_fn,ib_fcap(s),ib_queue_fn(ib_set2(ib_set2(ib_eff_prop_all(s,src),6,0,8,2056),9,0,21,tfi),tfi),src));

/// Computes updated state for inventory-builder after lex.
fn ib_after_lex(s:ints,src:ints,ordinal:int) -> ints =
  ib_build_after_scan(iterate(ib_scan_tok,ints_get(s,2,-1),s,src),src,ordinal);

/// Computes updated state for inventory-builder lex finalize.
fn ib_lex_finish(s0:ints,src:ints,n:int,ordinal:int) -> ints =
  ib_after_lex((ints_get(s0,0,-1)!=1 ? s0 : ib_lex_end_go(s0,src,n,ints_get(s0,4,-1),ints_get(s0,19,-1))),src,ordinal);

/// Returns the enforced maximum 1-based physical source line for an entrypoint declaration (16384).
fn gs_source_inventory_build(s:ints,src:ints,n:int,ordinal:int) -> ints =
  (ints_len(s)!=1048576&&ints_len(s)!=2097152&&ints_len(s)!=4194304)||n<1||n>ints_len(src)||n>(ints_len(s)==4194304?1048576:524288) ? ints_set(s,0,0) :
  ib_lex_finish(iterate(ib_lex_byte,n,ints_set(ib_set2(ib_set2(ints_set(ib_set2(ib_set2(s,0,1,2,0),4,0,5,0),20,0),29,0,ib_d3(s,915001),0),ib_d3(s,915010),0,ib_d3(s,917503),0),ib_d3(s,916700),0),src),src,n,ordinal);

/// Returns the enforced maximum 1-based physical source line for an entrypoint declaration (16384).