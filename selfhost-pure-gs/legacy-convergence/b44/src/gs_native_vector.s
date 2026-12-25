.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_vector.s
# Zero-libc x86-64 port of vectorKinds, valid coord regex, and visibility checks from src/native-vector.mjs

write_cstr:
    push %rbx; push %r12
    mov %edi, %ebx; mov %rsi, %r12
    mov %r12, %rdi; call gs_cstr_len
    mov %ebx, %edi; mov %r12, %rsi; mov %rax, %rdx
    call gs_sys_write_all
    pop %r12; pop %rbx; ret

# Matches /^(0|-?[1-9][0-9]*)$/
valid_coord:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .vc_0
    cmp $'0', %cl; jne .vc_not0
    cmpb $0, 1(%rdi); je .vc_1
    jmp .vc_0
.vc_not0:
    cmp $'-', %cl; jne .vc_first
    inc %rdi
.vc_first:
    movzbl (%rdi), %ecx
    cmp $'1', %cl; jb .vc_0
    cmp $'9', %cl; ja .vc_0
    inc %rdi
.vc_rest:
    movzbl (%rdi), %ecx; test %cl, %cl; jz .vc_1
    cmp $'0', %cl; jb .vc_0
    cmp $'9', %cl; ja .vc_0
    inc %rdi; jmp .vc_rest
.vc_1: mov $1, %eax; ret
.vc_0: xor %eax, %eax; ret

exit_ok: xor %edi, %edi; mov $60, %eax; syscall
exit_fail: mov $1, %edi; mov $60, %eax; syscall

_start:
    mov (%rsp), %r13; lea 8(%rsp), %r14
    cmp $2, %r13; jl .cmd_info
    mov 8(%r14), %r15
    mov %r15, %rdi; lea s_info(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_help(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_info
    mov %r15, %rdi; lea s_kinds(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_kinds
    mov %r15, %rdi; lea s_ck(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_ck
    mov %r15, %rdi; lea s_vc(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_vc
    mov %r15, %rdi; lea s_vl(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_vl
    mov %r15, %rdi; lea s_vb(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .cmd_vb
    mov $2, %edi; lea s_unknown(%rip), %rsi; call write_cstr; jmp exit_fail

.cmd_info:  mov $1, %edi; lea s_info_out(%rip), %rsi; call write_cstr; jmp exit_ok
.cmd_kinds: mov $1, %edi; lea s_kinds_out(%rip), %rsi; call write_cstr; jmp exit_ok

.cmd_ck:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi; lea s_rect(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea s_ell(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea s_line(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea s_bez(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    mov %r12, %rdi; lea s_path(%rip), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_1
    jmp .out_0

.cmd_vc:
    cmp $3, %r13; jne exit_fail
    mov 16(%r14), %rdi; call valid_coord
    test %eax, %eax; jnz .out_1
    jmp .out_0

.cmd_vl:
    cmp $6, %r13; jne exit_fail
    mov 16(%r14), %rdi; mov 32(%r14), %rsi; call gs_cstr_eq; test %rax, %rax; jz .out_1
    mov 24(%r14), %rdi; mov 40(%r14), %rsi; call gs_cstr_eq; test %rax, %rax; jz .out_1
    jmp .out_0

.cmd_vb:
    cmp $6, %r13; jne exit_fail
    mov 16(%r14), %rdi; mov 32(%r14), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_0
    mov 24(%r14), %rdi; mov 40(%r14), %rsi; call gs_cstr_eq; test %rax, %rax; jnz .out_0
    jmp .out_1

.out_0: mov $1, %edi; lea s_0(%rip), %rsi; call write_cstr; jmp exit_ok
.out_1: mov $1, %edi; lea s_1(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:      .asciz "info"
s_help:      .asciz "--help"
s_kinds:     .asciz "kinds"
s_ck:        .asciz "check-kind"
s_vc:        .asciz "valid-coord"
s_vl:        .asciz "visible-line"
s_vb:        .asciz "visible-box"
s_rect:      .asciz "rect"
s_ell:       .asciz "ellipse"
s_line:      .asciz "line"
s_bez:       .asciz "bezier"
s_path:      .asciz "path"
s_0:         .asciz "0\n"
s_1:         .asciz "1\n"
s_kinds_out: .asciz "rect ellipse line bezier path\n"
s_info_out:  .asciz "gs_native_vector cmds=info,kinds,check-kind,valid-coord,visible-line,visible-box\n"
s_unknown:   .asciz "error: unknown command\n"
