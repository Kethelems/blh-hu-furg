# Regras de Negócio Consolidadas — App BLH

Resumo das regras que já foram decididas ao longo do TCC (requisitos, casos de uso, modelo relacional). Serve de referência única durante a implementação, para que nenhum módulo adote regra diferente da que já foi validada com a equipe do BLH.

## Cadastro e status da doadora

- RN — Existem dois campos de status independentes: `statusCadastro` (controlado só pela equipe: ativo/arquivado) e `statusAptidao` (controlado pela lógica de revalidação de exames: pendente/apta/não apta). Nunca misturar os dois em um único campo.
- RN — `matricula` só é preenchida quando a equipe aprova o cadastro; enquanto pendente, permanece `null`. `matricula` e `cpf` são únicos.
- RN — A cada 6 meses, os exames devem ser revalidados; essa regra altera apenas `statusAptidao`, nunca `statusCadastro` (inativação/reativação é um fluxo separado, sempre com envolvimento da equipe).
- RN — A doadora pode solicitar a própria inativação (RF28): isso arquiva o cadastro preservando matrícula e histórico (sem excluir), e é reversível por reativação feita pela equipe (UC15), que exige reenvio de exames atualizados e nova validação de aptidão.
- RN — Doadora com `statusCadastro = arquivado` não acessa o app: o login é recusado mesmo com a senha correta, e sessões já abertas deixam de valer. O acesso volta com a reativação feita pela equipe (UC15). O bloqueio depende só de `statusCadastro`. Doadora com `statusAptidao = nao_apta` continua acessando, porque precisa ver a mensagem da equipe sobre as pendências (UC16).
- RN — `senha_hash` é opcional (nullable), pois a doadora pode se autenticar só por conta Google (RF27). Doadora já cadastrada que nunca acessou o app pode criar senha confirmando CPF + data de nascimento, sem repetir o cadastro completo.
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

## Coletas

- RN01 — O agendamento de coleta deve respeitar a combinação entre bairro, dia da semana e período já definida (regra de roteirização da equipe) — agendar fora dessa combinação é violação de regra de negócio (422), não erro de validação simples.
- RN — Estado `solicitada` = disponibilidade informada pela doadora, aguardando agendamento; `agendada`, `realizada`, `cancelada` são as etapas seguintes.
- RN — `endereco` e `bairro` são duplicados em `coleta` (mesmo já existindo no cadastro da doadora) para preservar o endereço efetivamente usado naquele agendamento — uma alteração posterior no cadastro da doadora não deve alterar o histórico de coletas já realizadas.
- RN — Cada coleta efetivamente realizada gera exatamente um `registro_coleta` (um-para-um). Campos de volume, frasco, armazenamento (`freezer`, `gaveta`, `numero_caixa`) e conformidade só se aplicam quando `tipo = coleta_leite`; quando `tipo = entrega_kit`, o registro é gerado sem esses campos.
- RN — `resultado_laboratorio` (`aguardando`/`aproveitado`/`descartado`) é preenchido em momento posterior ao registro da coleta, quando a equipe conclui a análise de acidez pós-pasteurização (UC17) — não é preenchido no momento da coleta.

## Logística

- RN — `relatorio_rota` é independente de `coleta` (não é FK direta) e se relaciona 1-para-N com `caixa_termica`, permitindo mais de uma caixa térmica por rota.

## Configuração

- RN — `meta_mensal` e `banner_campanha` são registros de configuração atual (singleton por período/estado), sem FK para `doadora`.

## LGPD

- RN — A base legal para tratamento de dados é "tutela da saúde" (art. 11, II, f da LGPD), não consentimento — não implementar checkbox de consentimento; usar aviso de privacidade em linguagem simples.
