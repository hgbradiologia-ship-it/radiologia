<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    protected $commands = [];

    protected function schedule(Schedule $schedule): void
    {
        // Cancelar consultas agendadas vencidas diariamente às 00:00
        $schedule->command('consultas:cancelar-vencidas')
            ->daily()
            ->at('00:00')
            ->timezone('Africa/Maputo');
        
        // Também executar a cada hora para garantir que consultas sejam canceladas rapidamente
        $schedule->command('consultas:cancelar-vencidas')
            ->hourly()
            ->timezone('Africa/Maputo');
        
        // Verificar e cancelar RUPEs vencidos (48 horas) a cada hora
        $schedule->command('rupes:cancelar-vencidas')
            ->hourly()
            ->timezone('Africa/Maputo');

        // Raio-X: sincronização com Orthanc é feita a cada 20s via cron no servidor
        // (script deploy/vm/sync-orthanc-every-20s.sh)

        // Raio-X: envio local → central a cada 1 minuto (no ambiente local com CENTRAL_RAIOX_URL configurado)
        $schedule->command('raio-x:sync-to-central')
            ->everyMinute()
            ->timezone('Africa/Maputo');
    }

    protected function commands(): void
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}
