# 🧠 SAP-1 Simulation in React

![Application Preview](screenshots/app-overview.png)

[![Tests](https://github.com/maHu5/sapone/actions/workflows/test.yml/badge.svg)](https://github.com/maHu5/sapone/actions/workflows/test.yml)

An **interactive web simulation** of the **SAP-1 (Simple As Possible Computer)**, inspired by **Ben Eater**.
It shows the core ideas of computer architecture (registers, bus, control logic, ALU) directly in the browser,
and lets you watch a program run **step by step**.

[Live Demo](https://mahu5.github.io/sapone/)

---

## Features

- Live view of all registers: **A, B, MAR, IR, PC, OUT**, plus the **ALU**, **flags register** and **RAM** (16 bytes)
- **Data bus** display and all **control signals**, which you can also toggle by hand
- **Control unit** with microcode, showing the current T-state (T1 to T5)
- **Single step** or **automatic clock** (Run)
- Edit the RAM bit by bit in the **RAM monitor**
- Opcode table (mnemonics) next to the RAM editor

---

## Getting started

You need a current Node.js (Vite 7 requires 20.19+ or 22.12+).

```bash
npm install
npm run dev      # starts the app on http://localhost:5174
```

Other scripts:

| Command           | What it does                      |
| ----------------- | --------------------------------- |
| `npm test`        | run the tests (Vitest)            |
| `npm run lint`    | check the code with ESLint        |
| `npm run format`  | format the code with Prettier     |
| `npm run build`   | production build into `./build`   |
| `npm run preview` | serve the production build        |
| `npm run deploy`  | publish `./build` to GitHub Pages |

---

## How to use it

1. **Enter a program.** Click **Monitor** in the RAM panel, toggle the bits of the bytes, then press **Save**.
2. **Enable the Control Unit.** Press **Enabled** in the Control Unit panel. Without this, no control signals are generated and nothing happens.
3. **Reset.** Hold **Reset** briefly. This clears the registers and prepares the first fetch step. RAM is kept.
4. **Run it.** Press **Step** to advance one clock pulse at a time, or **Run** for the automatic clock.
   The clock stops by itself when `HLT` is reached. Press **Reset** to start over.

### Instruction set

Each instruction is one byte: the upper 4 bits are the opcode, the lower 4 bits are an address or a value.

| Opcode | Mnemonic | Operand | Meaning                       |
| ------ | -------- | ------- | ----------------------------- |
| `0000` | NOP      |         | do nothing                    |
| `0001` | LDA      | address | A = RAM[address]              |
| `0010` | ADD      | address | A = A + RAM[address]          |
| `0011` | SUB      | address | A = A − RAM[address]          |
| `0100` | STA      | address | RAM[address] = A              |
| `0101` | LDI      | value   | A = value (0 to 15)           |
| `0110` | JMP      | address | jump to address               |
| `0111` | JC       | address | jump if the carry flag is set |
| `1000` | JZ       | address | jump if the zero flag is set  |
| `1110` | OUT      |         | copy A to the output register |
| `1111` | HLT      |         | stop the clock                |

Unused opcodes (`1001` to `1101`) behave like `NOP`.

**Flags.** The flags register is written by `ADD` and `SUB`, like in Ben Eater's computer.
**Zero** is set if the result is 0. **Carry** is the carry out of the 8-bit adder:
for `ADD` it is set on an overflow (result above 255), for `SUB` it is set when there is **no borrow** (A ≥ B).
So after `SUB`, `JC` jumps if A was greater than or equal to the subtracted value.

### Example: count down from 3

| Address | Binary     | Instruction | Comment           |
| ------- | ---------- | ----------- | ----------------- |
| 0       | `01010011` | LDI 3       | A = 3             |
| 1       | `11100000` | OUT         | show A            |
| 2       | `00111111` | SUB 15      | A = A − RAM[15]   |
| 3       | `10000101` | JZ 5        | if A = 0, go to 5 |
| 4       | `01100001` | JMP 1       | otherwise repeat  |
| 5       | `11110000` | HLT         | stop              |
| 15      | `00000001` |             | data: the value 1 |

The output shows 3, 2, 1, then the machine halts.

---

## Technologies

- **React** with hooks for state management (no external state library)
- **Vite** as build tool and dev server
- **Vitest** and **Testing Library** for tests
- **ESLint** and **Prettier** for code quality

## Project structure

```
src/
  App.jsx                 wires the hooks and modules together
  components/
    hooks/                the logic: clock, control unit, microcode, register state
    modules/              one component per part of the computer (PC, ALU, RAM, ...)
    ui/                   small building blocks (LEDs, buttons, slots, ...)
```

The simulation logic lives in the hooks:

- `useClock` produces the clock signal (and stops it on `HLT`)
- `useControlUnit` picks the control signals from the microcode for the current instruction and T-state
- `useRegisterManager` holds all registers and applies the control signals on each clock pulse

---

## Ideas for later

- Enter programs as assembly text instead of bits
- Save and load programs

## License

MIT, see [LICENSE](LICENSE).

## Repository

[🚀 Sapone on GitHub](https://github.com/maHu5/sapone)
