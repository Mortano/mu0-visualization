import React, { useEffect, useRef } from 'react';
import { useEmu1Store } from '../../state/useEmu1Store';

export const GraphViewMU1: React.FC = () => {
  const micro = useEmu1Store((s) => s.currentMicro);
  const svgRef = useRef<HTMLObjectElement>(null);
  const originalStylesRef = useRef<Map<Element, { fill: string; stroke: string; strokeWidth: string }>>(new Map());
  const previousValuesRef = useRef<Map<string, string>>(new Map());
  const originalTextStylesRef = useRef<Map<Element, { color: string; fontWeight: string; fontSize: string }>>(new Map());

  const resetTextColorHighlights = () => {
    originalTextStylesRef.current.forEach((orig, el) => {
      (el as HTMLElement).style.color = orig.color;
      (el as HTMLElement).style.fontWeight = orig.fontWeight;
      (el as HTMLElement).style.fontSize = orig.fontSize;
    });
    originalTextStylesRef.current.clear();
    previousValuesRef.current.clear();
  };

  const resetHighlights = () => {
    originalStylesRef.current.forEach((orig, el) => {
      el.setAttribute('fill', orig.fill);
      el.setAttribute('stroke', orig.stroke);
      el.setAttribute('stroke-width', orig.strokeWidth);
      el.removeAttribute('style');
    });
    originalStylesRef.current.clear();
  };

  const updateText = (el: Element | null, newValue: string, id: string) => {
    if (!el) return;
    const prev = previousValuesRef.current.get(id);
    const textNode = [...el.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
    let textEl: Element;
    if (textNode) {
      textNode.nodeValue = newValue;
      textEl = el;
    } else {
      const child = el.firstElementChild;
      if (child) { child.textContent = newValue; textEl = child; }
      else return;
    }
    if (!originalTextStylesRef.current.has(textEl)) {
      originalTextStylesRef.current.set(textEl, {
        color: (textEl as HTMLElement).style.color || '',
        fontWeight: (textEl as HTMLElement).style.fontWeight || '',
        fontSize: (textEl as HTMLElement).style.fontSize || '',
      });
    }
    (textEl as HTMLElement).style.color = prev !== newValue ? '#dc2626' : originalTextStylesRef.current.get(textEl)?.color || '';
    previousValuesRef.current.set(id, newValue);
  };

  const resetTextElements = (svgDoc: Document) => {
    const findText = (id: string) => {
      const c = svgDoc.querySelector(`[data-cell-id="${id}"]`);
      if (!c) return null;
      return c.querySelector('div[style*="display: flex"] div') || c.querySelector('text') || c;
    };
    updateText(findText('PC_value'),   '0x0000', 'PC_value');
    updateText(findText('ACC_value'),  '0x0000', 'ACC_value');
    updateText(findText('SP_value'),   '0x0000', 'SP_value');
    updateText(findText('IR_value'),   '0x0000', 'IR_value');
    updateText(findText('Din_value'),  '0x0000', 'Din_value');
    updateText(findText('Dout_value'), '0x0000', 'Dout_value');
    updateText(findText('Abus_value'), 'A-Bus',  'Abus_value');
    updateText(findText('Bbus_value'), 'B-Bus',  'Bbus_value');
    updateText(findText('Cbus_value'), 'C-Bus',  'Cbus_value');
    updateText(findText('ALU_op'),     'ALU',    'ALU_op');
    updateText(findText('Mem_Addr'),   'Address','Mem_Addr');
  };

  useEffect(() => {
    if (!micro && svgRef.current) {
      resetHighlights();
      const svgDoc = svgRef.current.contentDocument;
      if (svgDoc) resetTextElements(svgDoc);
      resetTextColorHighlights();
    }
  }, [micro]);

  useEffect(() => {
    if (!micro?.signals || !svgRef.current) return;
    const svgDoc = svgRef.current.contentDocument;
    if (!svgDoc) return;

    const origStyles = originalStylesRef.current;
    // Reset text styles
    originalTextStylesRef.current.forEach((orig, el) => {
      (el as HTMLElement).style.color = orig.color;
      (el as HTMLElement).style.fontWeight = orig.fontWeight;
      (el as HTMLElement).style.fontSize = orig.fontSize;
    });

    const findVisual = (id: string): Element[] => {
      const c = svgDoc.querySelector(`[data-cell-id="${id}"]`);
      if (!c) return [];
      const els = Array.from(c.querySelectorAll('rect, path, circle, ellipse, line, polyline'));
      return els.length > 0 ? els : [c];
    };
    const findText = (id: string): Element | null => {
      const c = svgDoc.querySelector(`[data-cell-id="${id}"]`);
      if (!c) return null;
      return c.querySelector('div[style*="display: flex"] div') || c.querySelector('text') || c;
    };

    const BLUE = '#1d4ed8';
    const RED  = '#dc2626';

    const makeTextBold = (el: Element | null) => {
      if (!el) return;
      if (!originalTextStylesRef.current.has(el)) {
        originalTextStylesRef.current.set(el, {
          color: (el as HTMLElement).style.color || '',
          fontWeight: (el as HTMLElement).style.fontWeight || '',
          fontSize: (el as HTMLElement).style.fontSize || '',
        });
      }
      (el as HTMLElement).style.fontWeight = 'bold';
      const size = (el as HTMLElement).style.fontSize;
      const n = size ? parseInt(size) : NaN;
      (el as HTMLElement).style.fontSize = `${isNaN(n) ? 16 : n + 4}px`;
    };

    const highlight = (els: Element[], color: string, isBus = false) => {
      els.forEach(el => {
        if (!origStyles.has(el)) {
          origStyles.set(el, {
            fill: el.getAttribute('fill') || '#ffffff',
            stroke: el.getAttribute('stroke') || '#000000',
            strokeWidth: el.getAttribute('stroke-width') || '1',
          });
        }
        if (isBus) el.setAttribute('stroke', color);
        else el.setAttribute('fill', color);
        el.removeAttribute('style');
      });
    };

    // Reset all previously highlighted elements
    origStyles.forEach((orig, el) => {
      el.setAttribute('fill', orig.fill);
      el.setAttribute('stroke', orig.stroke);
      el.setAttribute('stroke-width', orig.strokeWidth);
      el.removeAttribute('style');
    });

    const { signals, busValues, registersAfter, mem } = micro;

    // ── Bus A output enables ──────────────────────────────────────────────
    if (signals.PC_out)  { highlight(findVisual('PC_out'),  BLUE); highlight(findVisual('Abus'), BLUE, true); }
    if (signals.ACC_out) { highlight(findVisual('ACC_out'), BLUE); highlight(findVisual('Abus'), BLUE, true); }
    if (signals.SP_out)  { highlight(findVisual('SP_out'),  BLUE); highlight(findVisual('Abus'), BLUE, true); }

    // ── Bus B output enables ──────────────────────────────────────────────
    if (signals.IR_out)  { highlight(findVisual('IR_out'),  BLUE); highlight(findVisual('Bbus'), BLUE, true); }
    if (signals.Din_out) { highlight(findVisual('Din_out'), BLUE); highlight(findVisual('Bbus'), BLUE, true); }

    // ── Address mux ───────────────────────────────────────────────────────
    if (signals.Addr_sel === 'A') {
      highlight(findVisual('Addr_mux_A'), BLUE);
      highlight(findVisual('Addr_out'), BLUE);
      makeTextBold(findText('Addr_sel_A'));
    } else if (signals.Addr_sel === 'B') {
      highlight(findVisual('Addr_mux_B'), BLUE);
      highlight(findVisual('Addr_out'), BLUE);
      makeTextBold(findText('Addr_sel_B'));
    }

    // ── ALU & Bus C ───────────────────────────────────────────────────────
    if (signals.ALU) {
      const usesA = signals.ALU === 'PASS_A' || signals.ALU === 'A+B' || signals.ALU === 'A-B' || signals.ALU === 'A+1' || signals.ALU === 'A-1';
      const usesB = signals.ALU === 'PASS_B' || signals.ALU === 'A+B' || signals.ALU === 'A-B';
      if (usesA) highlight(findVisual('ALU_A'), BLUE);
      if (usesB) highlight(findVisual('ALU_B'), BLUE);
      highlight(findVisual('Cbus'), RED, true);
      const opEl = findText('ALU_op'); 
      if (opEl) {
        const tn = [...opEl.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
        if (tn) tn.nodeValue = signals.ALU;
        else if (opEl.firstElementChild) opEl.firstElementChild.textContent = signals.ALU;
      }
    } else {
      const opEl = findText('ALU_op');
      if (opEl) {
        const tn = [...opEl.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
        if (tn) tn.nodeValue = 'ALU';
        else if (opEl.firstElementChild) opEl.firstElementChild.textContent = 'ALU';
      }
    }

    // ── Register write enables (Bus C destinations) ───────────────────────
    if (signals.PC_in)  highlight(findVisual('PC_in'),  RED);
    if (signals.ACC_in) highlight(findVisual('ACC_in'), RED);
    if (signals.SP_in)  highlight(findVisual('SP_in'),  RED);

    // ── Dout ─────────────────────────────────────────────────────────────
    if (signals.Dout_in) { highlight(findVisual('Abus'), BLUE, true); highlight(findVisual('Dout_in'), RED); }

    // ── Memory data paths ─────────────────────────────────────────────────
    if (signals.IR_in)  highlight(findVisual('IR_in'),  RED);
    if (signals.Din_in) highlight(findVisual('Din_in'), RED);

    // Memory read/write
    if (signals.MEMrq) {
      
      if (mem.addr !== undefined) {
        updateText(findText('Mem_Addr'), `0x${mem.addr.toString(16).toUpperCase().padStart(4, '0')}`, 'Mem_Addr');
      }

      if (signals.RnW === false) {
        highlight(findVisual('Dout_out'), BLUE);
      } else {
        highlight(findVisual('Din_bus'), RED, true);
      }
    }
    

    // ── Bus value text updates ────────────────────────────────────────────
    const hex = (v: number) => `0x${v.toString(16).toUpperCase().padStart(4, '0')}`;

    if (busValues['A-Bus']    !== undefined) updateText(findText('Abus_value'), hex(busValues['A-Bus']!),   'Abus_value');
    if (busValues['B-Bus']    !== undefined) updateText(findText('Bbus_value'), hex(busValues['B-Bus']!),   'Bbus_value');
    if (busValues['C-Bus']    !== undefined) updateText(findText('Cbus_value'), hex(busValues['C-Bus']!),   'Cbus_value');

    // ── Register value text updates ───────────────────────────────────────
    if (signals.PC_in)   updateText(findText('PC_value'),   hex(registersAfter.PC),   'PC_value');
    if (signals.ACC_in)  updateText(findText('ACC_value'),  hex(registersAfter.ACC),  'ACC_value');
    if (signals.SP_in)   updateText(findText('SP_value'),   hex(registersAfter.SP),   'SP_value');
    if (signals.IR_in)   updateText(findText('IR_value'),   hex(registersAfter.IR),   'IR_value');
    if (signals.Din_in)  updateText(findText('Din_value'),  hex(registersAfter.Din),  'Din_value');
    if (signals.Dout_in) updateText(findText('Dout_value'), hex(registersAfter.Dout), 'Dout_value');

  }, [micro]);

  return (
    <div className="h-full w-full relative">
      <object
        ref={svgRef}
        data="/mu-vis/mu1.svg"
        type="image/svg+xml"
        className="h-full w-full"
      />
    </div>
  );
};
