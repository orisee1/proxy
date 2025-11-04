// server.js
import express from "express";
import fetch from "node-fetch";
import { URL } from "url";

const app = express();

app.get("/proxy", async (req, res) => {
  try {
    const target = req.query.url;
    if (!target) return res.status(400).send("Missing url");

    const u = new URL(target);

    // ---- Regras por domínio (Pluto TV, etc.) ----
    const headers = {
      // user-agent "de navegador" ajuda vários provedores
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      "Accept": "*/*",
      // não envie cookies para evitar bloqueios de origem
    };

    // Ajustes específicos para Pluto TV
    if (u.hostname.includes("pluto.tv")) {
      headers["Referer"] = "https://pluto.tv/";
      headers["Origin"] = "https://pluto.tv";
      // header exigido pelo stitcher:
      headers["plutotv-device-dnt"] = "1";
      // se a URL não tiver deviceDNT, acrescenta
      if (!u.searchParams.has("deviceDNT")) {
        u.searchParams.set("deviceDNT", "1");
      }
      // alguns canais exigem "sid" / "appName" / "appVersion" / "deviceType"
      // (opcionais; mantemos simples)
      if (!u.searchParams.has("deviceType")) u.searchParams.set("deviceType", "web");
      target = u.toString(); // atualiza a URL com os params
    }

    // Busca no upstream
    const upstream = await fetch(u.toString(), {
      method: "GET",
      headers
    });

    // Propaga status e content-type
    res.status(upstream.status);
    const ct = upstream.headers.get("content-type");
    if (ct) res.set("content-type", ct);

    // CORS liberado para o seu site
    res.set("Access-Control-Allow-Origin", "*");
    res.set("Access-Control-Allow-Headers", "*");

    // Stream da resposta
    upstream.body.pipe(res);
  } catch (e) {
    res.status(500).send("Proxy error: " + e.message);
  }
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log("Proxy rodando na porta " + PORT));
