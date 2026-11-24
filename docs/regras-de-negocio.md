# Regras de Negócio Consolidadas — App BLH

Resumo das regras que já foram decididas ao longo do TCC (requisitos, casos de uso, modelo relacional). Serve de referência única durante a implementação, para que nenhum módulo adote regra diferente da que já foi validada com a equipe do BLH.

## Cadastro e status da doadora

- RN — Existem dois campos de status independentes: `statusCadastro` (controlado só pela equipe: ativo/arquivado) e `statusAptidao` (controlado pela lógica de revalidação de exames: pendente/apta/não apta). Nunca misturar os dois em um único campo.
- RN — `matricula` só é preenchida quando a equipe aprova o cadastro; enquanto pendente, permanece `null`. `matricula` e `cpf` são únicos.
- RN — A cada 6 meses, os exames devem ser revalidados; essa regra altera apenas `statusAptidao`, nunca `statusCadastro` (inativação/reativação é um fluxo separado, sempre com envolvimento da equipe).
- RN — A doadora pode solicitar a própria inativação (RF28): isso arquiva o cadastro preservando matrícula e histórico (sem excluir), e é reversível por reativação feita pela equipe (UC15), que exige reenvio de exames atualizados e nova validação de aptidão.
- RN — Doadora com `statusCadastro = arquivado` não acessa o app: o login é recusado mesmo com a senha correta, e sessões já abertas deixam de valer. O acesso volta com a reativação feita pela equipe (UC15). O bloqueio depende só de `statusCadastro`. Doadora com `statusAptidao = nao_apta` continua acessando, porque precisa ver a mensagem da equipe sobre as pendências (UC16).
- RN — `senha_hash` é opcional (nullable), pois a doadora pode se autenticar só por conta Google (RF27). Doadora já cadastrada que nunca acessou o app pode criar senha confirmando CPF + data de nascimento, sem repetir o cadastro completo.
  - Login com Google (RF27, decisão da autora em 2026-10-11): só para doadora (a conta da equipe é compartilhada e entra com senha; Google com o e-mail da equipe é 403). O backend confere o token com o Google (assinatura, validade e se foi emitido para o app) e liga a conta Google ao cadastro pelo **id fixo da conta Google** (`google_sub`), gravado só quando o cadastro é criado pelo Google. Correção de segurança em 2026-11-13: antes a ligação era pelo e-mail, mas o e-mail do cadastro nunca é confirmado (a equipe pode digitar errado no cadastro presencial), e o dono desse e-mail no Google entraria na conta. Agora, se o e-mail do Google já tem um cadastro que não foi criado pelo Google, a resposta é 403 e a doadora entra com e-mail/CPF e senha ou pelo primeiro acesso. Cadastro arquivado é 403, como no login com senha. E-mail sem cadastro: o app abre o cadastro normal, com nome e e-mail do Google e sem senha; o e-mail do cadastro precisa ser o da conta Google (400) e a conta fica com `senha_hash` nula. Correção de segurança em 2026-11-23 (achada na auditoria): o primeiro acesso por CPF + data de nascimento é só para cadastro sem Google; conta criada pelo Google responde 409 ("entre com o Google"), senão quem soubesse esses dados criaria uma senha e entraria na conta.
- RN — `distancia_km_blh` é recalculada via chamada a serviço externo de geocodificação sempre que o endereço é gravado — não recalcular a cada consulta.
- RN — Vencimento dos exames (RF30, decisão da autora em 2026-10-11): rotina diária (junto com a dos lembretes) para doadoras ativas e aptas. Faltando até **15 dias** para `data_validade_exames`: notificação automática `exames_vencendo` (uma por validade). No dia do vencimento ou depois: `status_aptidao` volta para **pendente** e a doadora recebe `exames_vencidos`. `status_cadastro` não muda (não é arquivamento).

## Conta administrativa (equipe)

- RN — Conta de equipe é única e compartilhada entre a equipe do BLH (decisão explícita após feedback da equipe). Não há coluna `ativo` em `profissional_blh`: quando necessário, uma nova linha é inserida para uma conta administrativa adicional, em vez de desativar uma existente.
- RN — Emissão de certificado é feita pela equipe; a doadora não pede certificado pelo app. Exceção (decisão da autora em 2026-11-19, pedido da equipe do BLH): quando a doadora sai, ela recebe o certificado — no "Não quero mais ser doadora" (Meu cadastro) o app busca o certificado **antes** de arquivar e abre o PDF para ela salvar (sem a assinatura à mão); quando a equipe inativa o cadastro, o certificado já abre para imprimir e assinar. Quem nunca teve coleta de leite registrada não tem certificado. A rota `GET /doadoras/:id/certificado` aceita a própria doadora (403 para outra).

