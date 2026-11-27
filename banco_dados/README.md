# Banco de dados — Patinhas & Tinta

A loja usa o Supabase para guardar os quadros e até duas fotos por quadro. A leitura dos quadros é pública; somente o usuário autorizado como administrador pode cadastrar, editar, marcar como vendido ou excluir.

## Configuração inicial

1. No Supabase, abra **SQL Editor**, crie uma consulta, cole o conteúdo de `esquema.sql` e clique em **Run**.
2. Em **Authentication > Users**, crie um usuário com o e-mail e a senha do painel do ateliê.
3. Copie o UUID desse usuário na lista de usuários.
4. No SQL Editor, execute `insert into public.admin_users (user_id) values ('UUID_DO_USUARIO');`, substituindo pelo UUID copiado.
5. No arquivo `supabase-config.js` da aplicação, preencha `url` com o **Project URL** e `publishableKey` com a **Publishable key** do projeto. Não use uma chave `secret` ou `service_role`.
6. Inicie o site com `iniciar_servidor.bat` e acesse `http://127.0.0.1:3000`. Entre no painel por `cadastro.html`.

O arquivo SQL cria a tabela `quadros`, protege as alterações com RLS e cria o bucket público `quadros` no Supabase Storage. Não há tabela de pedidos porque o botão de finalizar compra atual apenas mostra uma confirmação e não coleta dados do cliente nem processa pagamento.

O servidor Node local serve apenas os arquivos do site. O navegador envia, exibe e remove as fotos diretamente no Supabase Storage; as imagens não são gravadas na pasta local `imagens/`.

O carrinho continua salvo localmente no navegador. Quadros que já estavam no `localStorage` antes desta integração não são migrados automaticamente; será necessário cadastrá-los novamente pelo painel.
