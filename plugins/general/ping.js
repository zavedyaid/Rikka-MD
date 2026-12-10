import os from "node:os";
import fs from "node:fs";
import { definePlugin } from "../../lib/core/plugins.js";
import { uptime } from "../../lib/core/utils.js";

// Latensi ke server WhatsApp lewat ping IQ (tanpa pesan sementara). Gagal → selisih waktu pesan masuk.
const latency = async (sock, ctx) => {
  try {
    const start = performance.now();
    await Promise.race([
      sock.query({ tag: "iq", attrs: { to: "s.whatsapp.net", type: "get", xmlns: "w:p" }, content: [{ tag: "ping", attrs: {} }] }),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 5000).unref?.()),
    ]);
    return Math.round(performance.now() - start);
  } catch {
    return Math.max(0, Date.now() - ctx.timestamp);
  }
};

const gib = (n) => `${(n / 1024 ** 3).toFixed(1)} GB`;
const mib = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
const distro = () => {
  try {
    const line = fs.readFileSync("/etc/os-release", "utf8").split("\n").find((l) => l.startsWith("PRETTY_NAME="));
    if (line) return line.slice("PRETTY_NAME=".length).replace(/^"|"$/g, "");
  } catch {}
  return `${os.type()} ${os.release()}`;
};
const disk = () => {
  try {
    const s = fs.statfsSync("/");
    const total = s.blocks * s.bsize;
    return `${gib((s.blocks - s.bfree) * s.bsize)} / ${gib(total)} terpakai`;
  } catch {
    return "-";
  }
};

export default definePlugin({
  name: "ping",
  aliases: ["p"],
  category: "general",
  description: "Cek kecepatan respons & info server bot",
  async run({ ctx, sock, config }) {
    const rtt = await latency(sock, ctx);
    const cpus = os.cpus();
    const proc = process.memoryUsage();
    const totalMem = os.totalmem();

    const report = [
      "*🏓 PONG*",
      `⚡ Respons    : ${rtt} ms`,
      `💾 RAM bot    : ${mib(proc.rss)} (heap ${mib(proc.heapUsed)})`,
      `⏱️ Uptime bot : ${uptime(process.uptime())}`,
      `🟢 Node       : ${process.version}`,
      "",
      "*🖥️ Server*",
      `🧩 OS         : ${distro()} · ${os.arch()}`,
      `🐧 Kernel     : ${os.type()} ${os.release()}`,
      `🧠 CPU        : ${(cpus[0]?.model ?? "CPU").replace(/\s+/g, " ").trim()}`,
      `🔩 Core       : ${cpus.length} · load ${os.loadavg().map((n) => n.toFixed(2)).join(" / ")}`,
      `📟 RAM        : ${gib(totalMem - os.freemem())} / ${gib(totalMem)} terpakai`,
      `💿 Disk       : ${disk()}`,
      `⏳ Uptime VPS : ${uptime(os.uptime())}`,
    ].join("\n");

    await ctx.reply(report, { preview: { title: "🏓 PONG", body: `${rtt} ms · ${config.name}` } });
  },
});
