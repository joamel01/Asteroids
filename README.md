# 🚀 Asteroids - Retro Vector Arcade Game

En modern och autentisk webbklon av det legendariska arkadspelet **Asteroids** (1979), byggd med ren HTML5 Canvas, JavaScript och Web Audio API.

![Asteroids Preview](https://img.shields.io/badge/Retro-Arcade-brightgreen) ![HTML5 Canvas](https://img.shields.io/badge/Graphics-Canvas_2D-00f3ff) ![Web Audio API](https://img.shields.io/badge/Audio-Synthesizer-ff007f) ![Vercel Ready](https://img.shields.io/badge/Deploy-Vercel-black)

---

## 🎮 Funktioner

* **Autentisk vektor- och neonestetik:** Glödande linjer, procedurgenererade asteroider, partikelexplosioner och motorflammor.
* **Valbar CRT-effekt:** Skärmböjning och scanlines som simulerar en gammal arkadmonitor.
* **100 % Syntetiserat 8-bitars ljud:** Alla ljudeffekter (laserskott, motorbrum, explosioner, ufo-sirener och den klassiska accelererande hjärtpulsen) genereras i realtid med **Web Audio API** – inga tunga ljudfiler behövs!
* **Hyperspace-nödtangent:** Chansa och teleportera bort när du blir omringad.
* **Flygande tefat (UFO):** Stora och små UFO:n dyker upp och skjuter mot spelaren.
* **Fullt touchstöd:** Anpassade styrknappar på skärmen för mobiler och pekplattor.
* **High Score & Nivåer:** Sparar automatiskt ditt personbästa lokalt i webbläsaren (`localStorage`).

---

## 🕹️ Kontroller

| Handling | Tangentbord | USB-Handkontroll / Gamepad | Mobil / Touch |
| :--- | :--- | :--- | :--- |
| **Rotera Skepp** | **A / D** eller **⬅ ➡** | Styrkors **◀ ▶** eller Vänster Analogspak | Styrknappar **◀ ▶** |
| **Motor / Accelerera** | **W** eller **Uppåtpil (⬆)** | Styrkors **▲**, Analogspak **▲** eller **RT / R2** | Gasknapp **▲** |
| **Skjut Laser** | **Mellanslag (Space)** | **A-knapp**, **B-knapp**, **X-knapp** eller **R1** | Skjutknapp **⚡** |
| **Hyperspace** | **Shift** eller **Nedåtpil (⬇)** | **Y-knapp**, **L1 / L2** eller Styrkors **▼** | Nödknapp **🌀** |
| **Pausa / Starta** | **P** eller **Esc** | **Start / Menu-knapp** | Pausknapp **⏸** |
| **Ljud av/på** | **M** | **Select / Back-knapp** | Ljudknapp **🔊** |
| **CRT Scanlines** | **C** | - | CRT-knapp **📺** |

---

## 🚀 Driftsättning till Vercel / GitHub Pages

### Alternativ 1: Koppla via GitHub till Vercel (Rekommenderas)
1. Skapa ett nytt repository på ditt [GitHub-konto](https://github.com/new).
2. Kör följande kommandon i terminalen:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Asteroids Arcade Game"
   git branch -M main
   git remote add origin https://github.com/<DITT-ANVÄNDARNAMN>/<DITT-REPO-NAMN>.git
   git push -u origin main
   ```
3. Gå till [vercel.com](https://vercel.com) och klicka **"Add New" $\rightarrow$ "Project"**.
4. Importera ditt GitHub-repo och klicka **Deploy**. Din webbplats är live inom några sekunder!

### Alternativ 2: Driftsätt direkt via Vercel CLI
Kör direkt i terminalen:
```bash
npx vercel
```
och följ instruktionerna i webbläsaren.
