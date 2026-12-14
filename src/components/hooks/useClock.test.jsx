import { describe, it, expect, vi, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import useClock from './useClock'

describe('useClock', () => {
    afterEach(() => {
        vi.useRealTimers()
    })

    it('switches Run off when HLT is reached and does not restart by itself', () => {
        vi.useFakeTimers()
        const { result, rerender } = renderHook(({ hlt }) => useClock({ hlt }), {
            initialProps: { hlt: false }
        })

        act(() => {
            result.current.toggleRunning()
        })
        expect(result.current.isRunning).toBe(true)

        // the first half tick raises the clock
        act(() => {
            vi.advanceTimersByTime(50)
        })
        expect(result.current.clock).toBe(true)

        // HLT: the clock stops and the Run button goes off
        rerender({ hlt: true })
        expect(result.current.isRunning).toBe(false)
        expect(result.current.clock).toBe(false)

        // e.g. after a reset: HLT is gone, but Run has to be pressed again
        rerender({ hlt: false })
        expect(result.current.isRunning).toBe(false)

        // and the timer is really stopped: another half tick changes nothing
        const before = result.current.clock
        act(() => {
            vi.advanceTimersByTime(50)
        })
        expect(result.current.clock).toBe(before)
    })

    it('keeps running without HLT', () => {
        vi.useFakeTimers()
        const { result } = renderHook(() => useClock({ hlt: false }))

        act(() => {
            result.current.toggleRunning()
        })
        act(() => {
            vi.advanceTimersByTime(100)
        })

        expect(result.current.isRunning).toBe(true)
    })
})
