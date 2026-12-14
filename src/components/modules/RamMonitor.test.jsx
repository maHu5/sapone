import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/react'
import RamMonitor from './RamMonitor'

const props = {
    ram: Array.from({ length: 16 }, () => Array(8).fill(false)),
    onSave: vi.fn(),
    onCancel: vi.fn()
}

describe('RamMonitor', () => {
    it('shows the memory only when the editor is opened', () => {
        const { container, rerender } = render(<RamMonitor {...props} opened={false} />)
        expect(container.querySelector('.memory-container')).toBeNull()

        rerender(<RamMonitor {...props} opened={true} />)
        expect(container.querySelector('.memory-container')).not.toBeNull()
    })
})
