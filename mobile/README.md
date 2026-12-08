# FanClips Mobile

Aplicativo Expo separado do site, com visual alinhado à identidade atual do FanClips. O feed, os vídeos, o envio de clipes e a autenticação usam o backend do projeto. A sessão de login é mantida pelo cookie de sessão do Adonis; apenas preferências locais, como curtidas e histórico, ficam salvas neste aparelho.

## Rodar no Expo Go

1. Inicie o backend na pasta `backend` com `npm run dev`.
2. Abra `mobile/config.js` e troque `SEU-IP-AQUI` pelo IPv4 do computador na rede Wi-Fi.
3. Na pasta `mobile`, instale as dependências com `npm install`.
4. Execute `npm start` e escaneie o QR code pelo Expo Go.

O celular e o computador precisam estar na mesma rede. Para emulador Android, use `http://10.0.2.2:3333`; no iOS Simulator, use `http://localhost:3333`.

O app usa os mesmos tokens visuais do site: fundo escuro, cartões em camadas, verde-lima para ações principais e tipografia DM Sans/Space Grotesk.
