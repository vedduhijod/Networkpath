import fs from "fs";
import path from "path";
import { execSync } from "child_process";

const rootDir = process.cwd();
const mdPath = path.join(rootDir, "NetworkPath-Documentation.md");
const cssPath = path.join(rootDir, "pdf-style.css");
const htmlPath = path.join(rootDir, "NetworkPath-Documentation.html");
const pdfPath = path.join(rootDir, "NetworkPath-Documentation.pdf");

const mdContent = fs.readFileSync(mdPath, "utf8");
const cssContent = fs.readFileSync(cssPath, "utf8");

// Simple markdown to HTML parser function
function markdownToHtml(md) {
  const lines = md.split("\n");
  let html = "";
  let inCodeBlock = false;
  let codeBlockLang = "";
  let codeBlockContent = [];
  let inTable = false;
  let tableHeaderParsed = false;
  let inList = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Code blocks
    if (line.startsWith("```")) {
      if (inCodeBlock) {
        html += `<pre><code>${codeBlockContent.join("\n").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</code></pre>\n`;
        inCodeBlock = false;
        codeBlockContent = [];
      } else {
        inCodeBlock = true;
        codeBlockLang = line.slice(3).trim();
      }
      continue;
    }

    if (inCodeBlock) {
      codeBlockContent.push(line);
      continue;
    }

    // Tables
    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      const cells = line.split("|").slice(1, -1).map(c => c.trim());
      
      // Divider row
      if (cells.every(c => /^:?-+:?$/.test(c))) {
        continue;
      }

      if (!inTable) {
        html += "<table>\n<thead>\n<tr>";
        for (const cell of cells) {
          html += `<th>${parseInline(cell)}</th>`;
        }
        html += "</tr>\n</thead>\n<tbody>\n";
        inTable = true;
        tableHeaderParsed = true;
      } else {
        html += "<tr>";
        for (const cell of cells) {
          html += `<td>${parseInline(cell)}</td>`;
        }
        html += "</tr>\n";
      }
      continue;
    } else if (inTable) {
      html += "</tbody>\n</table>\n";
      inTable = false;
      tableHeaderParsed = false;
    }

    // Unordered Lists
    if (/^\s*[-*]\s+/.test(line)) {
      if (!inList) {
        html += "<ul>\n";
        inList = true;
      }
      const itemText = line.replace(/^\s*[-*]\s+/, "");
      html += `<li>${parseInline(itemText)}</li>\n`;
      continue;
    } else if (inList && line.trim() === "") {
      html += "</ul>\n";
      inList = false;
    }

    // Headers
    if (line.startsWith("# ")) {
      html += `<h1>${parseInline(line.slice(2))}</h1>\n`;
      continue;
    } else if (line.startsWith("## ")) {
      const text = line.slice(3);
      const id = text.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");
      html += `<h2 id="${id}">${parseInline(text)}</h2>\n`;
      continue;
    } else if (line.startsWith("### ")) {
      html += `<h3>${parseInline(line.slice(4))}</h3>\n`;
      continue;
    }

    // Horizontal Rule
    if (line.trim() === "---") {
      html += "<hr />\n";
      continue;
    }

    // Paragraphs
    if (line.trim() !== "") {
      html += `<p>${parseInline(line)}</p>\n`;
    }
  }

  if (inTable) html += "</tbody>\n</table>\n";
  if (inList) html += "</ul>\n";

  return html;
}

function parseInline(text) {
  let res = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  // Links: [text](#id) or [text](url)
  res = res.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

  // Bold + Italic / Bold
  res = res.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  res = res.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  res = res.replace(/_([^_]+)_/g, "<em>$1</em>");

  // Inline code
  res = res.replace(/`([^`]+)`/g, "<code>$1</code>");

  return res;
}

const bodyHtml = markdownToHtml(mdContent);

const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>NetworkPath - Complete Technical Documentation</title>
  <style>
    ${cssContent}
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>
`;

fs.writeFileSync(htmlPath, fullHtml, "utf8");
console.log("Generated HTML file:", htmlPath);

const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
console.log("Converting to PDF via Headless Chrome...");

execSync(
  `"${chromePath}" --headless --disable-gpu --no-pdf-header-footer --print-to-pdf="${pdfPath}" "${htmlPath}"`,
  { stdio: "inherit" }
);

console.log("Generated PDF file successfully at:", pdfPath);
