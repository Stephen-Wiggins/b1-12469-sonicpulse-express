import { readFileSync as read, writeFileSync } from "node:fs";
const html = read("dist/index.html", "utf8")
  .replace(
    /<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/g,
    (_, p) => "<style>" + read("dist/" + p, "utf8") + "</style>",
  )
  .replace(
    /<script type="module"[^>]+src="([^"]+)"><\/script>/g,
    (_, p) =>
      '<script type="module">' +
      read("dist/" + p, "utf8").replaceAll("</script", "<\\/script") +
      "</script>",
  );
writeFileSync("dist/offline.html", html);
