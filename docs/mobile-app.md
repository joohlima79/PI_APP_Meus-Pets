# Aplicativo de pets — versão 5

Aplicativo web responsivo com conta própria por e-mail e senha, área pessoal privada e ficha de identificação que pode ser aberta por qualquer pessoa com a tag ativada. Não é um APK nem uma integração oficial com uma ONG.

## Conta antes do pet

A primeira tela oferece Entrar no aplicativo, Criar minha conta e Esqueci minha senha. O cadastro pede nome, e-mail, senha e confirmação. O servidor cria a conta e o perfil do dono na mesma transação. A sessão começa após o cadastro e o formulário do primeiro pet abre automaticamente. Nos próximos acessos, o usuário informa seu e-mail e senha. A aba Meus pets mostra o e-mail da conta e o botão Sair.

A senha deve ter de 12 a 128 caracteres; espaços são aceitos e a senha não é truncada ou aparada. As senhas são armazenadas usando scrypt N=32768, r=8, p=3, salt aleatório de 16 bytes e comparação em tempo constante. O cookie de sessão é Secure, HttpOnly, SameSite=Lax, prefixado __Host-, válido por 30 dias e revogável no servidor. Somente o hash do token da sessão fica no D1. As APIs privadas consultam a sessão e o identificador do dono no servidor. Escritas exigem Origin da mesma origem. Login, cadastro e recuperação têm limite persistente de tentativas por endereço de rede e, quando aplicável, por e-mail; endereços não são armazenados em texto nas chaves de limite.

A opção Já cadastrei pets na versão anterior inicia o login original pelo ChatGPT uma vez e permite criar uma senha vinculada à identidade anterior. Esse caminho conserva o identificador estável, as fotos, os pets e os históricos. A ligação exige a identidade autenticada anterior; nunca é feita apenas comparando e-mails fornecidos pelo cliente. Se uma conta de aplicativo já usa aquele e-mail, a aplicação não mescla registros automaticamente. O e-mail editável no cadastro do dono é um contato da ficha, não uma alteração do endereço de login.

## Recuperação de senha por e-mail

O servidor envia pelo HTTPS da API do Resend um link para `/redefinir-senha#token=...`. A senha antiga nunca é enviada. O token tem 32 bytes aleatórios, é armazenado somente como hash, expira em 30 minutos e pode ser usado uma vez. O fragmento não é enviado nos acessos HTTP e a tela o remove do endereço após capturá-lo. Redefinir a senha revoga sessões anteriores e todos os pedidos pendentes da conta, sem afetar outras contas. Uma atualização condicional dentro da transação impede duas redefinições simultâneas com o mesmo token.

Pedidos para e-mails cadastrados e desconhecidos retornam a mesma mensagem. O envio ocorre em uma tarefa `waitUntil` para não revelar a existência de uma conta pelo tempo de resposta da API de e-mail. O app confirma o recebimento do pedido, não a entrega na caixa postal. Falhas do provedor removem o token não enviado e são registradas sem senha, e-mail, conteúdo da mensagem ou token. Há até duas tentativas para respostas transitórias com a mesma chave de idempotência. O remetente não deve habilitar rastreamento de links de recuperação.

Configuração de produção necessária: `APP_ORIGIN` com a origem HTTPS real, `RESEND_API_KEY` secreta com permissão de envio e `EMAIL_FROM` com remetente de domínio verificado no Resend. Nunca usar o domínio de teste do provedor para usuários gerais. Os valores de produção ficam no ambiente do Site, não no código. `.env.example` documenta as mesmas chaves para desenvolvimento.

**Estado desta versão:** cadastro, login, saída e fluxo de redefinição implementados; integração com Resend exercitada localmente com transporte simulado. O envio real fica indisponível enquanto a chave e o remetente não estiverem configurados. Instalar a integração no ChatGPT não configura automaticamente o serviço dentro do aplicativo. O cadastro não realiza verificação prévia de posse do e-mail; o usuário deve cadastrar um endereço que controla. Não há alteração de e-mail de login, exclusão de conta ou MFA nesta entrega.

## Cadastro do dono e tags

Em Meus pets, o cadastro do dono guarda nome, telefone e e-mail. Os pets da conta ficam associados a esse cadastro. No cadastro de uma nova conta, nome e e-mail já preenchem o perfil do dono, com contatos públicos desativados. Os pets anteriores se associam ao perfil assim que ele é cadastrado.

Cada pet tem um controle Ativar ficha pública. As fichas começam desativadas, inclusive para pets existentes. Ao ativar, a rota `/tag/[token]` mostra nome e foto do pet, espécie, raça, nome do dono e somente os contatos selecionados no cadastro. O visitante não precisa entrar na conta. O histórico de saúde permanece privado. O responsável pode desativar a ficha, impedindo novas consultas à ficha e à fotografia pública.

