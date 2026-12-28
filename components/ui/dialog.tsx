"use client";

// shadcn/ui's Dialog (Base UI version), styled with Showthrough's design tokens.
// Same component names and props as https://ui.shadcn.com/docs/components/base/dialog

import * as React from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Icon } from "@/components/app/icon";

// Base UI accepts className as a string or as a function of the component's state.
type ClassName<State> = string | ((state: State) => string | undefined) | undefined;
function cn<State>(base: string, className?: ClassName<State>): string | ((state: State) => string) {
  if (typeof className === "function") return (state: State) => [base, className(state)].filter(Boolean).join(" ");
  return [base, className].filter(Boolean).join(" ");
}
const join = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" ");

function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn(
        "fixed inset-0 isolate z-50 bg-[rgb(14_14_14/0.48)] transition-opacity duration-150 data-starting-style:opacity-0 data-ending-style:opacity-0",
        className,
      )}
      {...props}
    />
  );
}

function DialogContent({
  className,
  children,
  showCloseButton = true,
  flush = false,
  over = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  /** No padding: the content reaches the edges and scrolls by itself. */
  flush?: boolean;
  /** Opens on top of another dialog, and dims that one too. */
  over?: boolean;
}) {
  const popup = React.useRef<HTMLDivElement>(null);
  return (
    <DialogPortal>
      <DialogOverlay forceRender={over} />
      <DialogPrimitive.Popup
        ref={popup}
        data-slot="dialog-content"
        // Opens with the field that asks for it focused, otherwise nothing in particular: a ring
        // around the close button isn't the first thing to look at.
        initialFocus={() => (popup.current?.contains(document.activeElement) ? (document.activeElement as HTMLElement) : popup.current)}
        className={cn(
          // Never taller than the window: the content scrolls inside it while the close button stays put.
          "fixed left-1/2 top-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-dialog bg-surface text-text shadow-dialog outline-none! transition-[opacity,scale] duration-150 ease-out data-starting-style:scale-[0.98] data-starting-style:opacity-0 data-ending-style:scale-[0.98] data-ending-style:opacity-0",
          className,
        )}
        {...props}
      >
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            className="absolute right-3 top-3 z-10 grid size-9 cursor-pointer place-items-center rounded-control bg-surface text-muted outline-none transition-colors hover:bg-sunken hover:text-text focus-visible:ring-2 focus-visible:ring-text/20"
          >
            <Icon name="x" size={18} />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
        {/* After the close button, so a tall popup opens at its top (focus goes to the first button). */}
        <div className={flush ? "flex min-h-0 grow flex-col" : "min-h-0 overflow-y-auto overscroll-contain p-6 pt-5"}>{children}</div>
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-header" className={join("flex flex-col gap-1 pr-8", className)} {...props} />;
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-footer" className={join("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end", className)} {...props} />;
}

function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn("text-heading", className)} {...props} />;
}

function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return <DialogPrimitive.Description data-slot="dialog-description" className={cn("text-pretty text-sm text-muted", className)} {...props} />;
}

export { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogPortal, DialogTitle, DialogTrigger };
