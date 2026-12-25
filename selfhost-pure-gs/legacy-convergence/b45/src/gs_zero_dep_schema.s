.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_zero_dep_schema.s
# Zero-libc x86-64 port of z schema builder registry from src/zero-dep-schema.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_blds(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_blds
    mov %r15, %rdi; lea s_cb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cb
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_blds: mov $1, %edi; lea s_blds_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cb:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea b_0(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_4(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_5(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_6(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_7(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_8(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_9(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_10(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_11(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_12(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea b_13(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_blds:     .asciz "builders"
s_cb:       .asciz "check-builder"
b_0:        .asciz "string"
b_1:        .asciz "number"
b_2:        .asciz "boolean"
b_3:        .asciz "json"
b_4:        .asciz "enum"
b_5:        .asciz "literal"
b_6:        .asciz "array"
b_7:        .asciz "union"
b_8:        .asciz "discriminatedUnion"
b_9:        .asciz "record"
b_10:       .asciz "tuple"
b_11:       .asciz "strictObject"
b_12:       .asciz "looseObject"
b_13:       .asciz "unknown"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_blds_out: .asciz "string number boolean json enum literal array union discriminatedUnion record tuple strictObject looseObject unknown\n"
s_info_out: .asciz "gs_zero_dep_schema cmds=info,builders,check-builder\n"
s_unknown:  .asciz "error: unknown command\n"