O botão Copiar link fornece a URL para gravar em NFC ou usar em um QR Code. O app não grava fisicamente uma tag nem gera um QR Code. Os links antigos `/?tag=...` encaminham à mesma ficha; continuam sujeitos à ativação individual.

## Administrador, ONG e vitrine

O link **Entrar como administrador** abre `/administrador`. O administrador usa a conta de e-mail e a senha que já cadastrou. Somente a variável de ambiente de servidor `ADMIN_ACCOUNT_ID` pode autorizar uma conta, comparando o ID imutável de `auth_accounts`. Sem essa variável, todas as contas são comuns. Cadastro público, edição do dono e parâmetros do cliente não atribuem privilégios. A senha existente é preservada; não há senha administrativa padrão ou senha embutida no projeto.

O painel consulta pessoas cadastradas, contatos dos donos e pets associados, com paginação de 50 registros e filtro por conta. As respostas selecionam explicitamente os campos necessários, sem hashes de senha, tokens de sessão ou recuperação. Fotografias particulares têm uma rota administrativa protegida separada; as rotas originais continuam restritas ao dono. As telas informam que o administrador pode consultar os cadastros.

A ONG passou a ser uma configuração global do aplicativo. Somente o administrador pode editar, substituir, remover ou deixar o Instagram vazio. As APIs verificam a permissão no servidor; esconder os botões é apenas a camada visual. Na primeira leitura, a configuração anterior do administrador é preservada como padrão, sem apagar configurações antigas. Uma remoção explícita é persistida e não restaura a ONG original. URLs do Instagram continuam limitadas ao domínio oficial. A alteração não envia mensagens nem importa animais.

A vitrine agora é persistida no banco. Nina, Chico e Bento permanecem inicialmente como exemplos, com as mesmas fotos. O administrador pode incluir outras raças e fotos, editar ou excluir qualquer exemplo. Fotos novas ficam em R2 e são limitadas a JPG/PNG/WebP até 5 MB; há verificação de assinatura e limite real do corpo da requisição. Exclusão lógica impede que exemplos removidos reapareçam ao carregar a página. A versão do registro impede sobrescrever uma edição concorrente. Exclusões da vitrine não removem pets particulares ou seus históricos. Todas as fichas da vitrine permanecem identificadas como demonstração; o interesse continua simulado, sem envio à ONG.

## Peso e vacinas

A área Cuidados permite selecionar o pet e alternar Peso/Vacinas. O gráfico usa datas em escala temporal, valores reais em kg, atalhos de 3/6/12 meses e intervalo personalizado. Exibe diferença em kg e porcentagem entre a primeira e a última pesagem no período. Com menos de duas datas não apresenta uma tendência inventada. Se houver várias pesagens no mesmo dia, usa a mais recente daquele dia; uma tabela apresenta os valores utilizados. Não há avaliação clínica de peso ideal.

A carteira de vacinação mostra as aplicações, a próxima data informada e uma linha do tempo. Para uma mesma vacina, o resumo considera a aplicação mais recente; uma dose antiga não gera alerta se já houver registro mais novo. Os estados descrevem as datas cadastradas e não certificam imunização ou proteção clínica. O histórico continua visível.

## Lembretes com som, vibração e calendário

Em Cuidados, o botão **Ativar e testar som** desbloqueia o áudio por um toque, testa o sinal e solicita permissão de notificação quando suportada. Na chegada de um lembrete ativo, o app em execução toca um sinal por até 20 segundos, solicita vibração, mostra um aviso visível com Silenciar e tenta exibir a notificação do navegador. Feito mantém o cálculo do próximo horário na frequência original. Lembretes pausados são sinalizados como “não vai avisar”; o teste não ativa lembretes que o usuário pausou. É preciso ativar o som novamente ao reabrir o app.

A implementação não promete execução de temporizadores com navegador fechado, tela bloqueada ou suspensão pelo sistema. Não existe agendador externo nem push remoto ativo nesta implantação. Som, vibração e notificação continuam sujeitos às permissões, ao volume, ao modo silencioso e ao suporte do dispositivo; o teste local não comprova entrega em um celular físico.

**Adicionar ao calendário** gera um arquivo iCalendar com ocorrências explícitas dos 30 dias a partir do primeiro horário futuro e alarmes DISPLAY no horário de cada evento. Isso evita depender de suporte à repetição horária do calendário. O dono precisa abrir e importar o arquivo em um calendário compatível, conferir horários e habilitar suas notificações. O download por si só não agenda nada. A tela também explica a alternativa de cadastro manual caso o calendário não importe arquivos. Alterações, pausas ou exclusões no app não sincronizam a cópia exportada; ela deve ser ajustada ou excluída no calendário. A exportação não afirma instalar um despertador nativo nem garante som no sistema operacional.

