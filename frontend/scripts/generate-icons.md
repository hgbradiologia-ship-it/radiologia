# Como Gerar Ícones PWA

## Opção 1: Usando Ferramenta Online (Recomendado)

1. Acesse: https://realfavicongenerator.net/
2. Faça upload de uma imagem (mínimo 512x512px)
3. Configure:
   - Android Chrome: 192x192 e 512x512
   - iOS: 180x180
4. Baixe o pacote gerado
5. Copie os arquivos para `public/`:
   - `android-chrome-192x192.png` → `icon-192x192.png`
   - `android-chrome-512x512.png` → `icon-512x512.png`

## Opção 2: Usando PWABuilder

1. Acesse: https://www.pwabuilder.com/imageGenerator
2. Faça upload de uma imagem
3. Baixe os ícones gerados
4. Renomeie e coloque em `public/`

## Opção 3: Criar Manualmente

Use um editor de imagens (Photoshop, GIMP, etc.):
- Crie uma imagem 512x512px
- Exporte como PNG
- Crie versões 192x192 e 512x512
- Salve em `public/` como:
  - `icon-192x192.png`
  - `icon-512x512.png`

## Ícone Temporário (Placeholder)

Se precisar testar rapidamente, pode usar um ícone simples:
- Cor de fundo: #2563eb (azul)
- Texto: "HMX" em branco
- Tamanho: 192x192 e 512x512