## Documentos e aptidão

- RN — Arquivos de documento/exame são armazenados diretamente na coluna `arquivo` (`bytea`) do PostgreSQL nesta primeira versão (MVP); é uma decisão consciente com trade-off de escalabilidade, não um erro a corrigir sem necessidade.
- RN — Acesso a `documento_exame` e `historico_saude` é restrito à equipe autenticada (dado sensível, RNF08) — nunca expor essas rotas para consulta pública ou para a própria doadora fora do necessário.
- RN — `historico_saude` é tabela separada de `doadora` (um-para-um) justamente para isolar dado clínico sensível.
- RN — A própria doadora pode editar a ficha de saúde (inclusive resultados de exames informados por ela) mesmo depois de aprovada. Decisão da autora em 2026-11-23 (auditoria): não trava, porque quem decide a aptidão é só a equipe do BLH, com base nos documentos enviados, e não no que a doadora digita.

## Comunicação e notificações

- RN — Quando a doadora é considerada **não apta**, a explicação das pendências é feita via mensagem manual da equipe (UC16 — tabela `mensagem`), não por uma notificação automática. O enum `notificacao.tipo` (`cadastro_aprovado`, lembrete de véspera, lembrete no dia, agradecimento pós-coleta, nova mensagem no chat, entrega de kit, resultado laboratorial, vencimento de exames) não tem — e não deve ganhar — um tipo de "reprovação", porque a explicação precisa de texto livre.
- RN — `notificacao.enviada_por` é FK opcional para `profissional_blh`: nula em notificações automáticas, preenchida só nas manuais.
- RN — Detalhamento do módulo de comunicação (decisões da autora em 2026-10-11, com base no TCC):
  - Mensagens (UC16): cada conversa é de uma doadora. A doadora só lê e escreve na dela (403); a equipe, em qualquer uma, e a mensagem fica sempre ligada à doadora da URL. Mensagem vazia (ou só espaços) é 400. Doadora inexistente é 404.
  - `mensagem.profissional_blh_id` é obrigatório: quando a doadora escreve, usa a conta única da equipe.
  - Quando a equipe escreve, a doadora recebe a notificação automática `nova_mensagem`. A mensagem é gravada antes e fora de transação: se a notificação falhar, a mensagem continua salva.
  - Mensagens de doadoras não geram notificação (a `notificacao` sempre tem uma doadora como destinatária): a equipe vê pelo **contador de não lidas** (`mensagem.lida`). Abrir a conversa marca como lidas só as mensagens do outro lado.
  - Aviso em grupo (RF18/UC13): notificação `manual` com `enviada_por` preenchido, para as doadoras **ativas e aptas** (todas), ou para quem tem coleta agendada num dia, com filtro opcional de bairro. Grupo sem ninguém é 422. Desde 2026-11-23, o grupo "coleta no dia" não exige aptidão: quem tem visita agendada já passou pela regra de quem pode ter visita, e assim a doadora liberada com exames a atualizar também recebe o aviso.
  - Modelos de mensagem (RF14) são textos fixos no backend que a equipe edita antes de enviar.
  - Lembretes (UC13): rotina diária às 7h (horário de Brasília) e também ao ligar a API. Coleta agendada hoje gera `lembrete_dia`; amanhã, `lembrete_vespera`. Só doadoras com cadastro ativo. No máximo um lembrete de cada tipo por doadora por dia (rodar de novo não repete).
  - Orientações (UC05): conteúdo fixo no backend, sem tabela, baseado nas Normas Técnicas da rBLH/Fiocruz (NT 09.21, 12.21, 16.21, 17.21, 18.21 e 19.21) e na RDC Anvisa nº 171/2006 (requisitos para ser doadora), com a norma citada em cada seção. Rota pública (sem dado pessoal).

## Coletas

