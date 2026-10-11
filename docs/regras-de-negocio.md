# Regras de Negócio Consolidadas — App BLH

Resumo das regras que já foram decididas ao longo do TCC (requisitos, casos de uso, modelo relacional). Serve de referência única durante a implementação, para que nenhum módulo adote regra diferente da que já foi validada com a equipe do BLH.

## Cadastro e status da doadora

- RN — Existem dois campos de status independentes: `statusCadastro` (controlado só pela equipe: ativo/arquivado) e `statusAptidao` (controlado pela lógica de revalidação de exames: pendente/apta/não apta). Nunca misturar os dois em um único campo.
- RN — `matricula` só é preenchida quando a equipe aprova o cadastro; enquanto pendente, permanece `null`. `matricula` e `cpf` são únicos.
- RN — A cada 6 meses, os exames devem ser revalidados; essa regra altera apenas `statusAptidao`, nunca `statusCadastro` (inativação/reativação é um fluxo separado, sempre com envolvimento da equipe).
- RN — A doadora pode solicitar a própria inativação (RF28): isso arquiva o cadastro preservando matrícula e histórico (sem excluir), e é reversível por reativação feita pela equipe (UC15), que exige reenvio de exames atualizados e nova validação de aptidão.
- RN — Doadora com `statusCadastro = arquivado` não acessa o app: o login é recusado mesmo com a senha correta, e sessões já abertas deixam de valer. O acesso volta com a reativação feita pela equipe (UC15). O bloqueio depende só de `statusCadastro`. Doadora com `statusAptidao = nao_apta` continua acessando, porque precisa ver a mensagem da equipe sobre as pendências (UC16).
- RN — `senha_hash` é opcional (nullable), pois a doadora pode se autenticar só por conta Google (RF27). Doadora já cadastrada que nunca acessou o app pode criar senha confirmando CPF + data de nascimento, sem repetir o cadastro completo.
  - Login com Google (RF27, decisão da autora em 2026-10-11): só para doadora (a conta da equipe é compartilhada e entra com senha; Google com o e-mail da equipe é 403). O backend confere o token com o Google (assinatura, validade e se foi emitido para o app) e liga a conta Google ao cadastro pelo **e-mail confirmado pelo Google**. Cadastro arquivado é 403, como no login com senha. E-mail sem cadastro: o app abre o cadastro normal, com nome e e-mail do Google e sem senha; o e-mail do cadastro precisa ser o da conta Google (400) e a conta fica com `senha_hash` nula.
- RN — `distancia_km_blh` é recalculada via chamada a serviço externo de geocodificação sempre que o endereço é gravado — não recalcular a cada consulta.

## Conta administrativa (equipe)

- RN — Conta de equipe é única e compartilhada entre a equipe do BLH (decisão explícita após feedback da equipe). Não há coluna `ativo` em `profissional_blh`: quando necessário, uma nova linha é inserida para uma conta administrativa adicional, em vez de desativar uma existente.
- RN — Emissão de certificado é operação exclusiva da equipe — não existe fluxo de solicitação pela doadora.

## Documentos e aptidão

- RN — Arquivos de documento/exame são armazenados diretamente na coluna `arquivo` (`bytea`) do PostgreSQL nesta primeira versão (MVP); é uma decisão consciente com trade-off de escalabilidade, não um erro a corrigir sem necessidade.
- RN — Acesso a `documento_exame` e `historico_saude` é restrito à equipe autenticada (dado sensível, RNF08) — nunca expor essas rotas para consulta pública ou para a própria doadora fora do necessário.
- RN — `historico_saude` é tabela separada de `doadora` (um-para-um) justamente para isolar dado clínico sensível.

## Comunicação e notificações

