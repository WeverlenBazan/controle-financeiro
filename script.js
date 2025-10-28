// ===============================
// Conexão com o Supabase
// ===============================
const SUPABASE_URL = "https://olvmhoktdchjyfdripfa.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9sdm1ob2t0ZGNoanlmZHJpcGZhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTc4NzY4ODAsImV4cCI6MjA3MzQ1Mjg4MH0.XBhFeaocdmQcN4Xnb8exO9-AtZ3eR8cuCYtztH-FBdI"; // Chave 'anon' (pública)
const supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);


// ===============================
// Proteção de Rota
// ===============================
document.addEventListener("DOMContentLoaded", async () => {
  const { data: { session } } = await supabaseClient.auth.getSession();

  // Adiciona o email do usuário na dashboard se estiver logado
  if (session && document.getElementById("userEmail")) {
    document.getElementById("userEmail").textContent = session.user.email;
  }
  
  // Lista de páginas que não requerem login (públicas)
  const publicPages = ['login.html', 'esqueci_senha.html'];
  const currentPage = window.location.pathname.split('/').pop();

  // Redireciona para a página de login se não houver sessão ativa
  // E a página atual não for uma página pública.
  if (!session && !publicPages.includes(currentPage)) {
    window.location.href = "login.html";
  }
});


// ===============================
// Variáveis de gráficos
// ===============================
let graficoResumo;
let graficoEvolucao;
let graficoDiario;
let graficoGanhos;
let graficoGastos;
let graficoMensal;
let graficoSumarioMensal; // Variável para o novo gráfico

// ===============================
// Salvar dados no Supabase
// ===============================
async function salvarDados(tipo, nf, data, empresa, valor, ddl, obs) {
  let { error } = await supabaseClient.from(tipo).insert([{
    nf: nf,
    data: data,
    empresa: empresa,
    valor: valor,
    ddl: ddl,
    obs: obs
  }]);
  if (error) {
    alert("Erro ao salvar: " + error.message);
  } else {
    alert(`${tipo === "ganhos" ? "Ganho" : "Gasto"} adicionado!`);
    window.location.reload(); // Apenas recarrega a página atual
  }
}

// ===============================
// Eventos dos formulários
// ===============================
document.addEventListener("DOMContentLoaded", () => {
  const formGasto = document.getElementById("form-gasto");
  const formGanho = document.getElementById("form-ganho");

  if (formGasto) {
    formGasto.addEventListener("submit", (e) => {
      e.preventDefault();
      const nf = document.getElementById("nfGasto").value;
      const data = document.getElementById("dataGasto").value;
      const empresa = document.getElementById("empresaGasto").value;
      const valor = parseFloat(document.getElementById("valorGasto").value);
      const ddl = document.getElementById("ddlGasto").value;
      const obs = document.getElementById("obsGasto").value;
      salvarDados("gastos", nf, data, empresa, valor, ddl, obs);
    });
  }

  if (formGanho) {
    formGanho.addEventListener("submit", (e) => {
      e.preventDefault();
      const nf = document.getElementById("nfGanho").value;
      const data = document.getElementById("dataGanho").value;
      const empresa = document.getElementById("empresaGanho").value;
      const valor = parseFloat(document.getElementById("valorGanho").value);
      const ddl = document.getElementById("ddlGanho").value;
      const obs = document.getElementById("obsGanho").value;
      salvarDados("ganhos", nf, data, empresa, valor, ddl, obs);
    });
  }

  // Dashboard
  if (document.getElementById("totalGastos")) {
    // Chamadas iniciais para preencher os dados.
    // O dashboard principal (com filtro) e o resumo mensal (independente)
    // são atualizados separadamente para evitar conflitos.
    atualizarDashboard();
    popularBotoesMeses();
    atualizarGraficoMensalCompleto();
  }

  // Lançamentos
  if (document.getElementById("listaGanhos") && document.getElementById("listaGastos")) {
    exibirLancamentos();
  }
});

// ===============================
// Funções para Agrupamento de Dados
// ===============================

