# Inventário de criptografia

> Última verificação: 2026-12-19. O teste `service/tests/crypto-inventory.test.ts` falha quando este documento e o código divergem. O comando `npm run crypto:check` (em `service/`) repete o teste de conexão com cada fornecedor.

**Referência:** Microsoft, [Accelerating the transition to stronger cryptography](https://www.microsoft.com/en-us/security/blog/2026/12/18/accelerating-the-transition-to-stronger-cryptography/), 18 de dezembro de 2026. O texto é uma orientação, não uma norma: não existe certificado nem auditoria ligados a ele.

## Por que isso importa agora

Quem grava tráfego cifrado hoje pode abri-lo no futuro, com um computador quântico. O risco está na troca de chaves da conexão. A cifra simétrica de 256 bits, que usamos para guardar credenciais, continua segura.

A resposta é a **troca de chaves híbrida**: um algoritmo clássico (X25519) e um pós-quântico (ML-KEM-768) juntos. Para abrir a conexão, é preciso quebrar os dois.

## Situação por recomendação

| Recomendação da Microsoft | Situação | Como |
|---|---|---|
| Base moderna e atualizada | Atende | Aplicação em nuvem, Node.js 26 fixado em `service/package.json` (a Vercel aplica as correções) |
| Inventário vivo, com fornecedores | Atende | Este documento, o teste e `npm run crypto:check` |
| Trocar algoritmo por configuração | Atende | `ENCRYPTION_ALGORITHM` e `ENCRYPTION_KEYS`, sem mudar código |
| TLS 1.3 em todas as redes | Atende nas conexões que o Forward abre | Mínimo imposto no código. Na entrada do site, a Vercel ainda aceita TLS 1.2 de navegadores antigos |
| Criptografia híbrida pós-quântica | **Parcial** | Pronta do nosso lado. Banco (Supabase) e Inngest ainda não aceitam |
| Limitar a exposição do que não dá para atualizar | Atende no código, com um passo na implantação | Ver "Exceções" |

## Algoritmos do nosso código

Todos ficam em `service/lib/governance/crypto.ts`. Um teste impede o uso em outro arquivo.

| Uso | Algoritmo | Resiste a computador quântico? |
|---|---|---|
| Credenciais de conectores, chaves de modelo e webhook do Slack | `aes-256-gcm` (padrão) ou `chacha20-poly1305` | Sim, chave de 256 bits |
| Tokens de API | SHA-256 de 32 bytes aleatórios | Sim |
| IP de quem preenche o formulário | HMAC-SHA-256, com chave derivada por HKDF | Sim |
| Senhas de usuário | scrypt (better-auth) | Sim, depende da força da senha |
| Assinatura de sessão | HMAC-SHA-256 (better-auth) | Sim |

Não usamos RSA nem curvas elípticas no nosso código. Elas aparecem só nos certificados e na troca de chaves do TLS, que dependem dos fornecedores.

## Fornecedores

Teste feito com uma conexão real, só com a saudação do TLS, sem enviar dado algum.

| Fornecedor | Endereço | Dados que recebe | TLS 1.3 | Troca híbrida |
|---|---|---|---|---|
| Vercel (aplicativo) | `vercel.com` | Tráfego do aplicativo | Aceita | Aceita |
| Vercel AI Gateway | `ai-gateway.vercel.sh` | Textos com dados pessoais mascarados | Aceita | Aceita |
| Anthropic | `api.anthropic.com` | Textos com dados pessoais mascarados | Aceita | Aceita |
| OpenAI | `api.openai.com` | Textos com dados pessoais mascarados | Aceita | Aceita |
| Slack | `hooks.slack.com` | Texto do alerta | Aceita | Aceita |
| Supabase (banco, via pooler) | `aws-0-sa-east-1.pooler.supabase.com` | Dados da empresa | Aceita | **Não aceita** |
| Inngest (API) | `api.inngest.com` | Ids e contagens | Aceita | **Não aceita** |
| Inngest (eventos) | `inn.gs` | Ids e contagens | Aceita | **Não aceita** |

A Vercel [documenta](https://vercel.com/docs/cdn-security/encryption) a troca híbrida ligada por padrão para quem usa TLS 1.3 com Chrome 131, Firefox 132, Safari 26 ou mais novos. A mesma página diz que os certificados que ela emite usam ECDSA P-384, um algoritmo clássico.

O teste da Vercel foi no domínio dela. Repita no domínio do Forward depois do primeiro deploy.

## Regras das conexões

Ficam em `service/lib/governance/tls.ts`:

- **Saída:** TLS 1.3 no mínimo, com o certificado sempre conferido. Vale para modelos, Slack, banco e conectores. Se o ambiente tentar desligar a conferência (`NODE_TLS_REJECT_UNAUTHORIZED=0`), o Forward não inicia. Conferido em 2026-12-19 também no app compilado (`next build` e `next start`): o mesmo `fetch` que aceitava TLS 1.2 antes de o Forward carregar passa a recusar.
- **Banco do Forward:** exige `DATABASE_CA_CERT`, porque o Supabase assina com uma autoridade própria. Um `sslmode=disable` na URL é ignorado.
- **Conectores de clientes:** só `https://`, sem seguir redirecionamento. O Postgres aceita o certificado da CA do cliente.
- **Sem criptografia:** só para a própria máquina (`localhost`). Em produção, os conectores recusam `localhost`.

## Exceções

| Caso | Risco | O que fazemos |
|---|---|---|
| Supabase sem troca híbrida | **Dados de clientes** (amostras de tabelas, transcrições, grafo da operação e relatórios) passam por esta conexão só com a proteção do TLS 1.3. Quem gravar o tráfego hoje poderia abri-lo no futuro, com um computador quântico | Só as credenciais dos conectores viajam também cifradas com AES-256 pelo aplicativo; os dados de clientes, não. Na implantação, obrigue SSL e restrinja os IPs de acesso ao banco (ver `service/DEPLOY.md`) |
| Inngest sem troca híbrida | Baixo: só ids e contagens | Uso opcional. Um teste garante que nenhum dado de cliente vai para lá |
| Navegador antigo com TLS 1.2 | Conexão sem proteção pós-quântica | A documentação da Vercel não mostra como desligar o TLS 1.2 |
| Sistema de cliente sem TLS 1.3 | A conexão é recusada | O cliente atualiza o sistema ou põe um proxy com TLS 1.3 na frente, dentro da própria rede |
| FTP do Ministério do Trabalho (`research/`) | Arquivo alterado no caminho | São dados públicos e não enviamos credencial. O SHA-256 fica registrado, mas só detecta mudança depois do primeiro download |

## Como trocar a chave de criptografia

1. Gere a chave nova: `openssl rand -base64 32`.
2. Mantenha `ENCRYPTION_KEY` e adicione `ENCRYPTION_KEYS=2:<chave nova>`. Faça o deploy. A chave nova passa a gravar, e a antiga continua lendo.
3. Com o deploy novo já no ar, rode `npm run crypto:rotate -- --apply` para regravar. Sem `--apply`, o comando só mostra o que falta.
4. Rode de novo até o comando informar que todas as credenciais usam a chave ativa. Só então remova `ENCRYPTION_KEY`.

Na troca seguinte, use `ENCRYPTION_KEYS=3:<nova>,2:<atual>`.

Para mudar o algoritmo, defina `ENCRYPTION_ALGORITHM` e repita o passo 3. Para o segredo de sessão, use `BETTER_AUTH_SECRETS=2:<novo>,1:<antigo>`. Os usuários precisam entrar de novo.

## Quando revisar

- Ao incluir um fornecedor ou conector.
- Quando `npm run crypto:check` falhar ou mostrar uma mudança.
- A cada trimestre. A Microsoft anunciou uma atualização do plano dela para o fim de janeiro de 2027.
