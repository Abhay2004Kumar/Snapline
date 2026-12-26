import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-3 transition-colors disabled:opacity-50 disabled:pointer-events-none",
  { variants: { variant: {
    default: "primary", ghost: "secondary", icon: "icon-button"
  } }, defaultVariants: { variant: "default" } },
);

export function Button({ variant, className, ...props }:
  ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return <button type="button" className={twMerge(clsx(buttonVariants({variant}), className))} {...props} />;
}
