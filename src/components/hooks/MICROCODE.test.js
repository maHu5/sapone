import { describe, it, expect } from 'vitest'
import MICROCODE from './MICROCODE'
import BASE_MICROCODE from './BASE_MICROCODE'
import { reducer, initialState } from './useRegisterManager'

const FETCH = [
    ['co', 'mi'],
    ['ro', 'ii', 'ce']
] // T0 und T1 gehören zu jedem Befehl
const FLAGS = ['00', '01', '10', '11'] // [carry, zero]

// Die Reihenfolge der Pins in einem Schritt spielt keine Rolle (der Reducer sortiert sie selbst)
const sorted = (pins) => (pins ? [...pins].sort() : pins)

const opcodes = Object.keys(BASE_MICROCODE).filter((code) => BASE_MICROCODE[code] !== '???')

describe('MICROCODE', () => {
    it('hat für jeden Befehl und jede Flag-Kombination einen Eintrag', () => {
        expect(opcodes).toHaveLength(11)
        expect(Object.keys(MICROCODE)).toHaveLength(11 * 4)

        for (const opcode of opcodes) {
            for (const flags of FLAGS) {
                expect(MICROCODE[opcode + flags]).not.toBeUndefined()
            }
        }
    })

    it('hat keine Einträge für unbekannte Opcodes (9 bis 12)', () => {
        for (const opcode of ['1001', '1010', '1011', '1100']) {
            for (const flags of FLAGS) {
                expect(MICROCODE[opcode + flags]).toBeUndefined()
            }
        }
    })

    it('beginnt jeden Befehl mit dem gleichen Fetch (T0, T1)', () => {
        for (const key of Object.keys(MICROCODE)) {
            const { 0: t0, 1: t1 } = MICROCODE[key]

            expect([sorted(t0), sorted(t1)]).toStrictEqual(FETCH.map(sorted))
        }
    })

    it('nutzt höchstens die Schritte T0 bis T4', () => {
        for (const key of Object.keys(MICROCODE)) {
            const last = Math.max(...Object.keys(MICROCODE[key]).map(Number))

            expect(last).toBeLessThan(5)
        }
    })

    it('hängt nur bei JC und JZ von den Flags ab', () => {
        for (const opcode of opcodes.filter((code) => !['0111', '1000'].includes(code))) {
            const reference = MICROCODE[opcode + '00']
            for (const flags of FLAGS) {
                expect(MICROCODE[opcode + flags]).toStrictEqual(reference)
            }
        }
    })
})

describe('MICROCODE: Befehle', () => {
    // Schritte ab T2 (T0 und T1 sind für alle gleich)
    const instructions = {
        '0000': { name: 'NOP', steps: {} },
        '0001': { name: 'LDA', steps: { 2: ['io', 'mi'], 3: ['ro', 'ai'] } },
        '0010': { name: 'ADD', steps: { 2: ['io', 'mi'], 3: ['ro', 'bi'], 4: ['so', 'ai', 'fi'] } },
        '0011': { name: 'SUB', steps: { 2: ['io', 'mi'], 3: ['ro', 'bi'], 4: ['so', 'ai', 'su', 'fi'] } },
        '0100': { name: 'STA', steps: { 2: ['io', 'mi'], 3: ['ao', 'ri'] } },
        '0101': { name: 'LDI', steps: { 2: ['io', 'ai'] } },
        '0110': { name: 'JMP', steps: { 2: ['io', 'jmp'] } },
        1110: { name: 'OUT', steps: { 2: ['ao', 'oi'] } },
        1111: { name: 'HLT', steps: { 2: ['hlt'] } }
    }

    for (const [opcode, { name, steps }] of Object.entries(instructions)) {
        it(`${name} (${opcode}) führt in T2 bis T4 die richtigen Schritte aus`, () => {
            for (let t = 2; t <= 4; t++) {
                expect(sorted(MICROCODE[opcode + '00'][t])).toStrictEqual(sorted(steps[t]))
            }
        })
    }

    it('JC springt nur, wenn das Carry-Flag gesetzt ist', () => {
        const jump = sorted(['io', 'jmp'])

        expect(MICROCODE['011100'][2]).toBeUndefined() // C=0 Z=0
        expect(MICROCODE['011101'][2]).toBeUndefined() // C=0 Z=1
        expect(sorted(MICROCODE['011110'][2])).toStrictEqual(jump) // C=1 Z=0
        expect(sorted(MICROCODE['011111'][2])).toStrictEqual(jump) // C=1 Z=1
    })

    it('JZ springt nur, wenn das Zero-Flag gesetzt ist', () => {
        const jump = sorted(['io', 'jmp'])

        expect(MICROCODE['100000'][2]).toBeUndefined() // C=0 Z=0
        expect(sorted(MICROCODE['100001'][2])).toStrictEqual(jump) // C=0 Z=1
        expect(MICROCODE['100010'][2]).toBeUndefined() // C=1 Z=0
        expect(sorted(MICROCODE['100011'][2])).toStrictEqual(jump) // C=1 Z=1
    })
})

describe('MICROCODE und Reducer', () => {
    // 'hlt' wird nicht an den Reducer gegeben: Bei HLT bleibt der Takt stehen (siehe useClock),
    // deshalb kommt der Pin dort nie an.
    const pins = [...new Set(Object.values(MICROCODE).flatMap((steps) => Object.values(steps).flat()))].filter(
        (pin) => pin !== 'hlt'
    )

    it('kennt alle Steuerleitungen, die im Microcode vorkommen', () => {
        expect(pins.length).toBeGreaterThan(10)

        for (const pin of pins) {
            expect(() => reducer(initialState, { type: 'process', activePins: [pin] })).not.toThrow()
        }
    })
})
