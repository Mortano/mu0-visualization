import React, { useEffect, useRef } from 'react';
import * as monaco from 'monaco-editor';
import { useEmuStore } from '../../state/useEmuStore';

const SAMPLE = `; MU0 sample with labels and data
Start:  LDA Number1    ; Load first number
        ADD Number2    ; Add second number
        STO Result     ; Store result
        STP            ; Stop

; Data definitions
Number1: DEFW 10       ; First number
Number2: DEFW 11       ; Second number
Result:  DEFW 0        ; Result storage`;

export const AsmEditor: React.FC = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const setSource = useEmuStore((s) => s.setSource);
  const diagnostics = useEmuStore((s) => s.diagnostics);
  const sourceMap = useEmuStore((s) => s.sourceMap);
  const instructionStartPc = useEmuStore((s) => s.instructionStartPc);
  

  useEffect(() => {
    if (!ref.current) return;
    const editor = monaco.editor.create(ref.current, {
      value: SAMPLE,
      language: 'plaintext',
      minimap: { enabled: false },
      automaticLayout: true,
      fontSize: 14,
    });
    editorRef.current = editor;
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
    monaco.editor.setModelMarkers(model, 'mu0-asm', markers);
  }, [diagnostics]);

  // Highlight current instruction based on instructionStartPc
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || !sourceMap.length) return;

    // Find the line corresponding to the instruction start PC
    const currentLine = sourceMap.find(mapping => mapping.address === instructionStartPc);
    if (currentLine) {
      // Remove existing decorations
      editor.deltaDecorations(editor.getModel()?.getAllDecorations().map(d => d.id) || [], []);
      
      // Add new decoration for current line
      const decoration = {
        range: new monaco.Range(currentLine.line, 1, currentLine.line, 1),
        options: {
          isWholeLine: true,
          className: 'current-instruction-line',
          glyphMarginClassName: 'current-instruction-glyph',
          marginClassName: 'current-instruction-margin',
        }
      };
      editor.deltaDecorations([], [decoration]);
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