// Agrupa dados por mês e ano
function agruparPorMes(dados) {
  const agrupado = {};
  const nomesMeses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  dados.forEach(item => {
    const data = new Date(item.data);
    const mesAno = `${nomesMeses[data.getMonth()]} ${data.getFullYear()}`;
    const valor = parseFloat(item.valor);

    if (!agrupado[mesAno]) {
      agrupado[mesAno] = 0;
    }
    agrupado[mesAno] += valor;
  });

  return agrupado;
}


// ===============================
// Atualiza resumo e gráficos (depende do filtro)
// ===============================
async function atualizarDashboard(filtroInicio = null, filtroFim = null) {
  let { data: gastos } = await supabaseClient.from("gastos").select("*");
  let { data: ganhos } = await supabaseClient.from("ganhos").select("*");

  if (filtroInicio && filtroFim) {
    gastos = gastos.filter(item => item.data >= filtroInicio && item.data <= filtroFim);
    ganhos = ganhos.filter(item => item.data >= filtroInicio && item.data <= filtroFim);
  }

  const totalGastos = gastos.reduce((acc, item) => acc + parseFloat(item.valor), 0);
  const totalGanhos = ganhos.reduce((acc, item) => acc + parseFloat(item.valor), 0);
  const saldo = totalGanhos - totalGastos;

  document.getElementById("totalGastos").innerText = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalGastos);
  document.getElementById("totalGanhos").innerText = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(totalGanhos);
  document.getElementById("saldo").innerText = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(saldo);

  const datas = [...new Set([...gastos.map(g => g.data), ...ganhos.map(g => g.data)])].sort();
  const valoresGanhos = datas.map(d => ganhos.filter(g => g.data === d).reduce((acc, g) => acc + parseFloat(g.valor), 0));
  const valoresGastos = datas.map(d => gastos.filter(g => g.data === d).reduce((acc, g) => acc + parseFloat(g.valor), 0));

  // Destrói os gráficos existentes para evitar problemas ao atualizar
  if (graficoResumo) graficoResumo.destroy();
  if (graficoEvolucao) graficoEvolucao.destroy();
  if (graficoDiario) graficoDiario.destroy();
  if (graficoGanhos) graficoGanhos.destroy();
  if (graficoGastos) graficoGastos.destroy();

  // --- Gráfico Resumo ---
  const ctxResumo = document.getElementById("graficoResumo").getContext("2d");
  graficoResumo = new Chart(ctxResumo, {
    type: "bar",
    data: {
      labels: ["Ganhos", "Gastos", "Saldo"],
      datasets: [{
        label: "Valores (R$)",
        data: [totalGanhos, totalGastos, saldo],
        backgroundColor: ["#28a745", "#dc3545", "#007bff"]
      }]
    },
    options: { responsive: true, plugins: { legend: { display: false } } }
  });

  // --- Gráfico Evolução ---
  const ctxEvolucao = document.getElementById("graficoEvolucao").getContext("2d");
  graficoEvolucao = new Chart(ctxEvolucao, {
    type: "line",
    data: {
      labels: datas,
      datasets: [
        { label: "Ganhos", data: valoresGanhos, borderColor: "#28a745", fill: false },
        { label: "Gastos", data: valoresGastos, borderColor: "#dc3545", fill: false }
      ]
    },
    options: { responsive: true }
  });

  // --- Gráfico Diário ---
  const ctxDiario = document.getElementById("graficoDiario").getContext("2d");
  graficoDiario = new Chart(ctxDiario, {
    type: "bar",
    data: {
      labels: datas,
      datasets: [
        { label: "Ganhos", data: valoresGanhos, backgroundColor: "#28a745" },
        { label: "Gastos", data: valoresGastos, backgroundColor: "#dc3545" }
      ]
    },
    options: { responsive: true }
  });

  // --- Gráfico de Ganhos por Período (Barras) ---
  const ctxGanhos = document.getElementById("graficoGanhos").getContext("2d");
  graficoGanhos = new Chart(ctxGanhos, {
    type: "bar",
    data: {
      labels: datas,
      datasets: [{
        label: "Ganhos (R$)",
        data: valoresGanhos,
        backgroundColor: "#28a745"
      }]
    },
    options: { responsive: true }
  });

  // --- Gráfico de Gastos por Período (Barras) ---
  const ctxGastos = document.getElementById("graficoGastos").getContext("2d");
  graficoGastos = new Chart(ctxGastos, {
    type: "bar",
    data: {
      labels: datas,
      datasets: [{
        label: "Gastos (R$)",
        data: valoresGastos,
        backgroundColor: "#dc3545"
      }]
    },
    options: { responsive: true }
  });
}

