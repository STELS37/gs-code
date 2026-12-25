.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_snapshot.s
# Zero-libc x86-64 port of snapshotCollectionPaths from src/snapshot.mjs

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
    mov %r15, %rdi; lea s_cols(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cols
    mov %r15, %rdi; lea s_cc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_cc
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info: mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_cols: mov $1, %edi; lea s_cols_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_cc:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea c_0(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_1(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_2(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_3(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_4(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_5(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_6(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_7(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_8(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_9(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_10(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_11(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea c_12(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:     .asciz "info"
s_help:     .asciz "--help"
s_cols:     .asciz "collections"
s_cc:       .asciz "check-collection"
c_0:        .asciz "inputs"
c_1:        .asciz "nodes"
c_2:        .asciz "edges"
c_3:        .asciz "effects"
c_4:        .asciz "boundaries"
c_5:        .asciz "diagnostics"
c_6:        .asciz "components"
c_7:        .asciz "flow.ports"
c_8:        .asciz "flow.edges"
c_9:        .asciz "flow.boundaries"
c_10:       .asciz "interfaces.facts"
c_11:       .asciz "interfaces.links"
c_12:       .asciz "interfaces.checks"
s_0:        .asciz "0\n"
s_1:        .asciz "1\n"
s_cols_out: .asciz "inputs nodes edges effects boundaries diagnostics components flow.ports flow.edges flow.boundaries interfaces.facts interfaces.links interfaces.checks\n"
s_info_out: .asciz "gs_snapshot cmds=info,collections,check-collection\n"
s_unknown:  .asciz "error: unknown command\n"
