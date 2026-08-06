# Documentação do Projeto EdViDeo

## Descrição do Projeto
O **EdViDeo** é um sistema focado em edição e manipulação de vídeos, voltado especialmente para criadores de conteúdo do YouTube. A aplicação permite limpar metadados de mídias, manipular arquivos de áudio, gerar legendas e possui um motor de renderização (NLE - Non-Linear Editing) embutido, capaz de sobrepor imagens, vídeos e áudios com suporte a múltiplas resoluções e formatos.

O sistema é dividido em duas partes principais:
1.  **Frontend**: Uma interface de usuário rica, moderna e interativa.
2.  **Backend**: Um servidor robusto responsável pelo processamento pesado das mídias utilizando o FFmpeg.

---

## Arquitetura e Tecnologias

### 🎨 Frontend
A interface de usuário foi construída visando alto desempenho, design moderno e usabilidade fluida, utilizando as ferramentas mais atuais do ecossistema JavaScript.

**Principais Tecnologias:**
*   **[React 19](https://react.dev/):** Biblioteca para construção da interface de usuário baseada em componentes.
*   **[Vite 8](https://vitejs.dev/):** Ferramenta de build super-rápida que proporciona uma experiência de desenvolvimento ágil (HMR).
*   **[Tailwind CSS 4](https://tailwindcss.com/):** Framework CSS utilitário para estilização rápida e responsiva.
*   **[Framer Motion](https://www.framer.com/motion/):** Biblioteca para animações fluidas e micro-interações dinâmicas.
*   **[Lucide React](https://lucide.dev/):** Conjunto de ícones consistentes e modernos.
*   **[React Router DOM](https://reactrouter.com/):** Gerenciamento de rotas e navegação SPA (Single Page Application).

**Estrutura do Frontend:**
*   **`App.jsx`**: Ponto de entrada das rotas e estrutura base de navegação.
*   **`EditorScreen.jsx`**: Interface principal de edição de vídeo (timeline, preview, gestão de trilhas).
*   **`VideoMetaScreen.jsx`**: Tela focada na limpeza e manipulação de metadados de vídeos.
*   **`AudioMetaScreen.jsx`**: Tela focada na análise e manipulação de faixas de áudio.
*   **`LegendasScreen.jsx`**: Interface voltada para a geração ou sincronização de legendas.

---

### ⚙️ Backend
O servidor atua como uma API RESTful e um motor de renderização. Todo o peso computacional de processamento de áudio e vídeo acontece nesta camada.

**Principais Tecnologias:**
*   **[Node.js](https://nodejs.org/) & [Express](https://expressjs.com/):** Ambiente de execução e framework para o servidor HTTP, roteamento e controle de requisições.
*   **[FFmpeg](https://ffmpeg.org/) & [fluent-ffmpeg](https://github.com/fluent-ffmpeg/node-fluent-ffmpeg):** O "coração" do processamento de mídias. Responsável pela extração de metadados, corte, sobreposição (overlay), conversão de codecs e renderização final.
*   **[Multer](https://github.com/expressjs/multer):** Middleware utilizado para gerenciar o upload de arquivos de forma segura, salvando as mídias temporariamente em disco (`/uploads`).
*   **[child_process (exec)](https://nodejs.org/api/child_process.html):** Para acionamento de rotinas do sistema (como a execução do script `limpar_pc.bat`).

**Funcionalidades do Backend (`server.js`):**
*   `POST /api/upload`: Upload de mídias (vídeo, áudio, imagens).
*   `POST /api/metadata`: Extração e leitura de tags/metadados das mídias.
*   `POST /api/clean-metadata`: Limpeza completa de metadados antigos e substituição do título para contornar restrições (shadowbans) de plataformas.
*   `POST /api/render`: Motor NLE (Non-Linear Editing). Recebe as instruções de corte e posicionamento (timeline) geradas no frontend e compõe o vídeo final (overlay filter).
*   `GET /api/render/progress/:jobId`: Polling para enviar progresso atual (0 a 100%) da renderização ao cliente.
*   `POST /api/clean-pc`: Endpoint especial para execução de um script shell (bat) na máquina host para liberação de processos/recursos.

---

## 📂 Estrutura de Pastas do Projeto

```text
EdViDeo/
├── backend/
│   ├── uploads/            # (Gerado dinamicamente) Armazena mídias brutas e vídeos renderizados
│   ├── server.js           # Arquivo principal do servidor Node.js
│   ├── package.json        # Dependências e scripts do servidor
│   └── ...
├── frontend/
│   ├── src/                # Código-fonte da aplicação React
│   │   ├── App.jsx         # Definição das Rotas
│   │   ├── main.jsx        # Ponto de entrada (root render)
│   │   ├── index.css       # Estilos globais (Tailwind directives)
│   │   ├── EditorScreen.jsx
│   │   ├── VideoMetaScreen.jsx
│   │   ├── AudioMetaScreen.jsx
│   │   └── LegendasScreen.jsx
│   ├── package.json        # Dependências (Vite, Tailwind, React)
│   ├── vite.config.js      # Configurações de build do frontend
│   └── ...
├── doc/
│   └── DOCUMENTACAO.md     # Esta documentação
└── limpar_pc.bat           # Script utilitário do sistema
```

---

## 🚀 Como Iniciar o Projeto

### Pré-requisitos
*   **Node.js** (versão 18+ recomendada)
*   **FFmpeg** interno do projeto (baixado automaticamente como dependência via `ffmpeg-static` e `ffprobe-static`).

### Rodando Localmente

Para operar o sistema, são necessários dois terminais rodando simultaneamente:

1. **Iniciando o Servidor (Backend):**
   ```bash
   cd backend
   npm install   # Caso seja a primeira vez
   node server.js
   ```
   > O backend estará acessível na porta `3001` (http://localhost:3001)

2. **Iniciando a Interface (Frontend):**
   ```bash
   cd frontend
   npm install   # Caso seja a primeira vez
   npm run dev
   ```
   > A interface gráfica do usuário estará acessível através da URL provida pelo Vite (geralmente `http://localhost:5173`)
