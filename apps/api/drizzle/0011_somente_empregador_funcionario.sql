-- Sistema simplificado (17/12/2026): só empregador (titular) e funcionário.
-- Gestor delegado e contador deixam de existir. Os vínculos são desativados, não apagados,
-- para o histórico de auditoria continuar apontando para quem fez cada ação.
UPDATE user_roles SET active = false WHERE role_code IN ('employer_manager', 'accountant') AND active;
--> statement-breakpoint
UPDATE sessions SET revoked_at = now()
WHERE revoked_at IS NULL
  AND active_user_role_id IN (SELECT id FROM user_roles WHERE role_code IN ('employer_manager', 'accountant'));
