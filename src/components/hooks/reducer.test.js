import { describe, it, expect } from 'vitest'
import { reducer, initialState } from './useRegisterManager'

describe('reducer', () => {
    it('does not change the activePins of the action', () => {
        // deliberately not in processing order (the reducer sorts them to ce, co, ri)
        const activePins = ['ri', 'ce', 'co']

        reducer(initialState, { type: 'process', activePins })

        expect(activePins).toStrictEqual(['ri', 'ce', 'co'])
    })
})