// ===============================
// Atualiza Gráfico Mensal (não depende do filtro)
// ===============================
async function atualizarGraficoMensalCompleto() {
  const { data: gastos } = await supabaseClient.from("gastos").select("*");
  const { data: ganhos } = await supabaseClient.from("ganhos").select("*");

  const ganhosPorMes = agruparPorMes(ganhos);
  const gastosPorMes = agruparPorMes(gastos);

  // Alteração: Ordena os meses em formato AAAA-MM
  const mesesOrdenaveis = [...new Set([...ganhos.map(g => g.data.slice(0, 7)), ...gastos.map(g => g.data.slice(0, 7))])].sort();
  
  const nomesMeses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  // Mapeia os meses ordenados para os nomes de meses para exibição
  const meses = mesesOrdenaveis.map(mesAno => {
    const [ano, mes] = mesAno.split('-');
    return `${nomesMeses[parseInt(mes) - 1]} ${ano}`;
  });
  
  const valoresGanhosMensal = mesesOrdenaveis.map(mesAno => {
    const nomeMes = `${nomesMeses[parseInt(mesAno.split('-')[1]) - 1]} ${mesAno.split('-')[0]}`;
    return ganhosPorMes[nomeMes] || 0;
  });
  
  const valoresGastosMensal = mesesOrdenaveis.map(mesAno => {
    const nomeMes = `${nomesMeses[parseInt(mesAno.split('-')[1]) - 1]} ${mesAno.split('-')[0]}`;
    return gastosPorMes[nomeMes] || 0;
  });

  // Destrói o gráfico existente
  if (graficoMensal) graficoMensal.destroy();

  // Cria o novo Gráfico de Ganhos e Gastos por Mês (Barras Horizontais)
  const ctxMensal = document.getElementById("graficoMensal").getContext("2d");
  graficoMensal = new Chart(ctxMensal, {
    type: "bar",
    data: {
      labels: meses, // Utiliza os meses ordenados para os rótulos
      datasets: [
        {
          label: "Ganhos (R$)",
          data: valoresGanhosMensal,
          backgroundColor: "#28a745"
        },
        {
          label: "Gastos (R$)",
          data: valoresGastosMensal,
          backgroundColor: "#dc3545"
        }
      ]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      scales: {
        x: {
          stacked: true
        },
        y: {
          stacked: true
        }
      },
      plugins: {
        tooltip: {
          callbacks: {
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.x !== null) {
                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.x);
              }
              return label;
            }
          }
        }
      }
    }
  });
}

// ===============================
// Funções para o novo gráfico de resumo mensal com botões
// ===============================
async function popularBotoesMeses() {
  const { data: gastos } = await supabaseClient.from("gastos").select("data");
  const { data: ganhos } = await supabaseClient.from("ganhos").select("data");

  const todasAsDatas = [...gastos.map(g => g.data), ...ganhos.map(g => g.data)];
  
  // Cria um Set para garantir meses únicos no formato 'AAAA-MM'
  const mesesUnicosSet = new Set(todasAsDatas.filter(d => d).map(d => d.slice(0, 7)));

  const nomesMeses = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
  ];

  const mesesFormatados = Array.from(mesesUnicosSet).map(mesAno => {
    const [ano, mes] = mesAno.split('-');
    return {
      value: mesAno,
      label: `${nomesMeses[parseInt(mes) - 1]} ${ano}`
    };
  });
  
  const botoesContainer = document.getElementById("meses-botoes");
  botoesContainer.innerHTML = ''; // Limpa botões existentes

  // Ordena os meses cronologicamente
  mesesFormatados.sort((a, b) => a.value.localeCompare(b.value));

  mesesFormatados.forEach(mes => {
    const button = document.createElement("button");
    button.textContent = mes.label;
    button.value = mes.value; // Atribui o valor 'AAAA-MM' ao botão
    button.classList.add("btn-mes");
    button.onclick = () => mostrarSumarioMensal(button.value, button.textContent);
    botoesContainer.appendChild(button);
  });
}

