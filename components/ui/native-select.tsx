import type { ComponentProps } from "react"
import { ChevronDown } from "lucide-react"

import { cn } from "@/lib/utils"

/** A plain select for forms that submit without client-side state. */
export function NativeSelect({ className, ...props }: ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "border-input bg-card h-9 w-full appearance-none rounded-md border pl-3 pr-9 text-base shadow-xs outline-none disabled:opacity-50 md:text-sm",
          "focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
          className
        )}
        {...props}
      />
      <ChevronDown className="text-muted-foreground pointer-events-none absolute top-2.5 right-3 size-4" />
    </div>
  )
}
