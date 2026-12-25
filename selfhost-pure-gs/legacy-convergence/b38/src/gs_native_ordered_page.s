.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_ordered_page.s
# Zero-libc x86-64 port of parameter validation from src/native-ordered-page.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

parse_u64:
    xor %rax, %rax; xor %rdx, %rdx
    movzbl (%rdi), %ecx; test %cl, %cl; jz .op_pu_f
.op_pu_l:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .op_pu_o
    cmp $'0', %cl; jb .op_pu_f; cmp $'9', %cl; ja .op_pu_f
    sub $'0', %cl
    mov %rax, %r8; movabs $100000000000000000, %r9; cmp %r9, %r8; ja .op_pu_f
    imul $10, %rax, %rax; movzbl %cl, %ecx; add %rcx, %rax; inc %rdi; jmp .op_pu_l
.op_pu_o: mov $1, %edx; ret
.op_pu_f: xor %eax, %eax; xor %edx, %edx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall
print_true: mov $1, %edi; lea s_true(%rip), %rsi; call write_cstr; jmp exit_ok
print_false: mov $1, %edi; lea s_false(%rip), %rsi; call write_cstr; jmp exit_ok

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_pv(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_pv
    mov %r15, %rdi; lea s_sl(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_sl
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_sl:   mov $1, %edi; lea s_sl_out(%rip), %rsi; call write_cstr; jmp exit_ok

# params-valid <len> <start> <stride> <n>
.cmd_pv:
    cmp $6, %r13; jne print_false
    mov 16(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp $128, %rax; ja print_false; mov %rax, %r12   # len
    mov 24(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp $1, %rax; ja print_false; mov %rax, %rbx     # start
    mov 32(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp $1, %rax; je .pv_s_ok
    cmp $2, %rax; jne print_false
.pv_s_ok:
    mov %rax, %r15                                   # stride
    mov 40(%r14), %rdi; call parse_u64; test %rdx, %rdx; jz print_false
    cmp $128, %rax; ja print_false                   # n
    test %rax, %rax; jz print_true
    dec %rax
    imul %r15, %rax
    add %rbx, %rax
    cmp %r12, %rax
    jb print_true
    jmp print_false

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_pv:       .asciz "params-valid"
s_sl:       .asciz "safe-limit"
s_true:     .asciz "true\n"
s_false:    .asciz "false\n"
s_sl_out:   .asciz "9007199254740991\n"
s_info_out: .asciz "gs_native_ordered_page cmds=info,params-valid,safe-limit\n"
s_unknown:  .asciz "error: unknown command\n"
