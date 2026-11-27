let lista = [];
let fotosAtuais = [];
let processamentoFoto = null;
let editandoId = null;

const formLogin = document.getElementById("form-login");
const secaoLogin = document.getElementById("secao-login");
const mensagemLogin = document.getElementById("mensagem-login");
const painelAdmin = document.getElementById("painel-admin");
const mensagemPainel = document.getElementById("mensagem-painel");
const form = document.getElementById("form-quadro");
const grid = document.getElementById("grid-cadastro");
const preview = document.getElementById("preview-foto");
const campoFoto = document.getElementById("campo-foto");
const btnCancelar = document.getElementById("btn-cancelar");
const tituloForm = document.getElementById("titulo-form");
const btnSalvar = document.getElementById("btn-salvar");

const campoNome = document.getElementById("campo-nome");
const campoDescricao = document.getElementById("campo-descricao");
const campoPreco = document.getElementById("campo-preco");
const campoEmoji = document.getElementById("campo-emoji");

function formatar(valor) {
  return Number(valor).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function mostrarMensagem(elemento, texto, erro) {
  elemento.textContent = texto;
  elemento.classList.toggle("mensagem-erro", Boolean(erro));
}

async function verificarAdministrador(usuario) {
  const { data, error } = await obterClienteSupabase()
    .from("admin_users")
    .select("user_id")
    .eq("user_id", usuario.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return Boolean(data);
}

async function abrirPainel(usuario) {
  const quadros = await carregarQuadros();
  lista = quadros;
  secaoLogin.hidden = true;
  painelAdmin.hidden = false;
  document.getElementById("usuario-admin").textContent = usuario.email || "";
  renderizarLista();
  mostrarMensagem(mensagemPainel, "", false);
}

async function encerrarSessao() {
  const { error } = await obterClienteSupabase().auth.signOut();
  if (error) throw new Error(error.message);
  painelAdmin.hidden = true;
  secaoLogin.hidden = false;
  document.getElementById("usuario-admin").textContent = "";
  mostrarMensagem(mensagemLogin, "", false);
}

async function carregarSessao() {
  try {
    const { data, error } = await obterClienteSupabase().auth.getSession();
    if (error) throw new Error(error.message);
    if (!data.session) return;

    if (await verificarAdministrador(data.session.user)) {
      await abrirPainel(data.session.user);
      return;
    }

    const { error: erroSaida } = await obterClienteSupabase().auth.signOut();
    if (erroSaida) throw new Error(erroSaida.message);
    mostrarMensagem(mensagemLogin, "Este usuário ainda não tem permissão de administrador.", true);
  } catch (erro) {
    console.error("Não foi possível verificar a sessão do painel.", erro);
    mostrarMensagem(mensagemLogin, `Não foi possível conectar ao Supabase: ${erro.message}`, true);
  }
}

formLogin.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const botao = document.getElementById("btn-login");
  botao.disabled = true;
  mostrarMensagem(mensagemLogin, "Verificando acesso...", false);

  try {
    const { data, error } = await obterClienteSupabase().auth.signInWithPassword({
      email: document.getElementById("campo-email").value.trim(),
      password: document.getElementById("campo-senha").value,
    });
    if (error) throw new Error(error.message);

    if (!(await verificarAdministrador(data.user))) {
      const { error: erroSaida } = await obterClienteSupabase().auth.signOut();
      if (erroSaida) throw new Error(erroSaida.message);
      mostrarMensagem(mensagemLogin, "Este usuário ainda não tem permissão de administrador.", true);
      return;
    }

    await abrirPainel(data.user);
  } catch (erro) {
    console.error("Falha ao entrar no painel.", erro);
    mostrarMensagem(mensagemLogin, `Não foi possível entrar: ${erro.message}`, true);
  } finally {
    botao.disabled = false;
  }
});

document.getElementById("btn-sair").addEventListener("click", async () => {
  try {
    await encerrarSessao();
  } catch (erro) {
    console.error("Não foi possível encerrar a sessão.", erro);
    mostrarMensagem(mensagemPainel, `Não foi possível sair: ${erro.message}`, true);
  }
});

function comprimirImagem(file, maxLado = 700, qualidade = 0.7) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("O arquivo selecionado não é uma imagem."));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > height && width > maxLado) {
          height = Math.round((height * maxLado) / width);
          width = maxLado;
        } else if (height >= width && height > maxLado) {
          width = Math.round((width * maxLado) / height);
          height = maxLado;
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const contexto = canvas.getContext("2d");
        if (!contexto) {
          reject(new Error("Não foi possível processar a imagem."));
          return;
        }
        try {
          contexto.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL("image/jpeg", qualidade));
        } catch (erro) {
          reject(erro);
        }
      };
      img.onerror = () => reject(new Error("Não foi possível abrir essa imagem."));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error("Não foi possível ler esse arquivo."));
    reader.readAsDataURL(file);
  });
}

