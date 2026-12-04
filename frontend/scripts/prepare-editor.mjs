import { cp } from 'node:fs/promises';

await cp('node_modules/monaco-editor/min/vs', 'public/editor/vs', { recursive: true });
