fn ts_r6_disp_0(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int = (category==40?ts_unified_req_rnp_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==41?ts_contract_sec_ad_art37_96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==42?ts_notice_clarif_art42_49_50(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==43?ts_eis_acceptance_pay_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==44?(a>2||b>60||c>30?90440:
(is_empty==1?100440:
(has_tz==0||is_upper_z==0?90441:
(is_lower_z==1?90442:
(has_ws==0||invalid_leap==0?90443:
((a==1||a==2)&&b>5?90444:
(c>5?90445:
(a==0?100441:
(a==2?100442:100443))))))))):(category==45?ts_audit_control_art99_101(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==46?ts_single_supplier_art93(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==47?ts_amend_term_combined_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==48?ts_nat_regime_quotas_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==49?ts_uis_disabled_smp_art28_30(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==50?ts_unified_req_rnp_v2_art31(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==51?ts_contract_sec_ad_ig_art96_37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==52?ts_eis_expertise_pay_v2_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==53?ts_notice_bid_reject_art42_43_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==54?ts_nmck_calc_art22(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==55?ts_contract_terms_escrow_art34_35(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==56?ts_contract_amend_term_v2_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==57?(a>3||b>90||c>2?90570:
(a==3?90571:
(c==2?90572:
(is_empty==1?90573:
(invalid_leap==0?90574:
(has_tz==0?90575:
(a>=1&&is_upper_z==0?90576:
(a==1&&b>5?90577:
(is_lower_z==0||has_ws==0?90578:
(c==0?100570:100571)))))))))):(category==58?ts_bid_sec_spec_acct_art44(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==59?(a>3||b>1500||c>60?90590:
(a==0?100590:
(is_upper_z==1||is_lower_z==1?100591:
(invalid_leap==1||has_ws==1?100592:
(has_tz==1&&b>=730?100593:
(has_tz==1?90591:
(a==1&&c>3?90592:
(a>=2&&c>2?90593:90594)))))))):(category==60?ts_contract_sec_term_1_5x_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==61?ts_penalty_1042_delay_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==62?ts_antidumping_25pct_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==63?(a>20||b>10000||c>10000?90630:
(a<3?90631:
(is_upper_z==0||is_lower_z==0?90632:
(has_ws==0?90633:
(c>2500&&has_tz==0?90634:
(b>3300?90635:
(is_empty==0?90636:
(invalid_leap==0?100630:
(has_tz==1?100631:
(b<=1500?100632:100633)))))))))):(category==64?(a>2||b>90||c>60?90640:
(c!=36?90641:
(a==0&&b<7?90642:
(a==1&&b<15?90643:
(a==2&&b<4?90644:
(has_tz==0?90645:
(is_upper_z==0||is_lower_z==0||has_ws==0?90646:
(invalid_leap==0||is_empty==0?90647:
(a==2?100640:
(a==0?100641:
(b>=20?100643:100642))))))))))):(category==65?(a>3||b>3||c>200?90650:
(c==0?90651:
(invalid_leap==1?90652:
(a==2||(a==1&&(has_tz==0||is_upper_z==0))?90653:
(b==2||b==3?90654:
(b==1&&is_empty==0?90655:
(is_lower_z==0||has_ws==0?90656:
(a==3?100650:
(a==1?100651:
(b==0?100652:100653)))))))))):(category==66?a>3||b>10000||c>2?90660:
(has_tz==1||is_upper_z==1?90661:
(b>2500?90662:
(c==1?90663:
(invalid_leap==0||is_empty==0?90664:
((a==1||a==3)&&is_lower_z==0?90665:
((a==2||a==3)&&has_ws==0?90666:
(c==2?90667:
(a==3?100663:
ts_r4_ok(a,100660))))))))):(category==67?(a>2||b>10000||c>600?90670:
(b<50||b>500?90671:
(c>240?90672:
(is_upper_z==1?90673:
(a==0&&is_lower_z==1?90674:
(a==0&&has_tz==1?90675:
(is_empty==0?90676:
(has_ws==0||invalid_leap==0?90677:
(a==2?100672:
(a==1?100671:
(c==240?100673:100670))))))))))):(category==68?(a>500||b>30||c>10?90680:
(a>100?90681:
(b<4?90682:
(c>1?90683:
(is_lower_z==0?90684:
(is_upper_z==0||has_ws==0?90685:
(has_tz==0?90686:
(invalid_leap==0||is_empty==0?90687:
(a==100?100681:
(b==4?100680:
(c==0?100682:100683))))))))))):(category==69?a>3||b>30||c>5?90690:
(c>1?90691:
(is_empty==0?90692:
(a==0&&b>2?90693:
(a==1&&b>5?90694:
(a==2&&b>2?90695:
(a==3&&b>1?90696:
(has_tz==0||is_upper_z==0||is_lower_z==0||has_ws==0||invalid_leap==0?90697:
(a==3?100693:
ts_r4_ok(a,100690))))))))):(category==70?ts_econtest_weights_100_2d_art48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==71?ts_failed_proc_0_1_10d_art52(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==72?ts_contract_amend_10pct_fm_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==73?a>3||b>60||c>2?90730:
(b>20?90731:
(c==1&&is_upper_z==0?90732:
((a==0||a==3)&&is_lower_z==0?90733:
(a==2&&has_ws==0?90734:
(a==1&&has_ws==0?90737:
(has_tz==0||invalid_leap==0?90735:
((a==0||a==1)&&is_empty==0?90736:
(a==3?100733:
ts_r4_ok(a,100730))))))))):(category==74?ts_contract_sec_guar_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==75?a>2||b>1000||c>100?90750:
(is_lower_z==1?90751:
(has_tz==1&&(b<50||b>500)?90752:
(has_tz==1&&is_upper_z==0?90753:
(has_ws==0?90754:
(invalid_leap==0?90755:
(is_empty==0?90756:
(c<100?90757:
ts_r4_ok(a,100750)))))))):(category==76?ts_rnp_blacklist_2y_20wd_art104(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==77?(a>500||b>10000||c>20?90770:
(b<2500?100770:
(has_ws==1&&invalid_leap==0?90771:
(a>15&&has_tz==0?90772:
(a>15?100771:
(has_tz==1?100771:
(c<3?90773:
(is_upper_z==0?90774:
(is_lower_z==0?90775:
(is_empty==0?90776:100772)))))))))):(category==78?(a>2||b>60||c>90?90780:
(is_lower_z==0?90781:
(has_tz==0?90782:
(a==0&&is_empty==0?90783:
(c>30?90784:
(has_ws==1&&invalid_leap==0?90785:
(is_upper_z==1&&b<=10?100781:
(b<10?90786:
(has_ws==1?100782:100780))))))))):(category==79?ts_penalty_fine_1042_keyrate_art34(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==80?ts_notice_clarif_7_15_3_2d_art42_48(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==81?a>2||b>60||c>40?90810:
(b>20?90811:
(is_upper_z==1&&is_lower_z==0?90812:
(a==0&&invalid_leap==0?90813:
((a==1||a==2)&&has_ws==0?90814:
(has_tz==0?90815:
((a==0||a==1)&&c>7?90816:
(is_empty==0?90817:
ts_r4_ok(a,100810)))))))):(category==82?ts_nat_regime_second_out_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==83?a>2||b>500||c>10000?90830:
(a==0&&b>20?90831:
(a==0&&(has_tz==0||is_upper_z==0)?90832:
(a==0&&invalid_leap==0?90833:
(a==1&&is_lower_z==0?90834:
(a==1&&c<500?90835:
(a==1&&has_tz==0?90832:
(a==2&&has_ws==0?90836:
(a==2&&c<2500?90837:
ts_r4_ok(a,100830))))))))):(category==84?a>2||b>1000||c>500?90840:
(a<=1&&has_tz==0?90841:
(a<=1&&is_empty==1&&c>=1&&(b<50||b>500||(c<=20&&b>100))?90842:
(a==0&&is_empty==1&&c>=1&&is_upper_z==0?90843:
(a==1&&is_empty==1&&c>=1&&is_lower_z==0?90844:
(a==2&&invalid_leap==1?90845:
(a==2&&invalid_leap==0&&has_ws==0?90846:
ts_r4_ok(a,100840))))))):(category==85?a>3||b>1000||c>100000?90850:
(a==0&&(b<50||b>500)?90851:
(a==0&&c<100?90852:
(a==0&&has_tz==0?90853:
(a==0&&is_upper_z==0?90854:
((a==0&&(is_lower_z==0||is_empty==0))||(a==2&&is_empty==0)?90855:
(a==1&&(b>2||has_ws==0)?90856:
(a==2&&c>10?90857:
(a==3&&(b>1||invalid_leap==0)?90858:
(a==3?100853:
ts_r4_ok(a,100850)))))))))):ts_r6_disp_0b(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)))))))))))))))))))))))))))))))))))))))))))))));
fn ts_r6_disp_0b(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int = (category==86?(a>2||b>60||c>60?90860:
(has_tz==0?90861:
(is_upper_z==0?90862:
(is_lower_z==0?90863:
(a==2||has_ws==0?90864:
(invalid_leap==0?90865:
(a==0&&b>5?90866:
(a==1&&is_empty==0?90867:
(a==1?100861:100860))))))))):(category==87?a>2||b>60||c>24?90870:
(a==0&&has_ws==0?90871:
(a==0&&b>5?90872:
(a==0&&has_tz==0?90873:
(a==1&&is_upper_z==1&&invalid_leap==0?90874:
(a==1&&b>3?90875:
(a==1&&is_lower_z==0?90876:
(a==2&&c>3?90877:
(a==2&&is_empty==0?90878:
ts_r4_ok(a,100870))))))))):(category==88?ts_contract_amend_term_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==89?a>2||b>6000||c>90?90890:
(a==0&&(b<50||b>3000)?90891:
(a==0&&is_upper_z==1&&c<1?90892:
(a==1&&has_ws==0?90893:
(a==1&&has_tz==1&&c>15?90894:
(a==1&&has_tz==0&&c>30?90895:
(a==2&&invalid_leap==1&&is_empty==0&&is_lower_z==0?90896:
ts_r4_ok(a,100890))))))):(category==90?a>2||b>500000||c>730?90900:
(has_tz==1?90901:
(is_upper_z==1?90902:
(b>1000?90903:
(is_lower_z==1||is_empty==1?90904:
((a==1||has_ws==1)&&c>0?90905:
(a==2&&invalid_leap==0?90906:
ts_r4_ok(a,100900))))))):(category==91?a>2||b>100||c>200?90910:
(has_tz==1?90911:
(c!=100?90912:
(a==0&&b<60?90913:
(a==1&&b<40?90914:
(is_upper_z==0||has_ws==0?90915:
(is_lower_z==0?90916:
(is_empty==0||invalid_leap==0?90917:
ts_r4_ok(a,100910)))))))):(category==92?a>2||b>20||c>10?90920:
(a==0&&has_tz==1&&is_upper_z==0?90921:
(a==0&&has_tz==1&&b==0?90922:
(a==1&&is_empty==0?90923:
(has_ws==0?90924:
(a==0&&is_lower_z==0?90925:
(a==2&&c>0&&invalid_leap==0?90926:
ts_r4_ok(a,100920))))))):(category==93?a>2||b>5000||c>60?90930:
(is_lower_z==0?90931:
(a==0&&(has_tz==0||b==0)?90932:
(a==0&&is_upper_z==0?90933:
(a==0&&invalid_leap==0?90934:
(a==1&&is_empty==1&&c>7?90935:
(a==1&&is_empty==0&&c>10?90936:
(a==2&&has_ws==0?90937:
ts_r4_ok(a,100930)))))))):(category==94?a>2||b>1000||c>90?90940:
(has_tz==0||is_upper_z==0?90941:
(is_lower_z==0||invalid_leap==0?90942:
(a==0&&b<=300&&c<7?90943:
(a==0&&b>300&&c<15?90944:
(a==1&&(c<3||has_ws==0)?90945:
(a==2&&is_empty==0?90946:
ts_r4_ok(a,100940))))))):(category==95?a>2||b>10||c>50?90950:
(b>1||is_empty==0?90951:
(has_tz==0?90952:
(is_upper_z==0?90953:
(has_ws==0||invalid_leap==0?90954:
(a==1&&is_lower_z==0?90955:
(c==0?90956:
ts_r4_ok(a,100950))))))):(category==96?a>2||b>60||c>200?90960:
(has_tz==0?90961:
(c>0?90962:
(invalid_leap==0?90963:
(b>5?90964:
(a==1&&has_ws==0?90965:
(a==2&&is_lower_z==0?90966:
(is_upper_z==0||is_empty==0?90967:
ts_r4_ok(a,100960)))))))):(category==97?a>2||b>60||c>30?90970:
(a==0&&has_tz==0?90971:
(a==0&&invalid_leap==1?90972:
(a==0&&is_empty==0?90973:
(a==0&&c>3?90974:
(a==0&&b>24?90975:
(a==1&&b<24&&is_upper_z==0?90976:
(a==2&&is_lower_z==1&&has_ws==1?90977:
ts_r4_ok(a,100970)))))))):(category==98?a>2||b>60||c>60?90980:
(has_tz==0?90981:
(is_upper_z==0?90982:
(has_ws==0?90983:
(a==0&&b>10?90984:
(a==1&&(c<1||invalid_leap==0)?90985:
(a!=2&&is_lower_z==0?90986:
(is_empty==0?90987:
ts_r4_ok(a,100980)))))))):(category==99?(a>50||b>50||b>a||c>50?90990:
(a<3?90991:
(b+b<a?90992:
(c>0||invalid_leap==0?90993:
(is_upper_z==0||has_tz==0?90994:
(is_lower_z==0?90995:
(has_ws==0?90996:
(is_empty==0?90997:
(b==a?100991:100990))))))))):(category==100?a>2||b>5000||c>100?91000:
(a==0&&b>100?91001:
(c<1?91002:
(has_tz==0||has_ws==0?91003:
(is_upper_z==0?91004:
(is_lower_z==0?91005:
(invalid_leap==0?91006:
(is_empty==0?91007:
ts_r4_ok(a,101000)))))))):(category==101?a>2||b>100||c>3650?91010:
(has_tz==0||c==0?91011:
(b<2?91012:
(is_upper_z==0?91013:
(is_lower_z==0?91014:
(invalid_leap==0?91015:
(has_ws==0?91016:
(is_empty==0?91017:
ts_r4_ok(a,101010)))))))):(category==102?ts_public_discussion_2b_art20(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==103?a>2||b>100||c>60?91030:
(a!=1&&has_tz==0?91031:
(a!=1&&is_upper_z==0?91032:
(is_lower_z==0?91033:
(c>15?91034:
(b>0&&has_ws==0?91035:
(b>0&&invalid_leap==0?91036:
(is_empty==0?91037:
ts_r4_ok(a,101030)))))))):(category==104?a>2||b>300||c>300?91040:
(has_tz==0||is_lower_z==0?91041:
(is_upper_z==0?91042:
(b>100?91043:
(c>100?91044:
(has_ws==0?91045:
(invalid_leap==0?91046:
(is_empty==0?91047:
ts_r4_ok(a,101040)))))))):(category==105?a>2||b>50000||c>30?91050: (b<100?91051: (c<1||c>10?91052: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91050))):(category==106?a>2||b>60||c>100?91060:
(has_tz==0?91061:
(is_upper_z==0||(a==0&&is_lower_z==0)?91062:
(has_ws==0?91063:
(c>0?91064:
(b>5?91065:
(invalid_leap==0?91066:
(is_empty==0?91067:
ts_r4_ok(a,101060)))))))):ts_r6_disp_1(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))))))))))))))));
fn ts_r6_disp_1(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int = (category==107?a>2||b>100||c>60?91070:
(has_tz==0?91071:
(std_in_range(c,1,36)==0?91072:
(b>5?91073:
(is_upper_z==0?91074:
(is_lower_z==0||has_ws==0?91075:
(invalid_leap==0?91076:
(is_empty==0?91077:
ts_r4_ok(a,101070)))))))):(category==108?a>2||b>60||c>50?91080:
(b!=36?91081:
(has_tz==0?91082:
(is_upper_z==0?91083:
(a==0&&c>0&&is_lower_z==0?91084:
(has_ws==0?91085:
(invalid_leap==0?91086:
(is_empty==0?91087:
ts_r4_ok(a,101080)))))))):(category==109?a>2||b>100||c>120?91090:
(has_tz==0?91091:
(is_upper_z==0?91092:
(is_lower_z==0?91093:
(c>30?91094:
(b>0&&invalid_leap==0?91095:
(has_ws==0?91096:
(is_empty==0?91097:
ts_r4_ok(a,101090)))))))):(category==110?a>2||b>10000||c>100?91100:
(has_tz==0?91101:
(a==1&&is_upper_z==0?91102:
(a!=1&&b>=5000?91103:
(a!=2&&is_lower_z==0?91104:
(has_ws==0?91105:
(invalid_leap==0?91106:
(is_empty==0?91107:
ts_r4_ok(a,101100)))))))):(category==111?a>2||b>60||c>1000?91110:
(a==0&&has_tz==0?91111:
(is_upper_z==0?91112:
(is_lower_z==0?91113:
(b>3?91114:
(has_ws==0?91115:
(invalid_leap==0?91116:
(is_empty==0?91117:
ts_r4_ok(a,101110)))))))):(category==112?a>2||b>20000||c>30?91120:
(b>5000?91121:
(has_tz==0?91122:
(is_upper_z==0?91123:
(c>1?91124:
(is_lower_z==0?91125:
(has_ws==0?91126:
(invalid_leap==0||is_empty==0?91127:
ts_r4_ok(a,101120)))))))):(category==113?ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91130, 50, 30, 3, 30, 2):(category==114?a>2||b>100||c>25?91140:
(b<10?91141:
(c<1||c>10?91142:
(has_tz==0?91143:
(is_upper_z==0?91144:
(is_lower_z==0?91145:
(has_ws==0?91146:
(invalid_leap==0||is_empty==0?91147:
ts_r4_ok(a,101140)))))))):(category==115?a>2||b>60||c>5?91150: (has_tz==0?91151: (c<1?91152: (b<10?91153: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91150)))):(category==116?a>2||b>2||c>50?91160:
(a==0&&b!=0?91161:
(a!=0&&c>10?91162:
(has_tz==0?91163:
(a!=0&&is_upper_z==0?91164:
(is_lower_z==0?91165:
(has_ws==0||invalid_leap==0?91166:
(is_empty==0?91167:
ts_r4_ok(a,101160)))))))):(category==117?a>2||b>100||c>60?91170: (b<25?91171: (c>7?91172: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91170))):(category==118?a>2||b>90||c>100?91180:
(has_tz==0?91181:
(is_upper_z==0?91182:
(b>15?91183:
(c>40?91184:
(is_lower_z==0?91185:
(has_ws==0||invalid_leap==0?91186:
(is_empty==0?91187:
ts_r4_ok(a,101180)))))))):(category==119?a>2||b>100||c>100?91190:
((a==0&&b>30)||(a==1&&b>50)?91191:
(b>0&&c<b?91192:
(has_tz==0?91193:
(a==1&&is_upper_z==0?91194:
(is_lower_z==0?91195:
(has_ws==0||invalid_leap==0?91196:
(is_empty==0?91197:
ts_r4_ok(a,101190)))))))):(category==120?a>2||b>60||c>100?91200: (b>10?91201: (c>10?91202: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91200))):(category==121?a>2||b>30||c>200?91210: (has_tz==0?91211: (c>100?91212: (b>1?91213: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91210)))):(category==122?a>2||b>50||c>12?91220:
(b>10?91221:
(a!=2&&c<1?91222:
(has_tz==0?91223:
(a==0&&is_upper_z==0?91224:
(is_lower_z==0?91225:
(has_ws==0||invalid_leap==0?91226:
(is_empty==0?91227:
ts_r4_ok(a,101220)))))))):(category==123?a>2||b>100||c>20?91230:
(a==0&&b>=25&&c<3?91231:
(a==0&&b>=25&&has_tz==0?91232:
(a==0&&b>=25&&is_upper_z==0?91233:
(is_lower_z==0?91234:
(has_ws==0?91235:
(a==1&&b>=25&&invalid_leap==0?91236:
(is_empty==0?91237:
ts_r4_ok(a,101230)))))))):(category==124?a>2||b>60||c>20?91240: (b<4||b>36?91241: (c<1?91242: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91240))):(category==125?a>2||b>200||c>100?91250: (has_tz==0?91251: (b<80||b>130?91252: (c>30?91253: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91250)))):(category==126?a>2||b>200||c>100?91260: (has_tz==0?91261: (b>100?91262: (c<1||c>50?91263: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91260)))):(category==127?let r = ts_r5_hdr_3(a, b, c, has_tz, 91270, 100, 30, 1, 20, 1, 25, 1, 7) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91270):(category==128?a>2||b>1000||c>50?91280: (has_tz==0?91281: ((a==0&&b<100)||(a==1&&(b<1||b>100))||(a==2&&b<1)?91282: (std_in_range(c,1,30)==0?91283: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91280)))):(category==129?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91290, 60, 20, 15, 2, 12):(category==130?a>2||b>50||c>10?91300: (has_tz==0?91301: ((a!=2&&b<2)||(a==2&&b<1)?91302: (c<1||c>2?91303: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91300)))):(category==131?ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91310, 100, 2, 50):(category==132?a>2||b>10||c>60?91320: (has_tz==0?91321: (b<2?91322: (c<1||c>20?91323: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91320)))):(category==133?ts_r4_tpl_4(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91330, 10, 100, 5, 7, 10):(category==134?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91340, 50, 10, 20, 1, 5):(category==135?let r = ts_r5_hdr_3(a, b, c, has_tz, 91350, 60, 20, 2, 7, 2, 15, 2, 10) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91350):(category==136?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91360, 20, 15, 7, 4, 10):(category==137?ts_r4_tpl_2(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91370, 30, 20, 15, 5, 12):(category==138?let r = ts_r5_hdr_3(a, b, c, has_tz, 91380, 40, 100, 1, 15, 1, 7, 5, 50) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91380):(category==139?a>2||b>45||c>5?91390: (has_tz==0?91391: ((a==0&&b<7)||(a!=0&&b<15)?91392: (std_in_range(c,1,3)==0?91393: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91390)))):(category==140?a>2||b>30||c>100?91400: (has_tz==0?91401: ((a==0&&(b<1||b>3))||(a!=0&&(b<1||b>10))?91402: (c<1||c>50?91403: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91400)))):(category==141?a>2||b>120||c>10?91410: (has_tz==0?91411: ((a==0&&b>0)||(a==1&&b>10)||(a==2&&b>90)?91412: (c<1||c>6?91413: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91410)))):(category==142?a>2||b>120||c>120?91420:
(has_tz==0?91421:
((b+c!=100)||(a==0&&b!=100)||(a>0&&(b==0||c==0))?91422:
(is_upper_z==0?91423:
(is_lower_z==0?91424:
(has_ws==0?91425:
(invalid_leap==0?91426:
(is_empty==0?91427:
ts_r4_ok(a,101420)))))))):(category==143?ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91430, 30, 100, 10, 30, 50, 0):(category==144?a>2||b>1000||c>30?91440: (has_tz==0?91441: ((a<2&&b>500)||(a==2&&b>100)?91442: ((a<2&&c>3)||(a==2&&c>10)?91443: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91440)))):(category==145?a>2||b>120||c>30?91450: (has_tz==0?91451: ((a==0&&(b<5||b>100))||(a==1&&(b<20||b>100))||(a==2&&b!=100)?91452: (c>7?91453: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91450)))):(category==146?a>2||b>90||c>50?91460: (has_tz==0?91461: (b<30?91462: ((a==0&&c>5)||(a==1&&c>30)||(a==2&&c>10)?91463: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91460)))):(category==147?ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91470, 30, 20, 7):(category==148?ts_r4_tpl_9(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91480, 60, 10, 10):(category==149?a>2||b>120||c>60?91490: (has_tz==0?91491: ((a==0&&b!=100)||(a==1&&(b<50||b>100))||(a==2&&(b<1||b>100))?91492: (c<1?91493: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91490)))):(category==150?a>2||b>120||c>60?91500: (has_tz==0?91501: ((a==0&&(b<25||b>100))||(a==1&&(b<20||b>100))||(a==2&&(b<5||b>100))?91502: (c<12||c>36?91503: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91500)))):(category==151?a>2||b>120||c>120?91510: (has_tz==0?91511: (b<99||b>100?91512: ((a<2&&c>10)||(a==2&&c>30)?91513: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91510)))):(category==152?ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91520, 120, 30, 25, 35, 20, 5):(category==153?a>2||b>120||c>120?91530: (has_tz==0?91531: ((a==0&&b>30)||(a==1&&b>50)||(a==2&&b>80)?91532: (c<b||c>100?91533: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91530)))):(category==154?let r = ts_r5_hdr_5(a, b, c, has_tz, 91540, 120, 60, 1, 60, 1, 12, 14, 30, 5) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91540):(category==155?a>2||b>60||c>60?91550: (has_tz==0?91551: ((a<2&&(b<2||b>50))||(a==2&&(b<2||b>30))?91552: ((a==0&&c<15)||(a==1&&c<7)||(a==2&&c<10)?91553: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91550)))):(category==156?a>2||b>120||c>30?91560: (has_tz==0?91561: (b<1||(a==0&&b>36)||(a==1&&b>60)||(a==2&&b>48)?91562: ((a!=1&&c>5)||(a==1&&c>10)?91563: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91560)))):(category==157?a>2||b>10||c>120?91570: (has_tz==0?91571: ((a<2&&b!=1)||(a==2&&(b<2||b>5))?91572: ((a==0&&(c<24||c>72))||(a==1&&(c<12||c>48))||(a==2&&(c<4||c>24))?91573: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91570)))):(category==158?a>2||b>30||c>60?91580: (has_tz==0?91581: ((a==0&&(b<1||b>5))||(a==1&&(b<2||b>10))||(a==2&&(b<3||b>15))?91582: ((a==0&&(c<5||c>15))||(a==1&&(c<7||c>20))||(a==2&&(c<10||c>30))?91583: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91580)))):(category==159?a>2||b>30||c>10?91590: (has_tz==0?91591: ((a==0&&(b<1||b>3))||(a==1&&(b<1||b>5))||(a==2&&(b<2||b>7))?91592: (c<1||(a==0&&c>3)||(a!=0&&c>2)?91593: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91590)))):(category==160?a>2||b>720||c>10?91600: (has_tz==0?91601: ((a==0&&b<1)||(a==1&&b<2)||(a==2&&b>0)?91602: ((a!=1&&c>0)||(a==1&&c>3)?91603: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91600)))):(category==161?a>2||b>60||c>60?91610: (has_tz==0?91611: ((a==0&&(b<1||b>5))||(a==1&&(b<1||b>10))||(a==2&&(b<1||b>7))?91612: ((a==1&&(c<1||c>15))||(a!=1&&(c<1||c>10))?91613: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91610)))):(category==162?a>2||b>30||c>100?91620: (has_tz==0?91621: (std_in_range(b,1,3)==0?91622: ((a!=2&&c<50)||(a==2&&c<67)?91623: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91620)))):(category==163?a>2||b>20||c>240?91630: (has_tz==0?91631: ((a==0&&(b<3||b>10))||(a==1&&(b<5||b>15))||(a==2&&(b<1||b>10))?91632: ((a==0&&c>72)||(a==1&&c>120)||(a==2&&(c<1||c>24))?91633: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91630)))):(category==164?a>2||b>60||c>30?91640: (has_tz==0?91641: (b<1||(a<2&&b>7)||(a==2&&b>5)?91642: (c>0?91643: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91640)))):(category==165?a>2||b>60||c>120?91650: (has_tz==0?91651: (b<1||(a<2&&b>5)||(a==2&&b>3)?91652: ((a<2&&c>24)||(a==2&&c>12)?91653: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91650)))):(category==166?a>2||b>100||c>60?91660: (has_tz==0?91661: ((a==0&&b<25)||(a==1&&b<20)||(a==2&&b<5)?91662: (std_in_range(c,1,31)==0?91663: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91660)))):(category==167?ts_r4_tpl_11(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91670, 10000, 1, 1):(category==168?a>2||b>100||c>10?91680: (has_tz==0?91681: ((a==0&&b<25)||(a==1&&b<5)||(a==2&&b<15)?91682: ((a==0&&(c<1||c>3))||(a==1&&(c<3||c>7))||(a==2&&(c<1||c>5))?91683: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91680)))):(category==169?a>2||b>60||c>50?91690: (has_tz==0?91691: (b<1||(a==0&&b>15)||(a==1&&b>10)||(a==2&&b>5)?91692: ((a==0&&c>12)||(a==1&&c>4)||(a==2&&(c<1||c>6))?91693: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91690)))):(category==170?a>2||b>60||c>30?91700: (has_tz==0?91701: ((a==0&&b<24)||(a!=0&&b>24)?91702: (c<1||(a==1&&c>5)||(a!=1&&c>3)?91703: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91700)))):(category==171?let r = ts_r5_hdr_5(a, b, c, has_tz, 91710, 20, 100, 0, 3, 0, 1, 33, 5, 20) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91710):(category==172?a>2||b>60||c>20?91720: (has_tz==0?91721: ((a!=2&&b>10)||(a==2&&b>15)?91722: (c<1||c>10?91723: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91720)))):(category==173?a>2||b>100||c>60?91730:
(has_tz==0?91731:
((a==0&&b>30)||(a==1&&b>50)||(a==2&&b>80)?91732:
(c<1||(a!=2&&c>15)||(a==2&&c>30)?91733:
(is_upper_z==0?91734:
(a!=0&&is_lower_z==0?91735:
(has_ws==0||invalid_leap==0?91736:
(is_empty==0?91737:
ts_r4_ok(a,101730)))))))):ts_r6_disp_2(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn ts_r6_disp_2(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int = (category==174?a>2||b>100||c>120?91740: (has_tz==0?91741: ((a==0&&(b<1||b>5))||(a==1&&(b<5||b>30))||(a==2&&(b<1||b>10))?91742: ((a!=2&&c<30)||(a==2&&c<60)?91743: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91740)))):(category==175?a>2||b>100||c>30?91750: (has_tz==0?91751: ((a==0&&b<20)||(a==1&&b<25)||(a==2&&b<30)?91752: (c<1||(a!=1&&c>7)||(a==1&&c>15)?91753: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91750)))):(category==176?ts_r4_tpl_6(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91760, 30, 20, 7, 15, 10, 0):(category==177?a>2||b>365||c>100?91770: (has_tz==0?91771: (a==0&&b<1?91772: ((a!=1&&c>10)||(a==1&&c>5)?91773: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91770)))):(category==178?a>2||b>500||c>30?91780: (has_tz==0?91781: (b<1||(a==1&&b>100)?91782: (a!=1&&c<5?91783: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91780)))):(category==179?a>2||b>100||c>100?91790: (has_tz==0?91791: ((a==0&&(b<60||b>90))||(a==1&&(b<30||b>59))||(a==2&&(b<10||b>29))?91792: (b+c!=100?91793: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91790)))):(category==180?a>2||b>100||c>10?91800:
(has_tz==0?91801:
((a==0&&b>24)||(a==1&&(b<25||b>40))||(a==2&&(b<41||b>95))?91802:
((a==0&&c<1)||(a==1&&c<2)||(a==2&&c<3)?91803:
(a!=0&&is_upper_z==0?91804:
(is_lower_z==0?91805:
(has_ws==0||invalid_leap==0?91806:
(is_empty==0?91807:
ts_r4_ok(a,101800)))))))):(category==181?a>2||b>20||c>365?91810: (has_tz==0?91811: ((a==0&&b>2)||(a==1&&b>4)||(a==2&&b>6)?91812: (c<30?91813: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91810)))):(category==182?a>2||b>60||c>10?91820: (has_tz==0?91821: ((a==0&&b<3)||(a==1&&b<7)||(a==2&&b<15)?91822: (c<1||c>5?91823: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91820)))):(category==183?a>2||b>30||c>100?91830: (has_tz==0?91831: ((a!=2&&b>10)||(a==2&&b>15)?91832: ((a==0&&c>0)||(a==1&&c>5)?91833: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91830)))):(category==184?a>2||b>100||c>365?91840: (has_tz==0?91841: ((a==0&&b<15)||(a==1&&b<50)||(a==2&&b<100)?91842: (a==2&&c>180?91843: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91840)))):(category==185?a>2||b>30||c>100?91850: (has_tz==0?91851: ((a!=1&&b>10)||(a==1&&b>15)?91852: ((a==0&&c>15)||(a==1&&c>25)||(a==2&&c>10)?91853: ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91850)))):(category==186?let r = ts_r5_hdr_5(a, b, c, has_tz, 91860, 100, 30, 1, 75, 1, 50, 3, 5, 2) in r >= 0 ? r : ts_r4_tail4(a,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91860):(category==187?ts_r4_tpl_8(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 91870, 150, 60, 100, 24, 36, 48):(category==188?a>2||b>30||c>15?91880: ((a==0&&b<3)||(a==2&&b<5)?91881: ((a==0&&c>3)||(a==1&&c>2)||(a==2&&c>3)?91882: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91880))):(category==189?a>2||b>5||c>168?91890:
(has_tz==0?91891:
((a==0&&b>1)||(a==1&&b>2)||(a==2&&b>3)?91892:
((a==2&&c<12)||(a!=2&&c<24)?91893:
(is_upper_z==0?91894:
(is_lower_z==0||has_ws==0?91895:
(invalid_leap==0?91896:
(is_empty==0?91897:
ts_r4_ok(a,101890)))))))):(category==190?a>2||b>10||c>30?91900: ((a==2&&b>2)||(a!=2&&b>5)?91901: ((a==0&&c>5)||(a==1&&c>7)||(a==2&&c>3)?91902: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91900))):(category==191?let r = ts_r5_hdr_10(a, b, c, 91910, 30, 36, 24, 48, 5, 10, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91910):(category==192?let r = ts_r5_hdr_9(a, b, c, 91920, 30, 30, 2, 5, 2, 7, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91920):(category==193?a>2||b>31||c>10?91930: ((a!=2&&b>10)||(a==2&&b>20)?91931: (c>3?91932: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91930))):(category==194?a>2||b>10||c>15?91940: (b==0||b>7?91941: ((a==1&&c>2)||(a!=1&&c>3)?91942: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91940))):(category==195?a>2||b>30||c>72?91950: ((a!=1&&b<1)?91951: ((a==1&&c>48)||(a!=1&&c>24)?91952: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91950))):(category==196?a>2||b>40||c>60?91960: ((a==0&&b>10)||(a==1&&b>20)||(a==2&&b>15)?91961: ((a==0&&c<12)||(a!=0&&c<6)?91962: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91960))):(category==197?let r = ts_r5_hdr_10(a, b, c, 91970, 45, 24, 36, 12, 14, 30, 7) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91970):(category==198?a>2||b>30||c>5?91980: ((a!=2&&b>5)||(a==2&&b>10)?91981: (c==5?91982: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91980))):(category==199?let r = ts_r5_hdr_4(a, b, c, 91990, 20, 400, 1, 10, 1, 5, 2, 180, 2, 365) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,91990):(category==200?a>2||b>150||c>100?92000: (b!=100?92001: ((a==0&&c>30)||(a==1&&c>50)||(a==2&&c>70)?92002: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92000))):(category==201?let r = ts_r5_hdr_4(a, b, c, 92010, 500, 72, 1, 10, 1, 5, 1, 12, 1, 24) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92010):(category==202?let r = ts_r5_hdr_4(a, b, c, 92020, 80, 15, 0, 25, 0, 15, 0, 7, 0, 10) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92020):(category==203?a>2||b>5000||c>15?92030: ((a==0&&b<100)||(a==1&&b<50)||(a==2&&b<30)?92031: (c<3||c>10?92032: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92030))):(category==204?a>2||b>30||c>80?92040: ((a==0&&(b<3||b>15))||(a==1&&(b<5||b>25))||(a==2&&(b<3||b>10))?92041: ((a==0&&c>50)||(a==1&&c>45)||(a==2&&c>60)?92042: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92040))):(category==205?let r = ts_r5_hdr_2(a, b, c, 92050, 100, 20, 2, 95, 2, 85, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92050):(category==206?a>2||b>100||c>5?92060: ((a==2&&b>40)||(a!=2&&b>75)?92061: (c>3||(a==2&&c>2)?92062: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92060))):(category==207?let r = ts_r5_hdr_2(a, b, c, 92070, 100, 15, 2, 98, 2, 90, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92070):(category==208?let r = ts_r5_hdr_1(a, b, c, 92080, 100, 365, 2, 30, 2, 15, 180, 0, 90) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92080):(category==209?let r = ts_r5_hdr_1(a, b, c, 92090, 100, 60, 1, 100, 1, 95, 20, 2, 10) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92090):(category==210?let r = ts_r5_hdr_6(a, b, c, 92100, 120, 1, 100, 0, 25, 30, 2, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92100):(category==211?let r = ts_r5_hdr_1(a, b, c, 92110, 100, 90, 2, 95, 2, 80, 30, 0, 15) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92110):(category==212?let r = ts_r5_hdr_6(a, b, c, 92120, 5000, 2, 70, 1, 50, 1500, 0, 500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92120):(category==213?let r = ts_r5_hdr_1(a, b, c, 92130, 100, 60, 0, 100, 0, 90, 30, 0, 14) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92130):(category==214?a>2||b>100||c>120?92140: ((a==0&&b<85)||(a!=0&&b<70)?92141: (c==0||(a==2&&c>36)?92142: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92140))):(category==215?let r = ts_r5_hdr_1(a, b, c, 92150, 10000, 50, 1, 9990, 1, 9900, 10, 1, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92150):(category==216?a>2||b>100||c>120?92160: ((a!=0&&b<100)||(a==0&&b<90)?92161: (c==0||(a==1&&c>36)?92162: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92160))):(category==217?let r = ts_r5_hdr_1(a, b, c, 92170, 100, 365, 2, 100, 2, 95, 180, 2, 90) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92170):(category==218?let r = ts_r5_hdr_1(a, b, c, 92180, 100, 100, 2, 95, 2, 75, 40, 2, 20) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92180):(category==219?let r = ts_r5_hdr_2(a, b, c, 92190, 100, 50, 2, 100, 2, 95, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92190):(category==220?let r = ts_r5_hdr_1(a, b, c, 92200, 100, 200, 1, 85, 1, 70, 110, 1, 85) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92200):(category==221?let r = ts_r5_hdr_1(a, b, c, 92210, 100, 8, 2, 100, 2, 90, 4, 2, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92210):(category==222?a>2||b>2000||c>30?92220: ((a==0&&b<500)||(a==1&&b<250)?92221: (a==2&&c>0?92222: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92220))):(category==223?a>2||b>5000||c>365?92230: ((a==2&&b>1000)||(a!=2&&b>2000)?92231: (c<30||(a==0&&c<90)?92232: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92230))):(category==224?a>2||b>720||c>1500?92240: ((a==2&&b>24)||(a==1&&b>48)||(a==0&&b>168)?92241: (b>12&&c<100?92242: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92240))):(category==225?a>2||b>200||c>2000?92250: ((a==2&&b<10)||(a!=2&&b<3)?92251: ((a==0&&c>200)||(a==1&&c>100)||(a==2&&c>50)?92252: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92250))):(category==226?a>2||b>15000||c>1000?92260: ((a==0&&b<10000)||(a==1&&b<5000)||(a==2&&b<11000)?92261: ((a==2&&c>100)||(a!=2&&c>300)?92262: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92260))):(category==227?a>2||b>90||c>100?92270: ((a==1&&b>5)||(a==0&&b>10)||(a==2&&b>20)?92271: ((a!=2&&c==0)||(a==2&&c>0)?92272: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92270))):(category==228?ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92280, 10000, 60, 2000, 500, 2500, 7):(category==229?a>2||b>8000||c>10?92290: ((a==2&&b>3000)||(a!=2&&b>5000)?92291: ((a!=2&&c==0)||(a==2&&c>1)?92292: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92290))):(category==230?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92300, 500000, 50, 500, 50000, 250000):(category==231?a>2||b>60||c>50?92310: ((a==0&&b>3)||(a!=0&&b>10)?92311: (c==0?92312: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92310))):(category==232?ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92320, 1000, 60, 50, 500, 1, 5):(category==233?a>2||b>30||c>500000?92330: ((a==0&&b>1)||(a==1&&b>5)||(a==2&&b>10)?92331: ((a==0&&c>10000)||(a!=0&&c>100000)?92332: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92330))):(category==234?ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92340, 10000, 15000, 3000, 5000, 8000, 10000):(category==235?a>2||b>10000||c>180?92350: ((a==2&&b<1500)||(a!=2&&b<500)?92351: ((a==0&&c<15)||(a!=0&&c<30)?92352: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92350))):(category==236?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92360, 90, 30, 10, 10, 30):(category==237?ts_r4_tpl_5(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92370, 3000, 60, 1000, 1200, 1500, 12):(category==238?ts_r4_tpl_3(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92380, 60, 20, 30, 10, 10):(category==239?a>2||b>10000||c>10000?92390: (c==0?92392: (b<c?92391: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92390))):(category==240?a>2||b>8000||c>180?92400: ((a==0&&b<2000)||(a==1&&b<1000)||(a==2&&b<500)?92401: (c==0||c>120?92402: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92400))):ts_r6_disp_3(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

fn ts_r6_disp_3(category:int,a:int,b:int,c:int,has_tz:int,is_upper_z:int,is_lower_z:int,has_ws:int,invalid_leap:int,is_empty:int) -> int = (category==241?a>2||b>12000||c>90?92410: (b>10000?92411: ((a==2&&c>30)||(a!=2&&c>15)?92412: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92410))):(category==242?a>2||b>10000||c>50?92420: ((a==0&&(c<3||c>15))||(a==1&&(c<10||c>40))||(a==2&&(c<2||c>10))?92421: (b>8500?92422: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92420))):(category==243?a>2||b>10000||c>50?92430: ((a==0&&b>6000)||(a==1&&b>4000)||(a==2&&b>2500)?92431: (b>0&&c==0?92432: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92430))):(category==244?let r = ts_r5_hdr_2(a, b, c, 92440, 10000, 20, 1, 7500, 1, 5000, 2) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92440):(category==245?let r = ts_r5_hdr_8(a, b, c, 92450, 10000, 60, 9950, 2, 10, 2, 20) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92450):(category==246?let r = ts_r5_hdr_9(a, b, c, 92460, 60, 12000, 0, 7, 0, 15, 10000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92460):(category==247?let r = ts_r5_hdr_2(a, b, c, 92470, 20, 10, 1, 10, 1, 5, 0) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92470):(category==248?a>2||b>10000||c>50?92480: (b>8500?92481: (c<2?92482: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92480))):(category==249?a>2||b>10000||c>30?92490: (b>3300?92491: (a==0&&c<3?92492: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92490))):(category==250?a>2||b>100||c>10000?92500: ((a==1&&b<70)||(a!=1&&b<60)?92501: (a!=2&&c<1000?92502: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92500))):(category==251?let r = ts_r5_hdr_7(a, b, c, 92510, 50, 90, 0, 2, 7, 14, 0, 30) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92510):(category==252?let r = ts_r5_hdr_8(a, b, c, 92520, 180, 5000, 12, 1, 0, 1, 2000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92520):(category==253?ts_r4_tpl_10(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92530, 200, 48, 70, 90, 50, 24):(category==254?let r = ts_r5_hdr_7(a, b, c, 92540, 60, 365, 10, 0, 180, 240, 2, 120) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92540):(category==255?a>2||b>10000||c>365?92550: (b==0?92551: ((a==2&&c<30)||(a==1&&c<5)?92552: ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92550))):(category==256?let r = ts_r4_hdr20(a,b,c,92560,50,3,49,0,2500,0,1500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92560):(category==257?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92570, 120, 60, 2, 4000, 2, 5000):(category==258?let r = ts_r4_hdr20(a,b,c,92580,60,3,50,0,2000,0,1000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92580):(category==259?let r = ts_r4_hdr20(a,b,c,92590,25,1,20,2,3500,2,5500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92590):(category==260?let r = ts_r4_hdr20(a,b,c,92600,60,1,49,1,2000,1,3000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92600):(category==261?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92610, 120, 60, 2, 25, 2, 10):(category==262?let r = ts_r4_hdr20(a,b,c,92620,60,1,49,1,3500,1,2500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92620):(category==263?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92630, 120, 60, 0, 4000, 0, 3000):(category==264?let r = ts_r4_hdr20(a,b,c,92640,30,1,20,1,5000,1,4000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92640):(category==265?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92650, 60, 36, 0, 2500, 0, 3500):(category==266?let r = ts_r4_hdr20(a,b,c,92660,120,12,96,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92660):(category==267?ts_r4_tpl_7(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92670, 60, 10000, 6, 48, 9000, 9800):(category==268?ts_r4_tpl_1(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92680, 120, 60, 2, 1500, 2, 2500):(category==269?let r = ts_r4_hdr20(a,b,c,92690,120,6,84,0,3000,0,2000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92690):(category==270?let r = ts_r4_hdr20(a,b,c,92700,120,6,60,1,9500,1,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92700):(category==271?let r = ts_r4_hdr20(a,b,c,92710,120,12,96,0,9000,0,8000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92710):(category==272?let r = ts_r4_hdr20(a,b,c,92720,120,6,60,1,9500,1,8800) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92720):(category==273?let r = ts_r4_hdr20(a,b,c,92730,120,3,60,0,9950,0,9500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92730):(category==274?let r = ts_r4_hdr20(a,b,c,92740,365,1,180,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92740):(category==275?let r = ts_r4_hdr20(a,b,c,92750,120,1,60,0,9900,0,9200) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92750):(category==276?let r = ts_r4_hdr20(a,b,c,92760,120,1,60,2,8500,2,5000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92760):(category==277?let r = ts_r4_hdr20(a,b,c,92770,120,1,60,0,8800,0,8000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92770):(category==278?let r = ts_r4_hdr20(a,b,c,92780,120,1,60,0,9500,0,8500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92780):(category==279?let r = ts_r4_hdr20(a,b,c,92790,120,12,96,2,9600,2,9000) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92790):(category==280?let r = ts_r4_hdr20(a,b,c,92800,120,1,60,1,9900,1,9500) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92800):(category==281?let r = ts_r4_hdr20(a,b,c,92810,120,1,60,0,9800,0,9400) in r >= 0 ? r : ts_r4_tail3(a,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty,92810):(category==282?ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92820, 9800, 9400):(category==283?ts_r4_tpl_12(a, b, c, has_tz, is_upper_z, is_lower_z, has_ws, invalid_leap, is_empty, 92830, 9700, 9300):(category==284?ts_proc_ext_tpl4(92840,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==285?ts_proc_ext_tpl4(92850,1,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==286?ts_proc_ext_tpl4(92860,0,9400,8900,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==287?ts_proc_ext_tpl4(92870,2,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==288?ts_proc_ext_tpl4(92880,1,9450,8950,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==289?ts_proc_ext_tpl4(92890,0,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==290?ts_proc_ext_tpl4(92900,2,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==291?ts_proc_ext_tpl4(92910,1,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==292?ts_proc_ext_tpl4(92920,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==293?ts_proc_ext_tpl4(92930,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==294?ts_proc_ext_tpl4(92940,1,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==295?ts_proc_ext_tpl4(92950,0,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==296?ts_proc_ext_tpl4(92960,2,9900,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==297?ts_proc_ext_tpl4(92970,1,9950,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==298?ts_proc_ext_tpl4(92980,0,9500,9000,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==299?ts_proc_ext_tpl4(92990,2,9550,9050,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==300?ts_proc_ext_tpl4(93000,0,9600,9100,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==301?ts_proc_ext_tpl4(93010,2,9650,9150,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==302?ts_proc_ext_tpl4(93020,0,9700,9200,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==303?ts_proc_ext_tpl4(93030,2,9750,9250,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==304?ts_proc_ext_tpl4(93040,0,9800,9300,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==305?ts_proc_ext_tpl4(93050,2,9850,9350,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==306?ts_proc_ext_tpl4(93060,0,9850,9400,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(category==307?ts_proc_ext_tpl4(93070,2,9900,9450,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):category>=308&&category<=495?ts_proc_ext_tpl_gate(90000+category*10,ts_tpl_a1(category),ts_tpl_a2(category),a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):((category>=496&&category<=677)?(let q0=category-496, half=q0/2, odd=q0%2 in ts_proc_ext_tpl_gate(94960+q0*10,2-odd,9993-half+odd*3,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty)):90099))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))))));

node(TenderIngress)
fn ts_engine_v28(
category:int,
a:int,
b:int,
c:int,
ts_flags:int,
meta_flags:int
)->int=
let is_market_next=ts_flags>=1024?1:0 in
let t1=is_market_next==1?ts_flags-1024:ts_flags in
let is_unsafe_path=t1>=512?1:0 in
let t2=is_unsafe_path==1?t1-512:t1 in
let host_is_b2b=t2>=256?1:0 in
let t3=host_is_b2b==1?t2-256:t2 in
let host_present=t3>=128?1:0 in
let t4=host_present==1?t3-128:t3 in
let is_https=t4>=64?1:0 in
let t5=is_https==1?t4-64:t4 in
let is_empty=t5>=32?1:0 in
let t6=is_empty==1?t5-32:t5 in
let invalid_leap=t6>=16?1:0 in
let t7=invalid_leap==1?t6-16:t6 in
let has_ws=t7>=8?1:0 in
let t8=has_ws==1?t7-8:t7 in
let is_lower_z=t8>=4?1:0 in
let t9=is_lower_z==1?t8-4:t8 in
let is_upper_z=t9>=2?1:0 in
let t10=is_upper_z==1?t9-2:t9 in
let has_tz=t10>=1?1:0 in
let is_overflow=meta_flags>=512?1:0 in
let m1=is_overflow==1?meta_flags-512:meta_flags in
let has_vat_check=m1>=256?1:0 in
let m2=has_vat_check==1?m1-256:m1 in
let origin_verified=m2>=128?1:0 in
let m3=origin_verified==1?m2-128:m2 in
let is_valid_hex=m3>=64?1:0 in
let m4=is_valid_hex==1?m3-64:m3 in
let has_ctrl_byte=m4>=32?1:0 in
let m5=has_ctrl_byte==1?m4-32:m4 in
let has_currency=m5>=16?1:0 in
let m6=has_currency==1?m5-16:m5 in
let has_ru_fmt=m6>=8?1:0 in
let m7=has_ru_fmt==1?m6-8:m6 in
let is_negative=m7>=4?1:0 in
let m8=is_negative==1?m7-4:m7 in
let is_nan_inf=m8>=2?1:0 in
let m9=is_nan_inf==1?m8-2:m8 in
let is_bool=m9>=1?1:0 in
category==1?
(host_present==0?90001:
(is_unsafe_path==1?90002:
(is_https==0?90003:
(host_is_b2b==0?90004:
(b<1||b>66||c<5||c>20?90005:
(is_market_next==1?100002:
(b==1?100003:100001))))))):
(category==2?
(is_bool==1||is_empty==1?90010:
(is_nan_inf==1?90012:
(is_overflow==1||a>100000000000000?90013:
(is_negative==1||a<=0?90011:
(has_vat_check==1?
(b*120==a*100?100012:90014):
(has_ru_fmt==1||has_currency==1?100011:100010)))))):
(category==3?
(is_empty==1?90022:
(invalid_leap==1?90021:
(has_tz==0&&is_upper_z==0&&is_lower_z==0?90020:
(has_ws==1||is_lower_z==1?100021:100020)))):
(category==4?
(is_empty==1||a<=0?90030:
(has_ctrl_byte==1?90031:
(a>c?90032:100030))):
(category==5?
(is_empty==1?100050:90050):
(category==6?
(origin_verified==0?90060:
(is_bool==1||a<1||a>200?90061:100060)):
(category==7?
(is_valid_hex==1&&a>=32&&a<=40?100040:90040):
(category==8?
ts_score_lot(a,b,c,ts_flags):
(category==9?
ts_risk_matrix(a,b,has_tz,is_upper_z,is_lower_z):
(category==10?
(has_tz==1||a<=0?90090:
(a<=24&&is_upper_z==0?90091:
(a<=6?
(is_upper_z==1&&is_lower_z==1?100094:100093):
(a<=24?100092:
(a<=48?100091:100090))))):
(category==11?
ts_procurement_compliance(b,a,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==12?
ts_contract_execution(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==13?
(a<=0||b<=0||c<0||b>a?90130:
(is_empty==0?90131:
(b<c?90132:
(has_tz==0?100133:
(b*4<=a*3?
(has_ws==1&&invalid_leap==0?90133:
(a>15000?
(is_lower_z==1?100132:90134):
(is_lower_z==1?100132:
(is_upper_z==1?100131:90135)))):
100130))))):
(category==14?
(std_in_range(a,1,3)==0||b>365?90140:
(has_tz==0?90141:
(a==2&&has_ws==0?90142:
(invalid_leap==0?90143:
(c>0?
(is_upper_z==1?90144:90145):
(is_empty==1?100140:
(is_lower_z==1&&b>7?90146:
(is_lower_z==0&&b>10?90147:
(a==1?100141:
(a==2?100142:100143)))))))))):
(category==15?
ts_portfolio_budget(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==16?
ts_bank_guarantee(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==17?
ts_counterparty_antitrust(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==18?
ts_tax_accounting_audit(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==19?
ts_logistics_sla(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==20?
(b<=0||c>5000?90200:
(is_lower_z==0?90201:
(c>1500?90202:
(is_empty==1&&has_tz==0&&b>=50000?90203:
(is_empty==1&&invalid_leap==0?90205:
(a*10>b*3?
(has_ws==1?100203:90204):
(a==0&&is_upper_z==1?100202:
(has_tz==1&&c<=500?100201:100200)))))))):
(category==21?
ts_claims_reserves(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==22?
ts_import_substitution(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==23?
ts_warranty_tco(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==24?
ts_antidumping_44fz(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==25?
ts_penalty_delay_calc(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==26?
ts_indep_guarantee_art45(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==27?
(a>100||b>10000||c>10000?90270:
(a>0&&invalid_leap==0?90271:
(has_tz==1||is_lower_z==1?90272:
(is_upper_z==1?90273:
(has_ws==1||c>0?90274:
(b>2500&&is_empty==0?90275:
(a>0?100273:
(b>2500?100272:
(b>0?100271:100270))))))))):
(category==28?
ts_national_regime_1875(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==29?
ts_contract_amendment_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==30?
ts_security_release_art96(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==31?
ts_acceptance_payterm_art94(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==32?
ts_unilateral_termination_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==33?
ts_fas_complaint_art105(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==34?
ts_antidumping_goodfaith_art37(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==35?
(a>1500||b>10000||c>10000?90350:
(has_ws==1?
(b+c!=10000?90353:
(invalid_leap==0?90354:100353)):
(has_tz==0?100350:
(is_lower_z==1?100352:
(a>=730?100351:
(is_upper_z==0?90351:
(is_empty==1?90352:90355))))))):
(category==36?
ts_penalty_1042_tiers(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==37?
ts_nat_regime_priority_art14(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==38?
ts_indep_guarantee_1005(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):
(category==39?
ts_amendment_thresholds_art95(a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty):(ts_r6_disp_0(category,a,b,c,has_tz,is_upper_z,is_lower_z,has_ws,invalid_leap,is_empty))))))))))))))))))))))))))))))))))))))));

// === PILLAR 5 EXECUTABLE PRODUCTION LAWS (+0 B in prod ELF) ===

law tender_oob_category_fails_closed {
  binds: ts_engine_v28;
  when: category <= 0 || category > 677;
  must: result == TenderVerdict::OobSentinel;
  forbid: result == 0;
  witness: (0, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
  witness: (-5, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
  witness: (999, 0, 0, 0, 0, 0) => TenderVerdict::OobSentinel;
}
