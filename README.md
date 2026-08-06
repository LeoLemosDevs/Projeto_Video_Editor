# 🎬 EdViDeo - Aplicativo para Edição de Vídeos e Clipes Musicais

![Screenshot do Aplicativo](./print.png)

## 📖 Sobre o Projeto
O **EdViDeo** é uma ferramenta incrivelmente rápida e direta, desenvolvida com foco em editores e criadores de conteúdo que precisam extrair e trabalhar com clipes de música. Com uma interface moderna, profissional e muito fácil de usar, ele permite realizar a conversão e o download de áudio em altíssima qualidade diretamente a partir da URL dos vídeos.

## ✨ Principais Funcionalidades
- **Download Simplificado**: Extraia o áudio de vídeos através de links rápidos.
- **Suporte a Playlists Completas**: Baixe dezenas de músicas de uma vez agrupadas automaticamente num arquivo `.ZIP` (ideal para não perder tempo com downloads manuais um por um).
- **Controle Total de Qualidade**: Configure a conversão para até **320 kbps**, garantindo qualidade de áudio máxima e profissional para uso em seus projetos de edição.
- **Interface Premium e Intuitiva**: Design escuro (dark mode), mensagens de status em tempo real e um fluxo focado na experiência do usuário.

## 🚀 Tecnologias Utilizadas
- **Frontend**: React (Vite)
- **Design & Estilos**: Tailwind CSS + Lucide Icons para uma UI fluida e minimalista
- **Backend**: Node.js com Express
- **Processamento de Mídia**: Ferramentas avançadas para baixar e processar os áudios e vídeos (como youtube-dl-exec e FFmpeg).

## 🛠️ Como Executar Localmente
Para rodar este projeto em sua própria máquina, siga os seguintes passos:

### 1. Clone o repositório
```bash
git clone https://github.com/LeoLemosDevs/Projeto_V-deo_Editor.git
cd EdViDeo
```

### 2. Configure o Backend
Abra um terminal e acesse a pasta `backend`:
```bash
cd backend
npm install
node server.js
```

### 3. Configure o Frontend
Abra um segundo terminal e acesse a pasta `frontend`:
```bash
cd frontend
npm install
npm run dev
```

Pronto! Agora basta acessar `http://localhost:5173` no seu navegador para utilizar o aplicativo.

---
*Desenvolvido por Leo Lemos*
