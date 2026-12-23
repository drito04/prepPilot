import { useEffect, useRef, useState } from 'react';
import type { editor as MonacoEditor } from 'monaco-editor';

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
    defineTheme(name: string, options: {
      base: 'vs-dark' | 'vs';
      inherit: boolean;
      rules: [];
      colors: Record<string, string>;
    }): void;
  };
}
type Loader = {
  config(options: object): void;
  (modules: string[], ready: () => void, fail: (error: Error) => void): void;
};
const browser = window as unknown as Window & { require?: Loader; monaco?: Monaco };
let loading: Promise<Monaco> | undefined;

function loadEditor() {
  if (!loading) loading = new Promise<Monaco>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = '/editor/vs/loader.js';
    script.onerror = () => reject(new Error('Editor assets unavailable'));
    script.onload = () => {
      const loader = browser.require;
      if (!loader) { reject(new Error('Editor loader unavailable')); return; }
      loader.config({ paths: { vs: '/editor/vs' } });
      loader(['vs/editor/editor.main'], () => {
        const monaco = browser.monaco;
        if (!monaco) {
          reject(new Error('Editor unavailable'));
          return;
        }
        resolve(monaco);
      }, reject);
    };
    document.head.appendChild(script);
  });
  return loading;
}

interface Props {
  language: string; label: string; code: string; disabled: boolean; onChange(value: string): void;
  fill?: boolean;
  theme?: 'light' | 'dark';
  onReady?(editor: MonacoEditor.IStandaloneCodeEditor): (() => void) | void;
}
export function SolutionEditor(props: Props) {
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<Editor | null>(null);
  const latest = useRef(props);
  const [ready, setReady] = useState(false);
  useEffect(() => { latest.current = props; editor.current?.updateOptions({ readOnly: props.disabled }); }, [props]);
  useEffect(() => {
    let active = true;
    let dispose: (() => void) | undefined;
    loadEditor().then(monaco => {
      if (!active || !host.current) return;
      const { language, code, label, disabled } = latest.current;
      const palette = getComputedStyle(host.current);
      const light = latest.current.theme === 'light';
      const themeName = light ? 'preppilot-interview' : 'preppilot-terminal';
      monaco.editor.defineTheme(themeName, {
        base: light ? 'vs' : 'vs-dark',
        inherit: true,
        rules: [],
        colors: {
          'editor.background': light ? '#ffffff' : palette.getPropertyValue('--prep-terminal').trim(),
          'editor.foreground': palette.getPropertyValue('--prep-text').trim(),
          'editorCursor.foreground': palette.getPropertyValue('--prep-cyan').trim(),
          'editorLineNumber.foreground': '#7891a9',
          'editor.lineHighlightBackground': light ? '#f4f7fc' : '#24262a',
          'editor.selectionBackground': light ? '#dbe7ff' : '#3a4960',
        },
      });
      const instance = monaco.editor.create(host.current, {
        value: code, language: language.toLowerCase(), ariaLabel: label, theme: themeName,
        readOnly: disabled, automaticLayout: true, minimap: { enabled: false }, scrollBeyondLastLine: false,
        padding: { top: 12, bottom: 12 }, fontSize: 14,
      });
      editor.current = instance;
      const release = latest.current.onReady?.(instance as unknown as MonacoEditor.IStandaloneCodeEditor);
      const subscription = instance.onDidChangeModelContent(() => latest.current.onChange(instance.getValue()));
      dispose = () => {
        release?.();
        const model = instance.getModel();
        subscription.dispose(); instance.dispose(); model?.dispose(); editor.current = null;
      };
      setReady(true);
    }).catch(() => { /* The accessible plain-text editor remains available. */ });
    return () => { active = false; dispose?.(); };
  }, []);
  const height = `h-[clamp(18rem,50svh,36rem)] ${props.fill ? 'lg:h-full' : ''}`;
  return <>
    <div ref={host} className={ready ? `${height} w-full min-w-0 overflow-hidden` : 'h-0 overflow-hidden'} />
    {!ready && <textarea aria-label={props.label} spellCheck={false} readOnly={props.disabled}
      rows={12} className={`prep-terminal block ${height} w-full resize-none p-4 font-mono text-sm`}
      value={props.code} onChange={e => props.onChange(e.target.value)} />}
  </>;
}
