# Also supporting the MU1 processor

## Setting

This project contains an interactive emulator for the MU0 educational processor. It allows writing MU0 assembly code, executing it micro-stepwise (showing indiviudal `fetch` and `execute` cycles) and illustrates the contents of the different busses, registers and memory in realtime. 

I created a data path visualization of the MU0 CPU in draw.io and exported it as an SVG with specific labels for the various components, so the emulator can highlight components dynamically and change the text contents of e.g. registers whenever something changes. 

The MU0 processor is a 16-bit processor, it can address 12 bits of word-sized memory (16 bits per word). It supports 8 different instructions (shown in `mu0-assembler.ts`), the assembler also has a bit of special syntax to put data into memory using `DEFW`. It also supports labels: `Label:`. The simulation is performed by setting the appropriate *control signals* for each micro-step, as shown in `mu0-types.ts`.

For more information on the project itself, read the README.md!

## The task

I want to extend this simulator to also support the MU1 processor. Compared to MU0, MU1 has three more registers:
- `SP`, containing the current stack pointer
- `Din` and `Dout`, holding values that were read from memory (`Din`) or need to be written to memory (`Dout`)

Due to this, the data path is a bit simpler, we don't need the `Bmux` multiplexer anymore. The corresponding SVG does not yet exist, it is one of your tasks to define *all the control signals* that MU1 needs and the SVG IDs for all the necessary elements

MU1 supports function calls because it has a stack, and has 8 more instructions (thus fully using the 4 bits for the OpCode in each instruction word). These instructions are shown in the following table:

| Instruction | OpCoe | Microcode |
|-|-|-|
| CALL S	| 1000	| SP = SP-1; [SP] = PC; PC = S |
| RETURN	| 1001	| PC = [SP], SP = SP + 1 |
| PUSH	| 1010	| SP = SP-1; [SP] = ACC |
| POP	    | 1011	| ACC = [SP], SP = SP + 1 |
| LDR S	| 1100	| DIN = [S]; DIN = [DIN]; ACC = DIN |
| STR S	| 1101	| DIN = [S], DOUT = A; [DIN] = DOUT |
| MOV PC	| 1110	| PC = ACC |
| MOV SP	| 1111	| SP = ACC |

## Requirements

- The MU1 simulation should be a *separate* simulator. I would be fine with having it as a completely separate page in this application
- The simulator should work similar to the MU0 simulator, with the same controls and visuals, except these additional features:
    - Since MU1 supports a stack (which of course sits within the regular address space), the *memory view* should contain a new *stack view*, maybe as a separate tab
    - The MU1 instructions take different numbers of micro-steps, so the micro-step visualization has to be adjusted to illustrate this. Beware: You need to figure out yourself how many microsteps each instruction takes! For this I want you to output the control signals for each microstep on every instruction into e.g. a CSV file so I can double-check them!

## Expected outcome

**Do not start to implement anything yet! First come up with a detailed plan on what to implement!**

The plan must include:
- Which things do I (the developer) need to provide to you? For sure the SVG for the data path, for this I need to know which components must be included and with which IDs! 
- The proposed control signal table for all the instructions of MU1 
- A list of tasks that cover all my requirements
- Make sure to ask questions for anything that you cannot deduce from the MU0 simulator, things that I haven't thought about or didn't specify! 