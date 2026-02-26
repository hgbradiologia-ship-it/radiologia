'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Search, X } from 'lucide-react'

interface SelectOption {
  value: string
  label: string
}

interface SelectSearchableProps {
  value: string
  onChange: (value: string) => void
  options: SelectOption[]
  placeholder?: string
  disabled?: boolean
  required?: boolean
  className?: string
  label?: string
  error?: string
  onSearch?: (searchTerm: string) => void | Promise<void>
  loading?: boolean
  showPagination?: boolean
  pagination?: {
    current_page: number
    last_page: number
    total: number
    from: number
    to: number
  }
  onPageChange?: (page: number) => void
}

export default function SelectSearchable({
  value,
  onChange,
  options,
  placeholder = 'Selecione...',
  disabled = false,
  required = false,
  className = '',
  label,
  error,
  onSearch,
  loading = false,
  showPagination = false,
  pagination,
  onPageChange,
}: SelectSearchableProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [searchTimeout, setSearchTimeout] = useState<NodeJS.Timeout | null>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const selectedOption = options.find((opt) => opt.value === value)

  // Se houver busca remota (onSearch), usar todas as opções. Caso contrário, filtrar localmente
  const filteredOptions = onSearch 
    ? options 
    : options.filter((option) =>
        option.label.toLowerCase().includes(searchTerm.toLowerCase())
      )

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        // Não limpar searchTerm se houver busca remota (mantém o estado)
        if (!onSearch) {
          setSearchTerm('')
        }
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      // Focar no input quando abrir
      setTimeout(() => {
        inputRef.current?.focus()
      }, 100)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Limpar timeout ao desmontar
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout)
      }
    }
  }, [])

  const handleSelect = (optionValue: string) => {
    onChange(optionValue)
    // Pequeno delay para evitar quebra visual
    setTimeout(() => {
      setIsOpen(false)
      setSearchTerm('')
    }, 100)
  }

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    onChange('')
    setSearchTerm('')
    // Manter dropdown fechado após limpar
    setIsOpen(false)
  }

  return (
    <div className={`w-full ${className}`}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <div className="relative w-full" ref={wrapperRef}>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault()
            e.stopPropagation()
            if (!disabled) {
              setIsOpen(!isOpen)
            }
          }}
          disabled={disabled}
          className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 border rounded-lg bg-white text-sm text-gray-900 font-medium transition-all duration-200 focus:ring-2 focus:ring-green-500/50 focus:border-green-500 outline-none hover:border-gray-400 hover:bg-gray-50 disabled:bg-gray-100 disabled:cursor-not-allowed disabled:text-gray-500 disabled:border-gray-200 ${
            error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/50' : 'border-gray-300'
          } ${isOpen ? 'ring-2 ring-green-500/50 border-green-500' : ''}`}
        >
          <span className={`flex-1 text-left truncate ${selectedOption ? 'text-gray-900' : 'text-gray-500'}`} title={selectedOption ? selectedOption.label : placeholder}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          <div className="flex items-center gap-2 flex-shrink-0">
            {value && !disabled && (
              <div
                onClick={handleClear}
                onMouseDown={(e) => e.preventDefault()}
                className="p-1 hover:bg-gray-200 rounded transition-colors cursor-pointer"
                title="Limpar seleção"
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleClear(e as any)
                  }
                }}
              >
                <X className="w-4 h-4 text-gray-500" />
              </div>
            )}
            <ChevronDown
              className={`w-4 h-4 text-gray-500 transition-transform ${isOpen ? 'transform rotate-180' : ''}`}
            />
          </div>
        </button>

        {isOpen && (
          <div className="absolute z-50 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-hidden">
            <div className="p-2 border-b border-gray-200">
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <div className="relative">
                  <input
                    ref={inputRef}
                    type="text"
                    value={searchTerm}
                    onChange={(e) => {
                      const term = e.target.value
                      setSearchTerm(term)
                      
                      // Se houver busca remota, chamar após delay
                      if (onSearch) {
                        // Limpar timeout anterior
                        if (searchTimeout) {
                          clearTimeout(searchTimeout)
                        }
                        
                        // Novo timeout para busca (debounce)
                        const timeout = setTimeout(() => {
                          onSearch(term)
                        }, 300)
                        
                        setSearchTimeout(timeout)
                      }
                    }}
                    placeholder="Buscar..."
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-green-500/50 focus:border-green-500 outline-none"
                    onClick={(e) => e.stopPropagation()}
                  />
                  {loading && (
                    <div className="absolute right-2 top-1/2 transform -translate-y-1/2">
                      <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="overflow-y-auto max-h-48">
              {loading && filteredOptions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-gray-500 text-center">
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-green-500 border-t-transparent rounded-full animate-spin"></div>
                    Carregando...
                  </div>
                </div>
              ) : filteredOptions.length === 0 ? (
                <div className="px-4 py-3 text-sm text-gray-500 text-center">
                  Nenhuma opção encontrada
                </div>
              ) : (
                <>
                  {filteredOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        handleSelect(option.value)
                      }}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                      }}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-green-50 transition-colors ${
                        value === option.value ? 'bg-green-100 text-green-900 font-medium' : 'text-gray-900'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                  
                  {/* Paginação no dropdown */}
                  {showPagination && pagination && onPageChange && pagination.last_page > 1 && (
                    <div className="border-t border-gray-200 p-2 bg-gray-50">
                      <div className="flex items-center justify-between text-xs text-gray-600 mb-2">
                        <span>
                          Mostrando {pagination.from} a {pagination.to} de {pagination.total}
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            if (pagination.current_page > 1) {
                              onPageChange(pagination.current_page - 1)
                            }
                          }}
                          disabled={pagination.current_page === 1}
                          className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Anterior
                        </button>
                        <span className="text-xs text-gray-600">
                          Página {pagination.current_page} de {pagination.last_page}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            if (pagination.current_page < pagination.last_page) {
                              onPageChange(pagination.current_page + 1)
                            }
                          }}
                          disabled={pagination.current_page === pagination.last_page}
                          className="px-2 py-1 text-xs border border-gray-300 rounded hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Próxima
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
      {error && (
        <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
          <span>⚠</span>
          {error}
        </p>
      )}
    </div>
  )
}