async function mostrarSumarioMensal(mesSelecionado, nomeMes) {
  if (!mesSelecionado) {
    if (graficoSumarioMensal) {
      graficoSumarioMensal.destroy();
    }
    return; // Não faz nada se nenhum mês for selecionado
  }

  // Busca dados completos para o filtro
  let { data: gastos } = await supabaseClient.from("gastos").select("*");
  let { data: ganhos } = await supabaseClient.from("ganhos").select("*");
  
  // Filtra os dados apenas para o mês selecionado
  const gastosDoMes = gastos.filter(item => item.data.startsWith(mesSelecionado));
  const ganhosDoMes = ganhos.filter(item => item.data.startsWith(mesSelecionado));

  const totalGanhosDoMes = ganhosDoMes.reduce((acc, item) => acc + parseFloat(item.valor), 0);
  const totalGastosDoMes = gastosDoMes.reduce((acc, item) => acc + parseFloat(item.valor), 0);
  const resultadoDoMes = totalGanhosDoMes - totalGastosDoMes;
  
  // Atualiza o valor do card 'Resultado'
  document.getElementById("resultadoDoMesValor").innerText = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(resultadoDoMes);
  
  // Destrói o gráfico anterior, se existir
  if (graficoSumarioMensal) {
    graficoSumarioMensal.destroy();
  }

  // Cria o novo gráfico de resumo mensal
  const ctx = document.getElementById("graficoSumarioMensal").getContext("2d");
  graficoSumarioMensal = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: ['Ganhos', 'Gastos', 'Resultado'],
      datasets: [{
        label: 'Valor (R$)',
        data: [totalGanhosDoMes, totalGastosDoMes, resultadoDoMes],
        backgroundColor: ['#28a745', '#dc3545', '#007bff']
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { display: false },
        title: {
          display: true,
          text: `Resumo de ${nomeMes}`
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              let label = context.dataset.label || '';
              if (label) {
                label += ': ';
              }
              if (context.parsed.y !== null) {
                label += new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(context.parsed.y);
              }
              return label;
            }
          }
        }
      }
    }
  });
}

// ===============================
// Filtro de período
// ===============================
function filtrar() {
  const dataInicio = document.getElementById("dataInicio").value;
  const dataFim = document.getElementById("dataFim").value;
  atualizarDashboard(dataInicio, dataFim);
}

// ===============================
// LANÇAMENTOS (CRUD)
// ===============================
async function exibirLancamentos() {
  let { data: ganhos } = await supabaseClient.from("ganhos").select("*");
  let { data: gastos } = await supabaseClient.from("gastos").select("*");

  const listaGanhos = document.getElementById("listaGanhos");
  const listaGastos = document.getElementById("listaGastos");

  listaGanhos.innerHTML = "";
  listaGastos.innerHTML = "";

  ganhos.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.nf}</td>
      <td>${item.data}</td>
      <td>${item.empresa}</td>
      <td>${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(item.valor)}</td>
      <td>${item.ddl}</td>
      <td>${item.obs}</td>
      <td>
        <button onclick="editarLancamento('ganhos', '${item.id}', '${item.nf}', '${item.data}', '${item.empresa}', ${item.valor}, '${item.ddl}', '${item.obs}')">Editar</button>
        <button onclick="excluirLancamento('ganhos', '${item.id}')">Excluir</button>
      </td>
    `;
    listaGanhos.appendChild(tr);
  });

  gastos.forEach((item) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${item.nf}</td>
      <td>${item.data}</td>
      <td>${item.empresa}</td>
      <td>${new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(item.valor)}</td>
      <td>${item.ddl}</td>
      <td>${item.obs}</td>
      <td>
        <button onclick="editarLancamento('gastos', '${item.id}', '${item.nf}', '${item.data}', '${item.empresa}', ${item.valor}, '${item.ddl}', '${item.obs}')">Editar</button>
        <button onclick="excluirLancamento('gastos', '${item.id}')">Excluir</button>
      </td>
    `;
    listaGastos.appendChild(tr);
  });
}

