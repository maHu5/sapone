import { describe, it, expect } from 'vitest'
import { renderHook, act } from '@testing-library/react'

import useControls from './useControls'
import useRegisterManager from './useRegisterManager'
import useControlUnit from './useControlUnit'
import { boolArrayToInt, intToBoolArray } from './helper'

// Verschaltet die Hooks wie in App.jsx. Der Takt wird von außen vorgegeben.
function useComputer({ clock }) {
    const cntl = useControls()
    const { state, changeRam } = useRegisterManager({
        clock,
        su: cntl.controlFlags['su'],
        tscEnabled: !cntl.cue,
        getActiveControlFlags: cntl.getActiveControlFlags,
        rst: cntl.rst
    })
    useControlUnit({
        tscEnabled: !cntl.cue,
        IR: state['IR'].pins,
        TSC: state['TSC'].pins,
        FR: state['FR'].pins,
        setControlFlags: cntl.setControlFlags,
        rst: cntl.rst
    })
    return { cntl, state, changeRam }
}

// Lädt ein Programm (Bytes als Zahlen), aktiviert das Steuerwerk und macht einen Reset.
function startComputer(program) {
    const hook = renderHook(useComputer, { initialProps: { clock: false } })

    const ram = Array.from({ length: 16 }, (_, i) => intToBoolArray(program[i] ?? 0))
    act(() => hook.result.current.changeRam(ram))
    act(() => hook.result.current.cntl.setCue(false))
    act(() => hook.result.current.cntl.setRst(true))
    act(() => hook.result.current.cntl.setRst(false))

    // Ein Takt = steigende + fallende Flanke
    const tick = () => {
        act(() => hook.rerender({ clock: true }))
        act(() => hook.rerender({ clock: false }))
    }
    return { ...hook, tick }
}

const reg = (computer, name) => boolArrayToInt(computer.result.current.state[name].pins)

// Taktet, bis HLT erreicht ist (die Obergrenze schützt vor einer Endlosschleife)
const runUntilHalt = (computer, maxTicks = 200) => {
    for (let i = 0; i < maxTicks && !computer.result.current.cntl.controlFlags.hlt; i++) {
        computer.tick()
    }
}

