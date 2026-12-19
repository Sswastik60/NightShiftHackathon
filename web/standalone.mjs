import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname } from "node:path";

// Package the built page for a demo laptop without a server or a network.
const dist = new URL("./dist/", import.meta.url);
const output = new URL("../build/FlakeClinic.html", import.meta.url);
const read = url => readFileSync(new URL(url, dist), "utf8");
const types = { ".svg": "image/svg+xml", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };

function dataUrl(url) {
  return "data:" + types[extname(url.pathname)] + ";base64," + readFileSync(url).toString("base64");
}

function inlineFonts(css, styleUrl) {
  return css.replace(/url\((["']?)([^)"']+\.woff2?)\1\)/g, (full, _q, file) => {
    const target = new URL(file, styleUrl);
    return existsSync(target) ? "url(" + dataUrl(target) + ")" : full;
  });
}

const original = read("index.html");
const scriptTag = original.match(/<script [^>]*src="([^"]+)"[^>]*><\/script>/);
const styleTag = original.match(/<link rel="stylesheet" [^>]*href="([^"]+)"[^>]*>/);
const icon = dataUrl(new URL("clinic.svg", dist));

let script = read(scriptTag[1])
  .replaceAll("./clinic.svg", icon)
  .replaceAll("</script", "<\\/script");

let style = "";
if (styleTag) {
  const styleUrl = new URL(styleTag[1], dist);
  style = inlineFonts(read(styleUrl), styleUrl);
}

let standalone = original
  .replace("./clinic.svg", icon)
  .replace(scriptTag[0], () => '<script type="module">' + script + "</script>");

if (styleTag) {
  standalone = standalone.replace(styleTag[0], () => `<style>${style}</style>`);
}

if (existsSync(new URL("font-licenses.txt", dist))) {
  standalone = standalone.replace(
    "</body>",
    () => "<!--\n" + read("font-licenses.txt").replaceAll("--", "- -") + "\n--></body>"
  );
}

mkdirSync(new URL(".", output), { recursive: true });
writeFileSync(output, standalone);
console.log("Offline demo written to build/FlakeClinic.html");
