import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";

try {
  const envPath = path.resolve(".env");
  if (fs.existsSync(envPath)) process.loadEnvFile(envPath);
} catch (error) {
  console.warn(`环境文件读取失败：${error.message}`);
}

const { default: app } = await import("./index.js");
const port = Number(process.env.PORT || 3000);
const server = app.listen(port, "0.0.0.0", async () => {
  const addresses = Object.values(os.networkInterfaces())
    .flat()
    .filter((item) => item?.family === "IPv4" && !item.internal);
  const lan =
    addresses.find(
      (item) =>
        item.address.startsWith("192.168.") || item.address.startsWith("10."),
    ) || addresses[0];
  const url = `http://${lan?.address || "localhost"}:${port}`;
  const directory = path.dirname(fileURLToPath(import.meta.url));
  await QRCode.toFile(path.join(directory, "data", "手机体验二维码.png"), url, {
    width: 640,
    margin: 2,
    color: { dark: "#173f35", light: "#ffffff" },
  });
  fs.writeFileSync(path.resolve("preview-url.txt"), `${url}\n`, "utf8");
  console.log(`小室里 V1.1 已启动`);
  console.log(`本机：http://localhost:${port}`);
  console.log(`手机：${url}`);
  console.log(`二维码：${path.join(directory, "data", "手机体验二维码.png")}`);
});

process.on("SIGTERM", () => server.close());
process.on("SIGINT", () => server.close());
