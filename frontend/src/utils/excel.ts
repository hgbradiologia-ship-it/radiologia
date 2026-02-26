// Utilitário para exportação Excel - apenas no cliente
// Esta função só deve ser chamada no lado do cliente
export const exportToExcel = async (
  data: any[], 
  filename: string, 
  sheetName: string = 'Dados',
  options?: {
    title?: string
    dateRange?: string
  }
) => {
  // Verificar se está no cliente
  if (typeof window === 'undefined') {
    throw new Error('Exportação Excel disponível apenas no navegador')
  }

  try {
    // Carregar xlsx via CDN se não estiver disponível
    if (!(window as any).XLSX) {
      await loadXLSXFromCDN()
    }
    
    const XLSX = (window as any).XLSX
    
    if (!XLSX) {
      throw new Error('Biblioteca xlsx não pôde ser carregada')
    }
    
    // Criar workbook
    const wb = XLSX.utils.book_new()
    
    // Preparar dados com cabeçalho formatado
    const headers = data.length > 0 ? Object.keys(data[0]) : []
    
    // Criar worksheet a partir dos dados
    const ws = XLSX.utils.json_to_sheet(data, { header: headers })
    
    // Calcular largura das colunas automaticamente
    const colWidths = headers.map((header) => {
      const headerLength = header.length
      const maxDataLength = data.length > 0 ? Math.max(
        ...data.map(row => {
          const value = row[header]
          return value ? String(value).length : 0
        })
      ) : 0
      // Largura mínima de 12, máxima de 50
      return { wch: Math.min(Math.max(headerLength, maxDataLength, 12) + 2, 50) }
    })
    ws['!cols'] = colWidths
    
    // Ajustar altura da linha do cabeçalho
    if (!ws['!rows']) ws['!rows'] = []
    ws['!rows'][0] = { hpt: 25 } // Altura maior para o cabeçalho
    
    // Congelar primeira linha (cabeçalho) - funciona mesmo sem estilos
    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1')
    ws['!freeze'] = { xSplit: 0, ySplit: 1, topLeftCell: 'A2', activePane: 'bottomLeft', state: 'frozen' }
    
    // Adicionar filtros automáticos no cabeçalho
    ws['!autofilter'] = { ref: XLSX.utils.encode_range(range) }
    
    // Adicionar worksheet ao workbook
    XLSX.utils.book_append_sheet(wb, ws, sheetName)
    
    // Salvar arquivo
    XLSX.writeFile(wb, filename)
  } catch (error: any) {
    console.error('Erro ao exportar para Excel:', error)
    throw error
  }
}

// Função para carregar xlsx via CDN
const loadXLSXFromCDN = (): Promise<void> => {
  return new Promise((resolve, reject) => {
    // Verificar se já está carregado
    if ((window as any).XLSX) {
      resolve()
      return
    }

    // Verificar se o script já está sendo carregado
    if (document.querySelector('script[src*="xlsx"]')) {
      const checkInterval = setInterval(() => {
        if ((window as any).XLSX) {
          clearInterval(checkInterval)
          resolve()
        }
      }, 100)
      setTimeout(() => {
        clearInterval(checkInterval)
        reject(new Error('Timeout ao carregar xlsx'))
      }, 10000)
      return
    }

    // Carregar via CDN
    const script = document.createElement('script')
    script.src = 'https://cdn.sheetjs.com/xlsx-0.20.1/package/dist/xlsx.full.min.js'
    script.async = true
    script.onload = () => {
      if ((window as any).XLSX) {
        resolve()
      } else {
        reject(new Error('xlsx não foi carregado corretamente'))
      }
    }
    script.onerror = () => {
      reject(new Error('Erro ao carregar biblioteca xlsx do CDN'))
    }
    document.head.appendChild(script)
  })
}

