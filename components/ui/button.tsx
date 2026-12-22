import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import type { ComponentProps } from "react";
const variants = cva("button", {
  variants: {
    variant: { default: "primary", outline: "outline", ghost: "ghost" },
  },
});
export function Button({
  asChild = false,
  variant = "outline",
  className = "",
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost";
}) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={variants({ variant }) + " " + className} {...props} />
  );
}
