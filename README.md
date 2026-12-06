# Plataforma_de_Clipes
Projeto de Programação para Web.

## Configuração do backend

Na primeira execução ou após clonar o projeto, inicialize o banco SQLite e carregue os clipes locais:

```sh
cd backend
npm install
npm run db:setup
npm run dev
```

O comando `db:setup` aplica as migrations e executa os seeders de desenvolvimento.
