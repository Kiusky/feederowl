<img width="1991" height="955" alt="image" src="https://github.com/user-attachments/assets/0a8da233-6c8f-4648-98e3-c771865a3ba5" />

# Feeder Owl — feederowl.com

Comunidade online na Steam e Discord. Site estático (HTML/CSS/JS), sem
etapa de build: é só publicar os arquivos.

## Como o site está organizado

```
index.html                  Página inicial (logo animada + Steam/Discord)
discord.html                Redireciona pro convite do Discord
jogos.html                  Jogo embutido
nuvem.html                  Nuvem de arquivos (Driver OWL)
driverowl.html / host.html  Driver OWL em tela cheia (iframe)
steam-anuncios.html         Abre os anúncios no aplicativo da Steam
apk.html / app.html         Baixa o owl.apk e volta pra home
golive.html                 Redireciona pra live
01000111 .html              Jogo da Forca
bombanana.html              Página especial (não mexer)
xml-srt-yt.html             Conversor de legendas XML → SRT

assets/
  css/home.css              Estilo da página inicial
  css/nuvem.css             Estilo da nuvem
  js/home.js                Comportamento da página inicial
  js/logo-lottie.js         Carregamento da logo animada
  js/nuvem.js               Comportamento da nuvem
  js/vendor/lottie.min.js   Biblioteca da animação (lottie-web, MIT)

img/  vid/  aud/  json/     Mídias (endereços públicos — não renomear,
                            são usados em embeds do Discord/Steam)
forca/               Arquivos do Jogo da Forca
sw.js                       Service worker (cache / offline)
manifest.json               Instalação como aplicativo (PWA)
CNAME                       Domínio feederowl.com
```

## Publicando uma versão nova

1. Suba os arquivos alterados.
2. Se mexeu em CSS/JS/imagens da página inicial, aumente o número da
   versão no topo do `sw.js` (`feederowl-v2` → `feederowl-v3` etc.).
   Isso faz o navegador dos visitantes buscar os arquivos novos em vez
   de usar os guardados no cache.
