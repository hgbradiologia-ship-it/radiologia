# Correção - Captura de IP no Mobile

## Problema

Quando requisições vêm do mobile app através de proxies/load balancers, o IP real do cliente pode não ser capturado corretamente pelo `$request->ip()`.

## Correções Aplicadas

### 1. TrustProxies Configurado
- ✅ Configurado para confiar em todos os proxies (`$proxies = '*'`)
- ✅ Headers de proxy configurados corretamente
- ⚠️ **ATENÇÃO**: Em produção, especifique IPs específicos dos proxies/load balancers

### 2. Logging Adicional no ProtectNIFSearch
- ✅ Log detalhado do IP capturado (apenas em debug)
- ✅ Log dos headers relacionados a IP
- ✅ Facilita identificar problemas de captura de IP

## Como Verificar

### 1. Verificar Logs do Laravel
```bash
tail -f storage/logs/laravel.log | grep "ProtectNIFSearch - IP capturado"
```

Você verá:
```json
{
  "ip": "123.456.789.0",
  "ip_from_request": "123.456.789.0",
  "x_forwarded_for": "123.456.789.0",
  "x_real_ip": null,
  "remote_addr": "10.0.0.1"
}
```

### 2. Interpretação

- **ip**: IP que o Laravel está usando (deve ser o IP real do cliente)
- **x_forwarded_for**: IP do cliente se passou por proxy
- **x_real_ip**: IP real se o proxy enviar este header
- **remote_addr**: IP direto da conexão (pode ser do proxy)

### 3. Se o IP Estiver Incorreto

Se `ip` estiver mostrando o IP do proxy em vez do cliente:

1. **Verificar configuração do servidor web** (nginx/apache)
   - Deve estar enviando headers `X-Forwarded-For` ou `X-Real-IP`

2. **Verificar configuração do load balancer**
   - Deve estar preservando headers de IP do cliente

3. **Ajustar TrustProxies**
   - Especificar IPs dos proxies conhecidos
   - Não usar `'*'` em produção

## Configuração Recomendada para Produção

```php
// app/Http/Middleware/TrustProxies.php
protected $proxies = [
    '192.168.1.0/24',  // Range de IPs do load balancer
    '10.0.0.1',        // IP específico do proxy
];
```

## Teste

1. Fazer requisição do mobile app
2. Verificar logs do Laravel
3. Confirmar que o IP capturado é o IP real do dispositivo
4. Se não for, ajustar configuração conforme necessário

## Notas

- O IP pode variar se o usuário estiver em WiFi vs dados móveis
- Em desenvolvimento local, o IP pode ser `127.0.0.1` ou `::1`
- Em produção, o IP deve ser o IP público do dispositivo do usuário
