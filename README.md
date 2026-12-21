# Sarra Bahlous — Portfolio

An interactive portfolio: each project is a planet, and each planet opens a live demo.
Static site (HTML, CSS, JavaScript, WebGL), no build step, no dependencies to install.

## Run locally

    python3 -m http.server 8000
    # open http://localhost:8000

## Publish on GitHub Pages

    git init
    git add .
    git commit -m "Portfolio"
    git branch -M main
    git remote add origin https://github.com/sarra1011/sarra1011.github.io.git
    git push -u origin main

Create an empty repository named `sarra1011.github.io` first (public).
Then open Settings > Pages and choose "Deploy from a branch", branch `main`, folder `/ (root)`.
The site goes live at https://sarra1011.github.io in about a minute.

## Edit the content

Everything lives in `js/data.js`:
- `SITE.contact`: email, GitHub, LinkedIn and Kaggle (empty ones are hidden).
- `PROJECTS`: text, tech, stats and the look of each planet.
- `QUOTES`, `JOURNEY`, `COURSEWORK`: the quotes, the timeline and the course list.

Demos are in `js/demos-1.js`, `demos-2.js`, `demos-3.js`.

## Résumé page

`cv.html` renders the résumé from `window.CV` in `js/data.js`. The "Download PDF" button serves `assets/Sarra_Bahlous_CV.pdf`.
To refresh the PDF after editing the content: open `cv.html` in Chrome, press Ctrl+P, choose "Save as PDF" (A4, background graphics on), and save it over that file. The print layout is a clean white résumé.
