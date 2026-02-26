// Utilitário para exportação CSV - apenas no cliente
// Esta função só deve ser chamada no lado do cliente
export const exportToCSV = (
  data: any[], 
  filename: string,
  options?: {
    title?: string
    dateRange?: string
  }
) => {
  // Verificar se está no cliente
  if (typeof window === 'undefined') {
    throw new Error('Exportação CSV disponível apenas no navegador')
  }

  try {
    if (!data || data.length === 0) {
      throw new Error('Nenhum dado para exportar')
    }

    // Obter cabeçalhos
    const headers = Object.keys(data[0])
    
    // Criar linha de cabeçalho
    const headerRow = headers.map(header => {
      // Escapar vírgulas e aspas no cabeçalho
      const escaped = String(header).replace(/"/g, '""')
      return `"${escaped}"`
    }).join(',')
    
    // Criar linhas de dados
    const dataRows = data.map(row => {
      return headers.map(header => {
        const value = row[header]
        if (value === null || value === undefined || value === '') {
          return '""'
        }
        // Converter para string e escapar vírgulas e aspas
        const stringValue = String(value).replace(/"/g, '""')
        // Se contém vírgula, quebra de linha ou aspas, envolver em aspas
        if (stringValue.includes(',') || stringValue.includes('\n') || stringValue.includes('"')) {
          return `"${stringValue}"`
        }
        return stringValue
      }).join(',')
    })
    
    // Combinar tudo
    const csvContent = [headerRow, ...dataRows].join('\n')
    
    // Adicionar BOM para UTF-8 (para Excel reconhecer acentos corretamente)
    const BOM = '\uFEFF'
    const csvWithBOM = BOM + csvContent
    
    // Criar blob e fazer download
    const blob = new Blob([csvWithBOM], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  } catch (error: any) {
    console.error('Erro ao exportar para CSV:', error)
    throw error
  }
}

