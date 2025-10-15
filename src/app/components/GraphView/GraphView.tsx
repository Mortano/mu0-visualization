import React, { useEffect, useRef } from 'react';
import { useEmuStore } from '../../state/useEmuStore';

export const GraphView: React.FC = () => {
  const micro = useEmuStore((s) => s.currentMicro);
  const svgRef = useRef<HTMLObjectElement>(null);
  const originalStylesRef = useRef<Map<Element, { fill: string; stroke: string; strokeWidth: string }>>(new Map());
  const previousValuesRef = useRef<Map<string, string>>(new Map());
  const originalTextStylesRef = useRef<Map<Element, { color: string; fontWeight: string; fontSize: string }>>(new Map());

  // Function to reset text color highlights
  const resetTextColorHighlights = () => {
    const originalTextStyles = originalTextStylesRef.current;
    originalTextStyles.forEach((originalStyle, element) => {
      (element as HTMLElement).style.color = originalStyle.color;
      (element as HTMLElement).style.fontWeight = originalStyle.fontWeight;
      (element as HTMLElement).style.fontSize = originalStyle.fontSize;
    });
    originalTextStyles.clear();
    previousValuesRef.current.clear();
  };

  // Function to reset all highlights
  const resetHighlights = () => {
    const originalStyles = originalStylesRef.current;
    originalStyles.forEach((originalStyle, element) => {
      element.setAttribute('fill', originalStyle.fill);
      element.setAttribute('stroke', originalStyle.stroke);
      element.setAttribute('stroke-width', originalStyle.strokeWidth);
      element.removeAttribute('style');
    });
    originalStyles.clear();
  };

  // Helper function to update text content with change highlighting
  const updateTextContentWithHighlight = (element: Element | null, newValue: string, elementId: string) => {
    if (!element) return;
    
    const previousValues = previousValuesRef.current;
    const originalTextStyles = originalTextStylesRef.current;
    
    // Check if value changed
    const previousValue = previousValues.get(elementId);
    const hasChanged = previousValue !== newValue;
    
    // Find the actual text element and update content
    const textNode = [...element.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
    let textElement: Element;
    
    if (textNode) {
      textNode.nodeValue = newValue;
      textElement = element; // Use the container element for styling
    } else {
      const styled = element.firstElementChild;
      if (styled) {
        styled.textContent = newValue;
        textElement = styled; // Use the styled child element for styling
      } else {
        return; // No valid text element found
      }
    }
    
    // Store original styles if not already stored
    if (!originalTextStyles.has(textElement)) {
      originalTextStyles.set(textElement, {
        color: (textElement as HTMLElement).style.color || '',
        fontWeight: (textElement as HTMLElement).style.fontWeight || '',
        fontSize: (textElement as HTMLElement).style.fontSize || ''
      });
    }
    
    // Update color based on change
    if (hasChanged) {
      (textElement as HTMLElement).style.color = '#dc2626'; // Red color for changed values
    } else {
      (textElement as HTMLElement).style.color = originalTextStyles.get(textElement)?.color || ''; // Reset to original color
    }
    
    // Store current value for next comparison
    previousValues.set(elementId, newValue);
  };

  // Function to reset all text elements to initial values
  const resetTextElements = () => {
    if (!svgRef.current) return;
    
    const svgDoc = svgRef.current.contentDocument;
    if (!svgDoc) return;

    // Helper function to find text element by data-cell-id
    const findTextElementById = (cellId: string): Element | null => {
      const container = svgDoc.querySelector(`[data-cell-id="${cellId}"]`);
      if (!container) return null;
      // Find the innermost div that contains the text
      const textDiv = container.querySelector('div[style*="display: flex"] div');
      return textDiv || container.querySelector('text') || container;
    };

    // Reset register values to zero
    updateTextContentWithHighlight(findTextElementById('PC_value'), '0x0000', 'PC_value');
    updateTextContentWithHighlight(findTextElementById('ACC_value'), '0x0000', 'ACC_value');
    updateTextContentWithHighlight(findTextElementById('IR_value'), '0x0000', 'IR_value');

    // Reset bus values to default labels
    updateTextContentWithHighlight(findTextElementById('Abus_value'), 'A-Bus', 'Abus_value');
    updateTextContentWithHighlight(findTextElementById('Bbus_value'), 'B-Bus', 'Bbus_value');

    // Reset data values to zero
    updateTextContentWithHighlight(findTextElementById('Din_value'), '0x0000', 'Din_value');
    updateTextContentWithHighlight(findTextElementById('ALU_out_value'), '0x0000', 'ALU_out_value');

    // Reset ALU operation text
    const aluOpElement = findTextElementById('ALU_op');
    if (aluOpElement) {
      const textNode = [...aluOpElement.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
      if (textNode) {
        textNode.nodeValue = 'ALU';
      } else {
        const styled = aluOpElement.firstElementChild;
        if (styled) styled.textContent = 'ALU';
      }
    }

    // Reset memory address text
    updateTextContentWithHighlight(findTextElementById('Mem_Addr'), 'Address', 'Mem_Addr');
  };

  // Reset highlights when micro becomes undefined (on reset)
  useEffect(() => {
    if (!micro && svgRef.current) {
      resetHighlights();
      resetTextElements();
      resetTextColorHighlights();
    }
  }, [micro]);

  useEffect(() => {
    if (!micro?.signals || !svgRef.current) return;

    const svgDoc = svgRef.current.contentDocument;
    if (!svgDoc) return;

    const originalStyles = originalStylesRef.current;
    
    // Reset all text styles to original values at the beginning of each microstep
    const originalTextStyles = originalTextStylesRef.current;
    originalTextStyles.forEach((originalStyle, element) => {
      (element as HTMLElement).style.color = originalStyle.color;
      (element as HTMLElement).style.fontWeight = originalStyle.fontWeight;
      (element as HTMLElement).style.fontSize = originalStyle.fontSize;
    });
    
    // Helper function to find all visual elements by data-cell-id
    const findVisualElementsById = (cellId: string): Element[] => {
      const container = svgDoc.querySelector(`[data-cell-id="${cellId}"]`);
      if (!container) return [];
      // Find all visual elements (rect, path, etc.) within the container
      const visualElements = Array.from(container.querySelectorAll('rect, path, circle, ellipse, line, polyline'));
      return visualElements.length > 0 ? visualElements : [container];
    };

    // Helper function to find text element by data-cell-id
    const findTextElementById = (cellId: string): Element | null => {
      const container = svgDoc.querySelector(`[data-cell-id="${cellId}"]`);
      if (!container) return null;
      // Find the innermost div that contains the text
      const textDiv = container.querySelector('div[style*="display: flex"] div');
      return textDiv || container.querySelector('text') || container;
    };

    // Helper function to make text bold
    const makeTextBold = (element: Element | null) => {
      if (!element) return;
      
      const originalTextStyles = originalTextStylesRef.current;
      
      // Store original styles if not already stored
      if (!originalTextStyles.has(element)) {
        originalTextStyles.set(element, {
          color: (element as HTMLElement).style.color || '',
          fontWeight: (element as HTMLElement).style.fontWeight || '',
          fontSize: (element as HTMLElement).style.fontSize || ''
        });
      }
      
      (element as HTMLElement).style.fontWeight = 'bold';
      
      // Increase fontSize by 4
      const currentFontSize = (element as HTMLElement).style.fontSize;
      if (currentFontSize) {
        const numericSize = parseInt(currentFontSize);
        if (!isNaN(numericSize)) {
          (element as HTMLElement).style.fontSize = `${numericSize + 4}px`;
        }
      } else {
        // If no fontSize is set, assume default and add 4
        (element as HTMLElement).style.fontSize = '16px'; // Default font size + 4
      }
    };

    // Helper function to store original style and apply highlight to multiple elements
    const highlightElements = (elements: Element[], color: string, isBus: boolean = false) => {
      elements.forEach(element => {
        // Store original style if not already stored
        if (!originalStyles.has(element)) {
          originalStyles.set(element, {
            fill: element.getAttribute('fill') || '#ffffff',
            stroke: element.getAttribute('stroke') || '#000000',
            strokeWidth: element.getAttribute('stroke-width') || '1'
          });
        }
        
        // Apply highlight style - fill for non-bus elements, stroke for bus elements
        if (isBus) {
          element.setAttribute('stroke', color);
        } else {
          element.setAttribute('fill', color);
        }
        // draw.io seems to set a default style on the
        // elements, so we need to clear it.
        element.removeAttribute('style');
      });
    };

    // Reset all elements that have been highlighted before
    originalStyles.forEach((originalStyle, element) => {
      element.setAttribute('fill', originalStyle.fill);
      element.setAttribute('stroke', originalStyle.stroke);
      element.setAttribute('stroke-width', originalStyle.strokeWidth);
      element.removeAttribute('style');
    });

    // Apply highlights based on control signals
    const signals = micro.signals;
    
    // Use different highlight colors for different element types
    const blueHighlightColor = '#1d4ed8'; // More saturated blue
    const redHighlightColor = '#dc2626'; // Red for specific elements

    // Use data-cell-id selectors for precise element targeting
    if (signals.PC_out) {
      const pcReg = findVisualElementsById('PC_out');
      highlightElements(pcReg, blueHighlightColor);
      const aBus = findVisualElementsById('Abus');
      highlightElements(aBus, blueHighlightColor, true); // Bus element
    }
    
    if (signals.ACC_out) {
      const accReg = findVisualElementsById('ACC_out');
      highlightElements(accReg, blueHighlightColor);
      const aBus = findVisualElementsById('Abus');
      highlightElements(aBus, blueHighlightColor, true); // Bus element
    }
    
    if (signals.IR_out) {
      const irReg = findVisualElementsById('IR_out');
      highlightElements(irReg, blueHighlightColor);
      const irBus = findVisualElementsById('IR_bus');
      highlightElements(irBus, blueHighlightColor, true); // Bus element
    }
    
    if (signals.PC_in) {
      const pcReg = findVisualElementsById('PC_in');
      highlightElements(pcReg, redHighlightColor);
    }
    
    if (signals.ACC_in) {
      const accReg = findVisualElementsById('ACC_in');
      highlightElements(accReg, redHighlightColor);
    }
    
    if (signals.IR_in) {
      const irReg = findVisualElementsById('IR_in');
      highlightElements(irReg, redHighlightColor);
    }
    
    if (signals.RnW === true) {
      const memBox = findVisualElementsById('Din_bus');
      highlightElements(memBox, blueHighlightColor, true);
    }
    
    if (signals.ALU === 'A+B') {
      const aluA = findVisualElementsById('ALU_A');
      highlightElements(aluA, blueHighlightColor);
      const aluB = findVisualElementsById('ALU_B');
      highlightElements(aluB, blueHighlightColor);
      const aluBus = findVisualElementsById('ALU_bus');
      highlightElements(aluBus, redHighlightColor, true); // Bus element - RED
    }
    
    if (signals.ALU === 'A-B') {
        const aluA = findVisualElementsById('ALU_A');
        highlightElements(aluA, blueHighlightColor);
        const aluB = findVisualElementsById('ALU_B');
        highlightElements(aluB, blueHighlightColor);
      const aluBus = findVisualElementsById('ALU_bus');
      highlightElements(aluBus, redHighlightColor, true); // Bus element - RED
    }
    
    if (signals.ALU === 'A+1') {
      const alu = findVisualElementsById('ALU_A');
      highlightElements(alu, blueHighlightColor);
      const aluBus = findVisualElementsById('ALU_bus');
      highlightElements(aluBus, redHighlightColor, true); // Bus element - RED
    }
    
    if (signals.ALU === 'B') {
      const alu = findVisualElementsById('ALU_B');
      highlightElements(alu, blueHighlightColor);
      const aluBus = findVisualElementsById('ALU_bus');
      highlightElements(aluBus, redHighlightColor, true); // Bus element - RED
    }

    // Update ALU operation text
    if (signals.ALU) {
      const aluOpElement = findTextElementById('ALU_op');
      if (aluOpElement) {
        const textNode = [...aluOpElement.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
        if (textNode) {
          textNode.nodeValue = signals.ALU;
        } else {
          const styled = aluOpElement.firstElementChild;
          if (styled) styled.textContent = signals.ALU;
        }
      }
    } else {
      // Reset ALU operation text to "ALU" when no operation is active
      const aluOpElement = findTextElementById('ALU_op');
      if (aluOpElement) {
        const textNode = [...aluOpElement.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
        if (textNode) {
          textNode.nodeValue = 'ALU';
        } else {
          const styled = aluOpElement.firstElementChild;
          if (styled) styled.textContent = 'ALU';
        }
      }
    }

    // Update memory address text
    if (signals.MEMrq && micro.mem.addr !== undefined) {
      const memAddrElement = findTextElementById('Mem_Addr');
      if (memAddrElement) {
        const addressValue = `0x${micro.mem.addr.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(memAddrElement, addressValue, 'Mem_Addr');
      }
    }

    // Multiplexer highlighting
    if (signals.Asel) {
      const amuxArrow = findVisualElementsById('Amux_A');
      highlightElements(amuxArrow, blueHighlightColor);
      const asel0Label = findTextElementById('Asel_0');
      makeTextBold(asel0Label);
    } else if(signals.Asel === false) {
        const amuxArrow = findVisualElementsById('Amux_B');
      highlightElements(amuxArrow, blueHighlightColor);
      const asel1Label = findTextElementById('Asel_1');
      makeTextBold(asel1Label);
    }

    if (signals.Bsel) {
      const bmuxArrow = findVisualElementsById('Bmux_A');
      highlightElements(bmuxArrow, blueHighlightColor);
      const bsel0Label = findTextElementById('Bsel_0');
      makeTextBold(bsel0Label);
    } else if(signals.Bsel === false) {
      const bmuxArrow = findVisualElementsById('Bmux_B');
      highlightElements(bmuxArrow, blueHighlightColor);
      const bsel1Label = findTextElementById('Bsel_1');
      makeTextBold(bsel1Label);
    }

    if(signals.Bsel != undefined) {
      const bmuxOut = findVisualElementsById('Bmux_out');
      highlightElements(bmuxOut, blueHighlightColor);
      const bBus = findVisualElementsById('Bbus');
      highlightElements(bBus, blueHighlightColor, true); // Bus element
    }

    if (signals.MEMrq) {
      const memAddrLatch = findVisualElementsById('Amux_out');
      highlightElements(memAddrLatch, blueHighlightColor);
    }

    if (signals.RnW === false) {
      const memDataLatch = findVisualElementsById('Data_out');
      highlightElements(memDataLatch, redHighlightColor);
    }

    // Update bus values from busValues map
    if (micro.busValues['A-Bus'] !== undefined) {
      const abusValueElement = findTextElementById('Abus_value');
      if (abusValueElement) {
        const newValue = `0x${micro.busValues['A-Bus']!.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(abusValueElement, newValue, 'Abus_value');
      }
    }

    if (micro.busValues['B-Bus'] !== undefined) {
      const bBusValueElement = findTextElementById('Bbus_value');
      if (bBusValueElement) {
        const newValue = `0x${micro.busValues['B-Bus']!.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(bBusValueElement, newValue, 'Bbus_value');
      }
    }

    if (micro.busValues['Data-In-Bus'] !== undefined) {
      const memReadValueElement = findTextElementById('Din_value');
      if (memReadValueElement) {
        const newValue = `0x${micro.busValues['Data-In-Bus']!.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(memReadValueElement, newValue, 'Din_value');
      }
    }

    if (micro.busValues['ALU-Out-Bus'] !== undefined) {
      const aluOutValueElement = findTextElementById('ALU_out_value');
      if (aluOutValueElement) {
        const newValue = `0x${micro.busValues['ALU-Out-Bus']!.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(aluOutValueElement, newValue, 'ALU_out_value');
      }
    }
    

    // Update register values

    // Update register values only when they are actually written
    if(signals.PC_in && micro.registersAfter.PC !== undefined) {
      const pcValueElement = findTextElementById('PC_value');
      if (pcValueElement) {
        const newValue = `0x${micro.registersAfter.PC.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(pcValueElement, newValue, 'PC_value');
      }
    }

    if(signals.ACC_in && micro.registersAfter.ACC !== undefined) {
      const accValueElement = findTextElementById('ACC_value');
      if (accValueElement) {
        const newValue = `0x${micro.registersAfter.ACC.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(accValueElement, newValue, 'ACC_value');
      }
    }

    if(signals.IR_in && micro.registersAfter.IR !== undefined) {
      const irValueElement = findTextElementById('IR_value');
      if (irValueElement) {
        const newValue = `0x${micro.registersAfter.IR.toString(16).toUpperCase().padStart(4, '0')}`;
        updateTextContentWithHighlight(irValueElement, newValue, 'IR_value');
      }
    }
        
    
    

  }, [micro]);

  return (
    <div className="h-full w-full relative">
      <object 
        ref={svgRef}
        data="/mu0.svg" 
        type="image/svg+xml" 
        className="h-full w-full"
      />
      {micro && (
        <div className="absolute bottom-2 left-2 bg-white/90 border rounded px-2 py-1 text-xs shadow max-w-xs">
          <div className="font-semibold mb-1">Microstep {micro.cycleIndex - 1}</div>
          <div className="font-semibold mb-1">Active Control Signals</div>
          <div className="space-y-1">
            {Object.entries(micro.signals).map(([key, value]) => 
              value && <div key={key} className="text-blue-600 font-mono">{key}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};


