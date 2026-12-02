'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';

interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** true: hanh dong nguy hiem (xoa...) -> nut do; false: nut camel. */
  danger?: boolean;
}

interface PromptOptions extends ConfirmOptions {
  placeholder?: string;
  initialValue?: string;
  multiline?: boolean;
  /** true: bat buoc nhap -> nut xac nhan khoa khi de trong. */
  required?: boolean;
}

type ConfirmFn = (opts: ConfirmOptions) => Promise<boolean>;
type PromptFn = (opts: PromptOptions) => Promise<string | null>;

interface ConfirmContextValue {
  confirm: ConfirmFn;
  prompt: PromptFn;
}

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

/** Hop xac nhan yes/no trong app thay cho window.confirm tho. */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm phải được dùng bên trong <ConfirmProvider>');
  return ctx.confirm;
}

/** Hop nhap mot dong/vai dong trong app thay cho window.prompt tho. Tra null khi huy. */
export function usePrompt(): PromptFn {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('usePrompt phải được dùng bên trong <ConfirmProvider>');
  return ctx.prompt;
}

type DialogState =
  | ({ kind: 'confirm' } & ConfirmOptions)
  | ({ kind: 'prompt' } & PromptOptions);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DialogState | null>(null);
  const [value, setValue] = useState('');
  const resolver = useRef<((v: boolean | string | null) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    setState({ kind: 'confirm', ...o });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve as (v: boolean | string | null) => void;
    });
  }, []);

  const prompt = useCallback<PromptFn>((o) => {
    setValue(o.initialValue ?? '');
    setState({ kind: 'prompt', ...o });
    return new Promise<string | null>((resolve) => {
      resolver.current = resolve as (v: boolean | string | null) => void;
    });
  }, []);

  const finish = useCallback(
    (confirmed: boolean) => {
      const st = state;
      resolver.current?.(st?.kind === 'prompt' ? (confirmed ? value : null) : confirmed);
      resolver.current = null;
      setState(null);
      setValue('');
    },
    [state, value],
  );

  const isPrompt = state?.kind === 'prompt';
  const confirmDisabled = isPrompt && (state as PromptOptions).required ? value.trim() === '' : false;

  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finish(false);
      // Enter xac nhan, tru o o nhap nhieu dong (xuong dong).
      if (e.key === 'Enter' && !(isPrompt && (state as PromptOptions).multiline) && !confirmDisabled) {
        finish(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [state, isPrompt, confirmDisabled, finish]);

  return (
    <ConfirmContext.Provider value={{ confirm, prompt }}>
      {children}
      {state && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-ink/40 animate-in fade-in duration-150"
          onClick={() => finish(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={state.title}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-line bg-panel shadow-panel-lg animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 p-5">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  state.danger ? 'bg-danger-bg text-danger' : 'bg-camel-tint text-camel-dark'
                }`}
              >
                <AlertTriangle className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-bold text-ink">{state.title}</h3>
                {state.message && (
                  <p className="mt-1 text-xs leading-relaxed text-ink-mid">{state.message}</p>
                )}
                {isPrompt &&
                  ((state as PromptOptions).multiline ? (
                    <textarea
                      autoFocus
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={(state as PromptOptions).placeholder}
                      rows={3}
                      className="mt-3 w-full resize-none rounded-lg border border-line bg-panel px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
                    />
                  ) : (
                    <input
                      autoFocus
                      type="text"
                      value={value}
                      onChange={(e) => setValue(e.target.value)}
                      placeholder={(state as PromptOptions).placeholder}
                      className="mt-3 w-full rounded-lg border border-line bg-panel px-3 py-2 text-xs text-ink placeholder:text-ink-muted focus:border-camel focus:outline-none"
                    />
                  ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line bg-tint/40 px-5 py-3">
              <button
                type="button"
                onClick={() => finish(false)}
                className="cursor-pointer rounded-lg border border-line bg-panel px-3.5 py-2 text-xs font-semibold text-ink-mid transition hover:bg-tint focus:outline-none focus:ring-2 focus:ring-camel/40"
              >
                {state.cancelLabel ?? 'Hủy'}
              </button>
              <button
                type="button"
                disabled={confirmDisabled}
                onClick={() => finish(true)}
                className={`cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold text-white transition focus:outline-none focus:ring-2 disabled:cursor-not-allowed disabled:opacity-40 ${
                  state.danger
                    ? 'bg-danger hover:bg-red-700 focus:ring-danger/40'
                    : 'bg-camel hover:bg-camel-hover focus:ring-camel/40'
                }`}
              >
                {state.confirmLabel ?? 'Xác nhận'}
              </button>
            </div>
          </div>
        </div>
      )}
    </ConfirmContext.Provider>
  );
}
