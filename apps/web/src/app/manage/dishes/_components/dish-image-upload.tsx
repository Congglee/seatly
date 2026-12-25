'use client'

import uploadsApi from '@/apis/uploads.api'
import { Label } from '@/components/ui/label'
import { IMAGE_INPUT_ACCEPT, MAX_DISH_IMAGE_FILES } from '@/constants/media'
import { getApiErrorMessage } from '@/lib/utils/api-error'
import { cn } from '@/lib/utils'
import { validateImageFile, withUnchangedImageHint } from '@/lib/utils/upload'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { ImageSquareIcon } from '@phosphor-icons/react/dist/csr/ImageSquare'
import { UploadSimpleIcon } from '@phosphor-icons/react/dist/csr/UploadSimple'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import { useRef, useState } from 'react'
import { toast } from 'sonner'

interface DishImageUploadProps {
  value: string | undefined
  onChange: (value: string | undefined) => void
  altText?: string
}

export default function DishImageUpload({ value, onChange, altText }: DishImageUploadProps) {
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const previewUrl = value?.trim() || undefined

  const showUploadError = (message: string) => {
    setUploadError(message)
    toast.error(message, { duration: 5000 })
  }

  const resetImageInput = () => {
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  const uploadSelectedFile = async (selectedFile: File) => {
    setIsUploading(true)
    setUploadError(null)

    try {
      const uploaded = await uploadsApi.uploadImage(selectedFile)
      onChange(uploaded.url)
      toast.success('Tải ảnh món lên thành công')
    } catch (error) {
      showUploadError(withUnchangedImageHint(getApiErrorMessage(error), Boolean(previewUrl)))
    } finally {
      setIsUploading(false)
      resetImageInput()
    }
  }

  const handleFilesChange = (selectedFiles: File[]) => {
    if (isUploading || selectedFiles.length === 0) return

    if (selectedFiles.length > MAX_DISH_IMAGE_FILES) {
      showUploadError(withUnchangedImageHint('Mỗi món chỉ hỗ trợ 1 ảnh.', Boolean(previewUrl)))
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

  return (
    <div className="space-y-2">
      <div
        className={cn(
          'group relative flex min-h-40 flex-col items-center justify-center overflow-hidden rounded-lg border border-dashed bg-muted/30 transition-colors',
          uploadError
            ? 'border-destructive/70 bg-destructive/5'
            : isDragging
              ? 'border-primary/70 bg-primary/5'
              : previewUrl
                ? 'border-transparent'
                : 'border-border',
        )}
        onDragOver={(event) => {
          event.preventDefault()
          if (!isUploading) setIsDragging(true)
        }}
        onDragLeave={(event) => {
          event.preventDefault()
          setIsDragging(false)
        }}
        onDrop={(event) => {
          event.preventDefault()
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
          aria-label={`Chọn ảnh ${altText ?? 'món'}`}
        />

        {previewUrl ? (
          <div className="relative h-40 w-full">
            <div
              role="img"
              aria-label={altText ? `Ảnh ${altText}` : 'Ảnh món'}
              className="h-full w-full bg-cover bg-center"
              style={{ backgroundImage: `url(${previewUrl})` }}
            />
            {isUploading ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-background/70">
                <CircleNotchIcon className="size-5 animate-spin text-primary" />
                <span className="text-xs font-medium text-foreground">Đang tải ảnh lên...</span>
              </div>
            ) : (
              <div className="absolute inset-0 flex items-center justify-center gap-2 bg-black/40 opacity-100 transition-opacity duration-150 sm:bg-black/0 sm:opacity-0 sm:group-hover:bg-black/40 sm:group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-md bg-background/90 px-2.5 py-1.5 text-xs font-medium text-foreground shadow-sm hover:bg-background"
                >
                  <UploadSimpleIcon className="size-3.5" />
                  Đổi ảnh
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setUploadError(null)
                    onChange(undefined)
                  }}
                  className="inline-flex items-center gap-1 rounded-md bg-background/90 px-2.5 py-1.5 text-xs font-medium text-destructive shadow-sm hover:bg-background"
                  aria-label="Xoá ảnh món"
                >
                  <XIcon className="size-3.5" />
                  Xoá
                </button>
              </div>
            )}
          </div>
        ) : isUploading ? (
          <div className="flex flex-col items-center justify-center gap-2 px-4 py-8 text-center">
            <CircleNotchIcon className="size-5 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">Đang tải ảnh lên...</p>
            <p className="text-xs text-muted-foreground">Vui lòng chờ trong giây lát.</p>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-2 px-4 py-8 text-center"
          >
            <span className="flex size-11 items-center justify-center rounded-lg bg-background text-muted-foreground shadow-sm">
              <ImageSquareIcon className="size-5" />
            </span>
            <span className="text-sm font-medium text-foreground">Tải ảnh món lên</span>
            <span className="text-xs text-muted-foreground">
              Bấm để chọn hoặc kéo thả 1 ảnh JPG, PNG hoặc WEBP, tối đa 4MB
            </span>
          </button>
        )}
      </div>
      {uploadError ? <p className="text-xs text-destructive">{uploadError}</p> : null}
      {altText ? <Label className="sr-only">{altText}</Label> : null}
    </div>
  )
}