- RN01 — O agendamento de coleta deve respeitar a combinação entre bairro, dia da semana e período já definida (regra de roteirização da equipe) — agendar fora dessa combinação é violação de regra de negócio (422), não erro de validação simples.
- RN — Estado `solicitada` = disponibilidade informada pela doadora, aguardando agendamento; `agendada`, `realizada`, `cancelada` são as etapas seguintes.
- RN — `endereco` e `bairro` são duplicados em `coleta` (mesmo já existindo no cadastro da doadora) para preservar o endereço efetivamente usado naquele agendamento — uma alteração posterior no cadastro da doadora não deve alterar o histórico de coletas já realizadas.
- RN — Cada coleta efetivamente realizada gera exatamente um `registro_coleta` (um-para-um). Campos de volume, frasco, armazenamento (`freezer`, `gaveta`, `numero_caixa`) e conformidade só se aplicam quando `tipo = coleta_leite`; quando `tipo = entrega_kit`, o registro é gerado sem esses campos.
- RN — `resultado_laboratorio` (`aguardando`/`aproveitado`/`descartado`) é preenchido em momento posterior ao registro da coleta, quando a equipe conclui a análise de acidez pós-pasteurização (UC17) — não é preenchido no momento da coleta.
- RN01 detalhada (decisão da autora em 2026-10-06, com base no TCC e no protótipo):
  - Domiciliar, bairros e distritos no caminho de Rio Grande a Pelotas (decisão da autora em 2026-11-11): **Quinta**, **Povo Novo**, **Ilha da Torotama** (também aceita "Torotama"), **Capão Seco**, **Barra Falsa** e **Ilha dos Marinheiros**. Só **sexta de manhã**. Um bairro novo desse caminho entra na lista quando aparecer uma doadora de lá. O **Taim** fica na rota de segunda ou quarta à tarde.
  - Bairro no cadastro (decisão da autora em 2026-11-11): em Rio Grande, a doadora escolhe o bairro numa lista de bairros, distritos e localidades (`mobile/src/bairrosRioGrande.ts`), com a opção "Meu bairro não está na lista" para digitar. Em Pelotas e São José do Norte o bairro continua digitado (elas entregam no posto). Os nomes da rota de sexta são escritos igual na lista do app e no backend.
  - Domiciliar, demais bairros de Rio Grande: só **segunda ou quarta à tarde**.
  - Posto **hidroviária** (doadoras de São José do Norte): só **sexta à tarde**.
  - Postos **BLH HU-FURG**, **HE-UFPel** e **UCPel**: qualquer dia e período (HE-UFPel e UCPel recebem todos os dias; no BLH, o horário é combinado com a equipe).
  - Comparação de bairro ignora maiúsculas, acentos e espaços extras, mas é exata ("Quintana" não é "Quinta").
  - Contexto da rota de sexta (informado pela autora em 2026-11-11, a partir do que sabe da equipe): na sexta de manhã a equipe vai de Rio Grande a Pelotas, recolhe nas casas da Quinta e do Povo Novo no caminho e termina nos postos de Pelotas (HE-UFPel e UCPel), onde busca o leite que as doadoras de lá deixaram. Por isso os bairros "adjacentes" são os do caminho da estrada para Pelotas. Não muda regra do app.
  - Doadora de Pelotas (decisão da autora em 2026-11-11): a data agendada no app é o dia em que ela leva o leite ao posto (HE-UFPel ou UCPel), em qualquer dia; a busca da equipe na sexta não é registrada como data da coleta dela.
