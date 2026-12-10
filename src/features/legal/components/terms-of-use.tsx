import { company, companyLines } from "@/lib/company";

/** Os termos de uso da Specular, com as regras de uso do WhatsApp e do Instagram que a Meta pede para constar. */
export function TermsOfUse() {
  const identity = companyLines();
  return (
    <>
      <h2>1. Aceitação</h2>
      <p>
        Estes termos regem o uso da {company.name}, disponível em <a href={company.app}>{company.app.replace("https://", "")}</a>
        {identity.length > 0 ? `, oferecida por ${identity.join(", ")}` : ""}. Ao criar uma conta ou usar o sistema, você concorda com estes
        termos e com a <a href="/privacidade">Política de Privacidade</a>.
      </p>

      <h2>2. O serviço</h2>
      <p>
        A {company.name} reúne em um só lugar a gestão de clientes, oportunidades, orçamentos, contratos, cobranças, projetos, portfólio e o
        atendimento por WhatsApp, Instagram e e-mail. Novas funções podem entrar e outras podem mudar ou sair, sempre com aviso quando afetarem
        o seu uso.
      </p>

      <h2>3. Conta e acesso</h2>
      <ul>
        <li>Você precisa ter pelo menos 18 anos e informar dados verdadeiros.</li>
        <li>Você é responsável pela sua senha e por tudo o que é feito com a sua conta. Recomendamos ativar a verificação em duas etapas.</li>
        <li>Quem administra a equipe define quem tem acesso e com qual papel.</li>
      </ul>

      <h2>4. Planos, pagamento e cancelamento</h2>
      <p>
        Os planos pagos são cobrados de forma recorrente pela Stripe, no valor e na periodicidade mostrados na contratação. Você pode cancelar a
        qualquer momento pelo próprio sistema, e o acesso segue até o fim do período já pago. Valores pagos não são reembolsados, exceto quando a
        lei exigir.
      </p>

      <h2>5. Uso aceitável</h2>
      <p>Não é permitido usar a {company.name} para:</p>
      <ul>
        <li>enviar spam ou mensagens a quem não pediu para receber contato;</li>
        <li>praticar fraude, golpe, assédio ou divulgar conteúdo ilegal;</li>
        <li>violar direitos de terceiros, incluindo direitos autorais e dados pessoais;</li>
        <li>tentar acessar dados de outras equipes, burlar limites ou atrapalhar o funcionamento do sistema.</li>
      </ul>

      <h2>6. WhatsApp e Instagram</h2>
      <p>
        Ao conectar o WhatsApp Business ou o Instagram, a equipe também se compromete a seguir os termos e as políticas da Meta, incluindo a
        Política de Mensagens do WhatsApp Business, a Política Comercial do WhatsApp e os Termos da Plataforma da Meta. Em especial:
      </p>
      <ul>
        <li>só iniciar conversa com quem deu permissão (opt-in) e respeitar quem pedir para não receber mais mensagens;</li>
        <li>fora da janela de 24 horas, usar apenas modelos de mensagem aprovados pela Meta;</li>
        <li>oferecer sempre um caminho para a pessoa falar com um atendente humano quando usar automações;</li>
        <li>não usar os dados das conversas para outros fins que não o atendimento da própria equipe.</li>
      </ul>
      <p>
        A disponibilidade desses canais depende da Meta. Bloqueios, limites de envio ou mudanças feitas por ela não são de responsabilidade da{" "}
        {company.name}.
      </p>

      <h2>7. Seus dados</h2>
      <p>
        Os dados que a equipe cadastra pertencem a ela. A {company.name} os trata só para prestar o serviço, como operadora, conforme a{" "}
        <a href="/privacidade">Política de Privacidade</a>. A equipe pode exportá-los e pedir a exclusão a qualquer momento, como explicado em{" "}
        <a href="/exclusao-de-dados">Exclusão de dados</a>.
      </p>

      <h2>8. Disponibilidade e suporte</h2>
      <p>
        Trabalhamos para manter o sistema disponível o tempo todo, mas podem ocorrer interrupções para manutenção ou por falhas de terceiros. O
        suporte é feito por <a href={`mailto:${company.support}`}>{company.support}</a>.
      </p>

      <h2>9. Propriedade intelectual</h2>
      <p>
        O sistema, a marca, o código e o design da {company.name} são protegidos por lei. O uso do serviço não transfere nenhum desses direitos.
      </p>

      <h2>10. Responsabilidade</h2>
      <p>
        A {company.name} não responde por decisões tomadas a partir das informações cadastradas pela equipe, nem por perdas causadas por uso
        indevido da conta, por terceiros ou por indisponibilidade de serviços externos, nos limites permitidos pela lei.
      </p>

      <h2>11. Encerramento</h2>
      <p>
        Você pode encerrar a conta quando quiser. Podemos suspender ou encerrar contas que violem estes termos, avisando antes sempre que
        possível.
      </p>

      <h2>12. Mudanças e lei aplicável</h2>
      <p>
        Estes termos podem mudar, e avisamos antes de mudanças relevantes valerem. Eles seguem a lei brasileira, e eventuais conflitos são
        resolvidos no foro do domicílio do cliente quando houver relação de consumo.
      </p>
    </>
  );
}
