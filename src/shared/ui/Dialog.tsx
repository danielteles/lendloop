"use client";

import { useEffect, useRef, type ReactNode } from "react";

type DialogProps = {
  title: string;
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
};

/** Native <dialog>: focus trap, Esc to close, and inert background for free. */
export function Dialog({ title, isOpen, onClose, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Syncs React state with the browser's modal state (an external system).
  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return undefined;
    if (isOpen && !dialog.open) dialog.showModal();
    if (!isOpen && dialog.open) dialog.close();
    return undefined;
  }, [isOpen]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="dialog-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-white p-0 shadow-xl backdrop:bg-stone-900/40"
    >
      <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
        <h2 id="dialog-title" className="text-base font-semibold text-stone-900">
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-md p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
        >
          ✕
        </button>
      </div>
      <div className="px-5 py-4">{isOpen ? children : null}</div>
    </dialog>
  );
}