- RN — Coleta **domiciliar só em Rio Grande**; doadoras de Pelotas e São José do Norte entregam num posto (422).
- RN — A doadora só informa disponibilidade (UC04) se estiver **apta** e com a **entrega do kit registrada** (coleta `entrega_kit` realizada); 422 caso contrário.
- RN — Uma coleta de leite **em aberto** (solicitada ou agendada) por doadora: um segundo pedido é 409 (evita pedido duplicado; para mudar, ela fala com a equipe). Dois pedidos quase simultâneos também dão 409: o pedido trava a linha da doadora no banco enquanto confere e cria.
- RN — Aprovação sem documento enviado (decisão da autora em 2026-11-18): a equipe pode definir a aptidão mesmo sem documento no app, porque também consulta o AGHU; o sistema não exige documento antes da aprovação.
- RN — Campo freezer no registro da coleta (decisão da autora em 2026-11-18): vem marcado com "Freezer 1" (o BLH tem um só) e continua opcional, podendo ser desmarcado.
- RN — Coleta em aberto de doadora que deixou de estar apta ou foi arquivada (decisão da autora em 2026-11-13): **só sinaliza**. A coleta não é cancelada nem bloqueada; a API devolve `alertaDoadora` (`arquivada`, `pendente` ou `nao_apta`) e a equipe vê um aviso na agenda e no detalhe da coleta, e decide o que fazer.
- RN — Pedir outra data (decisão da autora em 2026-11-04, a partir de pedido do orientador): em uma coleta de leite **agendada**, a doadora pode tocar em "Não posso nesse dia". A coleta volta para `solicitada`, sem data e sem período, e a equipe remarca. Quem não toca no botão está confirmada: não existe confirmação obrigatória. Desde 2026-11-18 (decisão da autora) existe também o botão **"Posso nesse dia"**: confirmar é opcional, a equipe vê "Confirmada pela doadora" ou "Ainda não confirmou", e depois de confirmar ela ainda pode tocar em "Não posso nesse dia" (a confirmação é desfeita). Se a equipe remarcar a data, a confirmação anterior deixa de valer. Não cancela, porque coleta cancelada não pode ser remarcada. Coleta de outra doadora é 403; coleta que não está agendada é 409. Desde 2026-11-18 (decisão da autora) vale também para a **entrega do kit** agendada: a visita volta para `solicitada` e a equipe remarca. Se ela não tiver mais leite, avisa pelo chat e a equipe cancela.
- RN — Visitas só são agendadas para doadora **apta** e com cadastro **ativo** (422).
- RN — Agendar/cancelar/registrar coleta **cancelada** ou **realizada** é 409 (conflito com a situação atual). Data de agendamento no passado é 422.
- RN — Notificações automáticas da coleta (sem `enviada_por`): `confirmacao` (agendada/remarcada), `cancelamento`, `kit_entregue`, `agradecimento` (coleta de leite registrada) e `resultado_laboratorio` (só quando o resultado muda). Lembretes de véspera e do dia: ver "Comunicação e notificações".
- RN — Recado da equipe ao agendar (decisão da autora em 2026-10-11): vai junto na notificação de confirmação ("... Recado da equipe: ..."), até 300 caracteres. Não é gravado em `coleta.observacoes`, que guarda a observação da doadora no pedido (UC04) e não pode ser apagada pelo agendamento. Sem coluna nova: o recado fica registrado na própria `notificacao`.

## Logística

- RN — `relatorio_rota` é independente de `coleta` (não é FK direta) e se relaciona 1-para-N com `caixa_termica`, permitindo mais de uma caixa térmica por rota.
- RN — Relatório da rota (UC18, decisão da autora em 2026-10-11): registrado pela equipe ao fim de cada rota; pode haver mais de um por dia (ex.: sexta de manhã e à tarde). Total de visitas e volume de leite vêm **preenchidos** com as coletas domiciliares registradas naquele dia, e a equipe pode corrigir. Uma ou mais caixas térmicas por relatório. Não é ligado às coletas (independente, como no modelo).

## Configuração

- RN — `meta_mensal` e `banner_campanha` são registros de configuração atual (singleton por período/estado), sem FK para `doadora`.
- RN — Indicadores (UC14) e meta (UC19/UC23), decisões da autora em 2026-10-11 com base no TCC e no protótipo:
  - Período pela data em que a coleta foi realizada (`registro_coleta.data_realizada`), no fuso de Rio Grande. Data inicial depois da final é 400; período sem dados devolve zeros, não erro.
  - **Atendimentos** = toda visita realizada (coleta de leite + entrega de kit).
  - **Volume coletado** = soma de `volume_ml` das coletas de leite realizadas. É esse volume que conta para a **meta de captação** (no protótipo, o mesmo número aparece no relatório e na tela da meta).
  - **Descarte** mostrado separado e somado: na coleta (`volume_descartado_ml`, não conformidade) e no laboratório (frasco com `resultado_laboratorio = descartado`: conta o que sobrou do frasco, sem repetir o que já foi descartado na coleta). Percentual = descarte total / volume coletado.
  - **Doadoras ativas** = cadastro ativo, no momento da consulta (não depende do período).
  - `meta_mensal`: uma meta por `mes_referencia` (AAAA-MM), definida e alterada pela equipe; sem meta no mês, os indicadores funcionam e a meta aparece como não definida.
  - A doadora vê só a meta do mês e o total captado pelo BLH (UC23), nunca dados de outras doadoras. Os demais indicadores são só da equipe.
- RN — Banner de campanha (UC20, decisão da autora em 2026-10-11): frase obrigatória e link de imagem opcional (`imagem_url`, sem envio de arquivo). Um banner atual: publicar um novo desativa o anterior; "remover" só marca `ativo = false`, sem excluir. A doadora vê o banner ativo na Home.
- RN — Certificado de doadora (UC21): emitido só pela equipe, a partir do cadastro, com nome, matrícula, período de doação e volume total doado (soma do volume das coletas de leite realizadas), para impressão e assinatura manual do responsável técnico.
- RN — Cadastrar administrador (UC22, decisão da autora em 2026-10-11): só a equipe cria; informa nome, e-mail e uma senha inicial (mínimo 8 caracteres), passada pessoalmente. Sem edição nem desativação de contas (conta compartilhada, sem coluna `ativo`).