- RN — Quando a doadora é considerada **não apta**, a explicação das pendências é feita via mensagem manual da equipe (UC16 — tabela `mensagem`), não por uma notificação automática. O enum `notificacao.tipo` (`cadastro_aprovado`, lembrete de véspera, lembrete no dia, agradecimento pós-coleta, nova mensagem no chat, entrega de kit, resultado laboratorial, vencimento de exames) não tem — e não deve ganhar — um tipo de "reprovação", porque a explicação precisa de texto livre.
- RN — `notificacao.enviada_por` é FK opcional para `profissional_blh`: nula em notificações automáticas, preenchida só nas manuais.
- RN — Detalhamento do módulo de comunicação (decisões da autora em 2026-10-11, com base no TCC):
  - Mensagens (UC16): cada conversa é de uma doadora. A doadora só lê e escreve na dela (403); a equipe, em qualquer uma, e a mensagem fica sempre ligada à doadora da URL. Mensagem vazia (ou só espaços) é 400. Doadora inexistente é 404.
  - `mensagem.profissional_blh_id` é obrigatório: quando a doadora escreve, usa a conta única da equipe.
  - Quando a equipe escreve, a doadora recebe a notificação automática `nova_mensagem`. A mensagem é gravada antes e fora de transação: se a notificação falhar, a mensagem continua salva.
  - Mensagens de doadoras não geram notificação (a `notificacao` sempre tem uma doadora como destinatária): a equipe vê pelo **contador de não lidas** (`mensagem.lida`). Abrir a conversa marca como lidas só as mensagens do outro lado.
  - Aviso em grupo (RF18/UC13): notificação `manual` com `enviada_por` preenchido, para as doadoras **ativas e aptas** (todas, ou só quem tem coleta agendada num dia), com filtro opcional de bairro. Grupo sem ninguém é 422.
  - Modelos de mensagem (RF14) são textos fixos no backend que a equipe edita antes de enviar.
  - Lembretes (UC13): rotina diária às 7h (horário de Brasília) e também ao ligar a API. Coleta agendada hoje gera `lembrete_dia`; amanhã, `lembrete_vespera`. Só doadoras com cadastro ativo. No máximo um lembrete de cada tipo por doadora por dia (rodar de novo não repete).
  - Orientações (UC05): conteúdo fixo no backend, sem tabela, baseado nas Normas Técnicas da rBLH/Fiocruz (NT 12.21, 16.21, 17.21, 18.21 e 19.21), com a norma citada em cada seção. Rota pública (sem dado pessoal).

## Coletas

- RN01 — O agendamento de coleta deve respeitar a combinação entre bairro, dia da semana e período já definida (regra de roteirização da equipe) — agendar fora dessa combinação é violação de regra de negócio (422), não erro de validação simples.
- RN — Estado `solicitada` = disponibilidade informada pela doadora, aguardando agendamento; `agendada`, `realizada`, `cancelada` são as etapas seguintes.
- RN — `endereco` e `bairro` são duplicados em `coleta` (mesmo já existindo no cadastro da doadora) para preservar o endereço efetivamente usado naquele agendamento — uma alteração posterior no cadastro da doadora não deve alterar o histórico de coletas já realizadas.
- RN — Cada coleta efetivamente realizada gera exatamente um `registro_coleta` (um-para-um). Campos de volume, frasco, armazenamento (`freezer`, `gaveta`, `numero_caixa`) e conformidade só se aplicam quando `tipo = coleta_leite`; quando `tipo = entrega_kit`, o registro é gerado sem esses campos.
- RN — `resultado_laboratorio` (`aguardando`/`aproveitado`/`descartado`) é preenchido em momento posterior ao registro da coleta, quando a equipe conclui a análise de acidez pós-pasteurização (UC17) — não é preenchido no momento da coleta.
- RN01 detalhada (decisão da autora em 2026-10-06, com base no TCC e no protótipo):
  - Domiciliar, bairros da rota periférica (por enquanto **Quinta** e **Povo Novo**; as "adjacências" serão confirmadas com o BLH): só **sexta de manhã**.
  - Domiciliar, demais bairros de Rio Grande: só **segunda ou quarta à tarde**.
  - Posto **hidroviária** (doadoras de São José do Norte): só **sexta à tarde**.
  - Postos **BLH HU-FURG**, **HE-UFPel** e **UCPel**: qualquer dia e período (HE-UFPel e UCPel recebem todos os dias; no BLH, o horário é combinado com a equipe).
  - Comparação de bairro ignora maiúsculas, acentos e espaços extras, mas é exata ("Quintana" não é "Quinta").
- RN — Coleta **domiciliar só em Rio Grande**; doadoras de Pelotas e São José do Norte entregam num posto (422).
- RN — A doadora só informa disponibilidade (UC04) se estiver **apta** e com a **entrega do kit registrada** (coleta `entrega_kit` realizada); 422 caso contrário.
- RN — Uma coleta de leite **em aberto** (solicitada ou agendada) por doadora: um segundo pedido é 409 (evita pedido duplicado; para mudar, ela fala com a equipe).
- RN — Visitas só são agendadas para doadora **apta** e com cadastro **ativo** (422).
- RN — Agendar/cancelar/registrar coleta **cancelada** ou **realizada** é 409 (conflito com a situação atual). Data de agendamento no passado é 422.
- RN — Notificações automáticas da coleta (sem `enviada_por`): `confirmacao` (agendada/remarcada), `cancelamento`, `kit_entregue`, `agradecimento` (coleta de leite registrada) e `resultado_laboratorio` (só quando o resultado muda). Lembretes de véspera e do dia: ver "Comunicação e notificações".

## Logística

- RN — `relatorio_rota` é independente de `coleta` (não é FK direta) e se relaciona 1-para-N com `caixa_termica`, permitindo mais de uma caixa térmica por rota.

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

## LGPD

- RN — A base legal para tratamento de dados é "tutela da saúde" (art. 11, II, f da LGPD), não consentimento — não implementar checkbox de consentimento; usar aviso de privacidade em linguagem simples.
