# Guia de Configuração Mobile - PWA

## ✅ Funcionalidades Implementadas

### 1. PWA (Progressive Web App)
- ✅ Manifest.json configurado
- ✅ Service Worker para funcionalidade offline
- ✅ Ícones PWA (precisa criar os arquivos de ícone)
- ✅ Suporte a instalação no dispositivo

### 2. Navegação Mobile
- ✅ Bottom Navigation Bar (barra de navegação inferior)
- ✅ Menu hambúrguer para opções adicionais
- ✅ Navegação otimizada para touch

### 3. Otimizações Mobile
- ✅ Prevenção de zoom em inputs
- ✅ Botões com tamanho mínimo para toque (44px)
- ✅ Safe area para iPhone (notch)
- ✅ Padding inferior para bottom navigation

## 📱 Funcionalidades do Portal Mobile

### Páginas Disponíveis:
1. **Home** (`/`) - Página inicial
2. **Agendar Consulta** (`/agendar`) - Agendamento online
3. **Ver Resultados** (`/ver-resultados-exames`) - Consultar resultados de exames
4. **Reimprimir Comprovativo** (`/reimprimir-comprovativo`) - Reimprimir comprovativos
5. **Consulta Online** (`/consulta-online`) - Consultas por videoconferência
6. **Sobre** (`/sobre`) - Informações sobre o hospital
7. **Serviços** (`/servicos`) - Serviços oferecidos
8. **Galeria** (`/galeria`) - Galeria de fotos
9. **Contato** (`/contato`) - Informações de contato

## 🚀 Como Usar

### Para Usuários:
1. Acesse o portal no navegador mobile
2. O sistema detectará automaticamente e mostrará a navegação mobile
3. Para instalar como app:
   - **Android**: Menu do navegador → "Adicionar à tela inicial"
   - **iOS**: Compartilhar → "Adicionar à Tela de Início"
   - Ou aguarde o prompt de instalação automático

### Para Desenvolvedores:

#### Criar Ícones PWA:
Você precisa criar os seguintes arquivos na pasta `public/`:
- `icon-192x192.png` (192x192 pixels)
- `icon-512x512.png` (512x512 pixels)

Pode usar ferramentas online como:
- https://realfavicongenerator.net/
- https://www.pwabuilder.com/imageGenerator

#### Testar PWA:
1. Execute o projeto: `npm run dev`
2. Acesse no navegador mobile ou use DevTools (F12 → Toggle device toolbar)
3. Verifique o Service Worker em: DevTools → Application → Service Workers
4. Teste a instalação: DevTools → Application → Manifest

## 📝 Próximos Passos (Opcional)

### Melhorias Futuras:
- [ ] Adicionar notificações push
- [ ] Melhorar cache offline
- [ ] Adicionar sincronização em background
- [ ] Otimizar imagens para mobile
- [ ] Adicionar gestos de navegação (swipe)

### Páginas que Precisam de Otimização Mobile:
- [ ] Página de agendamento (melhorar formulário)
- [ ] Página de resultados (melhorar visualização)
- [ ] Página de comprovativo (melhorar layout)

## 🔧 Configuração Técnica

### Service Worker
O Service Worker está em `public/sw.js` e:
- Cacheia páginas principais
- Funciona offline
- Atualiza automaticamente

### Manifest
O manifest está em `public/manifest.json` e define:
- Nome do app
- Ícones
- Cores do tema
- Modo de exibição (standalone)
- Atalhos rápidos

### Navegação Mobile
Componente em `src/components/mobile/MobileNavigation.tsx`:
- Aparece apenas em telas < 768px
- Não aparece em páginas de gestão
- Inclui menu hambúrguer para mais opções

## 📱 Compatibilidade

- ✅ Android (Chrome, Firefox, Samsung Internet)
- ✅ iOS (Safari 11.3+)
- ✅ Desktop (Chrome, Edge, Firefox)

## 🐛 Troubleshooting

### Service Worker não registra:
- Verifique se está usando HTTPS (ou localhost)
- Verifique o console do navegador para erros

### Ícones não aparecem:
- Certifique-se de que os arquivos estão em `public/`
- Verifique os caminhos no manifest.json

### Navegação não aparece:
- Verifique se a largura da tela é < 768px
- Verifique se não está em página de gestão

