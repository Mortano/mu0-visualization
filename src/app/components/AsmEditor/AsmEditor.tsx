import React, { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';

export type AsmEditorProps = {
  setSource: (src: string) => void;
  diagnostics: { line: number; message: string }[];
  sourceMap: { line: number; address: number }[];
  instructionStartPc: number;
  initialSample: string;
};

export const AsmEditor: React.FC<AsmEditorProps> = ({
  setSource, diagnostics, sourceMap, instructionStartPc, initialSample,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const decorationsRef = useRef<monaco.editor.IEditorDecorationsCollection | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    const editor = monaco.editor.create(ref.current, {
      value: initialSample,
      language: 'plaintext',
      minimap: { enabled: false },
      automaticLayout: true,
      fontSize: 14,
    });
    editorRef.current = editor;
    decorationsRef.current = editor.createDecorationsCollection([]);
    editor.onDidChangeModelContent(() => {
      setSource(editor.getValue());
    });
    setSource(editor.getValue());
    return () => editor.dispose();
  }, []);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const model = editor.getModel();
    if (!model) return;
    const markers: monaco.editor.IMarkerData[] = diagnostics.map((d) => ({
      severity: monaco.MarkerSeverity.Error,
      message: d.message,
      startLineNumber: d.line,
      startColumn: 1,
      endLineNumber: d.line,
      endColumn: 120,
    }));
    monaco.editor.setModelMarkers(model, 'mu-asm', markers);
  }, [diagnostics]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !sourceMap.length) return;
    const currentLine = sourceMap.find(mapping => mapping.address === instructionStartPc);
    if (decorationsRef.current) {
      decorationsRef.current.set(currentLine ? [{
        range: new monaco.Range(currentLine.line, 1, currentLine.line, 1),
        options: {
          isWholeLine: true,
          className: 'current-instruction-line',
          glyphMarginClassName: 'current-instruction-glyph',
          marginClassName: 'current-instruction-margin',
        },
      }] : []);
    }
  }, [instructionStartPc, sourceMap]);

  return (
    <div className="h-full flex flex-col">
      <div className="text-xs text-gray-500 px-2 py-1 bg-gray-50 border-b">
        Keyboard shortcuts: F5 (run/pause), F10 (step µ), Shift+R (reset), Ctrl+Enter (assemble)
      </div>
      <div className="flex-1" ref={ref} />
    </div>
  );
};
