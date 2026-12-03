import { useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import { CSHARP_THEME_NAME, initCSharpMonaco } from '../lib/csharpMonaco';

initCSharpMonaco();

export default function CodeEditor({
  value,
  onChange,
  readOnly = false,
  height = '100%',
  onPasteDetected,
  onRunShortcut,
  onSubmitShortcut,
  path,
}) {
  const editorRef = useRef(null);
  const disposablesRef = useRef([]);
  const onPasteRef = useRef(onPasteDetected);
  const onRunRef = useRef(onRunShortcut);
  const onSubmitRef = useRef(onSubmitShortcut);

  useEffect(() => {
    onPasteRef.current = onPasteDetected;
  }, [onPasteDetected]);

  useEffect(() => {
    onRunRef.current = onRunShortcut;
  }, [onRunShortcut]);

  useEffect(() => {
    onSubmitRef.current = onSubmitShortcut;
  }, [onSubmitShortcut]);

  useEffect(() => {
    return () => {
      for (const d of disposablesRef.current) {
        if (typeof d === 'function') d();
        else if (d && typeof d.dispose === 'function') d.dispose();
      }
      disposablesRef.current = [];
    };
  }, []);

  const handleMount = (editor, monaco) => {
    editorRef.current = editor;

    // Очищаем предыдущие подписки при повторном монтировании
    for (const d of disposablesRef.current) {
      if (typeof d === 'function') d();
      else if (d && typeof d.dispose === 'function') d.dispose();
    }
    disposablesRef.current = [];

    if (!readOnly) {
      let pendingFallbackTimer = null;

      const emitPaste = (length) => {
        if (!length || length <= 0) return;
        onPasteRef.current?.({
          timestamp: new Date().toISOString(),
          length,
        });
      };

      // Основной обработчик вставки Monaco Editor (Ctrl+V, Cmd+V, меню правой кнопки и т.д.)
      const pasteDisposable = editor.onDidPaste((event) => {
        if (pendingFallbackTimer) {
          clearTimeout(pendingFallbackTimer);
          pendingFallbackTimer = null;
        }
        const model = editor.getModel();
        if (!model || !event?.range) return;
        const inserted = model.getValueInRange(event.range);
        emitPaste(inserted.length);
      });
      disposablesRef.current.push(pasteDisposable);

      // Резервный DOM-обработчик paste (без блокировки вставки и без дублирования)
      const domNode = editor.getDomNode();
      if (domNode) {
        const handleDomPaste = (e) => {
          const text = e.clipboardData?.getData('text') || '';
          if (!text.length) return;
          if (pendingFallbackTimer) clearTimeout(pendingFallbackTimer);
          pendingFallbackTimer = setTimeout(() => {
            pendingFallbackTimer = null;
            emitPaste(text.length);
          }, 60);
        };
        domNode.addEventListener('paste', handleDomPaste, true);
        disposablesRef.current.push(() => {
          if (pendingFallbackTimer) clearTimeout(pendingFallbackTimer);
          domNode.removeEventListener('paste', handleDomPaste, true);
        });
      }

      // Горячие клавиши: Ctrl+Enter (запуск), Ctrl+Shift+Enter (отправка)
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        onRunRef.current?.();
      });
      editor.addCommand(
        monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter,
        () => {
          onSubmitRef.current?.();
        }
      );
    }
  };

  return (
    <div className="h-full w-full overflow-hidden bg-[#11151d]">
      <Editor
        height={height}
        language="csharp"
        theme={CSHARP_THEME_NAME}
        path={path}
        value={value}
        onChange={(val) => onChange?.(val ?? '')}
        onMount={handleMount}
        loading={
          <div className="flex h-full items-center justify-center bg-[#11151d] text-sm text-slate-400">
            Загрузка редактора C#...
          </div>
        }
        options={{
          readOnly,
          fontFamily: "'JetBrains Mono', 'Fira Code', Consolas, monospace",
          fontSize: 14,
          lineHeight: 22,
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          insertSpaces: true,
          wordWrap: 'off',
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          cursorSmoothCaretAnimation: 'on',
          renderLineHighlight: readOnly ? 'none' : 'all',
          padding: { top: 14, bottom: 14 },
          suggestOnTriggerCharacters: true,
          quickSuggestions: readOnly
            ? false
            : { other: true, comments: false, strings: false },
          acceptSuggestionOnEnter: 'on',
          bracketPairColorization: { enabled: true },
          guides: { indentation: true, bracketPairs: false },
          overviewRulerBorder: false,
          hideCursorInOverviewRuler: true,
          folding: true,
          lineNumbersMinChars: 3,
        }}
      />
    </div>
  );
}
