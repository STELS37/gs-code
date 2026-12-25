.intel_syntax noprefix
.global _start

.section .rodata
s_usage:     .asciz "USAGE: gs_raster_image_targets <modules|domains|targets|record-entries>\n"
s_cmd_mods:  .asciz "modules"
s_cmd_doms:  .asciz "domains"
s_cmd_targs: .asciz "targets"
s_cmd_rec:   .asciz "record-entries"

s_mods:  .asciz "selfhost/raster-pixels.gs\nstdlib/raster-image.gs\n"
s_doms:  .asciz "sw:0:1073741823\nsh:0:1073741823\ndw:0:1073741823\ndh:0:1073741823\ntw:0:1073741823\nth:0:1073741823\nbase:0:1073741823\ncx:0:1073741823\ncy:0:1073741823\ncw:0:1073741823\nch:0:1073741823\norientation:0:8\nfilter:0:1\nleft:-2147483648:2147483647\ntop:-2147483648:2147483647\nopacity:0:255\n"
s_targs: .asciz "native-image-transform-linux:stdlib/raster-image.gs:image_transform:0:1:2:1\nnative-image-resize-linux:stdlib/raster-image.gs:image_resize:0:1:2:1\nnative-image-composite-linux:stdlib/raster-image.gs:image_composite:0:1:2:1\n"
s_rec:   .asciz "image_transform\nimage_transform_values\nimage_resize\nimage_composite\n"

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
