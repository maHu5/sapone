import { describe, it, expect } from 'vitest'
import MICROCODE from './MICROCODE'
import { reducer, initialState } from './useRegisterManager'
import { boolArrayToInt, intToBoolArray, getBinary } from './helper'

// Diese Tests lassen die Microcode-Schritte direkt durch den Reducer laufen, ohne React-Hooks.
// runInstruction() ersetzt dabei das Steuerwerk: Für jeden Takt-Zustand T0 bis T4 sucht es mit
// Opcode und Flags den passenden Schritt heraus.

const F = false
const T = true

function createState({ ram = [], a = 0, fr = [F, F] } = {}) {
    const memory = Array.from({ length: 16 }, (_, i) => intToBoolArray(ram[i] ?? 0))
    const state = reducer(initialState, { type: 'changeRam', ram: memory })

    return { ...state, REGA: { pins: intToBoolArray(a), zeroFlag: a === 0 }, FR: { pins: fr } }
}

function runInstruction(state) {
    for (let t = 0; t <= 4; t++) {
        const flags = getBinary(state.FR.pins)
        const opcode = getBinary(state.IR.pins.slice(0, 4))
        const steps = MICROCODE[opcode + flags] ?? MICROCODE['0000' + flags] // unbekannter Opcode = NOP

        if (steps[t]) state = reducer(state, { type: 'process', activePins: steps[t] })
    }
    return state
}

function runInstructions(state, count) {
    for (let i = 0; i < count; i++) state = runInstruction(state)
    return state
}

const num = (state, name) => boolArrayToInt(state[name].pins)
const mem = (state, address) => boolArrayToInt(state.MEMORY.pins[address])

describe('Befehle (Reducer + Microcode)', () => {
    it('NOP erhöht nur den Programmzähler', () => {
        const state = runInstruction(createState({ ram: [0b0000_0000], a: 9 }))

        expect(num(state, 'PC')).toBe(1)
        expect(num(state, 'REGA')).toBe(9)
    })

    it('LDA lädt einen Wert aus dem RAM in A', () => {
        const state = runInstruction(createState({ ram: [0b0001_1110, ...Array(13).fill(0), 42] }))

        expect(num(state, 'REGA')).toBe(42)
        expect(num(state, 'PC')).toBe(1)
    })

    it('LDI lädt den Wert aus dem Befehl direkt in A', () => {
        const state = runInstruction(createState({ ram: [0b0101_0101], a: 99 }))

        expect(num(state, 'REGA')).toBe(5)
        expect(state.REGA.zeroFlag).toBe(false)
        expect(num(state, 'PC')).toBe(1)
    })

    it('LDI #0 setzt das Zero-Flag von A', () => {
        const state = runInstruction(createState({ ram: [0b0101_0000], a: 99 }))

        expect(num(state, 'REGA')).toBe(0)
        expect(state.REGA.zeroFlag).toBe(true)
    })

    it('STA schreibt A in die angegebene RAM-Adresse und lässt alles andere unverändert', () => {
        const before = createState({ ram: [0b0100_1111, 1, 2, 3], a: 7 })
        const state = runInstruction(before)

        expect(mem(state, 15)).toBe(7)
        expect(num(state, 'REGA')).toBe(7)
        expect(state.MEMORY.pins.slice(0, 15)).toStrictEqual(before.MEMORY.pins.slice(0, 15))
    })

    it('STA kann ein Programm im RAM überschreiben (Adresse 1)', () => {
        const state = runInstruction(createState({ ram: [0b0100_0001, 0b1111_0000], a: 3 }))

        expect(mem(state, 1)).toBe(3)
    })

    it('OUT kopiert A in das Output-Register', () => {
        const state = runInstruction(createState({ ram: [0b1110_0000], a: 9 }))

        expect(num(state, 'IO')).toBe(9)
        expect(num(state, 'REGA')).toBe(9)
    })

    it('JMP setzt den Programmzähler auf die Adresse im Befehl', () => {
        const state = runInstruction(createState({ ram: [0b0110_1010] }))

        expect(num(state, 'PC')).toBe(10)
    })

    describe('JC springt nur bei gesetztem Carry', () => {
        const cases = [
            { fr: [F, F], pc: 1 },
            { fr: [F, T], pc: 1 },
            { fr: [T, F], pc: 6 },
            { fr: [T, T], pc: 6 }
        ]

        for (const { fr, pc } of cases) {
            it(`Carry=${+fr[0]} Zero=${+fr[1]}: PC = ${pc}`, () => {
                const state = runInstruction(createState({ ram: [0b0111_0110], fr }))

                expect(num(state, 'PC')).toBe(pc)
            })
        }
    })

    describe('JZ springt nur bei gesetztem Zero', () => {
        const cases = [
            { fr: [F, F], pc: 1 },
            { fr: [F, T], pc: 6 },
            { fr: [T, F], pc: 1 },
            { fr: [T, T], pc: 6 }
        ]

        for (const { fr, pc } of cases) {
            it(`Carry=${+fr[0]} Zero=${+fr[1]}: PC = ${pc}`, () => {
                const state = runInstruction(createState({ ram: [0b1000_0110], fr }))

                expect(num(state, 'PC')).toBe(pc)
            })
        }
    })

    it('behandelt einen unbekannten Opcode wie NOP', () => {
        const state = runInstruction(createState({ ram: [0b1001_1111], a: 4 }))

        expect(num(state, 'PC')).toBe(1)
        expect(num(state, 'REGA')).toBe(4)
    })
})

describe('Flags nach ADD und SUB ([Carry, Zero])', () => {
    // Programm: LDA $E, danach ADD oder SUB $F, mit a im RAM[14] und b im RAM[15]
    function arithmetic(opcode, a, b) {
        const ram = Array(16).fill(0)
        ram[0] = 0b0001_1110
        ram[1] = (opcode << 4) | 0b1111
        ram[14] = a
        ram[15] = b

        const state = runInstructions(createState({ ram }), 2)
        return { result: num(state, 'REGA'), flags: state.FR.pins }
    }

    const ADD = 0b0010
    const SUB = 0b0011

    const addCases = [
        { a: 1, b: 1, result: 2, flags: [F, F] },
        { a: 0, b: 0, result: 0, flags: [F, T] },
        { a: 255, b: 0, result: 255, flags: [F, F] },
        { a: 255, b: 1, result: 0, flags: [T, T] },
        { a: 200, b: 100, result: 44, flags: [T, F] },
        { a: 128, b: 128, result: 0, flags: [T, T] }
    ]

    for (const { a, b, result, flags } of addCases) {
        it(`ADD ${a} + ${b} = ${result}, Flags ${flags.map(Number).join('')}`, () => {
            expect(arithmetic(ADD, a, b)).toStrictEqual({ result, flags })
        })
    }

    // Wie bei Ben Eater: Carry ist gesetzt, wenn KEIN Borrow entsteht (a >= b)
    const subCases = [
        { a: 5, b: 3, result: 2, flags: [T, F] },
        { a: 5, b: 5, result: 0, flags: [T, T] },
        { a: 3, b: 5, result: 254, flags: [F, F] },
        { a: 0, b: 0, result: 0, flags: [T, T] },
        { a: 0, b: 1, result: 255, flags: [F, F] },
        { a: 255, b: 255, result: 0, flags: [T, T] }
    ]

    for (const { a, b, result, flags } of subCases) {
        it(`SUB ${a} - ${b} = ${result}, Flags ${flags.map(Number).join('')}`, () => {
            expect(arithmetic(SUB, a, b)).toStrictEqual({ result, flags })
        })
    }
})