campoFoto.addEventListener("change", async () => {
  const arquivos = Array.from(campoFoto.files || []);
  fotosAtuais = [];
  if (!arquivos.length) {
    preview.innerHTML = editandoId === null
      ? "🖼️ Nenhuma foto selecionada"
      : htmlFotos(lista.find((quadro) => quadro.id === editandoId));
    return;
  }
  if (arquivos.length > 2) {
    campoFoto.value = "";
    preview.textContent = "Selecione no máximo duas imagens.";
    alert("Você pode adicionar no máximo duas imagens por quadro.");
    return;
  }

  preview.textContent = "⏳ Processando a foto...";
  const tarefa = Promise.all(arquivos.map((arquivo) => comprimirImagem(arquivo))).then((fotos) => {
    const selecaoAtual = Array.from(campoFoto.files || []);
    if (selecaoAtual.length !== arquivos.length
      || arquivos.some((arquivo, indice) => selecaoAtual[indice] !== arquivo)) return;
    fotosAtuais = fotos;
    preview.innerHTML = `<div class="fotos-quadro">${fotos.map((foto) => `
      <div class="foto"><img src="${foto}" alt="Prévia de foto do quadro" /></div>
    `).join("")}</div>`;
  }).catch((erro) => {
    console.error("Não foi possível processar as fotos.", erro);
    preview.textContent = "😢 Não foi possível ler essa imagem. Tente outra.";
  });
  processamentoFoto = tarefa;
  try {
    await tarefa;
  } finally {
    if (processamentoFoto === tarefa) processamentoFoto = null;
  }
});

async function apagarFotoSemInterromper(foto) {
  try {
    await excluirImagem(foto);
  } catch (erro) {
    console.error("Não foi possível remover a foto do Supabase Storage.", erro);
    throw erro;
  }
}

form.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  if (processamentoFoto) await processamentoFoto;
  if (campoFoto.files.length && fotosAtuais.length !== campoFoto.files.length) {
    alert("Não foi possível adicionar as fotos. Escolha as imagens novamente e tente.");
    return;
  }

  const nome = campoNome.value.trim();
  const descricao = campoDescricao.value.trim();
  const preco = Number(campoPreco.value);
  const emoji = campoEmoji.value.trim() || "🎨";
  if (!nome || !Number.isFinite(preco) || preco < 0) return;

  btnSalvar.disabled = true;
  mostrarMensagem(mensagemPainel, "Salvando no Supabase...", false);
  let fotosSalvas = [];
  let fotosAnteriores = [];

  try {
    if (fotosAtuais.length) fotosSalvas = await salvarImagens(fotosAtuais);

    const dadosQuadro = { nome, descricao, preco, emoji };
    if (editandoId !== null) {
      const anterior = lista.find((quadro) => quadro.id === editandoId);
      if (!anterior) throw new Error("O quadro que você está editando não foi encontrado.");
      fotosAnteriores = Array.isArray(anterior.fotos) ? anterior.fotos : [];
      dadosQuadro.fotos = fotosSalvas.length ? fotosSalvas : fotosAnteriores;
      const atualizado = await atualizarQuadro(editandoId, dadosQuadro);
      lista = lista.map((quadro) => quadro.id === editandoId ? atualizado : quadro);
    } else {
      dadosQuadro.fotos = fotosSalvas;
      const criado = await criarQuadro({ ...dadosQuadro, vendido: false });
      lista.push(criado);
    }
  } catch (erro) {
    console.error("Não foi possível salvar o quadro no Supabase.", erro);
    const resultadosLimpeza = await Promise.allSettled(fotosSalvas.map((foto) => apagarFotoSemInterromper(foto)));
    const falhasLimpeza = resultadosLimpeza.filter((resultado) => resultado.status === "rejected");
    const erroLimpeza = falhasLimpeza.length
      ? " Algumas fotos temporárias não puderam ser removidas do Storage."
      : "";
    mostrarMensagem(mensagemPainel, `Não foi possível salvar o quadro: ${erro.message}.${erroLimpeza}`, true);
    btnSalvar.disabled = false;
    return;
  }

  if (fotosSalvas.length && fotosAnteriores.length) {
    const resultadosLimpeza = await Promise.allSettled(
      fotosAnteriores.map((foto) => apagarFotoSemInterromper(foto))
    );
    if (resultadosLimpeza.some((resultado) => resultado.status === "rejected")) {
      alert("O quadro foi salvo, mas uma ou mais fotos antigas não puderam ser removidas do Storage.");
    }
  }

  const eraEdicao = editandoId !== null;
  resetForm();
  renderizarLista();
  mostrarMensagem(mensagemPainel, eraEdicao ? "Quadro atualizado! 💖" : "Quadro cadastrado com sucesso! 💖", false);
  btnSalvar.disabled = false;
});

