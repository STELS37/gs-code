.section .note.GNU-stack,"",@progbits

.text
.global _start

# gs_native_machine_linux.s
# Zero-libc x86-64 port of core constants & validators from src/native-machine-linux.mjs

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
    jz .m_pu_fail
.m_pu_loop:
    movzbl (%rdi), %ecx
    test %cl, %cl
    jz .m_pu_ok
    cmp $'0', %cl
    jb .m_pu_fail
    cmp $'9', %cl
    ja .m_pu_fail
    sub $'0', %cl
    mov %rax, %r8
    movabs $100000000000000000, %r9
    cmp %r9, %r8
    ja .m_pu_fail
    imul $10, %rax, %rax
    movzbl %cl, %ecx
    add %rcx, %rax
    inc %rdi
    jmp .m_pu_loop
.m_pu_ok:
    mov $1, %edx
    ret
.m_pu_fail:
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
    lea s_clock_mode(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_clock_mode

    mov %r15, %rdi
    lea s_clock_exit(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_clock_exit

    mov %r15, %rdi
    lea s_clock_bytes(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_clock_bytes

    mov %r15, %rdi
    lea s_filter_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_filter_valid

    mov %r15, %rdi
    lea s_isolate_valid(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .cmd_isolate_valid

    mov $2, %edi
    lea s_unknown(%rip), %rsi
    call write_cstr
    jmp exit_fail

.cmd_info:
    mov $1, %edi
    lea s_info_out(%rip), %rsi
    call write_cstr
    jmp exit_ok

.cmd_clock_mode:
    cmp $3, %r13
    jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_op_snap(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_0
    mov %r12, %rdi
    lea s_op_mono(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_1
    mov %r12, %rdi
    lea s_op_boot(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_2
    mov %r12, %rdi
    lea s_op_cal(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_3
    jmp exit_fail

.cmd_clock_exit:
    cmp $3, %r13
    jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_ex_ok(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_0
    mov %r12, %rdi
    lea s_ex_io(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_2
    mov %r12, %rdi
    lea s_ex_inv(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_3
    mov %r12, %rdi
    lea s_ex_iso(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_5
    mov %r12, %rdi
    lea s_ex_clk(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_6
    jmp exit_fail

.cmd_clock_bytes:
    cmp $3, %r13
    jne exit_fail
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_op_snap(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_48
    mov %r12, %rdi
    lea s_op_mono(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_16
    mov %r12, %rdi
    lea s_op_boot(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_16
    mov %r12, %rdi
    lea s_op_cal(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz .p_24
    jmp exit_fail

.cmd_filter_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %rdi
    call parse_u64
    test %rdx, %rdx
    jz print_false
    test %rax, %rax
    jz print_false
    test $3, %rax
    jnz print_false
    shr $2, %rax
    cmp $255, %rax
    ja print_false
    jmp print_true

.cmd_isolate_valid:
    cmp $3, %r13
    jne print_false
    mov 16(%r14), %r12
    mov %r12, %rdi
    lea s_lit_true(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    mov %r12, %rdi
    lea s_lit_false(%rip), %rsi
    call gs_cstr_eq
    test %rax, %rax
    jnz print_true
    jmp print_false

.p_0:  mov $1, %edi; lea s_0(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_1:  mov $1, %edi; lea s_1(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_2:  mov $1, %edi; lea s_2(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_3:  mov $1, %edi; lea s_3(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_5:  mov $1, %edi; lea s_5(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_6:  mov $1, %edi; lea s_6(%rip), %rsi;  call write_cstr; jmp exit_ok
.p_16: mov $1, %edi; lea s_16(%rip), %rsi; call write_cstr; jmp exit_ok
.p_24: mov $1, %edi; lea s_24(%rip), %rsi; call write_cstr; jmp exit_ok
.p_48: mov $1, %edi; lea s_48(%rip), %rsi; call write_cstr; jmp exit_ok

.section .rodata
s_info:          .asciz "info"
s_help:          .asciz "--help"
s_clock_mode:    .asciz "clock-mode"
s_clock_exit:    .asciz "clock-exit"
s_clock_bytes:   .asciz "clock-bytes"
s_filter_valid:  .asciz "filter-words-valid"
s_isolate_valid: .asciz "isolate-valid"
s_op_snap:       .asciz "snapshot"
s_op_mono:       .asciz "sleep-monotonic"
s_op_boot:       .asciz "sleep-boottime"
s_op_cal:        .asciz "calendar-input"
s_ex_ok:         .asciz "success"
s_ex_io:         .asciz "ioFailure"
s_ex_inv:        .asciz "invalidTimespec"
s_ex_iso:        .asciz "isolationFailure"
s_ex_clk:        .asciz "clockFailure"
s_lit_true:      .asciz "true"
s_lit_false:     .asciz "false"
s_true:          .asciz "true\n"
s_false:         .asciz "false\n"
s_0:  .asciz "0\n"
s_1:  .asciz "1\n"
s_2:  .asciz "2\n"
s_3:  .asciz "3\n"
s_5:  .asciz "5\n"
s_6:  .asciz "6\n"
s_16: .asciz "16\n"
s_24: .asciz "24\n"
s_48: .asciz "48\n"
s_info_out:      .asciz "gs_native_machine_linux schema=gs-code/native-linux-clock-v1 cmds=info,clock-mode,clock-exit,clock-bytes,filter-words-valid,isolate-valid\n"
s_unknown:       .asciz "error: unknown command\n"
