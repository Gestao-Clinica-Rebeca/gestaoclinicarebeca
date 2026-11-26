# Instruções para o Claude

App de gestão do consultório da Dra. Rebeca (PWA estático, sem build, publicado pelo GitHub Pages a partir da `main`).

- Comece por `README.md` (como funciona) e `DECISOES.md` (o porquê de cada escolha).
- Toda decisão nova vai para a tabela de `DECISOES.md`, com data e porquê.
- Os dados dos pacientes ficam só no celular dela. Nunca coloque dados reais, chaves de API ou senhas no código.
- Ao mudar o interpretador de frases, acrescente a frase real como caso em `testes/interpretador.test.js` e rode `npm test`.
- Ao publicar mudanças nos arquivos do app, aumente `VERSAO` em `sw.js`.
