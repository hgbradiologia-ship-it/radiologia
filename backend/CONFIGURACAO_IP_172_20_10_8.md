# Configuração para IP 172.20.10.8

## ✅ Alterações Realizadas

### 1. CORS Config (`config/cors.php`)
- ✅ IP `172.20.10.8` adicionado explicitamente nas origens permitidas
- ✅ Suporte para HTTP e HTTPS
- ✅ Suporte para portas 80 e 443

### 2. CORS Middleware (`app/Http/Middleware/Cors.php`)
- ✅ IP `172.20.10.8` adicionado explicitamente
- ✅ Já tinha suporte via regex para IPs 172.20.x.x

## 🔍 Verificar Configuração

### 1. Verificar se o Servidor Está Acessível
```bash
curl http://172.20.10.8/api/provincias
```

### 2. Verificar CORS
```bash
curl -H "Origin: http://172.20.10.8" \
     -H "Access-Control-Request-Method: POST" \
     -H "Access-Control-Request-Headers: Content-Type" \
     -X OPTIONS \
     http://172.20.10.8/api/resultados-exames/enviar-codigo-verificacao
```

Deve retornar headers CORS permitindo a origem.

### 3. Verificar Logs
```bash
tail -f storage/logs/laravel.log | grep "172.20.10.8"
```

## ⚠️ Importante

### Aceder pelo IP sem erro do servidor
Use **HTTP** quando aceder pelo IP (o nginx em desenvolvimento só responde na porta 80). Se `APP_URL` estiver em `https://`, o Laravel pode redirecionar para HTTPS e dar erro.

### Variável de Ambiente
No `.env` use **HTTP** para acesso pelo IP:
```env
APP_URL=http://172.20.10.8
FRONTEND_URL=http://172.20.10.8
```
Para HTTPS só se tiver certificado configurado no nginx.

### Porta
Se o servidor estiver em porta diferente, ajuste:
- `http://172.20.10.8:8000` (se porta 8000)
- `http://172.20.10.8:8080` (se porta 8080)

### HTTPS
Se estiver usando HTTPS, use:
- `https://172.20.10.8`
- Certifique-se de que o certificado SSL está configurado

## 🔄 Limpar Cache

Após alterações, limpe o cache:
```bash
php artisan config:clear
php artisan cache:clear
php artisan route:clear
```

## 📝 Notas

- O IP `172.20.10.8` é um IP privado (rede local)
- Requisições do mobile app devem funcionar agora
- CORS está configurado para aceitar este IP
