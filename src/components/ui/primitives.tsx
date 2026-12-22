import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[4px] text-sm font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--primary)] text-[var(--heading)] hover:bg-[#e67700] shadow-sm hover:shadow",
        accent:
          "bg-[var(--accent)] text-white hover:bg-[#c93b40] shadow-sm hover:shadow",
        secondary:
          "bg-[var(--hero-bg)] text-[var(--heading)] hover:bg-[#fae299] border border-[#f2d785]",
        outline:
          "border border-[var(--primary)] bg-[var(--card-bg)] text-[var(--heading)] hover:bg-[var(--hero-bg)]/50",
        ghost:
          "text-[var(--heading)] hover:bg-[var(--hero-bg)]/60 hover:text-[var(--heading)]",
        destructive: "bg-[var(--accent)] text-white hover:bg-[#c93b40] shadow-sm",
      },
      size: {
        default: "h-10 px-5 py-2",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-0.5 text-xs font-bold leading-tight transition-colors",
  {
    variants: {
      variant: {
        default: "border-[#EDE8D5] bg-[var(--page-bg)] text-[var(--body-text)]",
        primary: "border-[#f5c782] bg-[var(--hero-bg)] text-[var(--heading)]",
        success: "border-emerald-300 bg-emerald-50 text-emerald-800",
        warning: "border-amber-300 bg-amber-50 text-amber-900",
        accent: "border-[#f2b1b3] bg-[#fdebec] text-[var(--accent)]",
        destructive: "border-red-300 bg-red-50 text-[var(--accent)]",
        outline: "border-[#EDE8D5] bg-[var(--card-bg)] text-[var(--body-text)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[#EFE9D8] bg-[var(--card-bg)] text-[var(--heading)] shadow-[0_10px_30px_-12px_rgba(31,35,64,0.1)]",
        className
      )}
      {...props}
    />
  );
}

export function CardHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col space-y-1 p-5 pb-3", className)}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h2
      className={cn(
        "text-base font-bold tracking-tight text-[var(--heading)] flex items-center gap-2",
        className
      )}
      {...props}
    />
  );
}

export function CardContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5 pt-2", className)} {...props} />;
}

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "flex min-h-[104px] w-full rounded-[4px] border border-[#DFD8C5] bg-[var(--card-bg)] px-3.5 py-3 text-sm text-[var(--heading)] placeholder:text-[#8A8B9A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:border-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50 resize-none",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";