function resetForm() {
  form.reset();
  editandoId = null;
  fotosAtuais = [];
  preview.textContent = "🖼️ Nenhuma foto selecionada";
  tituloForm.textContent = "Cadastrar novo quadro 💖";
  btnSalvar.textContent = "Salvar quadro 💖";
  btnCancelar.hidden = true;
}

btnCancelar.addEventListener("click", resetForm);

function editar(id) {
  const quadro = lista.find((item) => item.id === id);
  if (!quadro) return;
  editandoId = id;
  campoNome.value = quadro.nome;
  campoDescricao.value = quadro.descricao || "";
  campoPreco.value = quadro.preco;
  campoEmoji.value = quadro.emoji || "";
  fotosAtuais = [];
  preview.innerHTML = htmlFotos(quadro);
  tituloForm.textContent = `Editando: ${quadro.nome} ✏️`;
  btnSalvar.textContent = "Salvar alterações 💖";
  btnCancelar.hidden = false;
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function alternarVendido(id) {
  const quadro = lista.find((item) => item.id === id);
  if (!quadro) return;
  try {
    await atualizarStatusQuadro(id, !quadro.vendido);
    quadro.vendido = !quadro.vendido;
    renderizarLista();
  } catch (erro) {
    console.error("Não foi possível atualizar o status do quadro.", erro);
    mostrarMensagem(mensagemPainel, `Não foi possível atualizar o status: ${erro.message}`, true);
  }
}

async function excluir(id) {
  if (!confirm("Tem certeza que deseja excluir este quadro? Isso não pode ser desfeito.")) return;
  const quadro = lista.find((item) => item.id === id);
  if (!quadro) return;

  try {
    await excluirQuadro(id);
    lista = lista.filter((item) => item.id !== id);
  } catch (erro) {
    console.error("Não foi possível excluir o quadro.", erro);
    mostrarMensagem(mensagemPainel, `Não foi possível excluir o quadro: ${erro.message}`, true);
    return;
  }

  const resultadosLimpeza = await Promise.allSettled(
    (quadro.fotos || []).map((foto) => apagarFotoSemInterromper(foto))
  );
  if (resultadosLimpeza.some((resultado) => resultado.status === "rejected")) {
    alert("O quadro foi excluído, mas uma ou mais fotos não puderam ser removidas do Storage.");
  }
  if (editandoId === id) resetForm();
  renderizarLista();
}

function renderizarLista() {
  grid.innerHTML = "";

  if (lista.length === 0) {
    grid.innerHTML = "<p>Nenhum quadro cadastrado ainda. Cadastre o primeiro acima! 🎨</p>";
    return;
  }

  lista.forEach((quadro) => {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      ${htmlFotos(quadro)}
      <div class="emoji">${escaparHtml(quadro.emoji || "🎨")}</div>
      <h3>${escaparHtml(quadro.nome)}</h3>
      <p>${formatar(quadro.preco)}</p>
      <span class="badge ${quadro.vendido ? "badge-vendido" : "badge-disponivel"}">
        ${quadro.vendido ? "💜 Vendido" : "💚 Disponível na loja"}
      </span>
      <div class="acoes">
        <button class="btn" data-acao="editar" data-id="${quadro.id}">✏️ Editar</button>
        <button class="btn btn-secundario" data-acao="vender" data-id="${quadro.id}">
          ${quadro.vendido ? "↩️ Marcar disponível" : "💰 Marcar vendido"}
        </button>
        <button class="btn btn-excluir" data-acao="excluir" data-id="${quadro.id}">🗑️ Excluir</button>
      </div>
    `;
    grid.appendChild(card);
  });
}

grid.addEventListener("click", (evento) => {
  const botao = evento.target.closest("button[data-acao]");
  if (!botao) return;
  const id = Number(botao.dataset.id);
  const acao = botao.dataset.acao;
  if (acao === "editar") editar(id);
  else if (acao === "vender") alternarVendido(id);
  else if (acao === "excluir") excluir(id);
});

carregarSessao();