describe('Computer (Hooks zusammen)', () => {
    it('zählt mit SUB und JZ bis 0 und hält dann mit HLT an', () => {
        const computer = startComputer([
            0b0101_0011, // 0: LDI #3
            0b0011_1111, // 1: SUB $F
            0b1000_0100, // 2: JZ  $4
            0b0110_0001, // 3: JMP $1
            0b1111_0000, // 4: HLT
            ...Array(10).fill(0),
            0b0000_0001 //  15: Datenwert 1
        ])

        // Schutz gegen Endlosschleife: 3 Durchläufe * 4 Befehle * 5 Takte reichen locker
        for (let i = 0; i < 100 && !computer.result.current.cntl.controlFlags.hlt; i++) {
            computer.tick()
        }

        expect(computer.result.current.cntl.controlFlags.hlt).toBe(true)
        expect(reg(computer, 'REGA')).toBe(0)
        expect(computer.result.current.state['FR'].pins).toStrictEqual([true, true]) // [carry, zero]: 1 - 1 = 0, kein Borrow -> Carry gesetzt
    })

    it('setzt Carry und Zero nach ADD, wenn das Ergebnis überläuft (255 + 1 = 0)', () => {
        const computer = startComputer([
            0b0001_1110, // 0: LDA $E
            0b0010_1111, // 1: ADD $F
            0b1111_0000, // 2: HLT
            ...Array(11).fill(0),
            0b1111_1111, // 14: Datenwert 255
            0b0000_0001 //  15: Datenwert 1
        ])

        for (let i = 0; i < 100 && !computer.result.current.cntl.controlFlags.hlt; i++) {
            computer.tick()
        }

        expect(reg(computer, 'REGA')).toBe(0)
        expect(computer.result.current.state['FR'].pins).toStrictEqual([true, true]) // [carry, zero]
    })

    it('behandelt einen unbekannten Opcode wie NOP statt abzustürzen', () => {
        const computer = startComputer([0b1001_0000]) // 1001 hat keinen Microcode

        expect(() => {
            for (let i = 0; i < 10; i++) computer.tick()
        }).not.toThrow()

        // Die Maschine läuft weiter (wie NOP): nach 2 Befehlen steht der PC auf 2
        expect(reg(computer, 'PC')).toBe(2)
    })

    it('speichert mit STA, liest mit LDA zurück und gibt mit OUT aus', () => {
        const computer = startComputer([
            0b0101_0101, // 0: LDI #5
            0b0100_1111, // 1: STA $F  (A -> RAM[15])
            0b0101_0000, // 2: LDI #0  (A überschreiben)
            0b0001_1111, // 3: LDA $F  (RAM[15] -> A)
            0b1110_0000, // 4: OUT
            0b1111_0000 //  5: HLT
        ])

        runUntilHalt(computer)

        expect(computer.result.current.cntl.controlFlags.hlt).toBe(true)
        expect(reg(computer, 'REGA')).toBe(5)
        expect(reg(computer, 'IO')).toBe(5)
        expect(boolArrayToInt(computer.result.current.state['MEMORY'].pins[15])).toBe(5)
    })

    it('springt mit JC, wenn ein Überlauf das Carry-Flag setzt', () => {
        const computer = startComputer([
            0b0001_1110, // 0: LDA $E  (255)
            0b0010_1111, // 1: ADD $F  (+1 -> 0, Carry und Zero gesetzt)
            0b0111_0101, // 2: JC  $5
            0b0101_0001, // 3: LDI #1  (wird übersprungen)
            0b1111_0000, // 4: HLT     (wird übersprungen)
            0b0101_0111, // 5: LDI #7
            0b1111_0000, // 6: HLT
            ...Array(7).fill(0),
            0b1111_1111, // 14: Datenwert 255
            0b0000_0001 //  15: Datenwert 1
        ])

        runUntilHalt(computer)

        expect(reg(computer, 'REGA')).toBe(7)
    })

    it('springt mit JC nicht, wenn kein Überlauf entsteht', () => {
        const computer = startComputer([
            0b0001_1110, // 0: LDA $E  (1)
            0b0010_1111, // 1: ADD $F  (+1 -> 2, kein Carry)
            0b0111_0101, // 2: JC  $5
            0b0101_0001, // 3: LDI #1  (wird ausgeführt)
            0b1111_0000, // 4: HLT
            0b0101_0111, // 5: LDI #7  (wird nicht erreicht)
            0b1111_0000, // 6: HLT
            ...Array(7).fill(0),
            0b0000_0001, // 14: Datenwert 1
            0b0000_0001 //  15: Datenwert 1
        ])

        runUntilHalt(computer)

        expect(reg(computer, 'REGA')).toBe(1)
    })

    it('reagiert bei Carry ohne Zero nur auf JC, nicht auf JZ (200 + 100 = 44)', () => {
        const computer = startComputer([
            0b0001_1110, // 0: LDA $E  (200)
            0b0010_1111, // 1: ADD $F  (+100 -> 44, Carry=1 Zero=0)
            0b1000_0110, // 2: JZ  $6  (darf nicht springen)
            0b0111_0101, // 3: JC  $5  (springt)
            0b1111_0000, // 4: HLT     (wird übersprungen)
            0b0101_1001, // 5: LDI #9
            0b1111_0000, // 6: HLT
            ...Array(7).fill(0),
            200, //         14: Datenwert 200
            100 //          15: Datenwert 100
        ])

        runUntilHalt(computer)

        expect(reg(computer, 'REGA')).toBe(9)
    })

    it('reagiert bei Zero ohne Carry nur auf JZ, nicht auf JC (0 + 0 = 0)', () => {
        const computer = startComputer([
            0b0001_1110, // 0: LDA $E  (0)
            0b0010_1111, // 1: ADD $F  (+0 -> 0, Carry=0 Zero=1)
            0b0111_0110, // 2: JC  $6  (darf nicht springen)
            0b1000_0101, // 3: JZ  $5  (springt)
            0b1111_0000, // 4: HLT     (wird übersprungen)
            0b0101_1001, // 5: LDI #9
            0b1111_0000, // 6: HLT
            ...Array(7).fill(0),
            0, //           14: Datenwert 0
            0 //            15: Datenwert 0
        ])

        runUntilHalt(computer)

        expect(reg(computer, 'REGA')).toBe(9)
    })
})
