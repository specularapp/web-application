import { company } from "@/lib/company";

/**
 * As instruções de exclusão de dados: como pedir, o que acontece com os dados do WhatsApp e do Instagram e onde
 * acompanhar um pedido que chegou pela Meta. É a página que vai no campo "Instruções de exclusão de dados" dos apps.
 */
export function DataDeletion() {
  return (
    <>
      <h2>Como pedir a exclusão</h2>
      <p>Você pode pedir a exclusão dos seus dados por qualquer um destes caminhos:</p>
      <ol>
        <li>
          <strong>Por e-mail</strong>: escreva para <a href={`mailto:${company.privacy}?subject=Exclus%C3%A3o%20de%20dados`}>{company.privacy}</a>{" "}
          com o assunto &quot;Exclusão de dados&quot;, a partir do e-mail da conta. Confirmamos o pedido em até 15 dias e concluímos a exclusão
          em até 30 dias.
        </li>
        <li>
          <strong>Desconectando os canais</strong>: no sistema, em Configurações, Integrações, Canais, desconecte o WhatsApp ou o Instagram. Na
          hora apagamos o token de acesso e deixamos de receber mensagens daquele canal.
        </li>
        <li>
          <strong>Pelo Facebook ou pelo Instagram</strong>: remova o app da {company.name} em Configurações e privacidade, Integrações comerciais
          (Facebook) ou em Configurações, Apps e sites (Instagram). A Meta nos avisa, apagamos o acesso e, se você pedir a exclusão por lá,
          recebe um código para acompanhar o pedido.
        </li>
      </ol>

      <h2>O que é apagado</h2>
      <ul>
        <li>Tokens de acesso e a ligação com a conta do WhatsApp Business ou do Instagram.</li>
        <li>Conversas, mensagens, mídias e contatos recebidos pelo canal.</li>
        <li>Dados de perfil e da conta, quando o pedido é de exclusão da conta inteira.</li>
      </ul>
      <p>
        Guardamos apenas o que a lei manda manter, como registros fiscais e financeiros (até 5 anos) e registros de acesso (6 meses), e depois
        os apagamos.
      </p>

      <h2>Dados cadastrados por uma equipe</h2>
      <p>
        Se você é cliente ou contato de uma equipe que usa a {company.name}, essa equipe é a responsável pelos seus dados. Fale com ela, ou
        escreva para nós, que encaminhamos o pedido.
      </p>

      <h2>Acompanhar um pedido</h2>
      <p>
        Quando o pedido chega pela Meta, você recebe um código de confirmação e um endereço no formato{" "}
        <code>{company.site}/exclusao-de-dados/status?codigo=…</code>, onde vê a situação do pedido a qualquer momento.
      </p>
    </>
  );
}
