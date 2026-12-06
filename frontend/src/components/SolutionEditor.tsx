import { useEffect, useRef, useState } from 'react';

interface Editor {
  getValue(): string;
  updateOptions(options: { readOnly: boolean }): void;
  getModel(): { dispose(): void } | null;
  dispose(): void;
  onDidChangeModelContent(listener: () => void): { dispose(): void };
}

interface Monaco {
  editor: {
    create(element: HTMLElement, options: object): Editor;
  };
}

type Loader = {
  config(options: object): void;
  (
    modules: string[],
    ready: () => void,
    fail: (error: Error) => void
  ): void;
};

const browser = window as unknown as Window & {
  require?: Loader;
  monaco?: Monaco;
};

let loading: Promise<Monaco> | undefined;

function loadEditor() {
  if (!loading) {
    loading = new Promise<Monaco>((resolve, reject) => {
      const script = document.createElement('script');

      script.src = '/editor/vs/loader.js';

      script.onerror = () =>
        reject(new Error('Editor assets unavailable'));

      script.onload = () => {
        const loader = browser.require;

        if (!loader || typeof loader.config !== 'function') {
          reject(new Error('Editor loader unavailable'));
          return;
        }

        loader.config({
          paths: { vs: '/editor/vs' },
        });

        loader(
          ['vs/editor/editor.main'],
          () => {
            if (browser.monaco) {
              resolve(browser.monaco);
            } else {
              reject(new Error('Editor unavailable'));
            }
          },
          reject
        );
      };

      document.head.appendChild(script);
    });
  }

  return loading;
}

interface Props {
  language: string;
  label: string;
  code: string;
  disabled: boolean;
  onChange(value: string): void;
}

export function SolutionEditor(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const latest = useRef(props);

  const [ready, setReady] = useState(false);

  useEffect(() => {
    latest.current = props;

    editor.current?.updateOptions({
      readOnly: props.disabled,
    });
  }, [props]);

  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;

    loadEditor()
      .then(monaco => {
        if (!active || !host.current) return;

        const {
          language,
          code,
          label,
          disabled,
        } = latest.current;

        const instance = monaco.editor.create(
          host.current,
          {
            value: code,
            language: language.toLowerCase(),
            ariaLabel: label,
            theme: 'vs-dark',
            readOnly: disabled,
            automaticLayout: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
          }
        );

        editor.current = instance;

        const subscription =
          instance.onDidChangeModelContent(() =>
            latest.current.onChange(instance.getValue())
          );

        dispose = () => {
          const model = instance.getModel();

          subscription.dispose();
          instance.dispose();
          model?.dispose();

          editor.current = null;
        };

        setReady(true);
      })
      .catch(() => {
        /* The accessible plain-text editor remains available. */
      });

    return () => {
      active = false;
      dispose?.();
    };
  }, []);

  return (
    <>
      <div
        ref={host}
        className={
          ready
            ? 'h-80 w-full min-w-0'
            : 'h-0 overflow-hidden'
        }
      />

      {!ready && (
        <textarea
          aria-label={props.label}
          spellCheck={false}
          readOnly={props.disabled}
          rows={12}
          className="w-full rounded-md bg-slate-900 p-4 font-mono text-white"
          value={props.code}
          onChange={e => props.onChange(e.target.value)}
        />
      )}
    </>
  );
}
