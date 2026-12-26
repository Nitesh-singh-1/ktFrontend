// src/components/ui/Button.tsx
import React, { forwardRef } from "react";

type Variant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "danger";

type Size = "sm" | "md" | "lg";

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  isLoading?: boolean;
};

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      className = "",
      children,
      ...props
    },
    ref
  ) => {
    const base =
      "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 cursor-pointer";

    const variants: Record<Variant, string> = {
      primary:
        "bg-fp-primary hover:bg-fp-primary-dark active:bg-fp-primary-active text-white focus:ring-fp-primary/30 shadow-xs hover:shadow min-w-[120px]",
      secondary:
        "bg-white dark:bg-slate-900 text-fp-primary-dark dark:text-slate-200 hover:bg-fp-primary-soft dark:hover:bg-slate-800 active:bg-fp-primary-soft-active border border-fp-border dark:border-slate-700 focus:ring-fp-primary/20 shadow-2xs min-w-[100px]",
      outline:
        "bg-transparent text-fp-primary hover:bg-fp-primary-soft dark:hover:bg-slate-800 border border-fp-primary focus:ring-fp-primary/30 min-w-[100px]",
      ghost:
        "text-fp-text-secondary hover:text-fp-text-primary dark:hover:text-white hover:bg-fp-primary-soft dark:hover:bg-slate-800 focus:ring-fp-primary/20",
      danger:
        "bg-fp-error hover:bg-fp-error-dark active:bg-fp-error-active text-white focus:ring-fp-error/30 shadow-xs min-w-[100px]",
    };

    const sizes: Record<Size, string> = {
      sm: "h-8 px-3 text-xs",
      md: "h-10 px-5 text-sm",
      lg: "h-12 px-6 text-base",
    };

    const isDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        disabled={isDisabled}
        aria-disabled={isDisabled}
        className={`
          ${base}
          ${variants[variant]}
          ${sizes[size]}
          ${isDisabled ? "opacity-50 cursor-not-allowed" : ""}
          ${className}
        `}
        {...props}
      >
        {isLoading && (
          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
        )}

        {children}
      </button>
    );
  }
);

Button.displayName = "Button";

export default Button;