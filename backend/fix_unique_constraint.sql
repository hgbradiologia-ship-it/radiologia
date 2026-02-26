-- Script SQL para corrigir a constraint única da tabela medico_horarios
-- Execute este script diretamente no MySQL

-- 1. Verificar índices existentes primeiro
-- SHOW INDEX FROM medico_horarios;

-- 2. Remover constraint única antiga (execute mesmo se der erro de "não existe")
ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_id_data_unique;

-- 3. Remover a constraint nova se já existir (para recriar)
ALTER TABLE medico_horarios DROP INDEX medico_horarios_medico_hospital_data_unique;

-- 4. Criar a constraint única correta com hospital_id
ALTER TABLE medico_horarios ADD UNIQUE KEY medico_horarios_medico_hospital_data_unique (medico_id, hospital_id, data);

-- 5. Verificar se foi criada corretamente
SHOW INDEX FROM medico_horarios WHERE Key_name = 'medico_horarios_medico_hospital_data_unique';

