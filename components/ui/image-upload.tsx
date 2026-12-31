'use client';

import { CldUploadWidget } from 'next-cloudinary';
import Image from 'next/image';
import { ImagePlus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { useReadOnly } from '@/components/read-only';
import { Button } from '@/components/ui/button';
import { uploadWidgetText } from '@/i18n/upload-widget';
import { cn } from '@/lib/utils';

interface ImageUploadProps {
  id?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
  onRemove: (value: string) => void;
  value: string[];
  multiple?: boolean;
  wide?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

export default function ImageUpload({ id, disabled: busy, onChange, onRemove, value, multiple, wide, ...aria }: ImageUploadProps) {
  const t = useTranslations('upload');
  const readOnly = useReadOnly();
  const disabled = busy || readOnly;
  const locale = useLocale();
  const frame = wide ? 'aspect-[12/5] w-full' : 'size-32';
  return (
    <div className="flex flex-wrap gap-3">
      {value.map((url, index) => (
        <div key={url} className={cn('group relative overflow-hidden rounded-lg border bg-muted', frame)}>
          <Image
            fill
            // Older records can point at hosts the image optimizer does not allow.
            unoptimized={!url.startsWith('https://res.cloudinary.com/')}
            sizes={wide ? '(max-width: 1024px) 100vw, 700px' : '128px'}
            className="object-cover"
            alt={t('imageAlt', { number: index + 1 })}
            src={url}
          />
          <Button
            type="button"
            size="icon"
            variant="secondary"
            disabled={disabled}
            onClick={() => onRemove(url)}
            aria-label={t('remove', { number: index + 1 })}
            className="absolute right-1.5 top-1.5 size-7"
          >
            <X />
          </Button>
          {multiple && index === 0 && (
            <span className="absolute bottom-1.5 left-1.5 rounded bg-background/90 px-1.5 py-0.5 text-xs font-medium">{t('cover')}</span>
          )}
        </div>
      ))}
      {(multiple || !value.length) && (
        <CldUploadWidget
          uploadPreset={process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET || 'btadrt9x'}
          options={{
            multiple: !!multiple,
            sources: ['local', 'url', 'camera'],
            clientAllowedFormats: ['image'],
            language: locale,
            text: uploadWidgetText,
          }}
          onSuccess={({ info }) => {
            if (info && typeof info !== 'string') onChange(info.secure_url);
          }}
        >
          {({ open }) => (
            <button
              id={id}
              type="button"
              disabled={disabled}
              onClick={() => open()}
              // The field's label would otherwise replace the button's own text.
              aria-label={t(multiple ? 'addImages' : 'addImage')}
              {...aria}
              className={cn(
                'flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-input p-3 text-center text-sm text-muted-foreground outline-none transition-colors hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive',
                frame,
              )}
            >
              <ImagePlus className="size-5" />
              {t(multiple ? 'addImages' : 'addImage')}
            </button>
          )}
        </CldUploadWidget>
      )}
    </div>
  );
}
