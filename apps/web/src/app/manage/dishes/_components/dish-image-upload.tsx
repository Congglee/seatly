'use client'

import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { ImagePlus, X } from 'lucide-react'

interface DishImageUploadProps {
  value: string | undefined
  onChange: (value: string | undefined) => void
  altText?: string
}

const DishImageUpload = ({ value, onChange, altText }: DishImageUploadProps) => {
  const previewUrl = value?.trim() || undefined

  return (
    <div className="space-y-2">
      <Input
        type="url"
        inputMode="url"
        placeholder="https://images.unsplash.com/..."
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        aria-label={`URL ảnh ${altText ?? 'món'}`}
      />
      <p className="text-xs text-muted-foreground">Dán URL ảnh công khai (https). Để trống nếu món chưa có ảnh.</p>
      <div
        className={cn(
          'relative overflow-hidden rounded-lg border border-dashed bg-muted/30',
          previewUrl ? 'border-transparent' : 'border-border',
        )}
      >
        {previewUrl ? (
          <div className="relative h-40">
            <div
              role="img"
              aria-label={altText ? `Ảnh ${altText}` : 'Ảnh món'}
              className="h-full w-full bg-cover bg-center"
              style={{ backgroundImage: `url(${previewUrl})` }}
            />
            <button
              type="button"
              onClick={() => onChange(undefined)}
              className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium text-destructive shadow-sm hover:bg-background"
              aria-label="Xoá URL ảnh"
            >
              <X className="size-3.5" />
              Xoá
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <ImagePlus className="size-4" />
            Chưa có ảnh minh hoạ
          </div>
        )}
      </div>
      {altText ? <Label className="sr-only">{altText}</Label> : null}
    </div>
  )
}

export default DishImageUpload
