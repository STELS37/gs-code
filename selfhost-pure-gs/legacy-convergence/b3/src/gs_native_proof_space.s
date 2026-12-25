.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_native_proof_space <false|true|path> <platform> <home> <env_proof_space|-> <cache_or_localappdata|->\n"
s_false:     .asciz "false"
s_true:      .asciz "true"
s_win32:     .asciz "win32"
s_cache_suf: .asciz "/.cache"
s_tail:      .asciz "/gs-code/proof-space-v1\n"
s_nl:        .asciz "\n"
s_err_abs_s: .asciz "ERROR: Expected an absolute native proof space path\n"
s_err_abs_e: .asciz "ERROR: GS_CODE_PROOF_SPACE must be an absolute directory\n"
s_err_empty: .asciz "ERROR: home required when cache base is unset\n"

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

is_unset:
    mov al, [rdi]
    test al, al
    jz .iu_yes
    cmp al, '-'
    jne .iu_no
    cmp byte ptr [rdi + 1], 0
    jne .iu_no
.iu_yes:
    mov eax, 1
    ret
.iu_no:
    xor eax, eax
    ret

print_no_trail_slash:
    push rbx
    push r12
    mov rbx, rdi
    call gs_cstr_len
    mov r12, rax
.pt_l:
    cmp r12, 1
    jle .pt_go
    cmp byte ptr [rbx + r12 - 1], '/'
    jne .pt_go
    dec r12
    jmp .pt_l
.pt_go:
    mov edi, 1
    mov rsi, rbx
    mov rdx, r12
    call gs_sys_write_all
    pop r12
    pop rbx
    ret

_start:
    mov r12, [rsp]          # argc
    lea r13, [rsp + 8]      # argv
    cmp r12, 6
    jne .usage

    mov r14, [r13 + 8]      # space
    # false -> disabled (empty output, rc=0)
    mov rdi, r14
    lea rsi, [rip + s_false]
    call eq_cstr
    test eax, eax
    jnz .exit_ok

    # true -> inspect env_proof_space and cache base
    mov rdi, r14
    lea rsi, [rip + s_true]
    call eq_cstr
    test eax, eax
    jnz .mode_true

    # explicit string path -> must start with '/'
    cmp byte ptr [r14], '/'
    jne .bad_abs_space
    mov rdi, r14
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    jmp .exit_ok

.mode_true:
    mov rbx, [r13 + 32]     # env_proof_space
    mov rdi, rbx
    call is_unset
    test eax, eax
    jnz .no_env_space
    cmp byte ptr [rbx], '/'
    jne .bad_abs_env
    mov rdi, rbx
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_nl]
    call print_fd
    jmp .exit_ok

.no_env_space:
    mov r15, [r13 + 40]     # cache_or_localappdata
    mov rdi, r15
    call is_unset
    test eax, eax
    jnz .use_home
    cmp byte ptr [r15], '/'
    jne .use_home
    mov rdi, r15
    call print_no_trail_slash
    jmp .emit_tail

.use_home:
    mov rbp, [r13 + 24]     # home
    mov rdi, rbp
    call is_unset
    test eax, eax
    jnz .bad_empty
    mov rdi, rbp
    call print_no_trail_slash
    mov edi, 1
    lea rsi, [rip + s_cache_suf]
    call print_fd

.emit_tail:
    mov edi, 1
    lea rsi, [rip + s_tail]
    call print_fd

.exit_ok:
    xor edi, edi
    call gs_sys_exit_group

.bad_abs_space:
    mov edi, 2
    lea rsi, [rip + s_err_abs_s]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.bad_abs_env:
    mov edi, 2
    lea rsi, [rip + s_err_abs_e]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.bad_empty:
    mov edi, 2
    lea rsi, [rip + s_err_empty]
    call print_fd
    mov edi, 1
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
