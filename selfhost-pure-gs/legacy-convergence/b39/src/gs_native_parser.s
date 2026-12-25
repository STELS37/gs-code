.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_parser.s
# Zero-libc x86-64 port of parser head/table constants & indexing from src/native-parser.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .np_pu_f
.np_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .np_pu_o
    cmp $'0', %cl; jb .np_pu_f; cmp $'9', %cl; ja .np_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .np_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .np_pu_l
.np_pu_o: mov $1, %edx; ret
.np_pu_f: xor %eax, %eax; xor %edx, %edx; ret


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
    mov %r15, %rdi; lea s_tdims(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_tdims
    mov %r15, %rdi; lea s_aidx(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_aidx
    mov %r15, %rdi; lea s_hkind(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_hkind
    mov %r15, %rdi; lea s_adims(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_adims
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:  mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_tdims: mov $1, %edi; lea s_tdims_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_adims: mov $1, %edi; lea s_adims_out(%rip), %rsi; call write_cstr; jmp exit_ok

# atom-index <head 0..7> <paren 0..1> <callable 0..3> -> head*8 + paren*4 + callable
.cmd_aidx:
    cmp $5, %r13; jne exit_fail
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $7, %rax; ja exit_fail
    mov %rax, %rbx
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $1, %rax; ja exit_fail
    mov %rax, %r12
    mov 32(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz exit_fail
    cmp $3, %rax; ja exit_fail
    shl $3, %rbx; shl $2, %r12; add %r12, %rbx; add %rax, %rbx
    mov %rbx, %rdi; call write_u64
    mov $1, %edi; lea s_nl(%rip), %rsi; mov $1, %rdx; call gs_sys_write_all
    jmp exit_ok

# head-kind <token> -> 1="(" 5="int" 6="true"/"false" 3=digit 4=quote 0=other
.cmd_hkind:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_lp(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .hk_1
    mov %r12, %rdi; lea s_int(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .hk_5
    mov %r12, %rdi; lea s_true(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .hk_6
    mov %r12, %rdi; lea s_false(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .hk_6
    movzbl (%r12), %ecx
    cmp $'0', %cl; jb .hk_q
    cmp $'9', %cl; jbe .hk_3
.hk_q:
    cmp $'"', %cl; je .hk_4
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.hk_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok
.hk_3: mov $1, %edi; lea s_3(%rip), %rsi; call write_cstr; jmp exit_ok
.hk_4: mov $1, %edi; lea s_4(%rip), %rsi; call write_cstr; jmp exit_ok
.hk_5: mov $1, %edi; lea s_5(%rip), %rsi; call write_cstr; jmp exit_ok
.hk_6: mov $1, %edi; lea s_6(%rip), %rsi; call write_cstr; jmp exit_ok

.section .bss
buf: .skip 64

.section .rodata
s_info:      .asciz "info"
s_help:      .asciz "--help"
s_tdims:     .asciz "atom-table-size"
s_aidx:      .asciz "atom-index"
s_hkind:     .asciz "head-kind"
s_adims:     .asciz "arg-table-dims"
s_lp:        .asciz "("
s_int:       .asciz "int"
s_true:      .asciz "true"
s_false:     .asciz "false"
s_0:         .asciz "0\n"
s_1:         .asciz "1\n"
s_3:         .asciz "3\n"
s_4:         .asciz "4\n"
s_5:         .asciz "5\n"
s_6:         .asciz "6\n"
s_nl:        .asciz "\n"
s_tdims_out: .asciz "64\n"
s_adims_out: .asciz "2 3\n"
s_info_out:  .asciz "gs_native_parser cmds=info,atom-table-size,atom-index,head-kind,arg-table-dims\n"
s_unknown:   .asciz "error: unknown command\n"