## LGPD

- RN — A base legal para tratamento de dados é "tutela da saúde" (art. 11, II, f da LGPD), não consentimento — não implementar checkbox de consentimento; usar aviso de privacidade em linguagem simples.

## Pedidos da equipe do BLH na apresentação (decisões da autora em 2026-11-19)

- RN — **Coleta com exames a atualizar**: mães recém-cadastradas que só começam a doar quando o bebê já está maior podem estar com os exames da gestação vencidos. A equipe pode **liberar** kit e coleta para uma doadora **ativa e pendente** (botão "Liberar coleta com exames a atualizar", campo `coleta_com_exames_a_atualizar`). As demais pendentes continuam bloqueadas, porque ainda não foram analisadas. Não apta nunca é liberada. A liberação não muda a aptidão nem preenche a matrícula (regra 3). Ela desliga sozinha quando a equipe define a aptidão (apta ou não apta) e na reativação. Decisão da autora em 2026-11-23 (auditoria): o bloqueio do "aproveitado" olha a aptidão **no momento do resultado do laboratório**, não no dia da coleta. Se os exames de uma doadora apta vencerem entre a coleta e a pasteurização, o leite também espera a nova validação; o caso é raro e fica assim.
  - O leite coletado nessa situação fica guardado: o laboratório **não pode marcar "aproveitado"** (422) enquanto a doadora não estiver apta. O descarte continua sendo registrado manualmente pela equipe (não é automático quando ela fica não apta). A coleta em aberto mostra o aviso `exames_a_atualizar`.
- RN — **Validade de 15 dias do leite**: depois de receber o kit, a doadora informa no app o dia em que começou a guardar o leite (`data_inicio_frasco`, não pode ser antes da entrega do kit nem no futuro). A tela inicial mostra até quando o leite vale (início + 15 dias) e quantos dias faltam. A rotina diária manda a notificação automática `validade_leite` **3 dias antes** (no 12º dia), uma por frasco. Quando a equipe registra a coleta de leite, a data volta a null (próximo frasco) e a "Data da 1ª ordenha" do registro já vem preenchida com ela.
- RN — Registro da coleta: o campo "Nº do atendimento" foi retirado (coluna `numero_atendimento` removida) e o rótulo da caixa passou a ser só "Nº da caixa".
- Trabalho futuro (não implementar agora): perfil de médico que só consulta se os exames da doadora estão aptos ou não.

## Agendamento fora da rota (decisão da autora em 2026-11-20)

- RN — Exceção à RN01: em feriado, ponto facultativo ou outro impedimento, a **equipe** pode agendar ou remarcar uma visita fora do dia e do período da rota, marcando "Agendar fora da rota" e informando o **motivo** (obrigatório, até 200 caracteres). O motivo fica gravado na coleta (`motivo_fora_da_rota`) e vai na notificação de agendamento da doadora ("Fora do dia de costume da rota: ..."). Sem motivo, fora da rota continua sendo **422**. As outras regras continuam valendo com o motivo (sem data no passado, sem período de hoje já encerrado). Se o dia escolhido já está na rota, o motivo é ignorado. Pedir outra data ou remarcar dentro da rota limpa o motivo. A doadora não agenda, então não usa a exceção.
- RN — Doadora **não apta** (decisão da autora em 2026-11-20): a tela inicial dela mostra um texto neutro ("Aguardando contato da equipe"), sem pedir que reenvie documentos, porque "não apta" pode ser algo a corrigir ou um impedimento definitivo (por exemplo, exame reagente). Quem explica o motivo é a equipe do BLH, pessoalmente ou por telefone; o app não modela o impedimento definitivo.
- RN — Pendência que dá para corrigir (foto ilegível, data errada, exame vencido) não é "não apta": a equipe mantém "Em análise" (pendente) e manda a mensagem opcional pedindo o reenvio; a doadora continua vendo "Em análise" e reenvia os documentos. "Não apta" fica para impedimento, com mensagem obrigatória. O selo de situação mostra "Não apta" (antes "Pendências nos exames", que sugeria algo a corrigir).
- RN — Tipos de frasco (decisão da autora em 2026-11-20, pedido da equipe do BLH): **Vidro Nescafé**, **Pote Maionese** e **Saco** (`vidro_nescafe`, `pote_maionese`, `saco`); "plástico" e "vidro" deixaram de existir (registros antigos convertidos: vidro → vidro_nescafe, plástico → saco).
- RN — "Pediu outra data" (decisão da autora em 2026-11-20): quando a doadora toca em "Não posso nesse dia", a coleta guarda o momento (`pediu_outra_data_em`) e a equipe vê o selo amarelo "Pediu outra data" na agenda e no detalhe da visita, até reagendar. A doadora não vê o selo.


