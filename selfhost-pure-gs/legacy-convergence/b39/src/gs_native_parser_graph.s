.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_parser_graph.s
# Zero-libc x86-64 port of scalar/Unicode identifier & codepoint bounds from src/native-parser-graph.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pg_pu_f
.pg_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .pg_pu_o
    cmp $'0', %cl; jb .pg_pu_f; cmp $'9', %cl; ja .pg_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .pg_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .pg_pu_l
.pg_pu_o: mov $1, %edx; ret
.pg_pu_f: xor %eax, %eax; xor %edx, %edx; ret

# ASCII identifier start: [A-Za-z_]
is_id_start:
    cmp $'_', %dil; je .iis_y
    cmp $'A', %dil; jb .iis_n
    cmp $'Z', %dil; jbe .iis_y
    cmp $'a', %dil; jb .iis_n
    cmp $'z', %dil; jbe .iis_y
.iis_n: xor %eax, %eax; ret
.iis_y: mov $1, %eax; ret

# ASCII identifier continue: [A-Za-z_0-9]
is_id_cont:
    cmp $'0', %dil; jb .iic_chk
    cmp $'9', %dil; jbe .iic_y
.iic_chk:
    jmp is_id_start
.iic_y: mov $1, %eax; ret


# Write unsigned 64-bit integer in %rdi to fd 1 (no trailing newline)
write_u64:
    push %rbx
    mov %rdi, %rax
    lea buf+31(%rip), %rsi
    movb $0, (%rsi)
    mov $10, %ecx
    test %rax, %rax
    jnz .wu_l
    dec %rsi
    movb $'0', (%rsi)
    jmp .wu_w
.wu_l:
    test %rax, %rax
    jz .wu_w
    xor %edx, %edx
    div %rcx
    add $'0', %dl
    dec %rsi
    mov %dl, (%rsi)
    jmp .wu_l
.wu_w:
    lea buf+31(%rip), %rdx
    sub %rsi, %rdx
    mov $1, %edi
    call gs_sys_write_all
    pop %rbx
    ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_maxcp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_maxcp
    mov %r15, %rdi; lea s_sw(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sw
    mov %r15, %rdi; lea s_ac(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ac
    mov %r15, %rdi; lea s_vid(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_vid
    mov %r15, %rdi; lea s_pg(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_pg
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:  mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_maxcp: mov $1, %edi; lea s_maxcp_out(%rip), %rsi; call write_cstr; jmp exit_ok

# scalar-width <cp> -> 1 if <=65535, 2 if 65536..1114111
.cmd_sw:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $0x10ffff, %rax; ja exit_fail
    cmp $65535, %rax; ja .sw_2
    mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.sw_2:
    mov $1, %edi; lea s_2(%rip), %rsi; call write_cstr; jmp exit_ok

# ascii-class <cp> -> 2 (XID_Start), 1 (XID_Continue digit), 0 (other/invalid)
.cmd_ac:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $127, %rax; ja .ac_0
    mov %al, %dil; call is_id_start; test %rax, %rax; jnz .ac_2
    cmp $'0', %dil; jb .ac_0
    cmp $'9', %dil; jbe .ac_1
.ac_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.ac_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.ac_2: mov $1, %edi; lea s_2(%rip), %rsi; call write_cstr; jmp exit_ok

# page-slot <cp> -> key = cp>>>8, slot = cp&255 (validates <=0x10ffff)
.cmd_pg:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $0x10ffff, %rax; ja exit_fail
    mov %rax, %rbx
    shr $8, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_sp(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    mov %rbx, %rax; and $255, %rax
    mov %rax, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

# valid-ascii-id <str> -> 1 or 0
.cmd_vid:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    movzbl (%r12), %edi; test %dil, %dil; jz .vid_0
    call is_id_start; test %rax, %rax; jz .vid_0
    inc %r12
.vid_l:
    movzbl (%r12), %edi; test %dil, %dil; jz .vid_1
    call is_id_cont; test %rax, %rax; jz .vid_0
    inc %r12; jmp .vid_l
.vid_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.vid_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:      .asciz "info"
s_help:      .asciz "--help"
s_maxcp:     .asciz "max-codepoint"
s_sw:        .asciz "scalar-width"
s_ac:        .asciz "ascii-class"
s_vid:       .asciz "valid-ascii-id"
s_pg:        .asciz "page-slot"
s_0:         .asciz "0\n"
s_1:         .asciz "1\n"
s_2:         .asciz "2\n"
s_sp:        .asciz " "
s_nl:        .asciz "\n"
s_maxcp_out: .asciz "1114111\n"
s_info_out:  .asciz "gs_native_parser_graph cmds=info,max-codepoint,scalar-width,ascii-class,valid-ascii-id,page-slot\n"
s_unknown:   .asciz "error: unknown command\n"
