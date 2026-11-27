const CHAVE_CARRINHO = "patinhas_carrinho_v1";

function carregarCarrinho() {
  try {
    const salvo = localStorage.getItem(CHAVE_CARRINHO);
    if (!salvo) return [];
    const lista = JSON.parse(salvo);
    if (!Array.isArray(lista)) return [];
    return lista.filter((item) => item && typeof item === "object");
  } catch (erro) {
    console.warn("Não foi possível ler o carrinho salvo no navegador.", erro);
    return [];
  }
}

function salvarCarrinho(carrinho) {
  try {
    localStorage.setItem(CHAVE_CARRINHO, JSON.stringify(carrinho));
  } catch (erro) {
    console.warn("Não foi possível salvar o carrinho no navegador.", erro);
  }
}

function formatar(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

async function iniciarLoja() {
  const grid = document.getElementById("grid-quadros");
  const gridGaleria = document.getElementById("grid-galeria");
  const listaCarrinho = document.getElementById("lista-carrinho");
  const totalEl = document.getElementById("total");
  const carrinho = carregarCarrinho();
  const todosQuadros = await carregarQuadros();
  const quadros = todosQuadros.filter((quadro) => !quadro.vendido);

  function renderizarGaleria() {
    gridGaleria.innerHTML = "";
    todosQuadros.forEach((quadro) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        ${htmlFotos(quadro)}
        <h3>${escaparHtml(quadro.nome)}</h3>
        <p>${escaparHtml(quadro.descricao || "Sem descrição cadastrada.")}</p>
      `;
      gridGaleria.appendChild(card);
    });
  }

  function renderizarQuadros() {
    grid.innerHTML = "";
    if (quadros.length === 0) {
      grid.innerHTML = "<p>Nenhum quadro disponível no momento. Confira novamente em breve! 💖</p>";
      return;
    }

    quadros.forEach((quadro) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        ${htmlFotos(quadro)}
        <div class="emoji">${escaparHtml(quadro.emoji || "🎨")}</div>
        <h3>${escaparHtml(quadro.nome)}</h3>
        <p>${escaparHtml(quadro.descricao || "")}</p>
        <p>${formatar(quadro.preco)}</p>
        <button class="btn" data-id="${quadro.id}">Adicionar 💖</button>
      `;
      grid.appendChild(card);
    });
  }

  function renderizarCarrinho() {
    listaCarrinho.innerHTML = "";
    carrinho.forEach((item, index) => {
      const li = document.createElement("li");
      li.innerHTML = `${escaparHtml(item.emoji || "🎨")} ${escaparHtml(item.nome)} — ${formatar(item.preco)}
        <button data-remover="${index}" aria-label="Remover ${escaparHtml(item.nome)} do carrinho" style="border:none;background:none;cursor:pointer;">❌</button>`;
      listaCarrinho.appendChild(li);
    });
    const total = carrinho.reduce((soma, item) => soma + Number(item.preco), 0);
    totalEl.textContent = "Total: " + formatar(total);
  }

  grid.addEventListener("click", (evento) => {
    const botao = evento.target.closest("button[data-id]");
    if (!botao) return;
    const quadro = quadros.find((item) => item.id === Number(botao.dataset.id));
    if (!quadro) return;
    carrinho.push(quadro);
    salvarCarrinho(carrinho);
    renderizarCarrinho();
  });

  listaCarrinho.addEventListener("click", (evento) => {
    const botao = evento.target.closest("button[data-remover]");
    if (!botao) return;
    carrinho.splice(Number(botao.dataset.remover), 1);
    salvarCarrinho(carrinho);
    renderizarCarrinho();
  });

  document.getElementById("btn-finalizar").addEventListener("click", () => {
    if (carrinho.length === 0) {
      alert("Seu carrinho está vazio! 🛒");
      return;
    }

    const total = carrinho.reduce((soma, item) => soma + Number(item.preco), 0);
    alert(
      `Obrigado pela compra! 💖\n\n${formatar(total)} será 100% doado ao Instituto Aurora Animal de Mossoró/RN.\n\nVocê ajuda a salvar vidas! 🐶🐱`
    );
    carrinho.length = 0;
    salvarCarrinho(carrinho);
    renderizarCarrinho();
  });

  renderizarCarrinho();
  renderizarQuadros();
  renderizarGaleria();
}

iniciarLoja().catch((erro) => {
  console.error("Não foi possível carregar os quadros do Supabase.", erro);
  document.getElementById("grid-quadros").textContent =
    "Não foi possível carregar os quadros. Confira a configuração do Supabase e tente novamente.";
});
