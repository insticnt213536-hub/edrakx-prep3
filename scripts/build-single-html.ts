// بناء ملف مَعْرِفَة HTML الواحد: نفس واجهة المنصة بتصميم ٣٠، والـ JS
// والـ CSS والصور وخط Cairo مضمّنين جوه الملف نفسه. الملف بيتصل بسيرفر
// مَعْرِفَة الحي على Railway للبيانات والحسابات (انظر client/src/api.ts)،
// فالنماذج وتسجيل الدخول محتاجين إنترنت ونسخة السيرفر اللي فيها CORS
// المحدود لملفات HTML المحلية (Origin: null).
import tailwind from "bun-plugin-tailwind";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const root = join(import.meta.dir, "..");
const outputPath = resolve(
  process.argv[2] ?? join(root, "..", "ma3refa.html"),
);

/* Bun ما بيضمّنش WebP بـ dataurl loader (بيرجع نص فاضي)، فبنحوّل صور
   المنصة WebP لروابط data: بنفسنا عشان تفضل جوه ملف HTML الواحد. */
const inlineWebp = {
  name: "inline-webp",
  setup(build: {
    onLoad: (
      options: { filter: RegExp },
      callback: (args: { path: string }) => Promise<{ contents: string; loader: "js" }>,
    ) => void;
  }) {
    build.onLoad({ filter: /\.webp$/ }, async (args) => {
      const bytes = await readFile(args.path);
      return {
        contents:
          `export default "data:image/webp;base64,${bytes.toString("base64")}";`,
        loader: "js" as const,
      };
    });
  },
};

const result = await Bun.build({
  entrypoints: [join(root, "client/src/main.tsx")],
  target: "browser",
  format: "esm",
  minify: true,
  sourcemap: "none",
  plugins: [inlineWebp, tailwind],
  loader: {
    ".png": "dataurl",
    ".jpg": "dataurl",
    ".jpeg": "dataurl",
    ".gif": "dataurl",
    ".svg": "dataurl",
  },
  define: {
    "process.env.NODE_ENV": '"production"',
    // للاختبار المحلي بس: MA3REFA_API_ORIGIN=http://127.0.0.1:PORT
    // النسخة المرسلة للطالب من غير المتغير ده وبتروح للسيرفر الحي.
    __MA3REFA_API_ORIGIN__: JSON.stringify(process.env.MA3REFA_API_ORIGIN ?? ""),
  },
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  process.exit(1);
}

const jsOutput = result.outputs.find((output) => output.path.endsWith(".js"));
const cssOutput = result.outputs.find((output) => output.path.endsWith(".css"));
if (!jsOutput || !cssOutput) {
  throw new Error("Single-file build did not produce both JS and CSS");
}

let css = await cssOutput.text();
const js = (await jsOutput.text()).replaceAll("</script", "<\\/script");

/* خط Cairo مضمّن بدل @import الخارجي: ملف الخط المتغير نفسه لكل
   الأوزان، بناخد مجموعة الحروف العربية واللاتينية مرة واحدة بس. */
async function embeddedCairoCss(): Promise<string | null> {
  try {
    const cssUrl =
      "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&display=swap";
    const response = await fetch(cssUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 " +
          "(KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36",
      },
    });
    if (!response.ok) return null;
    const fontCss = await response.text();
    const blocks = fontCss.split(/\/\*\s*([a-z-]+)\s*\*\//).slice(1);
    const faces: string[] = [];
    for (const subset of ["arabic", "latin"]) {
      const index = blocks.findIndex((block) => block === subset);
      const block = index >= 0 ? blocks[index + 1] : undefined;
      const url = block?.match(/url\((https:[^)]+\.woff2)\)/)?.[1];
      const range = block?.match(/unicode-range:\s*([^;]+);/)?.[1];
      if (!url || !range) return null;
      const fontResponse = await fetch(url);
      if (!fontResponse.ok) return null;
      const base64 = Buffer.from(await fontResponse.arrayBuffer()).toString("base64");
      faces.push(
        "@font-face{font-family:'Cairo';font-style:normal;font-weight:400 900;" +
          `font-display:swap;src:url(data:font/woff2;base64,${base64}) format('woff2');` +
          `unicode-range:${range};}`,
      );
    }
    return faces.join("\n");
  } catch {
    return null;
  }
}

const cairoCss = await embeddedCairoCss();
if (cairoCss) {
  css = css.replace(
    /@import\s+url\(["']https:\/\/fonts\.googleapis\.com[^"']*["']\);/,
    "",
  );
  css = `${cairoCss}\n${css}`;
} else {
  console.warn(
    "تنبيه: ما قدرناش نضمّن خط Cairo، الملف هيحمّله من Google Fonts عند الفتح.",
  );
}
css = css.replaceAll("</style", "<\\/style");

const template = await readFile(join(root, "client/index.html"), "utf8");
if (!template.includes("<!-- __APP_ASSETS__ -->")) {
  throw new Error("client/index.html is missing the __APP_ASSETS__ placeholder");
}
const html = template
  .replace(/\s*<link rel="manifest"[^>]*>/, "")
  // دالة الاستبدال مهمة: نص الـ JS فيه أنماط $ اللي String.replace
  // بيفسرها كمراجع لأجزاء القالب وبيكررها جوه الملف لو اتبعتت كنص.
  .replace(
    "<!-- __APP_ASSETS__ -->",
    () => `<style>\n${css}\n</style>\n    <script type="module">\n${js}\n</script>`,
  );

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, html);
console.log(
  `Built single-file HTML: ${outputPath} (${html.length} chars, ` +
    `JS ${js.length}, CSS ${css.length}, Cairo ${cairoCss ? "embedded" : "external"})`,
);