async function editarLancamento(tipo, id, nf, data, empresa, valor, ddl, obs) {
  const novaNF = prompt("Editar Nº NF:", nf);
  const novaData = prompt("Editar data (AAAA-MM-DD):", data);
  const novaEmpresa = prompt("Editar Empresa:", empresa);
  const novoValor = prompt("Editar valor:", valor);
  const novaDDL = prompt("Editar (DDL) (AAAA-MM-DD):", ddl);
  const novaObs = prompt("Editar Observação:", obs);

  // Função de formatação robusta
  const formatarData = (dataStr) => {
    if (!dataStr) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(dataStr)) return dataStr; // já no formato certo
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(dataStr)) {
      const [dia, mes, ano] = dataStr.split("/");
      return `${ano}-${mes.padStart(2, "0")}-${dia.padStart(2, "0")}`;
    }
    return null;
  };

  const dataFormatada = formatarData(novaData);
  const ddlFormatada = formatarData(novaDDL);

  // Atualiza apenas os campos que o usuário modificou
  const atualizacao = {
    nf: novaNF || nf,
    data: dataFormatada || data,
    empresa: novaEmpresa || empresa,
    valor: novoValor ? parseFloat(novoValor) : valor,
    ddl: ddlFormatada || ddl,
    obs: novaObs || obs
  };

  const { error } = await supabaseClient
    .from(tipo)
    .update(atualizacao)
    .eq("id", id);

  if (error) {
    alert("Erro ao atualizar: " + error.message);
  } else {
    alert("Lançamento atualizado com sucesso!");
    exibirLancamentos(); // Atualiza a tabela imediatamente
  }
}
 
  
async function excluirLancamento(tipo, id) {
  if (confirm("Tem certeza que deseja excluir este lançamento?")) {
    let { error } = await supabaseClient.from(tipo).delete().eq("id", id);
    if (error) {
      alert("Erro ao excluir: " + error.message);
    } else {
      alert("Lançamento excluído!");
      exibirLancamentos();
    }
  }
}

// ===============================
// Lógica de Login (COM CORREÇÃO DO ALERTA)
// ===============================
const loginForm = document.getElementById("login-form");

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("email").value;
    const senha = document.getElementById("senha").value;

    let { data, error } = await supabaseClient.auth.signInWithPassword({
      email: email,
      password: senha,
    });

    if (error) {
      // Se houver erro, a mensagem de erro CONTINUA aparecendo
      console.error("Erro no login:", error.message);
      alert("Erro no login: " + error.message);
    } else {
      // Se o login for bem-sucedido, a mensagem de sucesso foi REMOVIDA
      console.log("Login bem-sucedido!", data.user);
      window.location.href = "dashboard.html"; // Redireciona imediatamente
    }
  });
}

// ===============================
// Lógica de Recuperação de Senha (CORRIGIDA — sem mensagem antes do redirecionamento)
// ===============================
const recuperarForm = document.getElementById("recuperar-form");

if (recuperarForm) {
    recuperarForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const email = document.getElementById("emailRecuperar").value;
        const senha = document.getElementById("senhaLembrada").value;
        
        // Tenta logar com a senha que o usuário lembrou (funciona como uma verificação)
        let { data, error } = await supabaseClient.auth.signInWithPassword({
            email: email,
            password: senha,
        });

        if (error) {
            // Qualquer erro de login (e-mail errado ou senha errada)
            console.error("Tentativa de recuperação falhou:", error.message);
            alert("A senha digitada está incorreta ou o e-mail não foi encontrado. Tente novamente ou clique em 'Não Lembro a Senha'.");
        } else {
            // Senha correta, efetua o login e redireciona imediatamente
            console.log("Senha lembrada e login bem-sucedido!", data.user);
            window.location.href = "dashboard.html"; // Redireciona sem exibir mensagem
        }
    });
}


// Função para o botão "Não Lembro a Senha"
function naoLembrou() {
    alert("Entre em contato com os desenvolvedores para solicitar a recuperação manual de sua senha.");
}

// ===============================
// Lógica de Logout
// ===============================
async function logout() {
  const { error } = await supabaseClient.auth.signOut();
  if (!error) {
    window.location.href = "login.html";
  } else {
    alert("Erro ao sair: " + error.message);
  }
}