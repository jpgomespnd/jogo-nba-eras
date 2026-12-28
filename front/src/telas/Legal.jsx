import { Rodape, Topo } from "../componentes/Moldura.jsx";
import { useIdioma } from "../idioma.js";

// Termos de uso e privacidade, em inglês e português. O texto fica aqui (e não em idioma.js) porque é longo e
// só aparece nestas duas páginas. Atualize ATUALIZADO_EM quando mudar o conteúdo.
const ATUALIZADO_EM = { en: "December 28, 2026", pt: "28 de dezembro de 2026" };
const ISSUES = "https://github.com/jpgomespnd/jogo-nba-eras/issues";

const Link = ({ href, children }) => (
  <a href={href} target="_blank" rel="noreferrer">
    {children}
  </a>
);

const TEXTOS = {
  termos: {
    en: {
      titulo: "Terms of use",
      secoes: [
        ["What this is", <>What If Hoops is an unofficial fan project, made for fun and study. It is not affiliated with, endorsed by, sponsored by or licensed by the NBA, the NBPA, the WNBA or any team. Team and player names are used only to identify who is who.</>],
        ["Stats and simulations", <>Player names and statistics are public historical record, used for information and entertainment. The series, games, box scores and results made by the simulator are fictional: they never happened and are not predictions or official records.</>],
        ["Photos", <>Player photos © NBA, loaded from the NBA's own servers. They belong to the NBA and are shown only to identify each player; this unofficial fan project is not affiliated with the NBA. When there is no NBA photo, we show a free photo from Wikimedia Commons (public domain, CC0, CC BY or CC BY-SA; tap the "i" to see its author and license) or a jersey drawn by us. We do not use NBA or team logos.</>],
        ["Using the site", <>You can play, share your results and link to any page. Please do not use the site to break the law, to attack or overload it, or to pass it off as official.</>],
        ["Open source", <>The code is public on <Link href="https://github.com/jpgomespnd/jogo-nba-eras">GitHub</Link>. The license in the repository says how it can be reused. Data and photos keep their own sources and licenses.</>],
        ["No warranties", <>The site is offered "as is", for free, with no guarantee that it will always be online, accurate or free of errors. Numbers may contain mistakes and may change without notice. We are not responsible for decisions made based on the site, including bets.</>],
        ["Links to other sites", <>Some links lead to other sites (like Wikimedia Commons and GitHub). We do not control them and are not responsible for their content.</>],
        ["Content removal", <>If you own something shown here and want it changed or removed, open an issue on <Link href={ISSUES}>GitHub</Link> and we will look at it quickly.</>],
        ["Changes", <>These terms may change. The date at the top shows the latest version. Brazilian law applies.</>],
      ],
    },
    pt: {
      titulo: "Termos de uso",
      secoes: [
        ["O que é o site", <>O What If Hoops é um projeto de fã não oficial, feito por diversão e estudo. Não tem vínculo, apoio, patrocínio nem licença da NBA, da NBPA, da WNBA ou de qualquer time. Os nomes de times e jogadores servem só para identificar quem é quem.</>],
        ["Estatísticas e simulações", <>Os nomes e as estatísticas dos jogadores são registro histórico público, usados para informação e entretenimento. As séries, jogos, box scores e resultados feitos pelo simulador são fictícios: nunca aconteceram e não são previsões nem registros oficiais.</>],
        ["Fotos", <>Fotos dos jogadores © NBA, carregadas dos servidores da própria NBA. Elas pertencem à NBA e aparecem só para identificar cada jogador; este projeto de fã não oficial não tem vínculo com a NBA. Quando não há foto da NBA, mostramos uma foto livre do Wikimedia Commons (domínio público, CC0, CC BY ou CC BY-SA; toque no "i" para ver o autor e a licença) ou uma camisa desenhada por nós. Não usamos logos da NBA nem dos times.</>],
        ["Uso do site", <>Você pode jogar, compartilhar seus resultados e colocar link para qualquer página. Só não use o site para descumprir a lei, para atacá-lo ou sobrecarregá-lo, nem para apresentá-lo como algo oficial.</>],
        ["Código aberto", <>O código é público no <Link href="https://github.com/jpgomespnd/jogo-nba-eras">GitHub</Link>. A licença do repositório diz como ele pode ser reutilizado. Os dados e as fotos mantêm as fontes e licenças deles.</>],
        ["Sem garantias", <>O site é oferecido "como está", de graça, sem garantia de que vai estar sempre no ar, certo ou sem erros. Os números podem ter erros e podem mudar sem aviso. Não nos responsabilizamos por decisões tomadas com base no site, incluindo apostas.</>],
        ["Links para outros sites", <>Alguns links levam a outros sites (como o Wikimedia Commons e o GitHub). Não controlamos esses sites e não respondemos pelo conteúdo deles.</>],
        ["Remoção de conteúdo", <>Se você é dono de algo que aparece aqui e quer que seja alterado ou retirado, abra uma issue no <Link href={ISSUES}>GitHub</Link> e a gente analisa rápido.</>],
        ["Mudanças", <>Estes termos podem mudar. A data no topo mostra a versão mais recente. Vale a lei brasileira.</>],
      ],
    },
  },
  privacidade: {
    en: {
      titulo: "Privacy",
      secoes: [
        ["In short", <>No sign-up, no cookies, no ads and no tracking across sites. We do not collect your name, email or any personal data.</>],
        ["What stays on your device", <>Your daily game results, streaks and preferences (like language) are saved only in your browser (local storage). They are never sent to us. To erase them, clear this site's data in your browser.</>],
        ["Technical logs", <>The site runs on Cloudflare and the simulator on Render. Like any server, they may record technical data such as IP address, browser and time of access, for security and to keep the service running. We do not use this data to identify anyone.</>],
        ["Visit counts", <>We count visits with <Link href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</Link>, which uses no cookies and does not identify or follow you: we only see totals, like how many people opened each page.</>],
        ["Photos", <>Player photos load from NBA servers (cdn.nba.com) and, when there is no NBA photo, from Wikimedia servers. Both receive the normal request data any website receives. See the <Link href="https://www.nba.com/privacy-policy">NBA privacy policy</Link> and the <Link href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">Wikimedia privacy policy</Link>.</>],
        ["Sharing", <>When you share a result, the text and link go only where you choose to send them. The link carries the game or series, never your data.</>],
        ["Your rights", <>Since we hold no personal data, there is nothing for us to delete. If you have a question about privacy, including your rights under the LGPD or GDPR, open an issue on <Link href={ISSUES}>GitHub</Link>.</>],
        ["Changes", <>If this ever changes (for example, if we add accounts or ads), this page will be updated before that happens.</>],
      ],
    },
    pt: {
      titulo: "Privacidade",
      secoes: [
        ["Em resumo", <>Sem cadastro, sem cookies, sem anúncios e sem rastreamento entre sites. Não coletamos seu nome, e-mail nem nenhum dado pessoal.</>],
        ["O que fica no seu aparelho", <>Os resultados dos jogos diários, as sequências e as preferências (como o idioma) ficam salvos só no seu navegador (armazenamento local). Nada disso é enviado para nós. Para apagar, limpe os dados deste site no navegador.</>],
        ["Registros técnicos", <>O site roda na Cloudflare e o simulador na Render. Como qualquer servidor, eles podem registrar dados técnicos, como endereço IP, navegador e horário de acesso, por segurança e para manter o serviço no ar. Não usamos esses dados para identificar ninguém.</>],
        ["Contagem de visitas", <>Contamos as visitas com o <Link href="https://www.cloudflare.com/web-analytics/">Cloudflare Web Analytics</Link>, que não usa cookies e não identifica nem segue você: só vemos totais, como quantas pessoas abriram cada página.</>],
        ["Fotos", <>As fotos dos jogadores carregam dos servidores da NBA (cdn.nba.com) e, quando não há foto da NBA, dos servidores da Wikimedia. Os dois recebem os dados normais de qualquer acesso a um site. Veja a <Link href="https://www.nba.com/privacy-policy">política de privacidade da NBA</Link> e a <Link href="https://foundation.wikimedia.org/wiki/Policy:Privacy_policy">da Wikimedia</Link>.</>],
        ["Compartilhar", <>Quando você compartilha um resultado, o texto e o link vão só para onde você escolher. O link leva o jogo ou a série, nunca dados seus.</>],
        ["Seus direitos", <>Como não guardamos dados pessoais, não há nada nosso para apagar. Se tiver alguma dúvida sobre privacidade, inclusive sobre seus direitos pela LGPD ou GDPR, abra uma issue no <Link href={ISSUES}>GitHub</Link>.</>],
        ["Mudanças", <>Se isso mudar algum dia (por exemplo, se o site ganhar contas ou anúncios), esta página será atualizada antes.</>],
      ],
    },
  },
};

export default function Legal({ pagina }) {
  const idioma = useIdioma();
  const { titulo, secoes } = TEXTOS[pagina][idioma] ?? TEXTOS[pagina].en;
  return (
    <div className="tela">
      <Topo />
      <main className="conteudo legal">
        <h1 className="chamada-titulo legal-titulo">{titulo}</h1>
        <p className="legal-data">{idioma === "pt" ? `Atualizado em ${ATUALIZADO_EM.pt}` : `Updated ${ATUALIZADO_EM.en}`}</p>
        {secoes.map(([subtitulo, texto]) => (
          <section key={subtitulo} className="legal-secao">
            <h2>{subtitulo}</h2>
            <p>{texto}</p>
          </section>
        ))}
      </main>
      <Rodape />
    </div>
  );
}
