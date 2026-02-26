-- Script SQL SIMPLES para corrigir a constraint única
-- Execute este SQL diretamente no MySQL (phpMyAdmin, MySQL Workbench, ou linha de comando)

-- PASSO 1: Remover constraint antiga (pode dar erro se não existir, ignore)
ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_id_data_unique;

-- PASSO 2: Remover constraint nova se já existir (pode dar erro se não existir, ignore)
ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_hospital_data_unique;

-- PASSO 3: Criar constraint correta COM hospital_id
ALTER TABLE medico_horarios ADD UNIQUE KEY medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data);

-- PASSO 4: Verificar se foi criada (opcional)
SHOW INDEX FROM medico_horarios WHERE Key_name = 'medico_horarios_medico_hospital_data_unique';