Referências: https://www.rfc-editor.org/rfc/rfc5545 e https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification


## Persistência e verificação

Dados estruturados em D1 e fotos em R2. A migração 0003 adiciona apenas `catalog_entries`; as migrações aplicadas anteriormente são mantidas. A migração 0002 acrescenta somente tabelas de contas, sessões, recuperação e limites de tentativas, sem alterar pets ou dados anteriores. Migração 0001 é aditiva: cria guardians e organization_settings e adiciona tag_enabled com padrão 0. A migração 0000 é preservada, assim como os pets e seus registros existentes. Toda escrita exige identidade verificada no servidor. Consultas privadas filtram o identificador estável do dono; nenhuma rota aceita owner enviado pelo cliente como identidade.

A consulta pública usa um token aleatório já existente, verifica ativação e retorna somente os campos previstos. Contatos não autorizados são anulados na própria consulta SQL. Fotografias públicas também verificam ativação. A ficha publica noindex e no-referrer; as respostas de API e fotografias usam no-store. O service worker guarda somente a tela genérica sem conexão e ícones, nunca registros pessoais ou fichas.

Verificações locais exercitaram os handlers reais com SQLite e uma identidade de teste: migração com pets existentes, isolamento entre donos, cadastro, ativação e revogação da tag, contato seletivo, fotografia, renderização da ficha sem login, edição e remoção persistida da ONG, validação de Instagram, origem das escritas, séries de peso e datas de vacinação. Não houve acesso de teste ao banco de produção. A autenticação da plataforma não foi simulada como prova de login real. A versão 3 inclui `tests/auth.integration.mjs`, que verifica os handlers reais com SQLite: cadastro antes do pet, isolamento entre donos, hashes, cookies, saída, vínculo da identidade anterior, origem das escritas, contrato do Resend, recuperação com link expirado/usado, disputa de redefinições e revogação de sessões. Uma execução adicional em Workers/Miniflare exercitou scrypt, D1, criação da conta e login no runtime de destino. Esses testes não comprovam a entrega real de e-mails. Validação de tipos e build complementam as verificações.

O projeto Java/Spring Boot entregue anteriormente permanece separado desta implantação. O gerenciador pnpm foi ajustado de 11.19.0 para 11.25.0 por compatibilidade com o runtime disponível; as dependências e o lockfile do aplicativo foram preservados.


Referências técnicas usadas na autenticação:
- https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html
- https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/
- https://resend.com/docs/api-reference/emails/send-email

## Verificação da versão 4

`node tests/auth.integration.mjs` cobre os fluxos de conta existentes. `node tests/admin.integration.mjs` exercita handlers reais com SQLite e adaptadores locais: acesso administrativo negado a contas comuns, configuração ausente, CSRF, login administrativo, campos expostos, ONG global, preservação dos pets, criação/edição/exclusão da vitrine, limpeza de fotos, conflito de versões, não recriação dos exemplos removidos e validação dos interesses. Também verifica os horários, alarmes, escapes, UTF-8 e limites do calendário exportado. Esses testes não enviam e-mails nem notificações reais e não alteram o banco de produção.

## Ajustes da versão 5

Cada pessoa pode excluir os próprios lembretes na aba Cuidados. O botão Excluir lembrete pede confirmação, mantém o formulário aberto em caso de erro e retira o item da tela assim que o servidor confirma. A mudança também interrompe o som desse lembrete quando ele for o último aviso tocando. A exclusão é persistida no banco e limitada a registros REMINDER da conta autenticada, com origem da requisição verificada. Vacinas, pesagens, pets e lembretes de outras contas não podem ser excluídos por essa operação. A confirmação explica que os eventos anteriormente exportados precisam ser removidos separadamente do calendário.

A investigação da recuperação de senha identificou que o ambiente publicado ainda não tem RESEND_API_KEY nem EMAIL_FROM, e a conta conectada do Resend não possui domínio cadastrado. O código de recuperação permanece disponível para configuração, com tokens temporários e de uso único; o envio real continua bloqueado até um domínio pertencente ao responsável ser verificado e o remetente e a chave de envio serem configurados no servidor. A tela informa indisponibilidade, sem afirmar que um e-mail foi enviado. Não houve disparo de e-mail real nesta verificação.

A suíte administrativa também verifica exclusão pelo dono comum, lembretes ativos e pausados, negação a outra conta (inclusive administradora), CSRF, dados inválidos, persistência após nova leitura e preservação dos registros de saúde. A suíte de autenticação verifica que o ambiente sem serviço de envio não confirma envio de e-mail e mantém os fluxos de redefinição já existentes.
