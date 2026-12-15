'use client';

import { createContext, useContext, useState, useCallback, useRef, useEffect, type ReactNode } from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';

interface ConfirmOptions {
  title?: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'default' | 'destructive';
}
export const deleteHighlightPrompt: ConfirmOptions = {
  title: '删除这条划线？',
  description: '关联的批注、回答和观点回放记录会一起删除，已有稿件和追踪快照会保留。此操作无法撤销。',
  confirmText: '删除划线',
  variant: 'destructive',
};

type Confirm = (options: ConfirmOptions) => Promise<boolean>;
const ConfirmContext = createContext<Confirm | null>(null);
export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw Error('useConfirm must be used within a ConfirmProvider');
  return confirm;
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const confirm = useCallback<Confirm>(
    (next) =>
      new Promise((resolve) => {
        if (pending.current) return resolve(false);
        pending.current = resolve;
        setOptions(next);
      }),
    [],
  );
  useEffect(() => {
    if (!options) return;
    const node = dialog.current!;
    // A native modal can appear above an already open reader or notebook.
    node.showModal();
    return () => node.close();
  }, [options]);
  function answer(value: boolean) {
    dialog.current?.close();
    const resolve = pending.current;
    pending.current = null;
    setOptions(null);
    resolve?.(value);
  }
  const destructive = options?.variant === 'destructive';
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      {options && (
        <dialog
          ref={dialog}
          className="inkDialog inkPanel inkConfirm"
          role="alertdialog"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-description"
          onCancel={(e) => {
            e.preventDefault();
            answer(false);
          }}
        >
          <div
            className={
              'mb-5 w-11 h-11 rounded-full grid place-items-center ' +
              (destructive ? 'bg-red-500/10 text-red-600 dark:text-red-300' : 'bg-secondary text-foreground')
            }
          >
            {destructive ? <Trash2 size={20} /> : <AlertCircle size={20} />}
          </div>
          <h2 id="confirm-title">{options.title || '确认操作'}</h2>
          <p id="confirm-description" className="mt-3 mb-6 break-words">
            {options.description}
          </p>
          <div className="flex justify-end gap-3">
            <button type="button" className="lineButton" onClick={() => answer(false)}>
              {options.cancelText || '取消'}
            </button>
            <button
              type="button"
              className="inkButton"
              data-danger={destructive}
              onClick={() => answer(true)}
            >
              {options.confirmText || '确定'}
            </button>
          </div>
        </dialog>
      )}
    </ConfirmContext.Provider>
  );
}
