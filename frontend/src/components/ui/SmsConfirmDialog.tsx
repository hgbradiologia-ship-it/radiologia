'use client'

import { MessageSquare, X } from 'lucide-react'

interface SmsConfirmDialogProps {
  isOpen: boolean
  onClose: () => void
  onConfirm: (enviarSms: boolean) => void
  title: string
  message: string
  pacienteNome?: string
  pacienteTelefone?: string
}

export default function SmsConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  pacienteNome,
  pacienteTelefone,
}: SmsConfirmDialogProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/70 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
        <div className="flex items-start gap-4">
          <div className="p-2 bg-blue-100 rounded-lg">
            <MessageSquare className="w-6 h-6 text-blue-600" />
          </div>
          <div className="flex-1">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
            <p className="text-sm text-gray-600 mb-4">{message}</p>
            
            {pacienteTelefone && (
              <div className="mb-4 p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-500 mb-1">Paciente: {pacienteNome || 'Não informado'}</p>
                <p className="text-xs text-gray-500">Telefone: {pacienteTelefone}</p>
              </div>
            )}
            
            {!pacienteTelefone && (
              <div className="mb-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                <p className="text-xs text-yellow-800">
                  ⚠️ O paciente não possui telefone cadastrado. SMS não será enviado.
                </p>
              </div>
            )}

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => {
                  onConfirm(false)
                  onClose()
                }}
                className="flex-1 px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Não enviar SMS
              </button>
              <button
                onClick={() => {
                  onConfirm(true)
                  onClose()
                }}
                disabled={!pacienteTelefone}
                className="flex-1 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Enviar SMS
              </button>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>
    </div>
  )
}

