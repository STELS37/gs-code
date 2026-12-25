.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_verify.s
# Zero-libc x86-64 port of core validators from src/native-machine-verify.mjs

write_cstr:
    push %rbx
    push %r12
    mov %edi, %ebx
    mov %rsi, %r12
    mov %r12, %rdi
    call gs_cstr_len
    mov %ebx, %edi
    mov %r12, %rsi
    mov %rax, %rdx
    call gs_sys_write_all
    pop %r12
    pop %rbx
    ret

parse_u64:
    xor %rax, %rax
    xor %rdx, %rdx
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mv_pu_fail
.mv_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .mv_pu_ok
    cmp $'0', %cl
    jb .mv_pu_fail
    cmp $'9', %cl
    ja .mv_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .mv_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .mv_pu_loop
.mv_pu_ok:
    mov $1, %edx
    ret
.mv_pu_fail:
    xor %eax, %eax
    xor %edx, %edx
    ret

exit_ok:
    xor %edi, %edi
    mov $60, %eax
    syscall

exit_fail:
    mov $1, %edi
    mov $60, %eax
    syscall

print_true:
    mov $1, %edi
    lea s_true(%rip), %rsi
    call write_cstr
    jmp exit_ok

print_false:
    mov $1, %edi
    lea s_false(%rip), %rsi
    call write_cstr
    jmp exit_ok

_start:
    mov (%rsp), %r13
    lea 8(%rsp), %r14

    cmp $2, %r13
    jl .cmd_info

    mov 8(%r14), %r15

    mov %r15, %rdi
    lea s_info(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_help(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_info

    mov %r15, %rdi
    lea s_repr_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_repr_valid

    mov %r15, %rdi
    lea s_stream_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_stream_valid

    mov %r15, %rdi
    lea s_reg_allowed(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_reg_allowed

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

# repr-valid <width> <signed|unsigned> <true|false>
.cmd_repr_valid:
    cmp $5, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    mov %rax, %r12                # width

    # interp check: signed=1, unsigned=2
    mov 24(%r14), %rbx
    mov %rbx, %rdi
    lea s_signed(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .rv_is_signed
    mov %rbx, %rdi
    lea s_unsigned(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jz print_false
    mov $2, %r15d
    jmp .rv_check_phys
.rv_is_signed:
    mov $1, %r15d

.rv_check_phys:
    mov 32(%r14), %rbx
    mov %rbx, %rdi
    lea s_lit_true(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .rv_phys_true
    mov %rbx, %rdi
    lea s_lit_false(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jz print_false
    xor %ebx, %ebx
    jmp .rv_eval
.rv_phys_true:
    mov $1, %ebx

.rv_eval:
    # if physical && (width != 32 || interp != unsigned) => false
    test %ebx, %ebx
    jz .rv_nonphys
    cmp $32, %r12
    jne print_false
    cmp $2, %r15d
    jne print_false
    jmp print_true
.rv_nonphys:
    cmp $32, %r12
    je print_true
    cmp $64, %r12
    jne print_false
    cmp $1, %r15d
    jne print_false
    jmp print_true

# stream-valid <len> (1..65536)
.cmd_stream_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $1, %rax
    jb print_false
    cmp $65536, %rax
    ja print_false
    jmp print_true

# reg-allowed <0..15> <true|false>
.cmd_reg_allowed:
    cmp $4, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    cmp $15, %rax
    ja print_false
    mov %rax, %r12

    mov 24(%r14), %rbx
    mov %rbx, %rdi
    lea s_lit_true(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .ra_phys
    mov %rbx, %rdi
    lea s_lit_false(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jz print_false
    jmp print_true
.ra_phys:
    cmp $11, %r12
    je print_false
    jmp print_true

.section .rodata
s_info:         .asciz "info"
s_help:         .asciz "--help"
s_repr_valid:   .asciz "repr-valid"
s_stream_valid: .asciz "stream-valid"
s_reg_allowed:  .asciz "reg-allowed"
s_signed:       .asciz "signed"
s_unsigned:     .asciz "unsigned"
s_lit_true:     .asciz "true"
s_lit_false:    .asciz "false"
s_true:         .asciz "true\n"
s_false:        .asciz "false\n"
s_info_out:     .asciz "gs_native_machine_verify cmds=info,repr-valid,stream-valid,reg-allowed\n"
s_unknown:      .asciz "error: unknown command\n"
