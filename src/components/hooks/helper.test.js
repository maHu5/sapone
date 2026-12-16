import { describe, it, expect } from 'vitest'
import { boolArrayToInt, intToBoolArray, parseBinaryString, alu, getBinary } from './helper'

const F = false
const T = true

describe('intToBoolArray', () => {
    it('wandelt eine Zahl in 8 Bits um, höchstes Bit zuerst', () => {
        expect(intToBoolArray(5)).toStrictEqual([F, F, F, F, F, T, F, T])
        expect(intToBoolArray(0)).toStrictEqual(Array(8).fill(F))
        expect(intToBoolArray(255)).toStrictEqual(Array(8).fill(T))
    })

    it('schneidet Werte über 8 Bit ab (Überlauf)', () => {
        expect(intToBoolArray(256)).toStrictEqual(Array(8).fill(F))
        expect(intToBoolArray(257)).toStrictEqual([F, F, F, F, F, F, F, T])
    })

    it('behandelt negative Zahlen ohne signed wie das Zweierkomplement', () => {
        expect(intToBoolArray(-1)).toStrictEqual(Array(8).fill(T))
        expect(intToBoolArray(-2)).toStrictEqual([T, T, T, T, T, T, T, F])
    })

    it('unterstützt eine andere Bitbreite', () => {
        expect(intToBoolArray(5, 4)).toStrictEqual([F, T, F, T])
        expect(intToBoolArray(5, 4)).toHaveLength(4)
        expect(intToBoolArray(1, 3)).toStrictEqual([F, F, T])
    })

    it('stellt mit signed negative Zahlen als Zweierkomplement dar', () => {
        expect(intToBoolArray(-1, 8, true)).toStrictEqual(Array(8).fill(T))
        expect(intToBoolArray(-128, 8, true)).toStrictEqual([T, F, F, F, F, F, F, F])
        expect(intToBoolArray(127, 8, true)).toStrictEqual([F, T, T, T, T, T, T, T])
        expect(intToBoolArray(-3, 4, true)).toStrictEqual([T, T, F, T])
    })
})

describe('boolArrayToInt', () => {
    it('liest die Bits als Zahl ohne Vorzeichen', () => {
        expect(boolArrayToInt(Array(8).fill(F))).toBe(0)
        expect(boolArrayToInt([F, F, F, F, F, F, F, T])).toBe(1)
        expect(boolArrayToInt([T, F, F, F, F, F, F, F])).toBe(128)
        expect(boolArrayToInt(Array(8).fill(T))).toBe(255)
    })

    it('liest die Bits mit signed als Zweierkomplement', () => {
        expect(boolArrayToInt(Array(8).fill(T), true)).toBe(-1)
        expect(boolArrayToInt([T, F, F, F, F, F, F, F], true)).toBe(-128)
        expect(boolArrayToInt([F, T, T, T, T, T, T, T], true)).toBe(127)
        expect(boolArrayToInt([T, F, F, F], true)).toBe(-8)
    })

    it('verändert das übergebene Array nicht', () => {
        const bits = [T, F, T, F, F, F, F, F]
        boolArrayToInt(bits, true)

        expect(bits).toStrictEqual([T, F, T, F, F, F, F, F])
    })

    it('ist die Umkehrung von intToBoolArray (0..255)', () => {
        const wrong = []
        for (let n = 0; n <= 255; n++) {
            if (boolArrayToInt(intToBoolArray(n)) !== n) wrong.push(n)
        }

        expect(wrong).toStrictEqual([])
    })

    it('ist die Umkehrung von intToBoolArray mit signed (-128..127)', () => {
        const wrong = []
        for (let n = -128; n <= 127; n++) {
            if (boolArrayToInt(intToBoolArray(n, 8, true), true) !== n) wrong.push(n)
        }

        expect(wrong).toStrictEqual([])
    })
})

describe('parseBinaryString', () => {
    it('liest einen Binärstring als Zahl', () => {
        expect(parseBinaryString('00000101')).toBe(5)
        expect(parseBinaryString('11111111')).toBe(255)
    })

    it('ignoriert Leerzeichen und andere Zeichen', () => {
        expect(parseBinaryString('1111 0000')).toBe(240)
        expect(parseBinaryString('0b0000_0101')).toBe(5)
    })

    it('füllt zu kurze Eingaben links mit Nullen auf und nimmt bei langen die letzten 8 Bit', () => {
        expect(parseBinaryString('101')).toBe(5)
        expect(parseBinaryString('100000001')).toBe(1)
    })

    it('liest mit signed das Zweierkomplement', () => {
        expect(parseBinaryString('11111111', true)).toBe(-1)
        expect(parseBinaryString('10000000', true)).toBe(-128)
        expect(parseBinaryString('01111111', true)).toBe(127)
    })
})

describe('alu', () => {
    const bits = (n) => intToBoolArray(n)
    const run = (a, b, op) => {
        const { result, carry } = alu(bits(a), bits(b), op)
        return { result: boolArrayToInt(result), carry }
    }

    it('addiert ohne Überlauf', () => {
        expect(run(1, 1, 'add')).toStrictEqual({ result: 2, carry: false })
        expect(run(0, 0, 'add')).toStrictEqual({ result: 0, carry: false })
        expect(run(255, 0, 'add')).toStrictEqual({ result: 255, carry: false })
    })

    it('setzt Carry und behält 8 Bit, wenn die Summe überläuft', () => {
        expect(run(200, 100, 'add')).toStrictEqual({ result: 44, carry: true })
        expect(run(255, 1, 'add')).toStrictEqual({ result: 0, carry: true })
    })

    it('subtrahiert, Carry bedeutet "kein Borrow" (a >= b)', () => {
        expect(run(10, 5, 'sub')).toStrictEqual({ result: 5, carry: true })
        expect(run(5, 5, 'sub')).toStrictEqual({ result: 0, carry: true })
        expect(run(0, 0, 'sub')).toStrictEqual({ result: 0, carry: true })
    })

    it('löscht Carry bei einem Borrow und rechnet im Zweierkomplement weiter', () => {
        expect(run(5, 10, 'sub')).toStrictEqual({ result: 251, carry: false })
        expect(run(0, 1, 'sub')).toStrictEqual({ result: 255, carry: false })
    })

    it('liefert das Ergebnis als 8 Bits', () => {
        const { result } = alu(bits(3), bits(4), 'add')

        expect(result).toStrictEqual(intToBoolArray(7))
    })
})

describe('getBinary', () => {
    it('wandelt Bits in einen String aus 0 und 1', () => {
        expect(getBinary([T, F, T])).toBe('101')
        expect(getBinary([F, F])).toBe('00')
        expect(getBinary([])).toBe('')
    })
})
