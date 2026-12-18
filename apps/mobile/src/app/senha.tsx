import { useState } from 'react';
import { Aviso, Botao, Campo, Cartao, Tela } from '@/components/ui';
import { api, ApiError } from '@/lib/api';

export default function TrocarSenha() {
  const [f, setF] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [campos, setCampos] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function salvar() {
    setCampos({});
    setMsg(null);
    if (f.newPassword !== f.confirm) return setCampos({ confirm: 'As duas senhas novas não são iguais.' });
    setBusy(true);
    try {
      await api.post('/auth/password/change', { currentPassword: f.currentPassword, newPassword: f.newPassword });
      setF({ currentPassword: '', newPassword: '', confirm: '' });
      setMsg({ tone: 'ok', text: 'Senha trocada. Use a nova senha da próxima vez que entrar.' });
    } catch (e) {
      if (e instanceof ApiError) setCampos(e.fields);
      setMsg({ tone: 'error', text: e instanceof ApiError ? e.message : 'Não foi possível trocar a senha.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Tela>
      <Cartao style={{ gap: 16 }}>
        <Campo rotulo="Senha atual" secureTextEntry autoComplete="current-password" value={f.currentPassword} onChangeText={(v) => setF({ ...f, currentPassword: v })} erro={campos.currentPassword} />
        <Campo rotulo="Senha nova" secureTextEntry autoComplete="new-password" value={f.newPassword} onChangeText={(v) => setF({ ...f, newPassword: v })} erro={campos.newPassword} dica="Pelo menos 10 caracteres, com letras e números." />
        <Campo rotulo="Repita a senha nova" secureTextEntry autoComplete="new-password" value={f.confirm} onChangeText={(v) => setF({ ...f, confirm: v })} erro={campos.confirm} />
        {msg ? <Aviso tom={msg.tone}>{msg.text}</Aviso> : null}
        <Botao variante="marca" alto ocupado={busy} desativado={!f.currentPassword || !f.newPassword} onPress={salvar}>
          Salvar senha nova
        </Botao>
      </Cartao>
    </Tela>
  );
}
