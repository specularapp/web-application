import { LegalTable } from "@/components/layout/legal-page";
import { company, companyLines } from "@/lib/company";

/** A política de privacidade da Specular, pela LGPD, com a parte do WhatsApp e do Instagram que a Meta lê na análise. */
export function PrivacyPolicy() {
  const identity = companyLines();
  return (
    <>
      <h2>1. Quem somos</h2>
      <p>
        A {company.name} é um sistema de gestão para freelancers e agências, disponível em{" "}
        <a href={company.app}>{company.app.replace("https://", "")}</a>. Esta política explica quais dados pessoais tratamos, para quê, com quem
        compartilhamos e como você exerce os seus direitos, nos termos da Lei Geral de Proteção de Dados (Lei nº 13.709/2018, LGPD).
      </p>
      {identity.length > 0 && <p>{identity.join(". ")}.</p>}
      <p>
        Encarregado e contato para assuntos de privacidade: <a href={`mailto:${company.privacy}`}>{company.privacy}</a>.
      </p>

      <h2>2. A quem esta política se aplica</h2>
      <ul>
        <li>
          <strong>Usuários do sistema</strong>: as pessoas que criam conta e trabalham em uma equipe. Para esses dados, a {company.name} é a
          controladora.
        </li>
        <li>
          <strong>Clientes e contatos das equipes</strong>: as pessoas que cada equipe cadastra ou atende pelo sistema (orçamentos, contratos,
          cobranças, conversas). Para esses dados, a equipe é a controladora e a {company.name} atua como operadora, tratando os dados só
          para prestar o serviço a ela.
        </li>
      </ul>

      <h2>3. Dados que tratamos</h2>
      <ul>
        <li>Dados de conta: nome, e-mail, telefone, foto e a senha, guardada apenas de forma criptografada pelo provedor de autenticação.</li>
        <li>Dados da equipe: nome, logotipo, site, e-mail e telefone comerciais e dados fiscais que a equipe informar.</li>
        <li>Dados que a equipe cadastra: clientes, fornecedores, orçamentos, contratos e assinaturas, cobranças, projetos, tarefas e arquivos.</li>
        <li>
          Mensagens do WhatsApp e do Instagram, quando a equipe conecta esses canais: número ou conta conectada, nome e foto de perfil dos
          contatos, conteúdo das mensagens, mídias e status de entrega.
        </li>
        <li>Pagamento da assinatura: processado pela Stripe. Não guardamos número de cartão.</li>
        <li>Dados técnicos: endereço IP, navegador, data e hora de acesso e registros de segurança.</li>
      </ul>

      <h2>4. Para que usamos e com qual base legal</h2>
      <ul>
        <li>Prestar o serviço contratado, incluindo enviar e receber mensagens pelos canais conectados (execução de contrato).</li>
        <li>Proteger contas, prevenir fraudes e manter registros de acesso (legítimo interesse e obrigação legal, Marco Civil da Internet).</li>
        <li>Enviar e-mails do próprio serviço, como confirmação de conta, cobranças e avisos de segurança (execução de contrato).</li>
        <li>Cumprir obrigações legais, fiscais e regulatórias (obrigação legal).</li>
        <li>Comunicações de marketing, apenas com o seu consentimento, que pode ser retirado a qualquer momento.</li>
      </ul>
      <p>Não vendemos dados pessoais e não os usamos para publicidade de terceiros.</p>

      <h2>5. WhatsApp e Instagram (plataformas da Meta)</h2>
      <p>
        A conexão com o WhatsApp Business e com o Instagram é feita pela própria equipe, pelo login oficial da Meta, e pode ser desfeita a
        qualquer momento. Com a autorização dada, a {company.name} acessa apenas o necessário para:
      </p>
      <ul>
        <li>receber as mensagens enviadas à empresa e mostrá-las na caixa de entrada da equipe;</li>
        <li>enviar as respostas escritas pela equipe ou pelas automações que ela configurou, incluindo modelos de mensagem aprovados;</li>
        <li>gerenciar os modelos de mensagem e os dados do número do WhatsApp Business da equipe;</li>
        <li>no WhatsApp com coexistência, sincronizar os contatos e o histórico recente do aplicativo WhatsApp Business, quando a equipe autoriza.</li>
      </ul>
      <p>
        Esses dados são usados só para operar o atendimento da própria equipe, ficam guardados enquanto o canal estiver conectado e não são
        compartilhados com outras equipes nem usados para treinar modelos de inteligência artificial de terceiros. Ao desconectar o canal ou
        remover o acesso pelas configurações do Facebook ou do Instagram, apagamos os tokens de acesso e deixamos de receber mensagens. Os
        pedidos de exclusão feitos pela Meta são atendidos conforme a página <a href="/exclusao-de-dados">Exclusão de dados</a>.
      </p>

      <h2>6. Com quem compartilhamos</h2>
      <p>Usamos fornecedores que tratam dados em nosso nome, sob contrato e só para prestar o serviço:</p>
      <LegalTable>
        <table>
          <thead>
            <tr>
              <th scope="col">Fornecedor</th>
              <th scope="col">Para quê</th>
              <th scope="col">Onde</th>
            </tr>
          </thead>
          <tbody>
            {company.processors.map(([name, purpose, region]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{purpose}</td>
                <td>{region}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LegalTable>
      <p>Também compartilhamos dados quando a lei ou uma ordem de autoridade competente exigir.</p>

      <h2>7. Transferência internacional</h2>
      <p>
        Parte dos fornecedores guarda dados fora do Brasil, principalmente nos Estados Unidos. Essas transferências seguem o artigo 33 da LGPD,
        com cláusulas contratuais e medidas de segurança equivalentes às exigidas no Brasil.
      </p>

      <h2>8. Por quanto tempo guardamos</h2>
      <p>
        Guardamos os dados enquanto a conta estiver ativa. Depois de um pedido de exclusão, apagamos ou anonimizamos os dados em até 30 dias,
        exceto o que a lei manda manter, como registros fiscais e financeiros (até 5 anos) e registros de acesso (6 meses, pelo Marco Civil da
        Internet).
      </p>

      <h2>9. Seus direitos</h2>
      <p>Pela LGPD, você pode pedir a qualquer momento:</p>
      <ul>
        <li>confirmação de que tratamos seus dados e acesso a eles;</li>
        <li>correção de dados incompletos, inexatos ou desatualizados;</li>
        <li>anonimização, bloqueio ou eliminação de dados desnecessários;</li>
        <li>portabilidade a outro fornecedor;</li>
        <li>eliminação dos dados tratados com consentimento e informação sobre com quem compartilhamos;</li>
        <li>revogação do consentimento.</li>
      </ul>
      <p>
        Escreva para <a href={`mailto:${company.privacy}`}>{company.privacy}</a> a partir do e-mail da sua conta. Respondemos em até 15 dias.
        Se os seus dados foram cadastrados por uma equipe que usa a {company.name}, fale também com essa equipe, que é a controladora deles. Você
        também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>10. Segurança</h2>
      <p>
        Usamos conexão criptografada (HTTPS), isolamento dos dados de cada equipe no banco de dados, verificação em duas etapas, assinatura
        digital dos avisos recebidos das plataformas e registros de acesso. Nenhum sistema é totalmente imune, e avisamos os titulares e a ANPD
        em caso de incidente relevante.
      </p>

      <h2>11. Cookies</h2>
      <p>
        Usamos apenas cookies necessários para manter você conectado e guardar preferências, como o tema claro ou escuro. Não usamos cookies de
        publicidade.
      </p>

      <h2>12. Menores de idade</h2>
      <p>O serviço é destinado a maiores de 18 anos e a empresas. Não coletamos dados de crianças de forma intencional.</p>

      <h2>13. Mudanças nesta política</h2>
      <p>Quando esta política mudar de forma relevante, avisamos por e-mail ou dentro do sistema antes de a mudança valer.</p>
    </>
  );
}
