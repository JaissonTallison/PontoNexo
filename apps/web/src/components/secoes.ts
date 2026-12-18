/**
 * Textos de cada tela do painel: a frase curta abaixo do título (`description`) e a explicação
 * de como a tela funciona (`help`), reunida na página Ajuda e explicações.
 */
export interface Secao {
  /** nome da tela na Ajuda (a página pode mostrar outro título, como o nome do funcionário) */
  helpTitle: string;
  description: string;
  help: string;
}

const s = (helpTitle: string, description: string, help: string): Secao => ({ helpTitle, description, help });

export const SECAO = {
  inicio: s(
    'Hoje',
    'O que precisa de você e como está cada funcionário agora.',
    'Hoje mostra, primeiro, o que espera uma decisão sua (pedidos de ajuste, marcações fora do comum, mês para fechar). Depois, cada funcionário com a situação de agora, como veio do app: trabalhando, em pausa, ainda não marcou ou de folga, com o local e a distância da última marcação. Enquanto faltar algo na configuração, "Primeiros passos" mostra o próximo passo.',
  ),
  funcionarios: s(
    'Funcionários',
    'Cadastro, contrato, horário e acesso ao app de cada pessoa.',
    'Cada pessoa tem uma ficha com contrato, horário, locais onde pode marcar o ponto e o acesso ao app. Use "Novo funcionário" para o cadastro guiado. Clique no nome para abrir a ficha.',
  ),
  novoFuncionario: s(
    'Novo funcionário',
    'Cadastro guiado, uma etapa de cada vez.',
    'São 5 etapas curtas: dados, contrato, horário, local e acesso. O cadastro é salvo já na primeira; as outras podem ser puladas e completadas depois na ficha do funcionário.',
  ),
  funcionario: s(
    'Ficha do funcionário',
    'Dados, contrato, locais, horário e acesso ao app.',
    'Na ficha você completa o que falta para o funcionário marcar o ponto: contrato, locais autorizados, horário e envio do acesso ao app. Tudo o que muda fica registrado na auditoria.',
  ),
  marcacoes: s(
    'Marcações',
    'Todos os registros de ponto, do jeito que foram feitos.',
    'Aqui estão todas as marcações, como foram feitas no app. Ninguém pode editar ou apagar: se algo estiver errado, o ajuste é feito em "Para decidir" e aparece no espelho. Use os filtros para achar uma pessoa ou um período.',
  ),
  revisar: s(
    'Para decidir',
    'Pedidos de ajuste do app e marcações com algo fora do comum.',
    'Na aba "Pedidos de ajuste" você aprova ou recusa o que o funcionário pediu, como uma marcação esquecida ou uma falta abonada. Na aba "Ocorrências" aparecem marcações fora do local ou feitas sem internet: confira e registre a revisão. Nada é punido automaticamente.',
  ),
  fechamento: s(
    'Fechar o mês',
    'Resumo de todos, fechamento do mês e envio ao contador.',
    'No começo de cada mês, confira o mês anterior aqui. "Fechar o mês de todos" guarda uma fotografia do espelho de cada funcionário; quem tem pedido pendente fica de fora até você decidir. Depois, exporte a planilha para o contador.',
  ),
  documentos: s(
    'Documentos',
    'Tudo o que se imprime ou guarda, no formato da lei.',
    'Escolha o período e o funcionário (ou todos) e abra o documento: espelho de ponto (Portaria 671, art. 84), relatório de marcações com NSR, local e origem, comprovantes assinados em PDF e o acordo escrito do contrato (LC 150). Cada documento abre numa aba nova; use Imprimir ou "Salvar como PDF" do navegador. No alto, o fechamento do mês.',
  ),
  espelho: s(
    'Espelho por funcionário',
    'O mês de uma pessoa, dia a dia, pronto para imprimir.',
    'Escolha o funcionário e o mês para ver, dia a dia, o horário previsto, as marcações, as horas trabalhadas e os ajustes. "Espelho para imprimir" abre o espelho de ponto oficial (o mesmo que o funcionário recebe no app), com os campos de assinatura: imprima ou salve em PDF.',
  ),
  locais: s(
    'Casa e regra do ponto',
    'Onde o funcionário pode marcar o ponto e a área de cada local.',
    'Cadastre a casa e outros lugares de trabalho. A área (cerca) é o círculo no mapa: a marcação feita dentro dele conta como feita no local. Comece com 100 metros e ajuste se o sinal do celular variar muito.',
  ),
  escalas: s(
    'Horários e feriados',
    'Dias e horários de trabalho, e os feriados do ano.',
    'O horário diz em que dias e horas cada funcionário trabalha. Ele serve para os lembretes no celular e para calcular atrasos e horas extras. Na aba Feriados, confira e acrescente os feriados da sua cidade.',
  ),
  configuracoes: s(
    'Dados da casa',
    'Nome, endereço e fuso horário que saem nos documentos.',
    'Confira os dados da casa que aparecem nos comprovantes e no espelho do mês. Aqui você também baixa uma cópia de todos os dados.',
  ),
  privacidade: s(
    'Privacidade (LGPD)',
    'Pedidos dos funcionários sobre os próprios dados e prazos de guarda.',
    'Aqui chegam os pedidos dos funcionários sobre os próprios dados: ver, corrigir ou receber uma cópia. O prazo de resposta é de 15 dias. Mais abaixo, por quanto tempo cada tipo de dado fica guardado.',
  ),
  conta: s(
    'Minha conta',
    'Senha, avisos e aparelhos conectados.',
    'Troque sua senha, ligue os avisos neste aparelho para saber na hora quando chega um pedido de ajuste e veja em quais aparelhos sua conta está aberta.',
  ),
} satisfies Record<string, Secao>;
