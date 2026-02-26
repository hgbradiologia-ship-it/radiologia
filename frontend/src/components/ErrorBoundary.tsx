'use client'

import React from 'react'

interface State {
  hasError: boolean
  error?: Error
}

export default class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 p-6 text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Algo correu mal</h1>
          <p className="text-gray-600 mb-4 text-sm max-w-md">
            Ocorreu um erro ao carregar a página. Tenta recarregar. Se o problema continuar, limpa a cache do browser.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-[#013B01] text-white rounded-lg hover:bg-[#025202] transition font-medium"
          >
            Recarregar página
          </button>
        </div>
      )
    }
    return this.props.children
  }
}
