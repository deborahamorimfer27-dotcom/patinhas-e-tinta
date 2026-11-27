let clienteSupabase;

function obterClienteSupabase() {
  if (clienteSupabase) return clienteSupabase;

  const config = window.PATINHAS_SUPABASE_CONFIG;
  if (!window.supabase || !config || !config.url || !config.publishableKey
    || config.url.includes("COLE_AQUI") || config.publishableKey.includes("COLE_AQUI")) {
    throw new Error("Configure o Project URL e a Publishable key em supabase-config.js.");
  }

  try {
    new URL(config.url);
  } catch {
    throw new Error("O Project URL em supabase-config.js não é válido.");
  }

  clienteSupabase = window.supabase.createClient(config.url, config.publishableKey);
  return clienteSupabase;
}

function tratarErroSupabase(erro) {
  if (erro) throw new Error(erro.message || "Falha ao acessar o Supabase.");
}

async function carregarQuadros() {
  const { data, error } = await obterClienteSupabase()
    .from("quadros")
    .select("id, nome, descricao, preco, emoji, fotos, vendido")
    .order("id");
  tratarErroSupabase(error);
  return data.map((quadro) => ({ ...quadro, preco: Number(quadro.preco) }));
}

async function criarQuadro(quadro) {
  const { data, error } = await obterClienteSupabase()
    .from("quadros")
    .insert(quadro)
    .select("id, nome, descricao, preco, emoji, fotos, vendido")
    .single();
  tratarErroSupabase(error);
  return { ...data, preco: Number(data.preco) };
}

async function atualizarQuadro(id, quadro) {
  const { data, error } = await obterClienteSupabase()
    .from("quadros")
    .update(quadro)
    .eq("id", id)
    .select("id, nome, descricao, preco, emoji, fotos, vendido")
    .single();
  tratarErroSupabase(error);
  return { ...data, preco: Number(data.preco) };
}

async function atualizarStatusQuadro(id, vendido) {
  const { data, error } = await obterClienteSupabase()
    .from("quadros")
    .update({ vendido })
    .eq("id", id)
    .select("id");
  tratarErroSupabase(error);
  if (!data.length) throw new Error("O quadro não foi encontrado para atualizar.");
}

async function excluirQuadro(id) {
  const { data, error } = await obterClienteSupabase()
    .from("quadros")
    .delete()
    .eq("id", id)
    .select("id");
  tratarErroSupabase(error);
  if (!data.length) throw new Error("O quadro não foi encontrado para excluir.");
}

async function salvarImagem(dataUrl) {
  const correspondencia = dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!correspondencia) throw new Error("A imagem precisa estar no formato JPEG.");

  const bytes = Uint8Array.from(atob(correspondencia[1]), (caractere) => caractere.charCodeAt(0));
  const arquivo = new Blob([bytes], { type: "image/jpeg" });
  if (arquivo.size > 3 * 1024 * 1024) throw new Error("A foto ultrapassa o limite de 3 MB.");

  const caminho = `${crypto.randomUUID()}.jpg`;
  const { error } = await obterClienteSupabase()
    .storage
    .from("quadros")
    .upload(caminho, arquivo, { contentType: "image/jpeg", upsert: false });
  tratarErroSupabase(error);
  return caminho;
}

async function salvarImagens(dataUrls) {
  const caminhos = [];
  try {
    for (const dataUrl of dataUrls) {
      caminhos.push(await salvarImagem(dataUrl));
    }
  } catch (erro) {
    const resultados = await Promise.allSettled(caminhos.map((caminho) => excluirImagem(caminho)));
    const falhasLimpeza = resultados.filter((resultado) => resultado.status === "rejected");
    const detalhe = falhasLimpeza.length
      ? " Não foi possível remover todas as imagens temporárias do Storage."
      : "";
    throw new Error(`${erro.message}${detalhe}`);
  }
  return caminhos;
}

async function excluirImagem(foto) {
  if (!foto || !/^[0-9a-f-]{36}\.jpg$/i.test(foto)) return;
  const { error } = await obterClienteSupabase().storage.from("quadros").remove([foto]);
  tratarErroSupabase(error);
}

function urlsDasFotos(quadro) {
  const caminhos = Array.isArray(quadro.fotos) ? quadro.fotos : [];
  return caminhos.slice(0, 2).map((caminho) =>
    obterClienteSupabase().storage.from("quadros").getPublicUrl(caminho).data.publicUrl
  );
}

function htmlFotos(quadro) {
  const urls = urlsDasFotos(quadro);
  if (!urls.length) {
    return '<div class="foto foto-vazia">🖼️ Foto em breve</div>';
  }
  return `<div class="fotos-quadro">${urls.slice(0, 2).map((url) => `
    <div class="foto">
      <img src="${escaparHtml(url)}" alt="${escaparHtml(quadro.nome)}" onerror="this.parentElement.innerHTML='🖼️ Foto em breve'">
    </div>
  `).join("")}</div>`;
}

function escaparHtml(valor) {
  return String(valor ?? "").replace(/[&<>"']/g, (caractere) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[caractere]);
}
