# Meus pets · Cuidados e adoção

Aplicativo para celular com cadastro e entrada por e-mail e senha, dono associado aos pets, ficha pública opcional por tag, cadastro privado de pets, histórico de peso em gráfico, carteira de vacinação e lembretes. O administrador pode consultar usuários e pets, editar a ONG e o Instagram para todo o aplicativo e adicionar, editar ou excluir animais de exemplo da vitrine. Contas comuns não têm essas permissões.

Consulte [a documentação do aplicativo](docs/mobile-app.md) para fluxos, persistência, validação e limites desta versão.

O projeto preserva o banco D1, o armazenamento R2 e as migrações anteriores. Use o pnpm fixado em package.json; o build segue o fluxo do Sites.

A recuperação de senha usa Resend e requer remetente verificado e chave de envio configurados. Sem esses valores, a interface informa a indisponibilidade. Execute `node tests/auth.integration.mjs` para verificar o fluxo de autenticação localmente.


O acesso administrativo fica em `/administrador`. Configure `ADMIN_ACCOUNT_ID` com o ID imutável da conta autorizada no ambiente do servidor. A conta mantém a própria senha; não existe senha padrão no código. A migração 0003 acrescenta a vitrine persistente sem alterar as migrações aplicadas.

Os lembretes incluem um teste de som e vibração com o app aberto e exportação dos próximos 30 dias para importar no calendário do celular. Notificação automática do app fechado ainda não está ativa. A exportação exige importação e conferência no calendário e não sincroniza futuras alterações. Consulte a documentação para os limites de som e suporte do dispositivo.

Execute também `node tests/admin.integration.mjs` para verificar permissões, cadastros, ONG, vitrine e calendário. As verificações locais não comprovam entrega real de e-mail ou alerta em um celular.

Os donos podem excluir os próprios lembretes em Cuidados, com confirmação. A exclusão não afeta vacinas ou pesagens; cópias exportadas devem ser removidas também do calendário.

## Relatório TCP/IP (3º ciclo)

O relatório técnico, os diagramas e os scripts de evidência estão em `docs/relatorio-tcpip/` e `docs/evidencias/`. O endpoint público `GET /api/health` mostra o protocolo HTTP, a versão do TLS e o estado do banco para apoiar as evidências. Veja `ESTRUTURA-VSCODE.md`. Verificação completa: `pnpm run check`.
