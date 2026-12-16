import React from 'react'

import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import App from './App'

describe('App', () => {
    it('renders headline', () => {
        render(<App />)

        expect(screen.getByText('SAP One Computer')).toBeInTheDocument()
        expect(screen.getByRole('main')).toBeInTheDocument()
    })

    it('shows the build info', () => {
        render(<App />)

        expect(screen.getByText(/^v\d+\.\d+\.\d+/)).toBeInTheDocument()
    })
})
