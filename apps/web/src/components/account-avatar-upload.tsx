'use client'

import uploadsApi from '@/apis/uploads.api'
import { IMAGE_INPUT_ACCEPT, MAX_AVATAR_IMAGE_FILES } from '@/constants/media'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { getInitials } from '@/lib/utils/text'
import { validateImageFile, withUnchangedImageHint } from '@/lib/utils/upload'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ImageSquareIcon } from '@phosphor-icons/react/dist/csr/ImageSquare'
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple'
import { UserIcon } from '@phosphor-icons/react/dist/csr/User'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import Image from 'next/image'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

interface AccountAvatarUploadProps {
  value: string | undefined
  onChange: (value: string | undefined) => void
  originalValue?: string
  fallbackText?: string
  disabled?: boolean
  onUploadingChange?: (isUploading: boolean) => void
}

export default function AccountAvatarUpload({
  value,
  onChange,
  originalValue,
  fallbackText,
  disabled = false,
  onUploadingChange,
}: AccountAvatarUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const previewUrl = value?.trim() || undefined
  const isRestorable = Boolean(previewUrl && originalValue && previewUrl !== originalValue)
  const removeActionLabel = isRestorable ? 'Khôi phục ảnh cũ' : 'Xóa'
  const initials = getInitials(fallbackText, 'AV')
  const isInteractionDisabled = disabled || isUploading

  const showUploadError = (message: string) => {
    setUploadError(message)
    toast.error(message, { duration: 5000 })
  }

  const resetImageInput = () => {
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  const uploadSelectedFile = async (selectedFile: File) => {
    setIsUploading(true)
    onUploadingChange?.(true)
    setUploadError(null)

    try {
      const uploaded = await uploadsApi.uploadImage(selectedFile)
      onChange(uploaded.url)
      toast.success('Tải ảnh đại diện lên thành công')
    } catch (error) {
      showUploadError(withUnchangedImageHint(getApiErrorMessage(error), Boolean(previewUrl)))
    } finally {
      setIsUploading(false)
      onUploadingChange?.(false)
      resetImageInput()
    }
  }

  const handleFilesChange = (selectedFiles: File[]) => {
    if (isInteractionDisabled || selectedFiles.length === 0) return

    if (selectedFiles.length > MAX_AVATAR_IMAGE_FILES) {
      showUploadError(withUnchangedImageHint('Mỗi tài khoản chỉ hỗ trợ 1 ảnh đại diện.', Boolean(previewUrl)))
      resetImageInput()
      return
    }

    const [selectedFile] = selectedFiles
    const validationError = validateImageFile(selectedFile)

    if (validationError) {
      showUploadError(withUnchangedImageHint(validationError, Boolean(previewUrl)))
      resetImageInput()
      return
    }

    void uploadSelectedFile(selectedFile)
  }

  const handleRemoveImage = () => {
    if (isInteractionDisabled) return

    setUploadError(null)
    onChange(isRestorable ? originalValue : undefined)
    resetImageInput()
  }

  return (
    <div className="space-y-3">
      <div
        className={cn(
          'group relative flex flex-col items-center overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-200',
          uploadError
            ? 'border-destructive/70 bg-destructive/5'
            : isDragging
              ? 'border-primary/70 bg-primary/5'
              : previewUrl
                ? 'border-border/60 bg-muted/20'
                : 'border-border bg-muted/20 hover:border-muted-foreground/40',
          disabled && 'opacity-60',
        )}
        onDragOver={(event) => {
          event.preventDefault()
          event.stopPropagation()
          if (!isInteractionDisabled) setIsDragging(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
          event.stopPropagation()
          setIsDragging(false)
          handleFilesChange(Array.from(event.dataTransfer.files ?? []))
        }}
      >
        <input
          type="file"
          accept={IMAGE_INPUT_ACCEPT}
          ref={imageInputRef}
          onChange={(event) => handleFilesChange(Array.from(event.target.files ?? []))}
          className="hidden"
          aria-label="Chọn ảnh đại diện"
          disabled={isInteractionDisabled}
        />

        {previewUrl ? (
          <div className="relative mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-[18px] bg-muted">
            <Image src={previewUrl} alt="Xem trước ảnh đại diện" fill className="object-cover" unoptimized />
            {isUploading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70">
                <CircleNotchIcon className="size-5 animate-spin text-primary" />
                <span className="text-xs font-medium text-foreground">Đang tải ảnh lên...</span>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center gap-3 bg-black/40 opacity-100 transition-all duration-200 sm:bg-black/0 sm:opacity-0 sm:group-hover:bg-black/45 sm:group-hover:opacity-100">
                <button
                  type="button"
                  disabled={isInteractionDisabled}
                  onClick={() => imageInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-md bg-background/90 px-3 py-2 text-xs font-medium text-foreground shadow-md transition-all duration-150 hover:bg-background active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                >
                  <UploadSimpleIcon className="h-3.5 w-3.5" />
                  Đổi ảnh
                </button>
                <button
                  type="button"
                  disabled={isInteractionDisabled}
                  onClick={handleRemoveImage}
                  className="flex items-center gap-1.5 rounded-md bg-background/90 px-3 py-2 text-xs font-medium text-destructive shadow-md transition-all duration-150 hover:bg-background active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50"
                >
                  <XIcon className="h-3.5 w-3.5" />
                  {removeActionLabel}
                </button>
              </div>
            )}
          </div>
        ) : isUploading ? (
          <div className="mx-auto flex w-full max-w-64 flex-col items-center justify-center gap-2 px-6 py-10 text-center">
            <CircleNotchIcon className="size-5 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">Đang tải ảnh lên...</p>
            <p className="text-xs text-muted-foreground">Vui lòng chờ trong giây lát.</p>
          </div>
        ) : (
          <button
            type="button"
            disabled={isInteractionDisabled}
            onClick={() => imageInputRef.current?.click()}
            className="mx-auto flex w-full max-w-64 cursor-pointer flex-col items-center justify-center gap-3 rounded-[18px] px-6 py-8 text-center disabled:cursor-not-allowed"
          >
            <div className="flex size-24 items-center justify-center rounded-2xl bg-background shadow-sm">
              <div className="flex size-20 items-center justify-center rounded-xl bg-muted text-muted-foreground">
                {fallbackText ? (
                  <span className="text-2xl font-semibold tracking-tight">{initials}</span>
                ) : (
                  <UserIcon className="size-10" />
                )}
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-foreground">Tải ảnh đại diện lên</p>
              <p className="text-xs text-muted-foreground">
                Bấm để chọn hoặc kéo thả 1 ảnh JPG, PNG hoặc WEBP, tối đa 4MB
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground">
              <ImageSquareIcon className="size-3.5" />
              Chọn ảnh
            </div>
          </button>
        )}
      </div>

      {uploadError ? (
        <p className="text-xs text-destructive" role="alert">
          {uploadError}
        </p>
      ) : null}
    </div>
  )
}
