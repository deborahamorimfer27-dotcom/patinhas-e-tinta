const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");

const HOST = "127.0.0.1";
const PORT = 3000;
const ARQUIVOS_PUBLICOS = new Map([
  ["/", ["index.html", "text/html; charset=utf-8"]],
  ["/index.html", ["index.html", "text/html; charset=utf-8"]],
  ["/cadastro.html", ["cadastro.html", "text/html; charset=utf-8"]],
  ["/style.css", ["style.css", "text/css; charset=utf-8"]],
  ["/dados.js", ["dados.js", "text/javascript; charset=utf-8"]],
  ["/script.js", ["script.js", "text/javascript; charset=utf-8"]],
  ["/cadastro.js", ["cadastro.js", "text/javascript; charset=utf-8"]],
  ["/supabase-config.js", ["supabase-config.js", "text/javascript; charset=utf-8"]],
]);

function responderJson(resposta, status, dados) {
  resposta.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  resposta.end(JSON.stringify(dados));
}

const servidor = http.createServer(async (req, resposta) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  if (req.method === "GET" && ARQUIVOS_PUBLICOS.has(url.pathname)) {
    const [arquivo, tipo] = ARQUIVOS_PUBLICOS.get(url.pathname);
    try {
      const conteudo = await fs.readFile(path.join(__dirname, arquivo));
      resposta.writeHead(200, {
        "Content-Type": tipo,
        "Cache-Control": "no-store",
      });
      resposta.end(conteudo);
    } catch (erro) {
      responderJson(resposta, 500, { erro: erro.message || "Falha ao carregar o site." });
    }
    return;
  }

  responderJson(resposta, 404, { erro: "Rota não encontrada." });
});

servidor.listen(PORT, HOST, () => {
  console.log(`Site local disponível em http://${HOST}:${PORT}`);
});
