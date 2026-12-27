"use client";

import { Dialog, DialogContent, DialogDescription, DialogTitle, Kbd } from "@medos/ui";

import { SHORTCUTS } from "./keymap";

/** The review session's shortcuts, in a dialog that keeps focus until it closes. */
export function ShortcutHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent>
        <DialogTitle>Review shortcuts</DialogTitle>
        <DialogDescription>Each one also has a button on the screen.</DialogDescription>
        <dl className="mt-5 divide-y divide-border border-t border-border">
          {SHORTCUTS.map((shortcut) => (
            <div key={shortcut.action} className="flex items-center justify-between gap-4 py-3">
              <dt className="text-sm text-fg">{shortcut.action}</dt>
              <dd className="flex items-center gap-1">
                {shortcut.keys.map((key, index) => (
                  <span key={key} className="flex items-center gap-1">
                    {index > 0 ? <span className="text-[11px] text-fg-subtle">or</span> : null}
                    <Kbd>{key}</Kbd>
                  </span>
                ))}
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
