"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { RadioGroup as RadioGroupPrimitive } from "radix-ui"
import { CheckIcon } from "lucide-react"

function RadioGroup({
  className,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Root>) {
  return (
    <RadioGroupPrimitive.Root
      data-slot="radio-group"
      className={cn("grid w-full gap-2", className)}
      {...props}
    />
  )
}

/**
 * One choice, as a framed box holding its label (children). No circles on the board: the
 * picked box takes an ink stroke and an ink tick, like a checked Checkbox.
 */
function RadioGroupItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof RadioGroupPrimitive.Item>) {
  return (
    <RadioGroupPrimitive.Item
      data-slot="radio-group-item"
      className={cn(
        "group flex min-h-11 items-start gap-3 rounded-sm border border-input bg-band px-3 py-2.5 text-left transition-colors duration-150 outline-none hover:border-mute hover:bg-band-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:border-foreground",
        className
      )}
      {...props}
    >
      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-sm border border-input text-background group-data-[state=checked]:border-foreground group-data-[state=checked]:bg-foreground">
        <RadioGroupPrimitive.Indicator
          data-slot="radio-group-indicator"
          className="grid place-content-center [&>svg]:size-4"
        >
          <CheckIcon strokeWidth={3} />
        </RadioGroupPrimitive.Indicator>
      </span>
      <span className="min-w-0">{children}</span>
    </RadioGroupPrimitive.Item>
  )
}

export { RadioGroup, RadioGroupItem }
