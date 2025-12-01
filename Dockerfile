# Imagem base
FROM node:20

# Diretório de trabalho
WORKDIR /usr/src/app

# Copiar package.json e package-lock.json
COPY package*.json ./

# Instalar dependências
RUN npm install

# Copiar o restante do código
COPY . .

# Expor porta
EXPOSE 4000

# Comando para iniciar a aplicação

CMD ["npm", "run", "start:dev"]
