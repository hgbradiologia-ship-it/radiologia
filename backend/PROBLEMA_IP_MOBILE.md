# Problema de Captura de IP no Mobile

## Problema Identificado

O middleware `ProtectNIFSearch` e o controller `PublicController` usam `$request->ip()` para obter o IP do cliente. Quando requisições vêm do mobile através de proxies/load balancers, o IP real pode não ser capturado corretamente.

## Impacto

1. **Rate Limiting**: Todos os usuários podem ter o mesmo IP (do proxy)
2. **Bloqueios**: Um usuário pode ser bloqueado por ações de outro
3. **Logs**: IPs incorretos nos logs
4. **Auditoria**: Rastreamento incorreto de ações

## Solução

### 1. Configurar TrustProxies Corretamente

O middleware `TrustProxies` precisa estar configurado para confiar nos headers de proxy corretos.

### 2. Verificar Headers de IP

O Laravel precisa confiar nos headers:
- `X-Forwarded-For`
- `X-Real-IP`
- `X-Forwarded-Host`
- `X-Forwarded-Port`
- `X-Forwarded-Proto`

### 3. Configurar Proxies Confiáveis

Se houver proxies/load balancers conhecidos, eles devem ser listados.

## Verificação Necessária

1. Verificar se `TrustProxies` está configurado corretamente
2. Verificar se os headers de proxy estão sendo enviados
3. Testar captura de IP real vs IP do proxy
4. Ajustar configuração se necessário
