.intel_syntax noprefix
.global _start

.section .rodata
s_usage:      .asciz "USAGE: gs_native_machine_targets <targets|args <target>|regs <target>|info <target>>\n"
s_err_unk:    .asciz "ERROR: Unknown machine target\n"
s_cmd_tgts:   .asciz "targets"
s_cmd_args:   .asciz "args"
s_cmd_regs:   .asciz "regs"
s_cmd_info:   .asciz "info"

s_t_x64:      .asciz "x86_64-sysv"
s_t_arm:      .asciz "armv7m-thumb"
s_t_rv:       .asciz "riscv32-ilp32"

s_tgts_out:   .asciz "x86_64-sysv\narmv7m-thumb\nriscv32-ilp32\n"

s_args_x64:   .asciz "7,6,2,1,8,9\n"
s_args_arm:   .asciz "0,1,2,3\n"
s_args_rv:    .asciz "10,11,12,13,14,15,16,17\n"

s_regs_x64:   .asciz "0,1,2,6,7,8,9,10,11\n"
s_regs_arm:   .asciz "0,1,2,3,12\n"
s_regs_rv:    .asciz "10,11,12,13,14,15,16,17,5,6,7,28,29,30,31\n"

s_info_x64:   .asciz "x86_64-sysv:0:64:64:1:16:8:8:2147483632:sysv-amd64-signed-i64-arguments/conditional-on-gs-requires\n"
s_info_arm:   .asciz "armv7m-thumb:0:32:32:2:8:0:0:4096:aapcs32-signed-i32-arguments/word-result/conditional-on-gs-requires\n"
s_info_rv:    .asciz "riscv32-ilp32:10:32:32:4:16:0:0:2032:riscv-rv32im-ilp32-signed-i32-arguments/word-result/conditional-on-gs-requires\n"

.section .text

print_fd:
    push rbx
    push r12
    mov rbx, rdi
    mov r12, rsi
    mov rdi, rsi
    call gs_cstr_len
    mov rdx, rax
    mov rdi, rbx
    mov rsi, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

eq_cstr:
.eq_l:
    mov al, [rdi]
    mov cl, [rsi]
    cmp al, cl
    jne .eq_no
    test al, al
    jz .eq_yes
    inc rdi
    inc rsi
    jmp .eq_l
.eq_yes:
    mov eax, 1
    ret
.eq_no:
    xor eax, eax
    ret

resolve_target:
    push rbx
    mov rbx, rdi
    lea rsi, [rip + s_t_x64]
    call eq_cstr
    test eax, eax
    jz .rt_arm
    mov eax, 0
    pop rbx
    ret
.rt_arm:
    mov rdi, rbx
    lea rsi, [rip + s_t_arm]
    call eq_cstr
    test eax, eax
    jz .rt_rv
    mov eax, 1
    pop rbx
    ret
.rt_rv:
    mov rdi, rbx
    lea rsi, [rip + s_t_rv]
    call eq_cstr
    test eax, eax
    jz .rt_bad
    mov eax, 2
    pop rbx
    ret
.rt_bad:
    mov eax, -1
    pop rbx
    ret

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jl .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_tgts]
    call eq_cstr
    test eax, eax
    jz .chk_args
    cmp r12, 2
    jne .usage
    mov edi, 1
    lea rsi, [rip + s_tgts_out]
    call print_fd
    jmp .done

.chk_args:
    mov rdi, r14
    lea rsi, [rip + s_cmd_args]
    call eq_cstr
    test eax, eax
    jz .chk_regs
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call resolve_target
    cmp eax, 0
    jl .unknown
    je .a_x64
    cmp eax, 1
    je .a_arm
    lea rsi, [rip + s_args_rv]
    jmp .out_ok
.a_x64:
    lea rsi, [rip + s_args_x64]
    jmp .out_ok
.a_arm:
    lea rsi, [rip + s_args_arm]
    jmp .out_ok

.chk_regs:
    mov rdi, r14
    lea rsi, [rip + s_cmd_regs]
    call eq_cstr
    test eax, eax
    jz .chk_info
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call resolve_target
    cmp eax, 0
    jl .unknown
    je .r_x64
    cmp eax, 1
    je .r_arm
    lea rsi, [rip + s_regs_rv]
    jmp .out_ok
.r_x64:
    lea rsi, [rip + s_regs_x64]
    jmp .out_ok
.r_arm:
    lea rsi, [rip + s_regs_arm]
    jmp .out_ok

.chk_info:
    mov rdi, r14
    lea rsi, [rip + s_cmd_info]
    call eq_cstr
    test eax, eax
    jz .usage
    cmp r12, 3
    jne .usage
    mov rdi, [r13 + 16]
    call resolve_target
    cmp eax, 0
    jl .unknown
    je .i_x64
    cmp eax, 1
    je .i_arm
    lea rsi, [rip + s_info_rv]
    jmp .out_ok
.i_x64:
    lea rsi, [rip + s_info_x64]
    jmp .out_ok
.i_arm:
    lea rsi, [rip + s_info_arm]

.out_ok:
    mov edi, 1
    call print_fd
.done:
    xor edi, edi
    call gs_sys_exit_group

.unknown:
    mov edi, 2
    lea rsi, [rip + s_err_unk]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
