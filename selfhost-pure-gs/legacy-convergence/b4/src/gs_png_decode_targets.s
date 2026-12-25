.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_png_decode_targets <modules|domains|targets|record-entries>\n"
s_cmd_mods:  .asciz "modules"
s_cmd_doms:  .asciz "domains"
s_cmd_targs: .asciz "targets"
s_cmd_rec:   .asciz "record-entries"

s_mods:  .asciz "stdlib/png-decode.gs\n"
s_doms:  .asciz "n:0:4294967295\nstart:0:4294967295\noutputDepth:8:16\nformat:0:2\n"
s_targs: .asciz "native-png-inspect-linux:stdlib/png-decode.gs:pngd_inspect:0\nnative-png-extract-linux:stdlib/png-decode.gs:pngd_extract:0\nnative-png-plan-linux:stdlib/png-decode.gs:pngd_plan:0\nnative-png-finish-linux:stdlib/png-decode.gs:pngd_finish:1\n"
s_rec:   .asciz "pngd_inspect\npngd_extract\npngd_plan\npngd_expand\npngd_expand_at\npngd_finish\ncompression_inflate\n"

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

_start:
    mov r12, [rsp]
    lea r13, [rsp + 8]
    cmp r12, 2
    jne .usage

    mov r14, [r13 + 8]

    mov rdi, r14
    lea rsi, [rip + s_cmd_mods]
    call eq_cstr
    test eax, eax
    jz .chk_doms
    mov edi, 1
    lea rsi, [rip + s_mods]
    call print_fd
    jmp .done

.chk_doms:
    mov rdi, r14
    lea rsi, [rip + s_cmd_doms]
    call eq_cstr
    test eax, eax
    jz .chk_targs
    mov edi, 1
    lea rsi, [rip + s_doms]
    call print_fd
    jmp .done

.chk_targs:
    mov rdi, r14
    lea rsi, [rip + s_cmd_targs]
    call eq_cstr
    test eax, eax
    jz .chk_rec
    mov edi, 1
    lea rsi, [rip + s_targs]
    call print_fd
    jmp .done

.chk_rec:
    mov rdi, r14
    lea rsi, [rip + s_cmd_rec]
    call eq_cstr
    test eax, eax
    jz .usage
    mov edi, 1
    lea rsi, [rip + s_rec]
    call print_fd

.done:
    xor edi, edi
    call gs_sys_exit_group

.usage:
    mov edi, 2
    lea rsi, [rip + s_usage]
    call print_fd
    mov edi, 2
    call gs_sys_exit_group
