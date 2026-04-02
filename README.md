# MU0 Microprocessor Visualization Tool

A web-based interactive visualization tool for understanding the MU0 microprocessor architecture through micro-step execution and dynamic highlighting.

## Features

- **Interactive Micro-step Execution**: Step through MU0 instructions one micro-step at a time
- **Dynamic SVG Highlighting**: Visual highlighting of active components and buses based on control signals
- **Real-time Register Updates**: Live display of register values (PC, ACC, IR) and bus contents
- **Assembly Code Editor**: Monaco editor with MU0 assembly language support and labels
- **Memory Viewer**: Real-time memory content display with radix toggle (binary/decimal/hex)
- **Microinstruction Panel**: Visual display of current execution phase (Fetch/Execute)
- **Bus Value Tracking**: Displays current values on A-bus, B-bus, and ALU output

## Architecture

### Core Components (Pure TypeScript)
- **`mu0-types.ts`**: Type definitions for registers, control signals, micro-instructions, and micro-state
- **`mu0-microcode.ts`**: Microcode control store and sequencing for each instruction
- **`mu0-emulator.ts`**: CPU core with fetch/decode/execute micro-steps, register file, memory, and bus
- **`mu0-assembler.ts`**: Simple assembler with label support and source mapping

### UI Components (React + TypeScript)
- **`GraphView`**: Interactive SVG diagram with dynamic highlighting
- **`RegsMemPanel`**: Register table and memory viewer with radix toggle
- **`MicroInstructionPanel`**: Visual microinstruction phase display
- **`AsmEditor`**: Monaco editor with assembly language support
- **`ControlBar`**: Run/pause, step controls, and speed adjustment

## MU0 Architecture

The MU0 is a simple microprocessor with:
- **Registers**: Program Counter (PC), Accumulator (ACC), Instruction Register (IR)
- **Memory**: 4K word memory with address/data latches
- **ALU**: Arithmetic Logic Unit supporting ADD, SUB, PASS, A+1, and B modes
- **Buses**: A-bus (PC/ACC → ALU/Memory), B-bus (IR/Memory → ALU)
- **Control Signals**: PC_out, ACC_out, IR_out, PC_in, ACC_in, IR_in, RnW (read/write), MEMrq (memory request), Asel, Bsel, ALU modes

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation
```bash
# Clone the repository
git clone <repository-url>
cd mu-visualization

# Install dependencies
npm install

# Start development server
npm run dev
```

### Building for Production
```bash
npm run build
npm run preview
```

## Usage

1. **Load Assembly Code**: Write or paste MU0 assembly code in the editor
2. **Assemble**: Click "Assemble" or use Ctrl/Cmd+Enter to compile
3. **Step Through**: Use the control buttons to step through micro-steps
4. **Observe**: Watch the SVG diagram highlight active components and buses
5. **Monitor**: Check register values and memory contents in the side panels
6. **View Microsteps**: See current execution phase in the microinstruction panel

## Supported Instructions

- **LDA**: Load Accumulator from memory
- **ADD**: Add memory value to accumulator  
- **SUB**: Subtract memory value from accumulator
- **STO**: Store accumulator to memory
- **JMP**: Jump to address
- **JGE**: Jump if greater or equal (ACC ≥ 0)
- **JNE**: Jump if not equal (ACC ≠ 0)
- **STP**: Stop execution

## Keyboard Shortcuts

- **F5**: Run/Pause execution
- **F10**: Step one micro-step
- **Shift+R**: Reset emulator
- **Ctrl/Cmd+Enter**: Assemble code
- **Escape**: Pause execution

## Development

### Project Structure
```
src/
├── core/           # Pure TypeScript core logic
│   ├── mu0-types.ts
│   ├── mu0-microcode.ts
│   ├── mu0-emulator.ts
│   └── mu0-assembler.ts
├── app/
│   ├── components/ # React UI components
│   ├── state/      # Zustand state management
│   └── main.tsx
└── public/
    └── mu0.svg     # MU0 architecture diagram
```

### Key Technologies
- **React 18** with TypeScript
- **Vite** for build tooling
- **Zustand** for state management
- **Monaco Editor** for code editing
- **Tailwind CSS** for styling
- **Vitest** for testing

## Testing

```bash
# Run unit tests
npm run test

# Run tests with coverage
npm run test:coverage

# Run UI tests
npm run test:ui
```

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Acknowledgments

- Based on the MU0 microprocessor architecture
- Built for educational purposes in computer architecture courses
- Inspired by classic microprocessor visualization tools