## Decisões da autora em 2026-11-23 (auditoria, etapa 2)

- RN — **Cidades atendidas**: o cadastro só aceita Rio Grande/RS (coleta em casa), Pelotas/RS (postos de coleta) e São José do Norte/RS (hidroviária de Rio Grande). Outra cidade é 400. A mesma lista do app; no backend fica em `coletas/rotas.ts` (`CIDADES_ATENDIDAS`).
- RN — **Renovação da validade dos exames**: salvar "apta" renova os 6 meses quando a doadora ainda não estava apta ou quando enviou documento em um dia **posterior** ao da última validação. Confirmar "apta" de novo sem exame novo mantém a data.
- RN — **Doadora arquivada não recebe aptidão**: definir a aptidão de cadastro arquivado é 422 ("reative o cadastro antes"), como no agendamento.
- RN — **Visitas da equipe**: uma visita de cada tipo em aberto (solicitada ou agendada) por doadora; a segunda é 409. Coleta de leite agendada pela equipe exige o kit entregue, como no pedido da doadora (422).
- RN — **Posto de entrega**: não é conferido com a cidade da doadora; ela pode entregar em qualquer posto.
- RN — **Data da coleta registrada**: não pode ser anterior ao dia em que a visita foi pedida (400). Registrar com atraso continua permitido.
- RN — **Frasco descartado na coleta** (sujidade, cabelo etc.) vai fora: nunca pode ser marcado "aproveitado" no laboratório (422).
- RN — **Correção da data do frasco**: o momento em que a doadora informa a data fica em `inicio_frasco_informado_em`; o aviso dos 15 dias só conta como enviado se saiu depois disso. Corrigir a data faz o aviso valer para a data nova, sem apagar notificações antigas.
- Técnico — ids da URL e inteiros dos DTOs têm limite máximo (coluna Int do banco, quilometragem até 7 dígitos etc.): fora do limite é 400 com mensagem, nunca 500.
- Técnico — **Limite de tentativas por conta** (decisão da autora em 2026-11-23): no Render, o IP vem do cabeçalho `X-Forwarded-For`, que pode ser forjado; testado na API publicada, trocar esse cabeçalho a cada tentativa burlava os limites por IP. Além deles, há um limite só pela conta (e-mail ou CPF), sem o IP: login 10 a cada 15 minutos (bloqueio de 15 minutos) e primeiro acesso 5 por hora por CPF (bloqueio de 1 hora). Efeito colateral aceito: quem errar de propósito a senha de uma conta (inclusive a da equipe) a deixa bloqueada por esse tempo, sem acessá-la. O limite geral por IP continua burlável no Render.

## Decisões da autora em 2026-11-24

- RN — **Código de acesso** (sugestão do orientador, desenho decidido pela autora): o primeiro acesso de quem foi cadastrada pela equipe e o "Esqueci minha senha" usam o mesmo caminho. A equipe confirma quem está pedindo (pessoalmente ou pela conversa no WhatsApp do Teleamamentação, (53) 3233-8880, aberto pelo botão "Pedir código pelo WhatsApp" do app, com mensagem pronta sem CPF) e gera, no detalhe da doadora, um código de 6 números (`POST /doadoras/:id/codigo-acesso`, só equipe). O código vale 24 horas e uma vez; fica no banco só como hash bcrypt (`codigo_acesso_hash`, `codigo_acesso_expira_em`) e aparece só uma vez, na tela da equipe. Gerar outro substitui o anterior. Em "Criar senha", a doadora informa CPF + código + senha nova (`POST /auth/primeiro-acesso`): a senha é gravada e o código apagado na mesma transação. A senha antiga continua valendo até ela usar o código. CPF inexistente, código errado e código vencido têm a mesma resposta (401). Conta criada pelo Google e cadastro arquivado não recebem código (422). Substitui a confirmação por data de nascimento, que outras pessoas podem saber. Limite de tentativas: 5 por hora por CPF.
