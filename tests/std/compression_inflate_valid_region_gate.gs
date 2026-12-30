// Native O32 gate for src/stdlib/compression.gs valid-region zlib inflate.
/// Gate: verify lookup tables, CRC-32 table parity, and zlib mod helper.
fn civ_check_tables()->int =
  compression_workspace()!=2048 ? 10 :
  df_crc_table(0)!=0 ? 11 :
  df_crc_table(1)!=1996959894 ? 12 :
  df_crc_table(128)!=3988292384 ? 13 :
  df_crc_table(255)!=755167117 ? 14 :
  df_order(0)!=16 ? 15 :
  df_order(3)!=0 ? 16 :
  df_order(18)!=15 ? 17 :
  df_order(19)!=0 ? 18 :
  df_length_base(0)!=3 ? 19 :
  df_length_base(28)!=258 ? 20 :
  df_length_base(29)!=0 ? 21 :
  df_zlib_mod(65536,15)!=65505 ? 22 :
  df_zlib_mod(30,15)!=30 ? 23 :
  0;
/// Gate: main entry exercising table parity on native O32 ELF.
effect(pure) fn main()->int = civ_check_tables();
